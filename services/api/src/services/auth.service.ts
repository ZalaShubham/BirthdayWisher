import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AuthResponseDTO, AuthTokensDTO, SessionDTO } from '@birthdaywisher/shared-types';
import { DEFAULT_TIMEZONE } from '@birthdaywisher/constants';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { PasswordResetTokenModel } from '../models/PasswordResetToken.model.js';
import { RefreshTokenModel } from '../models/RefreshToken.model.js';
import { UserModel, type IUser } from '../models/User.model.js';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hash,
  verifyPassword,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

export interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

function signAccessToken(user: IUser): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

async function issueTokenPair(
  user: IUser,
  meta: RequestMeta,
  existingFamilyId?: string
): Promise<AuthTokensDTO> {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateOpaqueToken(48);
  const tokenHash = sha256Hash(rawRefreshToken);
  const familyId = existingFamilyId ?? crypto.randomUUID();

  await RefreshTokenModel.create({
    userId: user._id,
    tokenHash,
    familyId,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: meta.userAgent?.slice(0, 512),
    ipAddress: meta.ipAddress?.slice(0, 64),
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  };
}

export async function registerUser(
  input: { name: string; email: string; password: string; timezone?: string },
  meta: RequestMeta
): Promise<AuthResponseDTO> {
  const existing = await UserModel.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    timezone: input.timezone || DEFAULT_TIMEZONE,
  });

  const tokens = await issueTokenPair(user, meta);
  return { user: user.toDTO(), tokens };
}

export async function loginUser(
  input: { email: string; password: string },
  meta: RequestMeta
): Promise<AuthResponseDTO> {
  const user = await UserModel.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account is suspended or inactive');
  }

  const isMatch = await verifyPassword(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const tokens = await issueTokenPair(user, meta);
  return { user: user.toDTO(), tokens };
}

export async function refreshAuthTokens(
  rawRefreshToken: string,
  meta: RequestMeta
): Promise<AuthResponseDTO> {
  const tokenHash = sha256Hash(rawRefreshToken);
  const existing = await RefreshTokenModel.findOne({ tokenHash });

  if (!existing) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');
  }

  // Reuse detection: if a revoked token is presented again, revoke the entire token family.
  if (existing.revokedAt) {
    await RefreshTokenModel.updateMany(
      { userId: existing.userId, familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    logger.warn(
      { userId: existing.userId.toString(), familyId: existing.familyId },
      'Refresh token reuse detected; revoked token family'
    );
    throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Session invalidated due to token reuse');
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    existing.revokedAt = new Date();
    await existing.save();
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
  }

  const user = await UserModel.findById(existing.userId);
  if (!user || user.status !== 'active') {
    throw new AppError(401, 'ACCOUNT_INACTIVE', 'Account is inactive or not found');
  }

  const tokens = await issueTokenPair(user, meta, existing.familyId);
  existing.revokedAt = new Date();
  existing.replacedByTokenHash = sha256Hash(tokens.refreshToken);
  await existing.save();

  return { user: user.toDTO(), tokens };
}

export async function logoutUser(rawRefreshToken: string): Promise<void> {
  const tokenHash = sha256Hash(rawRefreshToken);
  await RefreshTokenModel.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await UserModel.findOne({ email: email.toLowerCase(), status: 'active' });
  if (!user) {
    return {};
  }

  const rawToken = generateOpaqueToken(32);
  await PasswordResetTokenModel.create({
    userId: user._id,
    tokenHash: sha256Hash(rawToken),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
  });

  if (env.NODE_ENV === 'development') {
    logger.info({ userId: user._id.toString() }, 'Password reset token generated');
  }

  // Only expose raw token in test mode for automated verification; never in production.
  return env.NODE_ENV === 'test' ? { resetToken: rawToken } : {};
}

export async function resetPassword(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = sha256Hash(rawToken);
  const resetRecord = await PasswordResetTokenModel.findOne({ tokenHash });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt.getTime() <= Date.now()) {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'Password reset token is invalid or expired');
  }

  const user = await UserModel.findById(resetRecord.userId);
  if (!user || user.status !== 'active') {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'Account not found or inactive');
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  resetRecord.usedAt = new Date();
  await resetRecord.save();

  // Revoke all active sessions after password reset
  await RefreshTokenModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function listUserSessions(userId: string): Promise<SessionDTO[]> {
  const records = await RefreshTokenModel.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  return records.map((r) => ({
    id: r._id.toString(),
    familyId: r.familyId,
    userAgent: r.userAgent,
    ipAddress: r.ipAddress,
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
  }));
}

export async function revokeUserSession(userId: string, sessionId: string): Promise<void> {
  const result = await RefreshTokenModel.updateOne(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  if (result.matchedCount === 0) {
    throw new AppError(404, 'SESSION_NOT_FOUND', 'Active session not found');
  }
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await RefreshTokenModel.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

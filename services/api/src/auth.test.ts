import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { PasswordResetTokenModel } from './models/PasswordResetToken.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_test';

describe('Phase 2: Auth & User Management API', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      PasswordResetTokenModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('registers a user, rejects duplicate email, and does not expose passwordHash', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('riya@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.timezone).toBe('Asia/Kolkata');
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeTruthy();

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Patel',
      email: 'riya@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: 'StrongPassword1!',
    });

    const bad = await request(app).post('/api/v1/auth/login').send({
      email: 'aarav@example.com',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const good = await request(app).post('/api/v1/auth/login').send({
      email: 'aarav@example.com',
      password: 'StrongPassword1!',
    });
    expect(good.status).toBe(200);
    expect(good.body.data.tokens.accessToken).toBeTruthy();
  });

  it('rotates refresh tokens and revokes entire family on reuse detection', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Vikram',
      email: 'vikram@example.com',
      password: 'Password123!',
    });
    const firstRefresh = reg.body.data.tokens.refreshToken;

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(rotated.status).toBe(200);
    const secondRefresh = rotated.body.data.tokens.refreshToken;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Presenting the already-rotated firstRefresh should trigger reuse detection
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // Now even the secondRefresh from the same family must be revoked
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefresh });
    expect(afterRevoke.status).toBe(401);
  });

  it('protects private routes, updates profile/settings, and manages sessions', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Meera',
      email: 'meera@example.com',
      password: 'Password123!',
    });
    const { accessToken, refreshToken } = reg.body.data.tokens;

    const profile = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Meera Nair',
        timezone: 'America/New_York',
        defaultSendTime: '09:30',
        leapYearFallback: 'mar_1',
        globalAutomationPaused: true,
      });

    expect(profile.status).toBe(200);
    expect(profile.body.data.name).toBe('Meera Nair');
    expect(profile.body.data.timezone).toBe('America/New_York');
    expect(profile.body.data.leapYearFallback).toBe('mar_1');
    expect(profile.body.data.globalAutomationPaused).toBe(true);

    const sessions = await request(app)
      .get('/api/v1/users/me/sessions')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(sessions.status).toBe(200);
    expect(sessions.body.data).toHaveLength(1);

    await request(app).post('/api/v1/auth/logout').send({ refreshToken });

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('supports forgot password, reset password, and revokes old sessions', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Karan',
      email: 'karan@example.com',
      password: 'OldPassword123!',
    });
    const oldRefresh = reg.body.data.tokens.refreshToken;

    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'karan@example.com' });
    expect(forgot.status).toBe(200);
    const resetToken = forgot.body.data?.resetToken;
    expect(resetToken).toBeTruthy();

    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      newPassword: 'NewPassword456!',
    });
    expect(reset.status).toBe(200);

    // Old refresh token should be revoked
    const oldSession = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefresh });
    expect(oldSession.status).toBe(401);

    // Login with new password succeeds
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'karan@example.com',
      password: 'NewPassword456!',
    });
    expect(login.status).toBe(200);
  });
});

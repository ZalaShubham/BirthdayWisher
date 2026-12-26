import { Router, type Request, type Response, type NextFunction } from 'express';
import { changePasswordSchema, updateProfileSchema } from '@birthdaywisher/validation';
import type { ApiResponse, SessionDTO, UserDTO } from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ContactModel } from '../models/Contact.model.js';
import { RefreshTokenModel } from '../models/RefreshToken.model.js';
import { ScheduledMessageModel } from '../models/ScheduledMessage.model.js';
import { UserModel } from '../models/User.model.js';
import { WhatsAppAccountModel } from '../models/WhatsAppAccount.model.js';
import { WishTemplateModel } from '../models/WishTemplate.model.js';
import {
  listUserSessions,
  revokeAllUserSessions,
  revokeUserSession,
} from '../services/auth.service.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export const userRouter: Router = Router();

userRouter.use(requireAuth);

userRouter.get(
  '/me',
  async (req: Request, res: Response<ApiResponse<UserDTO>>, next: NextFunction) => {
    try {
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      res.status(200).json({ success: true, data: user.toDTO() });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.patch(
  '/me',
  validateBody(updateProfileSchema),
  async (req: Request, res: Response<ApiResponse<UserDTO>>, next: NextFunction) => {
    try {
      const user = await UserModel.findByIdAndUpdate(
        req.auth!.userId,
        { $set: req.body },
        { new: true, runValidators: true }
      );
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      res.status(200).json({ success: true, data: user.toDTO() });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.post(
  '/me/change-password',
  validateBody(changePasswordSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const user = await UserModel.findById(req.auth!.userId).select('+passwordHash');
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      const valid = await verifyPassword(req.body.currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
      }
      user.passwordHash = await hashPassword(req.body.newPassword);
      await user.save();
      res.status(200).json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.get(
  '/me/sessions',
  async (req: Request, res: Response<ApiResponse<SessionDTO[]>>, next: NextFunction) => {
    try {
      const sessions = await listUserSessions(req.auth!.userId);
      res.status(200).json({ success: true, data: sessions });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.delete(
  '/me/sessions/:sessionId',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await revokeUserSession(req.auth!.userId, String(req.params.sessionId));
      res.status(200).json({ success: true, message: 'Session revoked' });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.delete(
  '/me/sessions',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await revokeAllUserSessions(req.auth!.userId);
      res.status(200).json({ success: true, message: 'All sessions revoked' });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.get(
  '/me/export',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const userId = req.auth!.userId;
      const [user, contacts, templates, messages] = await Promise.all([
        UserModel.findById(userId),
        ContactModel.find({ userId, deletedAt: null }),
        WishTemplateModel.find({ userId, deletedAt: null }),
        ScheduledMessageModel.find({ userId }).sort({ createdAt: -1 }).limit(1000),
      ]);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      res.status(200).json({
        success: true,
        data: {
          exportedAt: new Date().toISOString(),
          user: user.toDTO(),
          contacts: contacts.map((c) => c.toDTO()),
          wishTemplates: templates.map((t) => t.toDTO()),
          messages: messages.map((m) => m.toDTO()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.delete(
  '/me',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const userId = req.auth!.userId;
      const now = new Date();
      await Promise.all([
        UserModel.updateOne(
          { _id: userId },
          { $set: { status: 'deleted', deletedAt: now } }
        ),
        RefreshTokenModel.updateMany(
          { userId, revokedAt: null },
          { $set: { revokedAt: now } }
        ),
        ContactModel.updateMany(
          { userId, deletedAt: null },
          { $set: { deletedAt: now, enabled: false } }
        ),
        WishTemplateModel.updateMany(
          { userId, deletedAt: null },
          { $set: { deletedAt: now, isDefault: false } }
        ),
        WhatsAppAccountModel.updateMany(
          { userId },
          { $set: { isConnected: false, accessTokenEncrypted: undefined } }
        ),
      ]);
      res.status(200).json({ success: true, message: 'Account deleted and sessions revoked' });
    } catch (err) {
      next(err);
    }
  }
);

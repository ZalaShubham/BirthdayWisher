import { Router, type Request, type Response, type NextFunction } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from '@birthdaywisher/validation';
import type { ApiResponse, AuthResponseDTO } from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  loginUser,
  logoutUser,
  refreshAuthTokens,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '../services/auth.service.js';

export const authRouter: Router = Router();

function getMeta(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  async (req: Request, res: Response<ApiResponse<AuthResponseDTO>>, next: NextFunction) => {
    try {
      const data = await registerUser(req.body, getMeta(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  async (req: Request, res: Response<ApiResponse<AuthResponseDTO>>, next: NextFunction) => {
    try {
      const data = await loginUser(req.body, getMeta(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/refresh',
  authRateLimiter,
  validateBody(refreshTokenSchema),
  async (req: Request, res: Response<ApiResponse<AuthResponseDTO>>, next: NextFunction) => {
    try {
      const data = await refreshAuthTokens(req.body.refreshToken, getMeta(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/logout',
  validateBody(refreshTokenSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await logoutUser(req.body.refreshToken);
      res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const result = await requestPasswordReset(req.body.email);
      res.status(200).json({
        success: true,
        message: 'If an account with that email exists, password reset instructions have been sent.',
        ...(result.resetToken ? { data: { resetToken: result.resetToken } } : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await resetPassword(req.body.token, req.body.newPassword);
      res.status(200).json({ success: true, message: 'Password has been reset successfully' });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get('/me', requireAuth, (req: Request, res: Response<ApiResponse>) => {
  res.status(200).json({ success: true, data: req.auth });
});

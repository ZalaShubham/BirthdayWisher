import { Router, type NextFunction, type Request, type Response } from 'express';
import { MESSAGE_STATUSES, type MessageStatus } from '@birthdaywisher/constants';
import type { ApiResponse } from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import {
  approveScheduledMessage,
  cancelScheduledMessage,
  getScheduledMessageDetails,
  listScheduledMessages,
  markPersonalMessageOpened,
  markPersonalMessageSent,
  reconcileUserBirthdays,
  retryScheduledMessage,
} from '../services/message.service.js';

export const messageRouter: Router = Router();

messageRouter.use(requireAuth);

messageRouter.get('/', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const statusParam = req.query.status ? String(req.query.status) : undefined;
    const status =
      statusParam && (MESSAGE_STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as MessageStatus)
        : undefined;

    const data = await listScheduledMessages(req.auth!.userId, { page, limit, status });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

messageRouter.post(
  '/reconcile',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await reconcileUserBirthdays(req.auth!.userId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

messageRouter.get('/:id', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const data = await getScheduledMessageDetails(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

messageRouter.post(
  '/:id/approve',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await approveScheduledMessage(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

messageRouter.post(
  '/:id/cancel',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await cancelScheduledMessage(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

messageRouter.post(
  '/:id/retry',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await retryScheduledMessage(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

messageRouter.post(
  '/:id/mark-opened',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await markPersonalMessageOpened(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

messageRouter.post(
  '/:id/mark-manual-sent',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await markPersonalMessageSent(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

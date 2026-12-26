import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import type { ApiResponse } from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { NotificationModel, NotificationPreferenceModel } from '../models/Notification.model.js';

export const notificationRouter: Router = Router();

const prefSchema = z.object({
  upcomingReminderDays: z.number().int().min(0).max(30).optional(),
  inAppEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  localAndroidEnabled: z.boolean().optional(),
  approvalAlerts: z.boolean().optional(),
  failureAlerts: z.boolean().optional(),
});

notificationRouter.use(requireAuth);

notificationRouter.get('/', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const items = await NotificationModel.find({ userId: req.auth!.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.status(200).json({
      success: true,
      data: items.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

notificationRouter.post(
  '/:id/read',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await NotificationModel.updateOne(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: { readAt: new Date() } }
      );
      res.status(200).json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

notificationRouter.post(
  '/read-all',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await NotificationModel.updateMany(
        { userId: req.auth!.userId, readAt: null },
        { $set: { readAt: new Date() } }
      );
      res.status(200).json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

notificationRouter.get(
  '/preferences',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      let pref = await NotificationPreferenceModel.findOne({ userId: req.auth!.userId });
      if (!pref) {
        pref = await NotificationPreferenceModel.create({ userId: req.auth!.userId });
      }
      res.status(200).json({ success: true, data: pref });
    } catch (err) {
      next(err);
    }
  }
);

notificationRouter.patch(
  '/preferences',
  validateBody(prefSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const pref = await NotificationPreferenceModel.findOneAndUpdate(
        { userId: req.auth!.userId },
        { $set: req.body },
        { new: true, upsert: true }
      );
      res.status(200).json({ success: true, data: pref });
    } catch (err) {
      next(err);
    }
  }
);

import { Router, type NextFunction, type Request, type Response } from 'express';
import { Queue } from 'bullmq';
import { z } from 'zod';
import { QUEUE_NAMES } from '@birthdaywisher/constants';
import type { ApiResponse } from '@birthdaywisher/shared-types';
import { getDatabaseStatus } from '../config/database.js';
import { getRedisClient, getRedisStatus } from '../config/redis.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AuditLogModel } from '../models/AuditLog.model.js';
import { ContactModel } from '../models/Contact.model.js';
import { RefreshTokenModel } from '../models/RefreshToken.model.js';
import { ScheduledMessageModel } from '../models/ScheduledMessage.model.js';
import { UserModel } from '../models/User.model.js';
import { WhatsAppAccountModel } from '../models/WhatsAppAccount.model.js';
import { AppError } from '../utils/errors.js';

export const adminRouter: Router = Router();

adminRouter.use(requireAuth, requireRole('admin'));

const updateStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

adminRouter.get('/metrics', async (_req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalContacts,
      connectedBusinessAccounts,
      messageStatusCounts,
    ] = await Promise.all([
      UserModel.countDocuments({ status: { $ne: 'deleted' } }),
      UserModel.countDocuments({ status: 'active' }),
      UserModel.countDocuments({ status: 'suspended' }),
      ContactModel.countDocuments({ deletedAt: null }),
      WhatsAppAccountModel.countDocuments({ accountType: 'business', isConnected: true }),
      ScheduledMessageModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const messageStats: Record<string, number> = {};
    for (const row of messageStatusCounts) {
      messageStats[String(row._id)] = Number(row.count);
    }

    res.status(200).json({
      success: true,
      data: {
        users: { total: totalUsers, active: activeUsers, suspended: suspendedUsers },
        contacts: { total: totalContacts },
        integrations: { connectedBusinessAccounts },
        messages: messageStats,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/health', async (_req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const mongodb = getDatabaseStatus();
    const redis = getRedisStatus();
    let queueCounts: Record<string, number> | null = null;

    if (redis === 'connected') {
      const q = new Queue(QUEUE_NAMES.BIRTHDAY_MESSAGES, { connection: getRedisClient() });
      queueCounts = await q.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
      await q.close();
    }

    res.status(200).json({
      success: true,
      data: {
        api: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        dependencies: { mongodb, redis },
        queue: queueCounts ?? { status: 'redis_disconnected' },
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const search = req.query.search ? String(req.query.search).trim() : '';

    const filter: Record<string, unknown> = { status: { $ne: 'deleted' } };
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      UserModel.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: users.map((u) => u.toDTO()),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/users/:id/status',
  validateBody(updateStatusSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const targetId = String(req.params.id);
      if (targetId === req.auth!.userId && req.body.status === 'suspended') {
        throw new AppError(400, 'CANNOT_SUSPEND_SELF', 'Admins cannot suspend their own account');
      }

      const user = await UserModel.findByIdAndUpdate(
        targetId,
        { $set: { status: req.body.status } },
        { new: true }
      );
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      if (req.body.status === 'suspended') {
        await RefreshTokenModel.updateMany(
          { userId: user._id, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
      }

      await AuditLogModel.create({
        actorUserId: req.auth!.userId,
        action: `user.status.${req.body.status}`,
        targetType: 'User',
        targetId: user._id.toString(),
        details: `Set user status to ${req.body.status}`,
        ipAddress: req.ip,
      });

      res.status(200).json({ success: true, data: user.toDTO() });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get(
  '/audit-logs',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));
      const logs = await AuditLogModel.find({}).sort({ createdAt: -1 }).limit(limit).lean();
      res.status(200).json({
        success: true,
        data: logs.map((l) => ({
          id: l._id.toString(),
          actorUserId: l.actorUserId.toString(),
          action: l.action,
          targetType: l.targetType,
          targetId: l.targetId,
          details: l.details,
          ipAddress: l.ipAddress,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

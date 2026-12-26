import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { ApiResponse, HealthCheckResponse } from '@birthdaywisher/shared-types';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { getDatabaseStatus } from './config/database.js';
import { getRedisStatus } from './config/redis.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { birthdayRouter } from './routes/birthday.routes.js';
import { contactRouter } from './routes/contact.routes.js';
import { messageRouter } from './routes/message.routes.js';
import { notificationRouter } from './routes/notification.routes.js';
import { templateRouter } from './routes/template.routes.js';
import { userRouter } from './routes/user.routes.js';
import { webhookRouter } from './routes/webhook.routes.js';
import { whatsappRouter } from './routes/whatsapp.routes.js';
import { AppError } from './utils/errors.js';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as Request).rawBody = buf;
      },
    })
  );
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    })
  );

  const healthHandler = (_req: Request, res: Response<ApiResponse<HealthCheckResponse>>) => {
    const mongodb = getDatabaseStatus();
    const redis = getRedisStatus();
    const isHealthy = mongodb === 'connected' && redis === 'connected';

    const payload: HealthCheckResponse = {
      status: isHealthy ? 'ok' : 'degraded',
      service: '@birthdaywisher/api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      dependencies: {
        mongodb,
        redis,
      },
    };

    res.status(200).json({
      success: true,
      data: payload,
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/contacts', contactRouter);
  app.use('/api/v1/birthdays', birthdayRouter);
  app.use('/api/v1/templates', templateRouter);
  app.use('/api/v1/messages', messageRouter);
  app.use('/api/v1/whatsapp', whatsappRouter);
  app.use('/api/v1/webhooks', webhookRouter);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req: Request, res: Response<ApiResponse>) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use((err: Error, _req: Request, res: Response<ApiResponse>, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    logger.error({ err }, 'Unhandled API error');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });

  return app;
}

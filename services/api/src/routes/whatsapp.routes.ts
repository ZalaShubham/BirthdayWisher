import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { whatsappConnectSchema } from '@birthdaywisher/validation';
import type { ApiResponse } from '@birthdaywisher/shared-types';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  connectWhatsAppAccount,
  createTemplateMapping,
  disconnectWhatsAppAccount,
  fetchMetaApprovedTemplates,
  listTemplateMappings,
  listWhatsAppAccounts,
  sendBusinessTemplateMessage,
} from '../services/whatsapp.service.js';

export const whatsappRouter: Router = Router();

const mappingSchema = z.object({
  whatsappAccountId: z.string().min(1),
  localTemplateId: z.string().optional(),
  metaTemplateName: z.string().trim().min(1).max(120),
  metaTemplateLanguage: z.string().trim().min(2).max(20).optional(),
  metaTemplateStatus: z.enum(['APPROVED', 'PENDING', 'REJECTED', 'UNKNOWN']).optional(),
  variableOrder: z.array(z.string()).optional(),
});

whatsappRouter.use(requireAuth);

whatsappRouter.get('/status', (_req: Request, res: Response<ApiResponse>) => {
  res.status(200).json({
    success: true,
    data: {
      metaEnvConfigured: Boolean(
        env.META_APP_ID &&
          env.META_APP_SECRET &&
          env.META_ACCESS_TOKEN &&
          env.META_PHONE_NUMBER_ID &&
          env.META_WABA_ID
      ),
      webhookVerifyConfigured: Boolean(env.META_WEBHOOK_VERIFY_TOKEN),
    },
  });
});

whatsappRouter.get('/accounts', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const data = await listWhatsAppAccounts(req.auth!.userId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

whatsappRouter.post(
  '/connect',
  validateBody(whatsappConnectSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await connectWhatsAppAccount(req.auth!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

whatsappRouter.post(
  '/accounts/:id/disconnect',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await disconnectWhatsAppAccount(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

whatsappRouter.get(
  '/accounts/:id/meta-templates',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await fetchMetaApprovedTemplates(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

whatsappRouter.get(
  '/template-mappings',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await listTemplateMappings(req.auth!.userId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

whatsappRouter.post(
  '/template-mappings',
  validateBody(mappingSchema),
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await createTemplateMapping(req.auth!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

whatsappRouter.post(
  '/send-business/:scheduledMessageId',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      const data = await sendBusinessTemplateMessage(
        req.auth!.userId,
        String(req.params.scheduledMessageId)
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

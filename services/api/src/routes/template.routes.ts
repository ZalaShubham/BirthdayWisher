import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { wishTemplateSchema } from '@birthdaywisher/validation';
import type { ApiResponse, WishTemplateDTO } from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createWishTemplate,
  deleteWishTemplate,
  listWishTemplates,
  previewWishTemplate,
  updateWishTemplate,
} from '../services/template.service.js';

export const templateRouter: Router = Router();

const updateTemplateSchema = wishTemplateSchema.partial();

const previewTemplateSchema = z.object({
  content: z.string().min(1).max(2000),
  contactId: z.string().optional(),
  sample: z
    .object({
      fullName: z.string().optional(),
      firstName: z.string().optional(),
      birthYear: z.number().int().nullable().optional(),
      relationship: z.string().optional(),
    })
    .optional(),
});

templateRouter.use(requireAuth);

templateRouter.get(
  '/',
  async (req: Request, res: Response<ApiResponse<WishTemplateDTO[]>>, next: NextFunction) => {
    try {
      const data = await listWishTemplates(req.auth!.userId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

templateRouter.post(
  '/',
  validateBody(wishTemplateSchema),
  async (req: Request, res: Response<ApiResponse<WishTemplateDTO>>, next: NextFunction) => {
    try {
      const data = await createWishTemplate(req.auth!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

templateRouter.post(
  '/preview',
  validateBody(previewTemplateSchema),
  async (
    req: Request,
    res: Response<ApiResponse<{ renderedMessage: string }>>,
    next: NextFunction
  ) => {
    try {
      const data = await previewWishTemplate(req.auth!.userId, req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

templateRouter.patch(
  '/:id',
  validateBody(updateTemplateSchema),
  async (req: Request, res: Response<ApiResponse<WishTemplateDTO>>, next: NextFunction) => {
    try {
      const data = await updateWishTemplate(req.auth!.userId, String(req.params.id), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

templateRouter.delete(
  '/:id',
  async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
    try {
      await deleteWishTemplate(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, message: 'Template deleted' });
    } catch (err) {
      next(err);
    }
  }
);

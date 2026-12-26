import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  contactBulkUpdateSchema,
  contactCreateSchema,
  contactImportRequestSchema,
  contactUpdateSchema,
} from '@birthdaywisher/validation';
import type {
  ApiResponse,
  ContactDTO,
  ContactImportCommitResponse,
  ContactImportPreviewResponse,
  PaginatedResponse,
} from '@birthdaywisher/shared-types';
import type { ConsentStatus, SendingMode } from '@birthdaywisher/constants';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ContactImportJobModel } from '../models/ContactImportJob.model.js';
import {
  bulkUpdateContacts,
  commitContactImport,
  createContact,
  exportContactsCsv,
  getContactById,
  listContacts,
  previewContactImport,
  restoreContact,
  softDeleteContact,
  updateContact,
} from '../services/contact.service.js';

export const contactRouter: Router = Router();

contactRouter.use(requireAuth);

contactRouter.get(
  '/',
  async (
    req: Request,
    res: Response<ApiResponse<PaginatedResponse<ContactDTO>>>,
    next: NextFunction
  ) => {
    try {
      const page = Math.max(1, Number(req.query.page ?? 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
      const data = await listContacts(req.auth!.userId, {
        page,
        limit,
        search: req.query.search ? String(req.query.search) : undefined,
        consentStatus: req.query.consentStatus as ConsentStatus | undefined,
        sendingMode: req.query.sendingMode as SendingMode | undefined,
        enabled:
          req.query.enabled === 'true' ? true : req.query.enabled === 'false' ? false : undefined,
        includeDeleted: req.query.includeDeleted === 'true',
        birthdayMonth: req.query.birthdayMonth ? Number(req.query.birthdayMonth) : undefined,
        sortBy: req.query.sortBy as 'fullName' | 'birthdayMonth' | 'createdAt' | undefined,
        sortOrder: req.query.sortOrder === 'desc' ? 'desc' : 'asc',
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.get('/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const csv = await exportContactsCsv(req.auth!.userId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="birthdaywisher-contacts.csv"');
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

contactRouter.get('/import/jobs', async (req: Request, res: Response<ApiResponse>, next: NextFunction) => {
  try {
    const jobs = await ContactImportJobModel.find({ userId: req.auth!.userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.status(200).json({ success: true, data: jobs });
  } catch (err) {
    next(err);
  }
});

contactRouter.post(
  '/import/preview',
  validateBody(contactImportRequestSchema),
  async (
    req: Request,
    res: Response<ApiResponse<ContactImportPreviewResponse>>,
    next: NextFunction
  ) => {
    try {
      const data = await previewContactImport(req.auth!.userId, req.body.rows, req.body.mapping);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.post(
  '/import/commit',
  validateBody(contactImportRequestSchema),
  async (
    req: Request,
    res: Response<ApiResponse<ContactImportCommitResponse>>,
    next: NextFunction
  ) => {
    try {
      const data = await commitContactImport(req.auth!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.post(
  '/bulk-update',
  validateBody(contactBulkUpdateSchema),
  async (req: Request, res: Response<ApiResponse<{ updatedCount: number }>>, next: NextFunction) => {
    try {
      const data = await bulkUpdateContacts(req.auth!.userId, req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.post(
  '/',
  validateBody(contactCreateSchema),
  async (req: Request, res: Response<ApiResponse<ContactDTO>>, next: NextFunction) => {
    try {
      const data = await createContact(req.auth!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.get(
  '/:id',
  async (req: Request, res: Response<ApiResponse<ContactDTO>>, next: NextFunction) => {
    try {
      const data = await getContactById(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.patch(
  '/:id',
  validateBody(contactUpdateSchema),
  async (req: Request, res: Response<ApiResponse<ContactDTO>>, next: NextFunction) => {
    try {
      const data = await updateContact(req.auth!.userId, String(req.params.id), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.delete(
  '/:id',
  async (req: Request, res: Response<ApiResponse<ContactDTO>>, next: NextFunction) => {
    try {
      const data = await softDeleteContact(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

contactRouter.post(
  '/:id/restore',
  async (req: Request, res: Response<ApiResponse<ContactDTO>>, next: NextFunction) => {
    try {
      const data = await restoreContact(req.auth!.userId, String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

import { Router, type NextFunction, type Request, type Response } from 'express';
import { dayjs } from '@birthdaywisher/utils';
import type {
  ApiResponse,
  BirthdayCalendarDTO,
  BirthdayOccurrenceDTO,
  BirthdayOverviewDTO,
} from '@birthdaywisher/shared-types';
import { requireAuth } from '../middleware/auth.js';
import {
  getBirthdaysOverview,
  getMonthlyBirthdayCalendar,
} from '../services/birthday.service.js';
import { AppError } from '../utils/errors.js';

export const birthdayRouter: Router = Router();

birthdayRouter.use(requireAuth);

birthdayRouter.get(
  '/overview',
  async (req: Request, res: Response<ApiResponse<BirthdayOverviewDTO>>, next: NextFunction) => {
    try {
      const days = Math.min(365, Math.max(1, Number(req.query.days ?? 30)));
      const data = await getBirthdaysOverview(req.auth!.userId, days);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

birthdayRouter.get(
  '/today',
  async (req: Request, res: Response<ApiResponse<BirthdayOccurrenceDTO[]>>, next: NextFunction) => {
    try {
      const overview = await getBirthdaysOverview(req.auth!.userId, 1);
      res.status(200).json({ success: true, data: overview.today });
    } catch (err) {
      next(err);
    }
  }
);

birthdayRouter.get(
  '/upcoming',
  async (req: Request, res: Response<ApiResponse<BirthdayOccurrenceDTO[]>>, next: NextFunction) => {
    try {
      const days = Math.min(365, Math.max(1, Number(req.query.days ?? 30)));
      const overview = await getBirthdaysOverview(req.auth!.userId, days);
      res.status(200).json({ success: true, data: overview.upcoming });
    } catch (err) {
      next(err);
    }
  }
);

birthdayRouter.get(
  '/calendar',
  async (req: Request, res: Response<ApiResponse<BirthdayCalendarDTO>>, next: NextFunction) => {
    try {
      const now = dayjs();
      const year = Number(req.query.year ?? now.year());
      const month = Number(req.query.month ?? now.month() + 1);
      if (!Number.isInteger(year) || year < 1900 || year > 2200) {
        throw new AppError(400, 'INVALID_YEAR', 'Invalid calendar year');
      }
      if (!Number.isInteger(month) || month < 1 || month > 12) {
        throw new AppError(400, 'INVALID_MONTH', 'Month must be between 1 and 12');
      }
      const data = await getMonthlyBirthdayCalendar(req.auth!.userId, year, month);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

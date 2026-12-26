import { z } from 'zod';
import {
  CONSENT_STATUSES,
  LEAP_YEAR_FALLBACKS,
  SENDING_MODES,
  WHATSAPP_ACCOUNT_TYPES,
} from '@birthdaywisher/constants';

export const e164PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, 'Phone number must be in valid E.164 format (e.g. +919876543210)');

export const timeHHmmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:mm 24-hour format');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  timezone: z.string().trim().min(1).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(1).optional(),
  defaultSendTime: timeHHmmSchema.optional(),
  leapYearFallback: z.enum(LEAP_YEAR_FALLBACKS).optional(),
  globalAutomationPaused: z.boolean().optional(),
});

export const contactCreateSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(120),
    firstName: z.string().trim().min(1).max(60).optional(),
    phoneNumber: e164PhoneSchema,
    email: z.string().trim().email().toLowerCase().optional().or(z.literal('')),
    birthdayDay: z.number().int().min(1).max(31),
    birthdayMonth: z.number().int().min(1).max(12),
    birthYear: z.number().int().min(1900).max(new Date().getFullYear()).optional().nullable(),
    relationship: z.string().trim().max(60).optional(),
    notes: z.string().trim().max(1000).optional(),
    consentStatus: z.enum(CONSENT_STATUSES).default('unknown'),
    consentSource: z.string().trim().max(120).optional(),
    preferredTemplateId: z.string().trim().optional(),
    sendingMode: z.enum(SENDING_MODES).default('manual_reminder'),
    whatsappAccountId: z.string().trim().optional(),
    customSendTime: timeHHmmSchema.optional(),
    enabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const maxDay = daysInMonth[data.birthdayMonth - 1] ?? 31;
    if (data.birthdayDay > maxDay) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Day ${data.birthdayDay} is invalid for month ${data.birthdayMonth}`,
        path: ['birthdayDay'],
      });
    }
  });

export const contactUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  firstName: z.string().trim().min(1).max(60).optional(),
  phoneNumber: e164PhoneSchema.optional(),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal('')),
  birthdayDay: z.number().int().min(1).max(31).optional(),
  birthdayMonth: z.number().int().min(1).max(12).optional(),
  birthYear: z.number().int().min(1900).max(new Date().getFullYear()).optional().nullable(),
  relationship: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(1000).optional(),
  consentStatus: z.enum(CONSENT_STATUSES).optional(),
  consentSource: z.string().trim().max(120).optional(),
  preferredTemplateId: z.string().trim().optional().nullable(),
  sendingMode: z.enum(SENDING_MODES).optional(),
  whatsappAccountId: z.string().trim().optional().nullable(),
  customSendTime: timeHHmmSchema.optional().nullable(),
  enabled: z.boolean().optional(),
});

export const wishTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required').max(100),
  content: z.string().trim().min(1, 'Template content is required').max(2000),
  isDefault: z.boolean().optional(),
});

export const whatsappConnectSchema = z.object({
  accountType: z.enum(WHATSAPP_ACCOUNT_TYPES),
  displayName: z.string().trim().min(1).max(100),
  phoneNumber: e164PhoneSchema.optional(),
  phoneNumberId: z.string().trim().optional(),
  wabaId: z.string().trim().optional(),
  accessToken: z.string().trim().optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const contactBulkUpdateSchema = z.object({
  contactIds: z.array(z.string().min(1)).min(1, 'Select at least one contact').max(200),
  enabled: z.boolean().optional(),
  consentStatus: z.enum(CONSENT_STATUSES).optional(),
  sendingMode: z.enum(SENDING_MODES).optional(),
});

export const contactImportRowSchema = z.object({
  fullName: z.string().trim().min(1),
  firstName: z.string().trim().optional(),
  phoneNumber: z.string().trim().min(1),
  email: z.string().trim().optional(),
  birthdayDay: z.coerce.number().int().min(1).max(31),
  birthdayMonth: z.coerce.number().int().min(1).max(12),
  birthYear: z.coerce.number().int().min(1900).max(new Date().getFullYear()).optional().nullable(),
  relationship: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  consentStatus: z.enum(CONSENT_STATUSES).optional(),
  sendingMode: z.enum(SENDING_MODES).optional(),
});

export const contactImportRequestSchema = z.object({
  source: z.enum(['csv', 'android']).default('csv'),
  fileName: z.string().trim().max(255).optional(),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(2000),
  mapping: z.object({
    fullName: z.string().min(1),
    firstName: z.string().optional(),
    phoneNumber: z.string().min(1),
    email: z.string().optional(),
    birthdayDay: z.string().min(1),
    birthdayMonth: z.string().min(1),
    birthYear: z.string().optional(),
    relationship: z.string().optional(),
    notes: z.string().optional(),
  }),
});

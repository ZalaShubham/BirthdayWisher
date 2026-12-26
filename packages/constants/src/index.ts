export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_SEND_TIME = '08:00';

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended', 'deleted'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const WHATSAPP_ACCOUNT_TYPES = ['personal', 'business'] as const;
export type WhatsAppAccountType = (typeof WHATSAPP_ACCOUNT_TYPES)[number];

export const SENDING_MODES = ['manual_reminder', 'manual_approval', 'automatic'] as const;
export type SendingMode = (typeof SENDING_MODES)[number];

export const CONSENT_STATUSES = ['unknown', 'opted_in', 'opted_out'] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const LEAP_YEAR_FALLBACKS = ['feb_28', 'mar_1'] as const;
export type LeapYearFallback = (typeof LEAP_YEAR_FALLBACKS)[number];

export const MESSAGE_STATUSES = [
  'pending',
  'awaiting_approval',
  'queued',
  'submitted',
  'sent',
  'delivered',
  'read',
  'failed',
  'cancelled',
  'skipped',
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const TEMPLATE_VARIABLES = [
  '{{name}}',
  '{{firstName}}',
  '{{birthYear}}',
  '{{age}}',
  '{{relationship}}',
  '{{senderName}}',
] as const;

export const STARTER_WISH_TEMPLATES = [
  {
    name: 'Warm Classic',
    category: 'general',
    content:
      'Happy Birthday {{firstName}}! Wishing you happiness, good health, and success. Have a wonderful day!',
  },
  {
    name: 'Close Friend',
    category: 'friend',
    content:
      'Happy Birthday {{firstName}}! Hope your day is filled with laughter, great memories, and everything you enjoy most!',
  },
  {
    name: 'Professional / Colleague',
    category: 'colleague',
    content:
      'Wishing you a very Happy Birthday, {{name}}! May the year ahead bring you continued success and happiness.',
  },
  {
    name: 'Family Celebration',
    category: 'family',
    content:
      'Happy Birthday {{firstName}}! So grateful to celebrate another year with you. Sending lots of love from {{senderName}}!',
  },
] as const;

export const QUEUE_NAMES = {
  BIRTHDAY_MESSAGES: 'birthday-messages',
  NOTIFICATIONS: 'notifications',
} as const;

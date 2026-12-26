import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import type { LeapYearFallback } from '@birthdaywisher/constants';

dayjs.extend(utc);
dayjs.extend(timezone);

export { dayjs };

export function toZonedDayjs(date: Date | string, userTimezone: string): dayjs.Dayjs {
  return dayjs(date).tz(userTimezone);
}

export function parseZonedDate(dateYYYYMMDD: string, userTimezone: string): dayjs.Dayjs {
  return dayjs.tz(dateYYYYMMDD, 'YYYY-MM-DD', userTimezone);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Resolves the effective birthday (month, day) for a given calendar year,
 * applying the user's leap-year fallback when the contact was born on Feb 29
 * and the target year is not a leap year.
 */
export function resolveBirthdayForYear(
  birthdayMonth: number,
  birthdayDay: number,
  targetYear: number,
  leapYearFallback: LeapYearFallback = 'feb_28'
): { month: number; day: number } {
  if (birthdayMonth === 2 && birthdayDay === 29 && !isLeapYear(targetYear)) {
    return leapYearFallback === 'mar_1' ? { month: 3, day: 1 } : { month: 2, day: 28 };
  }
  return { month: birthdayMonth, day: birthdayDay };
}

/**
 * Checks whether a contact's birthday falls on the given local date in the user's timezone.
 */
export function isBirthdayOnDate(
  birthdayMonth: number,
  birthdayDay: number,
  referenceDate: Date | string,
  userTimezone: string,
  leapYearFallback: LeapYearFallback = 'feb_28'
): boolean {
  const local = dayjs(referenceDate).tz(userTimezone);
  const resolved = resolveBirthdayForYear(birthdayMonth, birthdayDay, local.year(), leapYearFallback);
  return local.month() + 1 === resolved.month && local.date() === resolved.day;
}

/**
 * Calculates age on a given target year if birthYear is known.
 * Never guesses or fabricates an age when birthYear is absent.
 */
export function calculateAge(birthYear: number | undefined | null, targetYear: number): number | null {
  if (!birthYear || birthYear <= 0 || targetYear < birthYear) {
    return null;
  }
  return targetYear - birthYear;
}

export interface TemplateRenderInput {
  fullName: string;
  firstName?: string;
  birthYear?: number | null;
  targetYear?: number;
  relationship?: string;
  senderName?: string;
}

/**
 * Renders wish template variables safely.
 * Leaves age/birthYear blank if birthYear is unknown.
 */
export function renderWishTemplate(template: string, input: TemplateRenderInput): string {
  const firstName = input.firstName?.trim() || input.fullName.trim().split(/\s+/)[0] || '';
  const targetYear = input.targetYear ?? new Date().getFullYear();
  const age = calculateAge(input.birthYear, targetYear);

  const replacements: Record<string, string> = {
    '{{name}}': input.fullName.trim(),
    '{{firstName}}': firstName,
    '{{birthYear}}': input.birthYear ? String(input.birthYear) : '',
    '{{age}}': age !== null ? String(age) : '',
    '{{relationship}}': input.relationship?.trim() ?? '',
    '{{senderName}}': input.senderName?.trim() ?? '',
  };

  let output = template;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Generates an official wa.me prefilled chat URL for Personal WhatsApp.
 */
export function buildWhatsAppPrefilledLink(phoneNumberE164: string, message: string): string {
  const digits = phoneNumberE164.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

/**
 * Generates a deterministic idempotency key for a birthday message.
 */
export function buildBirthdayIdempotencyKey(
  userId: string,
  contactId: string,
  birthdayYear: number
): string {
  return `bday:${userId}:${contactId}:${birthdayYear}`;
}

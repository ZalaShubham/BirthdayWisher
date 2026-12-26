import {
  calculateAge,
  parseZonedDate,
  resolveBirthdayForYear,
  toZonedDayjs,
} from '@birthdaywisher/utils';
import type {
  BirthdayCalendarDTO,
  BirthdayOccurrenceDTO,
  BirthdayOverviewDTO,
} from '@birthdaywisher/shared-types';
import { ContactModel, type IContact } from '../models/Contact.model.js';
import { UserModel } from '../models/User.model.js';
import { AppError } from '../utils/errors.js';

function computeNextOccurrence(
  contact: IContact,
  localToday: ReturnType<typeof toZonedDayjs>,
  userTimezone: string,
  leapYearFallback: 'feb_28' | 'mar_1',
  defaultSendTime: string
): BirthdayOccurrenceDTO {
  const currentYear = localToday.year();
  const thisYearResolved = resolveBirthdayForYear(
    contact.birthdayMonth,
    contact.birthdayDay,
    currentYear,
    leapYearFallback
  );

  let candidate = parseZonedDate(
    `${currentYear}-${String(thisYearResolved.month).padStart(2, '0')}-${String(thisYearResolved.day).padStart(2, '0')}`,
    userTimezone
  ).startOf('day');

  let targetYear = currentYear;
  let resolved = thisYearResolved;

  if (candidate.isBefore(localToday, 'day')) {
    targetYear = currentYear + 1;
    resolved = resolveBirthdayForYear(
      contact.birthdayMonth,
      contact.birthdayDay,
      targetYear,
      leapYearFallback
    );
    candidate = parseZonedDate(
      `${targetYear}-${String(resolved.month).padStart(2, '0')}-${String(resolved.day).padStart(2, '0')}`,
      userTimezone
    ).startOf('day');
  }

  const daysUntil = candidate.diff(localToday, 'day');

  return {
    contact: contact.toDTO(),
    effectiveMonth: resolved.month,
    effectiveDay: resolved.day,
    targetYear,
    daysUntil,
    turningAge: calculateAge(contact.birthYear, targetYear),
    effectiveSendTime: contact.customSendTime || defaultSendTime,
  };
}

export async function getBirthdaysOverview(
  userId: string,
  daysAhead = 30,
  referenceNow: Date = new Date()
): Promise<BirthdayOverviewDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const localToday = toZonedDayjs(referenceNow, user.timezone).startOf('day');
  const contacts = await ContactModel.find({
    userId,
    deletedAt: null,
    enabled: true,
  }).sort({ fullName: 1 });

  const occurrences = contacts.map((c) =>
    computeNextOccurrence(
      c,
      localToday,
      user.timezone,
      user.leapYearFallback,
      user.defaultSendTime
    )
  );

  occurrences.sort((a, b) =>
    a.daysUntil !== b.daysUntil
      ? a.daysUntil - b.daysUntil
      : a.contact.fullName.localeCompare(b.contact.fullName)
  );

  return {
    timezone: user.timezone,
    localDate: localToday.format('YYYY-MM-DD'),
    today: occurrences.filter((o) => o.daysUntil === 0),
    tomorrow: occurrences.filter((o) => o.daysUntil === 1),
    upcoming: occurrences.filter((o) => o.daysUntil >= 0 && o.daysUntil <= daysAhead),
  };
}

export async function getMonthlyBirthdayCalendar(
  userId: string,
  year: number,
  month: number,
  referenceNow: Date = new Date()
): Promise<BirthdayCalendarDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const localToday = toZonedDayjs(referenceNow, user.timezone).startOf('day');
  const contacts = await ContactModel.find({
    userId,
    deletedAt: null,
    enabled: true,
  }).sort({ fullName: 1 });

  const occurrences: BirthdayOccurrenceDTO[] = [];
  for (const contact of contacts) {
    const resolved = resolveBirthdayForYear(
      contact.birthdayMonth,
      contact.birthdayDay,
      year,
      user.leapYearFallback
    );
    if (resolved.month === month) {
      const targetDate = parseZonedDate(
        `${year}-${String(resolved.month).padStart(2, '0')}-${String(resolved.day).padStart(2, '0')}`,
        user.timezone
      ).startOf('day');

      occurrences.push({
        contact: contact.toDTO(),
        effectiveMonth: resolved.month,
        effectiveDay: resolved.day,
        targetYear: year,
        daysUntil: targetDate.diff(localToday, 'day'),
        turningAge: calculateAge(contact.birthYear, year),
        effectiveSendTime: contact.customSendTime || user.defaultSendTime,
      });
    }
  }

  occurrences.sort((a, b) =>
    a.effectiveDay !== b.effectiveDay
      ? a.effectiveDay - b.effectiveDay
      : a.contact.fullName.localeCompare(b.contact.fullName)
  );

  return {
    year,
    month,
    timezone: user.timezone,
    occurrences,
  };
}

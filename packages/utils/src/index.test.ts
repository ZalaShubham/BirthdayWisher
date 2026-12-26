import { describe, expect, it } from 'vitest';
import {
  buildBirthdayIdempotencyKey,
  buildWhatsAppPrefilledLink,
  calculateAge,
  isBirthdayOnDate,
  renderWishTemplate,
  resolveBirthdayForYear,
} from './index.js';

describe('@birthdaywisher/utils', () => {
  it('resolves Feb 29 birthdays according to leap-year fallback', () => {
    expect(resolveBirthdayForYear(2, 29, 2024, 'feb_28')).toEqual({ month: 2, day: 29 });
    expect(resolveBirthdayForYear(2, 29, 2025, 'feb_28')).toEqual({ month: 2, day: 28 });
    expect(resolveBirthdayForYear(2, 29, 2025, 'mar_1')).toEqual({ month: 3, day: 1 });
  });

  it('checks birthday in user timezone', () => {
    // 2026-05-14T20:00:00Z is 2026-05-15T01:30:00+05:30 in Asia/Kolkata
    const utcInstant = '2026-05-14T20:00:00Z';
    expect(isBirthdayOnDate(5, 15, utcInstant, 'Asia/Kolkata')).toBe(true);
    expect(isBirthdayOnDate(5, 14, utcInstant, 'UTC')).toBe(true);
    expect(isBirthdayOnDate(5, 15, utcInstant, 'UTC')).toBe(false);
  });

  it('does not calculate age when birthYear is unknown', () => {
    expect(calculateAge(undefined, 2026)).toBeNull();
    expect(calculateAge(null, 2026)).toBeNull();
    expect(calculateAge(1996, 2026)).toBe(30);
  });

  it('renders wish templates cleanly with and without birthYear', () => {
    const rendered = renderWishTemplate('Happy {{age}}th Birthday {{firstName}} from {{senderName}}!', {
      fullName: 'Aarav Sharma',
      birthYear: 1996,
      targetYear: 2026,
      senderName: 'Riya',
    });
    expect(rendered).toBe('Happy 30th Birthday Aarav from Riya!');

    const withoutYear = renderWishTemplate('Happy Birthday {{firstName}}! {{age}}', {
      fullName: 'Aarav Sharma',
    });
    expect(withoutYear).toBe('Happy Birthday Aarav!');
  });

  it('builds valid wa.me prefilled links and idempotency keys', () => {
    expect(buildWhatsAppPrefilledLink('+919876543210', 'Happy Birthday!')).toBe(
      'https://wa.me/919876543210?text=Happy%20Birthday!'
    );
    expect(buildBirthdayIdempotencyKey('u1', 'c1', 2026)).toBe('bday:u1:c1:2026');
  });
});

import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { dayjs } from '@birthdaywisher/utils';
import { createApp } from './app.js';
import { ContactModel } from './models/Contact.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';
import {
  getBirthdaysOverview,
  getMonthlyBirthdayCalendar,
} from './services/birthday.service.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_birthdays_test';

describe('Phase 4: Birthday Management Service & API', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      ContactModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('calculates today, tomorrow, upcoming, unknown birthYear, and excludes disabled/deleted', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya',
      email: 'riya.bday@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.tokens.accessToken as string;

    const refNow = new Date('2026-05-15T06:00:00+05:30');

    await ContactModel.create([
      {
        userId,
        fullName: 'Today Person',
        firstName: 'Today',
        phoneNumber: '+919800000101',
        birthdayDay: 15,
        birthdayMonth: 5,
        birthYear: 1996,
        enabled: true,
      },
      {
        userId,
        fullName: 'Tomorrow NoYear',
        firstName: 'Tomorrow',
        phoneNumber: '+919800000102',
        birthdayDay: 16,
        birthdayMonth: 5,
        birthYear: null,
        customSendTime: '09:15',
        enabled: true,
      },
      {
        userId,
        fullName: 'Disabled Person',
        firstName: 'Disabled',
        phoneNumber: '+919800000103',
        birthdayDay: 15,
        birthdayMonth: 5,
        enabled: false,
      },
      {
        userId,
        fullName: 'Deleted Person',
        firstName: 'Deleted',
        phoneNumber: '+919800000104',
        birthdayDay: 15,
        birthdayMonth: 5,
        enabled: true,
        deletedAt: new Date(),
      },
    ]);

    const overview = await getBirthdaysOverview(userId, 30, refNow);
    expect(overview.today).toHaveLength(1);
    expect(overview.today[0]?.contact.fullName).toBe('Today Person');
    expect(overview.today[0]?.turningAge).toBe(30);
    expect(overview.today[0]?.effectiveSendTime).toBe('08:00');

    expect(overview.tomorrow).toHaveLength(1);
    expect(overview.tomorrow[0]?.contact.fullName).toBe('Tomorrow NoYear');
    expect(overview.tomorrow[0]?.turningAge).toBeNull();
    expect(overview.tomorrow[0]?.effectiveSendTime).toBe('09:15');

    // HTTP endpoints work
    const httpOverview = await request(app)
      .get('/api/v1/birthdays/overview?days=30')
      .set('Authorization', `Bearer ${token}`);
    expect(httpOverview.status).toBe(200);
    expect(httpOverview.body.data.timezone).toBe('Asia/Kolkata');
  });

  it('applies Feb 29 leap-year fallback (feb_28 vs mar_1) on calendar & overview', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Leap Tester',
      email: 'leap@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.tokens.accessToken as string;

    await ContactModel.create({
      userId,
      fullName: 'Leap Baby',
      firstName: 'Leap',
      phoneNumber: '+919800000201',
      birthdayDay: 29,
      birthdayMonth: 2,
      birthYear: 2000,
      enabled: true,
    });

    // Default fallback is feb_28 in non-leap year 2026
    const febCal = await getMonthlyBirthdayCalendar(userId, 2026, 2);
    expect(febCal.occurrences).toHaveLength(1);
    expect(febCal.occurrences[0]?.effectiveDay).toBe(28);
    expect(febCal.occurrences[0]?.turningAge).toBe(26);

    // Switch user preference to mar_1
    await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ leapYearFallback: 'mar_1' });

    const marCal = await getMonthlyBirthdayCalendar(userId, 2026, 3);
    expect(marCal.occurrences).toHaveLength(1);
    expect(marCal.occurrences[0]?.effectiveMonth).toBe(3);
    expect(marCal.occurrences[0]?.effectiveDay).toBe(1);

    const httpCal = await request(app)
      .get(`/api/v1/birthdays/calendar?year=2026&month=3`)
      .set('Authorization', `Bearer ${token}`);
    expect(httpCal.status).toBe(200);
    expect(httpCal.body.data.occurrences).toHaveLength(1);
    expect(dayjs().isValid()).toBe(true);
  });
});

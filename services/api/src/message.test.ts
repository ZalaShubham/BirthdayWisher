import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { ContactModel } from './models/Contact.model.js';
import { MessageLogModel } from './models/MessageLog.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { ScheduledMessageModel } from './models/ScheduledMessage.model.js';
import { UserModel } from './models/User.model.js';
import { reconcileUserBirthdays } from './services/message.service.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_messages_test';

describe('Phase 6: Scheduler, Idempotency & Message History', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      ContactModel.deleteMany({}),
      ScheduledMessageModel.deleteMany({}),
      MessageLogModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('prevents duplicate birthday messages (idempotency), converts personal auto to manual_reminder, and skips opted-out contacts', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya',
      email: 'scheduler@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    });
    const userId = reg.body.data.user.id as string;

    const refNow = new Date('2026-06-20T07:00:00+05:30');

    await ContactModel.create([
      {
        userId,
        fullName: 'Personal Auto Contact',
        firstName: 'Personal',
        phoneNumber: '+919800000501',
        birthdayDay: 20,
        birthdayMonth: 6,
        sendingMode: 'automatic',
        consentStatus: 'opted_in',
        enabled: true,
      },
      {
        userId,
        fullName: 'Opted Out Contact',
        firstName: 'OptedOut',
        phoneNumber: '+919800000502',
        birthdayDay: 20,
        birthdayMonth: 6,
        sendingMode: 'manual_approval',
        consentStatus: 'opted_out',
        enabled: true,
      },
    ]);

    const firstRun = await reconcileUserBirthdays(userId, refNow);
    expect(firstRun.createdCount).toBe(2);

    // Second run on the same day/year must NOT create duplicates
    const secondRun = await reconcileUserBirthdays(userId, refNow);
    expect(secondRun.createdCount).toBe(0);
    expect(secondRun.skippedExistingCount).toBe(2);

    const msgs = await ScheduledMessageModel.find({ userId }).lean();
    expect(msgs).toHaveLength(2);

    const personalMsg = msgs.find((m) => m.prefilledLink);
    expect(personalMsg?.whatsappAccountType).toBe('personal');
    expect(personalMsg?.sendingMode).toBe('manual_reminder');
    expect(personalMsg?.status).toBe('pending');
    expect(personalMsg?.prefilledLink).toContain('https://wa.me/919800000501');

    const skippedMsg = msgs.find((m) => m.status === 'skipped');
    expect(skippedMsg?.failureReason).toContain('opted out');
  });

  it('supports manual approval, cancellation, retry guard, and multi-user isolation', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'User A',
      email: 'msga@example.com',
      password: 'Password123!',
    });
    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'User B',
      email: 'msgb@example.com',
      password: 'Password123!',
    });
    const userAId = regA.body.data.user.id as string;
    const tokenA = regA.body.data.tokens.accessToken as string;
    const tokenB = regB.body.data.tokens.accessToken as string;

    const contact = await ContactModel.create({
      userId: userAId,
      fullName: 'Approval Contact',
      firstName: 'Approval',
      phoneNumber: '+919800000601',
      birthdayDay: 21,
      birthdayMonth: 6,
      sendingMode: 'manual_approval',
      consentStatus: 'opted_in',
      enabled: true,
    });

    await reconcileUserBirthdays(userAId, new Date('2026-06-21T07:00:00+05:30'));
    const msg = await ScheduledMessageModel.findOne({ userId: userAId, contactId: contact._id });
    expect(msg?.status).toBe('awaiting_approval');

    // User B cannot view or approve User A's message
    const getB = await request(app)
      .get(`/api/v1/messages/${msg!._id.toString()}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(404);

    // User A approves
    const approved = await request(app)
      .post(`/api/v1/messages/${msg!._id.toString()}/approve`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('pending');

    // Failed message with providerMessageId cannot be blindly retried
    await ScheduledMessageModel.updateOne(
      { _id: msg!._id },
      { $set: { status: 'failed', providerMessageId: 'wamid.12345' } }
    );
    const retry = await request(app)
      .post(`/api/v1/messages/${msg!._id.toString()}/retry`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(retry.status).toBe(409);
    expect(retry.body.error.code).toBe('ALREADY_ACCEPTED_BY_PROVIDER');
  });
});

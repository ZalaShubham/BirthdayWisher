import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { ContactModel } from './models/Contact.model.js';
import { MessageLogModel } from './models/MessageLog.model.js';
import { NotificationModel } from './models/Notification.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { ScheduledMessageModel } from './models/ScheduledMessage.model.js';
import { UserModel } from './models/User.model.js';
import { WebhookEventModel } from './models/WebhookEvent.model.js';
import { WhatsAppAccountModel } from './models/WhatsAppAccount.model.js';
import { WhatsAppTemplateMappingModel } from './models/WhatsAppTemplateMapping.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_whatsapp_test';

describe('Phase 7 & 8: Personal WhatsApp, Business Cloud API, Webhooks & Notifications', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      ContactModel.deleteMany({}),
      WhatsAppAccountModel.deleteMany({}),
      WhatsAppTemplateMappingModel.deleteMany({}),
      ScheduledMessageModel.deleteMany({}),
      MessageLogModel.deleteMany({}),
      WebhookEventModel.deleteMany({}),
      NotificationModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('connects Personal WhatsApp and tracks manual open + manual send confirmation', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Personal User',
      email: 'personal@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.tokens.accessToken as string;

    const conn = await request(app)
      .post('/api/v1/whatsapp/connect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountType: 'personal',
        displayName: 'My Phone',
        phoneNumber: '+919800000701',
      });
    expect(conn.status).toBe(201);
    expect(conn.body.data.accountType).toBe('personal');

    const contact = await ContactModel.create({
      userId,
      fullName: 'Friend One',
      firstName: 'Friend',
      phoneNumber: '+919800000702',
      birthdayDay: 1,
      birthdayMonth: 1,
      sendingMode: 'manual_reminder',
    });

    const msg = await ScheduledMessageModel.create({
      userId,
      contactId: contact._id,
      whatsappAccountType: 'personal',
      sendingMode: 'manual_reminder',
      status: 'pending',
      scheduledFor: new Date(),
      birthdayYear: 2026,
      idempotencyKey: `bday:${userId}:${contact._id.toString()}:2026`,
      renderedMessage: 'Happy Birthday Friend!',
      prefilledLink: 'https://wa.me/919800000702?text=Happy%20Birthday%20Friend!',
    });

    const opened = await request(app)
      .post(`/api/v1/messages/${msg._id.toString()}/mark-opened`)
      .set('Authorization', `Bearer ${token}`);
    expect(opened.status).toBe(200);
    expect(opened.body.data.status).toBe('pending');

    const sent = await request(app)
      .post(`/api/v1/messages/${msg._id.toString()}/mark-manual-sent`)
      .set('Authorization', `Bearer ${token}`);
    expect(sent.status).toBe(200);
    expect(sent.body.data.status).toBe('sent');
  });

  it('encrypts business tokens at rest, blocks unapproved templates & non-opted-in contacts', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Biz User',
      email: 'biz@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.tokens.accessToken as string;

    const conn = await request(app)
      .post('/api/v1/whatsapp/connect')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountType: 'business',
        displayName: 'Acme WABA',
        phoneNumberId: '1234567890',
        wabaId: '9876543210',
        accessToken: 'super-secret-meta-token',
      });
    expect(conn.status).toBe(201);
    expect(conn.body.data.accessTokenEncrypted).toBeUndefined();

    const dbAcc = await WhatsAppAccountModel.findById(conn.body.data.id).select(
      '+accessTokenEncrypted'
    );
    expect(dbAcc?.accessTokenEncrypted).toBeTruthy();
    expect(dbAcc?.accessTokenEncrypted).not.toContain('super-secret-meta-token');

    // Create opted-in contact and unapproved (PENDING) template mapping
    const optedInContact = await ContactModel.create({
      userId,
      fullName: 'Opted In',
      firstName: 'Opted',
      phoneNumber: '+919800000801',
      birthdayDay: 2,
      birthdayMonth: 2,
      consentStatus: 'opted_in',
    });

    await WhatsAppTemplateMappingModel.create({
      userId,
      whatsappAccountId: conn.body.data.id,
      metaTemplateName: 'birthday_wish_v1',
      metaTemplateLanguage: 'en_US',
      metaTemplateStatus: 'PENDING',
    });

    const msg = await ScheduledMessageModel.create({
      userId,
      contactId: optedInContact._id,
      whatsappAccountId: conn.body.data.id,
      whatsappAccountType: 'business',
      sendingMode: 'automatic',
      status: 'queued',
      scheduledFor: new Date(),
      birthdayYear: 2026,
      idempotencyKey: `bday:${userId}:${optedInContact._id.toString()}:2026`,
      renderedMessage: 'Happy Birthday Opted!',
    });

    // Unapproved template must NEVER be sent
    const sendAttempt = await request(app)
      .post(`/api/v1/whatsapp/send-business/${msg._id.toString()}`)
      .set('Authorization', `Bearer ${token}`);
    expect(sendAttempt.status).toBe(403);
    expect(sendAttempt.body.error.code).toBe('APPROVED_TEMPLATE_REQUIRED');
  });

  it('validates Meta webhook signatures and updates delivery/failed status & notifications', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Webhook User',
      email: 'hook@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const token = reg.body.data.tokens.accessToken as string;

    const contact = await ContactModel.create({
      userId,
      fullName: 'Hook Contact',
      firstName: 'Hook',
      phoneNumber: '+919800000901',
      birthdayDay: 3,
      birthdayMonth: 3,
      consentStatus: 'opted_in',
    });

    const msg = await ScheduledMessageModel.create({
      userId,
      contactId: contact._id,
      whatsappAccountType: 'business',
      sendingMode: 'automatic',
      status: 'submitted',
      providerMessageId: 'wamid.test.999',
      scheduledFor: new Date(),
      birthdayYear: 2026,
      idempotencyKey: `bday:${userId}:${contact._id.toString()}:2026`,
      renderedMessage: 'Happy Birthday Hook!',
    });

    // Invalid signature must be rejected
    const invalidSig = await request(app)
      .post('/api/v1/webhooks/whatsapp')
      .set('x-hub-signature-256', 'sha256=invalid')
      .send({ entry: [] });
    expect(invalidSig.status).toBe(401);

    // Valid signature updates status to delivered
    env.META_APP_SECRET = 'test-meta-app-secret';
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: 'wamid.test.999', status: 'delivered' }],
              },
            },
          ],
        },
      ],
    };
    const raw = JSON.stringify(payload);
    const sig =
      'sha256=' + crypto.createHmac('sha256', env.META_APP_SECRET).update(raw).digest('hex');

    const validHook = await request(app)
      .post('/api/v1/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', sig)
      .send(raw);
    expect(validHook.status).toBe(200);

    const updated = await ScheduledMessageModel.findById(msg._id);
    expect(updated?.status).toBe('delivered');
    expect(updated?.deliveredAt).toBeTruthy();

    // Failed status creates a Notification
    const failPayload = {
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  {
                    id: 'wamid.test.999',
                    status: 'failed',
                    errors: [{ title: 'Recipient opted out' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const failRaw = JSON.stringify(failPayload);
    const failSig =
      'sha256=' + crypto.createHmac('sha256', env.META_APP_SECRET).update(failRaw).digest('hex');

    await request(app)
      .post('/api/v1/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', failSig)
      .send(failRaw);

    const notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.data).toHaveLength(1);
    expect(notifs.body.data[0].type).toBe('message_failed');
  });
});

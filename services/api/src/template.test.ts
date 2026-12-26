import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { ContactModel } from './models/Contact.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';
import { WishTemplateModel } from './models/WishTemplate.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_templates_test';

async function registerUser(app: ReturnType<typeof createApp>, email: string) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Riya Sender',
    email,
    password: 'Password123!',
  });
  return res.body.data.tokens.accessToken as string;
}

describe('Phase 5: Wish Template API', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      ContactModel.deleteMany({}),
      WishTemplateModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('seeds starter templates, enforces single default, and isolates users', async () => {
    const tokenA = await registerUser(app, 'tpla@example.com');
    const tokenB = await registerUser(app, 'tplb@example.com');

    const initial = await request(app)
      .get('/api/v1/templates')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(initial.status).toBe(200);
    expect(initial.body.data.length).toBeGreaterThanOrEqual(4);
    expect(initial.body.data.filter((t: { isDefault: boolean }) => t.isDefault)).toHaveLength(1);

    const created = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Custom Default',
        content: 'Happy Birthday {{firstName}} from {{senderName}}!',
        isDefault: true,
      });
    expect(created.status).toBe(201);
    const customId = created.body.data.id;

    const afterList = await request(app)
      .get('/api/v1/templates')
      .set('Authorization', `Bearer ${tokenA}`);
    const defaults = afterList.body.data.filter((t: { isDefault: boolean }) => t.isDefault);
    expect(defaults).toHaveLength(1);
    expect(defaults[0].id).toBe(customId);

    // User B cannot update or delete User A's template
    const patchB = await request(app)
      .patch(`/api/v1/templates/${customId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Hacked' });
    expect(patchB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/v1/templates/${customId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.status).toBe(404);
  });

  it('previews template against real contact and omits age when birthYear is unknown', async () => {
    const token = await registerUser(app, 'preview@example.com');

    const contactNoYear = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Ananya Rao',
        phoneNumber: '+919800000301',
        birthdayDay: 10,
        birthdayMonth: 10,
        relationship: 'Colleague',
      });

    const preview = await request(app)
      .post('/api/v1/templates/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactId: contactNoYear.body.data.id,
        content: 'Happy Birthday {{firstName}} ({{relationship}})! {{age}} Best, {{senderName}}',
      });

    expect(preview.status).toBe(200);
    expect(preview.body.data.renderedMessage).toBe(
      'Happy Birthday Ananya (Colleague)! Best, Riya Sender'
    );
  });
});

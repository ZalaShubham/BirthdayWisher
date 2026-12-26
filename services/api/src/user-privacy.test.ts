import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { ContactModel } from './models/Contact.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_privacy_test';

describe('Phase 11: User Data Export & Account Deletion', () => {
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

  it('exports user data without secrets and revokes access on account deletion', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Privacy Tester',
      email: 'privacy@example.com',
      password: 'Password123!',
    });
    const token = reg.body.data.tokens.accessToken as string;

    await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Export Contact',
        phoneNumber: '+919800000999',
        birthdayDay: 14,
        birthdayMonth: 7,
      });

    const exported = await request(app)
      .get('/api/v1/users/me/export')
      .set('Authorization', `Bearer ${token}`);
    expect(exported.status).toBe(200);
    expect(exported.body.data.user.passwordHash).toBeUndefined();
    expect(exported.body.data.contacts).toHaveLength(1);

    const del = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const afterDelete = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.status).toBe(401);
  });
});

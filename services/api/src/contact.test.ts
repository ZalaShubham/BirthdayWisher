import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { ContactModel } from './models/Contact.model.js';
import { ContactImportJobModel } from './models/ContactImportJob.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_contacts_test';

async function registerUser(app: ReturnType<typeof createApp>, email: string) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: email.split('@')[0],
    email,
    password: 'Password123!',
  });
  return res.body.data.tokens.accessToken as string;
}

describe('Phase 3: Contact Management API', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      ContactModel.deleteMany({}),
      ContactImportJobModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('creates, updates, soft-deletes, restores, and enforces duplicate phone detection', async () => {
    const token = await registerUser(app, 'owner@example.com');

    const created = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Aarav Sharma',
        phoneNumber: '+919876543210',
        birthdayDay: 15,
        birthdayMonth: 5,
        birthYear: 1995,
        relationship: 'Friend',
        consentStatus: 'opted_in',
      });

    expect(created.status).toBe(201);
    const contactId = created.body.data.id;
    expect(created.body.data.firstName).toBe('Aarav');
    expect(created.body.data.consentTimestamp).toBeTruthy();

    // Duplicate phone rejected
    const dup = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Aarav Duplicate',
        phoneNumber: '+919876543210',
        birthdayDay: 10,
        birthdayMonth: 6,
      });
    expect(dup.status).toBe(409);

    // Invalid date rejected (Feb 30)
    const invalidDate = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Invalid Date',
        phoneNumber: '+919876543211',
        birthdayDay: 30,
        birthdayMonth: 2,
      });
    expect(invalidDate.status).toBe(400);

    // Soft delete
    const del = await request(app)
      .delete(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.data.deletedAt).toBeTruthy();

    // Restore
    const restored = await request(app)
      .post(`/api/v1/contacts/${contactId}/restore`)
      .set('Authorization', `Bearer ${token}`);
    expect(restored.status).toBe(200);
    expect(restored.body.data.deletedAt).toBeNull();
  });

  it('prevents cross-user access to contacts (multi-user isolation)', async () => {
    const tokenA = await registerUser(app, 'usera@example.com');
    const tokenB = await registerUser(app, 'userb@example.com');

    const created = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Secret Contact',
        phoneNumber: '+919800000001',
        birthdayDay: 1,
        birthdayMonth: 1,
      });
    const contactId = created.body.data.id;

    const getB = await request(app)
      .get(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(404);

    const patchB = await request(app)
      .patch(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ fullName: 'Hacked' });
    expect(patchB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.status).toBe(404);
  });

  it('supports CSV import preview, commit, search, and export', async () => {
    const token = await registerUser(app, 'importer@example.com');

    await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Existing Person',
        phoneNumber: '+919999999991',
        birthdayDay: 12,
        birthdayMonth: 8,
      });

    const rows = [
      { Name: 'Priya Verma', Phone: '+919999999992', Day: '29', Month: '2', Year: '1996' },
      { Name: 'Existing Dup', Phone: '+919999999991', Day: '12', Month: '8', Year: '' },
      { Name: 'Bad Phone', Phone: '12345', Day: '5', Month: '5', Year: '' },
    ];
    const mapping = {
      fullName: 'Name',
      phoneNumber: 'Phone',
      birthdayDay: 'Day',
      birthdayMonth: 'Month',
      birthYear: 'Year',
    };

    const preview = await request(app)
      .post('/api/v1/contacts/import/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({ source: 'csv', fileName: 'friends.csv', rows, mapping });

    expect(preview.status).toBe(200);
    expect(preview.body.data.validRows).toHaveLength(1);
    expect(preview.body.data.duplicateRows).toHaveLength(1);
    expect(preview.body.data.invalidRows).toHaveLength(1);

    const commit = await request(app)
      .post('/api/v1/contacts/import/commit')
      .set('Authorization', `Bearer ${token}`)
      .send({ source: 'csv', fileName: 'friends.csv', rows, mapping });

    expect(commit.status).toBe(201);
    expect(commit.body.data.importedCount).toBe(1);
    expect(commit.body.data.skippedDuplicateCount).toBe(1);
    expect(commit.body.data.invalidCount).toBe(1);

    const search = await request(app)
      .get('/api/v1/contacts?search=Priya')
      .set('Authorization', `Bearer ${token}`);
    expect(search.status).toBe(200);
    expect(search.body.data.items).toHaveLength(1);

    const exported = await request(app)
      .get('/api/v1/contacts/export')
      .set('Authorization', `Bearer ${token}`);
    expect(exported.status).toBe(200);
    expect(exported.text).toContain('Priya Verma');
  });
});

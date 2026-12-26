import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { AuditLogModel } from './models/AuditLog.model.js';
import { RefreshTokenModel } from './models/RefreshToken.model.js';
import { UserModel } from './models/User.model.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/birthdaywisher_admin_test';

describe('Phase 10: Admin RBAC, Metrics & Audit Logs', () => {
  const app = createApp();

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('blocks non-admin users with 403 and allows admins to manage users with audit logs', async () => {
    const userReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'Password123!',
    });
    const userId = userReg.body.data.user.id as string;
    const userToken = userReg.body.data.tokens.accessToken as string;

    const forbidden = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    // Create admin user and log in
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123!',
    });
    await UserModel.updateOne({ _id: adminReg.body.data.user.id }, { $set: { role: 'admin' } });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    const adminToken = adminLogin.body.data.tokens.accessToken as string;

    const metrics = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(metrics.status).toBe(200);
    expect(metrics.body.data.users.total).toBe(2);

    // Suspend regular user
    const suspend = await request(app)
      .patch(`/api/v1/admin/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'suspended' });
    expect(suspend.status).toBe(200);
    expect(suspend.body.data.status).toBe('suspended');

    // Suspended user cannot access protected routes
    const blocked = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(blocked.status).toBe(401);

    // Audit log recorded
    const logs = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data).toHaveLength(1);
    expect(logs.body.data[0].action).toBe('user.status.suspended');
  });
});

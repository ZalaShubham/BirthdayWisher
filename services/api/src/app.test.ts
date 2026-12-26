import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

describe('API Health Endpoints', () => {
  const app = createApp();

  it('GET /health returns structured health response', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('@birthdaywisher/api');
    expect(res.body.data.dependencies).toHaveProperty('mongodb');
    expect(res.body.data.dependencies).toHaveProperty('redis');
  });

  it('GET /api/v1/health returns structured health response', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.version).toBe('1.0.0');
  });

  it('GET /unknown returns 404 JSON error', async () => {
    const res = await request(app).get('/api/v1/unknown-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

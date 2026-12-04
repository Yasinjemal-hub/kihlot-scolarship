import { describe, it, expect } from 'vitest';
const request = require('supertest');
const { createApp } = require('../src/api/app');

describe('Phase 1: Express App & Health Check', () => {
  const app = createApp();

  it('GET /health returns 200 and service metadata', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('kihlot-scholarship-system');
    expect(['connected', 'disconnected']).toContain(res.body.database);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /unknown-route returns 404 JSON', async () => {
    const res = await request(app).get('/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not Found');
  });
});

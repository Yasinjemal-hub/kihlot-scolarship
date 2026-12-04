import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
const { createApp } = require('../src/api/app');
const { createRateLimiter } = require('../src/api/middlewares/rateLimiter');

describe('Phase 7: Security & Quality Assurance', () => {
  it('hides x-powered-by and sets Helmet security headers', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('enforces rate limiting and returns 429 with Retry-After', async () => {
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, max: 2 }));
    app.get('/ping', (_req, res) => res.json({ ok: true }));

    const r1 = await request(app).get('/ping');
    const r2 = await request(app).get('/ping');
    const r3 = await request(app).get('/ping');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.error).toContain('Too many requests');
  });
});

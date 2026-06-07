import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

// F1 regression: named throttler scoping. default=120/min global,
// auth=10/min opt-in, otp=8/min opt-in; non-auth routes never see the strict buckets.
describeSuite('Throttler scoping (F1/F2 regression)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp('mock');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health survives well past 5 req/min (default bucket = 120, not otp = 8)', async () => {
    for (let i = 0; i < 30; i++) {
      const res = await request(app.getHttpServer()).get('/health');
      expect(res.status).toBe(200);
    }
  });

  it('POST /auth/login is capped by the auth bucket (10), not the otp bucket (8)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'nobody@example.cd', password: 'WrongPass!' });
      statuses.push(res.status);
    }
    // First 10 reach the handler (401 invalid creds); the 11th+ are rate-limited.
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10).some((s) => s === 429)).toBe(true);
  });

  it('POST /auth/otp/verify is capped by the otp bucket (8)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post('/auth/otp/verify')
        .send({ identifier: 'nobody@example.cd', purpose: 'verify_email', code: '000000' });
      statuses.push(res.status);
    }
    // First 8 reach the handler (410 OTP_EXPIRED — no active otp); the 9th+ rate-limited.
    expect(statuses.slice(0, 8).every((s) => s === 410)).toBe(true);
    expect(statuses.slice(8).some((s) => s === 429)).toBe(true);
  });
});

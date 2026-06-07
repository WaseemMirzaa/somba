import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';

// Auth contract tests are data-dependent (write to in-memory repos).
// In live mode Sql repos are stubs (NOT_IMPLEMENTED), so skip entirely.
// TODO(P10): unskip when Sql repos land
const describeSuite = isLive ? describe.skip : describe;

describeSuite('Auth contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp('mock');
  });

  afterAll(async () => {
    await app.close();
  });

  let devOtp: string;
  let registeredIdentifier: string;
  let accessToken: string;
  let refreshToken: string;

  describe('register → otpVerify → login flow', () => {
    it('register buyer returns 201 with otpRequired:true and devOtp (non-prod)', async () => {
      const email = `test_${Date.now()}@example.cd`;
      registeredIdentifier = email;
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          role: 'buyer',
          name: 'Test User',
          email,
          password: 'Passw0rd!',
          language: 'fr',
        });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);
      expect(res.body.data.otpRequired).toBe(true);
      expect(typeof res.body.data.devOtp).toBe('string'); // non-prod: devOtp present
      devOtp = res.body.data.devOtp as string;
    });

    it('verify with devOtp returns tokens', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/otp/verify')
        .send({
          identifier: registeredIdentifier,
          purpose: 'verify_email',
          code: devOtp,
        });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(typeof res.body.data.accessToken).toBe('string');
      expect(typeof res.body.data.refreshToken).toBe('string');
    });
  });

  describe('login seeded users', () => {
    it('login usr_buyer1 (active) returns tokens', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'aline@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(typeof res.body.data.accessToken).toBe('string');
      accessToken = res.body.data.accessToken as string;
      refreshToken = res.body.data.refreshToken as string;
    });

    it('login with wrong password returns 401 AUTH.INVALID_CREDENTIALS', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'aline@example.cd', password: 'WrongPass!' });
      expect(res.status).toBe(401);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.INVALID_CREDENTIALS');
    });

    it('login usr_buyer2 (pending_verification) returns 403 AUTH.ACCOUNT_PENDING_VERIFICATION', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'jean@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.ACCOUNT_PENDING_VERIFICATION');
    });

    it('login usr_suspended1 (suspended) returns 403 AUTH.ACCOUNT_SUSPENDED', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'suspended@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.ACCOUNT_SUSPENDED');
    });

    it('login usr_banned1 (banned) returns 403 AUTH.ACCOUNT_BANNED', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'banned@example.cd', password: 'Passw0rd!' });
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.ACCOUNT_BANNED');
    });
  });

  describe('refresh and logout', () => {
    it('refresh rotates tokens and returns new pair', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(typeof res.body.data.accessToken).toBe('string');
      expect(typeof res.body.data.refreshToken).toBe('string');
      // Update tokens to the new rotated pair
      accessToken = res.body.data.accessToken as string;
      refreshToken = res.body.data.refreshToken as string;
    });

    it('logout revokes the token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it('subsequent refresh with revoked token returns 401 AUTH.REFRESH_INVALID', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken });
      expect(res.status).toBe(401);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.REFRESH_INVALID');
    });
  });
});

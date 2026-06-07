import * as request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';

// Account contract tests are data-dependent.
// In live mode Sql repos are stubs (NOT_IMPLEMENTED), so skip entirely.
// TODO(P10): unskip when Sql repos land
const describeSuite = isLive ? describe.skip : describe;

describeSuite('Account contract', () => {
  let app: INestApplication;
  let accessToken: string;
  let sellerToken: string;
  let createdAddressId: string;

  beforeAll(async () => {
    app = await createTestApp('mock');

    // Login as usr_buyer1 to get a token
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'aline@example.cd', password: 'Passw0rd!' });
    accessToken = loginRes.body.data.accessToken as string;

    // Login as usr_seller1 to test cross-user isolation
    const sellerLoginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'seller@example.cd', password: 'Passw0rd!' });
    sellerToken = sellerLoginRes.body.data.accessToken as string;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /me', () => {
    it('returns 401 AUTH.REFRESH_INVALID when unauthenticated', async () => {
      const res = await request(app.getHttpServer()).get('/me');
      expect(res.status).toBe(401);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('AUTH.REFRESH_INVALID');
    });

    it('returns PublicUser with no passwordHash key', async () => {
      const res = await request(app.getHttpServer())
        .get('/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      const data = res.body.data as Record<string, unknown>;
      // Must NOT expose passwordHash
      expect('passwordHash' in data).toBe(false);
      expect(data['id']).toBe('usr_buyer1');
      expect(data['role']).toBe('buyer');
      expect(typeof data['name']).toBe('string');
    });
  });

  describe('POST /me/addresses', () => {
    it('creates a new address and returns 201', async () => {
      const res = await request(app.getHttpServer())
        .post('/me/addresses')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          recipient: 'Aline Mbala',
          phone: '+243810000002',
          city: 'Kinshasa',
          commune: 'Gombe',
          street: '20 Av. Test',
          geoLat: -4.3,
          geoLong: 15.3,
          isDefault: false,
        });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);
      expect(typeof res.body.data.id).toBe('string');
      expect(res.body.data.userId).toBe('usr_buyer1');
      createdAddressId = res.body.data.id as string;
    });
  });

  describe('Cross-user address access', () => {
    it('seller trying to update buyer address returns 404 ACCOUNT.ADDRESS_NOT_FOUND', async () => {
      const res = await request(app.getHttpServer())
        .put('/me/addresses/addr_buyer1a')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({
          recipient: 'Hacker',
          phone: '+243810000004',
          city: 'Kinshasa',
          commune: 'Gombe',
          street: 'Bad Street',
          geoLat: -4.3,
          geoLong: 15.3,
          isDefault: false,
        });
      expect(res.status).toBe(404);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT.ADDRESS_NOT_FOUND');
    });

    it('seller trying to delete buyer address returns 404 ACCOUNT.ADDRESS_NOT_FOUND', async () => {
      const res = await request(app.getHttpServer())
        .delete('/me/addresses/addr_buyer1a')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(404);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT.ADDRESS_NOT_FOUND');
    });
  });

  describe('DELETE /me/addresses/:id', () => {
    it('owner can delete their own address', async () => {
      expect(createdAddressId).toBeDefined();
      const res = await request(app.getHttpServer())
        .delete(`/me/addresses/${createdAddressId}`)
        .set('Authorization', `Bearer ${accessToken}`);
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });
  });
});

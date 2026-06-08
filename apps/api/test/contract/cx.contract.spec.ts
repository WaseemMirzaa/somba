/**
 * P4b CX contract spec — reviews, wishlist, follow, disputes, cancel, reorder, account deletion.
 * Mock mode only.
 */
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';
import { driveOrderToDelivered } from '../helpers/fulfilment-chain';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

describeSuite('CX contract (P4b)', () => {
  let app: INestApplication;
  let buyerToken: string;
  let sellerToken: string;
  let riderToken: string;
  let warehouseToken: string;

  let deliveredOrderId: string;
  let deliveredItemId: string;
  let pendingOrderId: string;

  beforeAll(async () => {
    app = await createTestApp('mock');

    const loginBuyer = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'aline@example.cd', password: 'Passw0rd!' });
    buyerToken = loginBuyer.body.data.accessToken as string;

    const loginSeller = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'seller@example.cd', password: 'Passw0rd!' });
    sellerToken = loginSeller.body.data.accessToken as string;

    const loginRider = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'rider2@example.cd', password: 'Passw0rd!' });
    riderToken = loginRider.body.data.accessToken as string;

    const loginWarehouse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'wh@example.cd', password: 'Passw0rd!' });
    warehouseToken = loginWarehouse.body.data.accessToken as string;

    const delivered = await driveOrderToDelivered(app, {
      buyer: buyerToken,
      seller: sellerToken,
      rider: riderToken,
      warehouse: warehouseToken,
    });
    deliveredOrderId = delivered.orderId;
    deliveredItemId = delivered.orderItemId;

    await request(app.getHttpServer())
      .post('/cart')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ variantId: 'var_002', qty: 1 });
    const checkout = await request(app.getHttpServer())
      .post('/checkout')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ addressId: 'addr_buyer1a', paymentProvider: 'stripe' });
    pendingOrderId = checkout.body.data.id as string;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Reviews (Δ7)', () => {
    it('T1 POST /reviews on delivered item → published', async () => {
      const res = await request(app.getHttpServer())
        .post('/reviews')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          productId: 'prod_001',
          orderItemId: deliveredItemId,
          rating: 5,
          title: 'Great',
          comment: 'Loved it',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('published');
    });

    it('T1 duplicate review → 409 REVIEW.ALREADY_EXISTS', async () => {
      const res = await request(app.getHttpServer())
        .post('/reviews')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          productId: 'prod_001',
          orderItemId: deliveredItemId,
          rating: 4,
        });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('REVIEW.ALREADY_EXISTS');
    });

    it('T2 review non-delivered item → 422 REVIEW.NOT_VERIFIED_PURCHASE', async () => {
      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${pendingOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      const itemId = orderRes.body.data.items[0].id as string;

      const res = await request(app.getHttpServer())
        .post('/reviews')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ productId: 'prod_001', orderItemId: itemId, rating: 3 });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('REVIEW.NOT_VERIFIED_PURCHASE');
    });

    it('T3 GET /products/:id/reviews (public)', async () => {
      const res = await request(app.getHttpServer()).get('/products/prod_001/reviews');
      expect(res.status).toBe(200);
      expect(res.body.data.rows.length).toBeGreaterThan(0);
      expect(res.body.data.rows[0].status).toBe('published');
    });

    it('unauthenticated POST /reviews → 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/reviews')
        .send({ productId: 'prod_001', orderItemId: deliveredItemId, rating: 5 });
      expect(res.status).toBe(401);
    });
  });

  describe('Wishlist', () => {
    it('T4 add, list, idempotent add, remove', async () => {
      const add1 = await request(app.getHttpServer())
        .post('/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001' });
      expect(add1.status).toBe(201);

      const list = await request(app.getHttpServer())
        .get('/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(list.status).toBe(200);
      expect(list.body.data.rows.some((r: { variantId: string }) => r.variantId === 'var_001')).toBe(true);

      const add2 = await request(app.getHttpServer())
        .post('/wishlist')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001' });
      expect([200, 201]).toContain(add2.status);

      const del1 = await request(app.getHttpServer())
        .delete('/wishlist/var_001')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(del1.status).toBe(200);
      expect(del1.body.data.removed).toBe(true);

      const del2 = await request(app.getHttpServer())
        .delete('/wishlist/var_001')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(del2.status).toBe(200);
      expect(del2.body.data.removed).toBe(false);
    });
  });

  describe('Store follow', () => {
    it('T5 follow and unfollow boutique-kin', async () => {
      const follow = await request(app.getHttpServer())
        .post('/stores/boutique-kin/follow')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({});
      expect(follow.status).toBe(201);

      const unfollow = await request(app.getHttpServer())
        .delete('/stores/boutique-kin/follow')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(unfollow.status).toBe(200);
      expect(unfollow.body.data.following).toBe(false);
    });

    it('T5 unknown store → 404 STORE.NOT_FOUND', async () => {
      const res = await request(app.getHttpServer())
        .post('/stores/nonexistent/follow')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({});
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('STORE.NOT_FOUND');
    });
  });

  describe('Disputes', () => {
    let disputeId: string;

    it('T6 raise dispute → open', async () => {
      const res = await request(app.getHttpServer())
        .post('/disputes')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId: deliveredOrderId, message: 'Item not as described' });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('open');
      disputeId = res.body.data.id as string;
    });

    it('T6 duplicate dispute → 409 DISPUTE.ALREADY_OPEN', async () => {
      const res = await request(app.getHttpServer())
        .post('/disputes')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId: deliveredOrderId, message: 'Again' });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('DISPUTE.ALREADY_OPEN');
    });

    it('T6 list and get dispute', async () => {
      const list = await request(app.getHttpServer())
        .get('/disputes')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(list.status).toBe(200);
      expect(list.body.data.rows.some((d: { id: string }) => d.id === disputeId)).toBe(true);

      const one = await request(app.getHttpServer())
        .get(`/disputes/${disputeId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(one.status).toBe(200);
    });
  });

  describe('Cancel & reorder', () => {
    it('T7 cancel PENDING_PAYMENT order', async () => {
      const res = await request(app.getHttpServer())
        .post(`/orders/${pendingOrderId}/cancel`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ reason: 'changed mind' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('CANCELLED');
    });

    it('T7 cancel DELIVERED order → 409 ORDER.NOT_CANCELLABLE', async () => {
      const res = await request(app.getHttpServer())
        .post(`/orders/${deliveredOrderId}/cancel`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({});
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ORDER.CANCEL_NOT_ALLOWED');
    });

    it('T8 reorder adds items to cart', async () => {
      const res = await request(app.getHttpServer())
        .post(`/orders/${deliveredOrderId}/reorder`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({});
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
    });
  });

  describe('Account deletion', () => {
    it('T9 register, delete /me → deleted:true', async () => {
      const email = `cx_del_${Date.now()}@example.cd`;
      const reg = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          role: 'buyer',
          name: 'Delete Me',
          email,
          password: 'Passw0rd!',
          language: 'en',
        });
      const otp = reg.body.data.devOtp as string;

      await request(app.getHttpServer())
        .post('/auth/otp/verify')
        .send({ identifier: email, purpose: 'verify_email', code: otp });

      const login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: email, password: 'Passw0rd!' });
      const token = login.body.data.accessToken as string;

      const del = await request(app.getHttpServer())
        .delete('/me')
        .set('Authorization', `Bearer ${token}`);
      expect(del.status).toBe(200);
      expect(del.body.data.deleted).toBe(true);
      expect(typeof del.body.data.recoverUntil).toBe('string');
    });
  });
});

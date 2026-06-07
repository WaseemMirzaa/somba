import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

describeSuite('Commerce contract (P2)', () => {
  let app: INestApplication;
  let buyerToken: string;
  let cartItemId: string;
  let orderId: string;

  beforeAll(async () => {
    app = await createTestApp('mock');
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'aline@example.cd', password: 'Passw0rd!' });
    buyerToken = loginRes.body.data.accessToken as string;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Catalogue (public)', () => {
    it('GET /products returns active products', async () => {
      const res = await request(app.getHttpServer()).get('/products').set('Accept-Language', 'en');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(Array.isArray(res.body.data.rows)).toBe(true);
      expect(res.body.data.rows.length).toBeGreaterThan(0);
    });

    it('GET /home-feed returns banners and categories', async () => {
      const res = await request(app.getHttpServer()).get('/home-feed');
      expect(res.status).toBe(200);
      expect(res.body.data.categories.length).toBeGreaterThan(0);
    });

    it('GET /stores/boutique-kin returns storefront', async () => {
      const res = await request(app.getHttpServer()).get('/stores/boutique-kin');
      expect(res.status).toBe(200);
      expect(res.body.data.slug).toBe('boutique-kin');
    });
  });

  describe('Cart → checkout → payment', () => {
    it('POST /cart adds item', async () => {
      const res = await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001', qty: 1 });
      expect(res.status).toBe(201);
      expect(res.body.data.items.length).toBe(1);
      cartItemId = res.body.data.items[0].id as string;
    });

    it('POST /cart/promo applies WELCOME10', async () => {
      const res = await request(app.getHttpServer())
        .post('/cart/promo')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ code: 'WELCOME10' });
      expect(res.status).toBe(201);
      expect(res.body.data.promoCode).toBe('WELCOME10');
      expect(res.body.data.discount).toBeGreaterThan(0);
    });

    it('POST /checkout creates order', async () => {
      const res = await request(app.getHttpServer())
        .post('/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          addressId: 'addr_buyer1a',
          paymentProvider: 'stripe',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('PENDING_PAYMENT');
      orderId = res.body.data.id as string;
    });

    it('POST /payments captures stripe payment', async () => {
      const res = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId, provider: 'stripe' });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('captured');
      expect(res.body.data.order.status).toBe('PAID');
    });

    it('GET /orders/:id returns paid order', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('PAID');
    });

    it('DELETE /cart/:itemId on empty cart is 404', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/cart/${cartItemId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(404);
    });
  });
});

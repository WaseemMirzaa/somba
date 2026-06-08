/**
 * P4 Finance contract spec — commission accrual, clearance, payout lifecycle, analytics.
 * Mock mode only.
 */
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';
import { driveOrderToDelivered } from '../helpers/fulfilment-chain';
import { SellerEarningService } from '../../src/domains/finance/seller-earning.service';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

describeSuite('Finance contract (P4)', () => {
  let app: INestApplication;
  let buyerToken: string;
  let sellerToken: string;
  let riderToken: string;
  let warehouseToken: string;
  let adminToken: string;

  let payoutId: string;
  let earningId: string;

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

    const loginAdmin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'admin@somba.cd', password: 'Passw0rd!' });
    adminToken = loginAdmin.body.data.accessToken as string;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('C1 commission accrual on delivery', () => {
    it('POD creates seller earning with correct commission/net', async () => {
      const { orderItemId } = await driveOrderToDelivered(app, {
        buyer: buyerToken,
        seller: sellerToken,
        rider: riderToken,
        warehouse: warehouseToken,
      }, 'var_003');

      const res = await request(app.getHttpServer())
        .get('/seller/earnings')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(200);

      const row = res.body.data.rows.find(
        (e: { orderItemId: string }) => e.orderItemId === orderItemId,
      );
      expect(row).toBeDefined();
      earningId = row.id as string;

      const gross = row.gross as number;
      const commission = row.commission as number;
      const net = row.net as number;
      expect(commission).toBeCloseTo(Math.round(gross * 0.1 * 100) / 100, 1);
      expect(net).toBeCloseTo(gross - commission, 2);
      expect(row.codGated).toBe(false);
    });
  });

  describe('C6 clearance sweep', () => {
    it('forces pending non-COD earning to cleared', async () => {
      const svc = app.get(SellerEarningService);
      const future = new Date(Date.now() + 49 * 3600 * 1000);
      const result = await svc.sweepClearances(future);
      expect(result.swept).toBeGreaterThanOrEqual(1);

      const res = await request(app.getHttpServer())
        .get('/seller/earnings?status=cleared')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(200);
      const cleared = res.body.data.rows.find((e: { id: string }) => e.id === earningId);
      expect(cleared?.status).toBe('cleared');
    });
  });

  describe('C3 payout happy path', () => {
    it('seller requests payout → requested', async () => {
      const res = await request(app.getHttpServer())
        .post('/seller/payouts/request')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({});
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('requested');
      expect(res.body.data.amount).toBeGreaterThanOrEqual(10);
      payoutId = res.body.data.id as string;
    });

    it('cleared earning now has payoutId', async () => {
      const res = await request(app.getHttpServer())
        .get('/seller/earnings?status=cleared')
        .set('Authorization', `Bearer ${sellerToken}`);
      const row = res.body.data.rows.find((e: { id: string }) => e.id === earningId);
      expect(row?.payoutId).toBe(payoutId);
    });

    it('admin approves and marks paid', async () => {
      const list = await request(app.getHttpServer())
        .get('/admin/payouts')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(list.status).toBe(200);
      expect(list.body.data.rows.some((p: { id: string }) => p.id === payoutId)).toBe(true);

      const approve = await request(app.getHttpServer())
        .post(`/admin/payouts/${payoutId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(approve.status).toBe(200);
      expect(approve.body.data.status).toBe('approved');

      const paid = await request(app.getHttpServer())
        .post(`/admin/payouts/${payoutId}/paid`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(paid.status).toBe(200);
      expect(paid.body.data.status).toBe('paid');

      const reApprove = await request(app.getHttpServer())
        .post(`/admin/payouts/${payoutId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(reApprove.status).toBe(409);
      expect(reApprove.body.error.code).toBe('STATE.ILLEGAL_TRANSITION');
    });

    it('earning status is paid after payout paid', async () => {
      const res = await request(app.getHttpServer())
        .get('/seller/earnings')
        .set('Authorization', `Bearer ${sellerToken}`);
      const row = res.body.data.rows.find((e: { id: string }) => e.id === earningId);
      expect(row?.status).toBe('paid');
    });
  });

  describe('C4 reject releases earnings', () => {
    it('second payout request can be rejected', async () => {
      await driveOrderToDelivered(app, {
        buyer: buyerToken,
        seller: sellerToken,
        rider: riderToken,
        warehouse: warehouseToken,
      }, 'var_002');

      const svc = app.get(SellerEarningService);
      await svc.sweepClearances(new Date(Date.now() + 49 * 3600 * 1000));

      const req = await request(app.getHttpServer())
        .post('/seller/payouts/request')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({});
      expect(req.status).toBe(201);
      const rejectId = req.body.data.id as string;

      const reject = await request(app.getHttpServer())
        .post(`/admin/payouts/${rejectId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'test reject' });
      expect(reject.status).toBe(200);
      expect(reject.body.data.status).toBe('rejected');

      const earnings = await request(app.getHttpServer())
        .get('/seller/earnings?status=cleared')
        .set('Authorization', `Bearer ${sellerToken}`);
      const released = earnings.body.data.rows.filter((e: { payoutId: string | null }) => !e.payoutId);
      expect(released.length).toBeGreaterThan(0);
    });
  });

  describe('C5 analytics', () => {
    it('admin and seller analytics return numeric KPIs', async () => {
      const admin = await request(app.getHttpServer())
        .get('/admin/analytics?period=month')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(admin.status).toBe(200);
      expect(typeof admin.body.data.gmv).toBe('number');
      expect(typeof admin.body.data.commissionEarned).toBe('number');
      expect(admin.body.data.byStatus).toBeDefined();

      const filtered = await request(app.getHttpServer())
        .get('/admin/analytics?period=month&city=Kinshasa')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(filtered.status).toBe(200);

      const seller = await request(app.getHttpServer())
        .get('/seller/analytics?period=month')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(seller.status).toBe(200);
      expect(typeof seller.body.data.grossSales).toBe('number');
      expect(typeof seller.body.data.netEarned).toBe('number');
      expect(typeof seller.body.data.availableForPayout).toBe('number');
    });
  });

  describe('RBAC', () => {
    it('buyer cannot access seller payouts → 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/seller/payouts')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(403);
    });

    it('seller cannot access admin payouts → 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/payouts')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(403);
    });
  });
});

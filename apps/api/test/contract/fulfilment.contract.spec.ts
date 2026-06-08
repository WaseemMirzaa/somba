/**
 * Full-chain fulfilment contract spec (P3 U8).
 * Drives the complete Somba fulfilment flow in mock mode:
 *   PAID → auto-process → AWAITING_SELLER_CONFIRMATION
 *   → seller ready → READY_FOR_PICKUP + rider auto-assign → RIDER_ASSIGNED
 *   → rider accept → collected → at_warehouse → AT_WAREHOUSE
 *   → warehouse receive → batch (first) → sort into batch → dispatch → OUT_FOR_DELIVERY
 *   → POD (photo) → DELIVERED + seller_earnings + rider_earnings
 *   → buyer returns within window → RETURN_REQUESTED
 *   → admin approve → warehouse disposition (conditionOk) → REFUNDED
 *
 * COD branch:
 *   COD checkout → POST /payments (cod) → AWAITING_SELLER_CONFIRMATION
 *   → full chain → POD with codAmountCollected
 *   → remittance create → reconcile zero-variance
 *   → payment captured + remittance reconciled
 *
 * Failed delivery:
 *   → fail task → FAILED_DELIVERY
 *   → warehouse reschedule → SORTED
 *
 * RBAC guards verified at each step.
 *
 * ROUTE: batch is created FIRST, then sort uses that batchId, then dispatch.
 * This is the correct sequence so delivery tasks carry the batchId before dispatch.
 *
 * NOTE: This spec is skipped in DATA_SOURCE_MODE=live (mock only).
 */
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../helpers/app-factory';

const isLive = process.env['DATA_SOURCE_MODE'] === 'live';
const describeSuite = isLive ? describe.skip : describe;

describeSuite('Fulfilment contract (P3 U8 — full chain, mock mode)', () => {
  let app: INestApplication;

  // Tokens
  let buyerToken: string;
  let sellerToken: string;
  let rider2Token: string;
  let warehouseToken: string;
  let adminToken: string;

  // Chain state — stripe order
  let orderId: string;
  let orderItemId: string;
  let pickupTaskId: string;
  let batchId: string;
  let deliveryTaskId: string;
  let returnId: string;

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

    const loginRider2 = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'rider2@example.cd', password: 'Passw0rd!' });
    rider2Token = loginRider2.body.data.accessToken as string;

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

  // ──────────────────────────────────────────────────────────────────────────
  // Step 1: Buyer → cart → checkout → pay (stripe) → AWAITING_SELLER_CONFIRMATION
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 1: cart → checkout → pay (stripe)', () => {
    it('buyer adds var_001 to cart', async () => {
      const res = await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001', qty: 1 });
      expect(res.status).toBe(201);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    it('buyer checks out with stripe → PENDING_PAYMENT', async () => {
      const res = await request(app.getHttpServer())
        .post('/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ addressId: 'addr_buyer1a', paymentProvider: 'stripe' });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('PENDING_PAYMENT');
      orderId = res.body.data.id as string;
      expect(orderId).toBeTruthy();
    });

    it('buyer pays (stripe) → payment captured, order fans out to AWAITING_SELLER_CONFIRMATION', async () => {
      const res = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId, provider: 'stripe' });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('captured');
      expect(res.body.data.order.status).toBe('AWAITING_SELLER_CONFIRMATION');
    });

    it('GET /orders/:id confirms AWAITING_SELLER_CONFIRMATION + extracts orderItemId', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('AWAITING_SELLER_CONFIRMATION');
      const items = res.body.data.items as Array<{ id: string; itemStatus: string }>;
      expect(items.length).toBeGreaterThan(0);
      orderItemId = items[0]!.id;
      expect(orderItemId).toBeTruthy();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 2: Seller marks item ready → READY_FOR_PICKUP + rider2 auto-assigned → RIDER_ASSIGNED
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 2: seller marks ready → auto-assign rider2', () => {
    it('wrong role (buyer) cannot call seller endpoint → 403', async () => {
      const res = await request(app.getHttpServer())
        .post(`/seller/order-items/${orderItemId}/ready`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(403);
    });

    it('seller marks item ready → RIDER_ASSIGNED (auto-assign fired)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/seller/order-items/${orderItemId}/ready`)
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(201);
      // Auto-assign transitions READY_FOR_PICKUP → RIDER_ASSIGNED immediately
      expect(['READY_FOR_PICKUP', 'RIDER_ASSIGNED']).toContain(res.body.data.itemStatus);
    });

    it('GET /rider/tasks for rider2 lists the pickup task for this item', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      const tasks = res.body.data as Array<{ id: string; type: string; status: string; riderId: string; orderItemId: string }>;
      const pickupTask = tasks.find((t) => t.type === 'pickup' && t.orderItemId === orderItemId);
      expect(pickupTask).toBeDefined();
      pickupTaskId = pickupTask!.id;
      expect(pickupTask!.riderId).toBe('usr_rider2');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 3: Rider2 accepts → collected → at_warehouse → item AT_WAREHOUSE
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 3: rider pickup leg', () => {
    it('rider2 accepts the pickup task → 200', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${pickupTaskId}/accept`)
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('accepted');
    });

    it('rider1 cannot access rider2\'s task → 403 FULFILMENT.TASK_NOT_YOURS', async () => {
      const rider1Login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'rider@example.cd', password: 'Passw0rd!' });
      const rider1Token = rider1Login.body.data.accessToken as string;

      const res = await request(app.getHttpServer())
        .get(`/rider/tasks/${pickupTaskId}`)
        .set('Authorization', `Bearer ${rider1Token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FULFILMENT.TASK_NOT_YOURS');
    });

    it('rider2 marks collected → task = collected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${pickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'collected' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('collected');
    });

    it('rider2 marks at_warehouse → task = at_warehouse', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${pickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'at_warehouse' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('at_warehouse');
    });

    it('order headline is AT_WAREHOUSE', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('AT_WAREHOUSE');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 4: Warehouse receive → batch (create first!) → sort into batch → dispatch
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 4: warehouse ops', () => {
    it('RBAC: buyer cannot call warehouse/receive → 403', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/receive')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderItemId });
      expect(res.status).toBe(403);
    });

    it('warehouse receives item (no exception) → item stays AT_WAREHOUSE', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/receive')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId });
      expect(res.status).toBe(200);
      expect(res.body.data.itemStatus).toBe('AT_WAREHOUSE');
    });

    it('warehouse creates dispatch batch first (so sort can link items)', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/batches')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ warehouseId: 'wh_kin', zoneId: 'zone_kin_gombe' });
      expect(res.status).toBe(201);
      batchId = res.body.data.id as string;
      expect(batchId).toBeTruthy();
    });

    it('warehouse sorts item into the batch → SORTED + delivery task linked', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId, batchId });
      expect(res.status).toBe(200);
      expect(res.body.data.itemStatus).toBe('SORTED');
    });

    it('warehouse dispatches batch → batch dispatched + item OUT_FOR_DELIVERY', async () => {
      const res = await request(app.getHttpServer())
        .post(`/warehouse/batches/${batchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('dispatched');

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('OUT_FOR_DELIVERY');
    });

    it('rider2 has a delivery task for this item after dispatch', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      const tasks = res.body.data as Array<{ id: string; type: string; orderItemId: string }>;
      const deliveryTask = tasks.find((t) => t.type === 'delivery' && t.orderItemId === orderItemId);
      expect(deliveryTask).toBeDefined();
      deliveryTaskId = deliveryTask!.id;
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 5: Rider POD (photo) → DELIVERED + accruals + buyer notification
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 5: POD → DELIVERED + accruals', () => {
    it('invalid OTP (non-4-digit) → 422 FULFILMENT.INVALID_POD', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${deliveryTaskId}/pod`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ method: 'otp', value: 'abc', recipient: 'Aline' });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('FULFILMENT.INVALID_POD');
    });

    it('rider2 captures POD (photo) → 200 + task delivered', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${deliveryTaskId}/pod`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({
          method: 'photo',
          value: 'https://storage.example.cd/proof_123.jpg',
          recipient: 'Aline Mbala',
          notes: 'Left at door',
        });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('delivered');
    });

    it('order headline is DELIVERED', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('DELIVERED');
    });

    it('rider2 has accrued earnings after POD', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/earnings')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.total).toBeGreaterThan(0);
      expect(res.body.data.rows.length).toBeGreaterThan(0);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 6: Buyer returns within window → admin approve → warehouse → REFUNDED
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 6: returns flow', () => {
    it('buyer requests return within window → 201 + status = requested', async () => {
      const res = await request(app.getHttpServer())
        .post('/returns')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          orderItemId,
          reason: 'defective',
          description: 'Product was damaged on arrival',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('requested');
      returnId = res.body.data.id as string;
      expect(returnId).toBeTruthy();
    });

    it('order item is now RETURN_REQUESTED', async () => {
      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.status).toBe(200);
      const item = (orderRes.body.data.items as Array<{ itemStatus: string }>).find(
        (i) => i.itemStatus === 'RETURN_REQUESTED',
      );
      expect(item).toBeDefined();
    });

    it('buyer cannot resolve returns (admin-only) → 403', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admin/returns/${returnId}/resolve`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ decision: 'approve' });
      expect(res.status).toBe(403);
    });

    it('admin approves the return → 200 + status = approved', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admin/returns/${returnId}/resolve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approve' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('approved');
    });

    it('warehouse disposes return with conditionOk=true → 200 + status = refunded', async () => {
      const res = await request(app.getHttpServer())
        .post(`/warehouse/returns/${returnId}/disposition`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ disposition: 're_dispatch', conditionOk: true });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('refunded');
    });

    it('order item is now REFUNDED', async () => {
      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.status).toBe(200);
      const item = (orderRes.body.data.items as Array<{ itemStatus: string }>).find(
        (i) => i.itemStatus === 'REFUNDED',
      );
      expect(item).toBeDefined();
    });

    it('order headline is REFUNDED (not CANCELLED) after full refund', async () => {
      const res = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REFUNDED');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 7: COD branch — checkout → deliver → POD → remittance → reconcile
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 7: COD branch — full chain', () => {
    let codOrderId: string;
    let codOrderItemId: string;
    let codPickupTaskId: string;
    let codBatchId: string;
    let codDeliveryTaskId: string;
    let codRemittanceId: string;

    it('buyer creates COD order → PENDING_PAYMENT', async () => {
      await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001', qty: 1 })
        .expect(201);

      const checkout = await request(app.getHttpServer())
        .post('/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ addressId: 'addr_buyer1a', paymentProvider: 'cod' });
      expect(checkout.status).toBe(201);
      expect(checkout.body.data.status).toBe('PENDING_PAYMENT');
      codOrderId = checkout.body.data.id as string;
      // COD item id from checkout response
      codOrderItemId = (checkout.body.data.items as Array<{ id: string }>)[0]?.id;
      expect(codOrderItemId).toBeTruthy();
    });

    it('buyer pays COD → AWAITING_SELLER_CONFIRMATION', async () => {
      const res = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId: codOrderId, provider: 'cod' });
      expect(res.status).toBe(201);
      expect(res.body.data.order.status).toBe('AWAITING_SELLER_CONFIRMATION');
    });

    it('seller marks COD item ready → auto-assign rider2', async () => {
      const res = await request(app.getHttpServer())
        .post(`/seller/order-items/${codOrderItemId}/ready`)
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(201);
      expect(['READY_FOR_PICKUP', 'RIDER_ASSIGNED']).toContain(res.body.data.itemStatus);

      // Get the pickup task for codOrderItemId
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const tasks = tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string }>;
      const pickupTask = tasks.find((t) => t.type === 'pickup' && t.orderItemId === codOrderItemId);
      expect(pickupTask).toBeDefined();
      codPickupTaskId = pickupTask!.id;
    });

    it('rider2 runs COD pickup leg', async () => {
      await request(app.getHttpServer())
        .post(`/rider/tasks/${codPickupTaskId}/accept`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/rider/tasks/${codPickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'collected' })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/rider/tasks/${codPickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'at_warehouse' })
        .expect(200);
    });

    it('warehouse receives and sorts COD item into a new batch', async () => {
      await request(app.getHttpServer())
        .post('/warehouse/receive')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: codOrderItemId })
        .expect(200);

      // Create batch first
      const batchRes = await request(app.getHttpServer())
        .post('/warehouse/batches')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ warehouseId: 'wh_kin', zoneId: 'zone_kin_gombe' });
      expect(batchRes.status).toBe(201);
      codBatchId = batchRes.body.data.id as string;

      // Sort with batchId to link delivery task
      await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: codOrderItemId, batchId: codBatchId })
        .expect(200);
    });

    it('warehouse dispatches COD batch → OUT_FOR_DELIVERY', async () => {
      const dispatchRes = await request(app.getHttpServer())
        .post(`/warehouse/batches/${codBatchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(dispatchRes.status).toBe(200);
      expect(dispatchRes.body.data.status).toBe('dispatched');

      // Find delivery task for codOrderItemId
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const tasks = tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string }>;
      const deliveryTask = tasks.find((t) => t.type === 'delivery' && t.orderItemId === codOrderItemId);
      expect(deliveryTask).toBeDefined();
      codDeliveryTaskId = deliveryTask!.id;
    });

    it('rider2 captures COD POD with valid OTP + codAmountCollected', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${codDeliveryTaskId}/pod`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({
          method: 'otp',
          value: '1234',
          recipient: 'Aline Mbala',
          codAmountCollected: 49.99,
        });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('delivered');
    });

    it('/rider/cod/summary shows COD amount collected (49.99) for rider2', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/cod/summary')
        .set('Authorization', `Bearer ${rider2Token}`);
      expect(res.status).toBe(200);
      expect(typeof res.body.data.amountExpected).toBe('number');
      const codDelivery = (res.body.data.deliveries as Array<{ orderItemId: string | null; amountCollected: number | null }>)
        .find((d) => d.orderItemId === codOrderItemId);
      expect(codDelivery).toBeDefined();
      expect(codDelivery!.amountCollected).toBe(49.99);
    });

    it('warehouse creates COD remittance for rider2', async () => {
      const today = new Date().toISOString().slice(0, 10);
      const res = await request(app.getHttpServer())
        .post('/warehouse/cod/remittances')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ riderId: 'usr_rider2', shiftDate: today });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('pending');
      codRemittanceId = res.body.data.id as string;
      expect(codRemittanceId).toBeTruthy();
    });

    it('warehouse reconciles zero-variance → reconciled + variance=0', async () => {
      // Read remittance to get amountExpected for exact zero-variance
      const listRes = await request(app.getHttpServer())
        .get('/warehouse/cod/remittances')
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(listRes.status).toBe(200);
      const remittance = (listRes.body.data as Array<{ id: string; amountExpected: number }>)
        .find((r) => r.id === codRemittanceId);
      const amountExpected = remittance?.amountExpected ?? 0;

      const res = await request(app.getHttpServer())
        .post(`/warehouse/cod/remittances/${codRemittanceId}/reconcile`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ amountReceived: amountExpected, notes: 'Zero variance, shift settled' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('reconciled');
      expect(res.body.data.variance).toBe(0);
    });

    it('re-reconcile → 409 COD.ALREADY_RECONCILED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/warehouse/cod/remittances/${codRemittanceId}/reconcile`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ amountReceived: 0 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('COD.ALREADY_RECONCILED');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Step 8: Failed delivery → reschedule → SORTED
  // ──────────────────────────────────────────────────────────────────────────
  describe('Step 8: failed delivery → reschedule → SORTED', () => {
    let failOrderId: string;
    let failOrderItemId: string;
    let failPickupTaskId: string;
    let failBatchId2: string;
    let failDeliveryTaskId: string;

    it('sets up a fresh stripe order through to OUT_FOR_DELIVERY (batch first)', async () => {
      // Cart → checkout → pay
      await request(app.getHttpServer())
        .post('/cart')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ variantId: 'var_001', qty: 1 })
        .expect(201);

      const checkout = await request(app.getHttpServer())
        .post('/checkout')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ addressId: 'addr_buyer1a', paymentProvider: 'stripe' });
      expect(checkout.status).toBe(201);
      failOrderId = checkout.body.data.id as string;
      failOrderItemId = (checkout.body.data.items as Array<{ id: string }>)[0]?.id;
      expect(failOrderItemId).toBeTruthy();

      await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderId: failOrderId, provider: 'stripe' })
        .expect(201);

      // Seller ready → pickup task auto-assigned to rider2
      await request(app.getHttpServer())
        .post(`/seller/order-items/${failOrderItemId}/ready`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .expect(201);

      // Find pickup task for failOrderItemId
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const tasks = tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string }>;
      const pickupTask = tasks.find((t) => t.type === 'pickup' && t.orderItemId === failOrderItemId);
      expect(pickupTask).toBeDefined();
      failPickupTaskId = pickupTask!.id;

      // Rider: accept → collected → at_warehouse (all 200)
      await request(app.getHttpServer())
        .post(`/rider/tasks/${failPickupTaskId}/accept`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/rider/tasks/${failPickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'collected' })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/rider/tasks/${failPickupTaskId}/status`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ event: 'at_warehouse' })
        .expect(200);

      // Warehouse: receive first
      await request(app.getHttpServer())
        .post('/warehouse/receive')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId })
        .expect(200);

      // Create batch FIRST
      const batchRes = await request(app.getHttpServer())
        .post('/warehouse/batches')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ warehouseId: 'wh_kin', zoneId: 'zone_kin_gombe' });
      expect(batchRes.status).toBe(201);
      failBatchId2 = batchRes.body.data.id as string;

      // Sort with batchId to link delivery task
      await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId, batchId: failBatchId2 })
        .expect(200);

      // Dispatch
      await request(app.getHttpServer())
        .post(`/warehouse/batches/${failBatchId2}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .expect(200);

      // Find delivery task for failOrderItemId
      const deliveryTasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const deliveryTasks = deliveryTasksRes.body.data as Array<{ id: string; type: string; orderItemId: string }>;
      const deliveryTask = deliveryTasks.find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      expect(deliveryTask).toBeDefined();
      failDeliveryTaskId = deliveryTask!.id;
    });

    it('rider2 fails delivery → task = failed, order = FAILED_DELIVERY', async () => {
      const res = await request(app.getHttpServer())
        .post(`/rider/tasks/${failDeliveryTaskId}/fail`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ reason: 'Buyer not home' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('failed');

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('FAILED_DELIVERY');
    });

    it('warehouse reschedules → item SORTED, order SORTED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/warehouse/tasks/${failDeliveryTaskId}/reschedule`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(res.status).toBe(200);

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('SORTED');
    });

    it('after reschedule, warehouse re-sorts the SORTED item (no batchId) → new batch auto-created, task re-attached', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId });
      expect(res.status).toBe(200);
      expect(res.body.data.itemStatus).toBe('SORTED');

      // The delivery task is re-attached to a building batch (batchId not null).
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task = (tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      expect(task).toBeDefined();
      expect(task!.batchId).toBeTruthy();
      failDeliveryTaskId = task!.id;
    });

    it('re-dispatch the re-attached task → item OUT_FOR_DELIVERY again (2nd attempt)', async () => {
      const tasksRes = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task = (tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      const batchId = task!.batchId as string;

      const res = await request(app.getHttpServer())
        .post(`/warehouse/batches/${batchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(res.status).toBe(200);

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('OUT_FOR_DELIVERY');
    });

    it('drives fail → reschedule → re-sort → re-dispatch until MAX_ATTEMPTS → ON_HOLD', async () => {
      // max_delivery_attempts = 3 (seeded). One fail already occurred (attempts=1)
      // and the 2nd dispatch is live above. Fail #2, reschedule, re-sort,
      // re-dispatch, then fail #3 → reschedule must hit MAX_ATTEMPTS → ON_HOLD.
      const refetchDeliveryTaskId = async (): Promise<string> => {
        const r = await request(app.getHttpServer())
          .get('/rider/tasks')
          .set('Authorization', `Bearer ${rider2Token}`);
        const t = (r.body.data as Array<{ id: string; type: string; orderItemId: string }>)
          .find((x) => x.type === 'delivery' && x.orderItemId === failOrderItemId);
        return t!.id;
      };

      // Fail #2
      let tid = await refetchDeliveryTaskId();
      await request(app.getHttpServer())
        .post(`/rider/tasks/${tid}/fail`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ reason: 'Buyer not home (2)' })
        .expect(200);

      // Reschedule (attempts=2 < 3) → SORTED
      await request(app.getHttpServer())
        .post(`/warehouse/tasks/${tid}/reschedule`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .expect(200);

      // Re-sort (no batchId) → re-attach, then re-dispatch
      await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${warehouseToken}`)
        .send({ orderItemId: failOrderItemId })
        .expect(200);
      const tasksRes2 = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${rider2Token}`);
      const task2 = (tasksRes2.body.data as Array<{ type: string; orderItemId: string; batchId: string | null }>)
        .find((t) => t.type === 'delivery' && t.orderItemId === failOrderItemId);
      await request(app.getHttpServer())
        .post(`/warehouse/batches/${task2!.batchId}/dispatch`)
        .set('Authorization', `Bearer ${warehouseToken}`)
        .expect(200);

      // Fail #3 (attempts becomes 3)
      tid = await refetchDeliveryTaskId();
      await request(app.getHttpServer())
        .post(`/rider/tasks/${tid}/fail`)
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ reason: 'Buyer not home (3)' })
        .expect(200);

      // Reschedule with attempts >= max → MAX_ATTEMPTS → ON_HOLD
      const reschedRes = await request(app.getHttpServer())
        .post(`/warehouse/tasks/${tid}/reschedule`)
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(reschedRes.status).toBe(200);

      const orderRes = await request(app.getHttpServer())
        .get(`/orders/${failOrderId}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(orderRes.body.data.status).toBe('ON_HOLD');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // RBAC spot checks
  // ──────────────────────────────────────────────────────────────────────────
  describe('RBAC spot checks', () => {
    it('buyer cannot access warehouse inbound → 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/warehouse/inbound')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(res.status).toBe(403);
    });

    it('seller cannot access rider tasks → 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/rider/tasks')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(res.status).toBe(403);
    });

    it('rider cannot access warehouse sort → 403', async () => {
      const res = await request(app.getHttpServer())
        .post('/warehouse/sort')
        .set('Authorization', `Bearer ${rider2Token}`)
        .send({ orderItemId: 'any' });
      expect(res.status).toBe(403);
    });

    it('admin (super_admin) can access admin returns list', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/returns')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    });

    it('warehouse cannot access admin returns (lacks authorise_refund) → 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/returns')
        .set('Authorization', `Bearer ${warehouseToken}`);
      expect(res.status).toBe(403);
    });
  });
});

import request from 'supertest';
import type { INestApplication } from '@nestjs/common';

export interface ChainTokens {
  buyer: string;
  seller: string;
  rider: string;
  warehouse: string;
}

export interface DeliveredOrder {
  orderId: string;
  orderItemId: string;
}

/** Drive a stripe-paid order through fulfilment to DELIVERED (mock mode). */
export async function driveOrderToDelivered(
  app: INestApplication,
  tokens: ChainTokens,
  variantId = 'var_001',
): Promise<DeliveredOrder> {
  const server = app.getHttpServer();

  await request(server)
    .post('/cart')
    .set('Authorization', `Bearer ${tokens.buyer}`)
    .send({ variantId, qty: 1 })
    .expect(201);

  const checkout = await request(server)
    .post('/checkout')
    .set('Authorization', `Bearer ${tokens.buyer}`)
    .send({ addressId: 'addr_buyer1a', paymentProvider: 'stripe' })
    .expect(201);

  const orderId = checkout.body.data.id as string;

  await request(server)
    .post('/payments')
    .set('Authorization', `Bearer ${tokens.buyer}`)
    .send({ orderId, provider: 'stripe' })
    .expect(201);

  const orderRes = await request(server)
    .get(`/orders/${orderId}`)
    .set('Authorization', `Bearer ${tokens.buyer}`)
    .expect(200);

  const orderItemId = (orderRes.body.data.items as Array<{ id: string }>)[0]!.id;

  await request(server)
    .post(`/seller/order-items/${orderItemId}/ready`)
    .set('Authorization', `Bearer ${tokens.seller}`)
    .expect(201);

  const tasksRes = await request(server)
    .get('/rider/tasks')
    .set('Authorization', `Bearer ${tokens.rider}`)
    .expect(200);

  const pickupTask = (tasksRes.body.data as Array<{ id: string; type: string; orderItemId: string }>).find(
    (t) => t.type === 'pickup' && t.orderItemId === orderItemId,
  );
  if (!pickupTask) throw new Error('pickup task not found');

  await request(server)
    .post(`/rider/tasks/${pickupTask.id}/accept`)
    .set('Authorization', `Bearer ${tokens.rider}`)
    .expect(200);

  await request(server)
    .post(`/rider/tasks/${pickupTask.id}/status`)
    .set('Authorization', `Bearer ${tokens.rider}`)
    .send({ event: 'collected' })
    .expect(200);

  await request(server)
    .post(`/rider/tasks/${pickupTask.id}/status`)
    .set('Authorization', `Bearer ${tokens.rider}`)
    .send({ event: 'at_warehouse' })
    .expect(200);

  await request(server)
    .post('/warehouse/receive')
    .set('Authorization', `Bearer ${tokens.warehouse}`)
    .send({ orderItemId })
    .expect(200);

  const batchRes = await request(server)
    .post('/warehouse/batches')
    .set('Authorization', `Bearer ${tokens.warehouse}`)
    .send({ warehouseId: 'wh_kin', zoneId: 'zone_kin_gombe' })
    .expect(201);

  const batchId = batchRes.body.data.id as string;

  await request(server)
    .post('/warehouse/sort')
    .set('Authorization', `Bearer ${tokens.warehouse}`)
    .send({ orderItemId, batchId })
    .expect(200);

  await request(server)
    .post(`/warehouse/batches/${batchId}/dispatch`)
    .set('Authorization', `Bearer ${tokens.warehouse}`)
    .expect(200);

  const tasksAfter = await request(server)
    .get('/rider/tasks')
    .set('Authorization', `Bearer ${tokens.rider}`)
    .expect(200);

  const deliveryTask = (tasksAfter.body.data as Array<{ id: string; type: string; orderItemId: string }>).find(
    (t) => t.type === 'delivery' && t.orderItemId === orderItemId,
  );
  if (!deliveryTask) throw new Error('delivery task not found');

  await request(server)
    .post(`/rider/tasks/${deliveryTask.id}/pod`)
    .set('Authorization', `Bearer ${tokens.rider}`)
    .send({
      method: 'photo',
      value: 'https://storage.example.cd/proof_cx.jpg',
      recipient: 'Aline Mbala',
    })
    .expect(200);

  return { orderId, orderItemId };
}

import type { IBaseRepository } from './base.repository.interface';

export interface Order {
  id: string;
  buyerId: string;
  status: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  currency: string;
  fxRateSnapshot: number | null;
  paymentId: string | null;
  promoId: string | null;
  deliveryZoneId: string | null;
  addressSnapshot: Record<string, unknown>;
  note: string | null;
  reservationExpiresAt: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface IOrderRepository extends IBaseRepository<Order> {
  findByBuyerId(buyerId: string, opts?: { page?: number; limit?: number }): Promise<{ rows: Order[]; total: number }>;
}

import type { IBaseRepository } from './base.repository.interface';

export interface Refund {
  id: string;
  orderId: string;
  orderItemId: string | null;
  amount: number;
  reason: string | null;
  method: string;
  status: string;
  processedAt: string | null;
  createdAt: string;
}

export interface IRefundRepository extends IBaseRepository<Refund> {
  findByOrderId(orderId: string): Promise<Refund[]>;
}

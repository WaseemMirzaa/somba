import type { IBaseRepository } from './base.repository.interface';

export interface Return {
  id: string;
  orderId: string;
  orderItemId: string;
  reason: string;
  description: string | null;
  photo: string | null;
  status: string;
  disposition: string | null;
  adminReason: string | null;
  windowExpiresAt: string;
  createdAt: string;
}

export interface IReturnRepository extends IBaseRepository<Return> {
  findByOrderItemId(orderItemId: string): Promise<Return[]>;
}

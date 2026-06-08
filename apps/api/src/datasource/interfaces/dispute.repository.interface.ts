import type { IBaseRepository } from './base.repository.interface';

export interface Dispute {
  id: string;
  orderId: string;
  orderItemId: string | null;
  buyerId: string;
  sellerId: string;
  status: string;
  messages: Array<{ author: string; body: string; at: string }>;
  resolution: string | null;
  createdAt: string;
}

export interface IDisputeRepository extends IBaseRepository<Dispute> {
  findByBuyer(buyerId: string): Promise<Dispute[]>;
  findBySeller(sellerId: string): Promise<Dispute[]>;
  findByOrderAndBuyer(orderId: string, buyerId: string): Promise<Dispute[]>;
}

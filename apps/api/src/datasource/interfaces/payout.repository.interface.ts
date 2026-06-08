import type { IBaseRepository } from './base.repository.interface';

export interface Payout {
  id: string;
  sellerId: string;
  amount: number;
  fee: number;
  status: string;                // requested|approved|paid|rejected
  method: Record<string, unknown> | null;
  rejectReason: string | null;
  requestedAt: string;
  approvedBy: string | null;
  paidAt: string | null;
  createdAt: string;             // base repo adds this; requestedAt mirrors it at create
}

export interface IPayoutRepository extends IBaseRepository<Payout> {
  findBySeller(sellerId: string): Promise<Payout[]>;
  findByStatus(status: string): Promise<Payout[]>;
}

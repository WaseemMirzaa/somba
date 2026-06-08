import type { IBaseRepository } from './base.repository.interface';

export interface Payment {
  id: string;
  orderId: string;
  provider: string;
  amount: number;
  currency: string;
  status: string;
  txnRef: string | null;
  idempotencyKey: string | null;
  collectedByRiderId: string | null;
  codCollectedAt: string | null;
  codReconciledAt: string | null;
  codRemittanceId: string | null;
  codAmountCollected: number | null;
  createdAt: string;
}

export interface IPaymentRepository extends IBaseRepository<Payment> {
  findByOrderId(orderId: string): Promise<Payment | null>;
}

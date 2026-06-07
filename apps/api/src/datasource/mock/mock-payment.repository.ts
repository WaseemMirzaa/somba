import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Payment, IPaymentRepository } from '../interfaces/payment.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockPaymentRepository extends MockBaseRepository<Payment> implements IPaymentRepository {
  constructor(store: MockStore) {
    super(store, 'payments', ID_PREFIX.payment);
  }

  async findByOrderId(orderId: string): Promise<Payment | null> {
    return this.findOne({ orderId } as Partial<Payment>);
  }
}

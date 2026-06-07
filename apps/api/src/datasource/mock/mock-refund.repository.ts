import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Refund, IRefundRepository } from '../interfaces/refund.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockRefundRepository extends MockBaseRepository<Refund> implements IRefundRepository {
  constructor(store: MockStore) {
    super(store, 'refunds', ID_PREFIX.refund);
  }

  async findByOrderId(orderId: string): Promise<Refund[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['orderId'] === orderId,
    ) as unknown as Refund[];
  }
}

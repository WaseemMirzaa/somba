import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Payout, IPayoutRepository } from '../interfaces/payout.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockPayoutRepository extends MockBaseRepository<Payout> implements IPayoutRepository {
  constructor(store: MockStore) {
    super(store, 'payouts', ID_PREFIX.payout);
  }

  async findBySeller(sellerId: string): Promise<Payout[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['sellerId'] === sellerId,
    ) as unknown as Payout[];
  }

  async findByStatus(status: string): Promise<Payout[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['status'] === status,
    ) as unknown as Payout[];
  }
}

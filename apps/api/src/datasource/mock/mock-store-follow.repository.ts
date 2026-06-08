import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { StoreFollow, IStoreFollowRepository } from '../interfaces/store-follow.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockStoreFollowRepository extends MockBaseRepository<StoreFollow> implements IStoreFollowRepository {
  constructor(store: MockStore) {
    super(store, 'store_follows', ID_PREFIX.follow);
  }

  async findByBuyer(buyerId: string): Promise<StoreFollow[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => r['buyerId'] === buyerId && !r['deletedAt'],
    ) as unknown as StoreFollow[];
  }

  async findByBuyerAndSeller(buyerId: string, sellerId: string): Promise<StoreFollow | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['deletedAt']) continue;
      if (row['buyerId'] === buyerId && row['sellerId'] === sellerId) {
        return row as unknown as StoreFollow;
      }
    }
    return null;
  }
}

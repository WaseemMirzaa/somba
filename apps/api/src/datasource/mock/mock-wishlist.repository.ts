import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Wishlist, IWishlistRepository } from '../interfaces/wishlist.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockWishlistRepository extends MockBaseRepository<Wishlist> implements IWishlistRepository {
  constructor(store: MockStore) {
    super(store, 'wishlists', ID_PREFIX.wishlist);
  }

  async findByBuyer(buyerId: string): Promise<Wishlist[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => r['buyerId'] === buyerId && !r['deletedAt'],
    ) as unknown as Wishlist[];
  }

  async findByBuyerAndVariant(buyerId: string, variantId: string): Promise<Wishlist | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['deletedAt']) continue;
      if (row['buyerId'] === buyerId && row['variantId'] === variantId) {
        return row as unknown as Wishlist;
      }
    }
    return null;
  }
}

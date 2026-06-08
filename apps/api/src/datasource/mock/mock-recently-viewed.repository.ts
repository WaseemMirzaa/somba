import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { RecentlyViewed, IRecentlyViewedRepository } from '../interfaces/recently-viewed.repository.interface';
import { newId } from '../../utils/ids';

const MAX_VIEWS = 20;

export class MockRecentlyViewedRepository
  extends MockBaseRepository<RecentlyViewed>
  implements IRecentlyViewedRepository
{
  constructor(store: MockStore) {
    super(store, 'recently_viewed', 'rv');
  }

  async findByBuyer(buyerId: string, limit = MAX_VIEWS): Promise<RecentlyViewed[]> {
    await this.tick();
    const rows = Array.from(this.map.values())
      .filter((r) => r['buyerId'] === buyerId)
      .sort((a, b) => String(b['viewedAt']).localeCompare(String(a['viewedAt'])))
      .slice(0, limit) as unknown as RecentlyViewed[];
    return rows;
  }

  async upsertView(buyerId: string, productId: string): Promise<RecentlyViewed> {
    await this.tick();
    for (const [id, row] of this.map.entries()) {
      if (row['buyerId'] === buyerId && row['productId'] === productId) {
        const updated = { ...row, viewedAt: new Date().toISOString() };
        this.map.set(id, updated);
        this.store.flush(this.tableName);
        return updated as unknown as RecentlyViewed;
      }
    }
    const id = newId('rv');
    const row = { id, buyerId, productId, viewedAt: new Date().toISOString(), createdAt: new Date().toISOString() };
    this.map.set(id, row);
    const all = Array.from(this.map.values()).filter((r) => r['buyerId'] === buyerId);
    if (all.length > MAX_VIEWS) {
      const sorted = all.sort((a, b) => String(a['viewedAt']).localeCompare(String(b['viewedAt'])));
      for (let i = 0; i < sorted.length - MAX_VIEWS; i++) {
        this.map.delete(String(sorted[i]['id']));
      }
    }
    this.store.flush(this.tableName);
    return row as unknown as RecentlyViewed;
  }
}

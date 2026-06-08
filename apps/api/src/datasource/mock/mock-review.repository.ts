import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Review, IReviewRepository } from '../interfaces/review.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockReviewRepository extends MockBaseRepository<Review> implements IReviewRepository {
  constructor(store: MockStore) {
    super(store, 'reviews', ID_PREFIX.review);
  }

  async findByBuyer(buyerId: string): Promise<Review[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['buyerId'] === buyerId) as unknown as Review[];
  }

  async findByProduct(productId: string): Promise<Review[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => r['productId'] === productId && r['status'] === 'published',
    ) as unknown as Review[];
  }

  async findByOrderItemAndBuyer(orderItemId: string, buyerId: string): Promise<Review | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['orderItemId'] === orderItemId && row['buyerId'] === buyerId) {
        return row as unknown as Review;
      }
    }
    return null;
  }
}

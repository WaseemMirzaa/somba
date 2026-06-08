import type { IBaseRepository } from './base.repository.interface';

export interface RecentlyViewed {
  id: string;
  buyerId: string;
  productId: string;
  viewedAt: string;
}

export interface IRecentlyViewedRepository extends IBaseRepository<RecentlyViewed> {
  findByBuyer(buyerId: string, limit?: number): Promise<RecentlyViewed[]>;
  upsertView(buyerId: string, productId: string): Promise<RecentlyViewed>;
}

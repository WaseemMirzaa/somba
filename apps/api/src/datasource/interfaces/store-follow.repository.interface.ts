import type { IBaseRepository } from './base.repository.interface';

export interface StoreFollow {
  id: string;
  buyerId: string;
  sellerId: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface IStoreFollowRepository extends IBaseRepository<StoreFollow> {
  findByBuyer(buyerId: string): Promise<StoreFollow[]>;
  findByBuyerAndSeller(buyerId: string, sellerId: string): Promise<StoreFollow | null>;
}

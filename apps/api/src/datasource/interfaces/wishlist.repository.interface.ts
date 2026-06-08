import type { IBaseRepository } from './base.repository.interface';

export interface Wishlist {
  id: string;
  buyerId: string;
  variantId: string;
  createdAt: string;
  deletedAt?: string | null;
}

export interface IWishlistRepository extends IBaseRepository<Wishlist> {
  findByBuyer(buyerId: string): Promise<Wishlist[]>;
  findByBuyerAndVariant(buyerId: string, variantId: string): Promise<Wishlist | null>;
}

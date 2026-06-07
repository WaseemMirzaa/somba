import type { IBaseRepository } from './base.repository.interface';

export interface Cart {
  id: string;
  buyerId: string;
  promoCode: string | null;
  promoId: string | null;
  createdAt: string;
}

export interface ICartRepository extends IBaseRepository<Cart> {
  findByBuyerId(buyerId: string): Promise<Cart | null>;
}

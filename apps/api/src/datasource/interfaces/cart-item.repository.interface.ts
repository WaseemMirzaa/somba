import type { IBaseRepository } from './base.repository.interface';

export interface CartItem {
  id: string;
  cartId: string;
  variantId: string;
  qty: number;
  priceSnapshot: number;
}

export interface ICartItemRepository extends IBaseRepository<CartItem> {
  findByCartId(cartId: string): Promise<CartItem[]>;
  remove(id: string): Promise<void>;
  deleteByCartId(cartId: string): Promise<void>;
}

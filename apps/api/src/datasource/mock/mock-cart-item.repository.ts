import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { CartItem, ICartItemRepository } from '../interfaces/cart-item.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockCartItemRepository extends MockBaseRepository<CartItem> implements ICartItemRepository {
  constructor(store: MockStore) {
    super(store, 'cart_items', ID_PREFIX.cartItem);
  }

  async findByCartId(cartId: string): Promise<CartItem[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['cartId'] === cartId) as unknown as CartItem[];
  }

  async remove(id: string): Promise<void> {
    await this.tick();
    this.map.delete(id);
    this.store.flush(this.tableName);
  }

  async deleteByCartId(cartId: string): Promise<void> {
    await this.tick();
    for (const [id, row] of this.map.entries()) {
      if (row['cartId'] === cartId) this.map.delete(id);
    }
    this.store.flush(this.tableName);
  }
}

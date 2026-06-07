import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Cart, ICartRepository } from '../interfaces/cart.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockCartRepository extends MockBaseRepository<Cart> implements ICartRepository {
  constructor(store: MockStore) {
    super(store, 'carts', ID_PREFIX.cart);
  }

  async findByBuyerId(buyerId: string): Promise<Cart | null> {
    return this.findOne({ buyerId } as Partial<Cart>);
  }
}

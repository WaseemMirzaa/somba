import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Order, IOrderRepository } from '../interfaces/order.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockOrderRepository extends MockBaseRepository<Order> implements IOrderRepository {
  constructor(store: MockStore) {
    super(store, 'orders', ID_PREFIX.order);
  }

  async findByBuyerId(
    buyerId: string,
    opts?: { page?: number; limit?: number },
  ): Promise<{ rows: Order[]; total: number }> {
    return this.findMany({ buyerId } as Partial<Order>, {
      page: opts?.page,
      limit: opts?.limit,
      sort: 'createdAt:desc',
    });
  }
}

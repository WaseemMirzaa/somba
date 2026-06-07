import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { OrderItem, IOrderItemRepository } from '../interfaces/order-item.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockOrderItemRepository extends MockBaseRepository<OrderItem> implements IOrderItemRepository {
  constructor(store: MockStore) {
    super(store, 'order_items', ID_PREFIX.orderItem);
  }

  async findByOrderId(orderId: string): Promise<OrderItem[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['orderId'] === orderId) as unknown as OrderItem[];
  }
}

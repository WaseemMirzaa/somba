import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { DeliveryTask, IDeliveryTaskRepository } from '../interfaces/delivery-task.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockDeliveryTaskRepository extends MockBaseRepository<DeliveryTask> implements IDeliveryTaskRepository {
  constructor(store: MockStore) {
    super(store, 'delivery_tasks', ID_PREFIX.task);
  }

  async findByRiderId(riderId: string): Promise<DeliveryTask[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['riderId'] === riderId,
    ) as unknown as DeliveryTask[];
  }

  async findByBatchId(batchId: string): Promise<DeliveryTask[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['batchId'] === batchId,
    ) as unknown as DeliveryTask[];
  }

  async findByOrderItemId(orderItemId: string): Promise<DeliveryTask[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['orderItemId'] === orderItemId,
    ) as unknown as DeliveryTask[];
  }
}

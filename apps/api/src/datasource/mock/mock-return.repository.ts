import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Return, IReturnRepository } from '../interfaces/return.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockReturnRepository extends MockBaseRepository<Return> implements IReturnRepository {
  constructor(store: MockStore) {
    super(store, 'returns', ID_PREFIX.return);
  }

  async findByOrderItemId(orderItemId: string): Promise<Return[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['orderItemId'] === orderItemId,
    ) as unknown as Return[];
  }
}

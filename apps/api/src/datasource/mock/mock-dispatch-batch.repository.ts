import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { DispatchBatch, IDispatchBatchRepository } from '../interfaces/dispatch-batch.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockDispatchBatchRepository extends MockBaseRepository<DispatchBatch> implements IDispatchBatchRepository {
  constructor(store: MockStore) {
    super(store, 'dispatch_batches', ID_PREFIX.batch);
  }

  async findByStatus(status: string): Promise<DispatchBatch[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['status'] === status,
    ) as unknown as DispatchBatch[];
  }
}

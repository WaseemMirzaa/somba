import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  IdempotencyRecord,
  IIdempotencyRepository,
} from '../interfaces/idempotency.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockIdempotencyRepository
  extends MockBaseRepository<IdempotencyRecord>
  implements IIdempotencyRepository
{
  constructor(store: MockStore) {
    super(store, 'idempotency_keys', ID_PREFIX.idempotency);
  }

  async findByKey(key: string): Promise<IdempotencyRecord | null> {
    await this.tick();
    for (const row of this.map.values()) {
      if (row['keyValue'] === key) return row as unknown as IdempotencyRecord;
    }
    return null;
  }

  async save(rec: Omit<IdempotencyRecord, 'id' | 'createdAt'>): Promise<void> {
    await this.create(rec);
  }
}

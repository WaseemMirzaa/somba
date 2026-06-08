import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Commission, ICommissionRepository } from '../interfaces/commission.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockCommissionRepository extends MockBaseRepository<Commission> implements ICommissionRepository {
  constructor(store: MockStore) {
    super(store, 'commissions', ID_PREFIX.commission);
  }

  async findBySeller(sellerId: string): Promise<Commission[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['sellerId'] === sellerId,
    ) as unknown as Commission[];
  }

  async findPlatformDefault(): Promise<Commission | null> {
    await this.tick();
    const rows = Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['sellerId'] === null,
    ) as unknown as Commission[];
    if (rows.length === 0) return null;
    rows.sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : a.effectiveFrom > b.effectiveFrom ? -1 : 0));
    return rows[0] ?? null;
  }
}

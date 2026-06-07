import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { CodRemittance, ICodRemittanceRepository } from '../interfaces/cod-remittance.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockCodRemittanceRepository extends MockBaseRepository<CodRemittance> implements ICodRemittanceRepository {
  constructor(store: MockStore) {
    super(store, 'cod_remittances', ID_PREFIX.codRemittance);
  }

  async findByRider(riderId: string): Promise<CodRemittance[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['riderId'] === riderId,
    ) as unknown as CodRemittance[];
  }

  async findByStatus(status: string): Promise<CodRemittance[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['status'] === status,
    ) as unknown as CodRemittance[];
  }
}

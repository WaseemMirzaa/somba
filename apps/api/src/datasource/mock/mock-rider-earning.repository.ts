import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { RiderEarning, IRiderEarningRepository } from '../interfaces/rider-earning.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockRiderEarningRepository extends MockBaseRepository<RiderEarning> implements IRiderEarningRepository {
  constructor(store: MockStore) {
    super(store, 'rider_earnings', ID_PREFIX.riderEarning);
  }

  async findByRider(riderId: string): Promise<RiderEarning[]> {
    await this.tick();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && r['riderId'] === riderId,
    ) as unknown as RiderEarning[];
  }
}

import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Zone, IZoneRepository } from '../interfaces/zone.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockZoneRepository extends MockBaseRepository<Zone> implements IZoneRepository {
  constructor(store: MockStore) {
    super(store, 'zones', ID_PREFIX.zone);
  }

  async findByCity(city: string): Promise<Zone[]> {
    await this.tick();
    const cityNorm = city.trim().toLowerCase();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && String(r['city']).trim().toLowerCase() === cityNorm,
    ) as unknown as Zone[];
  }
}

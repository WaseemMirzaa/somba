import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Warehouse, IWarehouseRepository } from '../interfaces/warehouse.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockWarehouseRepository extends MockBaseRepository<Warehouse> implements IWarehouseRepository {
  constructor(store: MockStore) {
    super(store, 'warehouses', ID_PREFIX.warehouse);
  }

  async findByCity(city: string): Promise<Warehouse[]> {
    await this.tick();
    const cityNorm = city.trim().toLowerCase();
    return Array.from(this.map.values()).filter(
      (r) => !r['deletedAt'] && String(r['city']).trim().toLowerCase() === cityNorm,
    ) as unknown as Warehouse[];
  }
}

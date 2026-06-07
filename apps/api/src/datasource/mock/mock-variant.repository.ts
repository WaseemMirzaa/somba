import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { Variant, IVariantRepository } from '../interfaces/variant.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockVariantRepository extends MockBaseRepository<Variant> implements IVariantRepository {
  constructor(store: MockStore) {
    super(store, 'variants', ID_PREFIX.variant);
  }

  async findByProductId(productId: string): Promise<Variant[]> {
    await this.tick();
    return Array.from(this.map.values()).filter((r) => r['productId'] === productId) as unknown as Variant[];
  }
}

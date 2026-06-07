import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { PromoCode, IPromoCodeRepository } from '../interfaces/promo-code.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockPromoCodeRepository extends MockBaseRepository<PromoCode> implements IPromoCodeRepository {
  constructor(store: MockStore) {
    super(store, 'promo_codes', ID_PREFIX.promo);
  }

  async findByCode(code: string): Promise<PromoCode | null> {
    await this.tick();
    const upper = code.toUpperCase();
    for (const row of this.map.values()) {
      if (String(row['code']).toUpperCase() === upper) return row as unknown as PromoCode;
    }
    return null;
  }
}

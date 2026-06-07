import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type {
  PromoRedemption,
  IPromoRedemptionRepository,
} from '../interfaces/promo-redemption.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockPromoRedemptionRepository
  extends MockBaseRepository<PromoRedemption>
  implements IPromoRedemptionRepository
{
  constructor(store: MockStore) {
    super(store, 'promo_redemptions', ID_PREFIX.redemption);
  }

  async countByPromoAndBuyer(promoId: string, buyerId: string): Promise<number> {
    await this.tick();
    let count = 0;
    for (const row of this.map.values()) {
      if (row['deletedAt']) continue;
      if (row['promoId'] === promoId && row['buyerId'] === buyerId) count++;
    }
    return count;
  }
}

import { MockBaseRepository } from './mock-base.repository';
import type { MockStore } from './mock-store';
import type { FxRate, IFxRateRepository } from '../interfaces/fx-rate.repository.interface';
import { ID_PREFIX } from '@somba/contracts';

export class MockFxRateRepository
  extends MockBaseRepository<FxRate>
  implements IFxRateRepository
{
  constructor(store: MockStore) {
    super(store, 'fx_rates', ID_PREFIX.fxRate);
  }

  async getCurrent(): Promise<FxRate | null> {
    await this.tick();
    let latest: FxRate | null = null;
    for (const row of this.map.values()) {
      const rate = row as unknown as FxRate;
      if (!latest || rate.effectiveAt > latest.effectiveAt) {
        latest = rate;
      }
    }
    return latest;
  }
}

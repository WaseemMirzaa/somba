import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { ICommissionRepository } from '../../datasource/interfaces/commission.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';

@Injectable()
export class CommissionService {
  constructor(
    @Inject(REPO.COMMISSION) private readonly commissionRepo: ICommissionRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
  ) {}

  private async num(key: string, field: string, fallback: number): Promise<number> {
    const s = await this.settingsRepo.getByKey(key);
    const v = (s?.value as Record<string, number> | undefined)?.[field];
    return typeof v === 'number' ? v : fallback;
  }

  async rateFor(sellerId: string): Promise<number> {
    const overrides = await this.commissionRepo.findBySeller(sellerId);
    if (overrides.length > 0) {
      const latest = overrides.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      return latest.rate;
    }
    const platform = await this.commissionRepo.findPlatformDefault();
    if (platform) return platform.rate;
    return this.num('default_commission_rate', 'rate', 10);
  }
}

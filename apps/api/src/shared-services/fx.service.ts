import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPO } from '../config/constants';
import type {
  FxRate,
  IFxRateRepository,
} from '../datasource/interfaces/fx-rate.repository.interface';

/**
 * Reads the current FX rate (USD → CDF) from the repository.
 * Falls back to rate:0 if no row exists (defensive; seed always has fx_current).
 */
@Injectable()
export class FxService {
  private readonly logger = new Logger(FxService.name);

  constructor(
    @Inject(REPO.FX_RATE) private readonly fxRateRepo: IFxRateRepository,
  ) {}

  async current(): Promise<FxRate> {
    const rate = await this.fxRateRepo.getCurrent();
    if (!rate) {
      this.logger.warn('FxService: no FX rate found in repository — returning fallback rate:0');
      return {
        id: 'fx_fallback',
        base: 'USD',
        quote: 'CDF',
        rate: 0,
        effectiveAt: new Date().toISOString(),
        setBy: 'system',
      };
    }
    return rate;
  }
}

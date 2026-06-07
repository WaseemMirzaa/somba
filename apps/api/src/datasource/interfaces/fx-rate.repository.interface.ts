import type { IBaseRepository } from './base.repository.interface';

export interface FxRate {
  id: string;
  base: string;
  quote: string;
  rate: number;
  effectiveAt: string;
  setBy: string;
}

export interface IFxRateRepository extends IBaseRepository<FxRate> {
  /** Returns the FX rate with the latest effectiveAt. */
  getCurrent(): Promise<FxRate | null>;
}

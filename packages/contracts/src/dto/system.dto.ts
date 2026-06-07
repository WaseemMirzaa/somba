import type { Locale } from '../enums';

export interface ConfigRes {
  mode: 'mock' | 'live';
  profile: string;
  version: string;
  supportedLocales: Locale[];
  currencyDisplay: string[];
  fxRate: number;
}

export interface HealthRes {
  status: 'ok';
  uptimeSec: number;
  mode: string;
  timestamp: string;
}

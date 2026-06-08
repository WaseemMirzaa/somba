import type { Locale } from '@somba/contracts';

/**
 * Rounds a number to 2 decimal places (banker-safe epsilon rounding).
 * Used for commission/net computations to avoid float drift.
 */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface DualAmount {
  usd: string;
  cdf: string;
}

/**
 * Formats a USD amount and its CDF equivalent using Intl.NumberFormat.
 * CDF = round(usd * fxRate), displayed with 'CDF' suffix.
 */
export function formatDual(usd: number, fxRate: number, locale: Locale): DualAmount {
  const intlLocale = locale === 'fr' ? 'fr-CD' : 'en';

  const usdFormatted = new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(usd);

  const cdfValue = Math.round(usd * fxRate);
  const cdfNumber = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cdfValue);

  const cdfFormatted = `${cdfNumber} CDF`;

  return { usd: usdFormatted, cdf: cdfFormatted };
}

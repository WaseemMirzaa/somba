import type { Locale } from '@somba/contracts';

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

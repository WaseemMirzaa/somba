/**
 * Money & date formatters (D8 — Intl only, no extra dependency).
 * NOTE: formatUsd and formatCdf are inlined here for batch 1.
 * U3 will extract them to @somba/ui-web and this file will re-export
 * from there instead. formatDate stays here (app-only concern).
 */

export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatCdf(amountUsd: number, fxRate: number): string {
  if (!Number.isFinite(amountUsd) || !Number.isFinite(fxRate)) return '—';
  return new Intl.NumberFormat('fr-CD', {
    style: 'currency',
    currency: 'CDF',
    maximumFractionDigits: 0,
  }).format(amountUsd * fxRate);
}

export function formatDate(iso: string, locale: 'fr' | 'en'): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
  }).format(d);
}

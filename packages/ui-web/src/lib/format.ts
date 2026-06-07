export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export function formatCdf(amountUsd: number, fxRate: number): string {
  if (!Number.isFinite(amountUsd) || !Number.isFinite(fxRate)) return '—';
  return new Intl.NumberFormat('fr-CD', {
    style: 'currency',
    currency: 'CDF',
    maximumFractionDigits: 0,
  }).format(amountUsd * fxRate);
}

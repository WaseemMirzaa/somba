import { formatCdf, formatUsd } from '../lib/format';

export function CurrencyAmount({
  usd,
  fxRate,
  showCdf = true,
}: {
  usd: number;
  fxRate: number;
  locale?: 'fr' | 'en';
  showCdf?: boolean;
}) {
  return (
    <span className="inline-flex flex-col">
      <span className="tabular font-semibold text-accent">{formatUsd(usd)}</span>
      {showCdf ? (
        <span className="tabular text-sm text-muted">{formatCdf(usd, fxRate)}</span>
      ) : null}
    </span>
  );
}

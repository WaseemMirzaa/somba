import { formatUsd } from '../lib/format';

export function PriceTag({
  usd,
}: {
  usd: number;
  fxRate?: number;
  locale?: 'fr' | 'en';
}) {
  return (
    <span className="tabular inline-flex h-7 items-center rounded-pill bg-accent-soft px-3 text-sm font-semibold text-accent">
      {formatUsd(usd)}
    </span>
  );
}

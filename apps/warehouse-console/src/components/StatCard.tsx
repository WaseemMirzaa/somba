import { Link } from 'react-router-dom';

export function StatCard({
  label,
  value,
  to,
}: {
  label: string;
  value: number | string;
  to?: string;
}): JSX.Element {
  const inner = (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="tabular font-display text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-sm text-muted">{label}</p>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block hover:border-accent">
        {inner}
      </Link>
    );
  }

  return inner;
}

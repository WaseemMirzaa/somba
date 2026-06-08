import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useSellerEarnings } from '../../api/hooks/seller';

export function EarningsScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useSellerEarnings(status || undefined, page, 20);

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (date: string) => new Date(date).toLocaleDateString();

  const statusLabel: Record<string, string> = {
    pending: t('seller:earnings_status_pending'),
    cleared: t('seller:earnings_status_cleared'),
    paid: t('seller:earnings_status_paid'),
  };

  const handleStatusChange = (val: string) => {
    setStatus(val);
    setPage(1);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-text-secondary">{t('common:loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-error bg-error/5 p-4">
        <p className="text-sm text-error">{t('common:error_loading')}</p>
      </div>
    );
  }

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text">{t('seller:earnings')}</h1>
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="">{t('seller:earnings_filter_all')}</option>
          <option value="pending">{t('seller:earnings_status_pending')}</option>
          <option value="cleared">{t('seller:earnings_status_cleared')}</option>
          <option value="paid">{t('seller:earnings_status_paid')}</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg-surface p-8 text-center">
          <p className="text-text-secondary">{t('seller:no_earnings')}</p>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-border bg-bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:earnings_gross')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:earnings_commission')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:earnings_net')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:earnings_status')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:earnings_cleared_at')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:date')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-bg-hover">
                      <td className="px-4 py-3 text-sm text-text">{formatCurrency(row.gross)}</td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {formatCurrency(row.commission)}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-text">
                        {formatCurrency(row.net)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={[
                            'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                            row.status === 'paid'
                              ? 'bg-success/10 text-success'
                              : row.status === 'cleared'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-warning/10 text-warning',
                          ].join(' ')}
                        >
                          {statusLabel[row.status] ?? row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {row.clearedAt ? formatDate(row.clearedAt) : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {formatDate(row.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
              >
                {t('common:previous')}
              </button>
              <span className="text-sm text-text-secondary">
                {t('common:page_of', { current: page, total: totalPages })}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
              >
                {t('common:next')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

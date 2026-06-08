import { useTranslation } from 'react-i18next';
import { useSellerPayouts, useRequestPayout } from '../../api/hooks/seller';

export function PayoutsScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const { data: payouts, isLoading, error } = useSellerPayouts();
  const requestPayout = useRequestPayout();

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

  if (!payouts) return null;

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (date: string) => new Date(date).toLocaleString();

  const handleRequestPayout = async () => {
    try {
      await requestPayout.mutateAsync();
    } catch (error) {
      console.error('Failed to request payout:', error);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-text">{t('seller:payouts')}</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:pending_balance')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(payouts.balance.pending)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:cleared_balance')}</p>
          <p className="mt-2 text-2xl font-semibold text-text">
            {formatCurrency(payouts.balance.cleared)}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-surface p-4">
          <p className="text-sm text-text-secondary">{t('seller:requestable')}</p>
          <p className="mt-2 text-2xl font-semibold text-primary">
            {formatCurrency(payouts.balance.requestable)}
          </p>
        </div>
      </div>

      {payouts.balance.requestable > 0 && (
        <button
          onClick={handleRequestPayout}
          disabled={requestPayout.isPending}
          className="rounded-lg bg-primary px-6 py-3 font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          {requestPayout.isPending ? t('common:loading') : t('seller:request_payout')}
        </button>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-text">{t('seller:payout_history')}</h2>

        {payouts.payouts.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg-surface p-8 text-center">
            <p className="text-text-secondary">{t('seller:no_payouts')}</p>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:amount')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:fee')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:status')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:requested_at')}
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                      {t('seller:paid_at')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payouts.payouts.map((payout) => (
                    <tr key={payout.id} className="hover:bg-bg-hover">
                      <td className="px-4 py-3 text-sm text-text">
                        {formatCurrency(payout.amount)}
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {formatCurrency(payout.fee)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                            payout.status === 'paid'
                              ? 'bg-green-100 text-green-700'
                              : payout.status === 'rejected'
                                ? 'bg-error/10 text-error'
                                : 'bg-primary/10 text-primary'
                          }`}
                        >
                          {payout.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {formatDate(payout.requestedAt)}
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">
                        {payout.paidAt ? formatDate(payout.paidAt) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { usePayouts, useApprovePayout, useMarkPayoutPaid, useRejectPayout } from '../../api/hooks/admin';
import { formatCurrency, formatDateTime } from '../../lib/format';
import type { PayoutDto } from '@somba/contracts';

export function PayoutsScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [status, setStatus] = useState<string>();
  const { data, isLoading } = usePayouts(status);
  const approveMutation = useApprovePayout();
  const paidMutation = useMarkPayoutPaid();
  const rejectMutation = useRejectPayout();

  const handleApprove = (id: string) => {
    approveMutation.mutate(id);
  };

  const handlePaid = (id: string) => {
    paidMutation.mutate(id);
  };

  const handleReject = (id: string) => {
    const reason = prompt(t('admin:reject_reason'));
    if (reason) {
      rejectMutation.mutate({ id, data: { reason } });
    }
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">{t('admin:payouts')}</h1>
        <div className="flex gap-2">
          <Button
            variant={status === undefined ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus(undefined)}
          >
            {t('admin:all')}
          </Button>
          <Button
            variant={status === 'requested' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus('requested')}
          >
            {t('admin:requested')}
          </Button>
          <Button
            variant={status === 'approved' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus('approved')}
          >
            {t('admin:approved')}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {data?.rows.map((payout: PayoutDto) => (
          <Card key={payout.id}>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text">{formatCurrency(payout.amount)}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${
                    payout.status === 'paid' ? 'bg-green-100 text-green-800' :
                    payout.status === 'approved' ? 'bg-blue-100 text-blue-800' :
                    payout.status === 'rejected' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {t(`enums:payout_status.${payout.status}`)}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  {t('admin:seller')}: {payout.sellerId}
                </p>
                <p className="text-sm text-text-secondary">
                  {t('admin:requested_at')}: {formatDateTime(payout.requestedAt)}
                </p>
                {payout.rejectReason && (
                  <p className="text-sm text-red-600">
                    {t('admin:reject_reason')}: {payout.rejectReason}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                {payout.status === 'requested' && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApprove(payout.id)}
                      loading={approveMutation.isPending}
                    >
                      {t('admin:approve')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleReject(payout.id)}
                      loading={rejectMutation.isPending}
                    >
                      {t('admin:reject')}
                    </Button>
                  </>
                )}
                {payout.status === 'approved' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handlePaid(payout.id)}
                    loading={paidMutation.isPending}
                  >
                    {t('admin:mark_paid')}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_payouts')}</div>
      )}
    </div>
  );
}

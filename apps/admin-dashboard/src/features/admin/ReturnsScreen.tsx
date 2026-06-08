import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useReturns, useResolveReturn } from '../../api/hooks/admin';
import { formatDateTime } from '../../lib/format';
import type { ReturnDto } from '@somba/contracts';

export function ReturnsScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [status, setStatus] = useState<string>();
  const { data, isLoading } = useReturns(status);
  const resolveMutation = useResolveReturn();

  const handleResolve = (id: string, decision: 'approve' | 'reject') => {
    let reason: string | undefined;
    if (decision === 'reject') {
      const promptResult = prompt(t('admin:reject_reason'));
      if (!promptResult) return;
      reason = promptResult;
    }
    resolveMutation.mutate({ id, data: { decision, reason } });
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">{t('admin:returns')}</h1>
        <div className="flex gap-2">
          <Button
            variant={status === undefined ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus(undefined)}
          >
            {t('admin:all')}
          </Button>
          <Button
            variant={status === 'pending' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus('pending')}
          >
            {t('admin:pending')}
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
        {data?.rows.map((returnItem: ReturnDto) => (
          <Card key={returnItem.id}>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text">{returnItem.orderId}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${
                    returnItem.status === 'approved' ? 'bg-green-100 text-green-800' :
                    returnItem.status === 'rejected' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {t(`enums:return_status.${returnItem.status}`)}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  {t('admin:reason')}: {t(`enums:return_reason.${returnItem.reason}`)}
                </p>
                {returnItem.description && (
                  <p className="text-sm text-text-secondary">{returnItem.description}</p>
                )}
                <p className="text-sm text-text-secondary">
                  {t('admin:created_at')}: {formatDateTime(returnItem.createdAt)}
                </p>
                {returnItem.adminReason && (
                  <p className="text-sm text-red-600">
                    {t('admin:admin_reason')}: {returnItem.adminReason}
                  </p>
                )}
              </div>
              {returnItem.status === 'pending' && (
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleResolve(returnItem.id, 'approve')}
                    loading={resolveMutation.isPending}
                  >
                    {t('admin:approve')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleResolve(returnItem.id, 'reject')}
                    loading={resolveMutation.isPending}
                  >
                    {t('admin:reject')}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_returns')}</div>
      )}
    </div>
  );
}

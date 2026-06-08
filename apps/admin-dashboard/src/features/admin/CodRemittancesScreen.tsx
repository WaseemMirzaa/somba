import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useCodRemittances } from '../../api/hooks/admin';
import { formatCurrency, formatDateTime } from '../../lib/format';
import type { CodRemittanceDto } from '@somba/contracts';

export function CodRemittancesScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [status, setStatus] = useState<string>();
  const { data, isLoading } = useCodRemittances(status);

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">{t('admin:cod_remittances')}</h1>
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
            variant={status === 'reconciled' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setStatus('reconciled')}
          >
            {t('admin:reconciled')}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {data?.rows.map((remittance: CodRemittanceDto) => (
          <Card key={remittance.id}>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-text">{remittance.riderId}</span>
                  <span className={`rounded px-2 py-0.5 text-xs ${
                    remittance.status === 'reconciled' ? 'bg-green-100 text-green-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {t(`enums:remittance_status.${remittance.status}`)}
                  </span>
                </div>
                <span className="text-sm text-text-secondary">{remittance.shiftDate}</span>
              </div>
              
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-text-secondary">{t('admin:expected')}</p>
                  <p className="font-semibold text-text">{formatCurrency(remittance.amountExpected)}</p>
                </div>
                {remittance.amountReceived !== null && (
                  <>
                    <div>
                      <p className="text-text-secondary">{t('admin:received')}</p>
                      <p className="font-semibold text-text">{formatCurrency(remittance.amountReceived)}</p>
                    </div>
                    <div>
                      <p className="text-text-secondary">{t('admin:variance')}</p>
                      <p className={`font-semibold ${
                        remittance.variance && remittance.variance < 0 ? 'text-red-600' : 
                        remittance.variance && remittance.variance > 0 ? 'text-green-600' : 
                        'text-text'
                      }`}>
                        {formatCurrency(remittance.variance ?? 0)}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {remittance.notes && (
                <p className="text-sm text-text-secondary">{t('admin:notes')}: {remittance.notes}</p>
              )}
              
              {remittance.reconciledAt && (
                <p className="text-sm text-text-secondary">
                  {t('admin:reconciled_at')}: {formatDateTime(remittance.reconciledAt)}
                </p>
              )}
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_remittances')}</div>
      )}
    </div>
  );
}

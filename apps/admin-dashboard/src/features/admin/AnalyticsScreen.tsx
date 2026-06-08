import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useAnalytics } from '../../api/hooks/admin';
import { formatCurrency } from '../../lib/format';

export function AnalyticsScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const [city, setCity] = useState<'Kinshasa' | 'Lubumbashi'>();
  const { data, isLoading } = useAnalytics({ period, city });

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">{t('admin:analytics')}</h1>
        <div className="flex gap-2">
          <Button
            variant={period === 'day' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setPeriod('day')}
          >
            {t('admin:day')}
          </Button>
          <Button
            variant={period === 'week' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setPeriod('week')}
          >
            {t('admin:week')}
          </Button>
          <Button
            variant={period === 'month' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setPeriod('month')}
          >
            {t('admin:month')}
          </Button>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          variant={city === undefined ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setCity(undefined)}
        >
          {t('admin:all_cities')}
        </Button>
        <Button
          variant={city === 'Kinshasa' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setCity('Kinshasa')}
        >
          Kinshasa
        </Button>
        <Button
          variant={city === 'Lubumbashi' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setCity('Lubumbashi')}
        >
          Lubumbashi
        </Button>
      </div>

      {data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">{t('admin:gmv')}</p>
              <p className="text-2xl font-bold text-text">{formatCurrency(data.gmv)}</p>
            </div>
          </Card>
          <Card>
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">{t('admin:order_count')}</p>
              <p className="text-2xl font-bold text-text">{data.orderCount}</p>
            </div>
          </Card>
          <Card>
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">{t('admin:commission_earned')}</p>
              <p className="text-2xl font-bold text-text">{formatCurrency(data.commissionEarned)}</p>
            </div>
          </Card>
          <Card>
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">{t('admin:payouts_paid')}</p>
              <p className="text-2xl font-bold text-text">{formatCurrency(data.payoutsPaid)}</p>
            </div>
          </Card>
          <Card>
            <div className="space-y-1">
              <p className="text-sm text-text-secondary">{t('admin:cod_outstanding')}</p>
              <p className="text-2xl font-bold text-text">{formatCurrency(data.codOutstanding)}</p>
            </div>
          </Card>
        </div>
      )}

      {data?.byStatus && (
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-text">{t('admin:orders_by_status')}</h2>
          <div className="space-y-2">
            {Object.entries(data.byStatus).map(([status, count]) => (
              <div key={status} className="flex justify-between">
                <span className="text-text-secondary">{t(`enums:order_status.${status}`)}</span>
                <span className="font-semibold text-text">{count}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

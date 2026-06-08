import { useTranslation } from 'react-i18next';
import { Skeleton } from '@somba/ui-web';
import { useDashboard, useCodRemittances } from '../../api/hooks/warehouse';
import { StatCard } from '../../components/StatCard';

export function DashboardScreen() {
  const { t } = useTranslation(['warehouse', 'common']);
  const { data, isLoading } = useDashboard();
  const { data: pendingCod = [] } = useCodRemittances('pending');

  if (isLoading) {
    return (
      <div>
        <h1 className="font-display text-2xl font-semibold">{t('warehouse:dashboard.title')}</h1>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">{t('warehouse:dashboard.title')}</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard
          label={t('warehouse:dashboard.inboundCount')}
          value={data?.inboundCount ?? 0}
          to="/"
        />
        <StatCard
          label={t('warehouse:dashboard.sortedCount')}
          value={data?.sortedCount ?? 0}
        />
        <StatCard
          label={t('warehouse:dashboard.dispatchedToday')}
          value={data?.dispatchedToday ?? 0}
        />
        <StatCard
          label={t('warehouse:dashboard.openBatches')}
          value={data?.openBatches ?? 0}
          to="/batches"
        />
        <StatCard
          label={t('warehouse:dashboard.pendingReturns')}
          value={data?.pendingReturns ?? 0}
          to="/returns"
        />
        <StatCard
          label={t('warehouse:dashboard.pendingCod')}
          value={pendingCod.length}
          to="/cod"
        />
      </div>
    </div>
  );
}

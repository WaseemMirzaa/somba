import { useTranslation } from 'react-i18next';
import { Spinner } from '@somba/ui-web';
import { useDashboard } from '../../api/hooks/warehouse';

export function DashboardScreen() {
  const { t } = useTranslation(['warehouse', 'common']);
  const { data, isLoading, error } = useDashboard();

  if (isLoading) return (
    <div className="flex items-center justify-center py-12">
      <Spinner size={32} />
    </div>
  );

  if (error || !data) return (
    <div className="rounded-lg bg-surface p-6 shadow-sm">
      <p className="text-error">{t('common:errors.loadFailed')}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t('warehouse:dashboard.title')}</h1>
      
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-medium text-ink-secondary">{t('warehouse:dashboard.inboundCount')}</h2>
          <p className="mt-2 font-display text-3xl font-semibold tabular">{data.inboundCount}</p>
        </div>
        
        <div className="rounded-lg bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-medium text-ink-secondary">{t('warehouse:dashboard.sortedCount')}</h2>
          <p className="mt-2 font-display text-3xl font-semibold tabular">{data.sortedCount}</p>
        </div>
        
        <div className="rounded-lg bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-medium text-ink-secondary">{t('warehouse:dashboard.openBatches')}</h2>
          <p className="mt-2 font-display text-3xl font-semibold tabular">{data.openBatches}</p>
        </div>
        
        <div className="rounded-lg bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-medium text-ink-secondary">{t('warehouse:dashboard.dispatchedToday')}</h2>
          <p className="mt-2 font-display text-3xl font-semibold tabular">{data.dispatchedToday}</p>
        </div>
        
        <div className="rounded-lg bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-medium text-ink-secondary">{t('warehouse:dashboard.pendingReturns')}</h2>
          <p className="mt-2 font-display text-3xl font-semibold tabular">{data.pendingReturns}</p>
        </div>
      </div>
    </div>
  );
}

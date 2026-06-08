import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton, StatusChip } from '@somba/ui-web';
import type { CodRemittanceDto } from '@somba/contracts';
import { useCodRemittances } from '../../api/hooks/warehouse';
import { useLocaleStore } from '../../stores/locale';
import { formatDate } from '../../lib/format';
import { DataTable } from '../../components/DataTable';
import { CreateRemittanceModal } from './CreateRemittanceModal';
import { ReconcileModal } from './ReconcileModal';

type CodFilter = 'all' | 'pending' | 'reconciled' | 'disputed';

export function CodScreen() {
  const { t } = useTranslation(['warehouse', 'common']);
  const { locale } = useLocaleStore();
  const [filter, setFilter] = useState<CodFilter>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [reconcileRow, setReconcileRow] = useState<CodRemittanceDto | null>(null);

  const { data: rows = [], isLoading } = useCodRemittances(
    filter === 'all' ? undefined : filter,
  );

  const filterKeys: CodFilter[] = ['all', 'pending', 'reconciled', 'disputed'];

  const formatUsd = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  const codTone = (status: string) => {
    if (status === 'reconciled') return 'success' as const;
    if (status === 'disputed') return 'danger' as const;
    return 'warning' as const;
  };

  if (isLoading) {
    return (
      <div className="mt-4 space-y-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  const headers = [
    t('warehouse:cod.colRider'),
    t('warehouse:cod.colShift'),
    t('warehouse:cod.colExpected'),
    t('warehouse:cod.colReceived'),
    t('warehouse:cod.colVariance'),
    t('warehouse:cod.colStatus'),
    t('warehouse:cod.colActions'),
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold">{t('warehouse:cod.title')}</h1>
        <Button variant="primary" onClick={() => setShowCreate(true)}>
          {t('warehouse:cod.create')}
        </Button>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {filterKeys.map((k) => (
          <Button
            key={k}
            size="sm"
            variant={filter === k ? 'primary' : 'ghost'}
            onClick={() => setFilter(k)}
          >
            {t(`warehouse:cod.filter.${k}`)}
          </Button>
        ))}
      </div>

      <DataTable headers={headers} empty={rows.length === 0} emptyLabel={t('warehouse:cod.empty')}>
        {rows.map((r) => (
          <tr key={r.id} className="border-t border-line">
            <td className="px-3 py-2">{r.riderId}</td>
            <td className="px-3 py-2">{formatDate(r.shiftDate, locale)}</td>
            <td className="px-3 py-2 tabular">{formatUsd(r.amountExpected)}</td>
            <td className="px-3 py-2 tabular">
              {r.amountReceived != null ? formatUsd(r.amountReceived) : '—'}
            </td>
            <td className="px-3 py-2 tabular">
              {r.variance != null ? formatUsd(r.variance) : '—'}
            </td>
            <td className="px-3 py-2">
              <StatusChip
                code=""
                tone={codTone(r.status)}
                label={t(`warehouse:cod.status.${r.status}`, { defaultValue: r.status })}
              />
            </td>
            <td className="px-3 py-2">
              {r.status === 'pending' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setReconcileRow(r)}
                >
                  {t('warehouse:cod.reconcile')}
                </Button>
              )}
            </td>
          </tr>
        ))}
      </DataTable>

      <CreateRemittanceModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onDone={() => setShowCreate(false)}
      />

      <ReconcileModal
        open={!!reconcileRow}
        remittanceId={reconcileRow?.id ?? ''}
        expected={reconcileRow?.amountExpected ?? 0}
        onClose={() => setReconcileRow(null)}
        onDone={() => setReconcileRow(null)}
      />
    </div>
  );
}

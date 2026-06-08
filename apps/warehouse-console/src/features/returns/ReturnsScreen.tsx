import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton, StatusChip } from '@somba/ui-web';
import type { ReturnDto } from '@somba/contracts';
import { useWarehouseReturns } from '../../api/hooks/warehouse';
import { useLocaleStore } from '../../stores/locale';
import { formatDate } from '../../lib/format';
import { DataTable } from '../../components/DataTable';
import { DispositionModal } from './DispositionModal';

export function ReturnsScreen() {
  const { t } = useTranslation(['warehouse', 'common']);
  const { locale } = useLocaleStore();
  const { data: returns = [], isLoading } = useWarehouseReturns();
  const [dispositionReturn, setDispositionReturn] = useState<ReturnDto | null>(null);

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
    t('warehouse:returns.colItem'),
    t('warehouse:returns.colReason'),
    t('warehouse:returns.colStatus'),
    t('warehouse:returns.colWindow'),
    t('warehouse:returns.colActions'),
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">{t('warehouse:returns.title')}</h1>

      <DataTable
        headers={headers}
        empty={returns.length === 0}
        emptyLabel={t('warehouse:returns.empty')}
      >
        {returns.map((r) => (
          <tr key={r.id} className="border-t border-line">
            <td className="px-3 py-2">{r.orderItemId}</td>
            <td className="px-3 py-2">
              {t(`warehouse:returns.reason.${r.reason}`, { defaultValue: r.reason })}
            </td>
            <td className="px-3 py-2">
              <StatusChip code="" tone="info" label={r.status} />
            </td>
            <td className="px-3 py-2">{formatDate(r.windowExpiresAt, locale)}</td>
            <td className="px-3 py-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setDispositionReturn(r)}
              >
                {t('warehouse:returns.disposition')}
              </Button>
            </td>
          </tr>
        ))}
      </DataTable>

      <DispositionModal
        open={!!dispositionReturn}
        returnId={dispositionReturn?.id ?? ''}
        onClose={() => setDispositionReturn(null)}
        onDone={() => setDispositionReturn(null)}
      />
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Skeleton, StatusChip } from '@somba/ui-web';
import { useInbound } from '../../api/hooks/warehouse';
import { useLocaleStore } from '../../stores/locale';
import { formatDate } from '../../lib/format';
import { ageTone, hoursSince } from '../../lib/aging';
import { DataTable } from '../../components/DataTable';

export function AgedScreen() {
  const { t } = useTranslation(['warehouse', 'common']);
  const { locale } = useLocaleStore();
  const { data: items = [], isLoading } = useInbound(1, 100);

  const aged = items
    .filter((i) => ageTone(i.arrivedAt) !== null)
    .sort((a, b) => (hoursSince(b.arrivedAt) ?? 0) - (hoursSince(a.arrivedAt) ?? 0));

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
    t('warehouse:inbound.colItem'),
    t('warehouse:inbound.colOrder'),
    t('warehouse:inbound.colSeller'),
    t('warehouse:inbound.colArrived'),
    '',
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">{t('warehouse:aged.title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('warehouse:aged.subtitle')}</p>

      <DataTable headers={headers} empty={aged.length === 0} emptyLabel={t('warehouse:aged.empty')}>
        {aged.map((item) => {
          const tone = ageTone(item.arrivedAt);
          return (
            <tr key={item.orderItemId} className="border-t border-line">
              <td className="px-3 py-2">{item.productName}</td>
              <td className="px-3 py-2">{item.orderId}</td>
              <td className="px-3 py-2">{item.sellerId}</td>
              <td className="px-3 py-2">
                {item.arrivedAt ? formatDate(item.arrivedAt, locale) : '—'}
              </td>
              <td className="px-3 py-2">
                {tone && (
                  <StatusChip
                    code=""
                    tone={tone === 'critical' ? 'danger' : 'warning'}
                    label={t(
                      tone === 'critical'
                        ? 'warehouse:aged.badge.critical'
                        : 'warehouse:aged.badge.warning',
                    )}
                  />
                )}
              </td>
            </tr>
          );
        })}
      </DataTable>
    </div>
  );
}

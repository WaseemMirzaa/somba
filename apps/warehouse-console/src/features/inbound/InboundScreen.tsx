import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton, StatusChip, useToast } from '@somba/ui-web';
import { useInbound, useReceive, useSort } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';
import { useLocaleStore } from '../../stores/locale';
import { formatDate } from '../../lib/format';
import { DataTable } from '../../components/DataTable';
import { ReceiveExceptionModal } from './ReceiveExceptionModal';

export function InboundScreen() {
  const { t } = useTranslation(['warehouse', 'common', 'enums', 'errors']);
  const { locale } = useLocaleStore();
  const { toast } = useToast();
  const { data: items = [], isLoading } = useInbound();
  const receive = useReceive();
  const sort = useSort();
  const [exceptionItem, setExceptionItem] = useState<string | null>(null);

  const handleReceive = async (orderItemId: string) => {
    try {
      await receive.mutateAsync({ orderItemId });
      toast({ message: t('warehouse:inbound.receivedOk'), tone: 'success' });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  };

  const handleSort = async (orderItemId: string) => {
    try {
      await sort.mutateAsync({ orderItemId });
      toast({ message: t('warehouse:inbound.sorted'), tone: 'success' });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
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
    t('warehouse:inbound.colItem'),
    t('warehouse:inbound.colOrder'),
    t('warehouse:inbound.colQty'),
    t('warehouse:inbound.colSeller'),
    t('warehouse:inbound.colStatus'),
    t('warehouse:inbound.colArrived'),
    t('warehouse:inbound.colActions'),
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">
        {t('warehouse:inbound.title')}
      </h1>

      <DataTable headers={headers} empty={items.length === 0} emptyLabel={t('warehouse:inbound.empty')}>
        {items.map((item) => (
          <tr key={item.orderItemId} className="border-t border-line">
            <td className="px-3 py-2">{item.productName}</td>
            <td className="px-3 py-2">{item.orderId}</td>
            <td className="px-3 py-2 tabular">{item.qty}</td>
            <td className="px-3 py-2">{item.sellerId}</td>
            <td className="px-3 py-2">
              <StatusChip
                code={item.itemStatus}
                label={t(`enums:orderStatus.${item.itemStatus}`, { defaultValue: item.itemStatus })}
              />
            </td>
            <td className="px-3 py-2">
              {item.arrivedAt ? formatDate(item.arrivedAt, locale) : '—'}
            </td>
            <td className="px-3 py-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleReceive(item.orderItemId)}
                  loading={receive.isPending}
                >
                  {t('warehouse:inbound.receiveOk')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExceptionItem(item.orderItemId)}
                >
                  {t('warehouse:inbound.exception')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleSort(item.orderItemId)}
                  loading={sort.isPending}
                >
                  {t('warehouse:inbound.sort')}
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      <ReceiveExceptionModal
        open={!!exceptionItem}
        orderItemId={exceptionItem ?? ''}
        onClose={() => setExceptionItem(null)}
        onDone={() => setExceptionItem(null)}
      />
    </div>
  );
}

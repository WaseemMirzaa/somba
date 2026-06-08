import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Spinner, useToast } from '@somba/ui-web';
import { useInbound, useReceive } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

export function InboundScreen() {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const { data, isLoading, error, refetch } = useInbound();
  const receive = useReceive();
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  const handleReceive = async (orderItemId: string) => {
    try {
      await receive.mutateAsync({ orderItemId });
      toast({ message: t('warehouse:inbound.receiveSuccess'), tone: 'success' });
      void refetch();
      setSelectedItem(null);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  };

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
      <h1 className="font-display text-3xl font-semibold">{t('warehouse:inbound.title')}</h1>
      
      {data.length === 0 ? (
        <div className="rounded-lg bg-surface p-6 text-center shadow-sm">
          <p className="text-ink-secondary">{t('warehouse:inbound.empty')}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg bg-surface shadow-sm">
          <table className="w-full">
            <thead className="bg-bg">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-ink-secondary">{t('warehouse:inbound.orderId')}</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-ink-secondary">{t('warehouse:inbound.product')}</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-ink-secondary">{t('warehouse:inbound.qty')}</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-ink-secondary">{t('warehouse:inbound.status')}</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-ink-secondary">{t('warehouse:inbound.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((item) => (
                <tr key={item.orderItemId}>
                  <td className="px-4 py-3 text-sm tabular">{item.orderId}</td>
                  <td className="px-4 py-3 text-sm">{item.productName}</td>
                  <td className="px-4 py-3 text-sm tabular">{item.qty}</td>
                  <td className="px-4 py-3 text-sm">{item.itemStatus}</td>
                  <td className="px-4 py-3 text-sm">
                    <Button
                      size="sm"
                      onClick={() => void handleReceive(item.orderItemId)}
                      loading={receive.isPending && selectedItem === item.orderItemId}
                      disabled={receive.isPending}
                    >
                      {t('warehouse:inbound.receive')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

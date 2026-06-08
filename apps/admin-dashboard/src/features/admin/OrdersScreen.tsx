import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useOverrideOrder } from '../../api/hooks/admin';
import { ORDER_STATUS } from '@somba/contracts';
import type { OrderStatus } from '@somba/contracts';

export function OrdersScreen() {
  const { t } = useTranslation(['admin', 'common', 'enums']);
  const [orderId, setOrderId] = useState('');
  const [orderItemId, setOrderItemId] = useState('');
  const [toStatus, setToStatus] = useState<OrderStatus>('DELIVERED');
  const [reason, setReason] = useState('');
  const [success, setSuccess] = useState(false);

  const overrideMut = useOverrideOrder();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(false);
    overrideMut.mutate(
      { orderId, data: { orderItemId, toStatus, reason } },
      {
        onSuccess: () => {
          setSuccess(true);
          setOrderId('');
          setOrderItemId('');
          setReason('');
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:orders_override')}</h1>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-text">
                {t('admin:order_id')}
              </label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                required
                placeholder="ord_…"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-text">
                {t('admin:order_item_id')}
              </label>
              <input
                className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                value={orderItemId}
                onChange={(e) => setOrderItemId(e.target.value)}
                required
                placeholder="oi_…"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">
              {t('admin:to_status')}
            </label>
            <select
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={toStatus}
              onChange={(e) => setToStatus(e.target.value as OrderStatus)}
            >
              {ORDER_STATUS.map((s) => (
                <option key={s} value={s}>
                  {t(`enums:orderStatus.${s}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-text">
              {t('admin:override_reason')}
            </label>
            <input
              className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          {overrideMut.isError && (
            <p className="text-sm text-red-600">
              {(overrideMut.error as Error)?.message ?? t('admin:override_error')}
            </p>
          )}
          {success && (
            <p className="text-sm text-green-600">{t('admin:override_success')}</p>
          )}

          <Button type="submit" variant="primary" size="sm" loading={overrideMut.isPending}>
            {t('admin:override')}
          </Button>
        </form>
      </Card>
    </div>
  );
}

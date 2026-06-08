import { useTranslation } from 'react-i18next';
import { useSellerOrders } from '../../api/hooks/seller';
import { useState } from 'react';
import { Link } from 'react-router-dom';

export function OrdersScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const { data: orders, isLoading, error } = useSellerOrders(page, 20, statusFilter || undefined);

  const handleStatusChange = (val: string) => {
    setStatusFilter(val);
    setPage(1);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-text-secondary">{t('common:loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-error bg-error/5 p-4">
        <p className="text-sm text-error">{t('common:error_loading')}</p>
      </div>
    );
  }

  if (!orders || orders.rows.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-text">{t('seller:orders')}</h1>
          <select
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text"
          >
            <option value="">{t('seller:orders_filter_all')}</option>
            <option value="AWAITING_SELLER_CONFIRMATION">AWAITING_SELLER_CONFIRMATION</option>
            <option value="READY_FOR_PICKUP">READY_FOR_PICKUP</option>
            <option value="PICKED_UP">PICKED_UP</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
        <div className="rounded-lg border border-border bg-bg-surface p-8 text-center">
          <p className="text-text-secondary">{t('seller:no_orders')}</p>
        </div>
      </div>
    );
  }

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (date: string) => new Date(date).toLocaleDateString();

  const totalPages = Math.ceil(orders.total / 20);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text">{t('seller:orders')}</h1>
        <select
          value={statusFilter}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="">{t('seller:orders_filter_all')}</option>
          <option value="AWAITING_SELLER_CONFIRMATION">AWAITING_SELLER_CONFIRMATION</option>
          <option value="READY_FOR_PICKUP">READY_FOR_PICKUP</option>
          <option value="PICKED_UP">PICKED_UP</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      <div className="rounded-lg border border-border bg-bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:product')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:variant')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:quantity')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:price')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:status')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:date')}
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-text-secondary">
                  {t('seller:actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.rows.map((item) => (
                <tr key={item.id} className="hover:bg-bg-hover">
                  <td className="px-4 py-3 text-sm text-text">{item.productTitle}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">{item.variantTitle}</td>
                  <td className="px-4 py-3 text-sm text-text">{item.qty}</td>
                  <td className="px-4 py-3 text-sm text-text">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {formatDate(item.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/orders/${item.id}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {t('seller:view')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
          >
            {t('common:previous')}
          </button>
          <span className="text-sm text-text-secondary">
            {t('common:page_of', { current: page, total: totalPages })}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text disabled:opacity-50"
          >
            {t('common:next')}
          </button>
        </div>
      )}
    </div>
  );
}

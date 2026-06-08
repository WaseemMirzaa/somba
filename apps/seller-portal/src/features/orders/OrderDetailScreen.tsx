import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { useSellerOrders, useMarkReady, useFlagUnavailable } from '../../api/hooks/seller';
import { useState } from 'react';

export function OrderDetailScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: orders } = useSellerOrders(1, 1000);
  const markReady = useMarkReady();
  const flagUnavailable = useFlagUnavailable();
  const [reason, setReason] = useState('');
  const [showReasonInput, setShowReasonInput] = useState(false);

  const item = orders?.rows.find((o) => o.id === id);

  if (!item) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate('/orders')}
          className="text-sm text-primary hover:underline"
        >
          ← {t('common:back')}
        </button>
        <div className="rounded-lg border border-border bg-bg-surface p-8 text-center">
          <p className="text-text-secondary">{t('seller:order_not_found')}</p>
        </div>
      </div>
    );
  }

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (date: string) => new Date(date).toLocaleString();

  const handleMarkReady = async () => {
    try {
      await markReady.mutateAsync(item.id);
      navigate('/orders');
    } catch (error) {
      console.error('Failed to mark ready:', error);
    }
  };

  const handleFlagUnavailable = async () => {
    if (!reason.trim()) return;
    try {
      await flagUnavailable.mutateAsync({ orderItemId: item.id, reason });
      navigate('/orders');
    } catch (error) {
      console.error('Failed to flag unavailable:', error);
    }
  };

  const canMarkReady = item.status === 'AWAITING_SELLER_CONFIRMATION';

  return (
    <div className="space-y-6">
      <button onClick={() => navigate('/orders')} className="text-sm text-primary hover:underline">
        ← {t('common:back')}
      </button>

      <div className="rounded-lg border border-border bg-bg-surface p-6">
        <h1 className="text-2xl font-semibold text-text">{t('seller:order_detail')}</h1>

        <div className="mt-6 space-y-4">
          <div>
            <p className="text-sm text-text-secondary">{t('seller:order_id')}</p>
            <p className="mt-1 font-mono text-sm text-text">{item.orderId}</p>
          </div>

          <div>
            <p className="text-sm text-text-secondary">{t('seller:product')}</p>
            <p className="mt-1 text-text">{item.productTitle}</p>
          </div>

          {item.variantTitle && (
            <div>
              <p className="text-sm text-text-secondary">{t('seller:variant')}</p>
              <p className="mt-1 text-text">{item.variantTitle}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-text-secondary">{t('seller:quantity')}</p>
              <p className="mt-1 text-text">{item.qty}</p>
            </div>
            <div>
              <p className="text-sm text-text-secondary">{t('seller:price')}</p>
              <p className="mt-1 text-text">{formatCurrency(item.unitPrice)}</p>
            </div>
          </div>

          <div>
            <p className="text-sm text-text-secondary">{t('seller:total')}</p>
            <p className="mt-1 text-lg font-semibold text-text">
              {formatCurrency(item.qty * item.unitPrice)}
            </p>
          </div>

          <div>
            <p className="text-sm text-text-secondary">{t('seller:status')}</p>
            <span className="mt-1 inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              {item.status}
            </span>
          </div>

          <div>
            <p className="text-sm text-text-secondary">{t('seller:date')}</p>
            <p className="mt-1 text-sm text-text">{formatDate(item.createdAt)}</p>
          </div>
        </div>

        {canMarkReady && (
          <div className="mt-6 flex gap-3">
            <button
              onClick={handleMarkReady}
              disabled={markReady.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {markReady.isPending ? t('common:loading') : t('seller:mark_ready')}
            </button>

            {!showReasonInput ? (
              <button
                onClick={() => setShowReasonInput(true)}
                className="rounded-lg border border-error bg-error/5 px-4 py-2 text-sm font-medium text-error hover:bg-error/10"
              >
                {t('seller:flag_unavailable')}
              </button>
            ) : (
              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('seller:reason_placeholder')}
                  className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text placeholder:text-text-secondary"
                />
                <button
                  onClick={handleFlagUnavailable}
                  disabled={flagUnavailable.isPending || !reason.trim()}
                  className="rounded-lg bg-error px-4 py-2 text-sm font-medium text-white hover:bg-error/90 disabled:opacity-50"
                >
                  {flagUnavailable.isPending ? t('common:loading') : t('common:confirm')}
                </button>
                <button
                  onClick={() => {
                    setShowReasonInput(false);
                    setReason('');
                  }}
                  className="rounded-lg border border-border bg-bg-surface px-4 py-2 text-sm text-text"
                >
                  {t('common:cancel')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

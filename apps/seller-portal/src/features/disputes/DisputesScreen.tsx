import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useSellerDisputes, useRespondToDispute } from '../../api/hooks/seller';
import { useToast } from '@somba/ui-web';

export function DisputesScreen() {
  const { t } = useTranslation(['common', 'seller']);
  const { toast } = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const { data, isLoading, error } = useSellerDisputes(status || undefined, page, 20);
  const respondMutation = useRespondToDispute();

  const formatDate = (date: string) => new Date(date).toLocaleDateString();

  const statusLabel: Record<string, string> = {
    open: t('seller:dispute_status_open'),
    responded: t('seller:dispute_status_responded'),
    resolved: t('seller:dispute_status_resolved'),
  };

  const statusClass: Record<string, string> = {
    open: 'bg-error/10 text-error',
    responded: 'bg-warning/10 text-warning',
    resolved: 'bg-success/10 text-success',
  };

  const handleStatusChange = (val: string) => {
    setStatus(val);
    setPage(1);
  };

  const handleRespond = async (id: string) => {
    if (!responseText.trim()) return;
    try {
      await respondMutation.mutateAsync({ id, message: responseText.trim() });
      toast({ message: t('seller:dispute_respond_submit'), tone: 'success' });
      setRespondingId(null);
      setResponseText('');
    } catch {
      toast({ message: t('common:error_loading'), tone: 'error' });
    }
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

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-text">{t('seller:disputes')}</h1>
        <select
          value={status}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="">{t('seller:dispute_filter_all')}</option>
          <option value="open">{t('seller:dispute_status_open')}</option>
          <option value="responded">{t('seller:dispute_status_responded')}</option>
          <option value="resolved">{t('seller:dispute_status_resolved')}</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg-surface p-8 text-center">
          <p className="text-text-secondary">{t('seller:no_disputes')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((dispute) => (
            <div key={dispute.id} className="rounded-lg border border-border bg-bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm text-text-secondary">
                    {t('seller:dispute_order')}:{' '}
                    <span className="font-medium text-text">{dispute.orderId}</span>
                  </p>
                  <p className="text-xs text-text-secondary">
                    {t('seller:dispute_opened')}: {formatDate(dispute.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={[
                      'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                      statusClass[dispute.status] ?? 'bg-primary/10 text-primary',
                    ].join(' ')}
                  >
                    {statusLabel[dispute.status] ?? dispute.status}
                  </span>
                  {dispute.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRespondingId(respondingId === dispute.id ? null : dispute.id);
                        setResponseText('');
                      }}
                      className="rounded-lg border border-border bg-bg-surface px-3 py-1.5 text-sm font-medium text-text hover:bg-bg-hover"
                    >
                      {t('seller:dispute_respond')}
                    </button>
                  )}
                </div>
              </div>

              {dispute.messages.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  {dispute.messages.map((msg, idx) => (
                    <div key={idx} className="rounded bg-bg-hover px-3 py-2">
                      <p className="text-xs text-text-secondary">{formatDate(msg.at)}</p>
                      <p className="mt-0.5 text-sm text-text">{msg.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {respondingId === dispute.id && (
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  <textarea
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder={t('seller:dispute_response_placeholder')}
                    rows={3}
                    className="w-full rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text placeholder:text-text-secondary focus:border-primary focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRespondingId(null)}
                      className="rounded-lg border border-border bg-bg-surface px-3 py-1.5 text-sm text-text hover:bg-bg-hover"
                    >
                      {t('common:actions.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRespond(dispute.id)}
                      disabled={!responseText.trim() || respondMutation.isPending}
                      className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-on-primary disabled:opacity-50 hover:opacity-90"
                    >
                      {t('seller:dispute_respond_submit')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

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

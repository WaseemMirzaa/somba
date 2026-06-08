import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { Card } from '../../components/Card';
import {
  useAdminDisputes,
  useResolveDispute,
  type DisputeDto,
} from '../../api/hooks/admin';
import { formatDate } from '../../lib/format';

export function DisputesScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [page, setPage] = useState(1);
  const [resolveId, setResolveId] = useState<string | null>(null);
  const [resolution, setResolution] = useState('');

  const { data, isLoading } = useAdminDisputes(page);
  const resolveMut = useResolveDispute();

  const handleResolve = () => {
    if (!resolveId || !resolution.trim()) return;
    resolveMut.mutate(
      { id: resolveId, resolution },
      {
        onSuccess: () => {
          setResolveId(null);
          setResolution('');
        },
      },
    );
  };

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:disputes')}</h1>

      <div className="space-y-3">
        {data?.rows.map((dispute: DisputeDto) => (
          <Card key={dispute.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-text">
                    {dispute.id}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      dispute.status === 'resolved'
                        ? 'bg-green-100 text-green-800'
                        : dispute.status === 'closed'
                          ? 'bg-gray-100 text-gray-800'
                          : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {dispute.status}
                  </span>
                  <span className="rounded bg-bg-subtle px-2 py-0.5 text-xs text-text-secondary">
                    {dispute.type}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  {t('admin:order')}: {dispute.orderId}
                </p>
                {dispute.resolution && (
                  <p className="text-sm text-text-secondary">
                    {t('admin:resolution')}: {dispute.resolution}
                  </p>
                )}
                <p className="text-xs text-text-secondary">{formatDate(dispute.createdAt)}</p>
              </div>
              {dispute.status === 'open' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setResolveId(dispute.id)}
                >
                  {t('admin:resolve')}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_disputes')}</div>
      )}

      {data && data.total > 20 && (
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            {t('admin:previous')}
          </Button>
          <span className="text-sm text-text-secondary">
            {t('admin:page')} {page}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={data.rows.length < 20}
          >
            {t('admin:next')}
          </Button>
        </div>
      )}

      {resolveId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-text">
              {t('admin:resolve_dispute')}
            </h2>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-text">
                {t('admin:resolution')}
              </label>
              <textarea
                className="w-full rounded border border-border bg-bg px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-brand"
                rows={3}
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
              />
            </div>
            {resolveMut.isError && (
              <p className="text-sm text-red-600">
                {(resolveMut.error as Error)?.message ?? t('admin:error')}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setResolveId(null);
                  setResolution('');
                }}
              >
                {t('admin:cancel')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleResolve}
                loading={resolveMut.isPending}
                disabled={!resolution.trim()}
              >
                {t('admin:resolve')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

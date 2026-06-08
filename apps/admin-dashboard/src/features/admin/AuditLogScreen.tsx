import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@somba/ui-web';
import { useAuditLog, type AuditLogEntryDto } from '../../api/hooks/admin';
import { formatDateTime } from '../../lib/format';

export function AuditLogScreen() {
  const { t } = useTranslation(['admin', 'common']);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAuditLog(page);

  if (isLoading) {
    return <div className="text-text-secondary">{t('common:loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">{t('admin:audit_log')}</h1>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-bg-subtle text-xs uppercase tracking-wide text-text-secondary">
            <tr>
              <th className="px-4 py-3 text-left">{t('admin:timestamp')}</th>
              <th className="px-4 py-3 text-left">{t('admin:actor')}</th>
              <th className="px-4 py-3 text-left">{t('admin:action')}</th>
              <th className="px-4 py-3 text-left">{t('admin:entity')}</th>
              <th className="px-4 py-3 text-left">{t('admin:entity_id')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data?.rows ?? []).map((entry: AuditLogEntryDto) => (
              <tr key={entry.id} className="bg-surface transition-colors hover:bg-bg-subtle">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-text-secondary">
                  {formatDateTime(entry.createdAt)}
                </td>
                <td className="px-4 py-3 text-text">{entry.actor}</td>
                <td className="px-4 py-3">
                  <span className="rounded bg-bg-subtle px-2 py-0.5 font-mono text-xs text-text-secondary">
                    {entry.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">{entry.entity}</td>
                <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                  {entry.entityId}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data?.rows.length === 0 && (
        <div className="text-center text-text-secondary">{t('admin:no_audit_logs')}</div>
      )}

      {data && data.total > 50 && (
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
            disabled={(data.rows.length ?? 0) < 50}
          >
            {t('admin:next')}
          </Button>
        </div>
      )}
    </div>
  );
}

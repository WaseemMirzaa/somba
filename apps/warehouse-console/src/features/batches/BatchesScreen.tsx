import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, StatusChip, useToast } from '@somba/ui-web';
import type { DispatchBatchDto } from '@somba/contracts';
import { useBatchStore } from '../../stores/batch';
import { useDispatchBatch } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';
import { DataTable } from '../../components/DataTable';
import { BatchFormModal } from './BatchFormModal';
import { ReassignRiderModal } from './ReassignRiderModal';

export function BatchesScreen() {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const batches = useBatchStore((s) => s.batches);
  const upsert = useBatchStore((s) => s.upsert);
  const dispatchBatch = useDispatchBatch();

  const [showCreate, setShowCreate] = useState(false);
  const [reassignBatch, setReassignBatch] = useState<DispatchBatchDto | null>(null);

  const handleDispatch = async (batch: DispatchBatchDto) => {
    try {
      const res = await dispatchBatch.mutateAsync(batch.id);
      upsert(res);
      toast({
        message: t('warehouse:batches.dispatched', { count: res.taskCount ?? 0 }),
        tone: 'success',
      });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  };

  const headers = [
    t('warehouse:batches.colId'),
    t('warehouse:batches.colZone'),
    t('warehouse:batches.colRider'),
    t('warehouse:batches.colStatus'),
    t('warehouse:batches.colActions'),
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold">
          {t('warehouse:batches.title')}
        </h1>
        <Button variant="primary" onClick={() => setShowCreate(true)}>
          {t('warehouse:batches.create')}
        </Button>
      </div>

      <DataTable
        headers={headers}
        empty={batches.length === 0}
        emptyLabel={t('warehouse:batches.empty')}
      >
        {batches.map((batch) => (
          <tr key={batch.id} className="border-t border-line">
            <td className="px-3 py-2 font-mono text-xs">{batch.id}</td>
            <td className="px-3 py-2">{batch.zoneId ?? '—'}</td>
            <td className="px-3 py-2">{batch.riderId ?? t('warehouse:batches.noRider')}</td>
            <td className="px-3 py-2">
              <StatusChip
                code=""
                tone={batch.status === 'dispatched' ? 'success' : 'info'}
                label={batch.status}
              />
            </td>
            <td className="px-3 py-2">
              <div className="flex items-center gap-2">
                {batch.status === 'building' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleDispatch(batch)}
                    loading={dispatchBatch.isPending}
                  >
                    {t('warehouse:batches.dispatch')}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setReassignBatch(batch)}
                >
                  {t('warehouse:batches.reassign')}
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      <BatchFormModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(b) => upsert(b)}
      />

      <ReassignRiderModal
        open={!!reassignBatch}
        batchId={reassignBatch?.id ?? ''}
        onClose={() => setReassignBatch(null)}
        onReassigned={(b) => {
          upsert(b);
          setReassignBatch(null);
        }}
      />
    </div>
  );
}

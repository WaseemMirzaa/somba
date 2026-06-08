import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { zCreateBatchReq, type CreateBatchReq, type DispatchBatchDto } from '@somba/contracts';
import { Button, Input, useToast } from '@somba/ui-web';
import { useCreateBatch, useDispatchBatch } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

export function DispatchScreen() {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const createBatch = useCreateBatch();
  const dispatch = useDispatchBatch();
  const [batches, setBatches] = useState<DispatchBatchDto[]>([]);
  
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateBatchReq>({
    resolver: zodResolver(zCreateBatchReq),
  });

  const onCreateBatch = handleSubmit(async (data) => {
    try {
      const batch = await createBatch.mutateAsync(data);
      setBatches((prev) => [...prev, batch]);
      toast({ message: t('warehouse:dispatch.batchCreated'), tone: 'success' });
      reset();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  });

  const handleDispatch = async (batchId: string) => {
    try {
      await dispatch.mutateAsync(batchId);
      setBatches((prev) => prev.map((b) => b.id === batchId ? { ...b, status: 'dispatched' } : b));
      toast({ message: t('warehouse:dispatch.dispatchSuccess'), tone: 'success' });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t('warehouse:dispatch.title')}</h1>
      
      <div className="rounded-lg bg-surface p-6 shadow-sm">
        <h2 className="font-display text-xl font-medium">{t('warehouse:dispatch.createBatch')}</h2>
        <form onSubmit={onCreateBatch} className="mt-4 space-y-4">
          <Input
            label={t('warehouse:dispatch.warehouseId')}
            {...register('warehouseId')}
            error={errors.warehouseId?.message}
            placeholder="wh_kin"
          />
          <Input
            label={t('warehouse:dispatch.zoneId')}
            {...register('zoneId')}
            error={errors.zoneId?.message}
            placeholder="zone_001"
          />
          <Input
            label={t('warehouse:dispatch.direction')}
            {...register('direction')}
            error={errors.direction?.message}
            placeholder="North"
          />
          <Button type="submit" loading={createBatch.isPending}>
            {t('warehouse:dispatch.createButton')}
          </Button>
        </form>
      </div>

      {batches.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-medium">{t('warehouse:dispatch.batches')}</h2>
          {batches.map((batch) => (
            <div key={batch.id} className="flex items-center justify-between rounded-lg bg-surface p-4 shadow-sm">
              <div>
                <p className="font-medium">{batch.id}</p>
                <p className="text-sm text-ink-secondary">
                  {t('warehouse:dispatch.zone')}: {batch.zoneId} • {t('warehouse:dispatch.status')}: {batch.status}
                </p>
              </div>
              {batch.status === 'building' && (
                <Button
                  onClick={() => void handleDispatch(batch.id)}
                  loading={dispatch.isPending}
                >
                  {t('warehouse:dispatch.dispatchButton')}
                </Button>
              )}
              {batch.status === 'dispatched' && (
                <span className="rounded bg-success/10 px-3 py-1 text-sm font-medium text-success">
                  {t('warehouse:dispatch.dispatched')}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

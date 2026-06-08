import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zCreateBatchReq, type CreateBatchReq, type DispatchBatchDto } from '@somba/contracts';
import { Button, Input, Modal, useToast } from '@somba/ui-web';
import { useCreateBatch } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (b: DispatchBatchDto) => void;
}

export function BatchFormModal({ open, onClose, onCreated }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const createBatch = useCreateBatch();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateBatchReq>({
    resolver: zodResolver(zCreateBatchReq),
    defaultValues: { warehouseId: 'wh_kin' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const res = await createBatch.mutateAsync(data);
      toast({ message: t('warehouse:batches.form.created'), tone: 'success' });
      onCreated(res);
      reset({ warehouseId: 'wh_kin' });
      onClose();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      if (e instanceof ApiError && e.fields) {
        for (const [field, msg] of Object.entries(e.fields)) {
          setError(field as keyof CreateBatchReq, { message: msg });
        }
      } else {
        toast({ message: t(errorKey(code)), tone: 'error' });
      }
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('warehouse:batches.form.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="batch-form" loading={createBatch.isPending}>
            {t('warehouse:batches.form.submit')}
          </Button>
        </>
      }
    >
      <form id="batch-form" onSubmit={onSubmit} className="space-y-3">
        <input type="hidden" {...register('warehouseId')} />
        <Input
          label={t('warehouse:batches.form.zoneLabel')}
          {...register('zoneId')}
          error={errors.zoneId?.message}
        />
        <Input
          label={t('warehouse:batches.form.directionLabel')}
          {...register('direction')}
          error={errors.direction?.message}
        />
      </form>
    </Modal>
  );
}

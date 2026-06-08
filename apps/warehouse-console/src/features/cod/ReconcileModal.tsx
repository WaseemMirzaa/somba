import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zReconcileReq, type ReconcileReq } from '@somba/contracts';
import { Button, Input, Modal, Textarea, useToast } from '@somba/ui-web';
import { useReconcileCod } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  remittanceId: string;
  expected: number;
  onClose: () => void;
  onDone: () => void;
}

export function ReconcileModal({ open, remittanceId, expected, onClose, onDone }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const reconcile = useReconcileCod();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReconcileReq>({
    resolver: zodResolver(zReconcileReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await reconcile.mutateAsync({ id: remittanceId, body: data });
      toast({ message: t('warehouse:cod.reconcileForm.done'), tone: 'success' });
      reset();
      onDone();
      onClose();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      toast({ message: t(errorKey(code)), tone: 'error' });
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('warehouse:cod.reconcileForm.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="reconcile-form"
            loading={reconcile.isPending}
          >
            {t('warehouse:cod.reconcileForm.submit')}
          </Button>
        </>
      }
    >
      <form id="reconcile-form" onSubmit={onSubmit} className="space-y-3">
        <p className="text-sm text-muted">
          {t('warehouse:cod.reconcileForm.expectedLabel')}:{' '}
          <span className="font-semibold tabular text-ink">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(expected)}
          </span>
        </p>
        <Input
          type="number"
          step="0.01"
          label={t('warehouse:cod.reconcileForm.receivedLabel')}
          {...register('amountReceived', { valueAsNumber: true })}
          error={errors.amountReceived?.message}
        />
        <Textarea
          label={t('warehouse:cod.reconcileForm.notesLabel')}
          {...register('notes')}
          error={errors.notes?.message}
        />
      </form>
    </Modal>
  );
}

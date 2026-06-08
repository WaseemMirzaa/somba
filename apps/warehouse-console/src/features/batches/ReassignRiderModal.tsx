import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zReassignReq, type ReassignReq, type DispatchBatchDto } from '@somba/contracts';
import { Button, Input, Modal, useToast } from '@somba/ui-web';
import { useReassignRider } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  batchId: string;
  onClose: () => void;
  onReassigned: (b: DispatchBatchDto) => void;
}

export function ReassignRiderModal({ open, batchId, onClose, onReassigned }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const reassign = useReassignRider();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ReassignReq>({
    resolver: zodResolver(zReassignReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const res = await reassign.mutateAsync({ id: batchId, riderId: data.riderId });
      toast({ message: t('warehouse:reassign.done'), tone: 'success' });
      onReassigned(res);
      reset();
      onClose();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      if (e instanceof ApiError && e.fields) {
        for (const [field, msg] of Object.entries(e.fields)) {
          setError(field as keyof ReassignReq, { message: msg });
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
      title={t('warehouse:reassign.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="reassign-form" loading={reassign.isPending}>
            {t('warehouse:reassign.submit')}
          </Button>
        </>
      }
    >
      <form id="reassign-form" onSubmit={onSubmit} className="space-y-3">
        <Input
          label={t('warehouse:reassign.riderLabel')}
          {...register('riderId')}
          error={errors.riderId?.message}
        />
      </form>
    </Modal>
  );
}

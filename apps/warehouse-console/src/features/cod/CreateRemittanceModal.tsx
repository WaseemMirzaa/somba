import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zCreateRemittanceReq, type CreateRemittanceReq } from '@somba/contracts';
import { Button, Input, Modal, useToast } from '@somba/ui-web';
import { useCreateRemittance } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}

export function CreateRemittanceModal({ open, onClose, onDone }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const createRemittance = useCreateRemittance();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateRemittanceReq>({
    resolver: zodResolver(zCreateRemittanceReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await createRemittance.mutateAsync(data);
      toast({ message: t('warehouse:cod.form.created'), tone: 'success' });
      reset();
      onDone();
      onClose();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      if (e instanceof ApiError && e.fields) {
        for (const [field, msg] of Object.entries(e.fields)) {
          setError(field as keyof CreateRemittanceReq, { message: msg });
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
      title={t('warehouse:cod.form.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="create-remittance-form"
            loading={createRemittance.isPending}
          >
            {t('warehouse:cod.form.submit')}
          </Button>
        </>
      }
    >
      <form id="create-remittance-form" onSubmit={onSubmit} className="space-y-3">
        <Input
          label={t('warehouse:cod.form.riderLabel')}
          {...register('riderId')}
          error={errors.riderId?.message}
        />
        <Input
          type="date"
          label={t('warehouse:cod.form.shiftLabel')}
          {...register('shiftDate')}
          error={errors.shiftDate?.message}
        />
      </form>
    </Modal>
  );
}

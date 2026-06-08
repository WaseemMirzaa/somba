import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zReceiveReq, type ReceiveReq } from '@somba/contracts';
import { Button, Modal, Select, Textarea, useToast } from '@somba/ui-web';
import { useReceive } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  orderItemId: string;
  onClose: () => void;
  onDone: () => void;
}

export function ReceiveExceptionModal({ open, orderItemId, onClose, onDone }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const receive = useReceive();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ReceiveReq>({
    resolver: zodResolver(zReceiveReq),
    defaultValues: { orderItemId, exception: 'damaged' },
  });

  useEffect(() => {
    if (open) reset({ orderItemId, exception: 'damaged', notes: '' });
  }, [open, orderItemId, reset]);

  const onSubmit = handleSubmit(async (data) => {
    try {
      await receive.mutateAsync(data);
      toast({ message: t('warehouse:exception.done'), tone: 'success' });
      onDone();
      onClose();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      if (e instanceof ApiError && e.fields) {
        for (const [field, msg] of Object.entries(e.fields)) {
          setError(field as keyof ReceiveReq, { message: msg });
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
      title={t('warehouse:exception.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="primary" type="submit" form="exception-form" loading={receive.isPending}>
            {t('warehouse:exception.submit')}
          </Button>
        </>
      }
    >
      <form id="exception-form" onSubmit={onSubmit} className="space-y-3">
        <input type="hidden" {...register('orderItemId')} />
        <Select
          label={t('warehouse:exception.reasonLabel')}
          {...register('exception')}
          error={errors.exception?.message}
          options={[
            { value: 'damaged', label: t('warehouse:exception.reason.damaged') },
            { value: 'missing', label: t('warehouse:exception.reason.missing') },
            { value: 'mismatch', label: t('warehouse:exception.reason.mismatch') },
          ]}
        />
        <Textarea
          label={t('warehouse:exception.notesLabel')}
          {...register('notes')}
          error={errors.notes?.message}
        />
      </form>
    </Modal>
  );
}

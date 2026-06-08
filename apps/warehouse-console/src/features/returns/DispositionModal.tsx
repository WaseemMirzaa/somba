import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zDispositionReq, type DispositionReq } from '@somba/contracts';
import { Button, Modal, Select, useToast } from '@somba/ui-web';
import { useDisposition } from '../../api/hooks/warehouse';
import { ApiError, errorKey } from '../../api/errors';

interface Props {
  open: boolean;
  returnId: string;
  onClose: () => void;
  onDone: () => void;
}

export function DispositionModal({ open, returnId, onClose, onDone }: Props) {
  const { t } = useTranslation(['warehouse', 'common', 'errors']);
  const { toast } = useToast();
  const disposition = useDisposition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DispositionReq>({
    resolver: zodResolver(zDispositionReq),
    defaultValues: { conditionOk: true, disposition: 're_dispatch' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      await disposition.mutateAsync({ id: returnId, body: data });
      toast({ message: t('warehouse:disposition.done'), tone: 'success' });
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
      title={t('warehouse:disposition.title')}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="disposition-form"
            loading={disposition.isPending}
          >
            {t('warehouse:disposition.submit')}
          </Button>
        </>
      }
    >
      <form id="disposition-form" onSubmit={onSubmit} className="space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('conditionOk')} />
          {t('warehouse:disposition.conditionLabel')}
        </label>
        <Select
          label={t('warehouse:disposition.decisionLabel')}
          {...register('disposition')}
          error={errors.disposition?.message}
          options={[
            { value: 're_dispatch', label: t('warehouse:disposition.option.re_dispatch') },
            { value: 'return_to_seller', label: t('warehouse:disposition.option.return_to_seller') },
            { value: 'dispose', label: t('warehouse:disposition.option.dispose') },
          ]}
        />
      </form>
    </Modal>
  );
}

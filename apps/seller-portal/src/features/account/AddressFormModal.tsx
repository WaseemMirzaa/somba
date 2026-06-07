import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { zAddressReq, type Address, type AddressReq } from '@somba/contracts';
import { Button, Input, Modal, Select, useToast } from '@somba/ui-web';
import { ApiError, errorKey } from '../../api/errors';

export function AddressFormModal({
  open,
  address,
  onClose,
  onSave,
}: {
  open: boolean;
  address: Address | null;
  onClose: () => void;
  onSave: (body: AddressReq) => Promise<void>;
}) {
  const { t } = useTranslation('account');
  const { toast } = useToast();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<AddressReq>({
    resolver: zodResolver(zAddressReq),
    defaultValues: { city: 'Kinshasa', isDefault: false, geoLat: -4.32, geoLong: 15.31 },
  });

  useEffect(() => {
    if (address) {
      reset({
        recipient: address.recipient,
        phone: address.phone,
        city: address.city as 'Kinshasa' | 'Lubumbashi',
        commune: address.commune,
        street: address.street,
        landmark: address.landmark ?? undefined,
        geoLat: address.geoLat,
        geoLong: address.geoLong,
        isDefault: address.isDefault,
        label: address.label ?? undefined,
      });
    } else {
      reset({ city: 'Kinshasa', isDefault: false, geoLat: -4.32, geoLong: 15.31, recipient: '', phone: '', commune: '', street: '' });
    }
  }, [address, reset, open]);

  const cities = [
    { value: 'Kinshasa', label: 'Kinshasa' },
    { value: 'Lubumbashi', label: 'Lubumbashi' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={address ? t('addresses.edit') : t('addresses.add')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common:actions.cancel', { defaultValue: 'Annuler' })}</Button>
          <Button
            loading={isSubmitting}
            onClick={handleSubmit(async (d) => {
              try {
                await onSave(d);
              } catch (e) {
                const code = e instanceof ApiError ? e.code : 'INTERNAL';
                const fields = e instanceof ApiError ? e.fields : undefined;
                if (fields) {
                  for (const [name, msg] of Object.entries(fields)) {
                    setError(name as keyof AddressReq, { message: msg });
                  }
                } else {
                  toast({ message: t(errorKey(code)), tone: 'error' });
                }
              }
            })}
          >
            {t('common:actions.save', { defaultValue: 'Enregistrer' })}
          </Button>
        </>
      }
    >
      <form className="space-y-3">
        <Input label={t('addresses.recipient')} {...register('recipient')} error={errors.recipient?.message} />
        <Input label={t('addresses.phone')} {...register('phone')} error={errors.phone?.message} />
        <Select label={t('addresses.city')} options={cities} {...register('city')} error={errors.city?.message} />
        <Input label={t('addresses.commune')} {...register('commune')} error={errors.commune?.message} />
        <Input label={t('addresses.street')} {...register('street')} error={errors.street?.message} />
        <Input label={t('addresses.landmark')} {...register('landmark')} />
        <Input label={t('addresses.geoLat')} type="number" step="any" {...register('geoLat', { valueAsNumber: true })} />
        <Input label={t('addresses.geoLong')} type="number" step="any" {...register('geoLong', { valueAsNumber: true })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('isDefault')} />{t('addresses.setDefault')}</label>
      </form>
    </Modal>
  );
}

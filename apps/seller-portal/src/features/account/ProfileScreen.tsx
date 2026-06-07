import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zUpdateMeReq, type UpdateMeReq } from '@somba/contracts';
import { Button, Input, Skeleton, StatusChip, useToast } from '@somba/ui-web';
import { useMe, useUpdateMe } from '../../api/hooks/account';

const statusTone: Record<string, 'success' | 'warning' | 'danger'> = {
  active: 'success',
  pending_verification: 'warning',
  suspended: 'danger',
  banned: 'danger',
};

export function ProfileScreen() {
  const { t } = useTranslation(['account', 'common']);
  const { toast } = useToast();
  const { data: me, isLoading } = useMe();
  const update = useUpdateMe();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<UpdateMeReq>({
    resolver: zodResolver(zUpdateMeReq),
  });

  if (isLoading || !me) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }

  const onEdit = () => reset({ name: me.name, email: me.email ?? undefined, phone: me.phone ?? undefined });

  const onSubmit = handleSubmit(async (data) => {
    await update.mutateAsync(data);
    toast({ message: t('profile.saved'), tone: 'success' });
  });

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold">{t('profile.title')}</h1>
      <div className="mt-4 flex items-center gap-2">
        <span className="text-sm text-muted">{t('profile.statusLabel')}</span>
        <StatusChip
          code={me.status}
          label={t(`profile.status.${me.status}`)}
          tone={statusTone[me.status] ?? 'neutral'}
        />
      </div>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('profile.name')} defaultValue={me.name} {...register('name')} error={errors.name?.message} />
        <Input label={t('profile.email')} defaultValue={me.email ?? ''} {...register('email')} error={errors.email?.message} />
        <Input label={t('profile.phone')} defaultValue={me.phone ?? ''} {...register('phone')} error={errors.phone?.message} />
        <Button type="button" variant="secondary" onClick={onEdit}>{t('profile.edit')}</Button>
        <Button type="submit" loading={update.isPending}>{t('common:actions.save', { defaultValue: 'Enregistrer' })}</Button>
      </form>
    </div>
  );
}

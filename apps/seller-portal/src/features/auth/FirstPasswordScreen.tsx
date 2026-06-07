import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zFirstPasswordReq, type FirstPasswordReq } from '@somba/contracts';
import { Button, Input } from '@somba/ui-web';
import { useFirstPassword } from '../../api/hooks/auth';
import { useMe } from '../../api/hooks/account';

export function FirstPasswordScreen() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const first = useFirstPassword();
  const { refetch } = useMe();
  const { register, handleSubmit, formState: { errors } } = useForm<FirstPasswordReq>({
    resolver: zodResolver(zFirstPasswordReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    await first.mutateAsync(data);
    await refetch();
    navigate('/');
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('password.firstTitle')}</h1>
      <p className="mt-2 text-sm text-muted">{t('password.firstPrompt')}</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('password.newLabel')} type="password" {...register('newPassword')} error={errors.newPassword?.message} />
        <Button type="submit" loading={first.isPending} className="w-full">{t('password.firstTitle')}</Button>
      </form>
    </div>
  );
}

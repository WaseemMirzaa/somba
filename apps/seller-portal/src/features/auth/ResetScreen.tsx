import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zResetReq, type ResetReq } from '@somba/contracts';
import { Button, Input, useToast } from '@somba/ui-web';
import { useReset } from '../../api/hooks/auth';

export function ResetScreen() {
  const { t } = useTranslation('auth');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const reset = useReset();
  const identifier = params.get('identifier') ?? '';
  const devOtp = sessionStorage.getItem('somba.devOtp');

  const { register, handleSubmit, formState: { errors } } = useForm<ResetReq>({
    resolver: zodResolver(zResetReq),
    defaultValues: { identifier, code: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    await reset.mutateAsync(data);
    sessionStorage.removeItem('somba.devOtp');
    toast({ message: t('password.resetDone'), tone: 'success' });
    navigate('/login');
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('password.resetTitle')}</h1>
      {devOtp ? <p className="mt-2 rounded-md bg-warning-soft p-3 text-sm text-warning">{t('otp.devHint', { code: devOtp })}</p> : null}
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('password.codeLabel')} {...register('code')} error={errors.code?.message} />
        <Input label={t('password.newLabel')} type="password" {...register('newPassword')} error={errors.newPassword?.message} />
        <Button type="submit" loading={reset.isPending} className="w-full">{t('password.resetTitle')}</Button>
      </form>
    </div>
  );
}

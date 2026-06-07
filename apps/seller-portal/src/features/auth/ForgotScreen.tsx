import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zForgotReq, type ForgotReq } from '@somba/contracts';
import { Button, Input } from '@somba/ui-web';
import { useForgot } from '../../api/hooks/auth';

export function ForgotScreen() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const forgot = useForgot();
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotReq>({
    resolver: zodResolver(zForgotReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    const res = await forgot.mutateAsync(data);
    if (res.devOtp) sessionStorage.setItem('somba.devOtp', res.devOtp);
    navigate(`/reset?identifier=${encodeURIComponent(data.identifier)}`);
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('password.forgotTitle')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('password.identifierLabel')} {...register('identifier')} error={errors.identifier?.message} />
        <Button type="submit" loading={forgot.isPending} className="w-full">{t('common:actions.confirm', { defaultValue: 'Continuer' })}</Button>
      </form>
    </div>
  );
}

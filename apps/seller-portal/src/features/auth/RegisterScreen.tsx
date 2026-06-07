import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zRegisterReq, type RegisterReq } from '@somba/contracts';
import { Button, Input } from '@somba/ui-web';
import { useRegister } from '../../api/hooks/auth';
import { useLocaleStore } from '../../stores/locale';

export function RegisterScreen() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const locale = useLocaleStore((s) => s.locale);
  const registerMut = useRegister();
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterReq>({
    resolver: zodResolver(zRegisterReq),
    defaultValues: { role: 'seller', language: locale },
  });

  const onSubmit = handleSubmit(async (data) => {
    const res = await registerMut.mutateAsync({ ...data, role: 'seller', language: locale });
    if (res.devOtp) sessionStorage.setItem('somba.devOtp', res.devOtp);
    const id = data.email ?? data.phone ?? '';
    const purpose = data.email ? 'verify_email' : 'verify_phone';
    navigate(`/verify?identifier=${encodeURIComponent(id)}&purpose=${purpose}`);
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('register.title')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('register.namePlaceholder')} {...register('name')} error={errors.name?.message} />
        <Input label={t('register.emailLabel')} {...register('email')} error={errors.email?.message} />
        <Input label={t('register.phoneLabel')} {...register('phone')} error={errors.phone?.message} />
        <Input label={t('register.passwordLabel')} type="password" {...register('password')} error={errors.password?.message} />
        <Button type="submit" loading={registerMut.isPending} className="w-full">{t('register.submit')}</Button>
      </form>
      <p className="mt-4 text-sm"><Link to="/login" className="text-accent">{t('register.haveAccount')}</Link></p>
    </div>
  );
}

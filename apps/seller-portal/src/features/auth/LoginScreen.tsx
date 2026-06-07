import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zLoginReq, type LoginReq, type PublicUser } from '@somba/contracts';
import { Button, Input, useToast } from '@somba/ui-web';
import { useLogin } from '../../api/hooks/auth';
import { apiFetch } from '../../api/client';
import { ApiError, errorKey } from '../../api/errors';
import { useSessionStore } from '../../stores/session';

export function LoginScreen() {
  const { t } = useTranslation(['auth', 'errors']);
  const navigate = useNavigate();
  const { toast } = useToast();
  const setSession = useSessionStore((s) => s.setSession);
  const login = useLogin();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<LoginReq>({
    resolver: zodResolver(zLoginReq),
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const tokens = await login.mutateAsync(data);
      useSessionStore.setState({ accessToken: tokens.accessToken });
      localStorage.setItem('somba.seller.refresh', tokens.refreshToken);
      const user = await apiFetch<PublicUser>('/me');
      setSession(tokens.accessToken, tokens.refreshToken, user);
      navigate('/');
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      if (code === 'AUTH.INVALID_CREDENTIALS') {
        setError('identifier', { message: t(errorKey(code)) });
      } else {
        toast({ message: t(errorKey(code)), tone: 'error' });
      }
    }
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('auth:login.title')}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('auth:login.identifierLabel')} {...register('identifier')} error={errors.identifier?.message} />
        <Input label={t('auth:login.passwordLabel')} type="password" {...register('password')} error={errors.password?.message} />
        <Button type="submit" loading={login.isPending} className="w-full">{t('auth:login.submit')}</Button>
      </form>
      <p className="mt-4 text-sm"><Link to="/forgot" className="text-accent">{t('auth:login.forgot')}</Link></p>
      <p className="mt-2 text-sm"><Link to="/register" className="text-accent">{t('auth:login.noAccount')}</Link></p>
    </div>
  );
}

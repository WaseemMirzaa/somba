import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { zOtpVerifyReq, type OtpVerifyReq, type PublicUser } from '@somba/contracts';
import { Button, Input, useToast } from '@somba/ui-web';
import { useResendOtp, useVerifyOtp } from '../../api/hooks/auth';
import { apiFetch } from '../../api/client';
import { ApiError, errorKey } from '../../api/errors';
import { useSessionStore } from '../../stores/session';

export function OtpScreen() {
  const { t } = useTranslation(['auth', 'errors']);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const verify = useVerifyOtp();
  const resend = useResendOtp();
  const devOtp = sessionStorage.getItem('somba.devOtp');
  const identifier = params.get('identifier') ?? '';
  const purpose = (params.get('purpose') ?? 'verify_email') as OtpVerifyReq['purpose'];

  const { register, handleSubmit, setError, formState: { errors } } = useForm<OtpVerifyReq>({
    resolver: zodResolver(zOtpVerifyReq),
    defaultValues: { identifier, purpose, code: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    try {
      const res = await verify.mutateAsync(data);
      sessionStorage.removeItem('somba.devOtp');
      if ('accessToken' in res) {
        useSessionStore.setState({ accessToken: res.accessToken });
        localStorage.setItem('somba.seller.refresh', res.refreshToken);
        const user = await apiFetch<PublicUser>('/me');
        useSessionStore.getState().setSession(res.accessToken, res.refreshToken, user);
        navigate('/');
      } else {
        toast({ message: t('register.success'), tone: 'success' });
        navigate('/login');
      }
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'INTERNAL';
      setError('code', { message: t(errorKey(code)) });
    }
  });

  return (
    <div className="mx-auto max-w-md py-12">
      <h1 className="font-display text-2xl font-semibold">{t('otp.title')}</h1>
      {devOtp ? (
        <p className="mt-2 rounded-md bg-warning-soft p-3 text-sm text-warning">{t('otp.devHint', { code: devOtp })}</p>
      ) : null}
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Input label={t('otp.prompt')} {...register('code')} error={errors.code?.message} />
        <Button type="submit" loading={verify.isPending} className="w-full">{t('otp.submit')}</Button>
      </form>
      <Button
        variant="ghost"
        className="mt-4"
        loading={resend.isPending}
        onClick={() => void resend.mutateAsync({ identifier, purpose }).then(() => toast({ message: t('otp.resent'), tone: 'info' }))}
      >
        {t('otp.resend')}
      </Button>
    </div>
  );
}

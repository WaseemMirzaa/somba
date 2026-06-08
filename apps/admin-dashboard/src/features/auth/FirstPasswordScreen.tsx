import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { apiFetch } from '../../api/client';
import { useSessionStore } from '../../stores/session';
import type { PublicUser } from '@somba/contracts';

const schema = z.object({
  password: z.string().min(8),
  confirmPassword: z.string().min(8),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

export function FirstPasswordScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setUser } = useSessionStore();
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    const updated = await apiFetch<PublicUser>('/account/set-password', {
      method: 'POST',
      body: { password: data.password },
    });
    setUser(updated);
    navigate('/');
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text">{t('auth:set_first_password')}</h1>
          <p className="mt-2 text-sm text-text-secondary">{t('auth:set_first_password_desc')}</p>
        </div>
        
        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label={t('auth:new_password')}
              type="password"
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label={t('auth:confirm_password')}
              type="password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            <Button type="submit" className="w-full" loading={isSubmitting}>
              {t('common:save')}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

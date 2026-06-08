import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { zLoginReq, type LoginReq } from '@somba/contracts';
import { Button, Input } from '@somba/ui-web';
import { Card } from '../../components/Card';
import { useLogin } from '../../api/hooks/auth';
import { useLocaleStore } from '../../stores/locale';

export function LoginScreen() {
  const { t, i18n } = useTranslation();
  const { setLocale } = useLocaleStore();
  const login = useLogin();
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginReq>({
    resolver: zodResolver(zLoginReq),
  });

  const onSubmit = (data: LoginReq) => {
    login.mutate(data);
  };

  const toggleLocale = () => {
    const next = i18n.language === 'fr' ? 'en' : 'fr';
    void i18n.changeLanguage(next);
    setLocale(next);
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-text">Somba&amp;Teka</h1>
          <p className="mt-2 text-text-secondary">{t('auth:admin_login_subtitle')}</p>
        </div>
        
        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label={t('auth:identifier')}
              type="text"
              error={errors.identifier?.message}
              {...register('identifier')}
            />
            <Input
              label={t('auth:password')}
              type="password"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" className="w-full" loading={login.isPending}>
              {t('auth:login')}
            </Button>
          </form>
        </Card>

        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={toggleLocale}>
            {i18n.language === 'fr' ? 'English' : 'Français'}
          </Button>
        </div>
      </div>
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LanguageSwitcher, Wordmark } from '@somba/ui-web';
import { useLocaleStore } from '../stores/locale';
import { useSessionStore } from '../stores/session';
import { apiFetch } from '../api/client';
import { useToast } from '@somba/ui-web';

export function Header() {
  const { t } = useTranslation(['common', 'auth']);
  const { locale, setLocale } = useLocaleStore();
  const { user, clear } = useSessionStore();
  const { toast } = useToast();

  const onLocale = (l: 'fr' | 'en') => {
    setLocale(l);
    if (user) {
      void apiFetch('/me/language', { method: 'PUT', body: { language: l } }).catch(() => {});
    }
  };

  const logout = async () => {
    const rt = localStorage.getItem('somba.seller.refresh');
    try {
      if (rt) await apiFetch('/auth/logout', { method: 'POST', body: { refreshToken: rt } });
    } finally {
      clear();
      toast({ message: t('auth:logout.done'), tone: 'success' });
      window.location.href = '/login';
    }
  };

  return (
    <header className="flex h-14 items-center justify-between bg-primary px-4 text-on-primary">
      <Wordmark onDark />
      <nav className="flex items-center gap-4 text-sm">
        <Link to="/" className="hover:underline">{t('common:nav.dashboard')}</Link>
        <Link to="/orders" className="hover:underline">{t('common:nav.orders')}</Link>
        <Link to="/products" className="hover:underline">{t('common:nav.products')}</Link>
        <Link to="/storefront" className="hover:underline">{t('common:nav.storefront')}</Link>
        <Link to="/earnings" className="hover:underline">{t('common:nav.earnings')}</Link>
        <Link to="/disputes" className="hover:underline">{t('common:nav.disputes')}</Link>
        <Link to="/payouts" className="hover:underline">{t('common:nav.payouts')}</Link>
        <Link to="/profile" className="hover:underline">{t('common:nav.profile')}</Link>
        <LanguageSwitcher value={locale} onChange={onLocale} labels={{ fr: 'FR', en: 'EN' }} />
        <button type="button" onClick={() => void logout()} className="hover:underline">
          {t('common:auth.logout')}
        </button>
      </nav>
    </header>
  );
}

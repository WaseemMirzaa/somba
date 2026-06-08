import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@somba/ui-web';
import { useSessionStore } from '../stores/session';
import { useLocaleStore } from '../stores/locale';
import { useLogout } from '../api/hooks/auth';

export function Header() {
  const { t, i18n } = useTranslation();
  const { user } = useSessionStore();
  const { setLocale } = useLocaleStore();
  const logout = useLogout();

  const toggleLocale = () => {
    const next = i18n.language === 'fr' ? 'en' : 'fr';
    void i18n.changeLanguage(next);
    setLocale(next);
  };

  return (
    <header className="border-b border-border bg-bg-subtle">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-xl font-semibold text-text">
            Somba&amp;Teka
          </Link>
          <nav className="flex flex-wrap gap-4">
            <Link to="/" className="text-sm text-text-secondary hover:text-text">
              {t('admin:payouts')}
            </Link>
            <Link to="/analytics" className="text-sm text-text-secondary hover:text-text">
              {t('admin:analytics')}
            </Link>
            <Link to="/returns" className="text-sm text-text-secondary hover:text-text">
              {t('admin:returns')}
            </Link>
            <Link to="/cod-remittances" className="text-sm text-text-secondary hover:text-text">
              {t('admin:cod_remittances')}
            </Link>
            <Link to="/seller-approval" className="text-sm text-text-secondary hover:text-text">
              {t('admin:seller_approval')}
            </Link>
            <Link to="/promos" className="text-sm text-text-secondary hover:text-text">
              {t('admin:promos_management')}
            </Link>
            <Link to="/settings" className="text-sm text-text-secondary hover:text-text">
              {t('admin:platform_settings')}
            </Link>
            <Link to="/users" className="text-sm text-text-secondary hover:text-text">
              {t('admin:user_management')}
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={toggleLocale}>
            {i18n.language.toUpperCase()}
          </Button>
          <span className="text-sm text-text-secondary">{user?.name ?? user?.email}</span>
          <Button variant="ghost" size="sm" onClick={() => logout.mutate()}>
            {t('common:logout')}
          </Button>
        </div>
      </div>
    </header>
  );
}

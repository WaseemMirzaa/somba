import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpBackend from 'i18next-http-backend';
import { API_BASE } from '../lib/env';

const stored = localStorage.getItem('somba.locale');
const initialLng = stored === 'en' ? 'en' : 'fr';

void i18n
  .use(HttpBackend)
  .use(initReactI18next)
  .init({
    lng: initialLng,
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'en'],
    ns: ['common', 'auth', 'account', 'seller', 'errors', 'enums', 'system'],
    defaultNS: 'common',
    backend: {
      loadPath: `${API_BASE}/i18n/{{lng}}/{{ns}}`,
      parse: (data: string) => {
        const payload = JSON.parse(data) as { ok?: boolean; data?: unknown };
        return (payload?.ok ? payload.data : payload) as Record<string, unknown>;
      },
    },
    interpolation: { escapeValue: false },
    react: { useSuspense: true },
  });

export default i18n;

import { create } from 'zustand';
import i18n from '../i18n';

const LOCALE_KEY = 'somba.locale';

type Locale = 'fr' | 'en';

function readLocale(): Locale {
  const stored = localStorage.getItem(LOCALE_KEY);
  return stored === 'en' ? 'en' : 'fr';
}

export const useLocaleStore = create<{ locale: Locale; setLocale: (l: Locale) => void }>(
  (set) => ({
    locale: readLocale(),
    setLocale: (locale) => {
      localStorage.setItem(LOCALE_KEY, locale);
      void i18n.changeLanguage(locale);
      set({ locale });
    },
  }),
);

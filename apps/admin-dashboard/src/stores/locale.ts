import { create } from 'zustand';

type LocaleState = {
  locale: string;
  setLocale: (locale: string) => void;
};

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: localStorage.getItem('somba.locale') ?? 'fr',
  setLocale: (locale) => {
    localStorage.setItem('somba.locale', locale);
    set({ locale });
  },
}));

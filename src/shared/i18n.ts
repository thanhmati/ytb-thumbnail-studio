import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CREATOR_INFO,
  detectInitialLocale,
  persistLocale,
  readStoredLocale,
  tFor,
  TRANSLATIONS,
  type Locale,
  type TranslationKey,
} from './i18n-core';

export { CREATOR_INFO, detectInitialLocale, persistLocale, readStoredLocale, tFor };
export type { Locale, TranslationKey };

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (key) => TRANSLATIONS.en[key],
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const stored = await readStoredLocale();
      if (active) setLocaleState(stored);
    };
    void sync();
    return () => {
      active = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    void persistLocale(next);
  }, []);

  const t = useCallback((key: TranslationKey) => TRANSLATIONS[locale][key], [locale]);

  return React.createElement(
    I18nContext.Provider,
    { value: { locale, setLocale, t } },
    children,
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

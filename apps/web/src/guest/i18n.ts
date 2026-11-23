import { useEffect, useState } from 'react';
import englishCatalog from '../locales/en.json';
import turkishCatalog from '../locales/tr.json';
import type { GuestLanguage } from './types';

export type GuestTextKey = keyof typeof englishCatalog;
const catalogs: Record<GuestLanguage, Record<GuestTextKey, string>> = {
  en: englishCatalog,
  tr: turkishCatalog,
};
const languageKey = 'qrest.lang';

function initialLanguage(): GuestLanguage {
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved === 'tr' || saved === 'en') return saved;
  } catch {
    // Storage can be unavailable in a restricted browser; use the browser locale.
  }
  return navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function useGuestLanguage() {
  const [language, setLanguage] = useState<GuestLanguage>(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    try { localStorage.setItem(languageKey, language); } catch { /* Keep the in-memory choice. */ }
  }, [language]);
  return { language, setLanguage };
}

export function guestText(language: GuestLanguage, key: GuestTextKey): string {
  return catalogs[language][key] ?? catalogs.en[key] ?? key;
}

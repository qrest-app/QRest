import { useEffect, useState } from 'react';
import type { GuestLanguage } from './types';

const localeFiles = import.meta.glob('../locales/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, string>>;
const catalogs = {
  en: localeFiles['../locales/en.json'] ?? {},
  tr: localeFiles['../locales/tr.json'] ?? {},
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

export function guestText(language: GuestLanguage, key: string): string {
  return catalogs[language][key] ?? catalogs.en[key] ?? key;
}

/**
 * Turkish and English for the staff, manager and admin screens (US-I18N-01 to 04).
 *
 * One message catalogue per language with the same keys (src/locales/tr.json
 * and src/locales/en.json, keys `staff.*`). Turkish for a Turkish browser,
 * English for every other language (D-I18N-1); a choice by hand is remembered
 * on this device.
 * Dates and times are always shown in the hotel's time zone, in the format of
 * the chosen language (D-DASH-3, US-I18N-04).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NO_DATA, type DashboardAverage } from '@qrest/shared';
import { HOTEL_TIME_ZONE } from './config';
import en from '../locales/en.json';
import tr from '../locales/tr.json';
import type { Category, Department } from './types';

export type Language = 'tr' | 'en';

/**
 * The app's catalogue for one language: flat dotted keys, the guest interface
 * under `guest.`, these screens under `staff.` (src/locales/tr.json, en.json).
 * This part reads only its own keys, built once into a map.
 */
function staffPart(catalogue: Record<string, string>): Map<string, string> {
  const prefix = 'staff.';
  return new Map(
    Object.entries(catalogue)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, value]) => [key.slice(prefix.length), value]),
  );
}

const messages: Record<Language, Map<string, string>> = { tr: staffPart(tr), en: staffPart(en) };

/** Shared with the guest interface: one language choice per device. */
const LANGUAGE_KEY = 'qrest.lang';

function initialLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_KEY);
    if (stored === 'tr' || stored === 'en') return stored;
  } catch {
    // Storage blocked: fall back to the browser language.
  }
  return navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

function lookup(lang: Language, key: string): string | undefined {
  return messages[lang].get(key);
}

/** How a date is typed in the date fields, per language (shown in the hint and in the error). */
export const DATE_INPUT_FORMAT = { tr: 'GG.AA.YYYY', en: 'DD/MM/YYYY' } as const;

export type Translate = (key: string, values?: Record<string, string | number>) => string;

interface I18n {
  lang: Language;
  setLang(lang: Language): void;
  t: Translate;
  /** 14:52 */
  time(iso: string): string;
  /** 3 Nis 2026 14:05 / 3 Apr 2026, 14:05 */
  dateTime(iso: string): string;
  /** 3 Nis 2026 / 3 Apr 2026, for a moment, in hotel time */
  date(iso: string): string;
  /** 3 Nis 2026 / 3 Apr 2026, for a YYYY-MM-DD hotel date */
  day(date: string): string;
  number(value: number, digits?: number): string;
  /** How a date is typed in this language: GG.AA.YYYY / DD/MM/YYYY (US-I18N-04). */
  dateInputFormat: string;
  /** YYYY-MM-DD to the typed form of this language. */
  formatDateInput(isoDate: string): string;
  /** A dashboard average: a number, or the "no data" sentence (D-DASH-2), never 0. */
  average(value: DashboardAverage, digits?: number): string;
  categoryName(category: Category | undefined): string;
  departmentName(departmentId: string | null | undefined, departments?: Department[]): string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // Not remembered, but still switched.
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const locale = lang === 'tr' ? 'tr-TR' : 'en-GB';
    const t: Translate = (key, values) => {
      const text = lookup(lang, key) ?? key;
      if (!values) return text;
      return text
        // English plural: {count:# room|# rooms}. Turkish needs none after a number.
        .replace(/\{(\w+):([^|{}]*)\|([^{}]*)\}/g, (_, name: string, one: string, other: string) =>
          (Number(values[name]) === 1 ? one : other).replace('#', String(values[name])),
        )
        .replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
    };
    const timeFormat = new Intl.DateTimeFormat(locale, { timeZone: HOTEL_TIME_ZONE, hour: '2-digit', minute: '2-digit' });
    const dateTimeFormat = new Intl.DateTimeFormat(locale, {
      timeZone: HOTEL_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const dateFormat = new Intl.DateTimeFormat(locale, { timeZone: HOTEL_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
    // A YYYY-MM-DD hotel date is formatted as that calendar day, so the time zone does not move it.
    const dayFormat = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
    const number = (n: number, digits = 0) =>
      new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

    return {
      lang,
      setLang,
      t,
      time: (iso) => timeFormat.format(new Date(iso)),
      dateTime: (iso) => dateTimeFormat.format(new Date(iso)),
      date: (iso) => dateFormat.format(new Date(iso)),
      day: (date) => dayFormat.format(new Date(`${date}T12:00:00Z`)),
      number,
      dateInputFormat: DATE_INPUT_FORMAT[lang],
      formatDateInput: (isoDate) => {
        const [year, month, dayOfMonth] = isoDate.split('-');
        return lang === 'tr' ? `${dayOfMonth}.${month}.${year}` : `${dayOfMonth}/${month}/${year}`;
      },
      average: (v, digits = 1) => (v === NO_DATA || typeof v !== 'number' ? t('common.noData') : number(v, digits)),
      categoryName: (category) => (category ? (lang === 'tr' ? category.nameTr : category.nameEn) : t('common.unknownCategory')),
      departmentName: (departmentId, departments) => {
        if (!departmentId) return '—';
        const name = departments?.find((d) => d.id === departmentId)?.name ?? departmentId;
        const known = lookup(lang, `departments.${name}`);
        return known ?? name;
      },
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * A typed date to YYYY-MM-DD, or null when it is not a real date. Both
 * languages write the day first (31.10.2026, 31/10/2026), so either form is read.
 */
export function parseDateInput(text: string): string | null {
  const match = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*$/.exec(text);
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n outside I18nProvider');
  return value;
}

import { DEFAULT_LOCALE, LOCALES, type LocalizedText, type Locale } from '@qr-menu/shared';
import { useCallback } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ru } from './ru';
import { uz, type Dictionary } from './uz';

const DICTS: Record<Locale, Dictionary> = { uz, ru };

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

export type TKey = Paths<Dictionary>;
export type TFn = (key: TKey, vars?: Record<string, string | number>) => string;

function detectLocale(): Locale {
  const nav = navigator.language.slice(0, 2).toLowerCase();
  return (LOCALES as readonly string[]).includes(nav) ? (nav as Locale) : DEFAULT_LOCALE;
}

export const useLocaleStore = create<{ locale: Locale; setLocale: (l: Locale) => void }>()(
  persist(
    (set) => ({
      locale: detectLocale(),
      setLocale: (locale) => {
        document.documentElement.lang = locale;
        set({ locale });
      },
    }),
    {
      name: 'qr-locale',
      // English was removed: fall back to Uzbek for anyone who had picked it before.
      merge: (persisted, current) => {
        const saved = (persisted as { locale?: string } | undefined)?.locale;
        return (LOCALES as readonly string[]).includes(saved ?? '')
          ? { ...current, locale: saved as Locale }
          : current;
      },
    },
  ),
);

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function translate(
  locale: Locale,
  key: TKey,
  vars?: Record<string, string | number>,
): string {
  const template = lookup(DICTS[locale], key) ?? lookup(uz, key) ?? key;
  return vars
    ? template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))
    : template;
}

export function useT(): TFn {
  const locale = useLocaleStore((s) => s.locale);
  return useCallback((key, vars) => translate(locale, key, vars), [locale]);
}

/** Picks the current language from a trilingual DB field, falling back to Uzbek. */
export function useLocalized() {
  const locale = useLocaleStore((s) => s.locale);
  return useCallback(
    (text: LocalizedText | undefined | null) => (text ? text[locale] || text.uz : ''),
    [locale],
  );
}

export const LOCALE_LABELS: Record<Locale, { short: string; name: string }> = {
  uz: { short: 'UZ', name: "O'zbekcha" },
  ru: { short: 'RU', name: 'Русский' },
};

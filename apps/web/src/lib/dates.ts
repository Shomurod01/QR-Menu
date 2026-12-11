import { useCallback } from 'react';
import type { Locale } from '@qr-menu/shared';
import { useLocaleStore } from '@/i18n';

/**
 * Browsers ship incomplete CLDR data for Uzbek (Chrome renders "M12 11, Fri"),
 * so Uzbek month and weekday names are spelled out here; ru/en use Intl.
 */
const UZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];
const UZ_WEEKDAYS = [
  'yakshanba',
  'dushanba',
  'seshanba',
  'chorshanba',
  'payshanba',
  'juma',
  'shanba',
];
const INTL_LOCALE: Record<Exclude<Locale, 'uz'>, string> = { ru: 'ru-RU', en: 'en-GB' };

export type DateStyle = 'long' | 'weekday' | 'short';

export function formatDate(date: Date, locale: Locale, style: DateStyle = 'long'): string {
  if (locale === 'uz') {
    const day = `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}`;
    if (style === 'short') return `${date.getDate()}-${UZ_MONTHS[date.getMonth()]!.slice(0, 3)}`;
    if (style === 'weekday') return `${day}, ${UZ_WEEKDAYS[date.getDay()]}`;
    return day;
  }
  const opts: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { day: 'numeric', month: 'short' }
      : style === 'weekday'
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : { day: 'numeric', month: 'long' };
  return date.toLocaleDateString(INTL_LOCALE[locale], opts);
}

export function formatTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Date formatter bound to the current UI language. */
export function useFormatDate() {
  const locale = useLocaleStore((s) => s.locale);
  return useCallback(
    (d: Date | string, style?: DateStyle) => formatDate(new Date(d), locale, style),
    [locale],
  );
}

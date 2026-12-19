import { Pipe, PipeTransform } from '@angular/core';
import { EN, EN_PATTERNS } from './i18n-en';

/**
 * Wielojęzyczność: polski tekst jest kluczem, słownik EN w i18n-en.ts. Brak tłumaczenia = tekst polski
 * (nic się nie psuje). Język wybierany przy starcie (localStorage / przeglądarka); zmiana przeładowuje
 * stronę, więc LOCALE_ID (liczby, daty) też się przełącza.
 */
export type Lang = 'pl' | 'en';

const STORAGE_KEY = 'onedcutter-lang';

function detect(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'pl' || stored === 'en') return stored;
  } catch {
    // brak localStorage
  }
  return typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('pl') ? 'en' : 'pl';
}

export const LANG: Lang = detect();
export const LOCALE = LANG === 'en' ? 'en-US' : 'pl';
export const INTL_LOCALE = LANG === 'en' ? 'en-US' : 'pl-PL';

/** t('Wczytano {0} z {1}', 3, 5) */
export function t(text: string, ...params: (string | number)[]): string {
  if (text === null || text === undefined) return text;
  const s = LANG === 'en' ? (EN[text] ?? translatePattern(text)) : text;
  return params.length ? s.replace(/\{(\d+)\}/g, (_, i) => String(params[+i] ?? '')) : s;
}

export function setLang(lang: Lang): void {
  if (lang === LANG) return;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // brak localStorage
  }
  location.reload();
}

/** {{ 'Zapisz' | t }} — czysty, bo język zmienia się tylko z przeładowaniem. */
@Pipe({ name: 't' })
export class TPipe implements PipeTransform {
  transform(text: string | null | undefined, ...params: (string | number)[]): string {
    return text === null || text === undefined ? '' : t(text, ...params);
  }
}

function translatePattern(text: string): string {
  for (const [re, out] of EN_PATTERNS) {
    if (re.test(text)) return text.replace(re, out);
  }
  return text;
}

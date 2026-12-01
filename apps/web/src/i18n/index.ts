import { createContext, useContext } from 'react';
import { bg } from './bg';
import { en } from './en';

export type Lang = 'bg' | 'en';
export type Dict = typeof bg;
export type TKey = keyof Dict;
export const DICTS: Record<Lang, Dict> = { bg, en };

/** Text that can be given in both languages (content files). */
export type Localized = string | { bg: string; en?: string };

export function pick(text: Localized | undefined, lang: Lang): string {
  if (text === undefined) return '';
  if (typeof text === 'string') return text;
  return (lang === 'en' && text.en) || text.bg;
}

export function initialLang(): Lang {
  try {
    const v = localStorage.getItem('sdev-live:lang');
    if (v === 'bg' || v === 'en') return v;
  } catch { /* ignore */ }
  // The audience is Bulgarian: BG unless the person picks EN.
  return 'bg';
}

export const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'bg', setLang: () => {} });

export function useLang() {
  return useContext(LangContext);
}

export function useT() {
  const { lang } = useContext(LangContext);
  return (key: TKey, vars?: Record<string, string | number>) => {
    let s: string = DICTS[lang][key] ?? DICTS.bg[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { en, type TranslationKey } from './en';
import { th } from './th';

export type Lang = 'th' | 'en';
export type { TranslationKey };
type Params = Record<string, string | number>;

const DICTS: Record<Lang, Record<string, string>> = { en, th };

/** First visit: Thai if the browser prefers Thai, otherwise English. */
const browserLang = (): Lang =>
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('th') ? 'th' : 'en';

type LangState = { lang: Lang; setLang: (lang: Lang) => void };

/** The chosen language, saved in this browser (localStorage) so it is kept after logout and on the next visit. */
export const useLang = create<LangState>()(
  persist(
    (set) => ({
      lang: browserLang(),
      setLang: (lang) => set({ lang }),
    }),
    { name: 'dottif-lang' },
  ),
);

const applyHtmlLang = (lang: Lang) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
};
applyHtmlLang(useLang.getState().lang);
useLang.subscribe((s) => applyHtmlLang(s.lang));

const format = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;

const lookup = (lang: Lang, key: string, params?: Params): string | undefined => {
  const dict = DICTS[lang];
  const one = params?.count === 1 ? dict[`${key}_one`] : undefined;
  return one ?? dict[key] ?? (lang !== 'en' ? DICTS.en[key] : undefined);
};

/** Translate for the current language. Outside React, or in helpers; components should use useT() so they re-render. */
export const t = (key: TranslationKey, params?: Params): string =>
  format(lookup(useLang.getState().lang, key, params) ?? key, params);

/** Translate a key built at run time (e.g. an audit action), falling back to the given text. */
export const tOr = (key: string, fallback: string, params?: Params): string => {
  const text = lookup(useLang.getState().lang, key, params);
  return text === undefined ? fallback : format(text, params);
};

/** Hook: re-renders the component when the language changes. */
export const useT = () => {
  const lang = useLang((s) => s.lang);
  return { t, tOr, lang };
};

/** Locale for Intl date formatting. Thai uses the Buddhist calendar (พ.ศ.), as is usual in Thailand. */
export const dateLocale = (): string => (useLang.getState().lang === 'th' ? 'th-TH' : 'en-GB');

/** A plain year number shown to the user: Buddhist era in Thai (2026 -> 2569). */
export const formatYear = (year: number): string => String(useLang.getState().lang === 'th' ? year + 543 : year);

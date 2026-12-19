/// <reference types="vite/client" />
import { createContext, useContext, useLayoutEffect, useMemo } from 'react';
import type { JSX, ReactNode } from 'react';
import type { Lang } from '../types/croquis';
import { fmtDuration, fmtTotal, fmtNumber } from './format';
import { ko } from './locales/ko';
import { en } from './locales/en';
import { ja } from './locales/ja';
import { zh } from './locales/zh';

export type { Lang } from '../types/croquis';
export type MessageKey = keyof typeof ko;
export type Messages = Record<MessageKey, string>;
const dictionaries = { ko, en, ja, zh } satisfies Record<Lang, Messages>;
export const LANG_OPTIONS: ReadonlyArray<{ code: Lang; nativeName: string; shortCode: string }> = [
  { code: 'ko', nativeName: '한국어', shortCode: 'KO' },
  { code: 'en', nativeName: 'English', shortCode: 'EN' },
  { code: 'ja', nativeName: '日本語', shortCode: 'JA' },
  { code: 'zh', nativeName: '简体中文', shortCode: 'ZH' },
];

export function detectSystemLang(): Lang {
  const prefix = globalThis.navigator?.language?.toLowerCase().split(/[-_]/)[0];
  return LANG_OPTIONS.find(option => option.code === prefix)?.code ?? 'en';
}

const singular: Partial<Record<MessageKey, string>> = {
  'timer.stageCount': '{n} stage',
  'library.count': '{n} image', 'library.filesLabel': '{n} selected image',
  'timer.total': '{count} image · {time}', 'toast.folderLoaded': 'Loaded {name} · {n} image',
  'notice.unreadableDirs': 'Unreadable folder: {n}', 'notice.remaining': 'Available image: {n}',
  'recap.subtitle': '{time} · {count} sketch done', 'toast.restoredExcluded': 'Restored {n} hidden photo',
  'toast.filesLoaded': 'Loaded {n} image', 'empty.lastSelection': 'Last time: {n} selected image · Choose again',
  'empty.lastFolder': 'Last time: {name} · {n} image · Choose again',
  'spotlight.count': '{n} command', 'spotlight.cmd.recapSub': '{n} card done so far',
};
const pluralRules = new Intl.PluralRules('en');

export function translate(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}, pseudo = false): string {
  let message: string = dictionaries[lang][key] ?? key;
  const count = vars.n ?? vars.count;
  if (lang === 'en' && count !== undefined && pluralRules.select(Number(count)) === 'one') {
    message = singular[key] ?? message;
  }
  const rendered = message.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = vars[name];
    return typeof value === 'number' ? fmtNumber(value, lang) : value ?? placeholder;
  });
  if (import.meta.env.DEV && pseudo) {
    const accents: Record<string, string> = { a: 'á', e: 'ë', i: 'î', o: 'ö', u: 'ü', C: 'Ĉ', h: 'ĥ' };
    return '[' + rendered.replace(/[aeiouCh]/g, c => accents[c]) + '·'.repeat(Math.ceil(rendered.length * 0.4)) + ']';
  }
  return rendered;
}

const Context = createContext<{ lang: Lang; pseudo?: boolean }>({ lang: 'en' });

export function I18nProvider({ lang, pseudo, children }: { lang: Lang; pseudo?: boolean; children: ReactNode }): JSX.Element {
  useLayoutEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const value = useMemo(() => ({ lang, pseudo }), [lang, pseudo]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useT() {
  const { lang, pseudo } = useContext(Context);
  return useMemo(() => ({
    lang,
    t: (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars, pseudo),
    fmtDur: (sec: number) => fmtDuration(sec, lang),
    fmtTotal: (sec: number) => fmtTotal(sec, lang),
    fmtNum: (n: number) => fmtNumber(n, lang),
  }), [lang, pseudo]);
}

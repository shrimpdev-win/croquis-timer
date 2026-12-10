import type { Lang } from '../types/croquis';

const numbers = new Map<Lang, Intl.NumberFormat>();

export function fmtNumber(n: number, lang: Lang): string {
  let formatter = numbers.get(lang);
  if (!formatter) {
    formatter = new Intl.NumberFormat(lang);
    numbers.set(lang, formatter);
  }
  return formatter.format(n);
}

export function fmtDuration(sec: number, lang: Lang): string {
  const total = Number.isFinite(sec) ? Math.max(0, Math.round(sec)) : 0;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const units = { ko: ['분', '초'], en: ['m', 's'], ja: ['分', '秒'], zh: [seconds ? '分' : '分钟', '秒'] }[lang];
  const parts = [];
  if (minutes) parts.push(fmtNumber(minutes, lang) + units[0]);
  if (seconds || !minutes) parts.push(fmtNumber(seconds, lang) + units[1]);
  return parts.join(lang === 'ja' || lang === 'zh' ? '' : ' ');
}

export const fmtTotal = fmtDuration;

export function fmtClock(sec: number): string {
  const total = Number.isFinite(sec) ? Math.max(0, Math.ceil(sec - 1e-6)) : 0;
  return [Math.floor(total / 60), total % 60].map(n => String(n).padStart(2, '0')).join(':');
}

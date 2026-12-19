/**
 * v5 Spotlight command bar — pure, DOM-free search.
 *
 * Korean users type initial consonants (초성) to find commands fast: `ㅎㅂ` → 흑백, `ㄱㄹㄷ` → 그리드.
 * Matching is Hangul-aware per character:
 *   · a typed jamo consonant (ㄱ…ㅎ) matches any syllable that starts with it,
 *   · a typed open syllable mid-composition (흐) matches the closed syllable it is becoming (흑),
 *   · everything else compares case-insensitively.
 * Whitespace is ignored on both sides so `흑 백` / `flip v` still hit.
 */

const HANGUL_BASE = 0xac00;
const HANGUL_LAST = 0xd7a3;
/** 초성 order inside the Unicode syllable block. */
export const CHOSEONG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const;
const CHOSEONG_SET = new Set<string>(CHOSEONG);

function isSyllable(code: number): boolean {
  return code >= HANGUL_BASE && code <= HANGUL_LAST;
}

/** `흑백 timer` → `ㅎㅂ timer` (non-Hangul characters pass through). */
export function toChoseong(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    out += isSyllable(code) ? CHOSEONG[Math.floor((code - HANGUL_BASE) / 588)] : ch;
  }
  return out;
}

/** Lower-case, NFC-composed, whitespace-free — the form both query and haystack are compared in. */
export function normalizeSearch(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/\s+/g, '');
}

/** Does one typed character match one haystack character? */
export function charMatches(typed: string, actual: string): boolean {
  if (typed === actual) return true;
  const t = typed.charCodeAt(0);
  const a = actual.charCodeAt(0);
  if (!isSyllable(a)) return false;
  if (CHOSEONG_SET.has(typed)) return CHOSEONG[Math.floor((a - HANGUL_BASE) / 588)] === typed;
  // IME mid-composition: 흐 (no final consonant) is on its way to 흑 / 흔 …
  if (isSyllable(t) && (t - HANGUL_BASE) % 28 === 0) {
    return Math.floor((t - HANGUL_BASE) / 28) === Math.floor((a - HANGUL_BASE) / 28);
  }
  return false;
}

/** Index of the first contiguous Hangul-aware match of `q` in `h`, or -1. Both already normalized. */
export function findMatch(h: string, q: string): number {
  const hs = Array.from(h);
  const qs = Array.from(q);
  if (!qs.length) return 0;
  outer: for (let i = 0; i + qs.length <= hs.length; i++) {
    for (let j = 0; j < qs.length; j++) if (!charMatches(qs[j], hs[i + j])) continue outer;
    return i;
  }
  return -1;
}

/** In-order (not necessarily contiguous) match; returns a closeness score or 0. */
export function subsequenceScore(h: string, q: string): number {
  const hs = Array.from(h);
  const qs = Array.from(q);
  let qi = 0;
  let run = 0;
  let score = 0;
  for (let i = 0; i < hs.length && qi < qs.length; i++) {
    if (charMatches(qs[qi], hs[i])) {
      qi++;
      run++;
      score += 4 + run * 3;
    } else {
      run = 0;
    }
  }
  return qi === qs.length ? score : 0;
}

export interface Searchable {
  title: string;
  subtitle?: string;
  /** Hidden synonyms in every UI language (e.g. `gray grayscale mono 흑백 회색`). */
  keywords?: string;
}

/**
 * 0 = no match. Higher wins:
 * title prefix 1000 › title substring 800 › keyword word-prefix 700 › keyword/subtitle substring 600 › fuzzy ≤ 300.
 */
export function scoreCommand(item: Searchable, query: string): number {
  const q = normalizeSearch(query);
  if (!q) return 1;
  const title = normalizeSearch(item.title);
  const at = findMatch(title, q);
  if (at === 0) return 1000 - Math.min(99, title.length);
  if (at > 0) return 800 - Math.min(99, at);
  const words = (item.keywords ?? '').split(/\s+/).filter(Boolean).map(normalizeSearch);
  if (words.some((w) => findMatch(w, q) === 0)) return 700;
  const rest = normalizeSearch(`${item.keywords ?? ''} ${item.subtitle ?? ''}`);
  if (findMatch(rest, q) >= 0) return 600;
  const fuzzy = Math.max(subsequenceScore(title, q), subsequenceScore(rest, q) / 2);
  return fuzzy > 0 ? Math.min(300, fuzzy) : 0;
}

/** Stable ranking: empty query keeps the authored order; otherwise best score first, ties in authored order. */
export function searchCommands<T extends Searchable>(items: ReadonlyArray<T>, query: string): T[] {
  if (!normalizeSearch(query)) return items.slice();
  return items
    .map((item, index) => ({ item, index, score: scoreCommand(item, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}

/** Wraps list navigation (↑ at the top lands on the last row and vice versa). */
export function moveSelection(current: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

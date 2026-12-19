import { describe, expect, it } from 'vitest';
import { charMatches, findMatch, moveSelection, normalizeSearch, scoreCommand, searchCommands, toChoseong } from '../spotlight';

const commands = [
  { id: 'gray', title: '흑백 보기', keywords: 'gray grayscale mono g' },
  { id: 'grid', title: '그리드 순환', keywords: 'grid overlay thirds o' },
  { id: 'flip', title: '좌우 반전', keywords: 'flip horizontal mirror h f' },
  { id: 'flipV', title: '상하 반전', keywords: 'flip vertical' },
  { id: 'p30', title: '30초 프리셋', keywords: '30s preset gesture' },
  { id: 'theme', title: 'Dark theme', keywords: '다크 테마 theme' },
  { id: 'play', title: '재생 / 일시정지', keywords: 'play pause space' },
];
const ids = (q: string) => searchCommands(commands, q).map((c) => c.id);

describe('v5 Spotlight search (초성 + fuzzy)', () => {
  it('extracts initial consonants and passes other characters through', () => {
    expect(toChoseong('흑백 Timer 30초')).toBe('ㅎㅂ Timer 30ㅊ');
    expect(normalizeSearch('  Flip  V ')).toBe('flipv');
  });

  it('matches Hangul per character: jamo, mid-composition syllables and exact text', () => {
    expect(charMatches('ㅎ', '흑')).toBe(true);
    expect(charMatches('ㅂ', '흑')).toBe(false);
    expect(charMatches('흐', '흑')).toBe(true); // IME still composing 흑
    expect(charMatches('흑', '흐')).toBe(false);
    expect(findMatch('흑백보기', 'ㅎㅂ')).toBe(0);
    expect(findMatch('그리드순환', 'ㄹㄷ')).toBe(1);
  });

  it('finds commands by 초성 (ㅎㅂ → 흑백, ㄱㄹㄷ → 그리드)', () => {
    expect(ids('ㅎㅂ')[0]).toBe('gray');
    expect(ids('ㄱㄹㄷ')).toEqual(['grid']);
    expect(ids('ㅈㅇ')[0]).toBe('flip');
    expect(ids('흑ㅂ')[0]).toBe('gray');
  });

  it('finds commands by English keywords and fuzzy subsequences', () => {
    expect(ids('gray')[0]).toBe('gray');
    expect(ids('gry')[0]).toBe('gray');
    expect(ids('mirror')).toEqual(['flip']);
    expect(ids('30')[0]).toBe('p30');
    expect(ids('다크')).toEqual(['theme']);
  });

  it('ranks a title prefix above a keyword hit and keeps authored order on ties', () => {
    const flips = ids('flip');
    expect(flips).toEqual(['flip', 'flipV']);
    expect(scoreCommand(commands[0], '흑백')).toBeGreaterThan(scoreCommand(commands[0], 'gray'));
    expect(scoreCommand(commands[0], 'zzz')).toBe(0);
  });

  it('returns every command untouched for an empty or whitespace query', () => {
    expect(ids('')).toEqual(commands.map((c) => c.id));
    expect(ids('   ')).toEqual(commands.map((c) => c.id));
    expect(ids('흑 백')[0]).toBe('gray');
  });

  it('wraps keyboard selection at both ends', () => {
    expect(moveSelection(0, -1, 5)).toBe(4);
    expect(moveSelection(4, 1, 5)).toBe(0);
    expect(moveSelection(2, 1, 0)).toBe(0);
  });
});

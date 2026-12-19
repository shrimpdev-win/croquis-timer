import { describe, expect, it, vi } from 'vitest';
import { translate, type MessageKey } from '../../i18n';
import { fmtDuration, fmtNumber, fmtTotal } from '../../i18n/format';
import { ROUTINE_TEMPLATES } from '../../lib/engine';
import type { CroquisApp } from '../shared';
import { buildSpotlightCommands, filterSpotlight } from '../spotlightCommands';

function makeApp(overrides: Partial<CroquisApp> = {}): CroquisApp {
  return {
    hasItems: true,
    items: [{ name: 'pose_01.jpg', path: '/art/pose_01.jpg', rel: 'pose_01.jpg' }],
    currentItem: { name: 'pose_01.jpg', path: '/art/pose_01.jpg', rel: 'pose_01.jpg' },
    recentFolders: [{ kind: 'folder', name: 'pose-pack', paths: ['/art/pose-pack'], count: 12 }],
    timerMode: 'single',
    duration: 60,
    running: false,
    autoAdvance: true,
    startCountdownEnabled: true,
    routines: ROUTINE_TEMPLATES,
    routineIndex: 0,
    isClassActive: false,
    shuffle: true,
    gray: false,
    compare: false,
    flip: false,
    flipV: false,
    rotation: 0,
    grid: 'off',
    zen: false,
    pinned: false,
    currentBookmarked: false,
    isNative: false,
    theme: 'dark',
    soundMode: 'transition',
    globalShortcuts: false,
    sessionDrawnCount: 3,
    pickFolder: vi.fn(async () => {}),
    pickFiles: vi.fn(async () => {}),
    openRecent: vi.fn(async () => {}),
    setLibraryPopoverOpen: vi.fn(),
    setShuffle: vi.fn(),
    showRecap: vi.fn(),
    setDuration: vi.fn(),
    setTimerMode: vi.fn(),
    selectRoutine: vi.fn(),
    openSidebarToClassEditor: vi.fn(),
    startClass: vi.fn(),
    togglePlay: vi.fn(),
    stepCard: vi.fn(),
    restartCard: vi.fn(),
    extendTimer: vi.fn(),
    setStartCountdownEnabled: vi.fn(),
    setAutoAdvance: vi.fn(),
    toggleGray: vi.fn(),
    toggleCompare: vi.fn(),
    toggleFlip: vi.fn(),
    toggleFlipV: vi.fn(),
    rotateBy: vi.fn(),
    cycleGrid: vi.fn(),
    resetView: vi.fn(),
    setZoom100: vi.fn(),
    toggleZen: vi.fn(),
    toggleMini: vi.fn(async () => {}),
    togglePinned: vi.fn(),
    setViewPopoverOpen: vi.fn(),
    toggleCurrentBookmark: vi.fn(),
    excludeCurrentItem: vi.fn(),
    revealCurrentInExplorer: vi.fn(async () => {}),
    toggleTheme: vi.fn(),
    setSoundMode: vi.fn(),
    setLangMenuOpen: vi.fn(),
    setShortcutsModalOpen: vi.fn(),
    setGlobalShortcuts: vi.fn(async () => {}),
    setLang: vi.fn(),
    ...overrides,
  } as unknown as CroquisApp;
}

const i18nFor = (lang: 'ko' | 'en') => ({
  lang,
  t: (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
  fmtDur: (sec: number) => fmtDuration(sec, lang),
  fmtTotal: (sec: number) => fmtTotal(sec, lang),
  fmtNum: (n: number) => fmtNumber(n, lang),
});

describe('v5 Spotlight command registry', () => {
  it('exposes every core command and filters unavailable ones when empty', () => {
    const empty = buildSpotlightCommands(makeApp({ hasItems: false, currentItem: null, sessionDrawnCount: 0 }), i18nFor('ko'));
    const availIds = filterSpotlight(empty, '').map((c) => c.id);
    expect(availIds).toContain('pick-folder');
    expect(availIds).toContain('preset-30');
    expect(availIds).toContain('preset-300');
    expect(availIds).toContain('mode-class');
    expect(availIds).toContain('theme');
    expect(availIds).not.toContain('play');
    expect(availIds).not.toContain('recap');
  });

  it('finds and executes commands via Korean 초성 and English fuzzy queries', () => {
    const app = makeApp();
    const cmds = buildSpotlightCommands(app, i18nFor('ko'));

    const gray = filterSpotlight(cmds, 'ㅎㅂ')[0];
    expect(gray?.id).toBe('gray');
    gray.run();
    expect(app.toggleGray).toHaveBeenCalledOnce();

    const grid = filterSpotlight(cmds, 'ㄱㄹㄷ')[0];
    expect(grid?.id).toBe('grid');
    grid.run();
    expect(app.cycleGrid).toHaveBeenCalledOnce();

    const preset30 = filterSpotlight(cmds, '30초')[0];
    expect(preset30?.id).toBe('preset-30');
    preset30.run();
    expect(app.setDuration).toHaveBeenCalledWith(30);

    const flipH = filterSpotlight(cmds, 'mirror')[0];
    expect(flipH?.id).toBe('flip');
    flipH.run();
    expect(app.toggleFlip).toHaveBeenCalledOnce();

    const zen = filterSpotlight(cmds, 'zen')[0];
    expect(zen?.id).toBe('zen');
    zen.run();
    expect(app.toggleZen).toHaveBeenCalledOnce();

    const recap = filterSpotlight(cmds, 'ㄹㅋ')[0];
    expect(recap?.id).toBe('recap');
    recap.run();
    expect(app.showRecap).toHaveBeenCalledOnce();
  });

  it('works identically in English locale while still matching Korean keywords', () => {
    const app = makeApp({ theme: 'light' });
    const cmds = buildSpotlightCommands(app, i18nFor('en'));
    expect(filterSpotlight(cmds, 'gray')[0]?.id).toBe('gray');
    expect(filterSpotlight(cmds, 'ㅎㅂ')[0]?.id).toBe('gray');
    const theme = filterSpotlight(cmds, 'dark')[0];
    expect(theme?.id).toBe('theme');
    theme.run();
    expect(app.toggleTheme).toHaveBeenCalledOnce();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { extractBrowserDropFiles, scanBrowserFiles, SUPPORTED_IMAGE_ACCEPT } from '../browserDrop';
import { DEFAULT_GLOBAL_SHORTCUTS, EXPRESSKEY_GLOBAL_SHORTCUTS } from '../../types/croquis';
import {
  ZOOM_MAX,
  ZOOM_MIN,
  buildRecent7Days,
  computeStreakDays,
  computeWeekCount,
  orderIndicesWithUnseen,
  stepZoom,
  ROUTINE_TEMPLATES,
  DEFAULT_SETTINGS,
  advanceTimerTick,
  decodePersistedSettings,
  advanceClassProgress,
  clampDuration,
  clampPan,
  clampZoom,
  defaultPersistedSettings,
  computeFitSize,
  durLabel,
  findNextUsablePos,
  firstRunDefaults,
  fmtTime,
  nextGrid,
  routineCards,
  routineSummary,
  routineTotal,
  shouldIgnoreGlobalShortcut,
  shuffleIndices,
  totalLabel,
} from '../engine';

describe('Croquis Timer core engine', () => {
  it('formats countdown time cleanly with zero-padding and ceiling rounding', () => {
    expect(fmtTime(60)).toBe('01:00');
    expect(fmtTime(30)).toBe('00:30');
    expect(fmtTime(4.1)).toBe('00:05');
    expect(fmtTime(0)).toBe('00:00');
    expect(fmtTime(5999)).toBe('99:59');
  });

  it('clamps custom durations between 5s and 99:59', () => {
    expect(clampDuration(0)).toBe(5);
    expect(clampDuration(2)).toBe(5);
    expect(clampDuration(120)).toBe(120);
    expect(clampDuration(99999)).toBe(5999);
  });

  it.each([[10, 50], [50, 50], [80, 80], [100, 100], [275, 275], [800, 800], [801, 800], [5000, 800], [NaN, 100]])(
    'v4 clamps zoom %s to %s percent (50–800%%)', (zoom, expected) => {
      expect(clampZoom(zoom)).toBe(expected);
    });

  it('v4 steps zoom multiplicatively by ×1.25, snaps through 100% and stays inside 50–800%', () => {
    expect([ZOOM_MIN, ZOOM_MAX]).toEqual([50, 800]);
    expect(stepZoom(100, 1)).toBe(125);
    expect(stepZoom(125, 1)).toBe(156);
    expect(stepZoom(100, -1)).toBe(80);
    expect(stepZoom(80, -1)).toBe(64);
    // Crossing fit (100%) always lands exactly on 100% so "fit" is one key press away.
    expect(stepZoom(90, 1)).toBe(100);
    expect(stepZoom(110, -1)).toBe(100);
    expect(stepZoom(800, 1)).toBe(800);
    expect(stepZoom(50, -1)).toBe(50);
    for (const dir of [1, -1] as const) {
      let zoom = 100;
      const seen = [zoom];
      for (let i = 0; i < 40 && zoom !== (dir > 0 ? 800 : 50); i++) {
        const next = stepZoom(zoom, dir);
        const ratio = dir > 0 ? next / zoom : zoom / next;
        // Multiplicative, not additive: every unclamped step is ~1.25× (integer rounding aside).
        if (next !== 800 && next !== 50) expect(ratio).toBeGreaterThan(1.2), expect(ratio).toBeLessThan(1.3);
        expect(next).not.toBe(zoom);
        zoom = next;
        seen.push(zoom);
      }
      expect(zoom).toBe(dir > 0 ? 800 : 50);
      expect(seen.length).toBeLessThanOrEqual(dir > 0 ? 12 : 6);
    }
  });

  it('resets pan at native size and clamps each axis to the zoomed viewport', () => {
    for (const zoom of [80, 100]) {
      expect(clampPan(50, -75, zoom, 800, 600)).toEqual({ x: 0, y: 0 });
    }
    expect(clampPan(-30, 45, 200, 800, 600)).toEqual({ x: -30, y: 45 });
    expect(clampPan(900, -900, 200, 800, 600)).toEqual({ x: 400, y: -300 });
    expect(clampPan(-2000, 2000, 400, 800, 600)).toEqual({ x: -1200, y: 900 });
  });

  it('defaults missing and malformed global shortcut and bookmark preferences safely', () => {
    const defaults = { version: 2, globalShortcuts: false, bookmarks: [] };
    expect(defaultPersistedSettings()).toMatchObject(defaults);
    for (const value of [{ version: 1 }, { version: 2 },
      { version: 2, globalShortcuts: 'true', bookmarks: 'D:/poses/a.jpg' }]) {
      expect(decodePersistedSettings(value)).toMatchObject(defaults);
    }
  });

  it('restores opted-in shortcuts and the first 500 distinct nonempty bookmark paths', () => {
    const paths = Array.from({ length: 501 }, (_, i) => 'D:/poses/' + i + '.jpg');
    const bookmarks = [null, false, 1, {}, '', '  ', paths[0], ...paths];
    const saved = decodePersistedSettings(JSON.stringify({ version: 2, globalShortcuts: true, bookmarks }));
    expect(saved.globalShortcuts).toBe(true);
    expect(saved.bookmarks).toEqual(paths.slice(0, 500));
  });

  it('D23 schedules 18 drawings in the 27-minute standard class', () => {
    const std = ROUTINE_TEMPLATES[0];
    // 30*6 (180) + 60*6 (360) + 120*4 (480) + 300*2 (600) = 1620s = 27분
    expect(routineTotal(std)).toBe(1620);
    expect(routineCards(std)).toBe(18);
    expect(totalLabel(routineTotal(std))).toBe('27분');
    expect(routineSummary(std)).toBe('30초×6 → 1분×6 → 2분×4 → 5분×2');
    expect(durLabel(90)).toBe('1분 30초');
  });

  it('shuffles all indices deterministically with a seed without duplicates', () => {
    const a = shuffleIndices(20, 42);
    const b = shuffleIndices(20, 42);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(20);
    expect([...a].sort((x, y) => x - y)).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });

  it('cycles through all 5 grid modes seamlessly', () => {
    expect(nextGrid('off')).toBe('thirds');
    expect(nextGrid('thirds')).toBe('cross');
    expect(nextGrid('cross')).toBe('eight');
    expect(nextGrid('eight')).toBe('golden');
    expect(nextGrid('golden')).toBe('off');
  });

  it('computes exact fit boxes for single and 2-split value comparison views', () => {
    const single = computeFitSize(1000, 600, 600, 800, false, 14);
    expect(single).toEqual({ width: 450, height: 600 });

    const split = computeFitSize(1000, 600, 600, 800, true, 14);
    expect(split.width).toBe(450);
    expect(split.height).toBe(600);

    const tightSplit = computeFitSize(614, 600, 600, 800, true, 14);
    expect(tightSplit.width).toBe(300);
    expect(tightSplit.height).toBe(400);
  });

  it('skips broken cards and returns null when all cards are broken (no infinite loop)', () => {
    const items = [
      { broken: false },
      { broken: true },
      { broken: true },
      { broken: false },
    ];
    const order = [0, 1, 2, 3];

    // Forward from 0 skips broken 1 and 2 -> lands on 3
    expect(findNextUsablePos(items, order, 0, 1)).toBe(3);
    // Backward from 3 skips broken 2 and 1 -> lands on 0
    expect(findNextUsablePos(items, order, 3, -1)).toBe(0);

    // All broken -> returns null safely
    const allBroken = [{ broken: true }, { broken: true }];
    expect(findNextUsablePos(allBroken, [0, 1], 0, 1)).toBeNull();
    expect(findNextUsablePos([], [], 0, 1)).toBeNull();
  });

  it('advances class routine stages, handles completion, and clamps out-of-bounds stageIdx', () => {
    const routine = {
      id: 'custom',
      name: '테스트 루틴',
      steps: [
        { label: '워밍업', sec: 30, count: 2 },
        { label: '정밀', sec: 120, count: 1 },
      ],
    };

    // Card 1 of 2 in stage 0 -> stays in stage 0, stageDone = 1
    expect(advanceClassProgress(routine, 0, 0)).toEqual({
      kind: 'next-card',
      stageIdx: 0,
      stageDone: 1,
      durationSec: 30,
    });

    // Card 2 of 2 in stage 0 -> transitions to stage 1
    expect(advanceClassProgress(routine, 0, 1)).toEqual({
      kind: 'next-stage',
      stageIdx: 1,
      stageDone: 0,
      durationSec: 120,
    });

    // Final card of final stage -> complete
    expect(advanceClassProgress(routine, 1, 0)).toEqual({
      kind: 'complete',
      stageIdx: 1,
      stageDone: 0,
      durationSec: 0,
    });

    // Out-of-bounds stageIdx (after step deletion) clamps safely instead of crashing
    expect(advanceClassProgress(routine, 5, 0)).toEqual({
      kind: 'complete',
      stageIdx: 1,
      stageDone: 0,
      durationSec: 0,
    });
  });

  it('guards global keyboard shortcuts while typing, adjusting controls, or using menus', () => {
    // Text/number inputs, textarea, select, contentEditable block shortcuts
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'text' }, code: 'KeyG' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'number' }, code: 'Space' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'TEXTAREA' }, code: 'ArrowRight' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'SELECT' }, code: 'KeyF' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'DIV', isContentEditable: true }, code: 'KeyM' })).toBe(true);

    // Range sliders block arrows & Space so slider keyboard control works
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'range' }, code: 'ArrowLeft' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'range' }, code: 'ArrowRight' })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'range' }, code: 'KeyG' })).toBe(false);

    // Checkboxes block Space so native toggle works
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'checkbox' }, code: 'Space' })).toBe(true);

    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'text' }, code: 'Escape', menuOpen: true })).toBe(false);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'Space', menuOpen: true })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyB' })).toBe(false);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyO', ctrlKey: true })).toBe(false);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyO', metaKey: true })).toBe(false);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'INPUT', type: 'text' }, code: 'KeyB' })).toBe(true);

    // Modifiers & IME composition block shortcuts
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'BODY' }, code: 'KeyG', ctrlKey: true })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'BODY' }, code: 'KeyG', isComposing: true })).toBe(true);
  });

  it('blocks stage navigation/playback shortcuts while a popover/menu is open, while still allowing Escape', () => {
    for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyR', 'KeyG', 'KeyV', 'KeyF', 'KeyB']) {
      expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'BUTTON' }, code, menuOpen: true })).toBe(true);
      expect(shouldIgnoreGlobalShortcut({ target: null, code, menuOpen: true })).toBe(true);
    }
    // Escape always passes through so open popovers/menus can be dismissed from any focus target.
    expect(shouldIgnoreGlobalShortcut({ target: { tagName: 'BUTTON' }, code: 'Escape', menuOpen: true })).toBe(false);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'Escape', menuOpen: true })).toBe(false);
    // Ctrl+K / Meta+K are intercepted prior to shouldIgnoreGlobalShortcut by Spotlight; shouldIgnoreGlobalShortcut itself blocks modifier chords other than Ctrl/Meta+O (and even Ctrl+O when menuOpen).
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyK', ctrlKey: true, menuOpen: true })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyK', metaKey: true, menuOpen: true })).toBe(true);
    expect(shouldIgnoreGlobalShortcut({ target: null, code: 'KeyO', ctrlKey: true, menuOpen: true })).toBe(true);
  });

  it('scans browser dropped files with subfolder filtering, corrupt detection, and object URL tracking', () => {
    let seq = 0;
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${++seq}`);

    const makeFile = (name: string, rel: string, size: number) => {
      const f = new File([size > 0 ? new Uint8Array(size) : ''], name) as File & { _rel?: string };
      f._rel = rel;
      return f;
    };

    const files = [
      makeFile('pose_10.jpg', 'Ref/pose_10.jpg', 128),
      makeFile('pose_2.png', 'Ref/pose_2.png', 256),
      makeFile('zero.webp', 'Ref/zero.webp', 0),
      makeFile('raw.heic', 'Ref/raw.heic', 512),
      makeFile('nested_1.gif', 'Ref/sub/nested_1.gif', 64),
    ];

    const shallow = scanBrowserFiles(files, false, 'Ref', 'folder');
    expect(shallow.result.images.map((i) => i.name)).toEqual(['pose_2.png', 'pose_10.jpg']);
    expect(shallow.result.corruptCount).toBe(1);
    expect(shallow.result.unsupportedCount).toBe(1);
    expect(shallow.result.unsupportedExts).toEqual(['.heic']);
    expect(shallow.objectUrls).toHaveLength(2);

    const deep = scanBrowserFiles(files, true, 'Ref', 'folder');
    expect(deep.result.images).toHaveLength(3);
    expect(deep.objectUrls).toHaveLength(3);

    createSpy.mockRestore();
  });

  it('D03 repairs malformed v1 fields while preserving valid preferences', () => {
    const source = { version: 1, routines: [{}], recentFolders: ['bad'], duration: 'abc',
      theme: 'neon', normalBounds: { x: NaN }, muted: true, shuffle: false, grid: 'golden' };
    for (const raw of [source, JSON.stringify(source)]) {
      const saved = decodePersistedSettings(raw);
      expect(saved).toMatchObject({ version: 2, normalBounds: null, recentFolders: [],
        duration: DEFAULT_SETTINGS.duration, theme: DEFAULT_SETTINGS.theme, muted: true, shuffle: false, grid: 'golden' });
      expect(saved.routines[0].steps.length).toBeGreaterThan(0);
      expect(routineTotal(saved.routines[0])).toBeGreaterThan(0);
    }
  });

  it('D01 discards ambiguous v1 recent paths while preserving the edited routine and preferences', () => {
    const routine = { id: 'custom', name: 'Gesture lab', steps: [{ label: 'Hands', sec: 45, count: 3 }] };
    const saved = decodePersistedSettings({ version: 1, lastFolderPath: 'D:/poses',
      recentFolders: [{ name: 'pose.jpg', path: 'C:/private', count: 1, lastOpened: 17 },
        { name: 'Poses', path: 'D:/poses', count: 10, lastOpened: 23 }],
      lastFolderName: 'Poses', routines: [routine], theme: 'light', duration: 45 });
    expect(saved.lastSource).toBeNull();
    expect(saved.recentFolders).toEqual([]);
    expect(saved).toMatchObject({ routines: [routine], theme: 'light', duration: 45 });
  });

  it.each([
    [2, 12, 30, 1, 20], [2, 2, 30, 1, 30], [2, 72, 30, 3, 20], [12, 2, 30, 0, 10],
  ])('D20 carries elapsed time across card boundaries (%s, %s, %s)', (left, elapsed, duration, count, remaining) => {
    expect(advanceTimerTick(left, elapsed, duration)).toEqual({ cardsAdvanced: count, remaining });
  });

  it('D21 never opens a nested directory reader when subfolders are excluded', async () => {
    const file = new File(['a'], 'pose.jpg');
    const top = { isFile: true, name: file.name, file: (read: (f: File) => void) => read(file) };
    const nested = { isDirectory: true, name: 'private', createReader: vi.fn(() => {
      throw new Error('Excluded directory was enumerated');
    }) };
    const root = { isDirectory: true, name: 'Ref', createReader: () => {
      const entries = [top, nested];
      return { readEntries: (read: (batch: typeof entries) => void) => read(entries.splice(0)) };
    } };
    const drop = { items: [{ webkitGetAsEntry: () => root }] } as unknown as DataTransfer;
    const result = await extractBrowserDropFiles(drop, false);
    expect(result.files).toEqual([file]);
    expect(result.sourceKind).toBe('folder');
    expect(nested.createReader).not.toHaveBeenCalled();
  });
});
describe('v4 engine: unseen-first order, local streaks, settings migration, AVIF', () => {
  const DAY = 86_400_000;
  // Wednesday 2026-12-09 15:00 local time; Monday of that week is 2026-12-07.
  const now = new Date(2026, 11, 9, 15, 0, 0).getTime();
  const daily = { '2026-12-09': 3, '2026-12-08': 5, '2026-12-07': 2, '2026-12-05': 4, '2026-12-01': 9 };

  it('puts photos unseen in the last 7 days first and recently seen ones last, each group shuffled', () => {
    const keys = Array.from({ length: 12 }, (_, i) => 'D:/ref/' + i + '.jpg');
    const seenAt = { [keys[1]]: now - DAY, [keys[4]]: now - 3 * DAY, [keys[7]]: now - 6.9 * DAY,
      // Outside the 7-day window, malformed, or for a different file: all count as unseen.
      [keys[9]]: now - 8 * DAY, [keys[10]]: Number.NaN, 'D:/elsewhere.jpg': now } as Record<string, number>;
    const seenIdx = [1, 4, 7];
    const order = orderIndicesWithUnseen(keys, seenAt, now, 42);
    expect([...order].sort((a, b) => a - b)).toEqual(keys.map((_, i) => i));
    expect(new Set(order.slice(0, 9))).toEqual(new Set(keys.map((_, i) => i).filter(i => !seenIdx.includes(i))));
    expect(new Set(order.slice(9))).toEqual(new Set(seenIdx));
    expect(orderIndicesWithUnseen(keys, seenAt, now, 42)).toEqual(order);
    // Both groups are actually shuffled across seeds (not returned in index order).
    const unseenOrders = new Set([1, 2, 3, 4, 5, 6].map(seed => orderIndicesWithUnseen(keys, seenAt, now, seed).slice(0, 9).join()));
    expect(unseenOrders.size).toBeGreaterThan(1);
    // Degenerate inputs.
    expect(orderIndicesWithUnseen([], seenAt, now, 1)).toEqual([]);
    expect([...orderIndicesWithUnseen(keys, {}, now, 3)].sort((a, b) => a - b)).toEqual(keys.map((_, i) => i));
    const allSeen = Object.fromEntries(keys.map(k => [k, now - DAY]));
    expect(orderIndicesWithUnseen(keys, allSeen, now, 3)).toHaveLength(keys.length);
  });

  it('counts consecutive local practice days, keeping the streak alive until today ends', () => {
    expect(computeStreakDays(daily, now)).toBe(3);
    const notYetToday = { '2026-12-08': 5, '2026-12-07': 2 };
    expect(computeStreakDays(notYetToday, now)).toBe(2);
    expect(computeStreakDays({ '2026-12-07': 2 }, now)).toBe(0);
    expect(computeStreakDays({}, now)).toBe(0);
    expect(computeStreakDays({ '2026-12-09': 0, '2026-12-08': 1 }, now)).toBe(1);
    // Month and year boundaries use calendar days, not 24h arithmetic.
    const newYear = new Date(2027, 0, 1, 9).getTime();
    expect(computeStreakDays({ '2027-01-01': 1, '2026-12-31': 1, '2026-12-30': 1, '2026-12-28': 1 }, newYear)).toBe(3);
  });

  it('builds exactly 7 days oldest→today and sums the current Monday-based week', () => {
    expect(buildRecent7Days(daily, now)).toEqual([
      { date: '2026-12-03', count: 0 }, { date: '2026-12-04', count: 0 }, { date: '2026-12-05', count: 4 },
      { date: '2026-12-06', count: 0 }, { date: '2026-12-07', count: 2 }, { date: '2026-12-08', count: 5 },
      { date: '2026-12-09', count: 3 },
    ]);
    expect(buildRecent7Days({}, now).map(d => d.count)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(computeWeekCount(daily, now)).toBe(10);
    const sunday = new Date(2026, 11, 13, 23, 30).getTime();
    expect(computeWeekCount({ ...daily, '2026-12-13': 6, '2026-12-14': 50 }, sunday)).toBe(16);
    const monday = new Date(2026, 11, 7, 0, 5).getTime();
    expect(computeWeekCount(daily, monday)).toBe(2);
  });

  it.each([
    [{ alertSound: true, muted: false }, 'full'],
    [{ alertSound: false, muted: false }, 'transition'],
    [{ alertSound: true, muted: true }, 'off'],
    [{ alertSound: false, muted: true }, 'off'],
    [{}, 'full'],
  ])('migrates v2 sound flags %j to soundMode %s', (legacy, mode) => {
    expect(decodePersistedSettings({ version: 2, ...legacy }).soundMode).toBe(mode);
    expect(decodePersistedSettings(JSON.stringify({ version: 2, ...legacy })).soundMode).toBe(mode);
  });

  it('prefers an explicit v4 soundMode over legacy flags and decodes volume safely', () => {
    expect(decodePersistedSettings({ version: 2, muted: true, soundMode: 'transition' }).soundMode).toBe('transition');
    expect(decodePersistedSettings({ version: 2, soundMode: 'loud' }).soundMode).toBe('full');
    expect(decodePersistedSettings({ version: 2, soundVolume: 0.35 }).soundVolume).toBe(0.35);
    for (const bad of [-0.1, 1.5, 'max', null]) {
      const volume = decodePersistedSettings({ version: 2, soundVolume: bad }).soundVolume;
      expect(volume).toBeGreaterThanOrEqual(0);
      expect(volume).toBeLessThanOrEqual(1);
    }
    expect(decodePersistedSettings({ version: 2, soundVolume: 'max' }).soundVolume).toBe(0.7);
  });

  it('keeps valid custom global shortcut bindings and falls back per action for invalid ones', () => {
    expect(decodePersistedSettings({ version: 2 }).globalShortcutBindings).toEqual(DEFAULT_GLOBAL_SHORTCUTS);
    expect(decodePersistedSettings({ version: 2, globalShortcutBindings: EXPRESSKEY_GLOBAL_SHORTCUTS })
      .globalShortcutBindings).toEqual(EXPRESSKEY_GLOBAL_SHORTCUTS);
    const custom = { ...DEFAULT_GLOBAL_SHORTCUTS, togglePlay: 'Pause', nextCard: 'Ctrl+Alt+Right',
      prevCard: '', toggleBookmark: 42, restartCard: '   ', unknownAction: 'F1' };
    delete (custom as Partial<typeof custom>).extendTime;
    const decoded = decodePersistedSettings({ version: 2, globalShortcutBindings: custom }).globalShortcutBindings;
    expect(decoded).toEqual({ ...DEFAULT_GLOBAL_SHORTCUTS, togglePlay: 'Pause', nextCard: 'Ctrl+Alt+Right' });
    expect(Object.keys(decoded).sort()).toEqual(Object.keys(DEFAULT_GLOBAL_SHORTCUTS).sort());
    for (const bad of ['F13', null, [], 7]) {
      expect(decodePersistedSettings({ version: 2, globalShortcutBindings: bad }).globalShortcutBindings)
        .toEqual(DEFAULT_GLOBAL_SHORTCUTS);
    }
    // The decoded object is a copy: editing it can never mutate the shared defaults.
    decodePersistedSettings({ version: 2 }).globalShortcutBindings.togglePlay = 'F1';
    expect(DEFAULT_GLOBAL_SHORTCUTS.togglePlay).toBe('Ctrl+Shift+F9');
  });

  it('decodes excluded paths and seen history defensively', () => {
    const fresh = Date.now();
    const saved = decodePersistedSettings({ version: 2,
      excludedPaths: ['D:/a.jpg', '', '  ', 3, null, 'D:/b.jpg', 'D:/a.jpg'],
      seenHistory: { 'D:/a.jpg': fresh - 1000, 'D:/b.jpg': 'yesterday', '': fresh, 'D:/c.jpg': Number.NaN, 'D:/d.jpg': fresh - DAY } });
    expect(saved.excludedPaths).toEqual(['D:/a.jpg', 'D:/b.jpg']);
    expect(saved.seenHistory).toEqual({ 'D:/a.jpg': fresh - 1000, 'D:/d.jpg': fresh - DAY });
    const many = Array.from({ length: 2100 }, (_, i) => 'D:/x/' + i + '.jpg');
    expect(decodePersistedSettings({ version: 2, excludedPaths: many }).excludedPaths.length).toBeLessThanOrEqual(2000);
    const history = Object.fromEntries(Array.from({ length: 5200 }, (_, i) => ['D:/h/' + i + '.jpg', fresh - i * 1000]));
    expect(Object.keys(decodePersistedSettings({ version: 2, seenHistory: history }).seenHistory).length).toBeLessThanOrEqual(5000);
    for (const bad of ['D:/a.jpg', null, 5]) {
      const d = decodePersistedSettings({ version: 2, excludedPaths: bad, seenHistory: bad });
      expect(d.excludedPaths).toEqual([]);
      expect(d.seenHistory).toEqual({});
    }
  });

  it('derives first-run theme and sidebar auto-hide from the OS and window width only', () => {
    expect(firstRunDefaults({ prefersDark: false, width: 1280 })).toEqual({ theme: 'light', autoCollapseOnPlay: true });
    expect(firstRunDefaults({ prefersDark: true, width: 1366 })).toEqual({ theme: 'dark', autoCollapseOnPlay: true });
    expect(firstRunDefaults({ prefersDark: null, width: 1920 })).toEqual({});
    expect(firstRunDefaults({ prefersDark: null, width: 0 })).toEqual({});
  });

  it('decodes prep seconds, zen timer, tone threshold, grid color and value modes with safe defaults', () => {
    const base = decodePersistedSettings({ version: 2 });
    expect(base).toMatchObject({ version: 2, prepSeconds: 0, zenTimerMode: 'bar', toneThreshold: 0.5, gridColor: 'white',
      prioritizeUnseen: true, startCountdownEnabled: false, autoCollapseOnPlay: false, doubleClickPlay: true });
    for (const sec of [0, 3, 5, 10]) expect(decodePersistedSettings({ version: 2, prepSeconds: sec }).prepSeconds).toBe(sec);
    for (const sec of [7, -3, '5', 30]) expect(decodePersistedSettings({ version: 2, prepSeconds: sec }).prepSeconds).toBe(0);
    for (const m of ['none', 'bar', 'bar_clock']) expect(decodePersistedSettings({ version: 2, zenTimerMode: m }).zenTimerMode).toBe(m);
    expect(decodePersistedSettings({ version: 2, zenTimerMode: 'clock' }).zenTimerMode).toBe('bar');
    for (const c of ['white', 'dark', 'accent', 'auto']) expect(decodePersistedSettings({ version: 2, gridColor: c }).gridColor).toBe(c);
    expect(decodePersistedSettings({ version: 2, gridColor: '#ff0000' }).gridColor).toBe('white');
    expect(decodePersistedSettings({ version: 2, toneThreshold: 0.35 }).toneThreshold).toBe(0.35);
    expect(decodePersistedSettings({ version: 2, toneThreshold: 'dark' }).toneThreshold).toBe(0.5);
    for (const t of [0, 0.1, 0.95, 4]) {
      const v = decodePersistedSettings({ version: 2, toneThreshold: t }).toneThreshold;
      expect(v).toBeGreaterThanOrEqual(0.2);
      expect(v).toBeLessThanOrEqual(0.8);
    }
    for (const mode of ['gray', '2tone', '3tone', '5tone']) {
      expect(decodePersistedSettings({ version: 2, valueMode: mode }).valueMode).toBe(mode);
    }
    expect(decodePersistedSettings({ version: 2, valueMode: '4tone' }).valueMode).toBe('gray');
    expect(decodePersistedSettings({ version: 2, prioritizeUnseen: false, doubleClickPlay: false,
      startCountdownEnabled: true, autoCollapseOnPlay: true })).toMatchObject({ prioritizeUnseen: false,
      doubleClickPlay: false, startCountdownEnabled: true, autoCollapseOnPlay: true });
    // Mini opacity floor is 20% in v4 (matches Rust 0.20..=1.0).
    expect(decodePersistedSettings({ version: 2, miniOpacity: 0.25 }).miniOpacity).toBe(0.25);
    expect(decodePersistedSettings({ version: 2, miniOpacity: 0.1 }).miniOpacity).toBe(DEFAULT_SETTINGS.miniOpacity);
  });

  it('decodes local practice stats and keeps only well-formed day buckets', () => {
    const stats = decodePersistedSettings({ version: 2, practiceStats: { totalDrawn: 912,
      dailyCounts: { '2026-12-09': 18, '2026-12-08': 27, 'yesterday': 4, '2026-1-5': 2, '2026-12-07': -1, '2026-12-06': 'x' } } })
      .practiceStats;
    expect(stats.totalDrawn).toBe(912);
    expect(stats.dailyCounts).toEqual({ '2026-12-09': 18, '2026-12-08': 27 });
    for (const bad of [null, 'lots', { totalDrawn: -5, dailyCounts: [] }]) {
      const d = decodePersistedSettings({ version: 2, practiceStats: bad }).practiceStats;
      expect(d.totalDrawn).toBe(0);
      expect(d.dailyCounts).toEqual({});
    }
  });

  it('accepts .avif in browser drops and the file picker filter', () => {
    expect(SUPPORTED_IMAGE_ACCEPT.split(',')).toContain('.avif');
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test/avif');
    const file = Object.assign(new File([new Uint8Array(64)], 'pose.AVIF'), { _rel: 'Ref/pose.AVIF' });
    const scan = scanBrowserFiles([file, Object.assign(new File([new Uint8Array(8)], 'raw.heic'), { _rel: 'Ref/raw.heic' })],
      false, 'Ref', 'folder');
    expect(scan.result.images.map(i => i.name)).toEqual(['pose.AVIF']);
    expect(scan.result.unsupportedExts).toEqual(['.heic']);
    expect(scan.result.unsupportedExts).not.toContain('.avif');
    createSpy.mockRestore();
  });
});

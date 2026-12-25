import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { detectSystemLang, translate, type MessageKey } from '../i18n';
import { fmtDuration } from '../i18n/format';
import { extractBrowserDropFiles, scanBrowserFiles } from '../lib/browserDrop';
import { advanceClassProgress, advanceTimerTick, buildRecent7Days, clampDuration, clampPan, clampZoom, cloneRoutines, computeStreakDays,
  computeWeekCount, decodePersistedSettings, findNextUsablePos, firstRunDefaults, localDateKey, MAX_BOOKMARKS, MAX_EXCLUDED, MAX_SEEN_HISTORY, MIN_MINI_OPACITY,
  nextGrid, orderIndicesWithUnseen, PRESETS, pruneSeenHistory, recordPractice, renderRecapCardPng, routineTotal, SEEN_WINDOW_MS,
  shouldIgnoreGlobalShortcut, shuffleIndices, SoundEngine, stepZoom, type SoundCue } from '../lib/engine';
import * as bridge from '../lib/tauriBridge';
import type { ClassRoutine, ClassStep, EmptyVariant, FolderSource, GlobalShortcutAction, GlobalShortcutBindings, GlobalShortcutFailure,
  GlobalShortcutStatus, GridColor, GridId, ImageItem, Lang, LastSelection, PersistedSettings, PersistedSource, PracticeStats, PrepSeconds, RecentFolder,
  RotationDeg, ScanResult, SessionDrawnEntry, SessionRecap, SkipIssues, SoundMode, SourceKind, ThemeMode, TimerMode, ToastMessage, ValueMode,
  ZenTimerMode } from '../types/croquis';
import { DEFAULT_GLOBAL_SHORTCUTS, EXPRESSKEY_GLOBAL_SHORTCUTS, GLOBAL_SHORTCUT_ACTIONS } from '../types/croquis';

/** v5 ribbon popovers are mutually exclusive: one patch closes all of them. */
const RIBBON_CLOSED = { timerPopoverOpen: false, langMenuOpen: false, libraryPopoverOpen: false, viewPopoverOpen: false };

export interface CroquisAppController {
  panX: number;
  panY: number;
  setPan: (x: number, y: number) => void;
  resetView: () => void;
  wheelZoomAt: (deltaY: number, normX?: number, normY?: number) => void;

  clickThrough: boolean;
  toggleClickThrough: () => Promise<void>;
  globalShortcuts: boolean;
  setGlobalShortcuts: (v: boolean) => Promise<void>;
  globalShortcutFailed: string[];

  bookmarks: string[];
  bookmarkedOnly: boolean;
  setBookmarkedOnly: (v: boolean) => void;
  currentBookmarked: boolean;
  sessionBookmarkCount: number;
  toggleCurrentBookmark: () => void;
  revealCurrentInExplorer: () => Promise<void>;

  openSidebarToClassEditor: () => void;
  classEditorFocusTick: number;

  lang: Lang;
  pseudoLocale: boolean;
  setLang: (lang: Lang) => void;
  theme: ThemeMode;
  toggleTheme: () => void;

  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  mini: boolean;
  toggleMini: () => Promise<void>;
  pinned: boolean;
  togglePinned: () => void;
  miniOpacity: number;
  setMiniOpacity: (v: number) => void;
  miniFrameless: boolean;
  toggleMiniFrameless: () => void;
  zen: boolean;
  zenHidden: boolean;
  toggleZen: () => void;
  isMaximized: boolean;
  isNative: boolean;
  minimizeWindow: () => void;
  toggleMaximizeWindow: () => void;
  closeWindow: () => void;

  source: FolderSource | null;
  items: ImageItem[];
  order: number[];
  pos: number;
  currentItem: ImageItem | null;
  usableCount: number;
  hasItems: boolean;
  emptyVariant: EmptyVariant;
  failedRestorePath: string | null;
  recentFolders: RecentFolder[];
  includeSubfolders: boolean;
  setIncludeSubfolders: (v: boolean) => void;
  shuffle: boolean;
  setShuffle: (v: boolean) => void;
  scanning: boolean;
  dragOver: boolean;
  issues: SkipIssues | null;
  dismissIssues: () => void;
  rescanCurrent: () => Promise<void>;
  pickFolder: () => Promise<void>;
  pickFiles: () => Promise<void>;
  openRecent: (folder: RecentFolder) => Promise<void>;
  removeFailedRestore: () => void;
  /** ux-loop #13 — browser: what was picked before a reload (it cannot be restored); null once anything loads. */
  lastSelection: LastSelection | null;
  /** `lastSelection.count`, 0 when there is none — for `empty.lastSelection {n}` / `empty.lastFolder {name} {n}`. */
  lastSelectionCount: number;
  /** Re-opens the picker of the same kind as `lastSelection` (folder vs files). */
  reselectLast: () => Promise<void>;
  handleBrowserFolderInput: (files: FileList | null) => void;
  handleBrowserFilesInput: (files: FileList | null) => void;
  registerBrowserPickers: (pickers: {
    openFolder: () => void;
    openFiles: () => void;
  }) => void;

  timerMode: TimerMode;
  setTimerMode: (mode: TimerMode) => void;
  duration: number;
  remaining: number;
  running: boolean;
  autoAdvance: boolean;
  setAutoAdvance: (v: boolean) => void;
  alertSound: boolean;
  setAlertSound: (v: boolean) => void;
  muted: boolean;
  setMuted: (v: boolean) => void;
  routines: ClassRoutine[];
  routineIndex: number;
  activeRoutine: ClassRoutine;
  stageIdx: number;
  stageDone: number;
  classDone: boolean;
  classElapsed: number;
  classTotalSec: number;
  togglePlay: () => void;
  stepCard: (delta: number) => void;
  jumpToOrderPos: (orderPos: number) => void;
  restartCard: () => void;
  setDuration: (sec: number) => void;
  selectRoutine: (idx: number) => void;
  startClass: () => void;
  editStep: (stepIdx: number, field: 'label' | 'sec' | 'count', val: string | number) => void;
  addStep: () => void;
  removeStep: (stepIdx: number) => void;
  resetRoutine: () => void;

  gray: boolean;
  toggleGray: () => void;
  compare: boolean;
  toggleCompare: () => void;
  valueMode: ValueMode;
  setValueMode: (mode: ValueMode) => void;
  flip: boolean;
  toggleFlip: () => void;
  grid: GridId;
  setGrid: (grid: GridId) => void;
  cycleGrid: () => void;
  zoom: number;
  setZoom: (pct: number) => void;
  wheelZoom: (deltaY: number) => void;
  markCurrentBroken: () => void;

  toast: ToastMessage | null;
  persistenceWarning: string | null;

  timerPopoverOpen: boolean;
  setTimerPopoverOpen: (open: boolean) => void;
  langMenuOpen: boolean;
  setLangMenuOpen: (open: boolean) => void;
  narrowOverlayOpen: boolean;
  setNarrowOverlayOpen: (open: boolean) => void;

  // ---------------- v5 ribbon (Spotlight Command Bar & Precision Top Ribbon) ----------------
  /** Folder chip popover (library, recent folders, order). */
  libraryPopoverOpen: boolean;
  setLibraryPopoverOpen: (open: boolean) => void;
  /** View tools popover (flip, value, grid, zoom, opacity, zen). */
  viewPopoverOpen: boolean;
  setViewPopoverOpen: (open: boolean) => void;
  /** Ctrl+K / ⌘K command bar — opens and closes in 0ms. */
  spotlightOpen: boolean;
  setSpotlightOpen: (open: boolean) => void;
  /** Closes every ribbon popover and the command bar. */
  closeRibbonPopovers: () => void;
  /** Cards finished so far in this session (drives the Spotlight "recap" command). */
  sessionDrawnCount: number;
  /** Opens the session recap for what has been drawn so far (Spotlight / library popover). */
  showRecap: () => void;

  // ---------------- v4 (CONTRACT_V4 §4) ----------------
  // 1) Session recap · unseen first · permanent exclude · local stats
  prioritizeUnseen: boolean;
  setPrioritizeUnseen: (v: boolean) => void;
  seenInCurrentFolder: number;
  clearSeenHistory: () => void;
  excludedPaths: string[];
  excludedInCurrentFolder: number;
  excludeCurrentItem: () => void;
  restoreExcludedPath: (path: string) => void;
  restoreAllExcluded: () => void;
  recap: SessionRecap | null;
  dismissRecap: () => void;
  restartFromRecap: () => void;
  startBookmarksFromRecap: () => void;
  /** Extra: renders the 1080×1080 PNG (no photos) and downloads it. */
  saveRecapCard: () => Promise<void>;
  practiceStats: PracticeStats;
  streakDays: number;
  recent7Days: Array<{ date: string; count: number }>;
  weekDrawnCount: number;

  // 2) Start countdown · prep break · stage banner · extend time · 4 sounds
  prepSeconds: PrepSeconds;
  setPrepSeconds: (sec: PrepSeconds) => void;
  /** Seconds left in the prep break (float, ceil it for display); null when not in a break. */
  prepRemaining: number | null;
  prepNextItem: ImageItem | null;
  skipPrep: () => void;
  startCountdownEnabled: boolean;
  setStartCountdownEnabled: (v: boolean) => void;
  /** 3 → 2 → 1 → null */
  startCountdown: number | null;
  skipStartCountdown: () => void;
  /** colorIdx is the raw stage index — take it modulo your palette size. */
  stageBanner: { label: string; sec: number; count: number; colorIdx: number } | null;
  extendTimer: (deltaSec: number) => void;
  soundMode: SoundMode;
  setSoundMode: (mode: SoundMode) => void;
  soundVolume: number;
  setSoundVolume: (v: number) => void;
  previewSound: () => void;

  // 3) Pen-friendly zoom · rotation · vertical flip · tone threshold · grid color · zen options
  flipV: boolean;
  toggleFlipV: () => void;
  rotation: RotationDeg;
  rotateBy: (delta: 90 | -90) => void;
  zoomStep: (dir: 1 | -1) => void;
  setZoom100: () => void;
  toneThreshold: number;
  setToneThreshold: (v: number) => void;
  gridColor: GridColor;
  setGridColor: (c: GridColor) => void;
  zenTimerMode: ZenTimerMode;
  setZenTimerMode: (m: ZenTimerMode) => void;
  autoCollapseOnPlay: boolean;
  setAutoCollapseOnPlay: (v: boolean) => void;
  doubleClickPlay: boolean;
  setDoubleClickPlay: (v: boolean) => void;

  // 4) Global shortcut rebinding · cheat sheet · mistake guards
  globalShortcutBindings: GlobalShortcutBindings;
  globalShortcutFailures: GlobalShortcutFailure[];
  setGlobalShortcutBinding: (action: GlobalShortcutAction, shortcut: string) => Promise<void>;
  applyGlobalShortcutPreset: (preset: 'default' | 'expresskey') => Promise<void>;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  isClassActive: boolean;
  pendingModeSwitch: { targetSec: number } | null;
  confirmModeSwitch: () => void;
  cancelModeSwitch: () => void;
  cycleMiniPreset: (delta: 1 | -1) => void;
}

type Session = {
  bookmarkedOnly: boolean;
  source: FolderSource | null;
  items: ImageItem[];
  order: number[];
  pos: number;
  emptyVariant: EmptyVariant;
  failedRestorePath: string | null;
  scanning: boolean;
  issues: SkipIssues | null;
  duration: number;
  remaining: number;
  running: boolean;
  stageIdx: number;
  stageDone: number;
  classDone: boolean;
  /** Start countdown seconds left (float) while `running`; null otherwise. */
  countdownLeft: number | null;
  /** Prep-break seconds left (float) while `running`; null otherwise. */
  prepLeft: number | null;
  /** Where the timer lands when the prep break ends. */
  prepTarget: CardTarget | null;
};

type CardTarget = { pos: number; stageIdx: number; stageDone: number; duration: number };

const START_COUNTDOWN_SEC = 3;
const STAGE_BANNER_MS = 2000;
const PRESET_SECS = PRESETS.map(p => p.sec);
const idle = { countdownLeft: null, prepLeft: null, prepTarget: null } as const;

function initialSession(): Session {
  return { source: null, items: [], order: [], pos: 0, bookmarkedOnly: false, emptyVariant: 'idle', failedRestorePath: null,
    scanning: false, issues: null, duration: 60, remaining: 60, running: false,
    stageIdx: 0, stageDone: 0, classDone: false, ...idle };
}

// Event callbacks read the same snapshot that the next React render will receive.
function useSnapshot<T extends object>(initial: () => T) {
  const [value, setValue] = useState(initial);
  const ref = useRef(value);
  const update = useCallback((patch: Partial<T>) => {
    ref.current = { ...ref.current, ...patch };
    setValue(ref.current);
  }, []);
  return [value, ref, update] as const;
}

function timerStart(p: PersistedSettings) {
  const sec = p.timerMode === 'class' ? p.routines[p.routineIndex].steps[0].sec : p.duration;
  return { stageIdx: 0, stageDone: 0, classDone: false, duration: sec, remaining: sec };
}

function sameSource(a: PersistedSource, b: PersistedSource) {
  return a.kind === b.kind && a.paths.length === b.paths.length && a.paths.every((path, i) => path === b.paths[i]);
}

function releaseUrls(urls: string[]) {
  for (const url of urls) URL.revokeObjectURL(url);
}

const originalView = { zoom: 100, panX: 0, panY: 0 };

function bookmarkKey(item: ImageItem) {
  return item.path || item.url || '';
}

function playablePositions(items: ImageItem[], order: number[]) {
  return order.flatMap((index, position) => items[index].broken ? [] : [position]);
}

function selectOrder(items: ImageItem[], fullOrder: number[], only: boolean, bookmarks: string[]) {
  if (only) {
    const keys = new Set(bookmarks);
    const order = fullOrder.filter(i => keys.has(bookmarkKey(items[i])));
    if (order.length) return { order, bookmarkedOnly: true };
  }
  return { order: fullOrder, bookmarkedOnly: false };
}

/** Click-through is only allowed while its unlock shortcut is actually registered. */
function canUnlock(status: GlobalShortcutStatus) {
  return status.enabled && status.registered.includes('toggleClickThrough') &&
    !status.failed.some(f => f.action === 'toggleClickThrough');
}

function stepText(step: ClassStep, lang: Lang, pseudo: boolean) {
  return step.isDefaultKey ? translate(lang, step.label as MessageKey, undefined, pseudo) : step.label;
}

/** OS hints for `firstRunDefaults` (ux-loop #12/#16). */
function environmentDefaults() {
  const media = (query: string) => globalThis.matchMedia?.(query).matches === true;
  const prefersDark = media('(prefers-color-scheme: dark)') ? true : media('(prefers-color-scheme: light)') ? false : null;
  return { prefersDark, width: globalThis.innerWidth ?? 0 };
}

async function within<T>(work: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<undefined>(resolve => { timer = setTimeout(resolve, ms); });
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function useCroquisApp(): CroquisAppController {
  const [prefs, preferences, patchPrefs] = useSnapshot(() => decodePersistedSettings(null, detectSystemLang()));
  const [session, live, patch] = useSnapshot(initialSession);
  const [view, ui, change] = useSnapshot(() => ({
    mini: false, miniPinned: true, isMaximized: false, dragOver: false, pseudoLocale: false,
    zen: false, zenHidden: false, gray: false, flip: false, compare: false, ...originalView,
    clickThrough: false, globalShortcuts: false, globalShortcutFailed: [] as string[], classEditorFocusTick: 0,
    timerPopoverOpen: false, langMenuOpen: false, narrowOverlayOpen: false,
    libraryPopoverOpen: false, viewPopoverOpen: false, spotlightOpen: false,
    flipV: false, rotation: 0 as RotationDeg, shortcutsModalOpen: false,
    globalShortcutFailures: [] as GlobalShortcutFailure[],
    pendingModeSwitch: null as { targetSec: number } | null,
    stageBanner: null as { label: string; sec: number; count: number; colorIdx: number } | null,
    recap: null as SessionRecap | null,
    lastSelection: null as LastSelection | null,
  }));
  const isNative = bridge.isTauriRuntime();
  const [notice, setNotice] = useState<{ id: number; key: MessageKey; vars?: Record<string, string | number>; tone?: ToastMessage['tone'] } | null>(null);
  const [warning, setWarning] = useState<MessageKey | null>(null);
  const toastId = useRef(0);
  const mountedRef = useRef(true);
  const scanSeqRef = useRef(0);
  const dialogSeq = useRef(0);
  const pendingScan = useRef<{ chosen: PersistedSource; restoring: boolean; seq: number } | null>(null);
  const miniTransitionRef = useRef(false);
  const fullOrder = useRef<number[]>([]);
  const shortcutQueue = useRef(Promise.resolve());
  const shortcutListener = useRef<Promise<boolean>>(Promise.resolve(false));
  const shortcutStatus = useRef<GlobalShortcutStatus>({ enabled: false, registered: [], failed: [], bindings: { ...DEFAULT_GLOBAL_SHORTCUTS } });
  const drawn = useRef<{ entries: SessionDrawnEntry[]; seconds: number }>({ entries: [], seconds: 0 });
  const seenMark = useRef('');
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nativeClickThrough = useRef(false);
  const normalPinnedRef = useRef(prefs.pinned);
  const blobUrls = useRef<string[]>([]);
  const browserPickers = useRef({ openFolder: () => {}, openFiles: () => {} });
  const [audio] = useState(() => new SoundEngine());
  const hydrated = useRef(false);
  const [settingsRead] = useState(() => {
    let finish!: () => void;
    const ready = new Promise<void>(resolve => { finish = resolve; });
    return { ready, finish };
  });
  const closePreparation = useRef<Promise<void> | null>(null);
  const opacityWrite = useRef<Promise<void> | null>(null);
  const [opacityPreview, setOpacityPreview] = useState<number | null>(null);
  const persistenceLockedRef = useRef(false);
  const revision = useRef<number | null>(null);
  const dirty = useRef(false);
  const writing = useRef<Promise<boolean> | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastTick = useRef(0);
  const qa = import.meta.env.DEV && /(?:[?#&])(?:fixture|state|lang|theme)=/.test(location.search + location.hash);

  const notify = useCallback((key: MessageKey, vars?: Record<string, string | number>, tone?: ToastMessage['tone']) => {
    if (mountedRef.current) setNotice({ id: ++toastId.current, key, vars, tone });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(debounce.current);
    if (writing.current) return writing.current;
    if (!hydrated.current || qa || !dirty.current) return Promise.resolve(true);
    if (persistenceLockedRef.current) return Promise.resolve(false);
    const saveAll = async () => {
      while (dirty.current) {
        dirty.current = false;
        const result = await bridge.savePersistedSettings(preferences.current, revision.current);
        if (!result.ok) {
          dirty.current = true;
          persistenceLockedRef.current = Boolean(result.conflict);
          const key = result.conflict ? 'toast.error.settingsConflict' : 'toast.error.settingsSave';
          if (mountedRef.current) setWarning(key);
          notify(key, undefined, 'error');
          return false;
        }
        revision.current = result.revision ?? null;
        if (mountedRef.current) setWarning(null);
      }
      return true;
    };
    writing.current = saveAll().finally(() => { writing.current = null; });
    return writing.current;
  }, [notify, preferences, qa]);

  const setPreferences = useCallback((changes: Partial<PersistedSettings>) => {
    if (!hydrated.current) return false;
    patchPrefs(changes);
    normalPinnedRef.current = preferences.current.pinned;
    if (!qa && !persistenceLockedRef.current) {
      dirty.current = true;
      clearTimeout(debounce.current);
      if (isNative) debounce.current = setTimeout(() => void flush(), 250);
      else void flush();
    }
    return true;
  }, [patchPrefs, preferences, flush, qa, isNative]);

  const prepareClose = useCallback(() => {
    if (closePreparation.current) return closePreparation.current;
    const finish = async () => {
      if (!hydrated.current) await within(settingsRead.ready, 400);
      if (!hydrated.current) return;
      const save = async () => {
        if (opacityWrite.current) await opacityWrite.current;
        return flush();
      };
      const saved = await within(save(), 1500);
      if (saved !== true) {
        if (saved === undefined) notify('toast.error.settingsSave', undefined, 'error');
        console.warn('Closing with unsaved settings:', saved === false ? 'write failed' : 'write timed out');
      }
    };
    // A title-bar close also raises the native close event. Share its single save attempt.
    closePreparation.current = finish().catch(() => {
      notify('toast.error.settingsSave', undefined, 'error');
      console.warn('Closing after settings processing failed');
    });
    return closePreparation.current;
  }, [flush, notify, settingsRead]);

  function text(key: MessageKey, vars?: Record<string, string | number>) {
    return translate(preferences.current.lang, key, vars, ui.current.pseudoLocale);
  }

  const ownsScan = (seq: number) => mountedRef.current && seq === scanSeqRef.current;
  function beginScan(restoring = false) {
    const seq = ++scanSeqRef.current;
    patch({ scanning: true, emptyVariant: restoring ? 'restoring' : 'scanning' });
    return seq;
  }
  function applyScan(seq: number, scan: ScanResult, urls: string[], ephemeral: boolean, restoring = false) {
    if (!ownsScan(seq)) { releaseUrls(urls); return; }
    releaseUrls(blobUrls.current);
    blobUrls.current = urls;
    const count = scan.images.length;
    const sourceName = scan.sourceKind === 'files' && scan.sourcePaths.length >= 1
      ? text('library.filesLabel', { n: scan.sourcePaths.length }) : scan.folderName;
    const chosen: PersistedSource = { kind: scan.sourceKind, name: sourceName, paths: scan.sourcePaths };
    const source: FolderSource = { ...chosen, count, path: scan.folderPath, ephemeral };
    const issues: SkipIssues = { unsupported: scan.unsupportedCount, exts: scan.unsupportedExts,
      corrupt: scan.corruptCount, unreadableDirs: scan.unreadableDirs };
    const p = preferences.current;
    fullOrder.current = masterOrder(scan.images);
    resetView();
    resetDrawn();
    patch({ ...timerStart(p), ...idle, running: false, items: scan.images, source, pos: 0,
      ...visibleOrder(scan.images, live.current.bookmarkedOnly),
      issues: issues.unsupported || issues.corrupt || issues.unreadableDirs ? issues : null,
      emptyVariant: count ? 'idle' : 'noImages', failedRestorePath: null, scanning: false });
    if (!ephemeral && !restoring) {
      const recent = { ...chosen, count, lastOpened: Date.now() };
      setPreferences({ lastSource: chosen, recentFolders: [recent, ...p.recentFolders.filter(f => !sameSource(f, chosen))].slice(0, 8) });
    }
    if (count && ephemeral && !isNative && !qa) bridge.writeLastSelection({ kind: scan.sourceKind, count,
      name: scan.sourceKind === 'folder' ? scan.folderName : '' });
    if (ui.current.lastSelection) change({ lastSelection: null });
    if (!count || qa) return;
    // ux-loop #9: picked files have no folder name — "Loaded 12 selected images · 12 images" said the count twice.
    if (restoring) notify('toast.restored', { name: source.name });
    else if (scan.sourceKind === 'files') notify('toast.filesLoaded', { n: count });
    else notify('toast.folderLoaded', { name: source.name, n: count });
  }
  function scanError(seq: number, restore?: PersistedSource) {
    if (!ownsScan(seq)) return;
    patch({ scanning: false, emptyVariant: restore ? 'restoreFailed' : live.current.items.length ? 'idle' : 'noImages',
      failedRestorePath: restore?.paths[0] ?? null });
    notify('toast.error.scan', undefined, 'error');
  }
  async function scanNative(chosen: PersistedSource, restoring = false, seq = beginScan(restoring)) {
    pendingScan.current = { chosen, restoring, seq };
    try {
      const sub = preferences.current.includeSubfolders;
      const scan = chosen.kind === 'folder'
        ? await bridge.scanFolderNative(chosen.paths[0], sub)
        : await bridge.scanPathsNative(chosen.paths, sub);
      if (!hydrated.current) await settingsRead.ready;
      applyScan(seq, scan, [], false, restoring);
    } catch { scanError(seq, restoring ? chosen : undefined); }
    finally { if (pendingScan.current?.seq === seq) pendingScan.current = null; }
  }
  async function pick(kind: SourceKind) {
    if (!isNative) {
      if (kind === 'folder') browserPickers.current.openFolder();
      else browserPickers.current.openFiles();
      return;
    }
    const dialog = ++dialogSeq.current;
    const scanAtOpen = scanSeqRef.current;
    try {
      const selected = kind === 'folder'
        ? await bridge.pickFolderDialog(text('empty.pickFolder'))
        : await bridge.pickFilesDialog(text('empty.pickFiles'), text('library.pickFiles'));
      if (!selected || !mountedRef.current || dialog !== dialogSeq.current || scanAtOpen !== scanSeqRef.current) return;
      await scanNative({ kind, name: '', paths: typeof selected === 'string' ? [selected] : selected });
    } catch { notify('toast.error.scan', undefined, 'error'); }
  }
  function browserInput(files: FileList | null, kind: SourceKind) {
    if (!files?.length) return;
    const seq = beginScan();
    try {
      const label = kind === 'files' ? text('library.filesLabel', { n: files.length }) : undefined;
      const { result, objectUrls } = scanBrowserFiles(files, preferences.current.includeSubfolders, label, kind);
      applyScan(seq, result, objectUrls, true);
    } catch { scanError(seq); }
  }
  async function dropBrowser(dt: DataTransfer) {
    const seq = beginScan();
    const include = preferences.current.includeSubfolders;
    try {
      const { files, rootName, sourceKind, unreadableDirs } = await extractBrowserDropFiles(dt, include);
      if (!ownsScan(seq)) return;
      const label = rootName ?? text('library.filesLabel', { n: files.length });
      const { result, objectUrls } = scanBrowserFiles(files, include, label, sourceKind, unreadableDirs);
      applyScan(seq, result, objectUrls, true);
    } catch { scanError(seq); }
  }
  async function rescanCurrent() {
    const source = live.current.source;
    if (source?.ephemeral) await pick(source.kind);
    else if (source) await scanNative(source);
    else if (preferences.current.lastSource) await scanNative(preferences.current.lastSource, true);
  }

  async function hydrate(active: () => boolean) {
    const initialScan = scanSeqRef.current;
    if (import.meta.env.DEV && qa) {
      const { readFixture } = await import('../dev/qaFixtures');
      if (!active()) return;
      const f = readFixture(new URL(location.href));
      hydrated.current = true;
      settingsRead.finish();
      patchPrefs({ lang: f.lang, theme: f.theme, ...(['class', 'recap', 'banner'].includes(f.state) ? { timerMode: 'class' } : {}),
        ...(f.prefs ?? {}) });
      change({ pseudoLocale: f.pseudo, mini: f.mini, compare: ['compare','value'].includes(f.state),
        shortcutsModalOpen: f.state === 'shortcuts', lastSelection: f.lastSelection });
      if (f.scan) applyScan(initialScan, f.scan, [], true);
      else patch({ emptyVariant: f.empty ?? 'idle', scanning: f.empty === 'scanning',
        failedRestorePath: f.empty === 'restoreFailed' ? 'Geometry' : null });
      if (f.scan && f.state === 'recap') {
        const { fixtureRecap } = await import('../dev/qaFixtures');
        const recap = fixtureRecap(f.scan, preferences.current, (key, vars) => text(key as MessageKey, vars));
        const steps = preferences.current.routines[preferences.current.routineIndex].steps;
        patch({ stageIdx: steps.length - 1, stageDone: steps[steps.length - 1].count - 1, remaining: 0, classDone: true });
        change({ recap });
      }
      if (f.scan && f.state === 'prep') {
        const s = live.current;
        const next = (s.pos + 1) % s.order.length;
        patch({ running: false, remaining: 0, prepLeft: 3, prepTarget: { pos: next, stageIdx: s.stageIdx, stageDone: s.stageDone, duration: s.duration } });
      }
      if (f.scan && f.state === 'countdown') patch({ running: false, countdownLeft: 3 });
      if (f.scan && f.state === 'banner') {
        // ux-loop #17: the "next stage" banner only exists in a class, at the stage it announces.
        const sec = preferences.current.routines[preferences.current.routineIndex].steps[1]?.sec ?? live.current.duration;
        patch({ stageIdx: 1, stageDone: 0, duration: sec, remaining: sec });
        showStageBanner(1, 600_000);
      }
      if (f.scan && f.state === 'confirm') {
        patchPrefs({ timerMode: 'class' });
        patch({ ...timerStart(preferences.current), stageIdx: 1, stageDone: 2, remaining: 20, duration: 60 });
        change({ pendingModeSwitch: { targetSec: 60 } });
      }
      return;
    }
    const loaded = await bridge.loadPersistedSettings();
    if (!active()) return;
    const saved = { ...decodePersistedSettings(loaded.data, detectSystemLang()),
      ...(loaded.status === 'missing' ? firstRunDefaults(environmentDefaults()) : {}) };
    patchPrefs(saved);
    normalPinnedRef.current = saved.pinned;
    hydrated.current = true;
    settingsRead.finish();
    revision.current = loaded.revision;
    if (loaded.status === 'error') {
      persistenceLockedRef.current = true;
      setWarning('toast.error.settingsRead');
      notify('toast.error.settingsRead', undefined, 'error');
    }
    if (loaded.status === 'corrupt') notify('toast.error.settingsRead', undefined, 'warn');
    if (initialScan === scanSeqRef.current) patch(timerStart(saved));
    if (isNative && saved.pinned) void bridge.setNativePinned(true).catch(() => notify('toast.error.window', undefined, 'error'));
    if (isNative && saved.globalShortcuts) void setGlobalShortcuts(true, true);
    if (saved.lastSource && isNative && initialScan === scanSeqRef.current) void scanNative(saved.lastSource, true);
    if (!isNative && initialScan === scanSeqRef.current) change({ lastSelection: bridge.readLastSelection() });
  }

  const usablePositions = useMemo(() => playablePositions(session.items, session.order), [session.order, session.items]);
  const usableCount = usablePositions.length;
  const bookmarkSet = useMemo(() => new Set(prefs.bookmarks), [prefs.bookmarks]);
  const sessionBookmarkCount = useMemo(() => session.items.reduce((n, item) => n + Number(bookmarkSet.has(bookmarkKey(item))), 0),
    [session.items, bookmarkSet]);
  function currentPositions() {
    const s = live.current;
    return s.items === session.items && s.order === session.order ? usablePositions : playablePositions(s.items, s.order);
  }
  const currentItem = session.items[session.order[session.pos]] ?? null;
  useEffect(() => {
    if (!session.items.length) return;
    const len = session.order.length;
    if (!len) return;
    // v4: keep the previous card and the next two decoded (-1, +1, +2).
    const srcs = new Set<string>();
    for (const offset of [-1, 1, 2]) {
      const item = session.items[session.order[(((session.pos + offset) % len) + len) % len]];
      if (!item || item.broken) continue;
      const src = bridge.resolveImageSrc(item);
      if (src) srcs.add(src);
    }
    const images: HTMLImageElement[] = [];
    for (const src of srcs) {
      const img = new Image();
      img.src = src;
      images.push(img);
    }
    return () => {
      for (const img of images) {
        img.onload = null;
        img.onerror = null;
        img.src = '';
      }
      images.length = 0;
    };
  }, [session.items, session.order, session.pos]);

  function resetDrawn() {
    drawn.current = { entries: [], seconds: 0 };
    seenMark.current = '';
  }
  function restartTimer(extra: Partial<Session> = {}) {
    lastTick.current = performance.now();
    resetDrawn();
    patch({ ...timerStart(preferences.current), ...idle, ...extra });
  }
  function sfx(cue: SoundCue) {
    audio.cue(cue, preferences.current.soundMode);
  }
  function showStageBanner(stageIdx: number, holdMs = STAGE_BANNER_MS) {
    const p = preferences.current;
    const step = p.routines[p.routineIndex]?.steps[stageIdx];
    if (!step) return;
    change({ stageBanner: { label: stepText(step, p.lang, ui.current.pseudoLocale), sec: step.sec, count: step.count, colorIdx: stageIdx } });
    clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => { if (mountedRef.current) change({ stageBanner: null }); }, Math.max(STAGE_BANNER_MS, holdMs));
  }
  /** v5: no sidebar any more — "collapse on play" folds every ribbon popover away so the photo is unobstructed. */
  function maybeCollapseSidebar() {
    const p = preferences.current;
    if (!p.autoCollapseOnPlay || ui.current.mini) return;
    const u = ui.current;
    if (u.timerPopoverOpen || u.langMenuOpen || u.libraryPopoverOpen || u.viewPopoverOpen || u.narrowOverlayOpen) {
      change({ ...RIBBON_CLOSED, narrowOverlayOpen: false });
    }
  }
  /** Starts the clock; a fresh card gets the optional 3-2-1 countdown. */
  function beginPlayback(fresh: boolean) {
    audio.unlock();
    lastTick.current = performance.now();
    const countdown = fresh && preferences.current.startCountdownEnabled ? START_COUNTDOWN_SEC : null;
    patch({ running: true, countdownLeft: countdown });
    if (countdown) sfx('tick');
    maybeCollapseSidebar();
  }
  function stepCard(delta: number) {
    const s = live.current;
    if (s.prepLeft !== null && delta > 0) { finishPrep(); return; }
    const pos = findNextUsablePos(s.items, s.order, s.pos, delta);
    if (pos === null) return;
    const p = preferences.current;
    if (delta > 0 && p.timerMode === 'class' && !s.classDone) {
      // ux-loop #11: in a class, → skips the card — it uses up one of the stage's cards (last one → next stage).
      // ← only brings the previous photo back; it never rewinds the stage.
      const next = advanceClassProgress(p.routines[p.routineIndex], s.stageIdx, s.stageDone);
      if (next.kind === 'complete') { completeClass(s.pos, next.stageIdx, next.stageDone, s.duration); return; }
      resetView();
      lastTick.current = performance.now();
      patch({ ...idle, pos, stageIdx: next.stageIdx, stageDone: next.stageDone, duration: next.durationSec,
        remaining: next.durationSec, classDone: false });
      if (next.stageIdx !== s.stageIdx) { sfx('stage'); showStageBanner(next.stageIdx); }
      return;
    }
    resetView();
    lastTick.current = performance.now();
    patch({ pos, remaining: s.duration, classDone: false, ...idle });
  }
  function jumpToOrderPos(orderPos: number) {
    const s = live.current;
    if (!Number.isInteger(orderPos) || orderPos < 0 || orderPos >= s.order.length) return;
    const item = s.items[s.order[orderPos]];
    if (!item || item.broken) return;
    resetView();
    lastTick.current = performance.now();
    if (ui.current.recap !== null) change({ recap: null });
    if (s.classDone) {
      resetDrawn();
      patch({ ...timerStart(preferences.current), ...idle, pos: orderPos });
    } else {
      patch({ ...idle, pos: orderPos, remaining: s.duration, classDone: false });
    }
  }
  function togglePlay() {
    const s = live.current;
    if (s.running) { patch({ running: false, countdownLeft: null }); return; }
    if (!currentPositions().length) { if (s.items.length) notify('toast.allBroken'); return; }
    if (s.classDone) {
      change({ recap: null });
      restartTimer();
      if (preferences.current.timerMode === 'class') showStageBanner(0);
      beginPlayback(true);
      return;
    }
    beginPlayback(s.prepLeft === null && s.remaining >= s.duration - 0.05);
  }
  function finishPrep() {
    const s = live.current;
    const target = s.prepTarget;
    lastTick.current = performance.now();
    if (!target) { patch({ ...idle }); return; }
    resetView();
    patch({ ...idle, pos: target.pos, stageIdx: target.stageIdx, stageDone: target.stageDone, duration: target.duration,
      remaining: target.duration });
    sfx('tickAccent');
  }
  function skipStartCountdown() {
    if (live.current.countdownLeft === null) return;
    lastTick.current = performance.now();
    patch({ countdownLeft: null });
    sfx('tickAccent');
  }
  function markSeen(key: string, extra: Partial<PersistedSettings> = {}) {
    const p = preferences.current;
    let seenHistory = { ...p.seenHistory, [key]: Date.now() };
    if (Object.keys(seenHistory).length > MAX_SEEN_HISTORY + 50) seenHistory = pruneSeenHistory(seenHistory);
    seenMark.current = key;
    setPreferences({ seenHistory, ...extra });
  }
  /** A card the timer ran to the end: recap entry + seen + today's practice count. */
  function recordFinishedCard(s: Session) {
    const item = s.items[s.order[s.pos]];
    if (!item) return;
    const key = bookmarkKey(item);
    drawn.current.entries.push({ path: key, name: item.name, ...(item.url ? { url: item.url } : {}), stageIdx: s.stageIdx,
      bookmarked: preferences.current.bookmarks.includes(key) });
    drawn.current.seconds += s.duration;
    const practiceStats = recordPractice(preferences.current.practiceStats, 1);
    if (key) markSeen(key, { practiceStats });
    else setPreferences({ practiceStats });
  }
  function buildRecap(): SessionRecap {
    const p = preferences.current;
    const routine = p.routines[p.routineIndex];
    const marks = new Set(p.bookmarks);
    const entries = drawn.current.entries.map(e => ({ ...e, bookmarked: marks.has(e.path) }));
    const pseudo = ui.current.pseudoLocale;
    return {
      finishedAt: Date.now(),
      mode: p.timerMode,
      routineName: routine.isDefaultKey ? translate(p.lang, routine.name as MessageKey, undefined, pseudo) : routine.name,
      totalDrawn: entries.length,
      totalSeconds: Math.round(drawn.current.seconds),
      stageBreakdown: routine.steps.map((step, i) => {
        const count = entries.filter(e => e.stageIdx === i).length;
        return { label: stepText(step, p.lang, pseudo), colorIdx: i, count, sec: count * step.sec };
      }),
      entries,
    };
  }
  function tick() {
    const s = live.current;
    if (!s.running) return;
    const p = preferences.current;
    const now = performance.now();
    const elapsed = Math.max(0, (now - lastTick.current) / 1000);
    lastTick.current = now;

    // Phase 1 — 3·2·1 start countdown.
    if (s.countdownLeft !== null) {
      const left = s.countdownLeft - elapsed;
      if (left > 0) {
        if (Math.ceil(left) !== Math.ceil(s.countdownLeft)) sfx('tick');
        patch({ countdownLeft: left });
      } else {
        patch({ countdownLeft: null });
        sfx('tickAccent');
      }
      return;
    }
    // Phase 2 — prep break between cards (next photo already announced).
    if (s.prepLeft !== null) {
      const left = s.prepLeft - elapsed;
      if (left > 0) {
        if (left <= 3 && Math.ceil(left) !== Math.ceil(s.prepLeft)) sfx('tick');
        patch({ prepLeft: left });
      } else finishPrep();
      return;
    }

    // Phase 3 — drawing.
    const advanced = advanceTimerTick(s.remaining, elapsed, s.duration);
    if (!advanced.cardsAdvanced) {
      const whole = Math.ceil(advanced.remaining);
      if (whole <= 5 && whole > 0 && whole !== Math.ceil(s.remaining)) sfx('tick');
      // "Seen" once a photo has been on screen for a few seconds.
      const item = s.items[s.order[s.pos]];
      const key = item ? bookmarkKey(item) : '';
      if (key && seenMark.current !== key && s.duration - advanced.remaining >= Math.min(3, s.duration / 2)) markSeen(key);
      patch({ remaining: advanced.remaining });
      return;
    }
    recordFinishedCard(s);
    if (p.timerMode === 'single' && !p.autoAdvance) {
      sfx('card');
      patch({ running: false, remaining: s.duration });
      return;
    }
    const positions = currentPositions();
    if (!positions.length) { patch({ running: false }); return; }
    const at = Math.max(0, positions.indexOf(s.pos));
    const routine = p.routines[p.routineIndex];

    if (p.prepSeconds > 0) {
      // One card at a time: finish this card, then a prep break before the next.
      let target: CardTarget = { pos: positions[(at + 1) % positions.length], stageIdx: s.stageIdx, stageDone: s.stageDone, duration: s.duration };
      if (p.timerMode === 'class') {
        const next = advanceClassProgress(routine, s.stageIdx, s.stageDone);
        if (next.kind === 'complete') { completeClass(s.pos, next.stageIdx, next.stageDone, s.duration); return; }
        target = { ...target, stageIdx: next.stageIdx, stageDone: next.stageDone, duration: next.durationSec };
      }
      const prepLeft = p.prepSeconds - (elapsed - s.remaining);
      const stageChanged = target.stageIdx !== s.stageIdx;
      sfx(stageChanged ? 'stage' : 'card');
      if (stageChanged) showStageBanner(target.stageIdx, Math.max(0, prepLeft) * 1000 + STAGE_BANNER_MS);
      if (prepLeft > 0) patch({ remaining: 0, prepLeft, prepTarget: target, countdownLeft: null });
      else {
        resetView();
        patch({ ...idle, ...target, remaining: target.duration });
      }
      return;
    }

    let { stageIdx, stageDone, duration } = s;
    let remaining = advanced.remaining;
    let crossed = advanced.cardsAdvanced;
    let complete = false;
    if (p.timerMode === 'class') {
      let excess = elapsed - s.remaining;
      crossed = 0;
      while (true) {
        const next = advanceClassProgress(routine, stageIdx, stageDone);
        stageIdx = next.stageIdx;
        stageDone = next.stageDone;
        if (next.kind === 'complete') { remaining = 0; complete = true; break; }
        crossed++;
        duration = next.durationSec;
        if (excess < duration) { remaining = duration - excess; break; }
        excess -= duration;
      }
    }
    const pos = positions[(at + crossed) % positions.length];
    if (complete) { completeClass(pos, stageIdx, stageDone, duration); return; }
    if (crossed > 0) resetView();
    const stageChanged = stageIdx !== s.stageIdx;
    sfx(stageChanged ? 'stage' : 'card');
    if (stageChanged) showStageBanner(stageIdx);
    patch({ pos, stageIdx, stageDone, duration, remaining, running: true, classDone: false });
  }
  function completeClass(pos: number, stageIdx: number, stageDone: number, duration: number) {
    if (pos !== live.current.pos) resetView();
    patch({ ...idle, pos, stageIdx, stageDone, duration, remaining: 0, running: false, classDone: true });
    sfx('complete');
    notify('toast.classDone');
    change({ recap: buildRecap(), pendingModeSwitch: null });
  }
  function markCurrentBroken() {
    const s = live.current;
    const idx = s.order[s.pos];
    if (!s.items[idx] || s.items[idx].broken) return;
    const items = s.items.slice();
    items[idx] = { ...items[idx], broken: true };
    const pos = findNextUsablePos(items, s.order, s.pos, 1);
    resetView();
    lastTick.current = performance.now();
    patch({ ...idle, items, pos: pos ?? s.pos, running: pos !== null && s.running, remaining: s.duration,
      issues: { unsupported: 0, exts: [], unreadableDirs: 0, ...s.issues, corrupt: (s.issues?.corrupt ?? 0) + 1 } });
    if (pos === null) notify('toast.allBroken', undefined, 'warn');
  }

  /** A class that has actually started and not finished — leaving it needs confirmation. */
  function classActiveNow() {
    const s = live.current;
    if (preferences.current.timerMode !== 'class' || s.classDone || !s.items.length) return false;
    return s.running || s.stageIdx > 0 || s.stageDone > 0 || s.remaining < s.duration - 0.05 || s.prepLeft !== null;
  }
  function setTimerMode(timerMode: TimerMode) {
    if (preferences.current.timerMode === timerMode) return;
    if (timerMode === 'single' && classActiveNow()) {
      change({ pendingModeSwitch: { targetSec: preferences.current.duration }, timerPopoverOpen: false });
      return;
    }
    if (!setPreferences({ timerMode })) return;
    change({ recap: null });
    restartTimer({ running: false });
  }
  function applyDuration(sec: number) {
    if (!setPreferences({ duration: clampDuration(sec), timerMode: 'single' })) return;
    change({ recap: null, pendingModeSwitch: null });
    restartTimer();
  }
  function setDuration(sec: number) {
    if (classActiveNow()) {
      change({ pendingModeSwitch: { targetSec: clampDuration(sec) }, timerPopoverOpen: false });
      return;
    }
    applyDuration(sec);
  }
  function confirmModeSwitch() {
    const pending = ui.current.pendingModeSwitch;
    if (!pending) return;
    change({ pendingModeSwitch: null });
    applyDuration(pending.targetSec);
  }
  function cycleMiniPreset(delta: 1 | -1) {
    if (preferences.current.timerMode === 'class') return;
    const idx = PRESET_SECS.indexOf(preferences.current.duration);
    const len = PRESET_SECS.length;
    const next = idx < 0 ? (delta > 0 ? 0 : len - 1) : (idx + delta + len) % len;
    setDuration(PRESET_SECS[next]);
  }
  function extendTimer(deltaSec: number) {
    const s = live.current;
    if (!s.items.length || s.classDone || s.prepLeft !== null || !Number.isFinite(deltaSec) || !deltaSec) return;
    const remaining = Math.max(1, Math.min(5999, s.remaining + deltaSec));
    if (Math.abs(remaining - s.remaining) < 0.01) return;
    patch({ remaining });
    notify('toast.extended', { sec: `${deltaSec > 0 ? '+' : '−'}${Math.abs(Math.round(deltaSec))}` });
  }
  function selectRoutine(idx: number) {
    if (!preferences.current.routines[idx]) return;
    if (!setPreferences({ routineIndex: idx })) return;
    if (preferences.current.timerMode === 'class') { change({ recap: null }); restartTimer(); }
  }
  function startClass() {
    if (!setPreferences({ timerMode: 'class' })) return;
    change({ recap: null, pendingModeSwitch: null });
    restartTimer({ running: false });
    if (!currentPositions().length) return;
    showStageBanner(0);
    beginPlayback(true);
  }
  function replaceRoutine(routine: ClassRoutine) {
    const p = preferences.current;
    const routines = p.routines.slice();
    routines[p.routineIndex] = routine;
    return setPreferences({ routines });
  }
  function editStep(stepIdx: number, field: 'label' | 'sec' | 'count', value: string | number) {
    const p = preferences.current;
    const routine = p.routines[p.routineIndex];
    const step = routine.steps[stepIdx];
    if (!step) return;
    const updated = { ...step };
    if (field === 'label') { updated.label = String(value).slice(0, 120); updated.isDefaultKey = false; }
    if (field === 'sec') updated.sec = clampDuration(Number(value));
    if (field === 'count') updated.count = Math.max(1, Math.min(99, Math.round(Number(value)) || 1));
    if (!replaceRoutine({ ...routine, steps: routine.steps.map((st, i) => i === stepIdx ? updated : st) })) return;
    const s = live.current;
    if (p.timerMode !== 'class' || stepIdx !== s.stageIdx) return;
    if (field === 'sec') {
      const elapsed = s.running ? Math.max(0, s.duration - s.remaining) : 0;
      patch({ duration: updated.sec, remaining: Math.max(0, updated.sec - elapsed) });
    }
    if (field === 'count') patch({ stageDone: Math.min(s.stageDone, updated.count - 1) });
  }
  function addStep() {
    const p = preferences.current;
    const r = p.routines[p.routineIndex];
    if (r.steps.length >= 6) return;
    replaceRoutine({ ...r, steps: [...r.steps, { label: 'timer.defaultStepName', isDefaultKey: true,
      sec: r.steps[r.steps.length - 1].sec, count: 2 }] });
  }
  function removeStep(idx: number) {
    const p = preferences.current;
    const r = p.routines[p.routineIndex];
    if (r.steps.length <= 1 || !r.steps[idx]) return;
    const steps = r.steps.filter((_, i) => i !== idx);
    if (!replaceRoutine({ ...r, steps })) return;
    if (p.timerMode !== 'class') return;
    const s = live.current;
    if (idx < s.stageIdx) patch({ stageIdx: s.stageIdx - 1 });
    else if (idx === s.stageIdx) {
      const stageIdx = Math.min(idx, steps.length - 1);
      const duration = steps[stageIdx].sec;
      lastTick.current = performance.now();
      patch({ stageIdx, duration, remaining: duration, stageDone: 0, classDone: false });
    }
  }
  /** Shuffle (unseen-first when enabled) or folder order, over every scanned index. */
  function masterOrder(items: ImageItem[]) {
    const p = preferences.current;
    if (!p.shuffle) return items.map((_, i) => i);
    return p.prioritizeUnseen ? orderIndicesWithUnseen(items.map(bookmarkKey), p.seenHistory) : shuffleIndices(items.length);
  }
  /** Master order minus permanently hidden photos (never empty unless the folder is), then the bookmark filter. */
  function visibleOrder(items: ImageItem[], only: boolean) {
    const p = preferences.current;
    const hidden = new Set(p.excludedPaths);
    const shown = hidden.size ? fullOrder.current.filter(i => items[i] && !hidden.has(bookmarkKey(items[i]))) : fullOrder.current;
    return selectOrder(items, shown.length ? shown : fullOrder.current, only, p.bookmarks);
  }
  function setShuffle(shuffle: boolean) {
    if (preferences.current.shuffle === shuffle) return;
    if (!setPreferences({ shuffle })) return;
    const s = live.current;
    fullOrder.current = masterOrder(s.items);
    setBookmarkedOnly(s.bookmarkedOnly);
  }
  function setPrioritizeUnseen(prioritizeUnseen: boolean) {
    if (preferences.current.prioritizeUnseen === prioritizeUnseen) return;
    if (!setPreferences({ prioritizeUnseen })) return;
    const s = live.current;
    if (!preferences.current.shuffle || !s.items.length) return;
    fullOrder.current = masterOrder(s.items);
    setBookmarkedOnly(s.bookmarkedOnly);
  }

  function setBookmarkedOnly(only: boolean) {
    const s = live.current;
    const selected = visibleOrder(s.items, only);
    const currentIndex = s.order[s.pos];
    const keep = selected.order.indexOf(currentIndex);
    const start = keep >= 0 ? keep : Math.min(s.pos, Math.max(0, selected.order.length - 1));
    const pos = findNextUsablePos(s.items, selected.order, start, 0);
    if (pos === null) {
      resetView();
      patch({ ...selected, pos: start, running: false });
    }
    else if (selected.order[pos] !== currentIndex) {
      lastTick.current = performance.now();
      resetView();
      patch({ ...selected, ...idle, pos, remaining: s.duration, classDone: false });
    } else patch({ ...selected, pos });
  }

  function excludeCurrentItem() {
    const s = live.current;
    const item = s.items[s.order[s.pos]];
    const key = item ? bookmarkKey(item) : '';
    const p = preferences.current;
    if (!key || p.excludedPaths.includes(key)) return;
    const excludedPaths = [...p.excludedPaths, key].slice(-MAX_EXCLUDED);
    const hidden = new Set(excludedPaths);
    if (!fullOrder.current.some(i => s.items[i] && !s.items[i].broken && !hidden.has(bookmarkKey(s.items[i])))) {
      notify('toast.excludeLast', undefined, 'warn');
      return;
    }
    if (!setPreferences({ excludedPaths })) return;
    setBookmarkedOnly(s.bookmarkedOnly); // the next photo slides into this position
    notify('toast.excludedLibrary');
  }
  function restorePaths(keep: (path: string) => boolean) {
    const p = preferences.current;
    const excludedPaths = p.excludedPaths.filter(keep);
    const restored = p.excludedPaths.length - excludedPaths.length;
    if (!restored || !setPreferences({ excludedPaths })) return 0;
    setBookmarkedOnly(live.current.bookmarkedOnly);
    return restored;
  }
  function restoreExcludedPath(path: string) {
    const n = restorePaths(k => k !== path);
    if (n) notify('toast.restoredExcluded', { n });
  }
  function restoreAllExcluded() {
    const items = live.current.items;
    const inFolder = new Set(items.map(bookmarkKey));
    const n = restorePaths(items.length ? k => !inFolder.has(k) : () => false);
    if (n) notify('toast.restoredExcluded', { n });
  }
  function clearSeenHistory() {
    const items = live.current.items;
    const inFolder = new Set(items.map(bookmarkKey));
    const seenHistory = items.length
      ? Object.fromEntries(Object.entries(preferences.current.seenHistory).filter(([k]) => !inFolder.has(k))) : {};
    seenMark.current = '';
    if (setPreferences({ seenHistory })) notify('toast.seenReset');
  }

  function dismissRecap() { change({ recap: null }); }
  function showRecap() {
    if (ui.current.mini || !drawn.current.entries.length) return;
    if (live.current.running) patch({ running: false, countdownLeft: null });
    change({ ...RIBBON_CLOSED, spotlightOpen: false, recap: buildRecap() });
  }
  function restartFromRecap() {
    change({ recap: null });
    if (!currentPositions().length) return;
    restartTimer();
    if (preferences.current.timerMode === 'class') showStageBanner(0);
    beginPlayback(true);
  }
  function startBookmarksFromRecap() {
    const s = live.current;
    const marks = new Set(preferences.current.bookmarks);
    if (!s.items.some(item => marks.has(bookmarkKey(item)))) {
      notify('recap.noBookmarks', undefined, 'warn');
      return;
    }
    change({ recap: null });
    setBookmarkedOnly(true);
    restartTimer();
    if (preferences.current.timerMode === 'class') showStageBanner(0);
    beginPlayback(true);
  }
  async function saveRecapCard() {
    const recap = ui.current.recap;
    if (!recap) return;
    const p = preferences.current;
    const t = (key: MessageKey, vars?: Record<string, string | number>) => text(key, vars);
    const stats = p.practiceStats;
    const now = recap.finishedAt;
    const url = renderRecapCardPng(recap, {
      title: t('recap.title'),
      subtitle: t('recap.subtitle', { time: fmtDuration(recap.totalSeconds, p.lang), count: recap.totalDrawn }),
      date: new Intl.DateTimeFormat(p.lang, { dateStyle: 'medium' }).format(now),
      streak: t('library.streakSummary', { days: computeStreakDays(stats.dailyCounts, now),
        week: computeWeekCount(stats.dailyCounts, now), total: stats.totalDrawn }),
      brand: recap.routineName,
      countCaption: t('recap.countCaption'),
    });
    if (url && await bridge.downloadDataUrl(url, `croquis-recap-${localDateKey(now)}.png`)) notify('recap.cardSaved');
    else notify('toast.error.window', undefined, 'error');
  }

  function toggleCurrentBookmark() {
    const s = live.current;
    const item = s.items[s.order[s.pos]];
    if (!item) return;
    const key = bookmarkKey(item);
    if (!key) return;
    const previous = preferences.current.bookmarks;
    const remove = previous.includes(key);
    if (!remove && previous.length >= MAX_BOOKMARKS) {
      notify('library.bookmarksCount', { n: `${MAX_BOOKMARKS}/${MAX_BOOKMARKS}` }, 'warn');
      return;
    }
    const bookmarks = remove ? previous.filter(path => path !== key) : [...previous, key];
    if (!setPreferences({ bookmarks })) return;
    if (s.bookmarkedOnly) setBookmarkedOnly(true);
    notify(remove ? 'toast.bookmarkRemoved' : 'toast.bookmarkAdded');
  }

  async function revealCurrentInExplorer() {
    const s = live.current;
    const path = s.items[s.order[s.pos]]?.path;
    if (!isNative || s.source?.ephemeral || !path) return;
    try { await bridge.revealInExplorerNative(path); }
    catch { notify('toast.error.reveal', undefined, 'error'); }
  }

  /** v5: the class editor lives inline in the ribbon's master (timer · class) popover. */
  function openSidebarToClassEditor() {
    if (!hydrated.current || ui.current.mini) return;
    setTimerMode('class');
    change({ ...RIBBON_CLOSED, spotlightOpen: false, timerPopoverOpen: true, classEditorFocusTick: ui.current.classEditorFocusTick + 1 });
  }
  /** v5 `B`: toggles the master timer · class popover (the sidebar it used to toggle is gone). */
  function toggleSidebar() {
    if (ui.current.mini) return;
    change({ ...RIBBON_CLOSED, spotlightOpen: false, timerPopoverOpen: !ui.current.timerPopoverOpen });
  }
  /** Opening one ribbon surface closes the others; closing touches only itself. */
  function setRibbonPopover(key: keyof typeof RIBBON_CLOSED, open: boolean) {
    change(open ? { ...RIBBON_CLOSED, spotlightOpen: false, [key]: true } : { [key]: false });
  }

  function windowError() { notify('toast.error.window', undefined, 'error'); }

  function queueShortcutChange(operation: () => Promise<void>, error: MessageKey) {
    shortcutQueue.current = shortcutQueue.current.then(operation).catch(() => notify(error, undefined, 'error'));
    return shortcutQueue.current;
  }

  async function applyClickThrough(enabled: boolean) {
    await bridge.setNativeClickThrough(enabled);
    nativeClickThrough.current = enabled;
    if (mountedRef.current) change({ clickThrough: enabled });
  }

  async function configureShortcuts(enabled: boolean, restoring = false) {
    if (enabled && !await shortcutListener.current) throw new Error('Shortcut listener unavailable');
    if (!enabled && ui.current.clickThrough) await applyClickThrough(false);
    const status = await bridge.syncNativeGlobalShortcuts(enabled, preferences.current.globalShortcutBindings);
    applyShortcutStatus(status);
    if (mountedRef.current) {
      if (!restoring) setPreferences({ globalShortcuts: status.enabled });
      if (status.failed.length) notify('toast.globalShortcutsPartial', { keys: status.failed.map(f => f.shortcut).join(', ') }, 'warn');
      else if (!restoring) notify(status.enabled ? 'toast.globalShortcutsOn' : 'toast.globalShortcutsOff');
    }
    return status;
  }
  function applyShortcutStatus(status: GlobalShortcutStatus) {
    shortcutStatus.current = status;
    if (mountedRef.current) {
      change({ globalShortcuts: status.enabled, globalShortcutFailures: status.failed,
        globalShortcutFailed: status.failed.map(f => f.shortcut) });
    }
  }
  /** Saves bindings; when global shortcuts are on, re-registers them and reports the first failure. */
  function applyBindings(bindings: GlobalShortcutBindings, focus?: GlobalShortcutAction): Promise<void> {
    if (!setPreferences({ globalShortcutBindings: bindings })) return Promise.resolve();
    if (!isNative || !ui.current.globalShortcuts) {
      // ux-loop #6: saved bindings do nothing until the global switch is on — say so.
      notify(isNative ? 'toast.shortcutSavedOff' : 'toast.shortcutSaved');
      return Promise.resolve();
    }
    return queueShortcutChange(async () => {
      if (!mountedRef.current) return;
      const status = await bridge.syncNativeGlobalShortcuts(true, bindings);
      applyShortcutStatus(status);
      // Never leave the window click-through without a working way back.
      if (ui.current.clickThrough && !canUnlock(status)) await applyClickThrough(false);
      const failure = status.failed.find(f => f.action === focus) ?? status.failed[0];
      if (failure) notify('toast.shortcutConflict', { shortcut: failure.shortcut }, 'warn');
      else notify('toast.shortcutSaved');
    }, 'toast.error.window');
  }
  function setGlobalShortcutBinding(action: GlobalShortcutAction, shortcut: string): Promise<void> {
    const value = shortcut.trim();
    if (!GLOBAL_SHORTCUT_ACTIONS.includes(action) || !value || value.length > 64) return Promise.resolve();
    const current = preferences.current.globalShortcutBindings;
    if (current[action] === value) return Promise.resolve();
    const clash = GLOBAL_SHORTCUT_ACTIONS.find(a => a !== action && current[a].toLowerCase() === value.toLowerCase());
    if (clash) {
      // ux-loop #5: name the action that already owns the key instead of a bare "registration failed".
      // The sheet label for extendTime carries an in-app note in parentheses — too long for a toast.
      const label = clash === 'extendTime' ? text('shortcuts.actionShort.extendTime') : text(`shortcuts.action.${clash}`);
      notify('toast.shortcutDuplicate', { shortcut: value, action: label }, 'warn');
      return Promise.resolve();
    }
    return applyBindings({ ...current, [action]: value }, action);
  }
  function applyGlobalShortcutPreset(preset: 'default' | 'expresskey'): Promise<void> {
    return applyBindings({ ...(preset === 'expresskey' ? EXPRESSKEY_GLOBAL_SHORTCUTS : DEFAULT_GLOBAL_SHORTCUTS) });
  }

  function setGlobalShortcuts(enabled: boolean, restoring = false): Promise<void> {
    if (!isNative || !hydrated.current) return Promise.resolve();
    return queueShortcutChange(async () => {
      if (!mountedRef.current || (enabled && ui.current.clickThrough)) return;
      await configureShortcuts(enabled, restoring);
    }, 'toast.error.window');
  }

  function toggleClickThrough(): Promise<void> {
    if (!ui.current.mini || miniTransitionRef.current) return Promise.resolve();
    return queueShortcutChange(async () => {
      if (!mountedRef.current || !ui.current.mini || miniTransitionRef.current) return;
      const enable = !ui.current.clickThrough;
      if (enable) {
        if (!isNative || !await shortcutListener.current) throw new Error('No native unlock listener');
        const status = canUnlock(shortcutStatus.current) ? shortcutStatus.current : await configureShortcuts(true);
        if (!canUnlock(status)) {
          throw new Error('Unlock shortcut unavailable');
        }
        if (!mountedRef.current || miniTransitionRef.current) return;
      }
      await applyClickThrough(enable);
      if (enable) notify('toast.clickThroughOn', { key: shortcutStatus.current.bindings.toggleClickThrough });
      else notify('toast.clickThroughOff');
    }, 'toast.error.clickThrough');
  }

  function globalAction(action: GlobalShortcutAction) {
    if (!shortcutStatus.current.enabled) return;
    switch (action) {
      case 'togglePlay': togglePlay(); break;
      case 'nextCard': stepCard(1); break;
      case 'prevCard': stepCard(-1); break;
      case 'toggleClickThrough': void toggleClickThrough(); break;
      case 'toggleBookmark': toggleCurrentBookmark(); break;
      case 'restartCard': restartCard(); break;
      case 'extendTime': extendTimer(30); break;
    }
  }

  async function toggleMini() {
    if (!hydrated.current || miniTransitionRef.current || pinInFlight.current) return;
    miniTransitionRef.current = true;
    try {
      await shortcutQueue.current;
      if (opacityWrite.current) await opacityWrite.current;
      if (!mountedRef.current) return;
      const p = preferences.current;
      if (ui.current.mini) {
        if (ui.current.clickThrough) await applyClickThrough(false);
        const miniBounds = await bridge.exitNativeMiniMode({ normalBounds: p.normalBounds, pinned: normalPinnedRef.current });
        if (!mountedRef.current) return;
        if (miniBounds) setPreferences({ miniBounds });
        change({ mini: false, clickThrough: false });
        notify('toast.miniOff');
      } else {
        const normalBounds = await bridge.enterNativeMiniMode({ miniBounds: p.miniBounds, pinned: true, opacity: p.miniOpacity });
        if (!mountedRef.current) return;
        if (normalBounds) setPreferences({ normalBounds });
        change({ mini: true, miniPinned: true, ...RIBBON_CLOSED, spotlightOpen: false, narrowOverlayOpen: false, zenHidden: false });
        notify('toast.miniOn');
      }
    } catch { windowError(); }
    finally { miniTransitionRef.current = false; }
  }
  function setMiniOpacity(value: number) {
    if (!hydrated.current || miniTransitionRef.current || !Number.isFinite(value)) return;
    const miniOpacity = Math.max(MIN_MINI_OPACITY, Math.min(1, value));
    if (!isNative || !ui.current.mini) {
      setPreferences({ miniOpacity });
      return;
    }
    setOpacityPreview(miniOpacity);
    // Keep only OS-confirmed values in persisted settings. A rejected preview falls back to that value.
    const apply = async () => {
      if (!mountedRef.current) return;
      try {
        await bridge.setNativeOpacity(miniOpacity);
        if (mountedRef.current) setPreferences({ miniOpacity });
      } catch { windowError(); }
    };
    const request = (opacityWrite.current ?? Promise.resolve()).then(apply);
    opacityWrite.current = request;
    void request.finally(() => {
      if (opacityWrite.current !== request) return;
      opacityWrite.current = null;
      if (mountedRef.current) setOpacityPreview(null);
    });
  }
  const pinInFlight = useRef(false);
  async function togglePinned() {
    if (!hydrated.current || miniTransitionRef.current || pinInFlight.current) return;
    pinInFlight.current = true;
    const mini = ui.current.mini;
    const pinned = !(mini ? ui.current.miniPinned : preferences.current.pinned);
    try {
      await bridge.setNativePinned(pinned);
      if (!mountedRef.current) return;
      if (mini) change({ miniPinned: pinned });
      else setPreferences({ pinned });
      notify(pinned ? 'toast.pinOn' : 'toast.pinOff');
    } catch { windowError(); }
    finally { pinInFlight.current = false; }
  }
  function toggleGray() {
    change({ gray: !ui.current.gray });
    if (ui.current.compare) notify('toast.compareGray');
  }
  function toggleCompare() {
    change({ compare: !ui.current.compare });
    notify(ui.current.compare ? 'toast.compareOn' : 'toast.compareOff');
  }
  function cycleGrid() {
    const grid = nextGrid(preferences.current.grid);
    if (!setPreferences({ grid })) return;
    notify('toast.gridChanged', { grid: text(`grid.${grid}`) });
  }
  function toggleZen() {
    change({ zen: !ui.current.zen, zenHidden: false });
    notify(ui.current.zen ? 'toast.zenOn' : 'toast.zenOff');
  }
  function restartCard() {
    const s = live.current;
    if (s.classDone) return;
    lastTick.current = performance.now();
    patch({ ...idle, remaining: s.duration, classDone: false });
  }
  function rotateBy(delta: 90 | -90) {
    const rotation = ((((ui.current.rotation + delta) % 360) + 360) % 360) as RotationDeg;
    change({ rotation, panX: 0, panY: 0 });
  }
  function keyDown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing) return;
    const u = ui.current;
    if (e.code === 'Escape') {
      if (u.spotlightOpen) change({ spotlightOpen: false });
      else if (u.shortcutsModalOpen) change({ shortcutsModalOpen: false });
      else if (u.pendingModeSwitch) change({ pendingModeSwitch: null });
      else if (u.langMenuOpen || u.timerPopoverOpen || u.libraryPopoverOpen || u.viewPopoverOpen) change(RIBBON_CLOSED);
      else if (u.recap) change({ recap: null });
      else if (u.narrowOverlayOpen) change({ narrowOverlayOpen: false });
      else if (u.zen && !u.mini) toggleZen(); // v5: Esc leaves Zen immersion
      else return;
      e.preventDefault();
      return;
    }
    // v5 Spotlight: Ctrl+K / ⌘K toggles the command bar in 0ms from anywhere (IME-safe: physical e.code).
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') {
      if (u.mini || u.shortcutsModalOpen || u.pendingModeSwitch || u.recap) return;
      e.preventDefault();
      if (!e.repeat) change({ ...RIBBON_CLOSED, spotlightOpen: !u.spotlightOpen });
      return;
    }
    if (u.spotlightOpen) return;
    const question = (e.code === 'Slash' && e.shiftKey) || e.key === '?';
    if (question && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const target = e.target instanceof HTMLElement ? e.target : null;
      const typing = target && (target.isContentEditable || target.tagName === 'TEXTAREA' ||
        (target.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes((target as HTMLInputElement).type)));
      if (!typing && !e.repeat) {
        e.preventDefault();
        change({ ...RIBBON_CLOSED, shortcutsModalOpen: !u.shortcutsModalOpen });
      }
      return;
    }
    // Dialog-like layers own the keyboard until dismissed.
    if (u.shortcutsModalOpen || u.pendingModeSwitch || u.recap) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    const anyPopoverOpen = u.langMenuOpen || u.timerPopoverOpen || u.libraryPopoverOpen || u.viewPopoverOpen;
    if (shouldIgnoreGlobalShortcut({ code: e.code, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey,
      menuOpen: anyPopoverOpen && !(e.code === 'KeyB' && u.timerPopoverOpen), target: target && { tagName: target.tagName,
        type: (target as HTMLInputElement).type, isContentEditable: target.isContentEditable } })) return;
    let action: (() => void) | undefined;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyO') action = () => void pick('folder');
    else if (e.shiftKey && e.code === 'KeyF') action = toggleFlipV;
    else action = ({
      Space: togglePlay, ArrowLeft: () => stepCard(-1), ArrowRight: () => stepCard(1), KeyR: restartCard,
      ArrowUp: () => extendTimer(15), ArrowDown: () => extendTimer(-15),
      KeyG: toggleGray, KeyV: toggleCompare, KeyF: () => change({ flip: !u.flip }), KeyH: () => change({ flip: !u.flip }), KeyO: cycleGrid,
      KeyM: () => void toggleMini(), KeyZ: toggleZen, KeyB: toggleSidebar,
      KeyS: toggleCurrentBookmark, Digit0: resetView, Numpad0: resetView,
      KeyX: excludeCurrentItem, Delete: excludeCurrentItem,
      KeyQ: () => rotateBy(-90), KeyE: () => rotateBy(90),
      Equal: () => zoomStep(1), NumpadAdd: () => zoomStep(1), Minus: () => zoomStep(-1), NumpadSubtract: () => zoomStep(-1),
      Digit1: setZoom100, Numpad1: setZoom100,
    } as Record<string, () => void>)[e.code];
    // Repeat is allowed for navigation and zoom only.
    const repeatable = e.code === 'ArrowLeft' || e.code === 'ArrowRight' || /^(Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(e.code);
    if (action) { e.preventDefault(); if (!e.repeat || repeatable) action(); }
  }
  function toggleFlipV() { change({ flipV: !ui.current.flipV }); }

  const actions = useRef({ tick, hydrate, scanNative, dropBrowser, keyDown, globalAction });
  useLayoutEffect(() => { actions.current = { tick, hydrate, scanNative, dropBrowser, keyDown, globalAction }; });
  useLayoutEffect(() => {
    document.documentElement.lang = prefs.lang;
    document.documentElement.dataset.theme = prefs.theme;
  }, [prefs.lang, prefs.theme]);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    const unlisten: (() => void)[] = [];
    const register = (result: Promise<() => void>) => {
      void result.then(fn => { if (active) unlisten.push(fn); else fn(); }).catch(() => {
        if (active) notify('toast.error.window', undefined, 'error');
      });
    };
    const syncMaximized = () => {
      void bridge.isNativeWindowMaximized().then(isMaximized => {
        if (active) change({ isMaximized });
      }).catch(() => { if (active) notify('toast.error.window', undefined, 'error'); });
    };
    if (isNative) {
      shortcutListener.current = bridge.listenGlobalShortcuts(action => {
        if (active) actions.current.globalAction(action);
      }).then(stop => {
        if (!active) { stop(); return false; }
        unlisten.push(stop);
        return true;
      }).catch(() => false);
      syncMaximized();
      register(bridge.onNativeWindowResized(syncMaximized));
      register(bridge.listenNativeFileDrop({
        onHover: dragOver => { if (active) change({ dragOver }); },
        onDrop: paths => { if (active && paths.length) void actions.current.scanNative({ kind: 'files', paths, name: '' }); },
      }));
      register(bridge.onNativeCloseRequested(prepareClose, () => {
        closePreparation.current = null;
        notify('toast.error.window', undefined, 'error');
      }));
    }
    void actions.current.hydrate(() => active);
    const onKey = (event: KeyboardEvent) => actions.current.keyDown(event);
    const onUnload = (event: BeforeUnloadEvent) => {
      if (closePreparation.current || persistenceLockedRef.current || (!dirty.current && !writing.current)) return;
      void flush();
      if (isNative) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const onHide = () => { if (document.visibilityState === 'hidden' && !closePreparation.current) void flush(); };
    let depth = 0;
    const enter = (e: DragEvent) => { e.preventDefault(); depth++; change({ dragOver: true }); };
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) change({ dragOver: false }); };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault(); depth = 0; change({ dragOver: false });
      if (e.dataTransfer) void actions.current.dropBrowser(e.dataTransfer);
    };
    if (!isNative) {
      window.addEventListener('dragenter', enter);
      window.addEventListener('dragleave', leave);
      window.addEventListener('dragover', over);
      window.addEventListener('drop', drop);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      active = false;
      mountedRef.current = false;
      if (isNative) {
        shortcutQueue.current = shortcutQueue.current.then(async () => {
          try {
            if (nativeClickThrough.current) await bridge.setNativeClickThrough(false);
          } finally {
            // The native unregistration command also releases cursor passthrough.
            if (shortcutStatus.current.enabled) shortcutStatus.current = await bridge.syncNativeGlobalShortcuts(false);
            nativeClickThrough.current = false;
          }
        }).catch(() => console.warn('Could not release native shortcut controls during teardown'));
      }
      scanSeqRef.current++;
      clearTimeout(debounce.current);
      if (!closePreparation.current) void flush();
      releaseUrls(blobUrls.current);
      blobUrls.current = [];
      unlisten.forEach(fn => fn());
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [change, flush, isNative, notify, prepareClose, ui]);

  useEffect(() => {
    if (!session.running) return;
    const id = setInterval(() => actions.current.tick(), 100);
    return () => clearInterval(id);
  }, [session.running]);

  useEffect(() => {
    if (!view.zen || view.mini || !session.items.length || view.timerPopoverOpen || view.langMenuOpen || view.narrowOverlayOpen ||
      view.libraryPopoverOpen || view.viewPopoverOpen || view.spotlightOpen) {
      if (ui.current.zenHidden) change({ zenHidden: false });
      return;
    }
    let id: ReturnType<typeof setTimeout>;
    const wake = () => {
      if (ui.current.zenHidden) change({ zenHidden: false });
      clearTimeout(id);
      id = setTimeout(() => change({ zenHidden: true }), 2200);
    };
    wake();
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(id);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [view.zen, view.mini, session.items.length, view.timerPopoverOpen, view.langMenuOpen, view.narrowOverlayOpen,
    view.libraryPopoverOpen, view.viewPopoverOpen, view.spotlightOpen, change, ui]);

  useEffect(() => { audio.setVolume(prefs.soundVolume); }, [audio, prefs.soundVolume]);
  useEffect(() => () => clearTimeout(bannerTimer.current), []);

  const statsView = useMemo(() => {
    const now = Date.now();
    const daily = prefs.practiceStats.dailyCounts;
    return { streakDays: computeStreakDays(daily, now), recent7Days: buildRecent7Days(daily, now), weekDrawnCount: computeWeekCount(daily, now) };
  }, [prefs.practiceStats]);
  const seenInCurrentFolder = useMemo(() => {
    const now = Date.now();
    return session.items.reduce((n, item) => {
      const at = prefs.seenHistory[bookmarkKey(item)];
      return n + Number(typeof at === 'number' && now - at < SEEN_WINDOW_MS);
    }, 0);
  }, [session.items, prefs.seenHistory]);
  const excludedInCurrentFolder = useMemo(() => {
    if (!prefs.excludedPaths.length) return 0;
    const hidden = new Set(prefs.excludedPaths);
    return session.items.reduce((n, item) => n + Number(hidden.has(bookmarkKey(item))), 0);
  }, [session.items, prefs.excludedPaths]);
  const prepNextItem = session.prepLeft !== null && session.prepTarget
    ? session.items[session.order[session.prepTarget.pos]] ?? null : null;

  const activeRoutine = prefs.routines[prefs.routineIndex];
  const classTotalSec = useMemo(() => routineTotal(activeRoutine), [activeRoutine]);
  const completedStages = useMemo(() => activeRoutine.steps.slice(0, session.stageIdx)
    .reduce((sec, step) => sec + step.sec * step.count, 0), [activeRoutine, session.stageIdx]);
  const classElapsed = session.classDone ? classTotalSec : completedStages +
    session.stageDone * session.duration + Math.max(0, session.duration - session.remaining);
  const isClassActive = prefs.timerMode === 'class' && !session.classDone && session.items.length > 0 &&
    (session.running || classElapsed > 0 || session.stageDone > 0 || session.stageIdx > 0 || session.prepLeft !== null);
  const registerBrowserPickers = useCallback((pickers: typeof browserPickers.current) => { browserPickers.current = pickers; }, []);
  const displaySource = useMemo(() => session.source?.kind === 'files' && session.source.paths.length >= 1
    ? { ...session.source, name: translate(prefs.lang, 'library.filesLabel', { n: session.source.paths.length }, view.pseudoLocale) }
    : session.source, [session.source, prefs.lang, view.pseudoLocale]);
  const displayRecent = useMemo(() => prefs.recentFolders.map(r => r.kind === 'files' && r.paths.length >= 1
    ? { ...r, name: translate(prefs.lang, 'library.filesLabel', { n: r.paths.length }, view.pseudoLocale) } : r),
    [prefs.recentFolders, prefs.lang, view.pseudoLocale]);
  function resetView() { change(originalView); }

  function viewExtent() {
    const frame = document.querySelector<HTMLElement>('.stage .frame');
    return { width: frame?.clientWidth || window.innerWidth, height: frame?.clientHeight || window.innerHeight };
  }

  function setPan(x: number, y: number) {
    const { width, height } = viewExtent();
    const pan = clampPan(x, y, ui.current.zoom, width, height);
    if (pan.x !== ui.current.panX || pan.y !== ui.current.panY) change({ panX: pan.x, panY: pan.y });
  }

  function zoomAt(pct: number, normX = 0, normY = 0) {
    const previous = ui.current;
    // Free 50–800% (wheel/pen are multiplicative); within ±2% of fit it snaps to exactly 100%.
    const rounded = Math.round(pct * 10) / 10;
    const zoom = clampZoom(Math.abs(rounded - 100) < 2 ? 100 : rounded);
    if (zoom === previous.zoom) return;
    const ratio = zoom / previous.zoom;
    const { width, height } = viewExtent();
    const anchor = (v: number) => Number.isFinite(v) ? Math.max(-0.5, Math.min(0.5, v)) : 0;
    // Keep the image point under the cursor fixed as its distance from center is scaled.
    const pan = clampPan(previous.panX * ratio + anchor(normX) * width * (1 - ratio),
      previous.panY * ratio + anchor(normY) * height * (1 - ratio), zoom, width, height);
    change({ zoom, panX: pan.x, panY: pan.y });
  }
  function setZoom(pct: number) { zoomAt(pct); }
  function wheelZoomAt(deltaY: number, normX = 0, normY = 0) {
    if (!deltaY || !Number.isFinite(deltaY)) return;
    // ~×1.16 per mouse notch (deltaY≈100); trackpads and pens get proportionally finer steps.
    const factor = Math.min(2, Math.max(0.5, Math.exp(-deltaY * 0.0015)));
    zoomAt(ui.current.zoom * factor, normX, normY);
  }
  function zoomStep(dir: 1 | -1) { zoomAt(stepZoom(ui.current.zoom, dir)); }
  /** "Actual size": one image pixel per screen pixel, relative to the fit size (100%). */
  function setZoom100() {
    const frame = document.querySelector<HTMLElement>('.stage .frame');
    const img = frame?.querySelector<HTMLImageElement>('img');
    const fitW = frame?.clientWidth ?? 0;
    const natural = img?.naturalWidth ?? 0;
    const sideways = ui.current.rotation === 90 || ui.current.rotation === 270;
    const naturalW = sideways ? img?.naturalHeight ?? 0 : natural;
    const pct = fitW > 0 && naturalW > 0 ? (naturalW / fitW) * 100 : 100;
    change({ panX: 0, panY: 0 });
    zoomAt(clampZoom(pct));
  }

  useLayoutEffect(() => {
    const frame = document.querySelector<HTMLElement>('.stage .frame');
    if (!frame || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const v = ui.current;
      const pan = clampPan(v.panX, v.panY, v.zoom, frame.clientWidth, frame.clientHeight);
      if (pan.x !== v.panX || pan.y !== v.panY) change({ panX: pan.x, panY: pan.y });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [currentItem, view.mini, change, ui]);

  function setSoundMode(soundMode: SoundMode) {
    const alertSound = soundMode === 'off' ? preferences.current.alertSound : soundMode === 'full';
    if (setPreferences({ soundMode, muted: soundMode === 'off', alertSound }) && soundMode !== 'off') audio.unlock();
  }

  const {
    countdownLeft, prepLeft, prepTarget: _prepTarget, ...sessionView
  } = session;
  void _prepTarget;

  return {
    ...prefs, ...sessionView, ...view, activeRoutine, currentItem, source: displaySource, recentFolders: displayRecent,
    usableCount, hasItems: session.items.length > 0,
    classElapsed, classTotalSec, isNative, pinned: view.mini ? view.miniPinned : prefs.pinned,
    setLang: lang => setPreferences({ lang }), toggleTheme: () => setPreferences({ theme: preferences.current.theme === 'dark' ? 'light' : 'dark' }),
    setSidebarOpen: sidebarOpen => setPreferences({ sidebarOpen }), toggleSidebar, toggleMini, togglePinned,
    setGlobalShortcuts, toggleClickThrough, openSidebarToClassEditor,
    setBookmarkedOnly, toggleCurrentBookmark, revealCurrentInExplorer, sessionBookmarkCount,
    currentBookmarked: Boolean(currentItem && bookmarkSet.has(bookmarkKey(currentItem))),
    miniOpacity: opacityPreview ?? prefs.miniOpacity, setMiniOpacity,
    toggleMiniFrameless: () => setPreferences({ miniFrameless: !preferences.current.miniFrameless }),
    toggleZen, minimizeWindow: () => void bridge.minimizeNativeWindow().catch(windowError),
    toggleMaximizeWindow: () => void bridge.toggleMaximizeNativeWindow().catch(windowError),
    closeWindow: () => {
      if (!isNative) return;
      void prepareClose().then(bridge.closeNativeWindow).catch(() => {
        closePreparation.current = null;
        windowError();
      });
    },
    setIncludeSubfolders: includeSubfolders => {
      if (preferences.current.includeSubfolders === includeSubfolders) return;
      if (!setPreferences({ includeSubfolders })) return;
      const pending = pendingScan.current;
      if (pending && pending.seq === scanSeqRef.current) void scanNative(pending.chosen, pending.restoring);
      else if (live.current.source) void rescanCurrent();
    },
    setShuffle, dismissIssues: () => patch({ issues: null }), rescanCurrent,
    pickFolder: () => pick('folder'), pickFiles: () => pick('files'),
    openRecent: async folder => { if (isNative) await scanNative(folder); else await pick(folder.kind); },
    removeFailedRestore: () => {
      const failed = preferences.current.lastSource;
      if (!failed || !live.current.failedRestorePath) return;
      scanSeqRef.current++;
      setPreferences({ lastSource: null, recentFolders: preferences.current.recentFolders.filter(r => !sameSource(r, failed)) });
      patch({ failedRestorePath: null, emptyVariant: 'idle', scanning: false });
    },
    lastSelection: view.lastSelection, lastSelectionCount: view.lastSelection?.count ?? 0,
    reselectLast: () => pick(ui.current.lastSelection?.kind ?? 'files'),
    handleBrowserFolderInput: files => browserInput(files, 'folder'),
    handleBrowserFilesInput: files => browserInput(files, 'files'), registerBrowserPickers,
    setTimerMode, togglePlay, stepCard, jumpToOrderPos, restartCard, setDuration, selectRoutine, startClass, editStep, addStep, removeStep,
    resetRoutine: () => {
      const p = preferences.current;
      const defaults = cloneRoutines();
      if (!replaceRoutine(defaults.find(r => r.id === p.routines[p.routineIndex].id) ?? defaults[0])) return;
      if (p.timerMode === 'class') restartTimer();
    },
    setAutoAdvance: autoAdvance => setPreferences({ autoAdvance }),
    // v3 toggles map onto the v4 sound mode.
    setAlertSound: alertSound => { if (!preferences.current.muted) setSoundMode(alertSound ? 'full' : 'transition');
      else setPreferences({ alertSound }); },
    setMuted: muted => setSoundMode(muted ? 'off' : preferences.current.alertSound ? 'full' : 'transition'),
    toggleGray, toggleCompare, setValueMode: valueMode => setPreferences({ valueMode }),
    toggleFlip: () => change({ flip: !ui.current.flip }), setGrid: grid => setPreferences({ grid }), cycleGrid,
    setZoom, setPan, resetView, wheelZoomAt, wheelZoom: wheelZoomAt, markCurrentBroken,
    toast: notice && { id: notice.id, text: text(notice.key, notice.vars), tone: notice.tone },
    persistenceWarning: warning && text(warning),
    setTimerPopoverOpen: open => setRibbonPopover('timerPopoverOpen', open),
    setLangMenuOpen: open => setRibbonPopover('langMenuOpen', open),
    setNarrowOverlayOpen: narrowOverlayOpen => change({ narrowOverlayOpen }),
    setLibraryPopoverOpen: open => setRibbonPopover('libraryPopoverOpen', open),
    setViewPopoverOpen: open => setRibbonPopover('viewPopoverOpen', open),
    setSpotlightOpen: spotlightOpen => change(spotlightOpen ? { ...RIBBON_CLOSED, spotlightOpen } : { spotlightOpen }),
    closeRibbonPopovers: () => change({ ...RIBBON_CLOSED, spotlightOpen: false }),
    sessionDrawnCount: drawn.current.entries.length, showRecap,

    // ---- v4 ----
    setPrioritizeUnseen, seenInCurrentFolder, clearSeenHistory,
    excludedInCurrentFolder, excludeCurrentItem, restoreExcludedPath, restoreAllExcluded,
    dismissRecap, restartFromRecap, startBookmarksFromRecap, saveRecapCard, ...statsView,
    setPrepSeconds: prepSeconds => setPreferences({ prepSeconds }),
    prepRemaining: prepLeft, prepNextItem, skipPrep: () => { if (live.current.prepLeft !== null) finishPrep(); },
    setStartCountdownEnabled: startCountdownEnabled => setPreferences({ startCountdownEnabled }),
    startCountdown: countdownLeft === null ? null : Math.max(1, Math.ceil(countdownLeft)), skipStartCountdown,
    extendTimer, setSoundMode,
    setSoundVolume: v => { if (Number.isFinite(v)) setPreferences({ soundVolume: Math.max(0, Math.min(1, v)) }); },
    previewSound: () => {
      const mode = preferences.current.soundMode;
      audio.setVolume(preferences.current.soundVolume);
      audio.preview(mode === 'off' ? 'full' : mode);
    },
    toggleFlipV, rotateBy, zoomStep, setZoom100,
    setToneThreshold: v => { if (Number.isFinite(v)) setPreferences({ toneThreshold: Math.max(0.2, Math.min(0.8, v)) }); },
    setGridColor: gridColor => setPreferences({ gridColor }),
    setZenTimerMode: zenTimerMode => setPreferences({ zenTimerMode }),
    setAutoCollapseOnPlay: autoCollapseOnPlay => setPreferences({ autoCollapseOnPlay }),
    setDoubleClickPlay: doubleClickPlay => setPreferences({ doubleClickPlay }),
    setGlobalShortcutBinding, applyGlobalShortcutPreset,
    setShortcutsModalOpen: shortcutsModalOpen => change({ shortcutsModalOpen, ...(shortcutsModalOpen ? { ...RIBBON_CLOSED, spotlightOpen: false } : {}) }),
    isClassActive, confirmModeSwitch, cancelModeSwitch: () => change({ pendingModeSwitch: null }), cycleMiniPreset,
  };
}

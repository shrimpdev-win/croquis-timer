export type Lang = 'ko' | 'en' | 'ja' | 'zh';
export type ThemeMode = 'dark' | 'light';
export type TimerMode = 'single' | 'class';
export type GridId = 'off' | 'thirds' | 'cross' | 'eight' | 'golden';
export type ValueMode = 'gray' | '2tone' | '3tone' | '5tone';
export type GridColor = 'white' | 'dark' | 'accent' | 'auto';
export type RotationDeg = 0 | 90 | 180 | 270;
export type SoundMode = 'off' | 'transition' | 'full';
export type ZenTimerMode = 'none' | 'bar' | 'bar_clock';
export type PrepSeconds = 0 | 3 | 5 | 10;
export type SourceKind = 'folder' | 'files';

export type GlobalShortcutAction =
  | 'togglePlay'
  | 'prevCard'
  | 'nextCard'
  | 'toggleClickThrough'
  | 'toggleBookmark'
  | 'restartCard'
  | 'extendTime';

export type GlobalShortcutBindings = Record<GlobalShortcutAction, string>;

export const GLOBAL_SHORTCUT_ACTIONS: ReadonlyArray<GlobalShortcutAction> = [
  'togglePlay', 'prevCard', 'nextCard', 'toggleClickThrough', 'toggleBookmark', 'restartCard', 'extendTime',
];

/** Photoshop / Clip Studio-safe defaults. */
export const DEFAULT_GLOBAL_SHORTCUTS: GlobalShortcutBindings = {
  togglePlay: 'Ctrl+Shift+F9',
  prevCard: 'Ctrl+Shift+F10',
  nextCard: 'Ctrl+Shift+F11',
  toggleClickThrough: 'Ctrl+Shift+F12',
  toggleBookmark: 'Ctrl+Shift+S',
  restartCard: 'Ctrl+Shift+R',
  extendTime: 'Ctrl+Shift+Up',
};

/** Tablet ExpressKey preset: F13–F19 never collide with painting apps. */
export const EXPRESSKEY_GLOBAL_SHORTCUTS: GlobalShortcutBindings = {
  togglePlay: 'F13',
  prevCard: 'F14',
  nextCard: 'F15',
  toggleClickThrough: 'F16',
  toggleBookmark: 'F17',
  restartCard: 'F18',
  extendTime: 'F19',
};

export interface GlobalShortcutFailure {
  action: GlobalShortcutAction;
  shortcut: string;
  reason: string;
}

export interface GlobalShortcutStatus {
  enabled: boolean;
  registered: GlobalShortcutAction[];
  failed: GlobalShortcutFailure[];
  bindings: GlobalShortcutBindings;
}

export interface SessionDrawnEntry {
  path: string;
  name: string;
  url?: string;
  stageIdx: number;
  bookmarked: boolean;
}

export interface SessionRecap {
  finishedAt: number;
  mode: TimerMode;
  routineName: string;
  totalDrawn: number;
  totalSeconds: number;
  stageBreakdown: Array<{ label: string; colorIdx: number; count: number; sec: number }>;
  entries: SessionDrawnEntry[];
}

export interface PracticeStats {
  totalDrawn: number;
  /** YYYY-MM-DD (local time zone) -> images drawn that day */
  dailyCounts: Record<string, number>;
}
export type EmptyVariant = 'idle' | 'restoring' | 'scanning' | 'noImages' | 'restoreFailed';

export interface ImageItem {
  name: string;
  path: string;
  rel: string;
  url?: string;
  broken?: boolean;
}

export interface ScanResult {
  sourceKind: SourceKind;
  sourcePaths: string[];
  folderName: string;
  folderPath: string;
  images: ImageItem[];
  unsupportedCount: number;
  unsupportedExts: string[];
  corruptCount: number;
  unreadableDirs: number;
}

export interface PersistedSource {
  kind: SourceKind;
  name: string;
  paths: string[];
}

export interface FolderSource {
  kind: SourceKind;
  name: string;
  path: string;
  paths: string[];
  count: number;
  /** Browser selections must be picked again. */
  ephemeral?: boolean;
}

/** ux-loop #13 — a browser selection that cannot be restored after reload (blob URLs die with the page). */
export interface LastSelection {
  kind: SourceKind;
  /** Folder name for a folder pick; empty for picked files. */
  name: string;
  count: number;
}

export interface RecentFolder {
  kind: SourceKind;
  name: string;
  paths: string[];
  count: number;
  lastOpened: number;
}

export interface SkipIssues {
  unsupported: number;
  exts: string[];
  corrupt: number;
  unreadableDirs: number;
}

export interface ClassStep {
  label: string;
  /** Built-in labels contain translation keys. */
  isDefaultKey?: boolean;
  sec: number;
  count: number;
}

export interface ClassRoutine {
  id: string;
  name: string;
  isDefaultKey?: boolean;
  steps: ClassStep[];
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  maximized?: boolean;
}

export interface PersistedSettings {
  version: 2;
  globalShortcuts: boolean;
  bookmarks: string[];
  lang: Lang;
  theme: ThemeMode;
  sidebarOpen: boolean;
  lastSource: PersistedSource | null;
  recentFolders: RecentFolder[];
  includeSubfolders: boolean;
  shuffle: boolean;
  autoAdvance: boolean;
  alertSound: boolean;
  muted: boolean;
  timerMode: TimerMode;
  duration: number;
  routines: ClassRoutine[];
  routineIndex: number;
  grid: GridId;
  valueMode: ValueMode;
  pinned: boolean;
  miniOpacity: number;
  miniFrameless: boolean;
  normalBounds: WindowBounds | null;
  miniBounds: WindowBounds | null;
  // v4 — every field below is decoded with a safe default, so v2 files load unchanged.
  globalShortcutBindings: GlobalShortcutBindings;
  /** Replaces alertSound/muted (kept in sync for older readers). */
  soundMode: SoundMode;
  soundVolume: number;
  prepSeconds: PrepSeconds;
  startCountdownEnabled: boolean;
  autoCollapseOnPlay: boolean;
  zenTimerMode: ZenTimerMode;
  prioritizeUnseen: boolean;
  /** path -> last seen timestamp (30 days, at most 5,000 entries) */
  seenHistory: Record<string, number>;
  /** Permanently hidden paths (at most 2,000) */
  excludedPaths: string[];
  practiceStats: PracticeStats;
  /** 0.2..0.8 — shifts the 2/3/5-tone value boundaries */
  toneThreshold: number;
  gridColor: GridColor;
  doubleClickPlay: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'warn' | 'error';
}

export interface LoadSettingsResult {
  status: 'ok' | 'missing' | 'corrupt' | 'error';
  data: string | null;
  revision: number | null;
  errorCode?: string | null;
}

export interface SaveSettingsResult {
  revision: number;
  conflict: boolean;
}

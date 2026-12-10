import type { ClassRoutine, ClassStep, GlobalShortcutBindings, GridColor, GridId, ImageItem, Lang, PersistedSettings, PersistedSource,
  PracticeStats, PrepSeconds, RecentFolder, SessionRecap, SoundMode, WindowBounds, ZenTimerMode } from '../types/croquis';
import { DEFAULT_GLOBAL_SHORTCUTS, GLOBAL_SHORTCUT_ACTIONS } from '../types/croquis';

import { fmtClock, fmtDuration, fmtTotal } from '../i18n/format';

export interface TimerPreset {
  sec: number;
  label: string;
  sub: string;
}

export interface GridDef {
  id: GridId;
  label: string;
  short: string;
}

export const PRESETS: TimerPreset[] = [
  { sec: 30, label: '30초', sub: '제스처' },
  { sec: 60, label: '1분', sub: '속사' },
  { sec: 120, label: '2분', sub: '형태' },
  { sec: 300, label: '5분', sub: '정밀' },
];

export const GRIDS: GridDef[] = [
  { id: 'off', label: '끄기', short: '그리드' },
  { id: 'thirds', label: '3×3', short: '3×3' },
  { id: 'cross', label: '중심 십자', short: '십자' },
  { id: 'eight', label: '8등신', short: '8등신' },
  { id: 'golden', label: '황금비', short: '황금비' },
];

export const STAGE_COLORS = [
  '#FF7A59',
  '#FFB547',
  '#2FBF9B',
  '#8B7CF6',
  '#4EA3F5',
  '#F0609E',
];

export const ROUTINE_TEMPLATES: ClassRoutine[] = [
  {
    id: 'standard',
    isDefaultKey: true,
    name: 'routine.standard',
    steps: [
      { label: 'routine.step.warmup', isDefaultKey: true, sec: 30, count: 6 },
      { label: 'routine.step.quick', isDefaultKey: true, sec: 60, count: 6 },
      { label: 'routine.step.form', isDefaultKey: true, sec: 120, count: 4 },
      { label: 'routine.step.detail', isDefaultKey: true, sec: 300, count: 2 },
    ],
  },
  {
    id: 'warmup',
    isDefaultKey: true,
    name: 'routine.warmup',
    steps: [
      { label: 'routine.step.warmup', isDefaultKey: true, sec: 30, count: 10 },
      { label: 'routine.step.gesture', isDefaultKey: true, sec: 60, count: 5 },
    ],
  },
];

export function cloneRoutines(list: ClassRoutine[] = ROUTINE_TEMPLATES): ClassRoutine[] {
  return JSON.parse(JSON.stringify(list)) as ClassRoutine[];
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  version: 2,
  globalShortcuts: false,
  bookmarks: [],
  lang: 'en',
  sidebarOpen: true,
  theme: 'dark',
  lastSource: null,
  recentFolders: [],
  includeSubfolders: true,
  shuffle: true,
  autoAdvance: true,
  alertSound: true,
  muted: false,
  timerMode: 'single',
  duration: 60,
  routines: cloneRoutines(),
  routineIndex: 0,
  grid: 'off',
  valueMode: 'gray',
  pinned: false,
  miniOpacity: 0.92,
  miniFrameless: false,
  normalBounds: null,
  miniBounds: null,
  globalShortcutBindings: { ...DEFAULT_GLOBAL_SHORTCUTS },
  soundMode: 'full',
  soundVolume: 0.7,
  prepSeconds: 0,
  startCountdownEnabled: false,
  autoCollapseOnPlay: false,
  zenTimerMode: 'bar',
  prioritizeUnseen: true,
  seenHistory: {},
  excludedPaths: [],
  practiceStats: { totalDrawn: 0, dailyCounts: {} },
  toneThreshold: 0.5,
  gridColor: 'white',
  doubleClickPlay: true,
};

/** Widest window that still auto-hides the sidebar on play by default (ux-loop #16). */
export const AUTO_COLLAPSE_MAX_WIDTH = 1366;

/**
 * ux-loop #12/#16 — defaults that apply only on the very first run (no saved settings).
 * `prefersDark` null = the OS states no preference, so the built-in dark theme stays.
 */
export function firstRunDefaults(env: { prefersDark: boolean | null; width: number }): Partial<PersistedSettings> {
  const defaults: Partial<PersistedSettings> = {};
  if (env.prefersDark !== null) defaults.theme = env.prefersDark ? 'dark' : 'light';
  if (env.width > 0 && env.width <= AUTO_COLLAPSE_MAX_WIDTH) defaults.autoCollapseOnPlay = true;
  return defaults;
}

export const MIN_MINI_OPACITY = 0.2;
export const ZOOM_MIN = 50;
export const ZOOM_MAX = 800;
export const ZOOM_STEP = 1.25;
export const PREP_OPTIONS: ReadonlyArray<PrepSeconds> = [0, 3, 5, 10];
export const SEEN_WINDOW_MS = 7 * 86_400_000;
export const SEEN_RETENTION_MS = 30 * 86_400_000;
export const MAX_SEEN_HISTORY = 5000;
export const MAX_EXCLUDED = 2000;

export const fmtTime = fmtClock;

export const MAX_BOOKMARKS = 500;

export function defaultPersistedSettings(): PersistedSettings {
  return { ...DEFAULT_SETTINGS, routines: cloneRoutines(), recentFolders: [], bookmarks: [],
    globalShortcutBindings: { ...DEFAULT_GLOBAL_SHORTCUTS }, seenHistory: {}, excludedPaths: [],
    practiceStats: { totalDrawn: 0, dailyCounts: {} } };
}

/** 50–800%, where 100% is "fit to canvas". */
export function clampZoom(pct: number): number {
  return Number.isFinite(pct) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pct)) : 100;
}

/**
 * Multiplicative zoom step (×1.25 / ÷1.25). Crossing 100% snaps to exactly 100%
 * so the fit size is always one key press away.
 */
export function stepZoom(current: number, dir: 1 | -1, factor = ZOOM_STEP): number {
  const cur = clampZoom(current);
  const raw = dir > 0 ? cur * factor : cur / factor;
  if ((cur < 100 && raw > 100) || (cur > 100 && raw < 100) || Math.abs(raw - 100) < 3) return 100;
  return clampZoom(Math.round(raw));
}

export function clampPan(panX: number, panY: number, zoom: number, viewW: number, viewH: number) {
  // Below 100% the image is smaller than the canvas: keep it centred.
  const overflow = Math.max(0, (clampZoom(zoom) / 100 - 1) / 2);
  const limit = (offset: number, extent: number) => {
    if (!Number.isFinite(offset) || !Number.isFinite(extent) || extent <= 0 || !overflow) return 0;
    const max = extent * overflow;
    return Math.min(max, Math.max(-max, offset));
  };
  return { x: limit(panX, viewW), y: limit(panY, viewH) };
}

export function durLabel(sec: number, lang: Lang = 'ko'): string {
  return fmtDuration(sec, lang);
}

export function totalLabel(sec: number, lang: Lang = 'ko'): string {
  return fmtTotal(sec, lang);
}

export function routineTotal(r: ClassRoutine): number {
  return r.steps.reduce((acc, st) => acc + st.sec * st.count, 0);
}

export function routineCards(r: ClassRoutine): number {
  return r.steps.reduce((acc, st) => acc + st.count, 0);
}

export function routineSummary(r: ClassRoutine, lang: Lang = 'ko'): string {
  return r.steps.map((st) => `${durLabel(st.sec, lang)}×${st.count}`).join(' → ');
}

export function clampDuration(sec: number): number {
  return Math.max(5, Math.min(5999, Math.round(sec) || 5));
}

export function shuffleIndices(count: number, seed?: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  let state = seed ?? ((Date.now() % 2147483646) + 1);
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fisherYates(arr: number[], seed?: number): number[] {
  if (!arr.length) return arr;
  const shuffled = shuffleIndices(arr.length, seed);
  return shuffled.map(i => arr[i]);
}

/**
 * Unseen-first shuffle: photos without a `seenHistory` entry in the last 7 days come first,
 * recently seen ones after. Each group is shuffled on its own.
 */
export function orderIndicesWithUnseen(
  keys: string[],
  seenHistory: Record<string, number>,
  now = Date.now(),
  seed?: number
): number[] {
  const unseen: number[] = [];
  const seen: number[] = [];
  keys.forEach((key, i) => {
    const at = seenHistory[key];
    (typeof at === 'number' && now - at < SEEN_WINDOW_MS && now - at >= -86_400_000 ? seen : unseen).push(i);
  });
  return [...fisherYates(unseen, seed), ...fisherYates(seen, seed === undefined ? undefined : seed + 1)];
}

/** Drop entries older than 30 days and keep the newest 5,000. */
export function pruneSeenHistory(history: Record<string, number>, now = Date.now()): Record<string, number> {
  const rows = Object.entries(history).filter(([k, t]) => k && Number.isFinite(t) && now - t < SEEN_RETENTION_MS);
  if (rows.length > MAX_SEEN_HISTORY) rows.sort((a, b) => b[1] - a[1]).length = MAX_SEEN_HISTORY;
  return Object.fromEntries(rows);
}

// ---------- Local practice statistics (no network, local time zone) ----------

const pad2 = (n: number) => String(n).padStart(2, '0');

export function localDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function shiftDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setHours(12, 0, 0, 0); // noon avoids DST edges
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Consecutive days with at least one drawing. A streak stays alive until today ends. */
export function computeStreakDays(dailyCounts: Record<string, number>, now = Date.now()): number {
  let cursor = (dailyCounts[localDateKey(now)] ?? 0) > 0 ? now : shiftDays(now, -1);
  let days = 0;
  while ((dailyCounts[localDateKey(cursor)] ?? 0) > 0 && days < 3660) {
    days++;
    cursor = shiftDays(cursor, -1);
  }
  return days;
}

/** Oldest → today, always 7 entries. */
export function buildRecent7Days(dailyCounts: Record<string, number>, now = Date.now()): Array<{ date: string; count: number }> {
  return Array.from({ length: 7 }, (_, i) => {
    const date = localDateKey(shiftDays(now, i - 6));
    return { date, count: dailyCounts[date] ?? 0 };
  });
}

/** Images drawn since Monday of the current local week. */
export function computeWeekCount(dailyCounts: Record<string, number>, now = Date.now()): number {
  const sinceMonday = (new Date(now).getDay() + 6) % 7;
  let total = 0;
  for (let i = 0; i <= sinceMonday; i++) total += dailyCounts[localDateKey(shiftDays(now, -i))] ?? 0;
  return total;
}

/** Adds drawn images to today's bucket; keeps about 13 months of daily history. */
export function recordPractice(stats: PracticeStats, count = 1, now = Date.now()): PracticeStats {
  const today = localDateKey(now);
  const cutoff = localDateKey(shiftDays(now, -400));
  const dailyCounts: Record<string, number> = {};
  for (const [date, n] of Object.entries(stats.dailyCounts)) if (date >= cutoff) dailyCounts[date] = n;
  dailyCounts[today] = (dailyCounts[today] ?? 0) + count;
  return { totalDrawn: stats.totalDrawn + count, dailyCounts };
}

export function nextGrid(current: GridId): GridId {
  const idx = GRIDS.findIndex((g) => g.id === current);
  return GRIDS[(idx + 1) % GRIDS.length].id;
}

export function gridLabel(id: GridId): string {
  return GRIDS.find((g) => g.id === id)?.label ?? '끄기';
}

export function gridShort(id: GridId): string {
  return GRIDS.find((g) => g.id === id)?.short ?? '그리드';
}

export function computeFitSize(
  boxW: number,
  boxH: number,
  imgW: number,
  imgH: number,
  compare: boolean,
  gap: number
): { width: number; height: number } {
  if (boxW <= 0 || boxH <= 0) return { width: 0, height: 0 };
  const nw = imgW > 0 ? imgW : 600;
  const nh = imgH > 0 ? imgH : 800;
  const cols = compare ? 2 : 1;
  const totalGap = compare ? gap : 0;
  const scale = Math.min((boxW - totalGap) / cols / nw, boxH / nh);
  return {
    width: Math.max(1, Math.floor(nw * scale)),
    height: Math.max(1, Math.floor(nh * scale)),
  };
}

/**
 * Find the next non-broken card position in `order`.
 * Returns `null` when there are no usable (non-broken) items left, preventing infinite skip loops.
 */
export function findNextUsablePos(
  items: Pick<ImageItem, 'broken'>[],
  order: number[],
  currentPos: number,
  delta: number
): number | null {
  const len = order.length;
  if (len === 0 || items.length === 0) return null;
  const step = delta >= 0 ? 1 : -1;
  let candidatePos = (((currentPos + delta) % len) + len) % len;
  for (let tries = 0; tries < len; tries++) {
    const item = items[order[candidatePos]];
    if (item && !item.broken) return candidatePos;
    candidatePos = (((candidatePos + step) % len) + len) % len;
  }
  return null;
}

export interface ClassAdvanceResult {
  kind: 'next-card' | 'next-stage' | 'complete';
  stageIdx: number;
  stageDone: number;
  durationSec: number;
}

/**
 * Compute the next state when a card timer reaches 0 in Class Routine mode.
 * Safely clamps out-of-bounds `stageIdx` (e.g. after deleting routine steps).
 */
export function advanceClassProgress(
  routine: ClassRoutine,
  stageIdx: number,
  stageDone: number
): ClassAdvanceResult {
  const steps = routine.steps;
  if (!steps.length) {
    return { kind: 'complete', stageIdx: 0, stageDone: 0, durationSec: 0 };
  }
  const safeIdx = Math.max(0, Math.min(stageIdx, steps.length - 1));
  const curStep = steps[safeIdx];
  const nextDone = stageDone + 1;

  if (nextDone >= curStep.count) {
    if (safeIdx < steps.length - 1) {
      const nextStage = safeIdx + 1;
      return {
        kind: 'next-stage',
        stageIdx: nextStage,
        stageDone: 0,
        durationSec: steps[nextStage].sec,
      };
    }
    return {
      kind: 'complete',
      stageIdx: safeIdx,
      stageDone: Math.max(0, curStep.count - 1),
      durationSec: 0,
    };
  }

  return {
    kind: 'next-card',
    stageIdx: safeIdx,
    stageDone: nextDone,
    durationSec: curStep.sec,
  };
}

export interface ShortcutTargetInfo {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
}

/**
 * Determine whether a global keyboard shortcut should be ignored based on the focused element,
 * key code, modifier keys, IME composition.
 */
export function shouldIgnoreGlobalShortcut(opts: {
  target: ShortcutTargetInfo | null;
  code: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  isComposing?: boolean;
  menuOpen?: boolean;
}): boolean {
  if (opts.code === 'Escape') return false;
  if (opts.isComposing || opts.altKey || opts.menuOpen) return true;
  if ((opts.ctrlKey || opts.metaKey) && opts.code !== 'KeyO') return true;

  const t = opts.target;
  if (!t) return false;
  const tag = (t.tagName || '').toUpperCase();
  const type = (t.type || '').toLowerCase();

  if (tag === 'BUTTON' && opts.code === 'Space') return true;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable) {
    return true;
  }
  if (tag === 'INPUT') {
    if (!['checkbox', 'radio', 'range', 'button'].includes(type)) {
      return true;
    }
    if (type === 'range' && (opts.code.startsWith('Arrow') || opts.code === 'Space')) {
      return true;
    }
    if ((type === 'checkbox' || type === 'radio') && opts.code === 'Space') {
      return true;
    }
  }
  return false;
}

export type SoundCue = 'tick' | 'tickAccent' | 'card' | 'stage' | 'complete';

/** Which cues a sound mode lets through. `tick*` = counting, the rest = transitions. */
export function soundCueAllowed(cue: SoundCue, mode: SoundMode): boolean {
  if (mode === 'off') return false;
  if (mode === 'full') return true;
  return cue !== 'tick';
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, G4: 392 };

/**
 * Four synthesized cues (no audio files, works offline):
 * ① wood-block tick (5…1 s count) ② soft bell + paper swish (card change)
 * ③ rising two-note (stage change) ④ C5-E5-G5 chime (session complete).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.7;

  unlock(): void {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  setVolume(v: number): void {
    this.volume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.7;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.01);
  }

  getVolume(): number {
    return this.volume;
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.master || ctx.state !== 'running' || this.volume <= 0) return null;
    return { ctx, out: this.master };
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise && this.noise.sampleRate === ctx.sampleRate) return this.noise;
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    this.noise = buf;
    return buf;
  }

  private tone(ctx: AudioContext, out: AudioNode, opts: {
    freq: number; at: number; attack?: number; decay: number; peak: number; type?: OscillatorType; detune?: number;
  }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.value = opts.freq;
    if (opts.detune) osc.detune.value = opts.detune;
    const attack = opts.attack ?? 0.005;
    gain.gain.setValueAtTime(0.0001, opts.at);
    gain.gain.exponentialRampToValueAtTime(opts.peak, opts.at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.at + attack + opts.decay);
    osc.connect(gain).connect(out);
    osc.start(opts.at);
    osc.stop(opts.at + attack + opts.decay + 0.05);
  }

  private noiseBurst(ctx: AudioContext, out: AudioNode, opts: {
    at: number; dur: number; peak: number; type: BiquadFilterType; freq: number; q?: number; sweepTo?: number;
  }) {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.frequency.setValueAtTime(opts.freq, opts.at);
    if (opts.sweepTo) filter.frequency.exponentialRampToValueAtTime(opts.sweepTo, opts.at + opts.dur);
    filter.Q.value = opts.q ?? 1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, opts.at);
    gain.gain.exponentialRampToValueAtTime(opts.peak, opts.at + Math.min(0.01, opts.dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.dur);
    src.connect(filter).connect(gain).connect(out);
    src.start(opts.at);
    src.stop(opts.at + opts.dur + 0.02);
  }

  /** ① Wood block: band-passed click + fast-decaying triangle body. */
  private woodblock(ctx: AudioContext, out: AudioNode, at: number, accent: boolean) {
    const f = accent ? 1480 : 1100;
    this.noiseBurst(ctx, out, { at, dur: 0.03, peak: accent ? 0.5 : 0.38, type: 'bandpass', freq: f * 1.6, q: 6 });
    this.tone(ctx, out, { freq: f, at, attack: 0.002, decay: accent ? 0.09 : 0.06, peak: accent ? 0.42 : 0.32, type: 'triangle' });
    this.tone(ctx, out, { freq: f * 2.7, at, attack: 0.001, decay: 0.025, peak: 0.08, type: 'sine' });
  }

  /** ② Soft bell with a quiet paper swish underneath. */
  private bell(ctx: AudioContext, out: AudioNode, at: number) {
    this.noiseBurst(ctx, out, { at, dur: 0.18, peak: 0.05, type: 'highpass', freq: 2600, sweepTo: 6000, q: 0.7 });
    this.tone(ctx, out, { freq: NOTE.E5, at, attack: 0.008, decay: 0.9, peak: 0.22 });
    this.tone(ctx, out, { freq: NOTE.E5 * 2.01, at, attack: 0.004, decay: 0.45, peak: 0.06 });
    this.tone(ctx, out, { freq: NOTE.E5 * 3.98, at, attack: 0.002, decay: 0.2, peak: 0.025 });
  }

  /** ③ Rising two-note (G4 → C5 … C5 → G5 feel). */
  private rise(ctx: AudioContext, out: AudioNode, at: number) {
    this.tone(ctx, out, { freq: NOTE.C5, at, attack: 0.01, decay: 0.32, peak: 0.2 });
    this.tone(ctx, out, { freq: NOTE.C5 * 2, at, attack: 0.005, decay: 0.15, peak: 0.04 });
    this.tone(ctx, out, { freq: NOTE.G5, at: at + 0.14, attack: 0.01, decay: 0.55, peak: 0.22 });
    this.tone(ctx, out, { freq: NOTE.G5 * 2, at: at + 0.14, attack: 0.005, decay: 0.22, peak: 0.045 });
  }

  /** ④ C5-E5-G5 arpeggio that rings into a chord, with a C6 sparkle. */
  private chime(ctx: AudioContext, out: AudioNode, at: number) {
    [NOTE.C5, NOTE.E5, NOTE.G5].forEach((freq, i) => {
      const t = at + i * 0.11;
      this.tone(ctx, out, { freq, at: t, attack: 0.012, decay: 1.6 - i * 0.15, peak: 0.17 });
      this.tone(ctx, out, { freq: freq * 2, at: t, attack: 0.006, decay: 0.5, peak: 0.035, detune: 4 });
    });
    this.tone(ctx, out, { freq: NOTE.C6, at: at + 0.36, attack: 0.01, decay: 1.2, peak: 0.1 });
  }

  play(cue: SoundCue, delaySec = 0): void {
    const r = this.ready();
    if (!r) return;
    try {
      const at = r.ctx.currentTime + 0.01 + Math.max(0, delaySec);
      if (cue === 'tick' || cue === 'tickAccent') this.woodblock(r.ctx, r.out, at, cue === 'tickAccent');
      else if (cue === 'card') this.bell(r.ctx, r.out, at);
      else if (cue === 'stage') this.rise(r.ctx, r.out, at);
      else this.chime(r.ctx, r.out, at);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  /** Plays a cue only when the sound mode allows it. */
  cue(cue: SoundCue, mode: SoundMode, delaySec = 0): void {
    if (soundCueAllowed(cue, mode)) this.play(cue, delaySec);
  }

  /** Volume preview: tick · tick · bell · two-note, about 1.4 s. */
  preview(mode: SoundMode = 'full'): void {
    this.unlock();
    const run = () => {
      if (mode === 'full') {
        this.play('tick');
        this.play('tickAccent', 0.35);
      }
      this.play('card', mode === 'full' ? 0.7 : 0);
      this.play('stage', mode === 'full' ? 1.4 : 0.7);
    };
    if (this.ctx?.state === 'suspended') void this.ctx.resume().then(run, () => {});
    else run();
  }

  /** v3 compatibility: a plain sine beep. */
  beep(freq: number, durationSec: number, enabled: boolean, muted: boolean): void {
    if (!enabled || muted) return;
    const r = this.ready();
    if (!r) return;
    try {
      this.tone(r.ctx, r.out, { freq, at: r.ctx.currentTime, attack: 0.01, decay: durationSec, peak: 0.16 });
    } catch {
      // Ignore audio errors on restricted devices
    }
  }
}

// ---------- 1080×1080 recap card (no photos — only time, count, stage bars) ----------

export interface RecapCardLabels {
  title: string;
  subtitle: string;
  /** e.g. localized date string */
  date: string;
  /** e.g. "3-day streak · 54 this week · 312 total" */
  streak?: string;
  brand?: string;
  /** Big number caption, e.g. "sketches" */
  countCaption?: string;
}

const CARD_COLORS = ['#FF7A59', '#FFB547', '#2FBF9B', '#8B7CF6', '#4EA3F5', '#F0609E'];

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, weight: number, size: number, family: string) {
  let s = size;
  g.font = `${weight} ${s}px ${family}`;
  while (s > 12 && g.measureText(text).width > maxW) {
    s -= 2;
    g.font = `${weight} ${s}px ${family}`;
  }
}

/**
 * Renders the shareable 1080×1080 recap card and returns a PNG data URL ('' when no canvas is available).
 * It never draws reference photos — copyright-safe by construction.
 */
export function renderRecapCardPng(recap: SessionRecap, labels: RecapCardLabels): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  const W = 1080;
  canvas.width = W;
  canvas.height = W;
  const g = canvas.getContext('2d');
  if (!g) return '';
  const family = "'Pretendard Variable', Pretendard, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', system-ui, sans-serif";
  const accent = '#E8794F';

  // Background
  const bg = g.createLinearGradient(0, 0, W, W);
  bg.addColorStop(0, '#16181F');
  bg.addColorStop(1, '#0D0E12');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, W);
  const glow = g.createRadialGradient(W * 0.85, W * 0.1, 0, W * 0.85, W * 0.1, W * 0.7);
  glow.addColorStop(0, 'rgba(232,121,79,0.22)');
  glow.addColorStop(1, 'rgba(232,121,79,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, W);

  // Card frame
  roundRect(g, 60, 60, W - 120, W - 120, 48);
  g.fillStyle = 'rgba(255,255,255,0.035)';
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  g.lineWidth = 2;
  g.stroke();

  const left = 120;
  const inner = W - 240;
  g.textBaseline = 'alphabetic';

  // Brand + date
  g.fillStyle = accent;
  g.beginPath();
  g.arc(left + 14, 150, 14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#F2F3F5';
  g.font = `700 30px ${family}`;
  g.fillText(labels.brand ?? 'Croquis Timer', left + 44, 161);
  g.fillStyle = 'rgba(242,243,245,0.55)';
  g.font = `500 28px ${family}`;
  g.textAlign = 'right';
  g.fillText(labels.date, left + inner, 161);
  g.textAlign = 'left';

  // Title
  g.fillStyle = '#FFFFFF';
  fitText(g, labels.title, inner, 800, 76, family);
  g.fillText(labels.title, left, 300);

  // Big numbers
  g.fillStyle = accent;
  g.font = `800 220px ${family}`;
  const countText = String(recap.totalDrawn);
  g.fillText(countText, left - 8, 540);
  const countW = g.measureText(countText).width;
  g.fillStyle = 'rgba(242,243,245,0.8)';
  g.font = `600 44px ${family}`;
  if (labels.countCaption) g.fillText(labels.countCaption, left + countW + 16, 540);

  g.fillStyle = 'rgba(242,243,245,0.85)';
  fitText(g, labels.subtitle, inner, 600, 40, family);
  g.fillText(labels.subtitle, left, 610);

  // Stage bar
  const stages = recap.stageBreakdown.filter(s => s.count > 0);
  const total = stages.reduce((n, s) => n + s.count, 0) || 1;
  const barY = 680;
  const barH = 44;
  roundRect(g, left, barY, inner, barH, barH / 2);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fill();
  g.save();
  roundRect(g, left, barY, inner, barH, barH / 2);
  g.clip();
  let x = left;
  stages.forEach((s, i) => {
    const w = (s.count / total) * inner;
    g.fillStyle = CARD_COLORS[s.colorIdx % CARD_COLORS.length];
    g.fillRect(x, barY, w + (i < stages.length - 1 ? 0 : 2), barH);
    x += w;
  });
  g.restore();

  // Legend
  let lx = left;
  let ly = barY + barH + 56;
  g.font = `600 28px ${family}`;
  for (const s of stages) {
    const text = `${s.label} ${s.count}`;
    const w = 34 + g.measureText(text).width + 36;
    if (lx + w > left + inner) {
      lx = left;
      ly += 46;
    }
    g.fillStyle = CARD_COLORS[s.colorIdx % CARD_COLORS.length];
    roundRect(g, lx, ly - 20, 22, 22, 6);
    g.fill();
    g.fillStyle = 'rgba(242,243,245,0.8)';
    g.fillText(text, lx + 34, ly);
    lx += w;
  }

  // Streak + watermark
  if (labels.streak) {
    g.fillStyle = 'rgba(242,243,245,0.65)';
    fitText(g, labels.streak, inner, 500, 30, family);
    g.fillText(labels.streak, left, W - 150);
  }
  g.fillStyle = 'rgba(242,243,245,0.3)';
  g.font = `600 24px ${family}`;
  g.textAlign = 'right';
  g.fillText('Croquis Timer', left + inner, W - 150);
  g.textAlign = 'left';

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

type UnknownObject = Record<string, unknown>;
const object = (v: unknown): UnknownObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? v as UnknownObject : {};
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const nonempty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const inRange = (v: unknown, lo: number, hi: number): v is number =>
  finite(v) && Number.isInteger(v) && v >= lo && v <= hi;

function decodeSource(raw: unknown): PersistedSource | null {
  const { kind, name, paths } = object(raw);
  if (kind !== 'folder' && kind !== 'files') return null;
  if (!Array.isArray(paths) || !paths.length || !paths.every(nonempty)) return null;
  if (kind === 'folder' && paths.length !== 1) return null;
  return { kind, paths: [...paths], name: nonempty(name) ? name : paths[0] };
}

function decodeBounds(raw: unknown): WindowBounds | null {
  const { x, y, width, height, maximized } = object(raw);
  if (!finite(x) || !finite(y) || !finite(width) || !finite(height) || width <= 0 || height <= 0) return null;
  return { x, y, width, height, ...(typeof maximized === 'boolean' ? { maximized } : {}) };
}

const oldStepLabels: Record<string, string> = {
  '워밍업': 'routine.step.warmup', '속사': 'routine.step.quick', '형태': 'routine.step.form',
  '정밀': 'routine.step.detail', '제스처': 'routine.step.gesture',
};
const stepKeys = new Set([...Object.values(oldStepLabels), 'timer.defaultStepName']);

function decodeRoutine(raw: unknown, index: number, legacy: boolean): ClassRoutine {
  const entry = object(raw);
  const id = legacy && entry.id === 'std30' ? 'standard' : legacy && entry.id === 'warm10' ? 'warmup' : entry.id;
  const template = ROUTINE_TEMPLATES.find(r => r.id === id) ?? ROUTINE_TEMPLATES[index] ?? ROUTINE_TEMPLATES[0];
  const fallback = cloneRoutines([template])[0];
  const before = template.id === 'standard' ? '30분 표준 클래스' : '10분 워밍업';
  const defaultName = !nonempty(entry.name) || (legacy && (entry.id === 'std30' || entry.id === 'warm10') && entry.name === before) ||
    (entry.isDefaultKey === true && entry.name === template.name);
  const steps: ClassStep[] = Array.isArray(entry.steps) ? entry.steps.slice(0, 6).map((value, i) => {
    const step = object(value);
    const base = fallback.steps[i] ?? fallback.steps[0];
    const migrated = legacy && (entry.id === 'std30' || entry.id === 'warm10') && typeof step.label === 'string' && oldStepLabels[step.label] === base.label;
    const label = !nonempty(step.label) || migrated ? base.label : step.label;
    return {
      label, isDefaultKey: (!nonempty(step.label) || migrated || step.isDefaultKey === true) && stepKeys.has(label),
      sec: inRange(step.sec, 5, 5999) ? step.sec : base.sec,
      count: inRange(step.count, 1, 99) ? step.count : base.count,
    };
  }) : [];
  return {
    id: nonempty(id) ? id : template.id,
    name: defaultName ? template.name : String(entry.name),
    isDefaultKey: defaultName, steps: steps.length ? steps : fallback.steps,
  };
}

const ZEN_TIMER_MODES: ReadonlyArray<ZenTimerMode> = ['none', 'bar', 'bar_clock'];
const GRID_COLORS: ReadonlyArray<GridColor> = ['white', 'dark', 'accent', 'auto'];

function decodeBindings(raw: unknown): GlobalShortcutBindings {
  const entry = object(raw);
  const bindings = { ...DEFAULT_GLOBAL_SHORTCUTS };
  for (const action of GLOBAL_SHORTCUT_ACTIONS) {
    const v = entry[action];
    if (nonempty(v) && v.length <= 64) bindings[action] = v.trim();
  }
  return bindings;
}

/** Keep the v2 `alertSound`/`muted` flags consistent with `soundMode` for older readers. */
export function syncLegacySound(settings: PersistedSettings): PersistedSettings {
  settings.muted = settings.soundMode === 'off';
  if (settings.soundMode !== 'off') settings.alertSound = settings.soundMode === 'full';
  return settings;
}

export function decodePersistedSettings(raw: unknown, fallbackLang: Lang = DEFAULT_SETTINGS.lang): PersistedSettings {
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }
  const value = object(raw);
  const legacy = value.version !== 2;
  const routines = Array.isArray(value.routines) && value.routines.length
    ? value.routines.map((r, i) => decodeRoutine(r, i, legacy)) : cloneRoutines();
  const recentFolders: RecentFolder[] = [];
  function readRecent(item: unknown) {
    const row = object(item);
    const source = decodeSource(row);
    if (!source || recentFolders.some(r => r.kind === source.kind && JSON.stringify(r.paths) === JSON.stringify(source.paths))) return;
    recentFolders.push({ ...source, count: inRange(row.count, 0, Number.MAX_SAFE_INTEGER) ? row.count : 0,
      lastOpened: finite(row.lastOpened) ? row.lastOpened : 0 });
  }
  if (!legacy && Array.isArray(value.recentFolders)) value.recentFolders.forEach(readRecent);
  const bookmarks = new Set<string>();
  if (Array.isArray(value.bookmarks)) {
    for (const path of value.bookmarks) {
      if (nonempty(path)) bookmarks.add(path);
      if (bookmarks.size === MAX_BOOKMARKS) break;
    }
  }
  const result: PersistedSettings = {
    ...defaultPersistedSettings(), lang: fallbackLang, routines, bookmarks: [...bookmarks], recentFolders: recentFolders.slice(0, 8),
    lastSource: legacy ? null : decodeSource(value.lastSource),
    normalBounds: decodeBounds(value.normalBounds), miniBounds: decodeBounds(value.miniBounds),
  };
  for (const key of ['globalShortcuts','sidebarOpen','includeSubfolders','shuffle','autoAdvance','alertSound','muted','pinned','miniFrameless',
    'startCountdownEnabled','autoCollapseOnPlay','prioritizeUnseen','doubleClickPlay'] as const) {
    if (typeof value[key] === 'boolean') result[key] = value[key];
  }
  if (value.lang === 'en' || value.lang === 'ko' || value.lang === 'ja' || value.lang === 'zh') result.lang = value.lang;
  if (value.theme === 'dark' || value.theme === 'light') result.theme = value.theme;
  if (value.timerMode === 'single' || value.timerMode === 'class') result.timerMode = value.timerMode;
  if (value.valueMode === 'gray' || value.valueMode === '2tone' || value.valueMode === '3tone' || value.valueMode === '5tone') {
    result.valueMode = value.valueMode;
  }
  const grid = GRIDS.find(g => g.id === value.grid);
  if (grid) result.grid = grid.id;
  if (inRange(value.duration, 5, 5999)) result.duration = value.duration;
  if (inRange(value.routineIndex, 0, routines.length - 1)) result.routineIndex = value.routineIndex;
  if (finite(value.miniOpacity) && value.miniOpacity >= MIN_MINI_OPACITY && value.miniOpacity <= 1) result.miniOpacity = value.miniOpacity;

  // ---- v4 fields ----
  result.globalShortcutBindings = decodeBindings(value.globalShortcutBindings);
  // v2 → v4: muted ⇒ off, alert sound off ⇒ transitions only, else full.
  if (value.soundMode === 'off' || value.soundMode === 'transition' || value.soundMode === 'full') result.soundMode = value.soundMode;
  else result.soundMode = result.muted ? 'off' : result.alertSound ? 'full' : 'transition';
  syncLegacySound(result);
  if (finite(value.soundVolume) && value.soundVolume >= 0 && value.soundVolume <= 1) result.soundVolume = value.soundVolume;
  if (PREP_OPTIONS.includes(value.prepSeconds as PrepSeconds)) result.prepSeconds = value.prepSeconds as PrepSeconds;
  if (ZEN_TIMER_MODES.includes(value.zenTimerMode as ZenTimerMode)) result.zenTimerMode = value.zenTimerMode as ZenTimerMode;
  if (GRID_COLORS.includes(value.gridColor as GridColor)) result.gridColor = value.gridColor as GridColor;
  if (finite(value.toneThreshold) && value.toneThreshold >= 0.2 && value.toneThreshold <= 0.8) result.toneThreshold = value.toneThreshold;
  const seen: Record<string, number> = {};
  for (const [path, at] of Object.entries(object(value.seenHistory))) if (nonempty(path) && finite(at)) seen[path] = at;
  result.seenHistory = pruneSeenHistory(seen);
  if (Array.isArray(value.excludedPaths)) {
    const excluded = new Set<string>();
    for (const path of value.excludedPaths) if (nonempty(path)) excluded.add(path);
    result.excludedPaths = [...excluded].slice(-MAX_EXCLUDED);
  }
  const stats = object(value.practiceStats);
  const dailyCounts: Record<string, number> = {};
  for (const [date, n] of Object.entries(object(stats.dailyCounts))) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && inRange(n, 1, 1_000_000)) dailyCounts[date] = n;
  }
  result.practiceStats = {
    totalDrawn: inRange(stats.totalDrawn, 0, Number.MAX_SAFE_INTEGER) ? stats.totalDrawn : 0,
    dailyCounts,
  };
  return result;
}

/** Advances equal-length cards in constant time, including after system sleep. */
export function advanceTimerTick(remaining: number, elapsed: number, duration: number) {
  const delta = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const length = Math.max(1, duration);
  if (delta < remaining) return { remaining: remaining - delta, cardsAdvanced: 0 };
  const overflow = delta - remaining;
  return { remaining: length - overflow % length, cardsAdvanced: 1 + Math.floor(overflow / length) };
}

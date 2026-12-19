import { useEffect, useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { useCroquisApp } from '../hooks/useCroquisApp';
import type { MessageKey } from '../i18n';
import { ROUTINE_TEMPLATES } from '../lib/engine';
import type { ClassRoutine, ClassStep, GridId, ImageItem, ValueMode } from '../types/croquis';

/** The controller contract (CONTRACT_FREEZE §5) as seen by components. */
export type CroquisApp = ReturnType<typeof useCroquisApp>;

/** Platform modifier for keycaps (the app ships for Windows; ⌘ only in a macOS browser preview). */
export const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

export type TFn = (key: MessageKey, vars?: Record<string, string | number>) => string;

export const PRESET_SECONDS = [30, 60, 120, 300] as const;
export const STEP_TIME_OPTIONS = [30, 45, 60, 90, 120, 180, 300, 600] as const;
export const GRID_IDS: ReadonlyArray<GridId> = ['off', 'thirds', 'cross', 'eight', 'golden'];
export const STAGE_TONES = 4;
/** Click-cycle stops; the wheel walks 5% steps down to the 20% floor shared with Rust (CONTRACT_V4 §2.2). */
export const MINI_OPACITY_STEPS = [1, 0.85, 0.7, 0.55, 0.4] as const;
export const MINI_OPACITY_MIN = 0.2;

export const VALUE_MODES: ReadonlyArray<ValueMode> = ['gray', '2tone', '3tone', '5tone'];
export const nextValueMode = (m: ValueMode): ValueMode => VALUE_MODES[(VALUE_MODES.indexOf(m) + 1) % VALUE_MODES.length];
export const valueModeKey = (m: ValueMode): MessageKey =>
  m === 'gray' ? 'view.valueGray' : m === '2tone' ? 'view.value2tone' : m === '3tone' ? 'view.value3tone' : 'view.value5tone';

export const valueHintKey = (m: ValueMode): MessageKey =>
  m === 'gray' ? 'view.valueGrayHint' : m === '2tone' ? 'view.value2toneHint' : m === '3tone' ? 'view.value3toneHint' : 'view.value5toneHint';

export const gridKey = (g: GridId) => `grid.${g}` as MessageKey;

export function stepLabel(step: ClassStep, t: TFn): string {
  return step.isDefaultKey ? t(step.label as MessageKey) : step.label;
}

/** True when a built-in routine's stages no longer match its template (its name would then lie, e.g. "27-minute"). */
export function isEditedTemplate(routine: ClassRoutine): boolean {
  if (!routine.isDefaultKey) return false;
  const tpl = ROUTINE_TEMPLATES.find((r) => r.id === routine.id);
  if (!tpl) return false;
  return (
    tpl.steps.length !== routine.steps.length ||
    tpl.steps.some((s, i) => {
      const r = routine.steps[i];
      return s.sec !== r.sec || s.count !== r.count || s.label !== r.label || !!s.isDefaultKey !== !!r.isDefaultKey;
    })
  );
}

export function routineName(routine: ClassRoutine, t: TFn, fmtTotal?: (sec: number) => string): string {
  if (isEditedTemplate(routine)) {
    return fmtTotal ? `${t('timer.custom')} · ${fmtTotal(routineTotalSec(routine))}` : t('timer.custom');
  }
  return routine.isDefaultKey ? t(routine.name as MessageKey) : routine.name;
}

export function routineTotalSec(routine: ClassRoutine): number {
  return routine.steps.reduce((acc, s) => acc + s.sec * s.count, 0);
}

export function routineCardCount(routine: ClassRoutine): number {
  return routine.steps.reduce((acc, s) => acc + s.count, 0);
}

/** Resolve a displayable URL for an image without depending on bridge internals. */
export function imageSrc(item: Pick<ImageItem, 'path' | 'url'> & { broken?: boolean } | null, isNative: boolean): string {
  if (!item || item.broken) return '';
  if (item.url) return item.url;
  if (isNative && item.path) {
    try {
      return convertFileSrc(item.path);
    } catch {
      return '';
    }
  }
  return '';
}

/** Begin a native window drag (frameless mini / custom drag areas). */
export async function startWindowDrag(): Promise<void> {
  try {
    await getCurrentWindow().startDragging();
  } catch {
    /* browser preview or permission missing: ignore */
  }
}

/** The controller's zoom is a whole percent (50–800, v4 contract). */
export function zoomToPct(zoom: number): number {
  return Math.round(zoom);
}

export function useMediaQuery(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Card-level timer progress (0→1) and warning state, shared by bars & stepper. */
export function cardProgress(app: CroquisApp) {
  const step = app.timerMode === 'class' ? app.activeRoutine?.steps?.[app.stageIdx] : undefined;
  const cardDur = Math.max(1, step?.sec ?? app.duration);
  const frac = app.hasItems ? Math.max(0, Math.min(1, 1 - app.remaining / cardDur)) : 0;
  const warn = app.hasItems && app.remaining > 0 && app.remaining <= 5;
  return { frac, warn };
}

import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { TauriEvent } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import type { GlobalShortcutAction, GlobalShortcutBindings, GlobalShortcutFailure, GlobalShortcutStatus, ImageItem, LastSelection, LoadSettingsResult,
  PersistedSettings, SaveSettingsResult, ScanResult, WindowBounds } from '../types/croquis';
import { DEFAULT_GLOBAL_SHORTCUTS, GLOBAL_SHORTCUT_ACTIONS } from '../types/croquis';

import { SUPPORTED_IMAGE_ACCEPT } from './browserDrop';

const STORAGE_KEY = 'croquis_timer_settings_v2';
const OLD_KEY = 'croquis_timer_settings_v1';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function resolveImageSrc(item: ImageItem | null): string {
  if (!item) return '';
  if (item.url) return item.url;
  if (item.path && isTauriRuntime()) {
    return convertFileSrc(item.path);
  }
  return item.path || '';
}

export async function pickFolderDialog(title: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    directory: true,
    multiple: false,
    title,
  });
  return typeof selected === 'string' ? selected : null;
}

export async function pickFilesDialog(title: string, filterName: string): Promise<string[] | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    directory: false,
    multiple: true,
    title,
    filters: [
      {
        name: filterName,
        extensions: SUPPORTED_IMAGE_ACCEPT.split(',').map(ext => ext.slice(1)),
      },
    ],
  });
  if (!selected) return null;
  return Array.isArray(selected) ? selected : [selected];
}

export async function scanFolderNative(
  folderPath: string,
  includeSubfolders: boolean
): Promise<ScanResult> {
  return invoke<ScanResult>('scan_folder', {
    folderPath,
    includeSubfolders,
  });
}

export async function scanPathsNative(
  paths: string[],
  includeSubfolders: boolean
): Promise<ScanResult> {
  return invoke<ScanResult>('scan_paths', {
    paths,
    includeSubfolders,
  });
}

function readBrowserSettings(): LoadSettingsResult {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  const data = raw ?? window.localStorage.getItem(OLD_KEY);
  if (data === null) return { status: 'missing', data: null, revision: null };
  try {
    const stored = JSON.parse(data);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw new Error();
    if (raw !== null && 'revision' in stored) {
      if (!Number.isSafeInteger(stored.revision) || typeof stored.data !== 'string') throw new Error();
      const parsed = JSON.parse(stored.data);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
      return { status: 'ok', data: stored.data, revision: stored.revision };
    }
    return { status: 'ok', data, revision: null };
  } catch {
    return { status: 'corrupt', data: null, revision: null };
  }
}

export async function loadPersistedSettings(): Promise<LoadSettingsResult> {
  try {
    return isTauriRuntime() ? await invoke<LoadSettingsResult>('load_settings') : readBrowserSettings();
  } catch {
    return { status: 'error', data: null, revision: null, errorCode: 'read' };
  }
}

const LAST_SELECTION_KEY = 'croquis_timer_last_selection';

/** ux-loop #13 — browser only: remembers what was picked so the empty state can say what was lost. */
export function readLastSelection(): LastSelection | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(LAST_SELECTION_KEY) ?? 'null');
    if (!raw || (raw.kind !== 'folder' && raw.kind !== 'files')) return null;
    const count = Number(raw.count);
    if (!Number.isSafeInteger(count) || count <= 0) return null;
    return { kind: raw.kind, name: typeof raw.name === 'string' ? raw.name.slice(0, 260) : '', count };
  } catch {
    return null;
  }
}

export function writeLastSelection(selection: LastSelection | null): void {
  try {
    if (selection) window.localStorage.setItem(LAST_SELECTION_KEY, JSON.stringify(selection));
    else window.localStorage.removeItem(LAST_SELECTION_KEY);
  } catch { /* storage unavailable: the hint is best-effort */ }
}

export async function savePersistedSettings(settings: PersistedSettings, expectedRevision: number | null):
  Promise<{ ok: boolean; revision?: number; conflict?: boolean; error?: string }> {
  try {
    const data = JSON.stringify(settings);
    if (isTauriRuntime()) {
      const result = await invoke<SaveSettingsResult>('save_settings', { data, expectedRevision });
      return { ok: !result.conflict, ...result };
    }
    const save = () => {
      const current = readBrowserSettings();
      if (current.revision !== expectedRevision) return { ok: false, conflict: true };
      const revision = (current.revision ?? 0) + 1;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ data, revision }));
      return { ok: true, revision };
    };
    return navigator.locks ? await navigator.locks.request(STORAGE_KEY, save) : save();
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

export async function setNativePinned(pinned: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('set_window_pinned', { pinned });
}

export async function setNativeClickThrough(enabled: boolean): Promise<void> {
  if (isTauriRuntime()) await invoke('set_window_click_through', { enabled });
}

const isAction = (v: unknown): v is GlobalShortcutAction =>
  typeof v === 'string' && (GLOBAL_SHORTCUT_ACTIONS as ReadonlyArray<string>).includes(v);

/** Accepts the v4 shape and tolerates a v3 backend (string lists) during rollout. */
export function normalizeShortcutStatus(raw: unknown, bindings: GlobalShortcutBindings): GlobalShortcutStatus {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const byShortcut = (shortcut: string) =>
    GLOBAL_SHORTCUT_ACTIONS.find(a => bindings[a].toLowerCase() === shortcut.toLowerCase());
  const registered: GlobalShortcutAction[] = [];
  for (const entry of Array.isArray(value.registered) ? value.registered : []) {
    const action = isAction(entry) ? entry : typeof entry === 'string' ? byShortcut(entry) : undefined;
    if (action && !registered.includes(action)) registered.push(action);
  }
  const failed: GlobalShortcutFailure[] = [];
  for (const entry of Array.isArray(value.failed) ? value.failed : []) {
    if (typeof entry === 'string') {
      const action = byShortcut(entry);
      if (action) failed.push({ action, shortcut: entry, reason: 'unavailable' });
    } else if (entry && typeof entry === 'object') {
      const f = entry as Record<string, unknown>;
      if (isAction(f.action)) {
        failed.push({ action: f.action, shortcut: typeof f.shortcut === 'string' ? f.shortcut : bindings[f.action],
          reason: typeof f.reason === 'string' ? f.reason : 'unavailable' });
      }
    }
  }
  const echoed = value.bindings && typeof value.bindings === 'object' ? value.bindings as Record<string, unknown> : {};
  const merged = { ...bindings };
  for (const a of GLOBAL_SHORTCUT_ACTIONS) if (typeof echoed[a] === 'string' && echoed[a]) merged[a] = echoed[a] as string;
  return { enabled: value.enabled === true, registered, failed, bindings: merged };
}

export async function syncNativeGlobalShortcuts(
  enabled: boolean,
  bindings: GlobalShortcutBindings = DEFAULT_GLOBAL_SHORTCUTS
): Promise<GlobalShortcutStatus> {
  if (!isTauriRuntime()) return { enabled: false, registered: [], failed: [], bindings: { ...bindings } };
  const raw = await invoke<unknown>('sync_global_shortcuts', { enabled, bindings });
  return normalizeShortcutStatus(raw, bindings);
}

/** Saves a PNG data URL through a blob download link (browser + WebView2 download flow). */
export async function downloadDataUrl(dataUrl: string, fileName: string): Promise<boolean> {
  if (!dataUrl || typeof document === 'undefined') return false;
  let href = dataUrl;
  let revoke = false;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    href = URL.createObjectURL(blob);
    revoke = true;
  } catch {
    // fall back to the data URL itself
  }
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(href), 10_000);
  return true;
}

export async function revealInExplorerNative(path: string): Promise<void> {
  if (isTauriRuntime()) await invoke('reveal_in_explorer', { path });
}

export async function listenGlobalShortcuts(onAction: (action: GlobalShortcutAction) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  return getCurrentWindow().listen<GlobalShortcutAction>('croquis-global-shortcut', event => onAction(event.payload));
}

export async function setNativeOpacity(opacity: number): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('set_window_opacity', { opacity });
}

export async function enterNativeMiniMode(opts: {
  miniBounds: WindowBounds | null;
  pinned: boolean;
  opacity: number;
}): Promise<WindowBounds | null> {
  if (!isTauriRuntime()) return null;
  return invoke<WindowBounds>('enter_mini_mode', {
    miniBounds: opts.miniBounds,
    pinned: opts.pinned,
    opacity: opts.opacity,
  });
}

export async function exitNativeMiniMode(opts: {
  normalBounds: WindowBounds | null;
  pinned: boolean;
}): Promise<WindowBounds | null> {
  if (!isTauriRuntime()) return null;
  return invoke<WindowBounds>('exit_mini_mode', {
    normalBounds: opts.normalBounds,
    pinned: opts.pinned,
  });
}

export async function startNativeDragging(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await getCurrentWindow().startDragging();
  } catch {
    // Ignore when dragging is not initiated by primary mouse button
  }
}

export async function listenNativeFileDrop(handlers: {
  onHover: (hovering: boolean) => void;
  onDrop: (paths: string[]) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlisten = await getCurrentWebview().onDragDropEvent((event) => {
    const p = event.payload;
    if (p.type === 'enter' || p.type === 'over') {
      handlers.onHover(true);
    } else if (p.type === 'leave') {
      handlers.onHover(false);
    } else if (p.type === 'drop') {
      handlers.onHover(false);
      if (p.paths && p.paths.length > 0) {
        handlers.onDrop(p.paths);
      }
    }
  });
  return unlisten;
}

export async function minimizeNativeWindow() {
  if (isTauriRuntime()) await getCurrentWindow().minimize();
}
export async function toggleMaximizeNativeWindow() {
  if (isTauriRuntime()) await getCurrentWindow().toggleMaximize();
}
export async function closeNativeWindow() {
  if (isTauriRuntime()) await getCurrentWindow().close();
}
export async function isNativeWindowMaximized() {
  return isTauriRuntime() && await getCurrentWindow().isMaximized();
}
export async function onNativeWindowResized(cb: () => void): Promise<() => void> {
  return isTauriRuntime() ? getCurrentWindow().onResized(cb) : () => {};
}
export async function onNativeCloseRequested(beforeClose: () => Promise<void>, onError: () => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const win = getCurrentWindow();
  let disposed = false;
  let busy = false;
  let detach: (() => void) | undefined;
  // The SDK's convenience listener invokes destroy(), which is outside our window capability.
  // Detach before issuing the authorized close() so Tauri can finish its normal close request.
  async function subscribe() {
    const stop = await win.listen(TauriEvent.WINDOW_CLOSE_REQUESTED, async () => {
      if (disposed || busy) return;
      busy = true;
      try {
        await beforeClose().catch(onError);
        if (disposed) return;
        await detach?.();
        detach = undefined;
        await win.close();
      } catch {
        onError();
        if (!disposed && !detach) await subscribe().catch(onError);
      } finally {
        busy = false;
      }
    });
    if (disposed) await stop();
    else detach = stop;
  }
  await subscribe();
  return () => { disposed = true; void detach?.(); };
}

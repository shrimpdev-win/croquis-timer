import { createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { mockIPC, mockWindows, mockConvertFileSrc } from '@tauri-apps/api/mocks';
import { emit, TauriEvent } from '@tauri-apps/api/event';
import type { useCroquisApp } from '../../src/hooks/useCroquisApp';

const paths = ['C:/art/public/a.png', 'D:/gestures/chosen.png'];
const scenario = new URL(location.href).searchParams.get('scenario');
if (scenario === 'write-failure') {
  sessionStorage.setItem('saved', JSON.stringify({ version: 2, duration: 45 }));
}
let releaseLoad!: () => void;
const loadGate = new Promise<void>(resolve => { releaseLoad = resolve; });
const qa = {
  paths,
  releaseLoad,
  requestNativeClose: () => emit(TauriEvent.WINDOW_CLOSE_REQUESTED),
  mountId: crypto.randomUUID(),
  calls: [] as Array<{ cmd: string; args: Record<string, unknown> }>,
  app: null as ReturnType<typeof useCroquisApp> | null,
};
Object.assign(window, { qa });
mockWindows('main');
mockConvertFileSrc('windows');
mockIPC(async (cmd, payload) => {
  const args = (payload ?? {}) as Record<string, unknown>;
  qa.calls.push({ cmd, args });
  if (cmd === 'load_settings') {
    if (scenario === 'delayed-load') await loadGate;
    const data = sessionStorage.getItem('saved');
    if (scenario === 'read-error') return { status: 'error', data: null, errorCode: 'read_failed', revision: null };
    return { status: data ? 'ok' : 'missing', data, revision: data ? 1 : null };
  }
  if (cmd === 'save_settings') {
    if (scenario === 'write-failure') throw new Error('Disk full');
    sessionStorage.setItem('saved', String(args.data));
    return { revision: 1, conflict: false };
  }
  if (cmd === 'plugin:dialog|open') return paths;
  if (cmd === 'scan_folder' && scenario === 'offline') throw new Error('drive disconnected');
  if (cmd === 'scan_folder' || cmd === 'scan_paths') {
    const selected = cmd === 'scan_paths' ? args.paths as string[] : ['C:/art/private/unselected.png'];
    return {
      folderName: 'Selection', folderPath: '', sourceKind: cmd === 'scan_paths' ? 'files' : 'folder',
      sourcePaths: selected, unreadableDirs: 0, corruptCount: 0, unsupportedCount: 0, unsupportedExts: [],
      images: selected.map(path => ({ name: path.split('/').at(-1), rel: path, path,
        url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==' })),
    };
  }
  return false;
}, { shouldMockEvents: true });

async function mount() {
  const { useCroquisApp } = await import('../../src/hooks/useCroquisApp');
  function Probe() {
    const app = useCroquisApp();
    useLayoutEffect(() => { qa.app = app; });
    return null;
  }
  createRoot(document.getElementById('root')!).render(createElement(Probe));
}
void mount();

import type { EmptyVariant, Lang, LastSelection, PersistedSettings, ScanResult, SessionRecap, ThemeMode } from '../types/croquis';

/**
 * Dev-only QA states (tree-shaken from production — only reached behind `import.meta.env.DEV`):
 * ?fixture=1&state=recap | prep | countdown | banner | confirm | shortcuts | class | mini | compare …
 * ?state=lastSelection | lastFolder — empty screen after a browser reload lost the picked images (ux-loop #13).
 */

export function readFixture(url: URL) {
  const params = new URLSearchParams(url.hash.slice(1).replace(/^\?/, ''));
  url.searchParams.forEach((value, key) => params.set(key, value));
  const state = params.get('state') ?? '';
  const emptyStates: EmptyVariant[] = ['idle', 'restoring', 'scanning', 'noImages', 'restoreFailed'];
  const lastSelection: LastSelection | null = state === 'lastSelection' ? { kind: 'files', name: '', count: 12 }
    : state === 'lastFolder' ? { kind: 'folder', name: 'Geometry', count: 8 } : null;
  const empty = state === 'empty' || lastSelection ? 'idle' : emptyStates.find(s => s === state);
  const lang = params.get('lang');
  const isLang = (v: string | null): v is Lang => v === 'ko' || v === 'ja' || v === 'en' || v === 'zh';
  const theme: ThemeMode = params.get('theme') === 'light' ? 'light' : 'dark';
  let scan: ScanResult | null = null;
  if (params.get('fixture') === '1' && !empty) {
    const colors = ['#145364', '#824b31', '#725483', '#286551', '#775128', '#3b5790', '#852f4e', '#464f67'];
    const images = colors.map((color, i) => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><defs><linearGradient id="g"><stop stop-color="' + color + '"/><stop offset="1" stop-color="#dedbca"/></linearGradient></defs><rect width="600" height="800" fill="url(#g)"/><circle cx="' + (160 + i * 30) + '" cy="320" r="100" fill="#eedfc7"/><path d="M80 710L350 420L520 710Z" fill="' + color + '"/></svg>';
      const name = 'Geometry ' + (i + 1) + '.svg';
      return { name, path: name, rel: name, url: 'data:image/svg+xml,' + encodeURIComponent(svg) };
    });
    scan = { sourceKind: 'folder', sourcePaths: [], folderName: 'Geometry', folderPath: '',
      images, unsupportedExts: state === 'error' ? ['.tif'] : [], unsupportedCount: state === 'error' ? 2 : 0,
      corruptCount: state === 'error' ? 1 : 0, unreadableDirs: 0 };
  }
  // A week of practice so streak / recap screens have something to show.
  let prefs: Partial<PersistedSettings> | undefined;
  if (['recap', 'shortcuts', 'stats'].includes(state)) {
    const dailyCounts: Record<string, number> = {};
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    [18, 12, 0, 24, 18, 6, 18].forEach((n, i) => {
      const d = new Date(day);
      d.setDate(day.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (n) dailyCounts[key] = n;
    });
    prefs = { practiceStats: { totalDrawn: 312, dailyCounts }, bookmarks: scan ? [scan.images[1].path, scan.images[4].path] : [] };
  }
  return { empty, scan, state, theme, lang: isLang(lang) ? lang : 'en' as Lang, pseudo: lang === 'xx',
    mini: state === 'mini' || params.get('mini') === '1', prefs, lastSelection };
}

/** A finished 27-minute standard class drawn from the fixture images. */
export function fixtureRecap(
  scan: ScanResult,
  prefs: PersistedSettings,
  t: (key: string, vars?: Record<string, string | number>) => string
): SessionRecap {
  const routine = prefs.routines[prefs.routineIndex];
  const marks = new Set(prefs.bookmarks);
  const entries: SessionRecap['entries'] = [];
  let k = 0;
  routine.steps.forEach((step, stageIdx) => {
    for (let i = 0; i < step.count; i++) {
      const img = scan.images[k++ % scan.images.length];
      entries.push({ path: img.path, name: img.name, url: img.url, stageIdx, bookmarked: marks.has(img.path) });
    }
  });
  return {
    finishedAt: Date.now(),
    mode: 'class',
    routineName: routine.isDefaultKey ? t(routine.name) : routine.name,
    totalDrawn: entries.length,
    totalSeconds: routine.steps.reduce((n, s) => n + s.sec * s.count, 0),
    stageBreakdown: routine.steps.map((step, i) => ({
      label: step.isDefaultKey ? t(step.label) : step.label, colorIdx: i, count: step.count, sec: step.sec * step.count,
    })),
    entries,
  };
}

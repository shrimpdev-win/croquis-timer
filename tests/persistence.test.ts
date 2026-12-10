import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { launchBrowser } from './support/chromium.cjs';

describe('native source and persistence policy through the mounted React controller', () => {
  let server: ViteDevServer;
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let origin: string;

  beforeAll(async () => {
    server = await createServer({ configFile: false, logLevel: 'error',
      server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
      optimizeDeps: { include: ['react', 'react-dom/client', '@tauri-apps/api/mocks'] } });
    await server.listen();
    origin = server.resolvedUrls!.local[0];
    browser = await launchBrowser();
  }, 30000);
  afterAll(async () => { try { await browser?.close(); } finally { await server?.close(); } });

  async function withPage(scenario: string, run: (page: Awaited<ReturnType<typeof browser.newPage>>) => Promise<void>) {
    const page = await browser.newPage();
    try {
      await page.send('Page.navigate', { url: new URL('tests/support/hook.html?scenario=' + scenario, origin).href });
      await expect.poll(() => page.evaluate("!!window.qa?.app && qa.calls.some(c => c.cmd === 'load_settings')"),
        { timeout: 15000 }).toBe(true);
      await run(page);
      expect(page.errors).toEqual([]);
    } finally { await page.dispose(); }
  }

  it('D01 restores and rescans exactly the files selected across directories', async () => {
    await withPage('files', async page => {
      const paths = await page.evaluate('qa.paths');
      await page.evaluate('qa.app.pickFiles()');
      await expect.poll(() => page.evaluate("JSON.parse(sessionStorage.getItem('saved'))?.lastSource?.paths")).toEqual(paths);
      expect(await page.evaluate("JSON.parse(sessionStorage.getItem('saved')).lastSource.kind")).toBe('files');
      const previousMount = await page.evaluate('qa.mountId');
      await page.send('Page.reload');
      await expect.poll(() => page.evaluate('!!window.qa && qa.mountId !== ' + JSON.stringify(previousMount)),
        { timeout: 10000 }).toBe(true);
      await expect.poll(() => page.evaluate('window.qa?.app?.items.map(i => i.path)'), { timeout: 10000 }).toEqual(paths);
      await page.evaluate('qa.app.rescanCurrent()');
      await page.evaluate('qa.app.setIncludeSubfolders(!qa.app.includeSubfolders)');
      await page.evaluate('new Promise(r => setTimeout(r, 350))');
      const scans = await page.evaluate("qa.calls.filter(c => c.cmd.startsWith('scan_'))");
      expect(scans.length).toBeGreaterThanOrEqual(2);
      for (const call of scans) {
        expect(call.cmd).toBe('scan_paths');
        expect(call.args.paths).toEqual(paths);
      }
      expect(await page.evaluate('qa.app.items.map(i => i.path)')).toEqual(paths);
    });
  }, 30000);

  it('D02 blocks debounced and unload writes after a settings read error', async () => {
    await withPage('read-error', async page => {
      await expect.poll(() => page.evaluate('!!(qa.app.persistenceWarning || qa.app.toast)')).toBe(true);
      await page.evaluate("qa.app.setDuration(120)");
      await expect.poll(() => page.evaluate('qa.app.duration')).toBe(120);
      await page.evaluate("new Promise(r => setTimeout(r, 750))");
      await page.evaluate("window.dispatchEvent(new Event('beforeunload'))");
      await page.evaluate("new Promise(r => setTimeout(r, 100))");
      expect(await page.evaluate("qa.calls.filter(c => c.cmd === 'save_settings')")).toEqual([]);
    });
  }, 30000);

  it('D02 retains an unavailable last source across preference writes', async () => {
    await withPage('offline', async page => {
      const source = { kind: 'folder', name: 'Travel', paths: ['E:/travel'] };
      await page.evaluate("sessionStorage.setItem('saved', " +
        JSON.stringify(JSON.stringify({ version: 2, lastSource: source, lang: 'ja' })) + ")");
      await page.send('Page.reload');
      await expect.poll(() => page.evaluate('window.qa?.app?.emptyVariant'), { timeout: 10000 }).toBe('restoreFailed');
      await page.evaluate('qa.app.setDuration(120)');
      await expect.poll(() => page.evaluate("JSON.parse(sessionStorage.getItem('saved')).duration")).toBe(120);
      expect(await page.evaluate("JSON.parse(sessionStorage.getItem('saved')).lastSource")).toEqual(source);
    });
  }, 30000);

  it('N01 preserves stored routines when a step is edited before the settings read resolves', async () => {
    await withPage('delayed-load', async page => {
      const routines = [
        { id: 'studio', name: 'Portrait class', steps: [{ label: 'Hands', sec: 45, count: 3 }] },
        { id: 'gesture', name: 'Gesture studies', steps: [{ label: 'Feet', sec: 75, count: 6 }] },
      ];
      const saved = JSON.stringify({ version: 2, theme: 'light', duration: 45, routines });
      await page.evaluate("sessionStorage.setItem('saved', " + JSON.stringify(saved) + ")");
      await page.evaluate("qa.app.editStep(0, 'label', 'Before load')");
      expect(await page.evaluate("qa.calls.filter(c => c.cmd === 'save_settings')")).toEqual([]);
      await page.evaluate('qa.releaseLoad()');
      await expect.poll(() => page.evaluate('qa.app.theme')).toBe('light');
      expect(await page.evaluate('qa.app.routines')).toMatchObject(routines);

      // Force a legitimate post-load write, even if the early edit was correctly ignored.
      await page.evaluate('qa.app.setDuration(120)');
      await expect.poll(() => page.evaluate("JSON.parse(sessionStorage.getItem('saved')).duration")).toBe(120);
      const writes = await page.evaluate("qa.calls.filter(c => c.cmd === 'save_settings').map(c => JSON.parse(c.args.data))");
      expect(writes.length).toBeGreaterThan(0);
      for (const write of writes) expect(write.routines).toMatchObject(routines);
      expect(await page.evaluate("JSON.parse(sessionStorage.getItem('saved')).routines")).toMatchObject(routines);
    });
  }, 30000);

  it.each(['close button', 'native close request'])('N02 allows %s after persistent write failures', async method => {
    await withPage('write-failure', async page => {
      await expect.poll(() => page.evaluate('qa.app.duration')).toBe(45);
      await page.evaluate('qa.app.setDuration(120)');
      await expect.poll(() => page.evaluate("!!qa.app.persistenceWarning && qa.calls.some(c => c.cmd === 'save_settings')"))
        .toBe(true);
      const before = await page.evaluate('qa.calls.length');
      const request = method === 'close button' ? 'qa.app.closeWindow()' : 'qa.requestNativeClose()';
      const reachedClose = () => page.evaluate("qa.calls.some(c => c.cmd === 'plugin:window|close')");
      await page.evaluate(request);
      await expect.poll(() => page.evaluate("qa.calls.slice(" + before + ").some(c => c.cmd === 'save_settings')"))
        .toBe(true);
      // Both immediate best-effort close and a second explicit close after warning are allowed.
      if (!await reachedClose()) await page.evaluate(request);
      await expect.poll(reachedClose, { timeout: 3000 }).toBe(true);
      expect(await page.evaluate("JSON.parse(sessionStorage.getItem('saved')).duration")).toBe(45);
    });
  }, 30000);
});

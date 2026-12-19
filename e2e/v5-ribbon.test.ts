import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { launchBrowser } = require('../tests/support/chromium.cjs');

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof launchBrowser>>['newPage']>>;

async function waitForApp(page: Page) {
  await expect
    .poll(() => page.evaluate("!!document.querySelector('.ribbon')"), { timeout: 25000 })
    .toBe(true);
}

async function click(page: Page, selector: string) {
  const pt = await page.evaluate(
    `(async () => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const pop = el.closest('.pop');
      if (pop) await Promise.allSettled(pop.getAnimations().map((a) => a.finished));
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    })()`
  );
  expect(pt, `missing ${selector}`).not.toBeNull();
  for (const type of ['mousePressed', 'mouseReleased'] as const) {
    await page.send('Input.dispatchMouseEvent', { type, x: pt[0], y: pt[1], button: 'left', clickCount: 1 });
  }
}

describe('v5 Spotlight Command Bar & Precision Top Ribbon UI', () => {
  let server: ViteDevServer;
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let origin: string;
  const cacheDir = path.join(os.tmpdir(), `croquis-vite-e2e-${process.pid}-${Date.now()}`);

  beforeAll(async () => {
    server = await createServer({
      configFile: false,
      plugins: [react()],
      cacheDir,
      logLevel: 'error',
      optimizeDeps: {
        include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', '@tauri-apps/api/core', '@tauri-apps/api/window', '@tauri-apps/api/event', '@tauri-apps/plugin-dialog'],
      },
      server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null },
    });
    await server.listen();
    origin = server.resolvedUrls!.local[0];
    browser = await launchBrowser();
  }, 45000);

  afterAll(async () => {
    try {
      await browser?.close();
    } finally {
      await server?.close();
      await fs.rm(cacheDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  async function withPage(query: string, run: (page: Page) => Promise<void>) {
    const page = await browser.newPage();
    try {
      await page.send('Page.navigate', { url: origin + query });
      await waitForApp(page);
      await run(page);
      expect(page.errors).toEqual([]);
    } finally {
      await page.dispose();
    }
  }

  it('renders the 48px zero-chrome ribbon without legacy sidebar or controlbar', async () => {
    await withPage('?fixture=1&lang=ko', async (page) => {
      const layout = await page.evaluate(`({
        ribbonH: Math.round(document.querySelector('.ribbon').getBoundingClientRect().height),
        sidebar: !!document.querySelector('.sidebar'),
        controlbar: !!document.querySelector('.controlbar'),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        winButtons: document.querySelectorAll('.winctl .winbtn').length,
      })`);
      expect(layout).toEqual({
        ribbonH: 48,
        sidebar: false,
        controlbar: false,
        overflow: 0,
        winButtons: 3,
      });
    });
  }, 35000);

  it('opens Spotlight in 0ms with Ctrl+K, filters by Korean 초성, runs command and closes on Esc', async () => {
    await withPage('?fixture=1&lang=ko', async (page) => {
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', code: 'KeyK', modifiers: 2, windowsVirtualKeyCode: 75 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK', modifiers: 2, windowsVirtualKeyCode: 75 });
      await expect.poll(() => page.evaluate("!!document.querySelector('.spotlight')")).toBe(true);

      const dur = await page.evaluate("getComputedStyle(document.querySelector('.spotlight')).transitionDuration");
      expect(dur).toBe('0s');

      await page.send('Input.insertText', { text: 'ㅎㅂ' });
      await expect
        .poll(() => page.evaluate("document.querySelector('.spotlight-item.is-selected .spotlight-item-title')?.textContent"))
        .toBe('흑백 보기');

      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });

      await expect.poll(() => page.evaluate("!!document.querySelector('.spotlight')")).toBe(false);
      await expect.poll(() => page.evaluate("document.querySelector('.frame')?.classList.contains('is-gray')")).toBe(true);

      // Reopen via ribbon chip and dismiss with Esc
      await click(page, '.cmd-chip');
      await expect.poll(() => page.evaluate("!!document.querySelector('.spotlight')")).toBe(true);
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await expect.poll(() => page.evaluate("!!document.querySelector('.spotlight')")).toBe(false);
    });
  }, 25000);

  it('supports inline class stage editing in Master popover, View popover toggles, and Settings theme switch', async () => {
    await withPage('?fixture=1&state=class&lang=ko', async (page) => {
      // Master popover: open and expand first stage inline
      await click(page, '.mode-chip');
      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(true);
      await click(page, '.stage-row');
      await expect.poll(() => page.evaluate("!!document.querySelector('.stage-editor')")).toBe(true);
      // Flex child must not shrink/clip the expanded inline editor inside the scrolling popover
      expect(await page.evaluate("(() => { const el = document.querySelector('.stage-list'); return el.scrollHeight <= el.clientHeight + 1; })()")).toBe(true);

      const beforeSteps = await page.evaluate("document.querySelectorAll('.stage-item').length");
      await click(page, '.pop-master .pop-actions-2 .pop-action'); // Add stage
      await expect.poll(() => page.evaluate("document.querySelectorAll('.stage-item').length")).toBe(beforeSteps + 1);

      // Opening View popover closes Master popover (mutually exclusive)
      await click(page, '.view-chip');
      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-view') && !document.querySelector('.pop-master')")).toBe(true);
      await click(page, '.pop-view .grid-pills .pill:nth-child(2)'); // 3x3
      await expect.poll(() => page.evaluate("!!document.querySelector('.grid-ov')")).toBe(true);

      // Settings popover switches theme to light
      await click(page, '.rb-right .pop-anchor:last-of-type .ibtn');
      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-settings')")).toBe(true);
      await click(page, '.pop-settings .seg:first-of-type .seg-item:nth-of-type(2)');
      await expect.poll(() => page.evaluate("document.documentElement.dataset.theme")).toBe('light');
    });
  }, 25000);
});

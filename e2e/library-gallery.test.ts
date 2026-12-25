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

const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

async function waitForApp(page: Page, query = '') {
  await expect
    .poll(() => page.evaluate("!!document.querySelector('.ribbon')"), { timeout: 25000 })
    .toBe(true);
  if (query.includes('fixture=1')) {
    await expect
      .poll(() => page.evaluate("!!document.querySelector('.frame-layer img') && !!document.querySelector('.folder-chip .chip-meta')"), { timeout: 25000 })
      .toBe(true);
  }
  const themeMatch = query.match(/[?&]theme=(light|dark)/);
  if (themeMatch) {
    await expect
      .poll(() => page.evaluate('document.documentElement.dataset.theme'), { timeout: 10000 })
      .toBe(themeMatch[1]);
  }
}

async function setViewport(page: Page, width: number, height: number) {
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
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

async function pressKey(page: Page, key: string, code: string, windowsVirtualKeyCode: number) {
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode });
}

describe('v5 Settings cogwheel icon & Library mini gallery (E2E)', () => {
  let server: ViteDevServer;
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let origin: string;
  const cacheDir = path.join(os.tmpdir(), `croquis-vite-gallery-e2e-${process.pid}-${Date.now()}`);

  beforeAll(async () => {
    server = await createServer({
      configFile: false,
      plugins: [react()],
      cacheDir,
      logLevel: 'error',
      optimizeDeps: {
        include: [
          'react',
          'react-dom/client',
          'react/jsx-dev-runtime',
          '@tauri-apps/api/core',
          '@tauri-apps/api/window',
          '@tauri-apps/api/event',
          '@tauri-apps/plugin-dialog',
        ],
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

  async function withPage(query: string, viewport: [number, number], run: (page: Page) => Promise<void>) {
    const page = await browser.newPage();
    try {
      await setViewport(page, viewport[0], viewport[1]);
      await page.send('Page.navigate', { url: origin + query });
      await waitForApp(page, query);
      await run(page);
      expect(page.errors).toEqual([]);
    } finally {
      await page.dispose();
    }
  }

  it.each([
    { theme: 'dark', width: 1280, height: 800 },
    { theme: 'light', width: 1280, height: 800 },
    { theme: 'dark', width: 720, height: 600 },
    { theme: 'light', width: 720, height: 600 },
  ])('renders a distinct, unclipped cogwheel i-gear icon in $theme theme at $width × $height', async ({ theme, width, height }) => {
    await withPage(`?fixture=1&lang=ko&theme=${theme}`, [width, height], async (page) => {
      const info = await page.evaluate(`(() => {
        const btn = document.querySelector('.rb-right .pop-anchor:last-of-type .ibtn');
        const pin = document.querySelector('.rb-right .rb-pin');
        const winctl = document.querySelector('.rb-right .winctl');
        const ribbon = document.querySelector('.ribbon');
        const svg = btn?.querySelector('svg');
        const useEl = svg?.querySelector('use');
        const gearSym = document.querySelector('symbol#i-gear');
        const sunSym = document.querySelector('symbol#i-sun');
        if (!btn || !pin || !winctl || !ribbon || !svg || !useEl || !gearSym || !sunSym) {
          return { missing: true };
        }
        const br = btn.getBoundingClientRect();
        const sr = svg.getBoundingClientRect();
        const ur = useEl.getBoundingClientRect();
        const pr = pin.getBoundingClientRect();
        const wr = winctl.getBoundingClientRect();
        const rr = ribbon.getBoundingClientRect();
        const gearPath = gearSym.querySelector('path')?.getAttribute('d') ?? '';
        const sunPath = sunSym.querySelector('path')?.getAttribute('d') ?? '';
        const gearCircle = gearSym.querySelector('circle');
        const sunCircle = sunSym.querySelector('circle');
        return {
          missing: false,
          theme: document.documentElement.dataset.theme,
          href: useEl.getAttribute('href'),
          gearViewBox: gearSym.getAttribute('viewBox'),
          sunViewBox: sunSym.getAttribute('viewBox'),
          gearHasAxleR3: gearCircle?.getAttribute('r') === '3',
          sunHasDiscR4: sunCircle?.getAttribute('r') === '4',
          gearClosed: /[zZ]$/.test(gearPath.trim()),
          sunClosed: /[zZ]/.test(sunPath),
          pathsDistinct: gearPath !== sunPath && gearPath.length > sunPath.length,
          vw: window.innerWidth,
          vh: window.innerHeight,
          btnRect: { left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height },
          svgRect: { left: sr.left, right: sr.right, top: sr.top, bottom: sr.bottom, width: sr.width, height: sr.height },
          useRect: { left: ur.left, right: ur.right, top: ur.top, bottom: ur.bottom, width: ur.width, height: ur.height },
          pinRight: pr.right,
          winctlLeft: wr.left,
          ribbonRect: { left: rr.left, right: rr.right, top: rr.top, bottom: rr.bottom },
        };
      })()`);

      expect(info.missing).toBe(false);
      expect(info.theme).toBe(theme);
      expect(info.href).toBe('#i-gear');
      expect(info.gearViewBox).toBe('0 0 24 24');
      expect(info.sunViewBox).toBe('0 0 24 24');
      expect(info.gearHasAxleR3).toBe(true);
      expect(info.sunHasDiscR4).toBe(true);
      expect(info.gearClosed).toBe(true);
      expect(info.sunClosed).toBe(false);
      expect(info.pathsDistinct).toBe(true);

      // Non-zero, unclipped inside parent button, ribbon, and viewport; no overlap with .rb-pin or .winctl
      expect(info.btnRect.width).toBeGreaterThanOrEqual(24);
      expect(info.btnRect.height).toBeGreaterThanOrEqual(24);
      expect(info.svgRect.width).toBeGreaterThanOrEqual(12);
      expect(info.svgRect.height).toBeGreaterThanOrEqual(12);
      expect(info.useRect.width).toBeGreaterThan(0);
      expect(info.useRect.height).toBeGreaterThan(0);

      expect(info.btnRect.left).toBeGreaterThanOrEqual(info.ribbonRect.left);
      expect(info.btnRect.right).toBeLessThanOrEqual(info.ribbonRect.right);
      expect(info.btnRect.top).toBeGreaterThanOrEqual(0);
      expect(info.btnRect.bottom).toBeLessThanOrEqual(info.vh);

      expect(info.svgRect.left).toBeGreaterThanOrEqual(info.btnRect.left - 0.5);
      expect(info.svgRect.right).toBeLessThanOrEqual(info.btnRect.right + 0.5);
      expect(info.svgRect.top).toBeGreaterThanOrEqual(info.btnRect.top - 0.5);
      expect(info.svgRect.bottom).toBeLessThanOrEqual(info.btnRect.bottom + 0.5);

      expect(info.pinRight).toBeLessThanOrEqual(info.btnRect.left + 0.5);
      expect(info.btnRect.right).toBeLessThanOrEqual(info.winctlLeft + 0.5);
    });
  }, 25000);

  it.each([
    { width: 1280, height: 800 },
    { width: 720, height: 600 },
  ])('supports mini gallery preview, arrow-key isolation, close, and stage jump at $width × $height', async ({ width, height }) => {
    await withPage('?fixture=1&lang=ko', [width, height], async (page) => {
      const initialStage = await page.evaluate(`({
        chipMeta: document.querySelector('.folder-chip .chip-meta')?.textContent ?? '',
        stageSrc: document.querySelector('.frame-layer img')?.getAttribute('src') ?? '',
      })`);
      expect(initialStage.chipMeta).toBe('1 / 8');
      expect(initialStage.stageSrc).toContain('data:image/svg+xml');

      // Open LibraryPopover and confirm mini gallery is visible immediately
      await click(page, '.folder-chip');
      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-library .lib-gallery')")).toBe(true);

      const galleryCheck = await page.evaluate(`(() => {
        const pop = document.querySelector('.pop-library');
        const gal = document.querySelector('.lib-gallery');
        const pr = pop.getBoundingClientRect();
        const gr = gal.getBoundingClientRect();
        const thumbs = Array.from(document.querySelectorAll('.lib-gallery-thumb'));
        return {
          thumbCount: thumbs.length,
          galHeight: gr.height,
          galTopVisible: gr.top >= 0 && gr.top < window.innerHeight,
          popWidthSafe: pr.right <= window.innerWidth + 1 && pr.left >= -1,
          entries: thumbs.map((btn) => ({
            pos: Number(btn.getAttribute('data-gallery-pos')),
            name: btn.getAttribute('title') ?? '',
            src: btn.querySelector('img')?.getAttribute('src') ?? '',
          })),
        };
      })()`);
      expect(galleryCheck.thumbCount).toBe(8);
      expect(galleryCheck.galHeight).toBeGreaterThan(100);
      expect(galleryCheck.galTopVisible).toBe(true);
      expect(galleryCheck.popWidthSafe).toBe(true);

      const target2 = galleryCheck.entries[2];
      const target3 = galleryCheck.entries[3];
      const target5 = galleryCheck.entries[5];

      // Click thumbnail 2 -> preview updates
      await click(page, '.lib-gallery-thumb[data-gallery-pos="2"]');
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target2.name);
      const preview2 = await page.evaluate(`(() => {
        const img = document.querySelector('.lib-gallery-stage img');
        return {
          posText: document.querySelector('.lib-gallery-pos')?.textContent ?? '',
          src: img?.getAttribute('src') ?? '',
          loaded: Boolean(img && img.complete && img.naturalWidth > 0),
        };
      })()`);
      expect(preview2.posText).toBe('3 / 8');
      expect(preview2.src).toBe(target2.src);
      expect(preview2.loaded).toBe(true);

      // Next / Prev buttons in preview
      await click(page, '.lib-gallery-nav button[aria-label="다음 이미지"]');
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target3.name);
      await click(page, '.lib-gallery-nav button[aria-label="이전 이미지"]');
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target2.name);

      // ArrowRight / ArrowLeft inside gallery moves preview ONLY, leaving background main stage unchanged
      await page.evaluate("document.querySelector('.lib-gallery-thumb[data-gallery-pos=\"2\"]')?.focus()");
      await pressKey(page, 'ArrowRight', 'ArrowRight', 39);
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target3.name);

      const stageWhileNavigating = await page.evaluate(`({
        chipMeta: document.querySelector('.folder-chip .chip-meta')?.textContent ?? '',
        stageSrc: document.querySelector('.frame-layer img')?.getAttribute('src') ?? '',
      })`);
      expect(stageWhileNavigating).toEqual(initialStage);

      await pressKey(page, 'ArrowLeft', 'ArrowLeft', 37);
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target2.name);
      expect(
        await page.evaluate(`({
          chipMeta: document.querySelector('.folder-chip .chip-meta')?.textContent ?? '',
          stageSrc: document.querySelector('.frame-layer img')?.getAttribute('src') ?? '',
        })`)
      ).toEqual(initialStage);

      // Close preview panel without closing popover
      await click(page, '.lib-gallery-preview-bar button[aria-label="미리보기 닫기"]');
      await expect.poll(() => page.evaluate("!!document.querySelector('.lib-gallery-preview')")).toBe(false);
      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-library')")).toBe(true);

      // Select thumbnail 5 and click "이 사진 보기" -> closes popover and updates main stage
      await click(page, '.lib-gallery-thumb[data-gallery-pos="5"]');
      await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent")).toBe(target5.name);
      await click(page, '.lib-gallery-preview-actions button.btn-primary');

      await expect.poll(() => page.evaluate("!!document.querySelector('.pop-library')")).toBe(false);
      await expect.poll(() => page.evaluate("document.querySelector('.folder-chip .chip-meta')?.textContent")).toBe('6 / 8');
      await expect.poll(() => page.evaluate("document.querySelector('.frame-layer img')?.getAttribute('src')")).toBe(target5.src);
    });
  }, 30000);

  it('paginates 28+ files via CDP DOM.setFileInputFiles and isolates broken image with i-alert fallback', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'croquis-gallery-files-'));
    try {
      const files: string[] = [];
      for (let i = 1; i <= 28; i++) {
        const filePath = path.join(tmpDir, `pose-${String(i).padStart(2, '0')}.png`);
        await fs.writeFile(filePath, VALID_1X1_PNG);
        files.push(filePath);
      }
      const brokenPath = path.join(tmpDir, 'broken-29.png');
      await fs.writeFile(brokenPath, Buffer.from('not-a-valid-png-image'));
      files.push(brokenPath);

      await withPage('?lang=ko', [1280, 800], async (page) => {
        await page.send('DOM.enable');
        const { root } = await page.send('DOM.getDocument', { depth: -1 });
        const { nodeId } = await page.send('DOM.querySelector', {
          nodeId: root.nodeId,
          selector: 'input[type="file"]:not([webkitdirectory])',
        });
        expect(nodeId).toBeGreaterThan(0);

        await page.send('DOM.setFileInputFiles', { nodeId, files });
        await expect.poll(() => page.evaluate("document.querySelector('.folder-chip .folder-name')?.textContent")).toContain('29장');

        // Open LibraryPopover and verify O(1) 24-item sliding page window (page 1 -> page 2 -> page 1)
        await click(page, '.folder-chip');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.lib-gallery-thumb').length")).toBe(24);
        await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-page-meta')?.textContent ?? ''")).toContain('1–24 / 29');

        // Advance to page 2 -> renders only remaining 5 items (never accumulates > 24), then return to page 1
        await click(page, '.lib-gallery-pager button[aria-label="다음"]');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.lib-gallery-thumb').length")).toBe(5);
        await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-page-meta')?.textContent ?? ''")).toContain('25–29 / 29');
        await click(page, '.lib-gallery-pager button[aria-label="이전"]');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.lib-gallery-thumb').length")).toBe(24);
        await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-page-meta')?.textContent ?? ''")).toContain('1–24 / 29');

        // Locate broken-29.png on whichever page shuffle placed it
        const brokenOnPage1 = await page.evaluate("!!document.querySelector('.lib-gallery-thumb[title=\"broken-29.png\"]')");
        if (!brokenOnPage1) {
          await click(page, '.lib-gallery-pager button[aria-label="다음"]');
          await expect.poll(() => page.evaluate("!!document.querySelector('.lib-gallery-thumb[title=\"broken-29.png\"]')")).toBe(true);
        }

        // Locate broken-29.png, scroll into view to ensure image decode attempt, wait for broken state
        await page.evaluate(`(() => {
          const btn = document.querySelector('.lib-gallery-thumb[title="broken-29.png"]');
          btn?.scrollIntoView({ block: 'center' });
        })()`);
        await expect
          .poll(() => page.evaluate("document.querySelector('.lib-gallery-thumb[title=\"broken-29.png\"]')?.classList.contains('is-broken')"))
          .toBe(true);

        // Select broken-29.png and assert alert placeholder + disabled "이 사진 보기"
        await click(page, '.lib-gallery-thumb[title="broken-29.png"]');
        await expect
          .poll(() => page.evaluate("document.querySelector('.lib-gallery-preview .lib-gallery-name')?.textContent"))
          .toBe('broken-29.png');

        const brokenPreview = await page.evaluate(`(() => {
          const brokenBox = document.querySelector('.lib-gallery-preview .lib-gallery-broken');
          const alertUse = brokenBox?.querySelector('use')?.getAttribute('href') ?? '';
          const openBtn = document.querySelector('.lib-gallery-preview-actions button.btn-primary');
          return {
            hasBrokenBox: Boolean(brokenBox),
            alertUse,
            openDisabled: Boolean(openBtn?.hasAttribute('disabled')),
          };
        })()`);
        expect(brokenPreview).toEqual({
          hasBrokenBox: true,
          alertUse: '#i-alert',
          openDisabled: true,
        });
      });
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }, 40000);

  it('keeps O(1) <=24 mounted thumbs on 60-file wrap and enforces timer-readout toggle, 00:05 clamp, 6-step cap, and mode-switch popover dismissal', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'croquis-regression-60-'));
    try {
      const files: string[] = [];
      for (let i = 1; i <= 60; i++) {
        const filePath = path.join(tmpDir, `img-${String(i).padStart(3, '0')}.png`);
        await fs.writeFile(filePath, VALID_1X1_PNG);
        files.push(filePath);
      }

      await withPage('?lang=ko', [1280, 800], async (page) => {
        await page.send('DOM.enable');
        const { root } = await page.send('DOM.getDocument', { depth: -1 });
        const { nodeId } = await page.send('DOM.querySelector', {
          nodeId: root.nodeId,
          selector: 'input[type="file"]:not([webkitdirectory])',
        });
        await page.send('DOM.setFileInputFiles', { nodeId, files });
        await expect.poll(() => page.evaluate("document.querySelector('.folder-chip .chip-meta')?.textContent")).toBe('1 / 60');

        // P1-1: step backward on stage to item 60 (pos 59), then open gallery -> must mount ONLY 12 thumbs (49-60), NOT 60!
        await click(page, '.timer-group button[aria-label="이전"]');
        await expect.poll(() => page.evaluate("document.querySelector('.folder-chip .chip-meta')?.textContent")).toBe('60 / 60');
        await click(page, '.folder-chip');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.lib-gallery-thumb').length")).toBe(12);
        await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-page-meta')?.textContent ?? ''")).toContain('49–60 / 60');
        // Wrapping forward inside gallery back to item 1 mounts only 24 thumbs (page 1)
        await click(page, '.lib-gallery-nav button[aria-label="다음 이미지"]');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.lib-gallery-thumb').length")).toBe(24);
        await expect.poll(() => page.evaluate("document.querySelector('.lib-gallery-page-meta')?.textContent ?? ''")).toContain('1–24 / 60');
        await click(page, '.folder-chip');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-library')")).toBe(false);

        // P1-2: .timer-readout 1st click opens MasterPopover, 2nd click closes it cleanly
        await click(page, '.timer-readout');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(true);
        await click(page, '.timer-readout');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(false);

        // P2-4: Single mode custom input 00:00 snaps back to 00:05 and stays 00:05 on repeat commit
        await click(page, '.timer-readout');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(true);
        await page.evaluate(`(() => {
          const minInput = document.querySelectorAll('.pop-master .custom-row input')[0];
          const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          proto.call(minInput, '0');
          minInput.dispatchEvent(new Event('input', { bubbles: true }));
          minInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        })()`);
        await expect.poll(() => page.evaluate("Array.from(document.querySelectorAll('.pop-master .custom-row input')).map(i => i.value)")).toEqual(['00', '05']);
        // Commit 00 seconds while already 00:05 -> must NOT get stuck at 00:00
        await page.evaluate(`(() => {
          const secInput = document.querySelectorAll('.pop-master .custom-row input')[1];
          const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          proto.call(secInput, '0');
          secInput.dispatchEvent(new Event('input', { bubbles: true }));
          secInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        })()`);
        await expect.poll(() => page.evaluate("Array.from(document.querySelectorAll('.pop-master .custom-row input')).map(i => i.value)")).toEqual(['00', '05']);

        // P2-5: Class mode 6-step cap disables add button & deleting expanded stage closes editor
        await click(page, '.pop-master .seg-item:nth-of-type(2)');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.stage-item').length")).toBe(4);
        await click(page, '.pop-master .pop-actions-2 .pop-action:first-of-type');
        await click(page, '.pop-master .pop-actions-2 .pop-action:first-of-type');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.stage-item').length")).toBe(6);
        expect(await page.evaluate("document.querySelector('.pop-master .pop-actions-2 .pop-action:first-of-type')?.hasAttribute('disabled')")).toBe(true);
        // Deleting the expanded 6th stage collapses the inline editor instead of opening another
        await click(page, '.stage-editor .stage-del');
        await expect.poll(() => page.evaluate("document.querySelectorAll('.stage-item').length")).toBe(5);
        expect(await page.evaluate("!!document.querySelector('.stage-editor')")).toBe(false);

        // P2-3: Starting class and switching to Single closes MasterPopover before ModeSwitchConfirm appears
        await click(page, '.pop-master button.btn-primary');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(false);
        await click(page, '.mode-chip');
        await expect.poll(() => page.evaluate("!!document.querySelector('.pop-master')")).toBe(true);
        await click(page, '.pop-master .seg-item:first-of-type');
        await expect.poll(() => page.evaluate("!!document.querySelector('.modal')")).toBe(true);
        expect(await page.evaluate("!!document.querySelector('.pop-master')")).toBe(false);
      });
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }, 45000);
});

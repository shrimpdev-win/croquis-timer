import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type SyntheticEvent } from 'react';
import { useT } from '../i18n';
import type { GridColor, GridId } from '../types/croquis';
import { Ico } from './Icons';
import { imageSrc, nextValueMode, startWindowDrag, valueModeKey, zoomToPct, type CroquisApp } from './shared';
import { Button } from './ui/Button';

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cls?: 'em' | 'dim';
}

function gridLines(grid: GridId): { lines: Line[]; labels: Array<{ idx: number; top: number }> } {
  const lines: Line[] = [];
  const labels: Array<{ idx: number; top: number }> = [];
  if (grid === 'thirds') {
    for (const v of [33.333, 66.667]) {
      lines.push({ x1: v, y1: 0, x2: v, y2: 100 }, { x1: 0, y1: v, x2: 100, y2: v });
    }
  } else if (grid === 'cross') {
    lines.push(
      { x1: 50, y1: 0, x2: 50, y2: 100, cls: 'em' },
      { x1: 0, y1: 50, x2: 100, y2: 50, cls: 'em' },
      { x1: 0, y1: 0, x2: 100, y2: 100, cls: 'dim' },
      { x1: 100, y1: 0, x2: 0, y2: 100, cls: 'dim' }
    );
  } else if (grid === 'eight') {
    for (let i = 0; i <= 8; i++) {
      const y = 2 + i * 12;
      lines.push({ x1: 0, y1: y, x2: 100, y2: y, cls: i === 4 ? 'em' : undefined });
      if (i < 8) labels.push({ idx: i + 1, top: y + 6 });
    }
    lines.push({ x1: 50, y1: 0, x2: 50, y2: 100, cls: 'dim' });
  } else if (grid === 'golden') {
    for (const v of [38.197, 61.803]) {
      lines.push({ x1: v, y1: 0, x2: v, y2: 100, cls: 'em' }, { x1: 0, y1: v, x2: 100, y2: v, cls: 'em' });
    }
  }
  return { lines, labels };
}

function GridOverlay({ grid, color }: { grid: GridId; color: GridColor }) {
  if (grid === 'off') return null;
  const { lines, labels } = gridLines(grid);
  return (
    <>
      <svg className={`grid-ov is-${color}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {lines.map((l, i) => (
          <line key={i} className={l.cls} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {labels.map((lb) => (
        <span key={lb.idx} className="grid-label num" style={{ top: `${lb.top}%` }} aria-hidden="true">
          {lb.idx}
        </span>
      ))}
    </>
  );
}

/**
 * v4 A5/B10: 2/3/5-tone posterize driven by the user threshold `t` (0.2–0.8).
 * Luma → a hair of blur (kills the dithered stair-steps at band edges) → a 100-entry discrete table whose
 * band edges are placed around `t`. sRGB interpolation so the bands match what the eye reads as value.
 */
const TONE_LEVELS: Record<2 | 3 | 5, number[]> = { 2: [0.1, 0.93], 3: [0.1, 0.5, 0.93], 5: [0.08, 0.3, 0.5, 0.72, 0.94] };
function toneTable(n: 2 | 3 | 5, t: number): string {
  const spread = n === 2 ? [0] : n === 3 ? [-0.17, 0.17] : [-0.3, -0.1, 0.1, 0.3];
  const edges = spread.map((d) => Math.max(0.02, Math.min(0.98, t + d)));
  const out: string[] = [];
  for (let k = 0; k < 100; k++) {
    const x = (k + 0.5) / 100;
    out.push(String(TONE_LEVELS[n][edges.filter((e) => x >= e).length]));
  }
  return out.join(' ');
}
const LUMA = '.2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  0 0 0 1 0';

function ToneFilters({ threshold }: { threshold: number }) {
  return (
    <svg className="tone-defs" aria-hidden="true" focusable="false">
      <defs>
        {([2, 3, 5] as const).map((n) => {
          const table = toneTable(n, threshold);
          return (
            <filter key={n} id={`tone-${n}`} colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={LUMA} />
              <feGaussianBlur stdDeviation="0.5" edgeMode="duplicate" />
              <feComponentTransfer>
                <feFuncR type="discrete" tableValues={table} />
                <feFuncG type="discrete" tableValues={table} />
                <feFuncB type="discrete" tableValues={table} />
              </feComponentTransfer>
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}

/** Contain-fit, allowing upscale. In compare mode two frames share the width with `gap`. */
function fitBox(bw: number, bh: number, nw: number, nh: number, compare: boolean, gap: number) {
  if (bw <= 0 || bh <= 0 || nw <= 0 || nh <= 0) return { width: 0, height: 0 };
  const aw = compare ? Math.max(0, (bw - gap) / 2) : bw;
  const s = Math.min(aw / nw, bh / nh);
  return { width: Math.floor(nw * s), height: Math.floor(nh * s) };
}

/** Zone 3 photo stage. Spacing is read back from CSS (`--stage-gap`, padding) so JS and CSS never disagree (D08). */
export function StageCanvas({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const stageRef = useRef<HTMLDivElement>(null);
  const framesRef = useRef<HTMLDivElement>(null);
  const natural = useRef({ w: 600, h: 800 });
  const [box, setBox] = useState({ width: 0, height: 0 });

  const src = imageSrc(app.currentItem, app.isNative);
  const quarter = app.rotation === 90 || app.rotation === 270;
  const compare = app.compare && app.hasItems;
  const allBroken = app.hasItems && app.usableCount === 0;

  const refit = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const bw = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const bh = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const gapRaw = framesRef.current ? getComputedStyle(framesRef.current).columnGap : '0';
    const gap = parseFloat(gapRaw) || 0;
    const { w, h } = natural.current;
    setBox(fitBox(bw, bh, quarter ? h : w, quarter ? w : h, compare, gap));
  }, [compare, quarter]);

  useEffect(() => {
    refit();
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => refit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [refit, app.mini, app.miniFrameless]);

  // Ctrl+wheel zoom must be non-passive to cancel browser zoom.
  // v3 §6: zoom toward the cursor — pass its position within the hovered frame (−0.5…0.5).
  const { hasItems, wheelZoomAt } = app;
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!hasItems || !e.ctrlKey) return;
      e.preventDefault();
      const frame =
        (e.target instanceof Element ? e.target.closest<HTMLElement>('.frame') : null) ??
        el.querySelector<HTMLElement>('.frame');
      const r = frame?.getBoundingClientRect();
      const norm = (v: number) => Math.max(-0.5, Math.min(0.5, v - 0.5));
      if (r && r.width && r.height) {
        wheelZoomAt(e.deltaY, norm((e.clientX - r.left) / r.width), norm((e.clientY - r.top) / r.height));
      } else {
        wheelZoomAt(e.deltaY);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [hasItems, wheelZoomAt]);

  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    natural.current = { w: img.naturalWidth || 600, h: img.naturalHeight || 800 };
    refit();
  };

  // v3 §6 / v4 B10: drag-to-pan when zoomed in, or at any zoom while Space is held (pen-friendly).
  const zoomed = zoomToPct(app.zoom) > 100;
  // Space is tap-vs-hold here: a TAP still toggles play (on keyup), a HOLD + drag pans without touching the timer.
  // We claim the keydown in the capture phase with preventDefault — the controller skips defaultPrevented events.
  const [spaceHeld, setSpaceHeld] = useState(false);
  const space = useRef({ held: false, panned: false });
  const live = useRef({ togglePlay: app.togglePlay, blocked: false });
  live.current = {
    togglePlay: app.togglePlay,
    blocked:
      !app.hasItems ||
      app.shortcutsModalOpen ||
      !!app.pendingModeSwitch ||
      !!app.recap ||
      app.langMenuOpen ||
      app.timerPopoverOpen ||
      app.libraryPopoverOpen ||
      app.viewPopoverOpen ||
      app.spotlightOpen,
  };
  useEffect(() => {
    /*
     * Who owns Space? Text entry, dialogs and menus always do. Other controls only when they were reached by
     * KEYBOARD — a pen/mouse click leaves focus on e.g. the Class tab, a toolbar toggle or the routine <select>,
     * and the next Space must still mean play/pause (ux-loop: pen user blocked 3×). `:focus-visible` can't tell:
     * Chrome flips it on as soon as any key is pressed, so we record how each focus was obtained.
     */
    const textEntry =
      'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable], [role="dialog"], [role="alertdialog"], [role="menu"], .pop';
    let modality: 'pointer' | 'keyboard' = 'pointer';
    const focusedBy = new WeakMap<EventTarget, 'pointer' | 'keyboard'>();
    const onPointer = () => {
      modality = 'pointer';
    };
    const onKeyModality = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) modality = 'keyboard';
    };
    const onFocusIn = (e: FocusEvent) => {
      if (e.target) focusedBy.set(e.target, modality);
    };
    const pointerFocused = (el: EventTarget | null): HTMLElement | null =>
      el instanceof HTMLElement && el.closest('button, select, a, input') && focusedBy.get(el) !== 'keyboard' ? el : null;
    const control = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.closest(textEntry)) return true;
      return !!el.closest('button, select, a, input') && !pointerFocused(el);
    };
    const reset = () => {
      space.current = { held: false, panned: false };
      setSpaceHeld(false);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || control(e.target) || live.current.blocked) return;
      e.preventDefault();
      pointerFocused(e.target)?.blur(); // so neither this keydown nor its keyup re-activates the clicked control
      if (e.repeat || space.current.held) return;
      space.current = { held: true, panned: false };
      setSpaceHeld(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !space.current.held) return;
      const { panned } = space.current;
      reset();
      if (!panned) live.current.togglePlay();
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keydown', onKeyModality, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', reset);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('focusin', onFocusIn, true);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keydown', onKeyModality, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('blur', reset);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('focusin', onFocusIn, true);
    };
  }, []);
  const pannable = app.hasItems && (zoomed || spaceHeld);
  const drag = useRef<{ id: number; x: number; y: number; panX: number; panY: number } | null>(null);
  const [panning, setPanning] = useState(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, input, select, a')) return;
    if (pannable) {
      if (space.current.held) space.current.panned = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, panX: app.panX, panY: app.panY };
      setPanning(true);
      return;
    }
    // 100% in the frameless mini window: the photo is the window's drag handle.
    if (app.mini && app.miniFrameless && app.isNative) void startWindowDrag();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    app.setPan(d.panX + (e.clientX - d.x), d.panY + (e.clientY - d.y));
  };
  const endPan = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setPanning(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const scale = app.zoom <= 4 ? app.zoom : app.zoom / 100;
  // v3 polish #5: zoom/pan live on a layer shared by the photo AND its grid, so guides stay on the
  // same anatomy; flip mirrors only the photo (grid labels must stay readable). --z counter-scales labels.
  const layerStyle = {
    transform: `translate(${app.panX}px, ${app.panY}px) scale(${scale})`,
    '--z': String(scale),
  } as CSSProperties;
  // Flips act in SCREEN axes after rotation (scale written left of rotate), so "flip" always mirrors what you see.
  const sx = app.flip ? -1 : 1;
  const sy = app.flipV ? -1 : 1;
  const turn = `scale(${sx}, ${sy}) rotate(${app.rotation}deg)`;
  const imgStyle =
    sx === 1 && sy === 1 && !app.rotation
      ? undefined
      : { transform: quarter ? `translate(-50%, -50%) ${turn}` : turn };
  const frameStyle = box.width
    ? ({ width: `${box.width}px`, height: `${box.height}px`, '--fw': `${box.width}px`, '--fh': `${box.height}px` } as CSSProperties)
    : undefined;
  const rot = quarter ? ' is-rot' : '';
  const toneCls = app.valueMode === 'gray' ? 'is-value' : `is-${app.valueMode}`;

  return (
    <div
      ref={stageRef}
      className={`stage${app.zenHidden ? ' is-zen' : ''}${pannable ? ' is-pannable' : ''}${panning ? ' is-panning' : ''}`}
      aria-label={t('a11y.canvas')}
      onDoubleClick={() => {
        if (app.hasItems && app.doubleClickPlay) app.togglePlay();
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
    >
      {allBroken ? (
        <div className="stage-fallback" role="alert">
          <span className="empty-tile is-danger" aria-hidden="true">
            <Ico id="i-alert" size={20} />
          </span>
          <h1 className="empty-title">{t('stage.broken.title')}</h1>
          <p className="empty-body">{t('stage.broken.body')}</p>
          <div className="empty-actions">
            <Button variant="primary" size="lg" icon="i-folder" onClick={() => void app.pickFolder()}>
              {t('stage.broken.choose')}
            </Button>
          </div>
        </div>
      ) : (
        <div ref={framesRef} className={`frames${compare ? ' is-compare' : ''}`}>
          {compare && app.valueMode !== 'gray' && <ToneFilters threshold={app.toneThreshold} />}
          <div className={`frame${rot}${app.gray && !compare ? ' is-gray' : ''}`} style={frameStyle}>
            {src ? (
              <div className="frame-layer" style={layerStyle}>
                <img
                  src={src}
                  alt={t('stage.imageAlt')}
                  style={imgStyle}
                  onLoad={onLoad}
                  onError={app.markCurrentBroken}
                  draggable={false}
                />
                <GridOverlay grid={app.grid} color={app.gridColor} />
              </div>
            ) : (
              app.hasItems && (
                <div className="frame-broken">
                  <Ico id="i-alert" size={20} />
                  <b>{t('stage.broken.title')}</b>
                  <span>{t('stage.broken.body')}</span>
                </div>
              )
            )}
            {compare && <span className="frame-tag">{t('stage.original')}</span>}
          </div>

          {compare && (
            <div className={`frame${rot} ${toneCls}`} style={frameStyle}>
              {src && (
                <div className="frame-layer" style={layerStyle}>
                  <img src={src} alt={t('stage.valueAlt')} style={imgStyle} draggable={false} />
                  <GridOverlay grid={app.grid} color={app.gridColor} />
                </div>
              )}
              {/* The badge is the switch — one click walks Gray → 2 → 3 → 5 tones. */}
              <button
                type="button"
                className="frame-tag frame-tag-btn"
                title={t('stage.toggleValueMode')}
                aria-label={`${t('stage.value')} · ${t(valueModeKey(app.valueMode))} — ${t('stage.toggleValueMode')}`}
                onClick={() => app.setValueMode(nextValueMode(app.valueMode))}
                onDoubleClick={(e) => e.stopPropagation()}
              >
                <span>
                  {t('stage.value')} · {t(valueModeKey(app.valueMode))}
                </span>
                <Ico id="i-swap" size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

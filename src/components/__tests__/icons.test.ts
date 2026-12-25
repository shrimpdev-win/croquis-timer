import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { IconDefs } from '../Icons';

function extractSymbol(markup: string, id: string): { attrs: string; body: string } | null {
  const re = new RegExp(`<symbol([^>]*\\bid="${id}"[^>]*)>([\\s\\S]*?)</symbol>`);
  const match = markup.match(re);
  if (!match) return null;
  return { attrs: match[1], body: match[2] };
}

function parsePathBounds(d: string): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  closed: boolean;
} {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let closed = false;

  const record = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  const num = () => Number(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    switch (cmd) {
      case 'M':
      case 'm': {
        const rel = cmd === 'm';
        let first = true;
        while (isNum()) {
          const x = num() + (rel ? cx : 0);
          const y = num() + (rel ? cy : 0);
          cx = x;
          cy = y;
          if (first) {
            sx = x;
            sy = y;
            first = false;
            cmd = rel ? 'l' : 'L';
          }
          record(cx, cy);
        }
        break;
      }
      case 'L':
      case 'l': {
        const rel = cmd === 'l';
        while (isNum()) {
          cx = num() + (rel ? cx : 0);
          cy = num() + (rel ? cy : 0);
          record(cx, cy);
        }
        break;
      }
      case 'H':
      case 'h': {
        const rel = cmd === 'h';
        while (isNum()) {
          cx = num() + (rel ? cx : 0);
          record(cx, cy);
        }
        break;
      }
      case 'V':
      case 'v': {
        const rel = cmd === 'v';
        while (isNum()) {
          cy = num() + (rel ? cy : 0);
          record(cx, cy);
        }
        break;
      }
      case 'A':
      case 'a': {
        const rel = cmd === 'a';
        while (isNum()) {
          const rx = num();
          const ry = num();
          num(); // x-axis-rotation
          num(); // large-arc-flag
          num(); // sweep-flag
          const nx = num() + (rel ? cx : 0);
          const ny = num() + (rel ? cy : 0);
          // Conservative check: endpoints stay inside bounds; also verify arc radii are finite
          expect(Number.isFinite(rx) && Number.isFinite(ry)).toBe(true);
          cx = nx;
          cy = ny;
          record(cx, cy);
        }
        break;
      }
      case 'Z':
      case 'z': {
        closed = true;
        cx = sx;
        cy = sy;
        record(cx, cy);
        break;
      }
      default:
        throw new Error(`Unexpected SVG path command: ${cmd}`);
    }
  }

  return { minX, maxX, minY, maxY, closed };
}

describe('IconDefs sprite: i-gear vs i-sun', () => {
  const markup = renderToStaticMarkup(IconDefs());

  it('defines both i-gear and i-sun on a 24x24 viewBox', () => {
    const gear = extractSymbol(markup, 'i-gear');
    const sun = extractSymbol(markup, 'i-sun');

    expect(gear).not.toBeNull();
    expect(sun).not.toBeNull();
    expect(gear!.attrs).toContain('viewBox="0 0 24 24"');
    expect(sun!.attrs).toContain('viewBox="0 0 24 24"');
  });

  it('renders i-gear as a closed cogwheel outline with a central r=3 axle, distinct from i-sun rays', () => {
    const gear = extractSymbol(markup, 'i-gear')!;
    const sun = extractSymbol(markup, 'i-sun')!;

    // i-gear: central circle (r="3") + single closed cogwheel path
    expect(gear.body).toMatch(/<circle[^>]*cx="12"[^>]*cy="12"[^>]*r="3"/);
    const gearPathMatch = gear.body.match(/<path[^>]*d="([^"]+)"/);
    expect(gearPathMatch).not.toBeNull();
    const gearPath = gearPathMatch![1];
    expect(/[zZ]$/.test(gearPath.trim())).toBe(true);

    // i-sun: center disc (r="4") + radiating open line segments (no closed outline)
    expect(sun.body).toMatch(/<circle[^>]*cx="12"[^>]*cy="12"[^>]*r="4"/);
    const sunPathMatch = sun.body.match(/<path[^>]*d="([^"]+)"/);
    expect(sunPathMatch).not.toBeNull();
    expect(/[zZ]/.test(sunPathMatch![1])).toBe(false);
    expect(gearPath).not.toBe(sunPathMatch![1]);
  });

  it('keeps all i-gear path coordinates inside the 24x24 viewBox with 1.5px stroke clearance', () => {
    const gear = extractSymbol(markup, 'i-gear')!;
    const gearPath = gear.body.match(/<path[^>]*d="([^"]+)"/)![1];
    const bounds = parsePathBounds(gearPath);

    expect(bounds.closed).toBe(true);
    // Stroke width is 1.5 (half-stroke = 0.75); keep full stroked geometry well inside [0, 24].
    const halfStroke = 0.75;
    expect(bounds.minX - halfStroke).toBeGreaterThanOrEqual(0.5);
    expect(bounds.maxX + halfStroke).toBeLessThanOrEqual(23.5);
    expect(bounds.minY - halfStroke).toBeGreaterThanOrEqual(0.5);
    expect(bounds.maxY + halfStroke).toBeLessThanOrEqual(23.5);
  });
});

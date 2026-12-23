import { beforeAll, expect, test, vi } from 'vitest';
import type { Snowfall as Snow } from '../../src/city/winter';

let Snowfall: typeof Snow;
beforeAll(async () => {
  // season.ts reads the address as it loads.
  vi.stubGlobal('location', { search: '' });
  ({ Snowfall } = await import('../../src/city/winter'));
});

/** Flakes drawn in each cell of a 4 × 2 grid over the view. */
function grid(snow: Snow, sw: number, sh: number, dt = 1 / 60) {
  const cells = Array(8).fill(0) as number[];
  const S = { fillStyle: '', fillRect: (x: number, y: number) => { cells[Math.floor((y / sh) * 2) * 4 + Math.floor((x / sw) * 4)]++; } };
  snow.draw(S as unknown as CanvasRenderingContext2D, dt, 0, 0, sw, sh, 1, 1, () => false);
  return cells;
}

test('snow covers the whole view evenly at once when the view grows', () => {
  const snow = new Snowfall();
  for (let i = 0; i < 600; i++) grid(snow, 401, 201);
  for (const [sw, sh] of [[1001, 501], [1921, 1081]]) {
    const each = (sw * sh * 0.0024) / 8;
    for (const n of grid(snow, sw, sh)) {
      expect(n).toBeGreaterThan(each * 0.6);
      expect(n).toBeLessThan(each * 1.4);
    }
  }
});

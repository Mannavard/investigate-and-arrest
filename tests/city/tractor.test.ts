import { beforeAll, expect, test, vi } from 'vitest';

type Winter = typeof import('../../src/city/winter');
type Gen = typeof import('../../src/city/gen');
let Tractors: Winter['Tractors'], g: Gen;
beforeAll(async () => {
  vi.stubGlobal('location', { search: '' });
  ({ Tractors } = await import('../../src/city/winter'));
  g = await import('../../src/city/gen');
});

/** Six of them on bare pavements with nobody about. */
const make = () => new Tractors({ scrape: () => 0, heap: () => 0 } as never, { add: () => ({}), move: () => 0, any: () => false } as never);

test('a tractor does not drive through a place the police have taped off, looked at or not', () => {
  for (const watched of [true, false]) {
    const all = make(), t = all.all[0];
    // The tape lies across the pavement, half a block ahead of the first.
    const [[ax, ay], [bx, by]] = [t.pts[0], t.pts[1]], cx = (ax + bx) / 2 / g.T, cy = (ay + by) / 2 / g.T;
    t.seg = 0; t.s = 0; t.x = ax; t.y = ay;
    const box = { x0: cx - 3, y0: cy - 3, x1: cx + 3, y1: cy + 3 }, start = [t.bx, t.by];
    for (let s = 0; s < 1200; s++) {
      all.tick(1, () => watched, 23 * 3600 + s, box);
      for (const q of all.all) expect(q.x / g.T > box.x0 && q.x / g.T < box.x1 && q.y / g.T > box.y0 && q.y / g.T < box.y1, `watched ${watched}, second ${s}`).toBe(false);
    }
    // Nobody looks: it is off to another block. Under his eyes it only stands and waits.
    expect(t.bx === start[0] && t.by === start[1]).toBe(watched);
  }
});

test('with no tape about it goes on round its block', () => {
  const all = make(), t = all.all[0], was = [t.x, t.y];
  for (let s = 0; s < 30; s++) all.tick(1, () => true, 23 * 3600 + s);
  expect(Math.hypot(t.x - was[0], t.y - was[1])).toBeGreaterThan(50);
});

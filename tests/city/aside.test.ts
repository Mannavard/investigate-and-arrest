import { describe, expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { smokes, SPEED, T } = await import('../../src/city/gen');
const { Asides } = await import('../../src/city/aside');
const { World } = await import('../../src/city/engine/world');
const { Layer, MACHINE_STOPS_FOR, TRACTOR, WALKER } = await import('../../src/city/core/bodies');

describe('letting the snow tractor by', () => {
  // The tractor drives east along y = 0, the kerb to the north; people at every width of the pavement.
  for (const lat of [-14, -11, -7, -5, 0, 5, 11]) it(`stands ${lat} px from its line: steps aside, it passes, he is back`, () => {
    const world = new World();
    const m = { x: 0, y: 0, dx: 1, dy: 0 };
    const home = { x: 100 / T, y: -lat / T };
    const body = world.add(Layer.PERSON, WALKER, 100, -lat);
    const asides = new Asides();
    const dt = 1 / 30;
    let waited = 0;
    let at = home;
    for (let k = 0; k < 40 / dt; k++) {
      const st = 9 * dt;
      if (world.any(TRACTOR, { x: m.x + st, y: 0, a: 0 }, MACHINE_STOPS_FOR, null, 2)) waited += dt; else m.x += st;
      const s = asides.step(1, home.x, home.y, [m], dt);
      const next = s ?? home;
      expect(Math.hypot(next.x - at.x, next.y - at.y)).toBeLessThan(SPEED * dt + 1e-6);
      at = next;
      // On the pavement all the while: 18 px either side of its middle.
      expect(Math.abs(at.y * T)).toBeLessThan(18 - 3);
      world.move(body, at.x * T, at.y * T);
    }
    expect(waited).toBeLessThan(1);
    expect(m.x).toBeGreaterThan(200);
    expect(at.x).toBeCloseTo(home.x); expect(at.y).toBeCloseTo(home.y);
  });

  it('one being talked to stays where he is', () => {
    const s = new Asides().step(1, 1, 0, [{ x: 0, y: 0, dx: 1, dy: 0 }], 1, true)!;
    expect([s.x, s.y, s.moving]).toEqual([1, 0, false]);
  });
});

describe('smoking', () => {
  it('is a few minutes at a time, and the evening out lasts as long as before', () => {
    const place = { k: 'out', x: 1, y: 1, what: 'с компанией', act: 'smoke' } as const;
    for (let n = 0; n < 200; n++) for (const min of [80, 137, 220]) {
      const st = smokes(place, min * 60, n);
      const lit = st.filter((s) => s.place.act === 'smoke');
      expect(lit.length).toBeGreaterThan(0);
      for (const s of st) expect(s.until).toBeGreaterThan(0);
      for (const s of lit) expect(s.until).toBeLessThanOrEqual(7 * 60);
      expect(st.reduce((a, s) => a + s.until + 60, -60)).toBe(min * 60);
    }
  });
});

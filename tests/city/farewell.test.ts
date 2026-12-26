import { describe, expect, it } from 'vitest';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
// Just enough of a page for the windows' modules, and for the picture of the notebook in his hands.
const any: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any as object });
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener: () => {}, document: any, Image: any, getComputedStyle: any, Path2D: any, ResizeObserver: any, matchMedia: any, window: { setTimeout: (f: () => void) => f() }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
const { generateCity } = await import('../../src/city/gen');
const { Farewell } = await import('../../src/city/farewell');
const { tableAt, atBars } = await import('../../src/city/caseui');

const cities = [1, 3, 11, 42].map((s) => generateCity(s));

describe('the goodbye', () => {
  it('Gus gives the notebook once, and goes out of the building, whatever he is told', () => {
    for (const city of cities) for (const pick of [0, 1, 2, -1]) {
      const b = city.buildings.find((q) => q.kind === 'police')!, det = { x: 0, y: 0, b: b.id, f: 0 };
      let given = 0, done = 0;
      const said: string[] = [];
      const dlg = {
        low: 0,
        show: (p: { text: string }[], then: () => void) => { said.push(...p.map((x) => x.text)); then(); },
        choose: (_w: unknown, _t: string, rows: { run: () => void }[], leave: () => void) => (pick < 0 ? leave() : rows[pick].run()),
      };
      const f = new Farewell(b, dlg as never, det, () => 'with', () => ({ name: 'Гас' }) as never, () => {}, () => { given++; }, () => { done++; });
      Object.assign(det, { x: f.at.x, y: f.at.y + 1, f: f.at.f });
      expect(f.reach).not.toBeNull();
      f.talk();
      expect(f.waits).toBe(false);
      for (let i = 0; i < 4000 && !f.gone; i++) f.tick(0.1);
      expect([f.gone, given, done]).toEqual([true, 1, 1]);
      expect(said.at(-1)).toBe('Удачи, детектив.');
    }
  });
});

describe('what the cases leave', () => {
  it('every flat has a table for the notebook, and one can walk up to it', () => {
    for (const city of cities) for (const u of city.units) {
      const b = city.buildings[u.b];
      if (u.kind === 'flat' && b.kind === 'flat') expect(tableAt(b, u), `${b.address}, ${u.id}`).not.toBeNull();
    }
  });
  it('one stands before a cell only on its own tier and by its own bars', () => {
    const b = { x: 10, y: 20 } as never, tier = { f: 1, x: 4, y: 5 };
    expect(atBars({ x: 14.5, y: 25.5, f: 1 }, b, tier)).toBe(true);
    expect(atBars({ x: 14.5, y: 25.5, f: 0 }, b, tier)).toBe(false);
    expect(atBars({ x: 17.5, y: 25.5, f: 1 }, b, tier)).toBe(false);
    expect(atBars({ x: 14.5, y: 25.5, f: 1 }, b, undefined)).toBe(false);
  });
});

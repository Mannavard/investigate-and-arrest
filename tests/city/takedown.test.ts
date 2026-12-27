import { describe, expect, it } from 'vitest';
import type { CaseUI, Host } from '../../src/city/caseui';
import type { Force } from '../../src/city/danger';
import type { Dialogue } from '../../src/city/dialogue';
import type { Person, Pt } from '../../src/city/gen';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { locate, cutAt } = await import('../../src/city/move');
const { Takedown, PATIENCE, goTo } = await import('../../src/city/takedown');

const city = generateCity(3), T0 = 23 * 3600;
const kerb = (b: { door: Pt; front: string }) => ({ x: b.door.x, y: b.door.y + (b.front === 'S' ? 2 : -2) });
const sleeper = city.people.find((p) => { const w = locate(city, p, T0); return p.home !== null && w.b === city.units[p.home].b && w.place?.k === 'in' && !w.moving && locate(city, p, T0 + 7200).b === w.b; })!;

/** The street where a car gets anywhere in five minutes, and what the case is told. */
const scene = () => {
  const segs = sleeper.segs, at = locate(city, sleeper, T0), det = { x: at.x, y: at.y, b: at.b, f: at.f, half: false };
  const o = { t: T0, rung: [] as string[], took: [] as [Person, Force, unknown][], gone: 0, due: [] as { u: { onThere: ((t: number) => void) | null; state: string; since: number }; t: number }[] };
  const units: unknown[] = [];
  const squad = {
    units, doorSpot: (b: object) => ({ b }), spotNear: () => null, retire: () => { o.gone++; },
    send: (_: unknown, to: { b: { door: Pt; front: string } }, t: number) => { const u = { onThere: null, state: 'drive', since: 0, to, walk() { return kerb(this.to.b); } }; units.push(u); o.due.push({ u, t: t + 300 }); return u; },
  };
  const ui = {
    ruling: { open: false, quiet: false, wanted: false, suicide: false }, squad, police: city.buildings.find((b) => b.kind === 'police')!, dispatcher: {}, warrants: new Set<number>([sleeper.id]), shooting: false, wild: false, renderBoard() {},
    ring: (_: unknown, text: string) => o.rung.push(text), taken: (p: Person, f: Force, u: unknown) => o.took.push([p, f, u]),
    pin: (p: Person, t: number) => { const place = { ...locate(city, p, t).place! }; p.segs = [...cutAt(p.segs ?? [], t), { k: 'stay', place, t0: t, t1: Infinity }]; return place; },
  };
  const make = () => new Takedown(ui as unknown as CaseUI, {} as Dialogue, { city, det, now: () => o.t } as unknown as Host);
  const step = (T: InstanceType<typeof Takedown>, secs: number) => { for (const end = o.t + secs; o.t < end;) { o.t += 5; for (const d of o.due.splice(0)) if (o.t >= d.t) { d.u.state = 'there'; d.u.since = d.t; d.u.onThere?.(o.t); } else o.due.push(d); T.tick(o.t); } };
  return { o, ui, det, make, step, done: () => { sleeper.segs = segs; } };
};

describe('those who come to take a man in', () => {
  it('drive, wait for the detective, go up to him and stand round him, each in his own place', () => {
    for (const [force, count] of [['patrol', 2], ['swat', 4]] as const) {
      const s = scene(), T = s.make(), far = { ...s.det };
      Object.assign(s.det, { b: -1, x: far.x + 200, y: far.y + 200 });
      T.order(sleeper, force, false);
      expect(T.due).toBe(sleeper);
      s.step(T, 400);
      expect(T.state).toBe('группа ждёт у входа');
      expect(s.o.rung).toHaveLength(1);
      expect(s.o.took).toHaveLength(0);
      Object.assign(s.det, far);
      s.step(T, 5);
      expect(T.holds(sleeper)).toBe(true);
      s.step(T, 600);
      expect(s.o.took.map((x) => [x[0], x[1]])).toEqual([[sleeper, force]]);
      const { x, y } = locate(city, sleeper, s.o.t), at = T.walkers;
      expect(at).toHaveLength(count);
      expect(new Set(at.map((w) => `${w.x}:${w.y}`)).size).toBe(count);
      for (const w of at) expect(Math.hypot(w.x - x, w.y - y)).toBeLessThan(8);
      T.back(s.o.t, true);
      expect(T.leavesAt(sleeper)).toBeGreaterThan(s.o.t);
      s.step(T, 600);
      expect(T.busy).toBe(false);
      expect(s.o.gone).toBe(0);
      s.done();
    }
  });
  it('go no further than the door without a paper, and leave when nobody comes', () => {
    const s = scene(), T = s.make();
    s.ui.warrants.clear();
    T.order(sleeper, 'patrol', false);
    s.step(T, 400);
    expect(s.o.rung[0]).toContain('ордера нет');
    s.step(T, PATIENCE + 60);
    expect([T.busy, s.o.took.length, s.o.gone]).toEqual([false, 0, 1]);
    s.done();
  });
  it('go on from a save made half way', () => {
    const s = scene(), T = s.make();
    T.order(sleeper, 'swat', false);
    s.step(T, 100);
    const A = s.make();
    A.load(JSON.parse(JSON.stringify(T.save())));
    s.step(A, 220);
    expect(A.holds(sleeper)).toBe(true);
    const B = s.make(), kept = JSON.parse(JSON.stringify(A.save()));
    B.load(kept);
    s.step(B, 600);
    expect(s.o.took).toHaveLength(1);
    expect(B.walkers).toHaveLength(4);
    s.done();
  });
  it('find a place by a man in the street too', () => {
    const b = city.buildings.find((x) => x.kind === 'flat')!, at = { x: b.door.x + 0.5, y: kerb(b).y + 0.5 };
    const { men } = goTo(city, 4, kerb(b), T0, { b: -1, f: 0, ...at });
    const spots = men.map((m) => locate(city, m.p, T0 + 3600));
    expect(new Set(spots.map((w) => `${w.x}:${w.y}`)).size).toBe(4);
    for (const w of spots) expect(Math.hypot(w.x - at.x, w.y - at.y)).toBeLessThan(5);
  });
});

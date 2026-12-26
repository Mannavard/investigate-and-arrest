import { describe, expect, it } from 'vitest';
import type { Case } from '../../src/city/case';
import type { Show } from '../../src/city/crew';
import type { City } from '../../src/city/gen';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { locate } = await import('../../src/city/move');
const { atScene, atStation, doctorSpot, handAt, labSpot } = await import('../../src/city/crew');

const T0 = 23 * 3600;
const all: { city: City; k: Case; name: string }[] = [];
for (const seed of [1, 7, 11, 42]) for (const kind of ['known', 'stranger'] as const) { const city = generateCity(seed), k = makeCase(city, 1, kind); if (k) all.push({ city, k, name: `${seed} ${kind}` }); }
const kerb = (b: { door: { x: number; y: number }; front: string }) => ({ x: b.door.x, y: b.door.y + (b.front === 'S' ? 2 : -2) });
const kinds = (k: Case) => k.clues.filter((c) => c.takeable).map((c) => c.kind);

/** No two of them on one tile while they work; the two with the stretcher keep together. */
function sound(city: City, s: Show, name: string) {
  let apart = 0, n = 0;
  for (let t = s.hands[0].t0; t < s.end; t += 1) {
    const at = s.hands.map((h) => handAt(city, h, t));
    for (const p of at) if (p) expect(Number.isFinite(p.x + p.y), name).toBe(true);
    const still = at.filter((p) => p?.job).map((p) => `${p!.b}:${p!.f}:${Math.floor(p!.x)}:${Math.floor(p!.y)}`);
    expect(new Set(still).size, `${name}: at ${t - s.hands[0].t0}`).toBe(still.length);
    if (s.carry && t > s.carry[0] + 2 && t < s.carry[1] - 3 && at[0] && at[1] && at[0].b === at[1].b && at[0].f === at[1].f) { n++; if (Math.hypot(at[0].x - at[1].x, at[0].y - at[1].y) > 3) apart++; }
  }
  if (s.carry) { expect(n, name).toBeGreaterThan(0); expect(apart / n, `${name}: the stretcher`).toBeLessThan(0.1); }
}

describe('the technicians', () => {
  it('at any scene: photographed, bagged, the body last, and out within the half hour', () => {
    expect(all.length).toBeGreaterThan(6);
    for (const { city, k, name } of all) {
      const s = atScene(city, k, kerb(k.b), T0, { kinds: kinds(k), missed: kinds(k) }), what = s.deeds.map((d) => d.do);
      expect(what, name).toEqual(['found', 'found', 'bag', 'bag', 'wrap', 'lift']);
      for (const d of s.deeds) if (d.do === 'bag') { const c = k.clues.find((x) => x.kind === d.kind)!; expect(s.hands[0].jobs.some((j) => j.act === 'photo' && j.x === c.x && j.y === c.y && j.t1 < d.t), `${name}: ${d.kind} photographed first`).toBe(true); }
      expect(s.hands.length, `${name}: the examiner is not among them`).toBe(3);
      expect((s.end - T0) / 60, name).toBeGreaterThan(8);
      expect((s.end - T0) / 60, name).toBeLessThan(30);
      sound(city, s, name);
    }
  });
  it('at any station: the body on the table, the bags in the laboratory', () => {
    for (const { city, name } of all.filter((_, i) => i % 2 === 0)) {
      const b = city.buildings.find((x) => x.kind === 'police')!, s = atStation(city, b, kerb(b), T0, true);
      expect(s.deeds.map((d) => d.do).sort(), name).toEqual(['doctor', 'lab', 'table']);
      expect(s.hands.length, name).toBe(3);
      // The two experts have places of their own, clear of each other, of whoever is on duty and of the hands at work.
      const spot = doctorSpot(city, b)!, his = labSpot(city, b)!;
      expect(his, name).not.toBeNull();
      expect(Math.hypot(his.x - spot.x, his.y - spot.y), name).toBeGreaterThan(1);
      for (const h of s.hands) for (const j of h.jobs) { const p = locate(city, h.p, (j.t0 + j.t1) / 2); for (const e of [spot, his]) expect([Math.floor(p.x) - b.x, Math.floor(p.y) - b.y], name).not.toEqual([e.x, e.y]); }
      expect(s.deeds.findIndex((d) => d.do === 'doctor'), name).toBeGreaterThan(s.deeds.findIndex((d) => d.do === 'table'));
      for (const e of [spot, his]) expect(city.people.some((q) => q.crew && q.stays.some((x) => x.place.k === 'in' && x.place.b === b.id && x.place.f === e.f && x.place.x === e.x && x.place.y === e.y)), name).toBe(false);
      sound(city, s, name);
    }
  });
});

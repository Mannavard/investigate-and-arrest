import { describe, expect, it } from 'vitest';
import type { Case } from '../../src/city/case';
import type { City } from '../../src/city/gen';
import type { HomeSpot } from '../../src/city/home';

Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
(globalThis as { location?: unknown }).location ??= { search: '' };
const { GEN, buildCity } = await import('../../src/city/world');
const { dealCase } = await import('../../src/city/case');
const { homeSpots } = await import('../../src/city/home');
const { hideIn } = await import('../../src/city/hide');
const { footprint } = await import('../../src/city/devices');
const { kindIn } = await import('../../src/city/grill');
const { armed } = await import('../../src/city/danger');

const laid = (city: City, k: Case, unit: number): HomeSpot[] => {
  const s = homeSpots(city, unit, k.victim);
  hideIn(k, city, unit, s, k.hand.way === 'gun' ? city.units[unit].residents.map((id) => city.people[id]).filter((p) => armed(city, p, k.n)) : []);
  return s;
};
const takes = (spots: HomeSpot[]) => spots.flatMap((s) => s.items.flatMap((i) => (i.ev?.take ? [{ s, i, t: i.ev.take }] : [])));

describe('what a search is for lies in the home', () => {
  const met = { gun: 0, blade: 0, wallet: 0 }, moved = { killer: 0, other: 0 }, where = new Map<string, Set<string>>();
  for (let seed = 1; seed <= 9; seed++) it(`city ${seed}: every suspect's home has all of it, each thing once, in the picture`, { timeout: 60_000 }, () => {
    const city = buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, 0);
    for (let n = 1; n <= 5; n++) {
      const was = city.people.map((q) => [q.stays, q.segs, q.links] as const), k = dealCase(city, n)!;
      for (const p of new Set([k.killer, ...k.suspects.map((s) => s.p)])) {
        const spots = laid(city, k, p.home!), all = takes(spots), at = `${seed}/${n} ${p.id}`;
        const has = (kind: string) => all.filter((x) => x.t.kind === kind && x.t.pid === p.id);
        expect([has('coat').length, has('shoes').length], at).toEqual([1, 1]);
        const found = !!k.secrets?.some((s) => s.kind === 'found' && s.p === p), blade = p === k.killer && k.hand.way === 'blade', gun = k.hand.way === 'gun' && armed(city, p, k.n);
        expect([has('wallet').length, has('blade').length, has('gun').length], at).toEqual([Number(found), Number(blade), Number(gun)]);
        // The pistol of a killing laid out as a suicide lies by the body; at his home there are the keys.
        expect(has('keys').length, at).toBe(Number(p === k.killer && !!k.staged));
        if (p === k.killer && k.hand.way === 'gun' && !k.staged) expect(gun, at).toBe(true);
        for (const { s, i, t } of all) {
          const [w, h] = footprint(i.art, i.k, i.rot);
          expect(i.x >= 0 && i.y >= 0 && i.x + w <= 256 && i.y + h <= 192, `${at} ${t.kind} at ${s.id}: ${i.x},${i.y} ${w}x${h}`).toBe(true);
          expect(i.ev!.text, at).not.toMatch(/undefined|null|NaN/);
          if (t.kind === 'gun' || t.kind === 'blade' || t.kind === 'wallet') { met[t.kind]++; const kind = kindIn(k, city.people[t.pid]); where.set(kind, (where.get(kind) ?? new Set()).add(s.surf)); }
          // Nothing lies wholly under another: it can be clicked.
          if (t.kind !== 'coat' && t.kind !== 'shoes') expect(s.items.slice(s.items.indexOf(i) + 1).some((o) => { const [ow, oh] = footprint(o.art, o.k, o.rot); return o.x <= i.x && o.y <= i.y && o.x + ow >= i.x + w && o.y + oh >= i.y + h; }), `${at} ${t.kind} under something at ${s.id}`).toBe(false);
        }
        const keys = spots.flatMap((s) => s.items.map((i) => i.ev!.key));
        expect(new Set(keys).size, at).toBe(keys.length);
        if (/Мокрое|сырое|Вычищено|Вывернуто|в глубине/.test(has('coat')[0].i.said!)) moved[p === k.killer ? 'killer' : 'other']++;
        expect(JSON.stringify(takes(laid(city, k, p.home!)).map((x) => [x.s.id, x.i.x, x.i.y, x.i.said]))).toBe(JSON.stringify(all.map((x) => [x.s.id, x.i.x, x.i.y, x.i.said])));
      }
      city.people.forEach((q, i) => { [q.stays, q.segs, q.links] = was[i]; });
    }
  });
  it('a gun, a knife and a wallet are all met; a coat put away does not name the killer', () => {
    for (const kind of ['gun', 'blade', 'wallet'] as const) expect(met[kind], kind).toBeGreaterThan(1);
    expect(moved.other).toBeGreaterThan(moved.killer / 4);
  });
  it('each nature has its own places', () => {
    for (const s of where.get('sly') ?? []) expect(['toilet', 'shelf']).toContain(s);
    expect(where.size).toBeGreaterThan(2);
  });
});

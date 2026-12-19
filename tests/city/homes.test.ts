import { describe, expect, it } from 'vitest';
import type { City } from '../../lab/city/gen';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, sleepRoom, FT } = await import('../../lab/city/gen');
const { locate } = await import('../../lab/city/move');

/** Night, when everyone is in bed: 4 a.m. of the lab's window. */
const NIGHT = 28 * 3600;

function check(city: City) {
  for (const u of city.units) {
    if (u.kind !== 'flat' && u.kind !== 'house') continue;
    const home = u.residents.map((id) => city.people[id]).filter((p) => !p.gone);
    expect(home.length, `${u.id}: residents vs beds`).toBeLessThanOrEqual(sleepRoom(city, u.id));
    // Nobody shares a spot: everyone asleep at home lies on his own.
    const seen = new Map<string, string>();
    for (const p of home) {
      const pl = locate(city, p, NIGHT).place;
      if (!pl || pl.k !== 'in' || pl.act !== 'sleep' || pl.unit !== u.id) continue;
      const k = `${pl.f}:${pl.x}:${pl.y}`;
      expect(seen.get(k), `${p.name} and ${seen.get(k)} in one spot`).toBeUndefined();
      seen.set(k, p.name);
    }
  }
}

/** A TV corner: the tiles between the TV and what faces it are free floor. */
function tvAisles(city: City): { ok: number; bad: number } {
  let ok = 0, bad = 0;
  for (const b of city.buildings)
    for (const f of b.floors)
      for (const tv of f.furn.filter((q) => q.kind === 'tv')) {
        const [dx, dy] = tv.side === 'N' ? [0, 1] : tv.side === 'S' ? [0, -1] : tv.side === 'W' ? [1, 0] : [-1, 0];
        const fx = tv.side === 'N' ? tv.x : tv.side === 'S' ? tv.x : tv.side === 'W' ? tv.x + tv.w : tv.x - 1;
        const fy = tv.side === 'N' ? tv.y + tv.h : tv.side === 'S' ? tv.y - 1 : tv.y;
        const freeAt = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && f.t[y * b.w + x] === FT.FLOOR && !f.solid[y * b.w + x];
        const across = tv.side === 'N' || tv.side === 'S' ? tv.w : tv.h;
        let any = false;
        for (let i = 0; i < across; i++) if (freeAt(fx + (dy ? i : 0) + 0 * dx, fy + (dx ? i : 0))) any = true;
        if (any) ok++; else bad++;
      }
  return { ok, bad };
}

describe('city homes', () => {
  for (const seed of [1, 7, 42, 1234]) {
    it(`seed ${seed}: no more residents than beds, never two to a spot`, () => check(generateCity(seed)));
    it(`seed ${seed}: every TV can be walked up to`, () => expect(tvAisles(generateCity(seed)).bad).toBe(0));
  }
});

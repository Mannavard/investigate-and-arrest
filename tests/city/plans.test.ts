import { describe, expect, it } from 'vitest';
import type { City } from '../../lab/city/gen';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, FT } = await import('../../lab/city/gen');
const { TEMPLATES, roomsOf } = await import('../../lab/city/plans');

/** Every door of a flat: the two rooms it joins (-1: outside the flat, the stair corridor). */
function doors(city: City, unit: number) {
  const out: { a: number; b: number; f: number; b0: number }[] = [];
  for (const b of city.buildings) {
    if (b.kind !== 'flat') continue;
    b.floors.forEach((f, fi) => {
      const own = (i: number) => (i >= 0 && f.rooms[i]?.unit === unit ? i : -1);
      for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) {
        if (f.t[y * b.w + x] !== FT.DOOR) continue;
        const pairs = [[f.room[y * b.w + x - 1], f.room[y * b.w + x + 1]], [f.room[(y - 1) * b.w + x], f.room[(y + 1) * b.w + x]]];
        for (const [p, q] of pairs) {
          if (p === undefined || q === undefined || (p < 0 && q < 0)) continue;
          const [a, c] = [own(p), own(q)];
          if (a < 0 && c < 0) continue;
          out.push({ a, b: c, f: fi, b0: b.id });
        }
      }
    });
  }
  return out;
}

function check(city: City) {
  let planned = 0;
  for (const u of city.units) {
    if (u.kind !== 'flat' || city.buildings[u.b].kind !== 'flat') continue;
    const f = city.buildings[u.b].floors[u.floor];
    const rooms = f.rooms.map((r, i) => ({ r, i })).filter(({ r }) => r.unit === u.id);
    if (!rooms.some(({ r }) => r.type === 'hall')) continue; // laid by the old cut (no plan fitted)
    planned++;
    const ds = doors(city, u.id);
    const count = (i: number) => ds.filter((d) => d.a === i || d.b === i).length;
    for (const { r, i } of rooms) {
      if (r.type === 'bathroom' || r.type === 'bedroom') expect(count(i), `${u.label}: ${r.type} has one door`).toBe(1);
      if (r.type === 'bathroom' || r.type === 'bedroom' || r.type === 'kitchen') {
        const d = ds.find((d) => d.a === i || d.b === i)!;
        const other = d.a === i ? d.b : d.a;
        expect(other >= 0 && f.rooms[other].type === 'hall', `${u.label}: ${r.type} opens off the hall`).toBe(true);
      }
    }
    const entry = ds.filter((d) => d.a < 0 || d.b < 0);
    expect(entry.length, `${u.label}: one front door`).toBe(1);
    const into = entry[0].a < 0 ? entry[0].b : entry[0].a;
    expect(f.rooms[into].type, `${u.label}: the front door opens into the hall`).toBe('hall');
  }
  return planned;
}

describe('flat plans', () => {
  it('every template draws rectangle rooms', () => {
    for (const t of TEMPLATES) expect(() => roomsOf(t.lines.slice(1).map((l) => l.slice(2).split(''))), t.id).not.toThrow();
  });
  for (const seed of [1, 2, 3, 7, 11]) {
    it(`seed ${seed}: hall first, bathroom and bedrooms never walked through`, () => {
      const city = generateCity(seed);
      const n = check(city);
      const all = city.units.filter((u) => u.kind === 'flat' && city.buildings[u.b].kind === 'flat').length;
      expect(n, 'most flats come from the plans').toBeGreaterThan(all * 0.9);
    });
  }
});

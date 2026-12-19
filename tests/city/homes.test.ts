import { describe, expect, it } from 'vitest';
import type { City } from '../../lab/city/gen';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, sleepRoom, onShift, FT } = await import('../../lab/city/gen');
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

const DAY = 24 * 3600;

/** The daily round: in bed before dawn, at work on shift, the bathroom one at a time of a morning. */
function daily(city: City) {
  const res = city.people.filter((p) => p.resident && p.home !== null && !p.gone);
  // 04:30 of the day of the night: whoever is home is in bed, one to a spot.
  let home = 0, asleep = 0;
  for (const p of res) {
    const pl = locate(city, p, 4.5 * 3600).place;
    if (pl?.k !== 'in' || pl.unit !== p.home) continue;
    home++;
    if (pl.act === 'sleep') asleep++;
  }
  expect(asleep / home, 'asleep at 04:30').toBeGreaterThan(0.97);
  // The night after the next day too: in bed before dawn.
  let home2 = 0, asleep2 = 0;
  for (const p of res) {
    const pl = locate(city, p, 2 * DAY + 4.5 * 3600).place;
    if (pl?.k !== 'in' || pl.unit !== p.home) continue;
    home2++;
    if (pl.act === 'sleep') asleep2++;
  }
  expect(asleep2 / home2, 'asleep at 04:30 two days on').toBeGreaterThan(0.95);
  // On shift, at work (or on the way): every day it lives.
  let due = 0, there = 0;
  for (const t of [10 * 3600, 15 * 3600, DAY + 10 * 3600, DAY + 15 * 3600, 2 * DAY + 10 * 3600, 2 * DAY + 15 * 3600])
    for (const p of res) {
      if (!onShift(p, t) || p.hurt !== undefined || p.cell) continue;
      due++;
      const w = locate(city, p, t);
      if (!w.place || /^на работе/.test(w.place.what)) there++;
    }
  expect(due, 'someone works by day').toBeGreaterThan(10);
  expect(there / due, 'at work on shift').toBeGreaterThan(0.95);
  // The bathroom of a home, of a morning: one at a time.
  for (const u of city.units) {
    if (u.residents.length < 2) continue;
    for (const base of [0, DAY])
      for (let t = base + 5 * 3600; t < base + 11 * 3600; t += 120) {
        const n = u.residents.filter((id) => { const pl = locate(city, city.people[id], t).place; return pl?.k === 'in' && pl.unit === u.id && (pl.act === 'bath' || pl.act === 'toilet'); }).length;
        expect(n, `home ${u.id} bathroom at ${t / 3600}`).toBeLessThanOrEqual(1);
      }
  }
}

describe('city homes', () => {
  for (const seed of [1, 7, 42, 1234]) {
    it(`seed ${seed}: no more residents than beds, never two to a spot`, () => check(generateCity(seed)));
    it(`seed ${seed}: every TV can be walked up to`, () => expect(tvAisles(generateCity(seed)).bad).toBe(0));
    it(`seed ${seed}: a daily round — bed, work, the bathroom by turns`, () => daily(generateCity(seed)));
  }
});

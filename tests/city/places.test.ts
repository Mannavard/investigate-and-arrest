import { describe, expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, isHome, outOfPlace, restOn } = await import('../../src/city/gen');

const SEEDS = [1, 7, 42, 1795840714];

describe('things in their places', () => {
  it('no home things in the corridors, washrooms and stores of workplaces and public buildings', () => {
    const wrong: string[] = [];
    for (const s of SEEDS) {
      const city = generateCity(s);
      const home = (u: number) => isHome(city.units[u]);
      for (const b of city.buildings) for (const fl of b.floors) for (const p of fl.furn) {
        const ri = fl.room[p.y * b.w + p.x];
        if (ri >= 0 && outOfPlace(fl, fl.rooms[ri], p.kind, home)) wrong.push(`${s} ${b.name} ${fl.rooms[ri].type}: ${p.kind}`);
      }
      const police = city.buildings.find((b) => b.kind === 'police')!;
      const inHall = new Set(police.floors.flatMap((fl) => fl.furn.filter((p) => fl.rooms[fl.room[p.y * police.w + p.x]]?.type === 'hall').map((p) => p.kind)));
      expect([...inHall].filter((k) => !['plant', 'radiator', 'wbench', 'water', 'wanted'].includes(k))).toEqual([]);
    }
    expect(wrong).toEqual([]);
  });

  it('in every jail cell the head is at the back wall, the feet toward the bars', () => {
    let n = 0;
    for (const s of SEEDS) {
      const jail = generateCity(s).buildings.find((b) => b.kind === 'prison');
      jail?.floors.forEach((fl, f) => {
        for (const q of fl.furn.filter((p) => p.kind === 'cot')) {
          const room = fl.room[q.y * jail.w + q.x];
          const bars = fl.furn.find((p) => p.kind === 'bars' && fl.room[p.y * jail.w + p.x] === room)!;
          const r = restOn(jail, { k: 'in', b: jail.id, f, x: q.x, y: q.y, unit: 0, what: '', pose: 'lie' })!;
          expect(r.side).toBe(bars.y > q.y ? 'N' : 'S');
          // The toilet is at the front, by the bars; the table at the back; the way from the door to the bunk is clear.
          const at = (kind: string) => fl.furn.find((p) => p.kind === kind && fl.room[p.y * jail.w + p.x] === room)!;
          expect(Math.abs(at('steelwc').y - bars.y)).toBe(1);
          expect(Math.abs(at('celltable').y - bars.y)).toBe(3);
          const door = at('bardoor');
          const step = door.y > q.y ? -1 : 1;
          expect([1, 2].map((k) => fl.solid[(door.y + step * k) * jail.w + door.x])).toEqual([0, 0]);
          n++;
        }
      });
    }
    expect(n).toBeGreaterThan(0);
  });

  it('whoever lies in a bed lies along it, inside it', () => {
    const seen = new Set<string>();
    for (const s of SEEDS) {
      const city = generateCity(s);
      for (const p of city.people) for (const { place: pl } of p.stays) {
        if (pl.k !== 'in' || pl.pose !== 'lie') continue;
        const b = city.buildings[pl.b];
        const r = restOn(b, pl);
        expect(r, `${p.name}: ${pl.what}`).not.toBeNull();
        seen.add(r!.kind);
        const on = b.floors[pl.f].furn.find((q) => q.kind === r!.kind && r!.x + 0.5 > q.x && r!.x + 0.5 < q.x + q.w && r!.y + 0.5 > q.y && r!.y + 0.5 < q.y + q.h)!;
        const along = r!.side === 'N' || r!.side === 'S';
        expect(along ? on.h : on.w, `${p.name} on a ${on.kind}`).toBe(r!.span);
        expect(r!.span).toBeGreaterThanOrEqual(along ? on.w : on.h);
      }
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining(['bed', 'cot', 'hbed']));
  });
});

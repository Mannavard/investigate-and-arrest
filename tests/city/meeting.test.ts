import { expect, test } from 'vitest';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { FT, GD, MW, generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { byTheBody, examinerSpot, meeting } = await import('../../src/city/meeting');

/** Street and yard one can stand on. */
const FOOT: number[] = [GD.WALK, GD.YARD, GD.GRASS, GD.LAWN, GD.DRIVE, GD.PARK, GD.LOT];

test('in any town the partner has a place at the door, the detective one to come from, and there is one in the victim\'s rooms', () => {
  // 7: the body lies in a room with no floor to spare, he stands in the next one.
  for (const seed of [1, 3, 7, 11]) {
    const city = generateCity(seed), k = makeCase(city, 1);
    if (!k) continue;
    const on = (p: { x: number; y: number }) => { const i = Math.floor(p.y) * MW + Math.floor(p.x); return city.bidx[i] < 0 && FOOT.includes(city.ground[i]); };
    const m = meeting(city, k);
    expect(on(m.gus), `seed ${seed}: at the door`).toBe(true);
    expect(on(m.det), `seed ${seed}: the start`).toBe(true);
    expect(Math.hypot(m.gus.x - m.det.x, m.gus.y - m.det.y), `seed ${seed}: some steps apart`).toBeGreaterThan(1.7);

    const s = byTheBody(k), e = examinerSpot(k), b = k.b;
    expect(s, `seed ${seed}: by the body`).not.toBeNull();
    expect(e, `seed ${seed}: the examiner`).not.toBeNull();
    expect(Math.hypot(s!.x - e!.x, s!.y - e!.y), `seed ${seed}: not on top of her`).toBeGreaterThanOrEqual(1);
    const fl = b.floors[s!.f], i = Math.floor(s!.y - b.y) * b.w + Math.floor(s!.x - b.x);
    expect([fl.t[i], !!fl.solid[i], fl.rooms[fl.room[i]].unit], `seed ${seed}: free floor`).toEqual([FT.FLOOR, false, k.unit.id]);
  }
});

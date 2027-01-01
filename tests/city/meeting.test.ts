import { expect, test } from 'vitest';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { FT, GD, MW, generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { byTheBody, byTheCop, meeting, wayIn } = await import('../../src/city/meeting');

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

    const s = byTheBody(k), b = k.b;
    expect(s, `seed ${seed}: by the body`).not.toBeNull();
    const fl = b.floors[s!.f], i = Math.floor(s!.y - b.y) * b.w + Math.floor(s!.x - b.x);
    expect([fl.t[i], !!fl.solid[i], fl.rooms[fl.room[i]].unit], `seed ${seed}: free floor`).toEqual([FT.FLOOR, false, k.unit.id]);

    // He walks there from the door step by step, and not over the dead.
    const way = wayIn(k, s!)!, end = way[way.length - 1];
    expect([way[0].x, way[0].y, way[0].f], `seed ${seed}: from the door`).toEqual([b.door.x + 0.5, b.door.y + 0.5, 0]);
    expect([end.x, end.y, end.f], `seed ${seed}: to his place`).toEqual([s!.x, s!.y, s!.f]);
    way.slice(1).forEach((q, n) => expect(Math.hypot(q.x - way[n].x, q.y - way[n].y), `seed ${seed}: no leaps`).toBe(1));
    const body = k.clues.find((c) => c.kind === 'body')!;
    expect(way.some((q) => q.f === body.f && Math.hypot(q.x - body.x, q.y - body.y) < 0.5), `seed ${seed}: round the body`).toBe(false);
  }
});

test('first he waits beside the patrolman, and goes on to the body from there', () => {
  let n = 0;
  for (const seed of [1, 3, 5, 11]) {
    const city = generateCity(seed), k = makeCase(city, 1);
    if (!k) continue;
    const cop = k.clues.find((c) => c.kind === 'patrol')!, s = byTheCop(k), body = byTheBody(k)!;
    if (!s) continue;
    n++;
    expect(s.f).toBe(cop.f);
    const far = Math.hypot(s.x - cop.x, s.y - cop.y);
    expect(far, `seed ${seed}: beside him, not on him`).toBeGreaterThan(0.7);
    expect(far).toBeLessThan(4.5);
    for (const way of [wayIn(k, s)!, wayIn(k, body, s)!]) way.slice(1).forEach((q, i) => expect(Math.hypot(q.x - way[i].x, q.y - way[i].y), `seed ${seed}: no leaps`).toBeLessThanOrEqual(1));
    const on = wayIn(k, body, s)!;
    expect([on[0].x, on[0].y, on[0].f], `seed ${seed}: from where he stood`).toEqual([s.x, s.y, s.f]);
  }
  expect(n).toBeGreaterThan(1);
});

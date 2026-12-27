import { expect, test } from 'vitest';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, T0 } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { eyes, passes } = await import('../../src/city/tape/passes');

test('the killer is on the recordings all the way: out of his door, by the scene there and back, and in at his door again', () => {
  const city = generateCity(12), k = makeCase(city, 1, 'stranger')!, E = eyes(city, k.b.id), t1 = k.call + 20 * 60, job = passes(city, E, T0, t1);
  let r = job.next();
  while (!r.done) r = job.next();
  const by = r.value, home = city.units[k.killer.home!].b;
  const his = E.flatMap((e, i) => by(i).filter((q) => q.p === k.killer).map((q) => ({ e, q }))).sort((a, b) => a.q.a - b.q.a);
  expect(his[0].q.from).toBe(home);
  expect(his[his.length - 1].q.into).toBe(home);
  const near = (from: number, to: number) => his.some(({ e, q }) => e.cross && q.a > from && q.b < to && Math.hypot(e.x - k.b.door.x, e.y - k.b.door.y) < 45);
  expect(near(k.tk - 45 * 60, k.tk) && near(k.tk, k.tk + 45 * 60)).toBe(true);
  // His face is there to be had on the way in and on the way out.
  for (const [a, b] of [[T0, k.tk], [k.tk, t1]]) expect(his.some(({ e, q }) => e.cross && q.face && q.t > a && q.t < b)).toBe(true);
  // The one over the scene's own door would settle it at a glance: it is broken.
  expect(E.some((e) => e.b === k.b.id && !e.cross)).toBe(false);
});

import { expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, T0 } = await import('../../src/city/gen');
const { footage, recordings } = await import('../../src/city/cams');

it('every camera pulled up at once shows what each shows alone, however often the work stops', () => {
  const city = generateCity(7), t1 = T0 + 6 * 3600;
  const job = recordings(city, city.cams, T0, t1);
  let pauses = 0, all;
  for (;;) { const r = job.next(); if (r.done) { all = r.value; break; } pauses++; }
  expect(pauses).toBeGreaterThan(100);
  expect(all.reduce((n, r) => n + r.length, 0)).toBeGreaterThan(100);
  for (const [i, cam] of city.cams.entries()) if (i % 20 === 0) expect(all[i]).toEqual(footage(city, cam, T0, t1));
}, 60_000);

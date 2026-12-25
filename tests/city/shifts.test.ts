import { expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');

it('whoever comes in for a shift is looked for on the map by then, though tonight he has the day off', () => {
  const late = generateCity(7).people.filter((p) => !p.gone && p.stays[0].place.k === 'edge' && p.stays.length > 1 && p.appears > p.stays[0].until);
  expect(late.map((p) => p.id)).toEqual([]);
}, 60_000);

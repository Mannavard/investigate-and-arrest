import { expect, test } from 'vitest';
import { CAST, likeCast } from '../../src/city/cast';
import { FACES, mismatches } from '../../src/render/portrait/faces';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');

test('each lasting character has a drawn head that agrees with the genes, and a head of their own', () => {
  const all = Object.values(CAST);
  for (const { genome } of all) expect(mismatches(genome, FACES.find((f) => f.id === genome.face)!)).toEqual([]);
  expect(new Set(all.map((m) => m.genome.face)).size).toBe(all.length);
});

test('no one in a town is the double of a lasting character', () => {
  for (const seed of [1, 2, 3]) expect(generateCity(seed).people.filter((p) => likeCast(p.genome)).map((p) => p.name)).toEqual([]);
});

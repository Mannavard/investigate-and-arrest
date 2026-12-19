import { describe, expect, it } from 'vitest';
import type { City } from '../../lab/city/gen';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../lab/city/gen');
const { makeCase } = await import('../../lab/city/case');
const { realize } = await import('../../lab/city/move');

/** What a city and its case come to, in a form that can be compared: people, their days, the case and its clues. */
function digest(city: City, n: number) {
  const people = city.people.slice(0, city.base).map((p) => `${p.id}|${p.name}|${p.age}|${p.home}|${p.job?.title ?? ''}|${realize(city, p).map((s) => (s.k === 'stay' ? `${Math.round(s.t0)}:${s.place.what}` : '')).join(',')}`);
  const k = makeCase(city, n);
  const kase = k && {
    victim: k.victim.id, killer: k.killer.id, tk: Math.round(k.tk), call: Math.round(k.call), caller: k.caller.id,
    suspects: k.suspects.map((s) => `${s.p.id}:${s.motive}`),
    clues: k.clues.map((c) => `${c.kind}@${c.x},${c.y}`),
    heard: [...k.heard.entries()].map(([id, t]) => `${id}:${t}`),
  };
  return { people, kase };
}

describe('one seed, one city', () => {
  for (const seed of [42]) {
    it(`seed ${seed}: the same people, days, case and clues every time`, { timeout: 300_000 }, () => {
      const a = digest(generateCity(seed), 1);
      const b = digest(generateCity(seed), 1);
      expect(a.kase, 'a case was made').toBeTruthy();
      expect(b.people).toEqual(a.people);
      expect(b.kase).toEqual(a.kase);
    });
  }
});

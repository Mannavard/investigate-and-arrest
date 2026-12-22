import { describe, expect, it } from 'vitest';
import type { Person } from '../../src/city/gen';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { FACES, mismatches } = await import('../../src/render/portrait/faces');
const cards = new Map(FACES.map((f) => [f.id, f]));

describe('drawn faces', () => {
  for (const seed of [42, 7]) {
    const city = generateCity(seed);
    const people = city.people.slice(0, city.base);

    it(`seed ${seed}: everyone wears a face of his sex and age, and his words fit it`, () => {
      for (const p of people) expect(mismatches(p.genome, cards.get(p.genome.face!)!), `${p.name} ${p.genome.face}`).toEqual([]);
    });

    it(`seed ${seed}: no look-alikes under one roof, and nobody in the district is anybody's double`, () => {
      const look = (p: Person) => { const g = p.genome; return [g.face, g.skin, g.hair, g.hairColor].join('|'); };
      const own = people.filter((p) => !p.town);
      const looks = new Set(own.map(look));
      expect(looks.size).toBe(own.length);
      expect(people.filter((p) => p.town && looks.has(look(p))).length, 'passers-by who pass for a local').toBeLessThan(people.length * 0.01);
      let homes = 0;
      for (const u of city.units) {
        const f = u.residents.map((id) => city.people[id].genome.face);
        if (new Set(f).size < f.length) homes++;
      }
      expect(homes).toBe(0);
    });

    it(`seed ${seed}: victim and suspects of a case never share a face`, () => {
      let made = 0;
      for (let n = 1; n <= 4; n++) {
        const k = makeCase(city, n);
        if (!k) continue;
        made++;
        const f = [k.victim, k.killer, ...k.suspects.map((s) => s.p).filter((p) => p !== k.killer)].map((p) => p.genome.face);
        expect(new Set(f).size, `case ${n}: ${f}`).toBe(f.length);
        if (!k.stranger) expect(k.suspects.length, `case ${n}`).toBeGreaterThan(1);
      }
      expect(made).toBeGreaterThan(0);
    });
  }
});

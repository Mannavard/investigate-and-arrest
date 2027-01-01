import { describe, expect, it } from 'vitest';
import { keep, town } from './deck/check';

const { dealCase } = await import('../../src/city/case');

describe('those of one home tell of one evening', () => {
  for (const seed of [1, 2, 3, 5]) it(`city ${seed}`, { timeout: 90_000 }, () => {
    const city = town(seed);
    for (const n of [1, 2, 3, 4]) {
      const back = keep(city), k = dealCase(city, n)!, looked = [...k.glimpse.keys()].map((id) => city.people[id].home);
      expect(new Set(looked).size, 'one at a peephole').toBe(looked.length);
      if (!k.stranger && !k.loot) {
        const at = new Map<number, string>();
        for (const [id, text] of k.heard) {
          const t = text.match(/Около (\d+:\d+) (?:из|с|за|сн|от|св)/)?.[1], h = city.people[id].home!;
          if (!t) continue;
          expect(at.get(h) ?? t, 'heard at one time').toBe(t);
          at.set(h, t);
        }
      }
      back();
    }
  });
});

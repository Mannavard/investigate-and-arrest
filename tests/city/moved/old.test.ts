import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';
import { digest } from '../deck/digest';

const { dealCase } = await import('../../../src/city/case');

/** The second, third and sixth case of a city, as they were dealt before the sled was his own. */
const WAS: Record<number, string> = { 2: '1wvnyql 1rh2l6u iobkv5', 5: 'dtv1ce hgg3rz 1ahttew', 9: 'jv5f0a 1etb2hh trt664', 14: '1vkgc6h w8ymcc 23f0pf' };

describe('a moved body dealt before the sled was his own is as it was', () => {
  for (const [seed, was] of Object.entries(WAS)) it(`city ${seed}`, { timeout: 90_000 }, () => {
    const city = town(Number(seed));
    expect([2, 3, 6].map((n) => { const back = keep(city), d = digest(city, dealCase(city, n, { made: 8, frame: 'moved' })!); back(); return d; }).join(' ')).toBe(was);
  });
});

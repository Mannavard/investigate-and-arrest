import { describe, expect, it } from 'vitest';
import { digest } from './digest';

const { GEN, buildCity } = await import('../../../src/city/world');
const { makeCase } = await import('../../../src/city/case');

/** Seven cases of a city: the first two ways cases were ever made (plain; by the killer's hand), and by the people's history. */
const WAS: Record<string, string> = {
  3: '3men9s nfe0wb 1nf1dvs 125b6ln t9wiob 1ymk6zj 3men9s 1h278qg 48ztal 1u35eu7 gm7if1 1ku07oe 1xirprf 1fssrq9 13umyfz 1dv75th 10sa3ek 1ssj3zx',
  8: '140vuuk 2un24s 137vm1u 12luff8 1wrrauh f7u8iw 140vuuk 1x50sig k54d00 1020ogv 1n97he4 1afnz76 1kds98x 1ujxh2c 69r8hu 1ex5vrg 1qbv21h 17sudvi',
  11: 'h2d6nq 1edgv0e 1uxtco1 1m50m6o 1nmoawt m594dg h2d6nq q4sgck 1kulu1y chdj6y 1rjqh2i 1fpjw6q ystds5 1i1a19g 11g30w9 3dfna9 17cm2kl tzn0ng',
  42: '1o1aaor ifihxu 1qy2uqc 1ufzzg0 1utxsg9 1hgt255 1o1aaor peuiqa 1ric09 n6elqf 1joqqs2 acu86 1q9orms roybpg 1wkk3i 11rbpxz pl2j93 17z8218',
};

export const oldCity = (seed: number, day: number) => describe('a case begun before the cards is laid out as it was', () => {
  it(`city ${seed}`, { timeout: 180_000 }, () => {
    const got: string[] = [];
    for (const [plain, past] of [[true, false], [false, false], [false, true]]) for (let n = 1; n <= 6; n++) {
      const city = buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, day);
      got.push(digest(city, makeCase(city, n, null, ['debt'], plain || n === 1, past)!));
    }
    if ((globalThis as { process?: { env: Record<string, string> } }).process?.env.TALK) console.log(`  ${seed}: '${got.join(' ')}',`);
    expect(got.join(' ')).toBe(WAS[seed]);
  });
});

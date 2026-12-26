import { describe, expect, it } from 'vitest';
import type { World } from '../../src/city/world';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { armed, enough, knownSigns, lackOf, livesBy, reaction, signField, signsOf, wordOf } = await import('../../src/city/danger');

const cities = [3, 11, 42].map((s) => generateCity(s));
const adults = cities.flatMap((c) => c.people.filter((p) => p.resident && p.age >= 20).map((p) => [c, p] as const));

describe('who has a gun, and what tells of it', () => {
  it('about one in five, and nobody in the first case', () => {
    const plain = adults.filter(([, p]) => p.gang === undefined), share = plain.filter(([c, p]) => armed(c, p, 2)).length / plain.length;
    expect(share).toBeGreaterThan(0.15);
    expect(share).toBeLessThan(0.25);
    expect(adults.some(([c, p]) => armed(c, p, 1))).toBe(false);
  });
  it('two signs at least for whoever is armed, without going into his home; one at most for the rest', () => {
    for (const [c, p] of adults) for (const n of [1, 2]) {
      const out = signsOf(c, p, n).filter((s) => s.kind !== 'home');
      if (armed(c, p, n)) expect(out.length, p.name).toBeGreaterThanOrEqual(2);
      else expect(signsOf(c, p, n).length, p.name).toBeLessThanOrEqual(1);
      expect(new Set(out.map((s) => s.kind)).size).toBe(out.length);
    }
  });
  it('the word is there to be heard from somebody who lives by him, and is not known before', () => {
    let heard = 0;
    for (const [c, p] of adults) {
      const word = signsOf(c, p, 2).some((s) => s.kind === 'word');
      const tell = c.people.filter((q) => wordOf(c, q, p, 2));
      expect(tell.length > 0, p.name).toBe(word);
      expect(tell.every((q) => livesBy(c, q, p))).toBe(true);
      if (!word) continue;
      heard++;
      const w = { dossier: { [p.id]: { f: { name: {} } } } } as unknown as World;
      expect(knownSigns(w, c, p, 2).some((s) => s.kind === 'word')).toBe(false);
      (w.dossier![p.id].f as Record<string, unknown>)[signField('word')] = { src: 'она' };
      expect(knownSigns(w, c, p, 2).length).toBeGreaterThanOrEqual(2);
    }
    expect(heard).toBeGreaterThan(20);
  });
  it('the squad for the armed, a patrol for the rest: nobody is hurt; the wrong way round it is not so', () => {
    for (const kind of ['soft', 'hot', 'sly', 'cold', 'gang'] as const) for (let r = 0; r < 1; r += 0.05) {
      expect(reaction(kind, { guilty: true, armed: true, force: 'swat' }, r)).toBe('storm');
      expect(reaction(kind, { guilty: true, armed: true, force: 'patrol' }, r)).toBe('shoot');
      expect(['comply', 'confess', 'flee', 'fight']).toContain(reaction(kind, { guilty: true, armed: false, force: 'patrol' }, r));
      for (const force of ['patrol', 'swat'] as const) expect(reaction(kind, { guilty: false, armed: true, force }, r)).toBe('comply');
    }
  });
  it('two grounds or one match; let go once, only a match; the refusal says what is missing', () => {
    const g = (n: number, match = false, again = false) => ({ list: ['мотив', 'был рядом в то время', 'отказ сдать образец'].slice(0, n), match, again });
    expect([g(0), g(1), g(2), g(0, true), g(3, false, true), g(0, true, true)].map(enough)).toEqual([false, false, true, true, false, true]);
    expect(lackOf(g(1))).toContain('мотив');
    expect(lackOf(g(3, false, true))).toContain('лаборатории');
    expect(lackOf(g(2))).toBe('');
  });
});

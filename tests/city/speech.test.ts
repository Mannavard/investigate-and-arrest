import { describe, expect, it } from 'vitest';
import type { City, Person } from '../../src/city/gen';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { exactly, loosely, nameIn, placeIn, vouch } = await import('../../src/city/speech');
const { spansOf } = await import('../../src/city/facts');

const kris = { id: 1, name: 'Кристиан Росси', sex: 'm' } as Person;
const olga = { id: 2, name: 'Ольга Делакруа', sex: 'f' } as Person;
const h = (x: number) => x * 3600;
const evening = [
  { t0: h(18), t1: h(21.25), key: 'home', text: 'дома', went: 'пошла домой', acts: ['cook', 'tv'] },
  { t0: h(21.3), t1: h(23.2), key: 'guest', text: 'в гостях у Кристиана Росси', went: 'зашла к Кристиану Росси', acts: [] },
  { t0: h(23.25), t1: h(26), key: 'home', text: 'дома', went: 'пошла домой', acts: ['tv', 'sleep'] },
];

describe('how people put things', () => {
  it('names in their cases', () => {
    expect((['gen', 'dat', 'acc', 'ins'] as const).map((c) => nameIn(kris, c))).toEqual(['Кристиана Росси', 'Кристиану Росси', 'Кристиана Росси', 'Кристианом Росси']);
    expect(nameIn(olga, 'gen')).toBe('Ольги Делакруа');
    expect(nameIn({ name: 'Ирен Ковач', sex: 'f' }, 'dat')).toBe('Ирен Ковач');
    expect(nameIn({ name: 'Рафаэль Сальва', sex: 'm' }, 'acc')).toBe('Рафаэля Сальву');
  });
  it('places', () => {
    expect(placeIn('городская больница', 'where')).toBe('в городской больнице');
    expect(placeIn('логистическая компания «Норд»', 'to')).toBe('в логистическую компанию «Норд»');
    expect(placeIn('полицейский участок', 'where')).toBe('в полицейском участке');
    expect(placeIn('склад «Атлас»', 'where')).toBe('на складе «Атлас»');
  });
  it('first without the clock, then with every hour', () => {
    const loose = loosely(olga, evening, false), exact = exactly(olga, evening, h(20), h(24));
    expect(loose).not.toMatch(/\d/);
    expect(loose).toContain('зашла к Кристиану Росси');
    for (const t of ['21:15', '23:15']) expect(exact).toContain(t);
  });
  it('who can bear it out', () => {
    expect(vouch(olga, [], [], [])).toBe('Никто. Я была одна.');
    expect(vouch(olga, [], [], [kris])).toBe('Спросите Кристиана Росси.');
  });
  it('a declined name is still that person’s fact', () => {
    const city = { people: [kris, olga], buildings: [], units: [], streetsH: [], streetsV: [] } as unknown as City;
    const f = spansOf(city, 'Потом зашла к Кристиану Росси.', { src: '', who: (n) => (n === kris.name ? kris : null), victim: olga, b: 0 });
    expect(f.map((s) => [s.fact.key, s.fact.text])).toEqual([['p1', 'Кристиан Росси']]);
  });
});

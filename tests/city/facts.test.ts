import { describe, expect, it } from 'vitest';
import type { City, Person } from '../../src/city/gen';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { litHtml, spansOf } = await import('../../src/city/facts');

const rosa = { id: 0, name: 'Роза Дюпре' } as Person;
const dead = { id: 1, name: 'Иван Вендт' } as Person;
const city = {
  people: [rosa, dead],
  buildings: [
    { address: 'Портовая, 2', name: 'Портовая, 2' }, { address: 'Портовая, 21', name: 'бар «Якорь»' },
    { address: 'Липовая, 3', name: 'склад «Атлас»' }, { address: 'Липовая, 5', name: 'страховая компания «Атлас»' },
  ],
  units: [{ id: 0, b: 0, label: 'кв. 1' }], streetsH: ['Портовая', 'Липовая'], streetsV: [],
} as unknown as City;
const find = (text: string, src = 'Патрульный', who: (n: string) => Person | null = (n) => (n === rosa.name ? rosa : null)) =>
  spansOf(city, text, { src, who, victim: dead, b: 0 }).map((s) => ({ word: text.slice(s.a, s.b), ...s.fact }));

describe('facts in a line', () => {
  it('the patrolman’s report: the hour, the name, the flat', () => {
    const f = find('Вызов в 21:53. Звонила Роза Дюпре, кв. 1: слышала шум. Дверь была не заперта.');
    expect(f.map((x) => [x.kind, x.word, x.key])).toEqual([
      ['time', '21:53', 'ftime:Патрульный:21:53'], ['who', 'Роза Дюпре', 'p0'], ['place', 'кв. 1', 'fplace:Портовая, 2, кв. 1'],
    ]);
    expect(f[0].said).toBe('Вызов в 21:53.');
    expect(f[2].said).toBe('Звонила Роза Дюпре, кв. 1: слышала шум.');
  });
  it('a span of time is one fact, and two people’s are two', () => {
    expect(find('С 21:15 до 22:00 — дома.').map((x) => x.word)).toEqual(['С 21:15 до 22:00']);
    expect(find('в 21:15', 'А')[0].key).not.toBe(find('в 21:15', 'Б')[0].key);
  });
  it('a house number is read whole; a name two houses share is no place', () => {
    expect(find('Портовая, 21').map((x) => x.text)).toEqual(['Портовая, 21']);
    expect(find('в баре «Якорь»')[0].text).toBe('Бар «Якорь»');
    expect(find('у «Атлас»')).toEqual([]);
    expect(find('склад «Атлас»')[0].text).toBe('Склад «Атлас»');
  });
  it('a name he cannot place stays a name', () => {
    expect(find('Иван Вендт')[0].key).toBe('fwho:Иван Вендт');
    expect(find('Иван Вендт', 'x', () => dead)[0].key).toBe('v');
  });
  it('looks', () => {
    expect(find('мужчина — невысокий, в тёмном пальто, без шапки').map((x) => x.word)).toEqual(['невысокий', 'тёмном пальто', 'без шапки']);
  });
  it('lit HTML keeps every letter, typed or not', () => {
    const t = 'Вызов <в> 21:53. Роза Дюпре.';
    const sp = spansOf(city, t, { src: '', who: () => rosa, victim: dead, b: 0 });
    for (let n = 0; n <= t.length; n++)
      expect(litHtml(t, sp, () => false, n).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>')).toBe(t);
  });
});

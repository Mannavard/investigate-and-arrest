import { describe, expect, it } from 'vitest';
import type { Case, Cat, Note } from '../../src/city/case';
import type { Person } from '../../src/city/gen';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const G = await import('../../src/city/grill');
const A = await import('../../src/city/prosecutor');

const cases: Case[] = [];
for (const seed of [1, 3, 11]) for (const kind of ['known', 'stranger'] as const) { const k = makeCase(generateCity(seed), 1, kind); if (k) cases.push(k); }

let id = 1;
const note = (kind: Note['kind'], key: string, text: string, tags: [Cat, Person][] = [], who: Person[] = []): Note =>
  ({ id: id++, t: id, src: key, text, tags: tags.map(([cat, p]) => ({ cat, about: p.id })), kind, key, who: who.map((p) => p.id) }) as Note;
const ctx = (k: Case, p: Person) => ({ k, p, evening: 'Дома.', span: 'в тот вечер', home: true, visited: false });
const full = (k: Case, p: Person) => ({
  cam: note('cam', 'cam:1', `Кто-то, ${p.coatName}`, [['opp', p]]),
  why: note('paper', 'paper:1', 'Письмо', [['motive', p]], [p]),
  dna: note('lab', `lab:sample:${p.id}`, 'ДНК совпадает.', [['phys', p]], [p]),
});

describe('the interrogation', () => {
  it('a frightened man gives in to pressure alone, a cold one never does', () => {
    const soft = G.newAsk('soft');
    G.press(soft, 'soft', 'hard'); G.press(soft, 'soft', 'warm');
    expect([soft.guard, soft.end]).toEqual([0, null]);
    for (const kind of ['cold', 'gang', 'sly'] as const) {
      const s = G.newAsk(kind);
      for (const w of G.waysOf(kind)) if (!s.end) G.press(s, kind, w);
      expect(s.end, kind).toBe('lawyer');
      expect(s.guard, kind).toBe(G.FULL[kind].guard);
    }
  });
  it('any killer can be broken with his words and three pieces of evidence', () => {
    for (const k of cases) for (const kind of ['soft', 'hot', 'sly', 'cold', 'gang'] as const) {
      const p = k.killer, c = ctx(k, p), s = G.newAsk(kind), e = full(k, p);
      const coat = note('lab', `lab:coat:${p.id}`, 'Волокна идентичны.', [['phys', p]], [p]);
      for (const t of G.TOPICS) G.answer(s, t);
      expect(G.against(s, e.cam, 'where', c)).toBe(true);
      expect(G.against(s, e.dna, 'flat', c)).toBe(true);
      expect(G.against(s, coat, 'dress', c)).toBe(true);
      for (const w of G.waysOf(kind)) if (s.guard && G.force(kind, w, s.caught.length)) G.press(s, kind, w);
      expect(s.guard, kind).toBe(0);
      expect(G.finish(s, kind, c)).toMatch(k.weapon === 'кухонный нож' ? /Нож/ : /статуэтк/);
      expect(s.end).toBe('confess');
    }
  });
  it('shown before he has spoken, a piece of evidence catches no lie', () => {
    const k = cases[0], c = ctx(k, k.killer), s = G.newAsk('soft'), e = full(k, k.killer);
    expect(G.show(s, e.cam, c)).toBe('where');
    expect(G.against(s, e.cam, 'where', c)).toBe(false);
    expect(s.guard).toBe(G.FULL.soft.guard);
  });
  it('an innocent never tells how it was done, and only shouting makes him say he did it', () => {
    for (const k of cases) for (const { p } of k.suspects.filter((x) => x.p !== k.killer)) for (const kind of ['soft', 'hot'] as const) {
      const calm = G.newAsk(kind), hurt = G.newAsk(kind);
      hurt.ways.push('hard');
      G.finish(calm, kind, ctx(k, p)); G.finish(hurt, kind, ctx(k, p));
      expect([calm.end, hurt.end]).toEqual(['firm', 'false']);
    }
  });
  it('no broken words in what is said', () => {
    for (const k of cases) for (const p of new Set([k.killer, ...k.suspects.map((s) => s.p)])) {
      const c = ctx(k, p), out: string[] = [];
      for (const t of G.TOPICS) out.push(...Object.values(G.word(c, t)));
      for (const kind of ['soft', 'hot', 'sly', 'cold', 'gang'] as const) {
        for (const w of G.waysOf(kind)) out.push(...Object.values(G.wayLine(kind, w, c)));
        out.push(G.finish(G.newAsk(kind), kind, c), G.LOOKS[kind](p));
      }
      for (const x of out) expect(x).not.toMatch(/undefined|null|NaN|\[object|=>/);
    }
  });
});

describe('the prosecutor', () => {
  it('three good answers hold; those that answer are always among the few offered', () => {
    for (const k of cases) {
      const p = k.killer, e = full(k, p);
      const noise = Array.from({ length: 12 }, (_, i) => note('cam', `cam:n${i}`, 'Прохожий'));
      const all = [...noise, ...Object.values(e)];
      for (const [cat, n] of [['motive', e.why], ['opp', e.cam], ['phys', e.dna]] as const) {
        const few = A.answers(all, cat, k, p);
        expect(few).toContain(n);
        expect(few.length).toBeLessThanOrEqual(6);
        expect(A.grade(n, cat, all, k, p)).toBe(2);
      }
    }
  });
  it('an innocent is never taken: nothing ties him to the blow, a false confession least of all', () => {
    for (const k of cases) for (const { p } of k.suspects.filter((x) => x.p !== k.killer)) {
      const all = [note('cam', 'cam:1', 'Он', [['opp', p]]), note('paper', 'p:1', 'Долг', [['motive', p]], [p]),
        note('lab', 'lab:cups', 'ДНК, мужчина.'), note('talk', `talk:${p.id}:false`, 'Это я!', [], [p])];
      for (const n of A.answers(all, 'phys', k, p)) expect(A.grade(n, 'phys', all, k, p)).toBe(0);
    }
  });
  it('without a motive only an iron case goes', () => {
    expect([A.gradeNone(2, 2), A.gradeNone(2, 1), A.gradeNone(1, 2)]).toEqual([1, 0, 0]);
  });
  it('a confession and strong answers are worth more', () => {
    const sum = (r: [string, number][]) => r.reduce((a, x) => a + x[1], 0);
    expect(sum(A.outcome([2, 2, 2], true, 3).rows)).toBeGreaterThan(sum(A.outcome([1, 2, 1], false, 0).rows));
    expect(A.outcome([2, 2, 2], false, 0).years).toBeGreaterThan(A.outcome([1, 2, 2], false, 0).years);
  });
});

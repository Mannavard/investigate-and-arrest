import { describe, expect, it } from 'vitest';
import type { Case, Cat, Note } from '../../src/city/case';
import type { Person } from '../../src/city/gen';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { WEAPON } = await import('../../src/city/hand');
const { makeCase } = await import('../../src/city/case');
const G = await import('../../src/city/grill');
const A = await import('../../src/city/prosecutor');

const cases: Case[] = [];
for (const seed of [1, 3, 11]) for (const kind of ['known', 'stranger'] as const) { const k = makeCase(generateCity(seed), 1, kind); if (k) cases.push(k); }
// Later ones, each killer with a hand of his own; the last is shot.
for (const [seed, n] of [[42, 4], [77, 7], [11, 4], [11, 8]]) { const k = makeCase(generateCity(seed), n); if (k) cases.push(k); }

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
  const KINDS = ['soft', 'hot', 'sly', 'cold', 'gang'] as const;
  const all = (kind: (typeof KINDS)[number]) => (['bad', 'good'] as const).flatMap((side) => G.movesOf(kind, side));
  it('words alone never break the sly, the cold and the gangster: they call a lawyer', () => {
    for (const kind of ['cold', 'gang', 'sly'] as const) for (const duo of [G.newDuo('gus'), G.newDuo('me'), G.newDuo('me', true)]) {
      const s = { ...G.newAsk(kind), duo };
      for (const m of all(kind)) if (!s.end) G.make(s, kind, m);
      expect(s.guard, kind).toBeGreaterThan(0);
    }
  });
  it('a frightened man gives in to the two of them without evidence, and not to one', () => {
    const two = { ...G.newAsk('soft'), duo: G.newDuo('gus') }, one = G.newAsk('soft');
    for (const s of [two, one]) for (const m of ['shout', 'kind', 'bluff', 'water'] as const) if (s.guard && !s.end) G.make(s, 'soft', m);
    expect([two.guard, two.end]).toEqual([0, null]);
    expect(one.guard).toBeGreaterThan(0);
  });
  it('a kind word tells after the other one has pressed, and is not believed from the same man', () => {
    const two = { ...G.newAsk('soft'), duo: G.newDuo('me') }, one = G.newAsk('soft'), calm = G.newAsk('soft');
    G.make(two, 'soft', 'logic'); G.make(one, 'soft', 'logic');
    expect(G.make(two, 'soft', 'kind')).toMatchObject({ hit: 2, swing: true, doubt: false });
    expect(G.make(one, 'soft', 'kind')).toMatchObject({ hit: 0, swing: false, doubt: true });
    expect(G.make(calm, 'soft', 'kind')).toMatchObject({ hit: 1, swing: false, doubt: false });
  });
  it('a talk saved before there were two goes on, with what was said to him said', () => {
    const { duo: _, ...old } = { ...G.newAsk('soft'), guard: 2, said: ['where' as const], ways: ['hard', 'warm'] };
    const s = G.reopen(old as never, 'soft');
    expect(s).toMatchObject({ guard: 2, said: ['where'], duo: { alone: true, done: ['shout', 'kind'], presses: 3 } });
    expect(G.reopen(s, 'soft')).toBe(s);
    expect(G.reopen({ ...old, ways: ['key'] } as never, 'gang').duo.done).toEqual(['own']);
  });
  it('any killer can be broken with his words and three pieces of evidence', () => {
    for (const k of cases) for (const duo of [G.newDuo('gus'), G.newDuo('me'), G.newDuo('me', true)]) for (const kind of KINDS) {
      const p = k.killer, c = ctx(k, p), s = { ...G.newAsk(kind), duo: { ...duo, done: [] } }, e = full(k, p);
      const coat = note('lab', `lab:coat:${p.id}`, 'Волокна идентичны.', [['phys', p]], [p]);
      for (const t of G.TOPICS) G.answer(s, t);
      expect(G.against(s, e.cam, 'where', c)).toBe(true);
      expect(G.against(s, e.dna, 'flat', c)).toBe(true);
      expect(G.against(s, coat, 'dress', c)).toBe(true);
      for (const m of all(kind)) if (s.guard && G.force(kind, m, s.caught.length)) G.make(s, kind, m);
      expect(s.guard, kind).toBe(0);
      expect(G.finish(s, kind, c)).toContain(WEAPON[k.hand.weapon].told(p));
      expect(s.end).toBe('confess');
    }
  });
  it('shown before he has spoken, a piece of evidence catches no lie', () => {
    const k = cases[0], c = ctx(k, k.killer), s = G.newAsk('soft'), e = full(k, k.killer);
    expect(G.show(s, e.cam, c)).toBe('where');
    expect(G.against(s, e.cam, 'where', c)).toBe(false);
    expect(s.guard).toBe(G.FULL.soft.guard);
  });
  it('an innocent never tells how it was done, and only three goes at him make him say he did it', () => {
    for (const k of cases) for (const { p } of k.suspects.filter((x) => x.p !== k.killer)) for (const kind of ['soft', 'hot'] as const) {
      const calm = G.newAsk(kind), hurt = G.newAsk(kind);
      hurt.duo.presses = 3; calm.duo.presses = 2;
      G.finish(calm, kind, ctx(k, p)); G.finish(hurt, kind, ctx(k, p));
      expect([calm.end, hurt.end]).toEqual(['firm', 'false']);
    }
  });
  it('no broken words in what is said', () => {
    for (const k of cases) for (const p of new Set([k.killer, ...k.suspects.map((s) => s.p)])) {
      const c = ctx(k, p), out: string[] = [];
      for (const t of G.TOPICS) out.push(...Object.values(G.word(c, t)));
      for (const kind of ['soft', 'hot', 'sly', 'cold', 'gang'] as const) {
        for (const alone of [true, false]) for (const m of all(kind)) for (const who of ['me', 'gus'] as const) {
          const s = { ...G.newAsk(kind), duo: G.newDuo(who, alone) };
          for (const lies of [0, 2]) {
            s.caught = G.TOPICS.slice(0, lies);
            const said = [G.nameOf(m, kind), G.saying(m, who, kind, c), G.reply(m, G.make(s, kind, m), kind, c), G.manner(s, kind, p)];
            expect(said).not.toContain('');
            out.push(...said);
          }
        }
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
  it('his own gun or knife, matched, ties him to the blow; his shoes only to the flat', () => {
    for (const k of cases) {
      const p = k.killer, by = (kind: string) => note('lab', `lab:${kind}:${p.id}`, 'Совпало.', [['phys', p]], [p]);
      for (const [kind, g] of [['gun', 2], ['blade', 2], ['shoes', 1]] as const) {
        const n = by(kind);
        expect(A.grade(n, 'phys', [n], k, p), kind).toBe(g);
        expect(/заход/.test(A.remark(n, 'phys', g, p)), kind).toBe(g === 1);
      }
      // Somebody else's gun, looked at and cleared.
      const other = note('lab', 'lab:gun:0', 'Гильза не от него.');
      expect(A.grade(other, 'phys', [other], k, p)).toBe(0);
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

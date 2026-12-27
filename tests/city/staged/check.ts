import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { faults } = await import('../../../src/city/deck');
const { things } = await import('../../../src/city/devices');
const { homeSpots } = await import('../../../src/city/home');
const { hideIn } = await import('../../../src/city/hide');
const { STEPS, roundSays, scriptSays, shownIn, unfit, writerOf } = await import('../../../src/city/staged');
const { grade } = await import('../../../src/city/prosecutor');
const { woundOf } = await import('../../../src/city/hand');
const { finish, newAsk } = await import('../../../src/city/grill');
type Note = import('../../../src/city/case').Note;

/** Killings laid out as suicides, in these cities: what does not fit can be found, and there is a way to the court. */
export function stagedIn(from: number, to: number) {
  describe(`laid out as a suicide, cities ${from}–${to}`, () => {
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed);
      for (const n of [2, 6]) {
        const back = keep(city), k = dealCase(city, n, { frame: 'staged' })!, at = `${seed}/${n}`, s = k.staged!, { killer: K, victim: V } = k;
        expect(k.frame, at).toBe('staged');
        expect(faults(city, k), at).toEqual([]);
        expect(['sly', 'cold'], at).toContain(k.hand.kind);

        // Three to five things that do not fit, no two the same, and the keys always.
        expect(s.signs.length, at).toBeGreaterThanOrEqual(3);
        expect(s.signs.length, at).toBeLessThanOrEqual(5);
        expect(new Set(s.signs).size).toBe(s.signs.length);
        expect(s.signs).toContain('keys');

        // He stays to lay it out, and she is called in after he has gone.
        expect(k.leave - k.tk, at).toBeGreaterThanOrEqual(14 * 60);
        expect(k.call, at).toBeGreaterThan(k.leave);
        for (const [id, t] of k.heard) {
          expect(t).not.toContain(STEPS);
          expect(/закрылась дверь/.test(t), `${at} ${id}`).toBe(s.walk.includes(id));
        }
        if (k.glimpse.size) expect(s.signs, at).toContain('steps');
        if (s.bye) { expect(s.bye.at).toBeGreaterThan(k.tk); expect(s.bye.at).toBeLessThan(k.leave); expect(city.people[s.bye.to]).not.toBe(K); }

        // The same things lie there whatever does not fit, and the notes that go together do so by the signs only.
        const T = things(k, city), items = T.spots.flatMap((x) => x.items), of = (key: string) => items.filter((i) => i.ev?.key === key);
        for (const key of ['paper:farewell', 'paper:shopping', 'paper:mug']) expect(of(key).length, `${at} ${key}`).toBe(1);
        expect(of('paper:plan').length, at).toBe(s.signs.includes('plan') ? 1 : 0);
        expect(of('paper:farewell')[0].doc!.writer, at).toBe(s.signs.includes('script') ? 1 : 0);
        expect(shownIn(k, T), at).toBe(true);
        expect(k.clues.some((c) => c.kind === 'weapon' && c.takeable), at).toBe(true);
        expect(k.clues.some((c) => ['casing', 'print', 'fibres', 'nails'].includes(c.kind)), at).toBe(false);
        expect(k.clues.some((c) => c.kind === 'washed'), at).toBe(s.signs.includes('cup'));
        const fits = (a: string, b: string) => { expect(unfit(k, a, b)).toBe(unfit(k, b, a)); return unfit(k, a, b); };
        expect(fits('patrol', 'door')).toBe('keys');
        expect(fits('paper:farewell', 'paper:shopping')).toBe(s.signs.includes('script') ? 'script' : null);
        expect(fits('weapon', 'paper:mug')).toBe(s.signs.includes('side') ? 'side' : null);
        expect(fits('paper:farewell', 'patrol')).toBeNull();
        expect(fits('body', 'paper:shopping')).toBeNull();
        for (const id of k.heard.keys()) expect(fits(`talk:${id}:saw`, 'patrol'), at).toBe(s.walk.includes(id) ? 'steps' : null);

        // For the court: her keys at his home, everybody's hand to compare, his finger on a round.
        const taken = (unit: number) => { const sp = homeSpots(city, unit, V).map((x) => ({ ...x, id: `${unit}:${x.id}` })); hideIn(k, city, unit, sp, []); return sp.flatMap((x) => x.items).flatMap((i) => i.ev?.take ?? []); };
        expect(taken(K.home!).filter((t) => t.kind === 'keys').map((t) => t.pid), at).toEqual([K.id]);
        for (const q of k.suspects) if (q.p.home !== null) {
          const got = taken(q.p.home);
          expect(got.some((t) => t.kind === 'script' && t.pid === q.p.id), `${at} ${q.p.name}`).toBe(true);
          if (q.p !== K && q.p.home !== K.home) expect(got.some((t) => t.kind === 'keys'), at).toBe(false);
        }
        expect(new Set([V, ...k.suspects.map((q) => q.p)].map((p) => writerOf(k, p))).size, at).toBe(k.suspects.length + 1);
        const other = k.suspects.find((q) => q.p !== K)!.p;
        expect(roundSays(k, K)).toContain('совпадает:');
        expect(roundSays(k, other)).toContain('не совпадает');
        expect(scriptSays(k, K)).not.toBe(scriptSays(k, other));
        const note = { id: 1, t: 0, kind: 'lab', src: '', text: '', tags: [{ cat: 'phys', about: K.id }, { cat: 'opp', about: K.id }], key: `lab:keys:${K.id}`, who: [K.id] } as Note;
        expect([grade(note, 'phys', [note], k, K), grade(note, 'opp', [note], k, K), grade(note, 'motive', [note], k, K)], at).toEqual([2, 2, 0]);
        const round = { ...note, tags: [{ cat: 'phys', about: K.id }], key: `lab:sample:${K.id}`, text: roundSays(k, K) } as Note;
        expect(grade(round, 'phys', [round], k, K), at).toBe(2);
        expect(woundOf(k.hand, false, true)).toContain('следов выстрела нет');
        expect(finish(newAsk('soft'), 'soft', { p: K, k } as never)).toContain('ключами');
        back();
      }
    });
  });
}

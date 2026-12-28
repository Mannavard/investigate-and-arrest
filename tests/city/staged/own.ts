import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';

const { dealCase, homeAt, sawOf } = await import('../../../src/city/case');
const { faults, framesFor, levelOf, playedOf } = await import('../../../src/city/deck');
const { things } = await import('../../../src/city/devices');
const { homeSpots } = await import('../../../src/city/home');
const { hideIn } = await import('../../../src/city/hide');
const { latents } = await import('../../../src/city/prints');
const { patrolSays, roundOf, roundSays, scriptSays, unfit } = await import('../../../src/city/staged');
const { ODDS, doubtOf, explained, oddAsks, ownWound, rang } = await import('../../../src/city/own');
const { Rng } = await import('../../../src/core/rng');
type Note = import('../../../src/city/case').Note;

const PAIR = { keys: ['patrol', 'door'], cup: ['washed', 'paper:mug'], plan: ['paper:farewell', 'paper:plan'] } as const;
const BAD = /undefined|null|NaN|\{/;

/** Suicides that were ones, in these cities: a thing or two is odd, and somebody next door can say why. */
export function ownIn(from: number, to: number) {
  describe(`a suicide indeed, cities ${from}–${to}`, () => {
    const met = new Set<string>();
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed);
      for (const n of [2, 3, 6]) {
        const back = keep(city), k = dealCase(city, n, { frame: 'own' })!, at = `${seed}/${n}`, s = k.staged!, V = k.victim;
        expect(k.frame, at).toBe('own');
        expect(faults(city, k), at).toEqual([]);
        expect(k.killer, at).toBe(V);
        expect(k.suspects.length, at).toBe(3);
        expect(k.suspects.some((q) => q.killer || q.p === V), at).toBe(false);
        expect(playedOf(k).kind).toBeUndefined();

        // The call is the same, word for word and by the clock.
        expect(patrolSays(k, 'x')).toContain('Похоже, ');
        expect(k.call - k.tk, at).toBeGreaterThanOrEqual(21 * 60);
        expect(k.call - k.tk, at).toBeLessThanOrEqual(33 * 60);
        expect(homeAt(city, V, k.tk - 300), at).toBe(true);
        expect([k.saw.size, k.glimpse.size], at).toEqual([0, 0]);

        const T = things(k, city), items = T.spots.flatMap((x) => x.items), of = (key: string) => items.filter((i) => i.ev?.key === key);
        for (const key of ['paper:farewell', 'paper:shopping', 'paper:mug']) expect(of(key).length, `${at} ${key}`).toBe(1);
        expect(of('paper:farewell')[0].doc!.writer).toBe(0);
        expect(k.clues.some((c) => c.kind === 'washed'), at).toBe(s.signs.includes('cup'));

        // Each odd thing: Harris would take it, one person explains it, all the others say no.
        expect(s.signs.length, at).toBeGreaterThanOrEqual(1);
        expect(s.signs.length, at).toBeLessThanOrEqual(2);
        const all = [...k.heard.keys()].map((id) => city.people[id]);
        for (const id of s.signs as typeof ODDS) {
          met.add(id);
          const [a, b] = id === 'steps' ? [`talk:${s.walk[0]}:saw`, 'patrol'] : PAIR[id];
          expect(unfit(k, a, b), `${at} ${id}`).toBe(id);
          const said = all.map((p) => ({ p, q: oddAsks(k, p, () => true).find((q) => q.key === `odd:${id}`)! })).map(({ p, q }) => ({ p, text: q.ask().text }));
          expect(said.filter((x) => x.text === s.own![id]!.text).map((x) => x.p.id), at).toEqual([s.own![id]!.who]);
          for (const x of said) expect(x.text, at).not.toMatch(BAD);
          expect(s.own![id]!.who, at).not.toBe(k.caller.id);
          const note = (who: number) => [{ key: `talk:${who}:odd:${id}:40` } as Note];
          expect(explained(k, id, note(s.own![id]!.who))).toBe(true);
          expect(explained(k, id, note(k.caller.id))).toBe(false);
        }
        expect(oddAsks(k, k.caller, () => false)).toEqual([]);
        for (const [id, t] of k.heard) expect(/закрылась дверь/.test(t), `${at} ${id}`).toBe(s.walk.includes(id));

        // The laboratory finds nobody else, and there is nothing at anybody's home.
        expect(ownWound(V)).toContain('следы выстрела');
        expect(roundOf(V, true)).toContain('Чужих нет');
        for (const { p } of k.suspects) {
          expect(roundSays(k, p)).not.toContain('совпадает');
          expect(scriptSays(k, p)).toMatch(/рукой погибше(го|й)\.$/);
          if (p.home === null) continue;
          const sp = homeSpots(city, p.home, V).map((x) => ({ ...x, id: `${p.home}:${x.id}` }));
          hideIn(k, city, p.home, sp, []);
          expect(sp.flatMap((x) => x.items).some((i) => i.ev?.take?.kind === 'keys'), at).toBe(false);
        }
        expect(latents(k, city).every((l) => l.pid === null || l.pid < 0 || l.pid === V.id || k.suspects.some((q) => q.p.id === l.pid)), at).toBe(true);
        expect(sawOf(city, k.caller, V, k.tk - 60, k.tk + 60, k.call, k.tk)?.tags ?? []).toEqual([]);
        expect(doubtOf(k, city), at).toBeNull();
        back();

        // A killing laid out so: the same questions, and nobody has an answer; put down as a suicide, somebody remembers.
        const kept = keep(city), m = dealCase(city, n, { frame: 'staged' })!, near = [...m.heard.keys()].map((id) => city.people[id]);
        for (const p of near) for (const q of oddAsks(m, p, () => true)) expect(q.ask().text, at).toMatch(/^(Не |Нет\.|Мне )/);
        expect(near.some((p) => oddAsks(m, p, () => true).some((q) => q.key === 'odd:keys')), at).toBe(true);
        const d = doubtOf(m, city);
        if (d) { expect([m.killer.id, m.victim.id], at).not.toContain(d.who); const t = rang(d, m.victim, city); expect(t, at).not.toMatch(BAD); expect(t).not.toMatch(/убий|ошиб/i); }
        kept();
      }
    });
    it('the odd things differ', () => expect(met.size).toBeGreaterThanOrEqual(3));
  });
}

export function ownShare() {
  it('one such call in four is a suicide, and two such calls never come in a row', () => {
    const got = { own: 0, staged: 0 }, d = { made: 7, n: 5, level: levelOf(5), last: [], slack: 0 };
    for (let i = 0; i < 6000; i++) { const f = framesFor(d, new Rng(i)).map((x) => x.id).find((x) => x === 'own' || x === 'staged')!; got[f as 'own']++; }
    expect(got.own / (got.own + got.staged)).toBeGreaterThan(0.2);
    expect(got.own / (got.own + got.staged)).toBeLessThan(0.3);
    for (const frame of ['own', 'staged']) for (let i = 0; i < 20; i++) {
      const ids = framesFor({ ...d, last: [{ frame }] }, new Rng(i)).map((x) => x.id);
      expect(ids).not.toContain('own'); expect(ids).not.toContain('staged');
    }
    for (let i = 0; i < 20; i++) expect(framesFor({ ...d, made: 6 }, new Rng(i)).map((x) => x.id)).not.toContain('own');
  });
}

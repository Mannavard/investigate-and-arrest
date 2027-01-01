import { describe, expect, it } from 'vitest';
import type { Case } from '../../../src/city/case';
import type { City } from '../../../src/city/gen';
import type { Frame } from '../../../src/city/frames';
import { digest } from './digest';

const { GEN, applyEvent, buildCity } = await import('../../../src/city/world');
const { dealCase } = await import('../../../src/city/case');
const { DECK, faults, framesFor, handsBy, levelOf, playedOf, seenAt, weigh } = await import('../../../src/city/deck');
const { FRAMES } = await import('../../../src/city/frames');
const { MOTIVE_CARDS, NATURES, SECRET_CARDS, WAY_CARDS } = await import('../../../src/city/cards');
const { kindOf } = await import('../../../src/city/grill');
const { touches } = await import('../../../src/city/hand');
const { refuses, traced } = await import('../../../src/city/swab');
type Played = ReturnType<typeof playedOf>;

/** The cases one by one, to be read: TALK=1 and --silent=false. */
const TALK = !!(globalThis as { process?: { env: Record<string, string> } }).process?.env.TALK;
export const town = (seed: number, day = 0) => buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, day);
/** Everybody's evening and ties, to be put back after a case. */
export function keep(city: City) {
  const was = city.people.map((q) => [q.stays, q.links.map((l) => ({ ...l }))] as const);
  return () => city.people.forEach((q, i) => { if (q.stays !== was[i][0]) { q.stays = was[i][0]; q.segs = null; } q.links = was[i][1].map((l) => ({ ...l })); });
}
const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;

/** Ten cases in a row in each of these cities, each after the ones before it, the dead staying dead. */
export function dealtIn(from: number, to: number) {
  describe(`cases made of cards, cities ${from}–${to}`, () => {
    const all: { n: number; k: Case; touch: number; secrets: number }[] = [], sly = { all: 0, clean: 0, gives: 0 };
    for (let seed = from; seed <= to; seed++) it(`city ${seed}: ten in a row, each can be solved and is not like the last`, { timeout: 120_000 }, () => {
      // One city in four has lived a month already.
      const city = town(seed, seed % 4 ? 0 : 30), last: Played[] = [];
      for (let n = 1; n <= 10; n++) {
        const back = keep(city), t = performance.now(), k = dealCase(city, n, { last })!, ms = Math.round(performance.now() - t), at = `${seed}/${n}`;
        expect(k, at).toBeTruthy();
        const w = weigh(city, k), p = playedOf(k);
        if (TALK) console.log(`${at} ${ms}ms ${p.frame} ${p.motive ?? '-'} ${p.kind}/${p.way} | ${w.why} | ${w.near} | ${w.touch} | ${k.secrets!.map((s) => s.kind)}`);
        if (n > 1) {
          expect(k.frame, `${at}: made of cards`).toBeTruthy();
          expect(faults(city, k, w), at).toEqual([]);
          dealt(city, k, at);
          different([...last, p], at);
          all.push({ n, k, touch: w.touch.filter((x) => x !== 'fingers').length, secrets: k.secrets!.length });
          if (k.hand.kind === 'sly') { sly.all++; if (!traced(k, city)) sly.clean++; if (!refuses(k, city, k.killer)) sly.gives++; }
        }
        last.push(p);
        back();
        applyEvent(city, { day: city.day, k: 'dead', p: k.victim.id, why: 'murder' });
      }
    });
    it('the later ones are harder: less to go by, more hidden', () => {
      const early = all.filter((x) => x.n <= 3), late = all.filter((x) => x.n >= 7);
      expect(mean(late.map((x) => x.touch))).toBeLessThan(mean(early.map((x) => x.touch)));
      expect(mean(late.map((x) => x.secrets))).toBeGreaterThan(mean(early.map((x) => x.secrets)));
    });
    it('all frames, and many sets of evidence', () => {
      if (TALK) console.log(`sets: ${new Set(all.map((x) => touches(x.k.hand).join())).size}; kinds: ${JSON.stringify(Object.fromEntries(Object.keys(NATURES).map((id) => [id, all.filter((x) => x.k.hand.kind === id).length])))}; strangers ${all.filter((x) => x.k.stranger).length} of ${all.length}; sly ${JSON.stringify(sly)}`);
      expect(new Set(all.map((x) => x.k.frame)).size).toBe(FRAMES.filter((f) => !f.deal).length);
      expect(new Set(all.map((x) => touches(x.k.hand).join())).size).toBeGreaterThanOrEqual(6);
    });
    it('a sly one who left neither skin nor fingers gives a sample himself', () => expect(sly.gives).toBe(sly.clean));
  });
}

/** What there is, is what its cards say; and a reason shows in two places, whoever's it is. */
function dealt(city: City, k: Case, at: string) {
  const { hand } = k, F = FRAMES.find((f) => f.id === k.frame)!, cards = [F, NATURES[hand.kind], WAY_CARDS[hand.way]];
  for (const t of touches(hand)) if (t !== 'print') expect(cards.some((c) => c.gives[t as 'nails']), `${at}: ${t}, from none of its cards`).toBeTruthy();
  for (const t of touches(hand)) expect(cards.some((c) => c.takes[t as 'nails'] === 1), `${at}: ${t}, taken away by a card`).toBe(false);
  // Out in the street nobody shows a reason, and what lies there is the frame's own (street.test.ts).
  if (!k.street) for (const s of k.suspects) {
    const seen = seenAt(k, city, s.p);
    expect(seen.length, `${at} ${s.motive}: ${seen}`).toBe(2);
    expect([...seen].sort(), `${at} ${s.motive}`).toEqual([...s.seen!].sort());
    for (const p of seen) if (p !== 'talk') expect(MOTIVE_CARDS[s.motive].seen, at).toContain(p);
  }
  for (const s of k.secrets!) expect(SECRET_CARDS[s.kind], at).toBeTruthy();
  expect(k.secrets!.length, at).toBeLessThanOrEqual(levelOf(k.n).secrets[1]);
  if (k.stranger) expect(k.suspects.some((s) => s.p === k.killer), at).toBe(false);
}

function different(row: Played[], at: string) {
  const p = row[row.length - 1], one = row[row.length - 2];
  expect(one.frame, `${at}: the same frame twice`).not.toBe(p.frame);
  expect([one.frame, p.frame].sort().join(), `${at}: the same call twice`).not.toBe('own,staged');
  expect(row.slice(-4, -1).some((x) => !!p.kind && x.kind === p.kind && x.way === p.way), `${at}: ${p.kind} with ${p.way} again`).toBe(false);
  expect([...p.touch!].sort(), `${at}: the same proof as last time`).not.toEqual([...one.touch!].sort());
}

/** A frame the game does not have: written here, and nothing else touched. */
const TEST: Frame = {
  id: 'test', name: 'Проба', stranger: true, gives: { print: 1 }, takes: { phone: 1, cups: 1, fingers: 1 }, weight: 5, since: DECK + 1,
  *cast(o) { for (const c of o.callers(true)) if (c.V.age >= 40) yield c; },
};

export function deckRules() {
  it('the sly one mostly leaves neither skin nor fingers', () => {
    const city = town(14), K = city.people.find((p) => p.resident && p.age >= 20 && kindOf(p, 'debt') === 'sly')!, F = FRAMES[0];
    const hands = Array.from({ length: 60 }, (_, i) => handsBy(city, K, 'debt', F, { made: 3, n: i + 2, level: levelOf(i + 2), last: [], slack: 0 })[0]);
    expect(hands.filter((h) => h.clean && !h.nails).length).toBeGreaterThan(30);
    for (const h of hands) expect(touches(h).length).toBeGreaterThanOrEqual(2);
  });
  it('a new frame is one more card: it is dealt, it can be solved, and no frame comes twice', { timeout: 90_000 }, () => {
    const city = town(5), last: Played[] = [], deck = [...FRAMES, TEST];
    for (let n = 2; n <= 7; n++) {
      const back = keep(city), k = dealCase(city, n, { made: DECK + 1, last, deck })!;
      expect(k.frame).not.toBe(last[last.length - 1]?.frame);
      expect(faults(city, k), `${n} ${k.frame}`).toEqual([]);
      if (k.frame === 'test') { expect(k.victim.age).toBeGreaterThanOrEqual(40); expect(k.hand.phoneGone).toBe(true); }
      last.push(playedOf(k));
      back();
    }
    expect(last.some((p) => p.frame === 'test')).toBe(true);
    // One begun before it came is not dealt it.
    const d = { made: DECK, n: 5, level: levelOf(5), last: [], slack: 0 };
    for (let i = 0; i < 20; i++) expect(framesFor(d, new Rng(i), deck).map((f) => f.id)).not.toContain('test');
  });
  it('a begun case comes out the same when it is opened again by what is kept of it', { timeout: 90_000 }, () => {
    for (const seed of [2, 9]) {
      const last: Played[] = [{ frame: 'quarrel', kind: 'hot', way: 'house', touch: ['fibres', 'nails', 'print'] }];
      for (const n of [2, 3, 8]) {
        const A = town(seed), a = dealCase(A, n, { last })!, B = town(seed), b = dealCase(B, n, { made: DECK, last: JSON.parse(JSON.stringify(last)), frame: a.frame })!;
        expect(digest(B, b), `${seed}/${n}`).toBe(digest(A, a));
        last.push(playedOf(a));
      }
    }
  });
}
const { Rng } = await import('../../../src/core/rng');

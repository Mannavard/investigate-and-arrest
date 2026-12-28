import { describe, expect, it } from 'vitest';
import type { Case } from '../../../src/city/case';
import type { City } from '../../../src/city/gen';
import type { SecretKind, Trip } from '../../../src/city/secret';

Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
(globalThis as { location?: unknown }).location ??= { search: '' };
const { GEN, buildCity } = await import('../../../src/city/world');
const { dealCase, homeAt, nearScene, tellsApart } = await import('../../../src/city/case');
const { things } = await import('../../../src/city/devices');
const { latents } = await import('../../../src/city/prints');
const { stayAt } = await import('../../../src/city/move');
const { pastOf, tieOf } = await import('../../../src/city/past');
const { back } = await import('../../../src/city/pasttext');
const { playedOf } = await import('../../../src/city/deck');
const { refuses, traced } = await import('../../../src/city/swab');
const { touches } = await import('../../../src/city/hand');
const { eyes, onTape } = await import('../../../src/city/tape/passes');

/** The counts, to be read: TALK=1. */
const TALK = !!(globalThis as { process?: { env: Record<string, string> } }).process?.env.TALK;
const KINDS: SecretKind[] = ['affair', 'visited', 'found', 'covers', 'side', 'police'];

/** Six cases by the people's history in every one of these cities (in parts, so that they run side by side). */
export function secretsIn(from: number, to: number) {
  describe(`what the innocent hide, cities ${from}–${to}`, () => {
    const met = new Set<SecretKind>();
    /** Of the cases where the killer is one of those with a reason: how many, and in how many he alone refuses a swab. */
    const swabs = { all: 0, only: 0 };
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 90_000 }, () => {
      // One city in four has lived a month already.
      const city = buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, seed % 4 ? 0 : 30);
      const last: ReturnType<typeof playedOf>[] = [];
      for (let n = 1; n <= 6; n++) {
        const was = city.people.map((q) => [q.stays, q.segs, q.links] as const);
        const k = dealCase(city, n, { last })!;
        last.push(playedOf(k));
        expect(k, `${seed}/${n}`).toBeTruthy();
        sound(city, k, `${seed}/${n}`);
        for (const s of k.secrets!) met.add(s.kind);
        swab(city, k, `${seed}/${n}`, swabs);
        city.people.forEach((q, i) => { [q.stays, q.segs, q.links] = was[i]; });
      }
    });
    it('a refusal does not give the killer away: he alone refuses in a third of the cases at most', () => { if (TALK) console.log(`alone: ${swabs.only} of ${swabs.all}`); expect(swabs.only / swabs.all, `${swabs.only} of ${swabs.all}`).toBeLessThanOrEqual(1 / 3); });
    // The rarest comes once in eight cases, and goes by families: one that these few cities do not have is looked for in ten more.
    it('all six of them are met', { timeout: 120_000 }, () => {
      for (let seed = to + 40; seed < to + 50 && met.size < KINDS.length; seed++) {
        const city = buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, 0);
        for (let n = 2; n <= 5; n++) {
          const was = city.people.map((q) => [q.stays, q.segs, q.links] as const);
          for (const s of dealCase(city, n)!.secrets!) met.add(s.kind);
          city.people.forEach((q, i) => { [q.stays, q.segs, q.links] = was[i]; });
        }
      }
      expect([...met].sort()).toEqual([...KINDS].sort());
    });
  });
}

/** Who gives a sample, and that the case can be solved when the killer does. */
function swab(city: City, k: Case, at: string, count: { all: number; only: number }) {
  const no = k.suspects.map((s) => s.p).filter((p) => refuses(k, city, p));
  for (const s of k.secrets!) {
    if (s.kind === 'found' || s.kind === 'police') expect(no, `${at} ${s.kind}`).toContain(s.p);
    // Out with it, he has nothing against it.
    expect(refuses(k, city, s.p, true), at).toBe(false);
  }
  if (k.killer === k.victim) return;
  if (!k.stranger) { count.all++; if (no.length === 1 && no[0] === k.killer) count.only++; }
  if (refuses(k, city, k.killer)) return;
  // He gives it only where nothing of him would match it.
  expect(k.stranger || traced(k, city), at).toBe(false);
  // A reason and his face near the scene make a warrant; at home there is what ties him to it.
  const door = k.b.door;
  // (For the street it is the piece of a finger on the case, in place of the reason: that one is the whole gang's.)
  expect(!!k.street || k.papers.some((x) => x.tags.some((t) => t.cat === 'motive' && t.about === k.killer.id)), at).toBe(true);
  expect(onTape(city, eyes(city, k.b.id), k.killer, k.dep, k.call + 1200).some((x) => x.face && Math.hypot(x.eye.x - door.x - 0.5, x.eye.y - door.y - 0.5) < 45 && Math.abs(x.t - k.tk) <= 2700), `${at}: on a camera near the scene`).toBe(true);
  expect(touches(k.hand).some((t) => ['fibres', 'torn', 'gun', 'blade'].includes(t)), at).toBe(true);
}

function sound(city: City, k: Case, at: string) {
  const all = k.secrets!, net = eyes(city, k.b.id), P = city.people;
  const inB = (id: number, t: number, b: number) => { const pl = stayAt(city, P[id], t); return pl?.k === 'in' && pl.b === b; };
  // A shooting in the street is hard enough without: nobody there says a word.
  expect(all.length, at).toBeGreaterThanOrEqual(k.street ? 0 : 1);
  expect(all.length, at).toBeLessThanOrEqual(k.n === 1 ? 1 : 2);
  if (k.n === 1) expect(all[0].kind, at).toBe('visited');
  expect(new Set(all.map((s) => s.p)).size, at).toBe(all.length);
  expect(new Set(all.map((s) => s.kind)).size, at).toBe(all.length);
  const T = things(k, city), prints = latents(k, city), near = nearScene(city, k.b, k.tk);
  const lies = (open: string) => T.spots.some((x) => x.items.some((i) => i.open === open));
  // The killer's own hand is not crowded off the handle.
  if (all.some((s) => s.message || s.kind === 'found') && !k.stranger && !k.hand.wiped && !k.hand.gloves) expect(prints.some((l) => l.view === 'door' && l.pid === k.killer.id), at).toBe(true);

  for (const s of all) {
    const say = `${at} ${s.kind} ${s.p.name}`, h = pastOf(city, s.p);
    // One of the suspects, and not the killer; and something still tells him from the killer.
    const sus = k.suspects.find((x) => x.p === s.p);
    expect(sus && !sus.killer, say).toBe(true);
    // (Where she did it herself there is nobody to be told from.)
    if (k.killer !== k.victim) expect(tellsApart(city, k.killer, s.p, { near, saw: k.saw.size > 0, stranger: k.stranger, hand: k.hand }).length, say).toBeGreaterThan(0);
    // What he says is not the truth; two things at least clear him, and one breaks his word.
    expect(s.lie && s.truth && s.lie !== s.truth, say).toBeTruthy();
    expect(s.proofs.filter((x) => x.clears).length, say).toBeGreaterThanOrEqual(2);
    expect(s.proofs.some((x) => x.breaks), say).toBe(true);
    expect([s.lie, s.truth, ...s.proofs.map((x) => x.text)].join(' '), say).not.toMatch(/undefined|null|NaN/);

    // Where he was: over the very hour, and not at the scene.
    const over = (t: Trip, id: number) => {
      expect(t.dep < t.arr && t.arr < k.tk && k.tk < t.leave && t.leave < t.back, say).toBe(true);
      expect(stayAt(city, P[id], k.tk)?.what, say).toBe(t.place.what);
      expect(t.place.k === 'in' && t.place.b !== k.b.id, say).toBe(true);
    };
    const away = s.theirs ?? (s.kind === 'affair' || s.kind === 'side' ? { trip: s.trip!, kind: s.kind, with: s.other! } : null);
    const goer = s.theirs ? s.other! : s.p;
    if (away) {
      over(away.trip, goer.id);
      const b = away.trip.place.k === 'in' ? away.trip.place.b : -1;
      expect(inB(away.with.id, k.tk, b), say).toBe(true);
      expect(s.proofs.some((x) => x.by === 'word' && (x.who === away.with.id || x.who === goer.id)), say).toBe(true);
      const hg = pastOf(city, goer);
      if (away.kind === 'affair') expect(hg.affairs.some((a) => a.other === away.with.id && a.until === undefined), say).toBe(true);
      else expect(hg.sides.some((x) => x.b === b && x.until === undefined), say).toBe(true);
    }
    if (s.kind === 'covers') {
      expect(goer.home, say).toBe(s.p.home);
      if (s.trip) expect(s.trip.dep >= away!.trip.dep && s.trip.back <= away!.trip.back, say).toBe(true);
    }
    if (s.kind === 'police') {
      expect(h.old.length, say).toBeGreaterThan(0);
      expect(s.proofs.some((x) => x.by === 'base'), say).toBe(true);
    }
    if (s.kind === 'visited') {
      expect(prints.some((l) => l.view === 'door' && l.pid === s.p.id), say).toBe(true);
      // Her message is in the phone; with no phone there, a leaf by her hand.
      expect(k.phone.some((x) => x.text === s.message!.text), say).toBe(true);
      const leaf = JSON.stringify(T, (key, v: unknown) => (key === 'genome' ? undefined : v)).includes(`visit:${s.p.id}`);
      expect(leaf, `${say}: a leaf or a phone`).toBe(!lies('phone'));
      expect(k.heard.has(s.proofs.find((x) => x.by === 'word' && x.breaks)!.who!), say).toBe(true);
    }
    if (s.kind === 'found') {
      const t = s.trip!;
      // After the killer and before the call, and a neighbour heard the door again.
      expect(k.leave < t.arr && t.leave < k.call, say).toBe(true);
      expect(inB(s.p.id, (t.arr + t.leave) / 2, k.b.id), say).toBe(true);
      expect(homeAt(city, k.caller, k.call), say).toBe(true);
      const who = s.proofs.find((x) => x.by === 'word')!.who!;
      expect(k.heard.get(who), say).toContain('дверь хлопнула ещё раз');
      expect(homeAt(city, P[who], t.leave), say).toBe(true);
      const sole = k.clues.find((c) => c.kind === 'print2')!;
      expect(sole, say).toBeTruthy();
      // Nothing on the clue itself says whose it is.
      expect(sole.pid, say).toBeUndefined();
      expect(sole.lab!.text, say).not.toContain(s.p.name);
      expect(prints.some((l) => l.view === 'door' && l.pid === s.p.id), say).toBe(true);
      expect(lies('wallet'), say).toBe(false);
    } else expect(k.clues.some((c) => c.kind === 'print2') && !all.some((x) => x.kind === 'found'), say).toBe(false);

    for (const x of s.proofs) {
      if (x.who !== undefined) { expect(P[x.who].gone, say).toBeFalsy(); expect(x.who, say).not.toBe(k.killer.id); expect(x.who, say).not.toBe(k.victim.id); }
      // Every recording can be found on that very camera, before the last minute kept.
      if (x.seen) {
        const { p, cam, t, face } = x.seen, got = onTape(city, net.filter((e) => e.name === cam), P[p], t - 90, t + 90);
        expect(got.some((g) => g.a <= t && t <= g.b && g.face === face), `${say} ${x.text}`).toBe(true);
        expect(t, say).toBeLessThanOrEqual(k.call + 20 * 60);
      }
    }
  }

  // The case says of them what their history does.
  for (const s of k.suspects) {
    const tie = tieOf(city, s.p, k.victim.id), say = `${at} ${s.motive} ${s.p.name}`;
    const sort = ({ debt: 'debt', ex: 'ex', grudge: 'quarrel' } as Record<string, string>)[s.motive];
    if (!sort || tie?.sort !== sort) continue;
    const paper = k.papers.find((x) => x.tags.some((g) => g.about === s.p.id))!.text;
    if (s.motive === 'debt') {
      expect(paper, say).toContain(`${s.loan!.sum} долларов`);
      expect(T.wallet, say).toBeTruthy();
      if (!s.seen || s.seen.includes('bank')) expect(JSON.stringify(T.bank.statement), say).toContain(`-${s.loan!.n}`);
    }
    if (s.motive === 'ex') { expect(s.ended, say).toMatch(/\d{4}/); expect(s.says, say).toContain(back(city.day - tie.turn!.day)); }
    expect(s.says, say).toBeTruthy();
  }
  const words = [...k.papers, ...k.phone, ...[...k.gossip.values()].flat()].map((x) => x.text).join(' ');
  expect(words, at).not.toMatch(/undefined|null|NaN|три года назад/);
}

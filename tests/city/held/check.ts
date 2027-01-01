import { describe, expect, it } from 'vitest';
import type { Note } from '../../../src/city/case';
import type { CaseUI } from '../../../src/city/caseui';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { DECK, playedOf } = await import('../../../src/city/deck');
const { things } = await import('../../../src/city/devices');
const { T0 } = await import('../../../src/city/gen');
const { DEADLINE, feeds, feedsNow, pairOf } = await import('../../../src/city/held');
const { bagOf, groveOf, grovesOf } = await import('../../../src/city/hidden');
const { hideIn } = await import('../../../src/city/hide');
const { homeSpots } = await import('../../../src/city/home');
const { Hunt } = await import('../../../src/city/hunt');
const { AGO, TILL } = await import('../../../src/city/lost');
const { locate, stayAt } = await import('../../../src/city/move');
const { catsOf, grade, outcome } = await import('../../../src/city/prosecutor');
const { Rescue } = await import('../../../src/city/rescue');
const { eyes, onTape } = await import('../../../src/city/tape/passes');

const note = (key: string, text = '', tags: Note['tags'] = []) => ({ id: 0, t: 0, src: 'х', text, tags, kind: 'scene', key, who: [] }) as unknown as Note;

/** One is kept in an empty flat, in these cities: the evening holds together, he can be got out, and it can be too late. */
export function heldIn(seeds: number[]) {
  describe(`one who is kept against his will, cities ${seeds.join(', ')}`, () => {
    for (const seed of seeds) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed, 5), back = keep(city), deal = () => dealCase(city, 2, { frame: 'held', then: () => town(seed, 5 - AGO) })!, k = deal(), L = k.lost!, h = L.held!, V = k.victim, H = L.host;
      expect([k.frame, k.killer]).toEqual(['held', H]);
      expect(new Set([V, L.asker, H]).size).toBe(3);
      // Nobody lives there, then or now, and it is neither of their houses.
      expect(L.unit.residents.length + L.then.units[L.unit.id].residents.length).toBe(0);
      expect([V, H].map((p) => city.units[p.home!].b)).not.toContain(L.b.id);
      // It begins as the other two do.
      expect(k.clues.map((c) => c.kind).sort()).toEqual(['door', 'pegs']);
      expect(L.saw.length).toBeGreaterThan(0);

      // The evening before last, by the clock; the bag stays at home.
      const t = [T0, L.go, L.atm, L.off.t, L.there, h.left, h.food.from, h.food.in, h.food.out, TILL];
      expect(t).toEqual([...t].sort((a, b) => a - b));
      const v = L.then.people[V.id], x = L.then.people[H.id], cams = eyes(L.then, -1);
      expect(onTape(L.then, cams, v, L.go - 60, TILL).some((q) => q.into === L.b.id)).toBe(true);
      expect(onTape(L.then, cams, x, h.food.from - 1, h.food.in + 1).some((q) => q.eye.cross && q.face && feeds(k, H, q.t))).toBe(true);
      expect([bagOf(k, V, L.go + 60), pairOf(k, V, L.go + 60), pairOf(k, H, h.left + 60)]).toEqual([false, true, false]);
      for (const at of [L.there + 120, h.left - 60]) { expect(stayAt(L.then, v, at)).toMatchObject({ unit: L.unit.id }); expect(stayAt(L.then, x, at)).toMatchObject({ unit: L.unit.id }); }

      // Tonight: he sits there till six; the other comes with food, and once more before the hour.
      for (const at of [k.call, DEADLINE]) expect(stayAt(city, V, at)).toMatchObject({ unit: L.unit.id });
      expect(k.call).toBeLessThan(h.visit.from);
      expect(feedsNow(k, H, (h.visit.from + h.visit.in) / 2)).toBe(true);
      expect(stayAt(city, H, (h.visit.in + h.visit.out) / 2)).toMatchObject({ unit: L.unit.id });
      expect(stayAt(city, H, 28 * 3600)).toMatchObject({ unit: H.home });
      expect(stayAt(city, H, DEADLINE)).toMatchObject({ unit: L.unit.id });
      expect(stayAt(city, H, h.late.home + 60)).toMatchObject({ unit: H.home });
      expect(grovesOf(city)).toContain(groveOf(city, h.late));
      expect(JSON.stringify(things(k, city).spots)).not.toMatch(/undefined|NaN/);
      expect(things(k, city).spots.some((s) => s.items.some((i) => i.ev?.key === 'paper:why'))).toBe(true);
      const spots = homeSpots(city, H.home!, V); hideIn(k, city, H.home!, spots, []);
      expect(spots.flatMap((s) => s.items.flatMap((i) => (i.ev?.take ? [i.ev.take.kind] : [])))).toContain('wallet');

      // What Harris takes for a kidnapping: two that point there, of different sorts; never for a murder.
      const at = { now: 0 }, notes: Note[] = [], said: string[] = [];
      const ui = {
        k, notes, h: { city }, tapes: { town: true, settle() {} }, focusQ: null, closed: false, busy: false, talking: null, ring: (_: unknown, s: string) => said.push(s), renderBoard() {}, ruledMurder() {}, meet() {}, dispatcher: {}, harris: {},
        note: (kind: string, src: string, text: string, tags: Note['tags'], key: string) => { const n = { ...note(key, text, tags), kind, src } as Note; notes.push(n); return n; },
        search: { filmed: true, begun: true, found: false, has: (s: string) => notes.some((n) => n.key.startsWith(s)) }, ruling: { ruled: 'held' as string | null }, takedown: { busy: false, due: null, cancel() {} }, posts: { detIn: () => false },
      } as unknown as CaseUI;
      const R = new Rescue(ui, null!, { city, now: () => at.now } as never), hunt = new Hunt(ui, null!, { city, now: () => at.now } as never);
      Object.assign(ui, { rescue: R, hunt });
      const inn = note(`cam:${V.id}`), met = note(`talk:${L.saw[0]}:seen:1`), call = note(`talk:${L.asker.id}:called:1`), food = note(`cam:${H.id}`, 'с пакетом'), wall = note('held:knock');
      for (const b of [call, food, wall]) for (const a of [inn, met]) { expect(R.weigh(a, b)).toBeTruthy(); expect(R.weigh(b, a)).toBeTruthy(); }
      expect(R.weigh(inn, met)).toBeNull();
      expect(R.weigh(inn, note('bank:statement'))).toBeNull();
      for (const a of [inn, met]) for (const b of [note('bank:statement'), note('lost:phone'), call]) expect(hunt.weigh(a, b) ?? {}).not.toHaveProperty('yes');

      // Got out alive: he says it himself, and three questions are asked.
      expect(catsOf(k)).toEqual(['motive', 'opp', 'phys']);
      const own = note(`talk:${V.id}:held:1`, '', [{ cat: 'motive', about: H.id }, { cat: 'opp', about: H.id }]), purse = note(`lab:wallet:${H.id}`, '', [{ cat: 'phys', about: H.id }]);
      expect([grade(own, 'motive', [], k, H), grade(own, 'opp', [], k, H), grade(own, 'phys', [], k, H), grade(purse, 'phys', [], k, H)]).toEqual([2, 2, 0, 2]);
      const pts = (saved: boolean) => outcome([2, 2, 2], true, 0, saved).rows.reduce((s, r) => s + r[1], 0);
      expect(pts(true)).toBe(pts(false) + 3);

      // Nobody came: a quarter past six it is a killing, once, and the same again from a save.
      at.now = DEADLINE + 800; R.tick(at.now);
      expect([R.late, L.dead]).toEqual([false, undefined]);
      at.now = DEADLINE + 901; R.tick(at.now); R.tick(at.now + 60);
      expect([R.late, ui.ruling.ruled, notes.filter((n) => n.key === 'held:late').length, said.length]).toEqual([true, 'murder', 1, 2]);
      expect(L.dead).toBe(h.late);
      expect(V.appears).toBe(Infinity);
      expect(k.tk).toBe(h.late.tk);
      expect(R.away(H)).toBe(true);
      expect(catsOf(k)).toEqual(['motive', 'opp', 'phys', 'dead']);
      expect(grade(note('lab:stain'), 'dead', [], k, H)).toBe(2);
      expect(k.clues.filter((c) => c.kind === 'stain' && c.wait).length).toBe(1);
      const kept = JSON.parse(JSON.stringify(R.save()));
      back();

      const again = deal(), M = again.lost!;
      expect([again.victim.id, again.killer.id, M.unit.id, M.go, M.held!.visit.from, M.held!.late.lie.x, M.dead]).toEqual([V.id, H.id, L.unit.id, L.go, h.visit.from, h.late.lie.x, undefined]);
      const R2 = new Rescue({ k: again, ruling: { ruled: 'murder' } } as unknown as CaseUI, null!, { city, now: () => 0 } as never);
      R2.load(kept);
      expect([again.lost!.dead === M.held!.late, again.tk, again.victim.appears]).toEqual([true, h.late.tk, Infinity]);
      back();
    });
  });
}

/** In the game itself: dealt of the deck with the rest, all three ways of it, and not where there was no such evening. */
export function goneDealt(seeds: number[]) {
  const got = new Map<string, number>();
  for (const seed of seeds) it(`city ${seed}: one who is missing comes up among the rest`, { timeout: 120_000 }, () => {
    const city = town(seed, 5), last: ReturnType<typeof playedOf>[] = [];
    for (let n = 2; n <= 9; n++) {
      const back = keep(city), k = dealCase(city, n, { last, then: () => town(seed, 5 - AGO) })!;
      expect(k, `${seed}/${n}`).toBeTruthy();
      const one = last[last.length - 1]?.frame, gone = (f?: string) => f === 'lost' || f === 'hidden' || f === 'held';
      expect(k.frame).not.toBe(one);
      expect(gone(one) && gone(k.frame), `${seed}/${n}: the same call twice`).toBe(false);
      if (gone(k.frame)) got.set(k.frame!, (got.get(k.frame!) ?? 0) + 1);
      last.push(playedOf(k));
      back();
    }
  });
  return got;
}
export { DECK };

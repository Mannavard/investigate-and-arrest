import { describe, expect, it } from 'vitest';
import type { Note } from '../../../src/city/case';
import type { CaseUI } from '../../../src/city/caseui';
import { keep, town } from '../deck/check';

const { atScene, handAt } = await import('../../../src/city/crew');
const { dealCase } = await import('../../../src/city/case');
const { things } = await import('../../../src/city/devices');
const { T0 } = await import('../../../src/city/gen');
const { bagOf, groveOf, grovesOf, pullsOf } = await import('../../../src/city/hidden');
const { hideIn } = await import('../../../src/city/hide');
const { homeSpots } = await import('../../../src/city/home');
const { Hunt, AGAIN } = await import('../../../src/city/hunt');
const { AGO, TILL } = await import('../../../src/city/lost');
const { locate, stayAt } = await import('../../../src/city/move');
const { catsOf, grade } = await import('../../../src/city/prosecutor');
const { sledgeAt } = await import('../../../src/city/sledge');
const { eyes, onTape } = await import('../../../src/city/tape/passes');

const note = (key: string, text = '', tags: Note['tags'] = []) => ({ id: 0, t: 0, src: 'х', text, tags, kind: 'scene', key, who: [] }) as unknown as Note;

/** One is dead and hidden, in these cities: the evening holds together, it can be found out, and it can be taken to court. */
export function hiddenIn(seeds: number[]) {
  describe(`one who was killed and hidden, cities ${seeds.join(', ')}`, () => {
    for (const seed of seeds) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed, 5), n = 2, back = keep(city), deal = () => dealCase(city, n, { frame: 'hidden', then: () => town(seed, 5 - AGO) })!, k = deal(), L = k.lost!, d = L.dead!, V = k.victim, K = k.killer;
      expect(k.frame).toBe('hidden');
      expect(K).toBe(L.host);
      expect(new Set([V, L.asker, K]).size).toBe(3);
      expect(city.units[K.home!].b).not.toBe(city.units[V.home!].b);
      // It begins as the other one does: no body, nobody named.
      expect(k.clues.map((c) => c.kind).sort()).toEqual(['door', 'pegs']);
      expect(k.address).toContain(k.b.address);

      // The evening before last, by the clock: he goes in, and all that is done with his things is done after.
      const t = [T0, L.go, L.there, d.tk, d.went, d.in, d.from, L.off.t, L.atm, d.back, d.lie.out, d.lie.laid, d.lie.off, d.home, TILL];
      expect(t).toEqual([...t].sort((a, b) => a - b));
      const v = L.then.people[V.id], h = L.then.people[K.id];
      expect(stayAt(L.then, v, d.tk)).toMatchObject({ unit: K.home });
      expect(stayAt(L.then, h, d.tk)).toMatchObject({ k: 'in', unit: K.home });
      expect(locate(L.then, h, d.in + 60).b).toBe(k.b.id);
      expect(locate(L.then, h, (d.lie.laid + d.lie.off) / 2).b).toBe(-1);
      // The cameras: he goes in, and never out; the other with the bag, then with the sled.
      const cams = eyes(L.then, -1), way = onTape(L.then, cams, v, L.go - 60, TILL), trip = onTape(L.then, cams, h, d.went - 60, d.home + 60);
      expect(way.some((x) => x.into === L.b.id)).toBe(true);
      expect(way.some((x) => x.t > L.there + 60)).toBe(false);
      expect(trip.some((x) => x.eye.cross && x.face && bagOf(k, K, x.t))).toBe(true);
      expect(trip.some((x) => x.eye.cross && x.face && pullsOf(k, K, x.t) === 'full')).toBe(true);
      expect(bagOf(k, V, L.go + 60)).toBe(false);

      // Tonight he is nowhere to be met; the other sits at home.
      for (const at of [k.call, 29 * 3600]) { expect(locate(city, V, at).b).toBe(-1); expect(stayAt(city, K, at)).toMatchObject({ unit: K.home }); }
      expect(V.appears).toBe(Infinity);

      // The papers name whom he owed or had fallen out with.
      const got = things(k, city), papers = got.spots.flatMap((s) => s.items.flatMap((i) => (i.ev ? [i.ev] : [])));
      expect(papers.some((e) => e.key === 'paper:why')).toBe(true);
      expect(JSON.stringify(got.spots)).not.toMatch(/undefined|NaN/);

      // Where he lies is one of the places to be combed.
      const all = grovesOf(city), g = groveOf(city, d);
      expect(all.length).toBeGreaterThan(1);
      expect(all).toContain(g);
      expect(new Set(all.map((x) => x.name)).size).toBe(all.length);

      // In his home: the floor, the dead one's papers, the sled.
      d.sled = true;
      const lay = (unit: number) => { const sp = homeSpots(city, unit, V); hideIn(k, city, unit, sp, []); return sp; };
      const finds = lay(K.home!).flatMap((s) => s.items.flatMap((i) => (i.ev?.take ? [i.ev.take.kind] : [])));
      expect(finds).toEqual(expect.arrayContaining(['stain', 'wallet', 'sledge']));
      expect(sledgeAt(k, city, K.home!)?.his).toBe(true);
      const other = city.people.find((p) => p.resident && p.home !== null && p.home !== K.home && p.home !== V.home)!;
      expect(lay(other.home!).flatMap((s) => s.items.map((i) => i.art))).not.toContain('stain');

      // What Harris takes: that he went in, against what was done later; not two of a kind, and not without the cameras.
      const ui = { k, notes: [], search: { filmed: true }, rescue: { saved: null }, tapes: { town: true }, h: { city } }, H = new Hunt(ui as unknown as CaseUI, null!, null!);
      const inn = note(`cam:${V.id}`), bank = note('bank:statement'), phone = note('lost:phone'), door = note(`talk:9999:seen:1`, `А около 21:00 ${AGAIN}`);
      for (const x of [bank, phone, door]) { expect(H.weigh(inn, x)).toHaveProperty('yes'); expect(H.weigh(x, inn)).toHaveProperty('yes'); }
      expect(H.weigh(bank, phone)).toBeNull();
      expect(H.weigh(inn, note(`talk:${K.id}:seen:1`))).toHaveProperty('no');
      ui.tapes.town = false;
      expect(H.weigh(inn, bank)).toHaveProperty('no');

      // The court: with no body a fourth question, and only the floor answers it well.
      expect(catsOf(k)).toEqual(['motive', 'opp', 'phys', 'dead']);
      const stain = note(`lab:stain:${K.id}`, 'ДНК совпадает', [{ cat: 'phys', about: K.id }, { cat: 'opp', about: K.id }]);
      expect(grade(stain, 'dead', [], k, K)).toBe(2);
      expect(grade(stain, 'phys', [], k, K)).toBe(2);
      expect(grade(bank, 'dead', [], k, K)).toBeLessThan(2);
      k.clues.push({ ...k.clues[0], kind: 'body', b: -1 });
      expect(catsOf(k)).toEqual(['motive', 'opp', 'phys']);

      // The technicians by the body, with nothing else there to take: each is somewhere all the while.
      Object.assign(k.clues[k.clues.length - 1], { x: d.lie.x, y: d.lie.y });
      k.clues.push({ ...k.clues[0], kind: 'patrol', b: -1, x: d.lie.cop.x, y: d.lie.cop.y });
      const show = atScene(city, k, { x: Math.floor(d.lie.track[0].x), y: Math.floor(d.lie.track[0].y) }, 80_000, { kinds: [], missed: [] });
      expect(show.carry).not.toBeNull();
      for (const h of show.hands) for (let t = h.t0; t < h.t1; t += 5) expect(Number.isFinite(handAt(city, h, t)?.x)).toBe(true);

      back();
      const again = deal();
      expect([again.victim.id, again.killer.id, again.lost!.go, again.lost!.dead!.tk, again.lost!.dead!.lie.x, again.lost!.dead!.stain.x]).toEqual([V.id, K.id, L.go, d.tk, d.lie.x, d.stain.x]);
      back();
    });
  });
}
/** Two who are missing in one city, one dead and one not: Harris has nothing to go by where he only went away. */
export function goneIn(seed: number) {
  it(`city ${seed}: he who went away is not taken for dead`, { timeout: 60_000 }, () => {
    const city = town(seed, 5), back = keep(city), k = dealCase(city, 2, { frame: 'lost', then: () => town(seed, 5 - AGO) })!, V = k.victim, K = k.lost!.host;
    const H = new Hunt({ k, notes: [], search: { filmed: true }, rescue: { saved: null }, tapes: { town: true }, h: { city } } as unknown as CaseUI, null!, null!);
    const all = [note(`cam:${V.id}`), note('bank:statement'), note('lost:phone'), note(`talk:${k.lost!.heard[0]}:seen:1`), note(`talk:${K.id}:seen:1`)];
    for (const a of all) for (const b of all) if (a !== b) expect(H.weigh(a, b) ?? {}).not.toHaveProperty('yes');
    expect(catsOf(k)).toEqual(['motive', 'opp', 'phys']);
    back();
  });
}

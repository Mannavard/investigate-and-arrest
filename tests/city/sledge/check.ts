import { describe, expect, it } from 'vitest';
import type { CaseUI as UI, Answer } from '../../../src/city/caseui';
import type { City, Person } from '../../../src/city/gen';
import type { Note } from '../../../src/city/case';
import { keep, town } from '../deck/check';

// Just enough of a page for the windows' modules.
const any: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : any), set: () => true, apply: () => any, construct: () => any as object });
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener: () => {}, document: any, Image: any, getComputedStyle: any, Path2D: any, ResizeObserver: any, matchMedia: any, window: { setTimeout: () => 0, clearTimeout: () => {}, addEventListener: () => {} } });
const { GEN, setWorld } = await import('../../../src/city/world');
const { dealCase, homeAt } = await import('../../../src/city/case');
const { faults, weigh } = await import('../../../src/city/deck');
const { FT } = await import('../../../src/city/gen');
const { realize } = await import('../../../src/city/move');
const { sledOf } = await import('../../../src/city/moved');
const { sledgeAt, sledgeSpot, matchSays, backOf, dustSays, hasOne } = await import('../../../src/city/sledge');
const { hideIn } = await import('../../../src/city/hide');
const { homeSpots } = await import('../../../src/city/home');
const { CaseUI } = await import('../../../src/city/caseui');
const G = await import('../../../src/city/grill');
const { grade } = await import('../../../src/city/prosecutor');

type K = NonNullable<ReturnType<typeof dealCase>>;
type Q = { key: string; text: string; ask: () => Answer };
type Open = Omit<UI, 'k'> & { k: K; questions(p: Person): Q[]; askQ(p: Person, key: string, text: string, fn: () => Answer): void; compare(c: K['clues'][number]): { text: string; tags: unknown[] }; homeOf(unit: number): { items: { ev?: { key: string; take?: { kind: string; pid: number } } }[] }[]; mark(t: unknown, s: unknown): boolean };
const BAD = /undefined|null|NaN|\[object/;

function open(city: City, k: K): Open {
  const ui = new CaseUI({ city, now: () => k.call + 7200, advance: () => {}, det: { x: 0, y: 0, b: -1, f: 0, half: false }, say: () => {} }, k) as unknown as Open;
  Object.assign(ui, { renderBoard: () => {}, talkMenu: () => {}, speakerOf: () => ({ name: '' }) });
  ui.identified = true;
  (ui as unknown as UI).trace.known = true;
  return ui;
}

/** Counted over the cases of these cities. */
export function sledges(from: number, to: number) {
  describe(`the sled he took her away on, cities ${from}–${to}`, () => {
    const all = { cases: 0, dragged: 0, others: 0, homes: 0, kin: 0, walled: 0 };
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 90_000 }, () => {
      const city = town(seed);
      for (const n of [2, 3, 5]) {
        const back = keep(city), k = dealCase(city, n, { frame: 'moved' })!, at = `${seed}/${n}`, m = k.moved!, { killer: H, victim: V } = k, P = city.people;
        setWorld({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] });
        all.cases++;

        // Killed; home for the sled; back with it empty; out with her on it; and it is put back.
        const s = m.sled!;
        expect(s, at).toBeTruthy();
        expect([k.tk < s.got, s.got < s.there, s.there < m.out, m.out < m.laid], at).toEqual([true, true, true, true]);
        expect(homeAt(city, H, s.got - 30) && !homeAt(city, H, s.got + 60), at).toBe(true);
        expect(realize(city, H).some((g) => g.k === 'stay' && g.place.k === 'in' && g.place.unit === k.unit.id && g.t0 <= s.there && g.t1 >= m.out), at).toBe(true);
        expect([sledOf(k, H, k.tk + 60), sledOf(k, H, (s.got + s.there) / 2), sledOf(k, H, (s.there + m.out) / 2), sledOf(k, H, m.out + 5)], at).toEqual([null, 'empty', null, 'full']);
        // It is solved without any of it.
        expect(faults(city, k, weigh(city, k)), at).toEqual([]);

        // Those behind the wall.
        const heard = [...k.heard.values()];
        for (const t of heard) expect(t, at).not.toMatch(BAD);
        if (heard.some((t) => t.includes('что-то тяжёлое'))) all.dragged++;

        // In his home it stands on a floor by a wall, and nobody else's has its runners or its dust.
        const his = sledgeAt(k, city, H.home!)!;
        expect(his, at).toMatchObject({ his: true, gauge: 34 });
        const eye = backOf(k, city).match(/в (.*)\./)![1];
        for (const u of city.units) {
          if (!u.residents.length || !['flat', 'house'].includes(u.kind)) continue;
          const q = sledgeAt(k, city, u.id);
          all.homes++;
          if (!q) continue;
          const b = city.buildings[q.b], fl = b.floors[q.f], i = Math.floor(q.y - b.y) * b.w + Math.floor(q.x - b.x);
          expect([fl.t[i], fl.solid[i], fl.rooms[fl.room[i]].unit], at).toEqual([FT.FLOOR, 0, u.id]);
          if (fl.t[i - b.w] === FT.WALL) all.walled++;
          if (q.his) continue;
          all.others++;
          const p = P[u.residents[0]], text = sledgeSpot(k, city, u.id, p)!.items[0].said!;
          expect(q.gauge !== 34 || !q.look.includes('зазубрин'), at).toBe(true);
          expect(text, at).not.toContain(eye);
          expect(matchSays(k, city, p, true).his, at).toBe(false);
        }
        expect(sledgeAt(k, city, k.unit.id), at).toBeNull();
        expect(sledgeSpot(k, city, H.home!, H)!.items[0].said, at).toContain(eye);
        expect(dustSays(k, city), at).not.toMatch(BAD);

        // Looked for in the home: there, once, after all the rest, which lies as it lay.
        const lay = (kk: K) => { const sp = homeSpots(city, H.home!, V); hideIn(kk, city, H.home!, sp, []); return sp; };
        const with_ = lay(k), without = lay({ ...k, moved: { ...m, sled: undefined } });
        expect(with_.slice(0, -1).map((x) => x.items.map((i) => `${i.art} ${i.x} ${i.y}`)), at).toEqual(without.map((x) => x.items.map((i) => `${i.art} ${i.x} ${i.y}`)));
        expect(with_[with_.length - 1].items[0].ev!.take, at).toEqual({ kind: 'sledge', pid: H.id });

        asked(city, k, at, all);
        back();
      }
    });
    it('is heard in most of them, and stands in other homes too', () => {
      expect(all.dragged / all.cases).toBeGreaterThan(0.6);
      expect(all.others / all.homes).toBeGreaterThan(0.25);
      expect(all.others / all.homes).toBeLessThan(0.6);
      expect(all.walled).toBeGreaterThan(all.others * 0.9);
      expect(all.kin).toBeGreaterThan(0);
    });
  });
}

function asked(city: City, k: K, at: string, all: { kin: number }) {
  const { killer: H } = k, ui = open(city, k), tracks = k.clues.find((c) => c.kind === 'sled')!;
  const find = (p: Person, key: string) => ui.questions(p).find((q) => q.key === key || q.key.startsWith(`${key}:`));
  const put = (p: Person, key: string): Note => { const q = find(p, key)!; expect(q, `${at} ${p.name} ${key}`).toBeTruthy(); const n = ui.notes.length; ui.askQ(p, q.key, q.text, q.ask); const got = ui.notes.slice(n).find((x) => x.key.startsWith('talk:'))!; expect(got.text, at).not.toMatch(BAD); return got; };
  const others = k.suspects.map((s) => s.p).filter((p) => p !== H);
  for (const p of [H, ...others]) { ui.meet(p); put(p, 'where'); }

  // Before the tracks are seen nobody is asked of any sled.
  expect(find(H, 'sled'), at).toBeUndefined();
  expect(ui.sought, at).not.toContain('санки');
  tracks.seen = true;
  expect(ui.sought, at).toContain('санки');
  // The innocent say what is so; he says there is none.
  for (const p of others) if (p.home !== H.home) expect(/— Есть/.test(put(p, 'sled').text), at).toBe(!!sledgeAt(k, city, p.home!));
  expect(put(H, 'sled').text, at).not.toContain('— Есть');
  expect(find(H, 'sledhome'), at).toBeUndefined();

  // One of his own home knows no better than to say it.
  const kin = city.people.find((p) => p !== H && p.home === H.home && !p.gone && p.age >= 16);
  if (kin) { all.kin++; expect(hasOne(k, city, kin, 'soft'), at).toMatch(/^Есть/); }

  // The recording catches him out, across the table …
  const c = ui.askCtx(H), film = ui.note('cam', 'Камера', `${H.name}, с гружёными санками.`, [{ cat: 'opp', about: H.id }], `cam:${H.id}`, [H])!;
  const topics = G.topicsOf(c), s = G.newAsk('soft');
  expect(topics, at).toContain('sled');
  G.answer(s, 'sled');
  expect(G.breaks(film, c), at).toEqual(expect.arrayContaining(['where', 'sled']));
  expect(G.against(s, film, 'sled', c), at).toBe(true);
  expect(G.caughtLine(c, 'sled', 'soft'), at).toMatch(/ковёр/i);
  for (const p of others) { const cc = ui.askCtx(p), w = G.word(cc, 'sled'); expect(Object.values(w).join(' '), at).not.toMatch(BAD); expect(G.breaks(film, cc), at).not.toContain('sled'); }
  // … and in the street.
  expect(put(H, 'sledshot').text, at).toMatch(/ковёр/i);
  expect(put(H, 'sled').text, at).toContain('— Есть');
  expect(ui.askCtx(H).sled!.owned, at).toBe(true);
  expect(G.word(ui.askCtx(H), 'sled').say, at).toMatch(/ковёр/i);

  // The laboratory: nothing to go by till the tracks are taken; then his, and of the others none.
  const clue = (p: Person) => ({ kind: 'sledge', pid: p.id }) as K['clues'][number];
  expect(ui.compare(clue(H)).tags, at).toEqual([]);
  tracks.taken = true;
  const r = ui.compare(clue(H));
  expect(r.tags, at).toHaveLength(2);
  for (const p of others) if (p.home !== H.home) expect(ui.compare(clue(p)).tags, at).toEqual([]);
  const n = ui.note('lab', 'Лаборатория', r.text, r.tags as Note['tags'], `lab:sledge:${H.id}`, [H])!;
  expect([grade(n, 'opp', [n], k, H), grade(n, 'phys', [n], k, H)], at).toEqual([2, 2]);
  expect(G.table(ui.notes, H, ui.askCtx(H)), at).toContain(n);
  expect(G.finish(G.newAsk('soft'), 'soft', c), at).toMatch(/домой за санками\. Когда .* на санках/);

  // Found in his home after he said there was none: that is asked of too.
  const second = open(city, k);
  second.k.clues.find((x) => x.kind === 'sled')!.seen = true;
  second.meet(H);
  for (const key of ['where', 'sled']) { const q = second.questions(H).find((x) => x.key.split(':')[0] === key)!; second.askQ(H, q.key, q.text, q.ask); }
  const spot = second.homeOf(H.home!).find((x) => x.items.some((i) => i.ev?.take?.kind === 'sledge'))!, item = spot.items[0];
  expect(second.mark(item.ev!.take, spot), at).toBe(true);
  expect(second.k.clues.find((x) => x.kind === 'sledge')!.wait!.unit, at).toBe(H.home);
  second.k.clues.splice(second.k.clues.findIndex((x) => x.kind === 'sledge'), 1);
  second.note('scene', 'Жильё', 'Санки.', [], item.ev!.key, [H]);
  expect(second.questions(H).find((q) => q.key === 'sledhome')!.ask().text, at).toMatch(/ковёр/i);
  expect(G.table(second.notes, H, second.askCtx(H)).some((x) => x.key === item.ev!.key), at).toBe(true);
}

import { describe, expect, it } from 'vitest';
import { keep, town } from './deck/check';

const { dealCase, homeAt } = await import('../../src/city/case');
const { faults, weigh } = await import('../../src/city/deck');
const { things } = await import('../../src/city/devices');
const { Missing } = await import('../../src/city/missing');
const { realize } = await import('../../src/city/move');
const { stole } = await import('../../src/city/loot');
const { refuses } = await import('../../src/city/swab');
const { homeSpots } = await import('../../src/city/home');
const { hideIn } = await import('../../src/city/hide');
const { grade } = await import('../../src/city/prosecutor');
const { finish, newAsk } = await import('../../src/city/grill');

type Note = import('../../src/city/case').Note;

/** As much of the game as the search for the things needs. */
function desk(city: ReturnType<typeof town>, k: NonNullable<ReturnType<typeof dealCase>>) {
  const notes: Note[] = [], asked = new Set<string>(), met: number[] = [], rung: string[] = [];
  let now = k.call + 3600;
  const ui = {
    k, notes, closed: false, h: { city, now: () => now }, dispatcher: { name: 'д' }, renderBoard() {},
    note(kind: Note['kind'], src: string, text: string, tags: Note['tags'], key: string, who: { id: number }[] = []) { const n = { id: notes.length, t: now, kind, src, text, tags, key, who: who.map((p) => p.id) } as Note; notes.push(n); return n; },
    ring(_: unknown, text: string) { rung.push(text); }, meet(p: { id: number }) { met.push(p.id); }, wasAsked: (s: string) => [...asked].some((x) => x.startsWith(s)), leaveGoods() { met.push(-1); },
  };
  const M = new Missing(ui as never);
  return { ui, M, met, rung, wait(s: number) { now += s; M.tick(now); }, ask(key: string) { const p = k.loot!.buyer, q = M.asks(p).find((x) => x.key === key)!, a = q.ask(); asked.add(`${p.id}:${key}`); return a; } };
}

describe('a robbery gone wrong', () => {
  for (const seed of [2, 5, 7, 11]) it(`city ${seed}`, { timeout: 60_000 }, () => {
    const city = town(seed), back = keep(city), k = dealCase(city, 2, { frame: 'robbery' })!, l = k.loot!, { killer: K, victim: V } = k;
    expect(k.frame).toBe('robbery');
    expect(faults(city, k)).toEqual([]);

    // The evening: he is in before she comes, she dies within minutes of it, and he goes on to the buyer.
    expect(homeAt(city, V, k.arr, false)).toBe(false);
    expect(k.arr).toBeLessThan(k.tk - 240);
    expect(homeAt(city, V, k.tk - 200, false)).toBe(false);
    expect(l.sold).toBeGreaterThan(k.leave);
    expect(k.back).toBeGreaterThan(l.sold);
    if (l.atm) { expect(l.atm).toBeGreaterThan(k.leave); expect(l.atm).toBeLessThan(l.sold); }
    expect(realize(city, K).some((s) => s.k === 'stay' && s.place.what.includes(l.home ? l.buyer.name : ''))).toBe(true);
    // Nobody with a grudge did it, and nothing ties him to her.
    expect(k.suspects.length).toBe(3);
    expect(k.suspects.some((s) => s.p === K || s.p === l.buyer)).toBe(false);
    expect(V.links.some((x) => x.to === K.id)).toBe(false);
    for (const t of k.heard.values()) { expect(t).not.toContain('{'); expect(t).not.toContain('позвонили'); }

    // By the street alone: his face on a camera by the house, and a refusal or an old theft.
    expect(weigh(city, k).near).toContain('camera');
    expect(refuses(k, city, K) || stole(city, K)).toBe(true);

    // By the things alone: each has left its trace, and each trace is there to be found.
    const T = things(k, city), evs = T.spots.flatMap((s) => s.items).flatMap((i) => i.ev?.key ?? []);
    for (const key of ['loot:device', 'loot:shelf', 'loot:worn']) expect(evs, key).toContain(key);
    expect(k.clues.map((c) => c.kind)).toEqual(expect.arrayContaining(['mess', 'dust', 'print']));
    expect(T.phone).toBeNull();
    expect(T.bank.statement.some((t) => t.what.includes('банкомат'))).toBe(l.atm !== undefined);

    const d = desk(city, k);
    expect(d.M.wanted).toBe(false);
    for (const key of ['body', 'dust']) d.ui.note('scene', '', '', [], key);
    expect(d.M.list.map((r) => r.id)).toEqual(['phone', 'shelf']);
    expect(d.M.wanted).toBe(true);
    d.ui.note('paper', '', '', [], 'loot:device');
    d.M.send();
    expect(d.M.wanted).toBe(false);
    d.wait(15 * 60);
    expect(d.rung.length).toBe(1);
    expect(d.M.buyer).toBeNull();
    d.wait(40 * 60);
    expect(d.M.buyer).toBe(l.buyer);
    expect(d.M.asks(K)).toEqual([]);
    expect(d.ask('sale').who).toBeUndefined();
    // The state is kept, and goes on from where it was.
    const again = desk(city, k); again.M.load(JSON.parse(JSON.stringify(d.M.save())));
    expect(again.M.buyer).toBe(l.buyer);
    const said = d.ask('sale-number');
    expect(said.text).toContain(K.name);
    expect(said.tags).toEqual([{ cat: 'motive', about: K.id }]);
    expect(d.met).toEqual(expect.arrayContaining([K.id, -1]));
    expect(d.M.proven).toBe(true);
    expect(d.M.asks(l.buyer)).toEqual([]);

    // What he kept is in his home, and answers the prosecutor.
    const spots = homeSpots(city, K.home!, V).map((x) => ({ ...x, id: `${K.home}:${x.id}` }));
    hideIn(k, city, K.home!, spots, []);
    expect(spots.flatMap((s) => s.items).filter((i) => i.ev?.take?.kind === 'loot' && i.ev.take.pid === K.id).length).toBe(1);
    const n = { id: 1, t: 0, kind: 'lab', src: '', text: '', tags: [{ cat: 'motive', about: K.id }, { cat: 'opp', about: K.id }], key: `lab:loot:${K.id}`, who: [K.id] } as Note;
    expect([grade(n, 'motive', [n], k, K), grade(n, 'opp', [n], k, K), grade(n, 'phys', [n], k, K)]).toEqual([2, 2, 0]);
    expect(finish(newAsk('soft'), 'soft', { p: K, k } as never)).toContain('Там никого не должно было быть');
    back();
  });
  it('he can be won over by a word, whoever he is, with no box found', { timeout: 60_000 }, () => {
    const city = town(3), k = dealCase(city, 2, { frame: 'robbery' })!, d = desk(city, k);
    d.ui.note('scene', '', '', [], 'body');
    d.M.send(); d.wait(3600); d.ask('sale');
    expect(d.M.asks(k.loot!.buyer).map((q) => q.key)).toEqual(['sale-law', 'sale-word']);
    expect(d.ask('sale-word').who).toEqual([k.killer]);
    expect(d.M.word).toBe(k.loot!.buyer.id);
    expect(d.M.proven).toBe(false);
    d.ui.note('lab', '', '', [], `lab:sold:${k.loot!.buyer.id}`);
    expect(d.M.proven).toBe(true);
  });
});

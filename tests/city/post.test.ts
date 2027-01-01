import { describe, expect, it } from 'vitest';
import type { CaseUI, Host } from '../../src/city/caseui';
import type { Dialogue } from '../../src/city/dialogue';
import type { Person, Pt } from '../../src/city/gen';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { cutAt, locate } = await import('../../src/city/move');
const { Posts, KEPT, backTo } = await import('../../src/city/post');

const T0 = 23 * 3600;
const city = generateCity(3);
type Kind = 'flat' | 'house';
const unitOf = (p: Person) => city.units[p.home!];
const isIn = (p: Person, t: number) => { const w = locate(city, p, t); return w.b === unitOf(p).b && w.place?.k === 'in' && w.place.unit === p.home; };
const family = (p: Person) => unitOf(p).residents.map((id) => city.people[id]);
const homes = (kind: Kind, ok: (ps: Person[]) => boolean) => city.people.filter((p) => p.home !== null && unitOf(p).kind === kind && !p.gone && unitOf(p).residents[0] === p.id && ok(family(p)));
const allIn = (ps: Person[]) => ps.length > 1 && ps.every((q) => isIn(q, T0) && isIn(q, T0 + 5 * 3600));
const allOut = (ps: Person[]) => ps.every((q) => [0, 600, 1200, 1800].every((t) => locate(city, q, T0 + t).b !== unitOf(q).b));

/** A town where a car gets anywhere in five minutes. */
const scene = (p: Person, scene = -5) => {
  const segs = family(p).map((q) => { locate(city, q, T0); return [q, q.segs] as const; }), det = { x: 0, y: 0, b: -1, f: 0, half: false };
  const o = { t: T0, rung: [] as string[], said: [] as string[], shut: [] as boolean[], retired: 0, due: [] as { u: { onThere: ((t: number) => void) | null }; t: number }[] };
  const units: unknown[] = [];
  const squad = {
    units, doorSpot: (b: object) => ({ b }), retire: () => { o.retired++; },
    send: (_: unknown, to: { b: { door: Pt; front: string } }, t: number) => { const u = { onThere: null, walk: () => ({ x: to.b.door.x, y: to.b.door.y + (to.b.front === 'S' ? 2 : -2) }) }; units.push(u); o.due.push({ u, t: t + 300 }); return u; },
  };
  const ui = {
    squad, police: city.buildings.find((b) => b.kind === 'police')!, dispatcher: {}, cop: {}, k: { unit: { id: scene }, victim: null }, takedown: { holds: () => false },
    warrants: new Set([p.id]), searched: new Set<number>(), arrested: null as Person | null, jailed: null, talking: null as Person | null, closed: false, wild: false, homeDone: () => ui.searched.has(p.id), roomMissed: () => null, markedIn: () => [], forensics: { atHome: () => null }, endSearch() {}, whereHeld: () => 'в участке', renderBoard() {}, ring: (_: unknown, s: string) => o.rung.push(s),
  };
  const dlg = { show: (ps: { text: string }[]) => o.said.push(ps.map((x) => x.text).join(' ')) };
  const make = () => new Posts(ui as unknown as CaseUI, dlg as unknown as Dialogue, { city, det, now: () => o.t, shutHome: (_: number, s: boolean) => o.shut.push(s) } as unknown as Host);
  const step = (P: InstanceType<typeof Posts>, secs: number) => { for (const end = o.t + secs; o.t < end;) { o.t += 5; for (const d of o.due.splice(0)) if (o.t >= d.t) d.u.onThere?.(o.t); else o.due.push(d); P.tick(o.t); } };
  return { o, ui, det, make, step, done: () => { for (const [q, s] of segs) { q.segs = s; q.away = undefined; q.held = undefined; } } };
};
const near = (p: Person, t: number) => { const w = locate(city, p, t), b = city.buildings[unitOf(p).b]; return w.b === b.id || Math.hypot(w.x - b.door.x, w.y - b.door.y) < 6; };

describe('the patrol at the door of a home to be searched', () => {
  for (const kind of ['flat', 'house'] as const) {
    it(`leads those at home out, holds the ${kind}, and lets them back once it is searched`, () => {
      const found = homes(kind, allIn).slice(0, 6);
      expect(found.length).toBeGreaterThan(0);
      for (const p of found) {
        const s = scene(p), P = s.make();
        P.send(p); P.send(p);
        expect(s.o.due).toHaveLength(1);
        expect(P.lack(p)).toBe('патруль в пути');
        s.step(P, 900);
        expect(s.o.rung).toHaveLength(1);
        expect(s.o.rung[0]).toContain('Жильцов вывели');
        expect(P.taped({ b: unitOf(p).b, kind: kind === 'house' ? 'front' : 'unit', unit: kind === 'house' ? -1 : p.home! })).toBe(true);
        expect(P.lack(p)).toBe('сначала к патрульному у двери');
        // One is left, the car has gone; nobody stands on another's tile.
        expect([P.walkers(s.o.t).length, s.o.retired]).toEqual([1, 1]);
        const at = [...family(p).map((q) => locate(city, q, s.o.t)), ...P.walkers(s.o.t)].map((w) => `${Math.floor(w.x)}:${Math.floor(w.y)}`);
        expect(new Set(at).size).toBe(at.length);
        for (const q of family(p)) { const w = locate(city, q, s.o.t); expect([w.moving, near(q, s.o.t), w.place?.what]).toEqual([false, true, 'ждёт у двери']); if (kind === 'flat') expect(isIn(q, s.o.t)).toBe(false); }
        const m = P.walkers(s.o.t)[0];
        Object.assign(s.det, { x: m.x, y: m.y, b: m.inside ? unitOf(p).b : -1, f: m.inside ? unitOf(p).floor : 0 });
        expect(P.inReach?.unit).toBe(p.home);
        P.report(p.home!);
        for (const q of family(p)) expect(s.o.said[0]).toContain(q.name);
        expect([P.lack(p), s.o.shut]).toEqual([null, [true, false]]);
        s.ui.searched.add(p.id);
        s.step(P, 3000);
        expect([P.walkers(s.o.t).length, P.state(p), s.o.retired]).toEqual([0, '', 2]);
        for (const q of family(p)) expect(isIn(q, s.o.t)).toBe(true);
        s.done();
      }
    });
  }
  it('tapes an empty home, and keeps out whoever comes back to it', () => {
    const back = (['flat', 'house'] as const).flatMap((k) => homes(k, (ps) => allOut(ps) && ps.some((q) => isIn(q, T0 + 5 * 3600))).slice(0, 4));
    expect(back.length).toBeGreaterThan(1);
    for (const p of back) {
      const s = scene(p), P = s.make();
      P.send(p);
      s.step(P, 1500);
      expect(s.o.rung[0]).toContain('Дома никого');
      s.step(P, 5 * 3600);
      for (const q of family(p)) expect(isIn(q, s.o.t)).toBe(false);
      // From the landing to his place by the door in a moment: not down to the street and up again.
      for (const c of P.save()[0].came) { const segs = city.people[c.p].segs!, i = segs.findIndex((x) => x.k === 'stay' && x.place.what === 'ждёт у двери'); expect(segs[i].t0 - c.t).toBeLessThan(12); }
      P.report(p.home!);
      expect(s.o.said[0]).toMatch(/В \d\d:\d\d приш/);
      s.done();
    }
  });
  it('lets them go after an hour, not in; after the search they are home again', () => {
    const [p] = homes('flat', allIn), s = scene(p), P = s.make();
    P.send(p);
    s.step(P, 900 + KEPT + 1800);
    for (const q of family(p)) expect(locate(city, q, s.o.t).b).not.toBe(unitOf(p).b);
    P.report(p.home!);
    expect(s.o.said[0]).toContain('отпустили');
    s.ui.searched.add(p.id);
    s.step(P, 3600);
    for (const q of family(p)) expect(isIn(q, s.o.t)).toBe(true);
    s.done();
  });
  it('is not needed at the scene, waits for a talk to end, and says of one who is held', () => {
    const [p] = homes('flat', allIn);
    const a = scene(p, p.home!), A = a.make();
    A.send(p);
    expect([a.o.due.length, A.lack(p)]).toEqual([0, null]);
    a.done();
    const s = scene(p), P = s.make(), [q] = family(p);
    s.ui.talking = q;
    P.send(p);
    expect(P.holds(p.home!)).toBe(false);
    s.step(P, 900);
    expect(P.holds(p.home!), 'the visit ends: the home is theirs').toBe(true);
    expect(isIn(q, s.o.t)).toBe(true);
    s.ui.talking = null;
    s.step(P, 300);
    expect(isIn(q, s.o.t)).toBe(false);
    s.ui.arrested = p;
    P.report(p.home!);
    expect(s.o.said[0], 'he was at home, he did not come').not.toMatch(/В \d\d:\d\d приш/);
    expect(s.o.said[0]).toContain(`${p.name} у нас`);
    expect(s.o.said[0]).not.toContain('отпустили');
    s.done();
  });
  it('stands by a frightened witness till the morning: nobody is led out, nothing taped; a warrant for that home finds him there', () => {
    const [p] = homes('flat', allIn), s = scene(p);
    let P = s.make();
    P.guard(p); P.guard(p);
    expect([s.o.due.length, P.guards(p.home!), P.guards(p.home!, true)]).toEqual([1, false, true]);
    s.step(P, 900);
    const kept = JSON.parse(JSON.stringify(P.save()));
    P = s.make(); P.load(kept);
    expect([P.guards(p.home!), P.walkers(s.o.t).length, s.o.shut, P.lets(p.home!)]).toEqual([true, 1, [], false]);
    expect(P.taped({ b: unitOf(p).b, kind: 'unit', unit: p.home! })).toBe(false);
    for (const q of family(p)) expect(isIn(q, s.o.t)).toBe(true);
    const seven = P.save()[0].guard!;
    expect(seven % (24 * 3600)).toBe(7 * 3600);
    P.report(p.home!);
    expect(s.o.said[0]).toContain('07:00');
    s.step(P, seven - s.o.t + 3000);
    expect([P.guards(p.home!, true), P.walkers(s.o.t).length, P.save().length]).toEqual([false, 0, 0]);
    s.done();

    const w = scene(p), W = w.make();
    W.guard(p);
    w.step(W, 900);
    W.send(p);
    w.step(W, 600);
    expect([W.guards(p.home!), w.o.shut, w.o.due.length]).toEqual([false, [true], 0]);
    for (const q of family(p)) expect(isIn(q, w.o.t)).toBe(false);
    w.done();
  });
  it('goes on from a save made at any point of it', () => {
    const [p] = homes('flat', allIn), s = scene(p);
    let P = s.make();
    P.send(p);
    for (let i = 0; i < 40; i++) {
      s.step(P, 45);
      const kept = JSON.parse(JSON.stringify(P.save()));
      P = s.make();
      P.load(kept);
      if (i === 25) { P.report(p.home!); s.ui.searched.add(p.id); }
    }
    s.step(P, 1500);
    expect(P.save()).toHaveLength(0);
    for (const q of family(p)) expect(isIn(q, s.o.t)).toBe(true);
    s.done();
    // A save from before there were posts: the warrant is signed, the car goes now.
    const o = scene(p), O = o.make();
    O.load(undefined);
    expect(O.lack(p)).toBe('патруль в пути');
    o.done();
  });
  it('an evening gone back to is never out of order', () => {
    for (const p of city.people.filter((x) => x.home !== null && !x.gone).slice(0, 200)) {
      locate(city, p, T0);
      const segs = [...cutAt(p.segs!, T0), ...backTo(city, p, p.segs!, T0)];
      for (let i = 1; i < segs.length; i++) expect(Math.abs(segs[i].t0 - segs[i - 1].t1)).toBeLessThan(1e-6);
    }
  });
});

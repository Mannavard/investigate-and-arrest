import { describe, expect, it } from 'vitest';
import type { Case, Clue } from '../../src/city/case';
import type { CaseUI } from '../../src/city/caseui';
import type { City } from '../../src/city/gen';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { Forensics } = await import('../../src/city/forensics');

const T0 = 23 * 3600;
const kerb = (b: { door: { x: number; y: number }; front: string }) => ({ x: b.door.x, y: b.door.y + (b.front === 'S' ? 2 : -2) });
const kinds = (k: Case) => k.clues.filter((c) => c.takeable).map((c) => c.kind);

describe('the technicians in a case', () => {
  /** The case as they see it, and a street where a van gets anywhere in five minutes. */
  const world = (city: City, k: Case) => {
    const o = { t: T0, lab: [] as Clue[], rung: [] as string[], bodyIn: false, doctor: 0, due: [] as { u: { onThere: ((t: number) => void) | null }; t: number }[] };
    const police = city.buildings.find((b) => b.kind === 'police')!, units: unknown[] = [];
    const drive = (u: never, t: number) => { o.due.push({ u, t: t + 300 }); };
    const squad = {
      units, doorSpot: (b: object) => ({ b }), spotNear: () => ({ b: k.b }), retire: (u: unknown) => { units.splice(units.indexOf(u), 1); },
      send: (_: unknown, to: { b: typeof police }, t: number) => { const u = { onThere: null, to, walk() { return kerb(this.to.b); } }; units.push(u); drive(u as never, t); return u; },
      go: (u: { to: unknown }, to: unknown, t: number) => { u.to = to; drive(u as never, t); },
    };
    const ui = {
      ruling: { open: false, quiet: false, wanted: false, suicide: false }, k, police, squad, dispatcher: {}, h: { city, now: () => o.t, det: { b: -1, f: 0, x: 0, y: 0 } }, labReady: () => null, passedBy() {}, spotted: (c: Clue) => o.rung.push(`нашли ${c.name}`), fetched: (u: number) => o.rung.push(`опись ${u}`), renderBoard() {}, cleared() {},
      ring: (_: unknown, text: string) => o.rung.push(text), found: (c: Clue) => { c.seen = true; }, bodyIn: () => { o.bodyIn = true; }, autopsy: { begin: (t: number) => { o.doctor++; expect(o.bodyIn).toBe(true); expect(t).toBeLessThanOrEqual(o.t); } },
      toLab: (l: Clue[]) => { for (const c of l) { c.sent = true; o.lab.push(c); } },
    } as unknown as CaseUI;
    const step = (F: InstanceType<typeof Forensics>, secs: number) => { for (const end = o.t + secs; o.t < end;) { o.t += 5; for (const d of o.due.slice()) if (o.t >= d.t) { o.due.splice(o.due.indexOf(d), 1); const f = d.u.onThere; d.u.onThere = null; f?.(o.t); } F.tick(o.t); } };
    return { o, ui, step, units };
  };
  const made = (['known', 'stranger'] as const).map((kind) => { const city = generateCity(3), k = makeCase(city, 1, kind)!; return { city, k, n: k.clues.length }; });
  /** The same case, nothing done in it yet. */
  const fresh = (kind: 'known' | 'stranger') => {
    const { city, k, n } = made[kind === 'known' ? 0 : 1];
    k.clues.length = n;
    for (const c of k.clues) { Object.assign(c, { seen: false, taken: false, sent: false }); delete c.late; }
    return { city, k };
  };

  it('in a home that was searched they pack what is marked and what was passed by, over all its floors, and it goes to the laboratory', () => {
    const { city, k } = fresh('known');
    for (const kind of ['house', 'flat'] as const) for (const u of city.units.filter((x) => x.kind === kind && x.residents.length && x.id !== k.unit.id).slice(0, 5)) {
      const { o, ui, step } = world(city, k), F = new Forensics(ui), b = city.buildings[u.b], n = k.clues.length, pid = u.residents[0];
      const furn = b.floors.flatMap((fl, f) => fl.furn.filter((q) => fl.rooms[fl.room[q.y * b.w + q.x]]?.unit === u.id).slice(0, 3).map((q) => ({ b: b.id, f, x: b.x + q.x + q.w / 2, y: b.y + q.y + q.h / 2, unit: u.id }))).slice(0, 6);
      expect(furn.length).toBeGreaterThan(2);
      const put = (wait: (typeof furn)[number], seen: boolean) => k.clues.push({ kind: 'coat', b: -1, f: 0, x: 0, y: 0, name: `вещь ${k.clues.length}`, seen, taken: false, takeable: false, sent: false, pid, wait, ...(!seen && { late: true }) });
      furn.forEach((w, i) => put(w, i > 0));
      const mine = k.clues.slice(n);
      F.callPicks();
      expect([F.atHome(u.id), mine.every((c) => F.coming(c))]).toEqual(['drive', true]);
      for (let i = 0; i < 400 && F.atHome(u.id) !== 'work'; i++) step(F, 5);
      // Marked once they are at work: that is for another call. Their own list is kept by a save.
      put(furn[1], true);
      expect(F.waiting).toEqual([k.clues[k.clues.length - 1]]);
      const s = JSON.parse(JSON.stringify(F.save()));
      F.load(s);
      step(F, 3600);
      expect(mine.map((c) => [c.seen, c.taken, c.sent])).toEqual(mine.map(() => [true, true, true]));
      expect(o.rung.filter((x) => /нашли|опись/.test(x))).toEqual([`нашли ${mine[0].name}`, `опись ${u.id}`]);
      F.callPicks();
      step(F, 3600);
      expect(k.clues[k.clues.length - 1].sent).toBe(true);
      k.clues.length = n;
    }
  });

  it('with nothing looked at, all of it still gets to the laboratory, marked as late', () => {
    for (const kind of ['known', 'stranger'] as const) {
      const { city, k } = fresh(kind), { o, ui, step, units } = world(city, k), F = new Forensics(ui);
      expect(F.wanted).toBe(false);
      k.clues.find((c) => c.kind === 'patrol')!.seen = true;
      expect(F.wanted).toBe(true);
      F.callScene();
      expect([F.wanted, F.atScene]).toEqual([false, 'drive']);
      step(F, 3600);
      expect(F.cleared).toBe(true);
      expect(o.bodyIn).toBe(true);
      expect(o.doctor).toBe(1);
      expect(o.lab.map((c) => c.kind).sort()).toEqual(kinds(k).sort());
      expect(o.lab.every((c) => c.late && c.sent)).toBe(true);
      expect(units.length).toBe(0);
    }
  });
  it('a swab is fetched, also one asked for while they are at the scene', () => {
    const { city, k } = fresh('known'), { o, ui, step } = world(city, k), F = new Forensics(ui), b = city.buildings.find((x) => x.kind === 'flat' && x !== k.b)!;
    for (const c of k.clues) if (c.takeable) c.seen = true;
    F.callScene();
    step(F, 600);
    expect(F.atScene).toBe('work');
    const c = { ...k.clues[0], kind: 'sample', takeable: false, seen: true, taken: false, sent: false, pid: 5, wait: { b: b.id, f: 0, x: b.door.x + 0.5, y: b.door.y + 0.5 } } as Clue;
    k.clues.push(c);
    expect(F.waiting).toEqual([c]);
    F.callPicks();
    expect(F.waiting).toEqual([]);
    step(F, 3600 * 1.5);
    expect(o.lab).toContain(c);
    expect(o.lab.length).toBe(3);
    expect(o.lab.every((x) => !x.late)).toBe(true);
  });
  it('saved at any minute, they go on and finish', () => {
    for (let at = 200; at < 2700; at += 250) {
      const { city, k } = fresh('known'), { o, ui, step } = world(city, k), F = new Forensics(ui);
      k.clues.find((c) => c.kind === 'weapon')!.seen = true;
      F.callScene();
      step(F, at);
      const s = JSON.parse(JSON.stringify(F.save())), G = new Forensics(ui);
      G.load(s);
      step(G, 4000);
      expect(G.cleared, `at ${at}`).toBe(true);
      expect(o.lab.map((c) => c.kind).sort(), `at ${at}`).toEqual(kinds(k).sort());
      expect(G.save().run, `at ${at}`).toBe(null);
    }
  });
});

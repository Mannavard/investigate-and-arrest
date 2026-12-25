import { beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, signalAt, MW, T0 } = await import('../../src/city/gen');
const { findPath, hold, letGo, locate, realize, walkOut, cutAt } = await import('../../src/city/move');
const { packLevels, packRuns, packSegs, unpackLevels, unpackRuns, unpackSegs } = await import('../../src/city/save/pack');
const { loadPeople, savePeople } = await import('../../src/city/save/people');
const { packTape, recordings, unpackTape } = await import('../../src/city/cams');
const { World } = await import('../../src/city/engine/world');
const { Traffic } = await import('../../src/city/core/traffic');
const { Squad } = await import('../../src/city/game/squad');
const { Cab } = await import('../../src/city/core/cab');
const { doorBits, loadDoors, makeDoors, saveDoors } = await import('../../src/city/doors');

const none = () => -1, noCar = () => undefined;
const json = <V>(v: V): V => JSON.parse(JSON.stringify(v));

describe('packing', () => {
  it('runs and levels come back as they were', () => {
    for (const xs of [[], [5], [5, 6, 7, 7, 7, 4], [9, 9 + MW, 9 + 2 * MW, 10 + 2 * MW]]) expect([...unpackRuns(packRuns(xs))]).toEqual(xs);
    const snow = Uint8Array.from({ length: 5000 }, (_, i) => (i < 3000 ? 63 : (i * 7) % 64)), back = new Uint8Array(5000);
    expect(unpackLevels(packLevels(snow), back)).toBe(true);
    expect(back).toEqual(snow);
  });
  it('a text cut short or with strange characters is refused', () => {
    const s = packLevels(new Uint8Array(500).fill(7));
    for (const bad of [s.slice(0, -1), `${s}AB`, '!!', '']) expect(unpackLevels(bad, new Uint8Array(500))).toBe(false);
  });
  it('whole evenings come back: everyone is where he was, at every moment', () => {
    const city = generateCity(7);
    for (const p of city.people.slice(0, 250)) {
      const segs = realize(city, p), back = unpackSegs(json(packSegs(segs, none)), noCar);
      expect(back.length).toBe(segs.length);
      const was = Array.from({ length: 60 }, (_, i) => locate(city, p, T0 + i * 731));
      p.segs = back;
      was.forEach((w, i) => {
        const n = locate(city, p, T0 + i * 731);
        expect([n.b, n.f, n.place]).toEqual([w.b, w.f, w.place]);
        expect(Math.hypot(n.x - w.x, n.y - w.y)).toBeLessThan(1e-3);
      });
    }
  });
});

describe('what a night keeps', () => {
  it('people: only those turned from their plan, and they go on as they would have', () => {
    const a = generateCity(7), b = generateCity(7), t = T0 + 3 * 3600;
    for (const p of a.people) realize(a, p);
    const out = a.people.filter((p) => p.appears < t && locate(a, p, t).b < 0).slice(0, 3);
    expect(out.length).toBe(3);
    hold(out[0], t); letGo(a, out[0], t + 120);
    hold(out[1], t); // still being talked to
    const w = walkOut(a, out[2], t, a.buildings[0].door);
    out[2].segs = [...cutAt(out[2].segs!, t), ...w.segs, { k: 'stay', place: { k: 'out', x: 3, y: 3, what: 'ждёт' }, t0: w.t, t1: Infinity }];
    const saved = json(savePeople(a, none));
    expect(saved.map((s) => s.id).sort()).toEqual(out.map((p) => p.id).sort());
    loadPeople(b, saved, noCar, t + 120);
    letGo(a, out[1], t + 120);
    for (const p of out) for (let i = 0; i < 40; i++) {
      const x = locate(a, p, t + 120 + i * 200), y = locate(b, b.people[p.id], t + 120 + i * 200);
      expect(y.b).toBe(x.b);
      expect(Math.hypot(x.x - y.x, x.y - y.y)).toBeLessThan(1e-3);
    }
  });
  it('doors: those that stand otherwise', () => {
    const city = generateCity(7), a = makeDoors(city, 7).doors, b = makeDoors(city, 7).doors, start = doorBits(a);
    expect(saveDoors(a, start, new Set())).toEqual([]);
    const all = [...a.values()].filter((d) => !d.auto);
    all[3].open = !all[3].open; all[9].broken = all[9].open = true; all[12].locked = !all[12].locked;
    const through = all.find((d, i) => i > 12 && !d.open)!;
    through.open = true;
    const s = saveDoors(a, start, new Set([through]));
    expect(s.length).toBe(6);
    loadDoors(b, s);
    through.open = false;
    expect(doorBits(b)).toEqual(doorBits(a));
  });
  it('a recording: every row, the same words', () => {
    const city = generateCity(7), job = recordings(city, city.cams, T0, T0 + 4 * 3600);
    let r = job.next();
    while (!r.done) r = job.next();
    r.value.forEach((rows, i) => expect(unpackTape(city, json(packTape(city, city.cams[i], 5, rows)))).toEqual({ cam: city.cams[i], t1: 5, rows }));
  });
});

describe('the street', () => {
  const town = () => {
    const city = generateCity(1), world = new World(64), traffic = new Traffic(world, city);
    const o = { city, world, traffic, t: 21 * 3600 };
    const light = (h: boolean) => signalAt(h, o.t);
    const squad = new Squad({ city, world, traffic, light, clock: () => o.t });
    const rider = { x: 0, y: 0, b: -1, f: 0, half: false, dx: 0, dy: 1, phase: 0, moving: false };
    const cab = new Cab({ city, world, traffic, light, rider, on: () => {} });
    const step = () => { o.t += 0.1; cab.tick(0.05); traffic.step(0.05, light); cab.drive(0.05); squad.drive(0.05); };
    return Object.assign(o, { squad, cab, rider, step });
  };
  it('a patrol car saved at any point of its way gets there', () => {
    const a = town(), police = a.city.buildings.find((b) => b.kind === 'police')!;
    const far = [...a.city.buildings].sort((p, q) => Math.hypot(q.door.x - police.door.x, q.door.y - police.door.y) - Math.hypot(p.door.x - police.door.x, p.door.y - police.door.y))[3];
    const u = a.squad.send(a.squad.doorSpot(police)!, a.squad.doorSpot(far)!, a.t);
    let there = false, n = 0;
    u.onThere = () => { there = true; };
    const saves: unknown[] = [];
    while (!there && n < 60_000) { if (n % 700 === 0) saves.push(json({ t: a.t, s: a.squad.save(), tr: a.traffic.save(), at: [u.x, u.y] })); a.step(); n++; }
    expect(there).toBe(true);
    expect(saves.length).toBeGreaterThan(2);
    for (const s of saves as { t: number; s: ReturnType<typeof a.squad.save>; tr: ReturnType<typeof a.traffic.save>; at: number[] }[]) {
      const b = town();
      b.t = s.t;
      b.traffic.load(s.tr);
      b.squad.load(s.s);
      const v = b.squad.units[0];
      // On the lane it was on, or just out of the turn it was in (across an avenue, some six tiles).
      expect(Math.hypot(v.x - s.at[0], v.y - s.at[1])).toBeLessThan(130);
      let got = false;
      v.onThere = () => { got = true; };
      for (let i = 0; i < 60_000 && !got; i++) b.step();
      expect(got).toBe(true);
      expect([v.stop.h, v.stop.road]).toEqual([u.stop.h, u.stop.road]);
    }
  }, 60_000);
  it('the traffic: as many cars, where they were', () => {
    const a = town();
    for (let i = 0; i < 2000; i++) a.step();
    const s = json(a.traffic.save()), b = town(), count = (t: typeof a) => [...t.traffic.save().cars].length;
    b.traffic.load(s);
    expect(count(b)).toBe(count(a));
    for (let i = 0; i < 2000; i++) b.step();
    expect(count(b)).toBe(count(a));
  });
});

describe('the file', () => {
  let box: Map<string, string>, room: number;
  const fresh = async () => { vi.resetModules(); return import('../../src/city/save/file'); };
  const world = (seed: number) => ({ gen: 7, seed, day: 0, sim: 0, events: [], cases: [] });
  const night = { n: 1, day: 0, t: 80_000 } as never;
  beforeEach(() => {
    box = new Map(); room = Infinity;
    const store = (m: Map<string, string>) => ({
      getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k); },
      setItem: (k: string, v: string) => { if (v.length > room) throw new Error('quota'); m.set(k, v); },
    });
    Object.assign(globalThis, { localStorage: store(box), sessionStorage: store(new Map()) });
  });
  it('a slot loaded is the game in play, and the page on its way out does not write over it', async () => {
    let f = await fresh();
    f.openNow();
    box.set('city.garage', '{"cash":5}');
    expect(f.saveSlot(1, f.fileOf(world(3), night))).toBe(true);
    box.set('city.garage', '{"cash":900}');
    expect(f.loadSlot(1)).toBe(true);
    f.keepNow(() => f.fileOf(world(99), night));
    f = await fresh();
    expect(f.openNow()).toMatchObject({ world: { seed: 3 }, night: { t: 80_000 } });
    expect(box.get('city.garage')).toBe('{"cash":5}');
    expect(box.get('city.game')).toBe('3');
  });
  it('with no room left the save before stays', async () => {
    const f = await fresh();
    f.openNow();
    f.saveSlot(1, f.fileOf(world(3), night));
    f.keepNow(() => f.fileOf(world(3), night));
    const was = new Map(box);
    room = 10;
    expect(f.saveSlot(1, f.fileOf(world(4), night))).toBe(false);
    expect(f.keepNow(() => f.fileOf(world(4), night))).toBe(false);
    expect(box).toEqual(was);
  });
  it('a lab page neither writes nor drops the game in play', async () => {
    let f = await fresh();
    f.openNow();
    f.keepNow(() => f.fileOf(world(3), night));
    const was = box.get('city.now');
    f = await fresh();
    f.keepNow(() => f.fileOf(world(8), night));
    f.dropNow();
    expect(box.get('city.now')).toBe(was);
  });
  it('a slot from before nights were kept opens on its city; one of another layout too, and that is said', async () => {
    box.set('city.slot.2', JSON.stringify({ at: 1, seed: 12, day: 0, solved: 0, lost: 0, keys: { 'city.world.12': 'w', 'city.garage': 'g' } }));
    let f = await fresh();
    expect(f.slotInfo(2)).toEqual({ at: 1, seed: 12, night: null });
    expect(f.loadSlot(2)).toBe(true);
    expect([box.get('city.world.12'), box.get('city.garage'), box.get('city.game')]).toEqual(['w', 'g', '12']);
    expect(f.openNow()).toBe(null);
    box.set('city.now', JSON.stringify({ v: 0, at: 1, world: world(3), keys: {}, night }));
    f = await fresh();
    expect(f.openNow()).toMatchObject({ world: { seed: 3 }, night: null });
    expect(f.nightLost()).toBe(true);
    expect(f.nightLost()).toBe(false);
  });
  it('a broken entry is no save', async () => {
    box.set('city.now', '{"v":1,');
    box.set('city.slot.1', 'null');
    const f = await fresh();
    expect(f.openNow()).toBe(null);
    expect(f.slotInfo(1)).toBe(null);
    expect(f.loadSlot(1)).toBe(false);
  });
});

it('a way to a door is straight there, never through a wall', () => {
  const city = generateCity(2), [a, b] = [city.buildings[0].door, city.buildings[9].door], way = findPath(city, a, b);
  expect([way[0], way[way.length - 1]]).toEqual([a.y * MW + a.x, b.y * MW + b.x]);
  for (let i = 1; i < way.length; i++) expect(Math.max(Math.abs((way[i] % MW) - (way[i - 1] % MW)), Math.abs(Math.floor(way[i] / MW) - Math.floor(way[i - 1] / MW)))).toBe(1);
});

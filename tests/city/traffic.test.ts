import { describe, expect, it } from 'vitest';
import type { Lane } from '../../src/city/core/traffic';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { GD, MH, MW, T, generateCity, signalAt } = await import('../../src/city/gen');
const { World } = await import('../../src/city/engine/world');
const { CAR, Layer } = await import('../../src/city/core/bodies');
const { Traffic } = await import('../../src/city/core/traffic');
const { Cab } = await import('../../src/city/core/cab');
const { LEFT, RIGHT, doorKerb, laneAt, laneH, laneRoad, nodeAhead } = await import('../../src/city/core/roads');

const STEP = 0.05;

function town(seed: number) {
  const city = generateCity(seed, 0);
  const world = new World(64);
  const traffic = new Traffic(world, city);
  const rider = { x: 0, y: 0, b: -1, f: 0, half: false, dx: 0, dy: 1, phase: 0, moving: false };
  let t = 21 * 3600;
  const light = (h: boolean) => signalAt(h, t);
  const cab = new Cab({ city, world, traffic, light, rider, on: () => {} });
  const step = () => { t += STEP * 2; cab.tick(STEP); traffic.step(STEP, light); cab.drive(STEP); };
  return { city, world, traffic, rider, cab, step };
}
const inMapPx = (b: { x: number; y: number }) => b.x > 0 && b.y > 0 && b.x < MW * T && b.y < MH * T;

/** Runs the town, watching every car: none stands on another, none stands still for good, none turns on the spot. */
function watch(o: ReturnType<typeof town>, seconds: number, each: (s: number) => void = () => {}) {
  const still = new Map<unknown, number>(), angle = new Map<unknown, number>();
  const wrong: string[] = [];
  for (let n = 0; n * STEP < seconds; n++) {
    o.step();
    each(n * STEP);
    if (n % 4) continue;
    for (const c of o.traffic.each()) {
      const s = c.car.v < 2 ? (still.get(c.car) ?? 0) + STEP * 4 : 0;
      still.set(c.car, s);
      if (s > 90 && s < 90 + STEP * 4 + 1e-6) wrong.push(`stuck at ${c.x | 0},${c.y | 0}`);
      const was = angle.get(c.car);
      if (was !== undefined && Math.cos(c.a - was) < 0.9) wrong.push(`turned on the spot at ${c.x | 0},${c.y | 0}`);
      angle.set(c.car, c.a);
    }
    for (const b of o.world.bodies(Layer.CAR)) {
      if (b.off || !inMapPx(b)) continue;
      for (const h of o.world.touching(CAR, b, Layer.CAR | Layer.PARKED, b, -1.5)) if (inMapPx(h) && (h.id > b.id || h.layer === Layer.PARKED)) wrong.push(`one on another at ${b.x | 0},${b.y | 0}`);
    }
  }
  return wrong;
}

describe('the street', () => {
  for (const seed of [1, 2]) it(`city ${seed}: ten minutes with plows turning, no jam, no car on another`, () => {
    const o = town(seed);
    // Every fourth car is a plow that picks its way at each crossing.
    let k = 0;
    for (const L of o.traffic.lanes) for (const c of L.cars) if (k++ % 4 === 0) { c.model = 'plow'; c.vmax = 45; c.v = Math.min(c.v, 45); }
    let q = 0;
    o.traffic.chooser = (lane: Lane, car) => {
      const h = laneH(lane), road = laneRoad(lane), [i, j] = nodeAhead(h, road, car.p)!;
      const ways = [h, RIGHT[h], LEFT[h]].filter((to) => {
        const ni = i + (to === 'E' ? 1 : to === 'W' ? -1 : 0), nj = j + (to === 'S' ? 1 : to === 'N' ? -1 : 0);
        return ni >= 0 && nj >= 0 && ni <= 6 && nj <= 5;
      });
      const to = ways[q++ % ways.length];
      return to === h ? null : to;
    };
    expect(watch(o, 600)).toEqual([]);
  }, 60000);

  it('a car left in the lane is gone round, not stood behind', () => {
    const o = town(3);
    // Left in the middle of a block of a street, on its eastbound lane.
    const lane = o.traffic.lanes.find((l) => laneH(l) === 'E' && laneRoad(l) === 1)!;
    const x = 1500, y = laneAt('E', 1);
    for (const c of [...lane.cars]) if (Math.abs(c.p - x) < 150) o.traffic.take(lane, c);
    o.world.add(Layer.PARKED, CAR, x, y, 0, {});
    let past = 0;
    const seen = new Map<unknown, number>();
    const wrong = watch(o, 300, () => { for (const c of o.traffic.each()) if (Math.abs(c.y - y) < 4 && Math.cos(c.a) > 0.9) { if ((seen.get(c.car) ?? Infinity) < x && c.x > x && c.x < x + 200) past++; seen.set(c.car, c.x); } });
    expect(wrong).toEqual([]);
    expect(past).toBeGreaterThan(2);
  }, 60000);
});

describe('the cab', () => {
  /** Hails from a pavement by a street door, gets in, and is asked where to. */
  function ride(o: ReturnType<typeof town>, from: number, to: number) {
    const near = o.city.buildings.filter((b) => doorKerb(o.city, b));
    const a = near[from % near.length], out = a.front === 'S' ? 1.5 : -0.5;
    Object.assign(o.rider, { x: a.door.x + 0.5, y: a.door.y + out + (a.front === 'S' ? 0 : -0.5), b: -1 });
    const kerb = o.cab.kerb() ?? doorKerb(o.city, a, o.world)!;
    expect(o.cab.hail(kerb)).toBe(true);
    for (let n = 0; o.cab.state === 'coming' && n < 200 / STEP; n++) o.step();
    expect(o.cab.state).toBe('waiting');
    const by = o.cab.car.local(-6, 26);
    Object.assign(o.rider, { x: by.x / T, y: by.y / T });
    o.cab.board();
    const through = onFoot(o, () => o.cab.state === 'boarding');
    expect(o.cab.goTo(doorKerb(o.city, near[to % near.length], o.world)!)).toBe('ok');
    return through;
  }
  /** While he gets in or out: does he ever step through a car? */
  function onFoot(o: ReturnType<typeof town>, going: () => boolean) {
    let through = 0;
    for (let n = 0; going() && n < 30 / STEP; n++) {
      o.step();
      const m = o.cab.man;
      if (m.shown && o.world.any({ k: 'circle', r: 2.5 }, { x: m.x, y: m.y, a: 0 }, Layer.CAR | Layer.PARKED, o.cab.car.body)) through++;
    }
    return through;
  }

  for (const [seed, from, to] of [[1, 5, 60], [2, 17, 41], [3, 30, 8]]) it(`city ${seed}: he can get out the first time it stands, and the cab drives on`, () => {
    const o = town(seed);
    expect(ride(o, from, to)).toBe(0);
    for (let n = 0; n * STEP < 2; n++) o.step(); // off from the kerb
    // Whatever stops it — here, someone who walks out in front — he may leave.
    const c = o.cab.car;
    const ahead = c.local(60, 0);
    const wall = o.world.add(Layer.PERSON, { k: 'circle', r: 12 }, ahead.x, ahead.y);
    for (let n = 0; c.v >= 6 && n < 10 / STEP; n++) o.step();
    expect(o.cab.state).toBe('riding');
    expect(o.cab.still).toBe(true);
    expect(o.cab.alight()).toBe(true);
    expect(onFoot(o, () => o.cab.state === 'alighting')).toBe(0);
    expect(o.cab.holds).toBe(false);
    const at = { x: Math.floor(o.rider.x), y: Math.floor(o.rider.y) };
    expect(o.city.bidx[at.y * MW + at.x]).toBe(-1);
    expect(o.city.ground[at.y * MW + at.x]).not.toBe(GD.WALL);
    o.world.remove(wall);
    const was = { x: c.x, y: c.y };
    let far = 0;
    const mine = [...o.traffic.each()].find((q) => Math.hypot(q.x - was.x, q.y - was.y) < 1)?.car;
    expect(mine).toBeDefined();
    for (let n = 0; n * STEP < 60; n++) { o.step(); for (const q of o.traffic.each()) if (q.car === mine) far = Math.max(far, Math.hypot(q.x - was.x, q.y - was.y)); }
    expect(far).toBeGreaterThan(100);
  }, 60000);

  it('nobody goes round a cab that only waits in a queue', async () => {
    const { staysPut } = await import('../../src/city/core/ahead');
    const { Driver } = await import('../../src/city/core/driver');
    const { route } = await import('../../src/city/core/route');
    const o = town(1);
    const h = 'E' as const, d = new Driver(o.world);
    d.follow(route({ h, road: 1, long: 700, lat: laneAt(h, 1) }, false, { h, road: 1, long: 1100, lat: laneAt(h, 1) })!, { v: 0 });
    d.show(true);
    expect(staysPut(d.body!)).toBe(false);
    d.s = d.path!.end;
    expect(staysPut(d.body!)).toBe(true);
  });
});

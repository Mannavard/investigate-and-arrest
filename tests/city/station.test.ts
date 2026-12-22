import { describe, expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, FT } = await import('../../src/city/gen');
const { indoorPath, findPath } = await import('../../src/city/move');
const { USES } = await import('../../src/city/precinct');

// Stations facing either way among them.
const CITIES = [1, 7, 42, 1795840714].map((s) => generateCity(s));
const STATIONS = CITIES.map((city) => ({ city, b: city.buildings.find((b) => b.kind === 'police')! }));

describe('the police station', () => {
  it('the seeds have stations facing both ways', () => {
    expect(new Set(STATIONS.map(({ b }) => b.front)).size).toBe(2);
  });

  it('has its rooms, floor by floor', () => {
    for (const { b } of STATIONS) {
      const types = b.floors.map((f) => new Set(f.rooms.map((r) => r.type)));
      for (const t of ['precinct', 'cells', 'interview', 'wc'] as const) expect(types[0]).toContain(t);
      for (const t of ['bureau', 'chief', 'briefing', 'interview', 'observe', 'storage', 'wc'] as const) expect(types[1]).toContain(t);
      for (const t of ['evidence', 'crimelab', 'ballistics', 'armoury', 'locker', 'breakroom', 'wc'] as const) expect(types[2]).toContain(t);
    }
  });

  it('nothing stands in a wall, across two rooms, or on something else', () => {
    for (const { b } of STATIONS) b.floors.slice(1).forEach((f, k) => {
      const taken = new Map<number, string>();
      for (const p of f.furn) {
        if (!p.blocks) continue;
        const rooms = new Set<number>();
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
          const i = y * b.w + x;
          expect(f.t[i], `floor ${k + 2} ${p.kind} at ${x},${y}`).toBe(FT.FLOOR);
          expect(taken.get(i), `floor ${k + 2} ${p.kind} at ${x},${y}`).toBeUndefined();
          taken.set(i, p.kind);
          rooms.add(f.room[i]);
        }
        expect(rooms.size, p.kind).toBe(1);
      }
    });
  });

  it('every free tile upstairs is reached from the stairs on foot, over nothing', () => {
    for (const { b } of STATIONS) b.floors.forEach((f, k) => {
      if (!k) return;
      const free = (i: number) => (f.t[i] === FT.FLOOR || f.t[i] === FT.DOOR || f.t[i] === FT.STAIRS) && !f.solid[i];
      const seen = new Set<number>();
      const q = [f.t.indexOf(FT.STAIRS)];
      while (q.length) { const i = q.pop()!; if (seen.has(i) || !free(i)) continue; seen.add(i); q.push(i - 1, i + 1, i - b.w, i + b.w); }
      for (let i = 0; i < f.t.length; i++) if (free(i)) expect(seen.has(i), `floor ${k + 1} ${i % b.w},${Math.floor(i / b.w)}`).toBe(true);
      // Everybody's place upstairs is reached from the street too.
      for (const p of f.furn) if (p.kind === 'chair') expect(indoorPath(b, 'door', { f: k, x: p.x, y: p.y })).toBeTruthy();
    });
  });

  it('the detective has his own desk, the case board and the property counter to use', () => {
    for (const { b } of STATIONS) {
      const uses = b.floors.flatMap((f) => f.furn.map((p) => USES[p.kind])).filter(Boolean);
      expect(uses.filter((u) => u === 'desk').length).toBe(1);
      expect(uses).toContain('board');
      expect(uses).toContain('evidence');
    }
  });

  it('is manned round the clock: each at his own place, seated on a chair, nobody at the detective\'s desk', () => {
    for (const { city, b } of STATIONS) {
      const crew = city.people.filter((p) => p.crew && p.job?.title !== 'механик');
      for (const h of [5, 12, 23, 34]) {
        const on = crew.map((p) => p.stays.find((s) => s.until > h * 3600)!.place).filter((pl) => pl.k === 'in');
        expect(on.length).toBeGreaterThanOrEqual(8);
        for (const pl of on) {
          if (pl.k !== 'in') continue;
          const f = b.floors[pl.f], i = pl.y * b.w + pl.x;
          expect(f.t[i]).toBe(FT.FLOOR);
          if (pl.pose === 'sit') expect(f.furn.some((p) => p.kind === 'chair' && p.x === pl.x && p.y === pl.y && p.side === pl.side), pl.what).toBe(true);
          else expect(f.solid[i], pl.what).toBe(0);
          const mine = b.floors[1].furn.find((p) => p.kind === 'mydesk')!;
          expect(pl.f === 1 && pl.x === mine.x + 1 && Math.abs(pl.y - mine.y) === 1 && pl.pose === 'sit').toBe(false);
        }
      }
    }
  });
});

describe('the police garage', () => {
  const GARAGES = CITIES.map((city) => ({ city, b: city.buildings.find((b) => b.kind === 'depot')! }));
  it('stands in the station\'s car park, last on the list, its gate and door clear of cars', () => {
    for (const { city, b } of GARAGES) {
      expect(b).toBeTruthy();
      expect(b.id).toBe(city.buildings.length - 1);
      const out = b.front === 'S' ? 1 : -1;
      const hits = city.parked.filter((p) => p.x > b.x * 12 - 8 && p.x < (b.x + b.w) * 12 + 8 && p.y > (b.y - (out < 0 ? 2 : 0)) * 12 && p.y < (b.y + b.h + (out > 0 ? 2 : 0)) * 12);
      expect(hits).toEqual([]);
      for (const o of city.buildings) if (o !== b) expect(o.x < b.x + b.w && b.x < o.x + o.w && o.y < b.y + b.h && b.y < o.y + o.h, o.name).toBe(false);
    }
  });
  it('one can walk in from the street and to every free tile', () => {
    for (const { city, b } of GARAGES) {
      expect(findPath(city, city.exits[0], b.door).length).toBeGreaterThan(1);
      const f = b.floors[0];
      const free = (i: number) => (f.t[i] === FT.FLOOR || f.t[i] === FT.DOOR) && !f.solid[i];
      const seen = new Set<number>();
      const q = [(b.door.y - b.y) * b.w + b.door.x - b.x];
      while (q.length) { const i = q.pop()!; if (i < 0 || seen.has(i) || !free(i)) continue; seen.add(i); q.push(i - 1, i + 1, i - b.w, i + b.w); }
      for (let i = 0; i < f.t.length; i++) if (free(i)) expect(seen.has(i), `${i % b.w},${Math.floor(i / b.w)}`).toBe(true);
    }
  });
  it('a mechanic is there day and night', () => {
    for (const { city, b } of GARAGES) for (const h of [5, 12, 23, 34]) {
      const on = city.people.filter((p) => p.crew).map((p) => p.stays.find((s) => s.until > h * 3600)!.place).filter((pl) => pl.k === 'in' && pl.b === b.id);
      expect(on.length).toBe(h === 12 || h === 34 ? 2 : 1);
      for (const pl of on) if (pl.k === 'in') expect(b.floors[0].solid[pl.y * b.w + pl.x]).toBe(0);
    }
  });
});

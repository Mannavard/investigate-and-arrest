import { describe, expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { FT, generateCity, homeAddress } = await import('../../src/city/gen');
const { footprint, HOME_SIZE, SURFACES } = await import('../../src/city/devices');
const { farFrom, homeSpots } = await import('../../src/city/home');
const { owes, pastOf, trystAt } = await import('../../src/city/past');

const cities = [7, 11, 42].map((s) => generateCity(s));
const lived = (city: (typeof cities)[number]) => city.units.filter((u) => u.residents.length);
type Items = ReturnType<typeof homeSpots>[number]['items'];
const flat = (items: Items): Items => items.flatMap((i) => [i, ...(i.box ? flat(i.box.items) : [])]);
const allOf = (spots: ReturnType<typeof homeSpots>) => flat(spots.flatMap((s) => s.items));

describe('a home looked through', () => {
  it('every home has something to look at, in its own rooms, the same at every visit', () => {
    for (const city of cities) for (const u of lived(city)) {
      const spots = homeSpots(city, u.id), b = city.buildings[u.b];
      expect(spots.length, homeAddress(city, u)).toBeGreaterThan(0);
      for (const s of spots) {
        const fl = b.floors[s.f], ri = fl.room[Math.floor(s.y - b.y) * b.w + Math.floor(s.x - b.x)];
        expect(ri >= 0 && fl.rooms[ri].unit).toBe(u.id);
      }
      expect(JSON.stringify(homeSpots(city, u.id).map((s) => [s.id, s.items.map((i) => [i.art, i.x, i.y, i.ev])]))).toBe(JSON.stringify(spots.map((s) => [s.id, s.items.map((i) => [i.art, i.x, i.y, i.ev])])));
    }
  });
  it('there is a place to stand by each piece, in the same room', () => {
    const shut: string[] = [];
    let n = 0;
    for (const city of cities) for (const u of lived(city)) for (const s of homeSpots(city, u.id)) {
      const b = city.buildings[u.b], fl = b.floors[s.f], ri = fl.room[Math.floor(s.y - b.y) * b.w + Math.floor(s.x - b.x)];
      const ok = fl.room.some((r, i) => r === ri && fl.t[i] === FT.FLOOR && !fl.solid[i] && farFrom(s, b.x + (i % b.w) + 0.5, b.y + Math.floor(i / b.w) + 0.5) < s.near);
      n++;
      expect(s.near).toBeLessThan(1.9);
      if (!ok) shut.push(`${homeAddress(city, u)} ${s.id}`);
    }
    expect(n).toBeGreaterThan(500);
    expect(shut).toEqual([]);
  });
  it('everyone who lives there has a coat there, where there is anything to put it on', () => {
    const none: string[] = [];
    for (const city of cities) for (const u of lived(city)) {
      const spots = homeSpots(city, u.id), keys = spots.flatMap((s) => s.items.map((i) => i.ev?.key ?? ''));
      if (!spots.some((s) => ['coats', 'wardrobe', 'bed', 'sofa'].includes(s.surf))) continue;
      for (const id of u.residents) if (!keys.some((k) => k.endsWith(`:wear:${id}`))) none.push(`${homeAddress(city, u)} ${id}`);
    }
    expect(none).toEqual([]);
  });
  it('each thing is noted under a key of its own', () => {
    for (const city of cities) for (const u of lived(city)) {
      const keys = allOf(homeSpots(city, u.id)).map((i) => i.ev!.key);
      expect(new Set(keys).size, homeAddress(city, u)).toBe(keys.length);
    }
  });
  it('things lie inside their pictures, and clothes hang inside the wardrobe', () => {
    for (const city of cities) for (const u of lived(city)) for (const s of homeSpots(city, u.id)) for (const i of s.items) {
      const [w, h] = footprint(i.art, i.k, i.rot), what = `${i.name} at ${homeAddress(city, u)}`;
      if (s.surf === 'shelf') continue;
      const hung = s.surf === 'wardrobe', [x0, y0, x1, y1] = hung ? [44, 0, 212, 184] : s.surf === 'coats' ? [40, 0, 200, 150] : s.surf === 'basin' ? [8, 0, 60, 60] : s.flip ? [256 - SURFACES[s.surf].area[2], SURFACES[s.surf].area[1], 256 - SURFACES[s.surf].area[0], SURFACES[s.surf].area[3]] : SURFACES[s.surf].area;
      expect(i.x >= x0 && i.y >= y0 && i.x + w <= x1 && i.y + h <= y1, `${what}: ${i.art} ${i.x},${i.y} ${w}x${h}`).toBe(true);
    }
  });
  it('what is in their history lies there, and nothing that is not', () => {
    const lost: string[] = [];
    let found = 0;
    for (const city of cities) for (const u of lived(city)) {
      const keys = allOf(homeSpots(city, u.id)).map((i) => i.ev!.key), has = (k: string) => keys.some((x) => x.endsWith(`:${k}`));
      const want = new Set<string>();
      for (const id of u.residents) {
        const p = city.people[id], h = pastOf(city, p), a = h.affairs.find((x) => x.until === undefined);
        if (a?.hidden.length) { want.add(`letter:${id}`); want.add(`photo:${id}`); }
        if (a && trystAt(city, a) === u.id) want.add(`guest:${id}`);
        if (h.old.length) want.add(`old:${id}`);
        if (h.sides.some((s) => s.kind === 'cards' && s.until === undefined)) want.add(`cards:${id}`);
        for (const s of h.sides) if (s.kind !== 'cards' && s.until === undefined) want.add(`side:${id}`);
        for (const t of h.ties) if (t.sort === 'debt' && t.turn) want.add(`${owes(t.kind) ? 'owes' : 'lent'}:${t.to}`);
      }
      for (const w of want) if (has(w)) found++; else lost.push(`${homeAddress(city, u)} ${w}`);
      for (const k of keys) { const m = /:((letter|old|cards|side|owes|lent|guest):\d+)$/.exec(k); if (m) expect(want.has(m[1]), k).toBe(true); }
    }
    expect(lost).toEqual([]);
    expect(found).toBeGreaterThan(60);
  });
  it('by the brushes it is seen that somebody else stays the night', () => {
    let n = 0;
    for (const city of cities) for (const u of lived(city)) {
      const things = allOf(homeSpots(city, u.id));
      const cup = things.find((i) => i.art.startsWith('brush'));
      if (!cup || !things.some((i) => i.ev!.key.includes(':guest:'))) continue;
      n++;
      expect(Number(cup.art.slice(-1))).toBeGreaterThanOrEqual(Math.min(3, u.residents.length + 1));
    }
    expect(n).toBeGreaterThan(3);
  });
  it('the sizes are those of the pictures', () => {
    const png = import.meta.glob('../../src/city/closeup/*.png', { eager: true, import: 'default', query: '?inline' }) as Record<string, string>;
    for (const [art, size] of Object.entries(HOME_SIZE)) {
      const head = atob(png[`../../src/city/closeup/${art}.png`].split(',')[1].slice(0, 64)), n = (i: number) => head.charCodeAt(i + 2) * 256 + head.charCodeAt(i + 3);
      expect([n(16), n(20)], art).toEqual(size);
    }
  });
});

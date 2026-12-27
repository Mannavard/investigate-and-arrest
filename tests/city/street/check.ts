import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { faults, weigh } = await import('../../../src/city/deck');
const { things } = await import('../../../src/city/devices');
const { atScene } = await import('../../../src/city/crew');
const { GD, MW } = await import('../../../src/city/gen');
const { findPath, locate, realize } = await import('../../../src/city/move');
const { latents } = await import('../../../src/city/prints');
const { armed } = await import('../../../src/city/danger');
const { finish, newAsk, word } = await import('../../../src/city/grill');
const { grade } = await import('../../../src/city/prosecutor');
const { atSceneOf, feudOf, fingerSays, hushed, trackWay, within } = await import('../../../src/city/street');

type Note = import('../../../src/city/case').Note;

/** Cities where there is a night for it, fronts to both sides (dealing one takes a few seconds). */
export function shotIn(seeds: number[]) {
  describe('a shooting out in the street', () => {
    for (const seed of seeds) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed), back = keep(city), k = dealCase(city, 2, { frame: 'gang' })!, s = k.street!, { killer: K, victim: V } = k;
      expect(k.frame).toBe('gang');
      expect(faults(city, k)).toEqual([]);

      // Whose they are: one gang's man killed before his own place, three of the other's under suspicion, all with one reason.
      expect(V.gang).toBe(s.of);
      expect(K.gang).toBe(s.gang);
      expect(k.suspects.map((x) => x.p.gang)).toEqual([s.gang, s.gang, s.gang]);
      expect(armed(city, K, 2)).toBe(true);
      expect(city.gangs.find((g) => g.id === s.of)!.turf).toBe(k.b.id);

      // Everything lies on the pavement, within the tape or a step off it.
      const walk = (x: number, y: number) => city.ground[Math.floor(y) * MW + Math.floor(x)] === GD.WALK;
      for (const c of k.clues) { expect(c.b, c.kind).toBe(-1); expect(walk(c.x, c.y), c.kind).toBe(true); expect(atSceneOf(k, { b: -1, f: 0, x: c.x, y: c.y }), c.kind).toBe(true); }
      expect(k.clues.map((c) => c.kind).sort()).toEqual(['body', 'casing', 'glass', 'patrol', 'print']);
      expect(Math.hypot(k.body.x - s.shots[0].x, k.body.y - s.shots[0].y)).toBeGreaterThan(3);
      expect(trackWay(city, s)).toMatch(/^Следы ведут на /);

      // The evening is true: he stands where the cases fell, then he is home; the dead one lies where he stood.
      const at = locate(city, K, k.tk), dead = locate(city, V, k.tk + 600);
      expect(Math.hypot(at.x - s.shots[0].x, at.y - s.shots[0].y)).toBeLessThan(0.1);
      expect(Math.hypot(dead.x - k.body.x, dead.y - k.body.y)).toBeLessThan(0.1);
      expect(locate(city, K, k.back + 60).b).toBe(city.units[K.home!].b);
      expect(k.call).toBeGreaterThan(k.tk);

      // By the street alone: a face on a camera, and a finger fits three.
      expect(weigh(city, k).near).toContain('camera');
      const lab = (kind: string) => k.clues.find((c) => c.kind === kind)!.lab!;
      for (const { p } of k.suspects) expect(lab('casing').text).toContain(p.name);
      expect(lab('casing').tags).toEqual([]);
      expect(lab('print').text).not.toMatch(/мужск|женск/);
      for (const { p } of k.suspects) expect(/совпали/.test(fingerSays(k, p)), p.name).toBe(p === K);

      // Nobody who was there says a word of it; those at home heard it, and name nobody.
      expect(s.hush.length).toBeGreaterThan(0);
      expect(s.hush).not.toContain(K.id);
      for (const id of s.hush) expect(hushed(k, city.people[id])).toBeTruthy();
      expect(hushed(k, K)).toBeNull();
      expect(k.saw.size + k.glimpse.size).toBe(0);
      for (const t of k.heard.values()) expect(t).not.toContain(K.name);

      // His name and his phone are in his pockets, on the snow; no flat is gone over for prints.
      const T = things(k, city), items = T.spots.flatMap((x) => x.items);
      expect(T.spots.map((x) => x.surf)).toEqual(['snow']);
      expect(items.map((i) => i.open).filter(Boolean).sort()).toContain('wallet');
      expect(latents(k, city)).toEqual([]);

      // Once the patrol is there nobody of the town walks through the taped piece (but whoever has a door inside it).
      for (const p of city.people) for (const g of realize(city, p)) if (g.k === 'walk' && !within(s.box, g.path[1]) && !within(s.box, g.path[g.path.length - 2])) g.path.forEach((c, i) => { if (g.at[i] > k.call + 480 && i > 0 && i < g.path.length - 1) expect(within(s.box, c), p.name).toBe(false); });

      // The technicians: out of the van, everything into bags, the body away, and none of them through a wall.
      const from = { x: Math.floor(city.buildings[k.b.id].door.x), y: Math.floor(k.body.y) }, show = atScene(city, k, from, k.call + 1800, { kinds: ['casing', 'print'], missed: ['print'] });
      expect(show.deeds.map((d) => d.do)).toEqual(['found', 'bag', 'bag', 'wrap', 'lift']);
      expect(show.end - k.call - 1800).toBeLessThan(1800);
      for (const h of show.hands) for (let t = h.t0 + 1; t < h.t1; t += 15) { const w = locate(city, h.p, t); expect(w.b).toBeLessThan(0); expect(city.bidx[Math.floor(w.y) * MW + Math.floor(w.x)]).toBeLessThan(0); }
      expect(findPath(city, from, { x: Math.floor(k.body.x), y: Math.floor(k.body.y) }).length).toBeGreaterThan(1);

      // Before the prosecutor: the reason is on paper, the whole finger is proof enough.
      const feud = feudOf(city, k), notes = [
        { id: 1, t: 0, kind: 'paper', src: 'База отдела', text: feud.text, tags: feud.tags, key: 'base:feud', who: feud.who.map((p) => p.id) },
        { id: 2, t: 0, kind: 'lab', src: 'Лаборатория', text: fingerSays(k, K), tags: [{ cat: 'phys', about: K.id }], key: `lab:sample:${K.id}`, who: [K.id] },
      ] as Note[];
      expect(grade(notes[0], 'motive', notes, k, K)).toBe(2);
      expect(grade(notes[1], 'phys', notes, k, K)).toBe(2);

      // And in the room: asked of the place, not of a flat; owning to it, he speaks of the street.
      const ctx = { k, p: K, evening: 'Был дома.', span: 'в десять', home: true, visited: false };
      expect(word(ctx, 'flat').ask).toContain('у входа');
      const end = finish(newAsk('gang'), 'gang', ctx);
      expect(end).toContain('Третьего не бывает');
      back();
    });
  });
}

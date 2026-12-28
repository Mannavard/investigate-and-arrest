import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { faults, sledSeen, weigh } = await import('../../../src/city/deck');
const { things } = await import('../../../src/city/devices');
const { atScene } = await import('../../../src/city/crew');
const { GD, MW, homeAddress } = await import('../../../src/city/gen');
const { locate } = await import('../../../src/city/move');
const { finish, newAsk } = await import('../../../src/city/grill');
const { grade } = await import('../../../src/city/prosecutor');
const { homeOfVictim, nearKilling, sledOf } = await import('../../../src/city/moved');
const { doorsOn, eyes, onTape } = await import('../../../src/city/tape/passes');

/** Killed at home and found in a park, in these cities: both places are whole, and both ways lead from the one to the other. */
export function movedIn(from: number, to: number) {
  describe(`a body that was moved, cities ${from}–${to}`, () => {
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed);
      for (const n of [2, 3, 6]) {
        const back = keep(city), k = dealCase(city, n, { frame: 'moved' })!, at = `${seed}/${n}`, m = k.moved!, { killer: K, victim: V } = k;
        expect(k.frame, at).toBe('moved');
        expect(faults(city, k), at).toEqual([]);
        expect(['house', 'blade'], at).toContain(k.hand.way);

        // The evening: killed, till it is quiet, out with the sled, home; then somebody comes by.
        expect(m.out - k.tk, at).toBeGreaterThanOrEqual(20 * 60);
        expect(m.laid, at).toBeGreaterThan(m.out);
        expect(m.off, at).toBeGreaterThan(m.laid);
        expect(k.back, at).toBeGreaterThan(m.off);
        expect(k.call, at).toBeGreaterThan(m.off + 600);
        const w = locate(city, K, (m.laid + m.off) / 2);
        expect(Math.hypot(w.x - m.x, w.y - m.y), at).toBeLessThan(1.5);
        expect([sledOf(k, K, m.out + 5), sledOf(k, K, m.off + 5), sledOf(k, K, k.back + 5), sledOf(k, V, m.out + 5)]).toEqual(['full', 'empty', null, null]);

        // Under a tree in the snow, the tracks from there to the road; the finder has seen nothing.
        expect(city.ground[Math.floor(m.y) * MW + Math.floor(m.x)], at).toBe(GD.GRASS);
        expect(m.track.length, at).toBeGreaterThan(6);
        expect(Math.hypot(m.track[m.track.length - 1].x - m.x, m.track[m.track.length - 1].y - m.y), at).toBeLessThan(1.5);
        expect(k.suspects.some((s) => s.p === k.caller), at).toBe(false);
        expect(k.heard.has(k.caller.id), at).toBe(false);

        // Two places: out there the body and the tracks, all the rest where she lived.
        const out = k.clues.filter((c) => c.b < 0).map((c) => c.kind).sort();
        expect(out, at).toEqual(['body', 'patrol', 'sled']);
        expect(k.clues.filter((c) => c.b >= 0).every((c) => c.b === k.b.id), at).toBe(true);
        expect(k.clues.some((c) => c.kind === 'blood' && c.b === k.b.id), at).toBe(true);
        expect(k.address, at).toMatch(/^(Парк|Роща), /);
        expect(homeOfVictim(k, city)).toBe(homeAddress(city, k.unit));
        // Papers have her own address, not the park's.
        const said = JSON.stringify(things(k, city).spots);
        expect(said.includes(k.address), at).toBe(false);

        // The recordings: his face, him with the sled at a crossing, and coming out of her door.
        const net = eyes(city, -1), all = onTape(city, net, K, m.out - 5, k.back);
        expect(sledSeen(city, k)?.from, at).toBe(k.b.id);
        expect(all.some((x) => x.eye.cross && sledOf(k, K, x.t) === 'full'), at).toBe(true);
        expect(all.some((x) => x.face), at).toBe(true);
        expect(all.some((x) => nearKilling(k, x.eye, x.t)), at).toBe(true);
        // Followed back from any crossing with the sled: the doors offered on the way lead to hers.
        const full = all.filter((x) => sledOf(k, K, x.t) === 'full');
        for (const start of full.filter((x) => x.eye.cross)) {
          let now = start, found = false;
          const had = new Set<number>();
          for (let n = 0; n < 12 && !found; n++) {
            const doors = doorsOn(city, net, now, -1, (i) => had.has(i));
            doors.forEach((i) => had.add(i));
            // Whatever has him earlier is the next to go on from: another crossing, or a door just had.
            const prev = full.filter((x) => x.t < now.t && (x.eye.cross || had.has(net.indexOf(x.eye)))).pop();
            found = [...had].some((i) => net[i].b === k.b.id);
            if (!prev && !doors.length) break;
            if (prev) now = prev;
          }
          expect(found, `${at} from ${start.eye.short}`).toBe(true);
        }
        expect(weigh(city, k).near, at).toContain('camera');
        // … and somebody who lives there to be shown the picture.
        expect(city.people.some((p) => p !== V && p !== K && p.resident && !p.gone && p.home !== null && (city.units[p.home].b === k.b.id || k.heard.has(p.id))), at).toBe(true);
        expect(city.buildings[m.tag.b].kind, at).toBe('laundry');

        // For the court: him on a recording by one of the places, his sample against what he left in the flat, and what he owns up to.
        const note = (key: string, kind: string, cat: string, text: string) => ({ id: 1, t: 0, kind, src: key, text, tags: [{ cat, about: K.id }], key, who: [K.id] }) as unknown as import('../../../src/city/case').Note;
        const cam = note(`cam:${K.id}`, 'cam', 'opp', ''), dna = note(`lab:sample:${K.id}`, 'lab', 'phys', 'ДНК совпадает.');
        expect([grade(cam, 'opp', [cam], k, K), grade(dna, 'phys', [dna], k, K)], at).toEqual([2, 2]);
        expect(finish(newAsk('soft'), 'soft', { p: K, k } as never), at).toContain('на санках');

        // The technicians: the body from the one, the evidence from the other.
        const van = { x: Math.floor(m.track[0].x), y: Math.floor(m.track[0].y) };
        const a = atScene(city, k, van, k.call + 3600, { kinds: ['sled'], missed: ['sled'] }), kinds = k.clues.filter((c) => c.takeable && c.b >= 0).map((c) => c.kind);
        expect(a.deeds.map((d) => d.do), at).toEqual(expect.arrayContaining(['found', 'bag', 'wrap', 'lift']));
        expect(a.carry, at).toBeTruthy();
        expect(a.hands.every((h) => h.p.segs!.every((s) => s.k !== 'iwalk')), at).toBe(true);
        const b = atScene(city, k, { x: k.b.door.x, y: k.b.door.y + (k.b.front === 'S' ? 3 : -3) }, k.call + 7200, { kinds, missed: [] }, true);
        expect(b.deeds.some((d) => d.do === 'flat'), at).toBe(true);
        expect(b.deeds.some((d) => d.do === 'lift' || d.do === 'wrap'), at).toBe(false);
        expect(b.deeds.filter((d) => d.do === 'bag').length, at).toBe(kinds.length);
        expect(b.carry, at).toBeNull();
        expect(Math.max(a.end - k.call - 3600, b.end - k.call - 7200), at).toBeLessThan(3600);

        // The same number, the same night; and one begun before the frame is not of it.
        const key = (q: typeof k) => [q.victim.id, q.killer.id, q.tk, q.call, q.moved?.x, q.moved?.tag.no].join();
        const was = key(k); back(); expect(key(dealCase(city, n, { frame: 'moved' })!), at).toBe(was);
        back();
      }
    });
    it('is not dealt to a deck from before it', { timeout: 60_000 }, () => {
      const city = town(from);
      for (let n = 2; n <= 6; n++) { const back = keep(city); expect(dealCase(city, n, { made: 7 })!.moved).toBeUndefined(); back(); }
    });
  });
}

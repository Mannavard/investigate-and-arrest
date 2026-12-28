import { describe, expect, it } from 'vitest';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { things } = await import('../../../src/city/devices');
const { T0, T } = await import('../../../src/city/gen');
const { AGO, TILL, same, whyHeard, whySays } = await import('../../../src/city/lost');
const { locate, stayAt } = await import('../../../src/city/move');
const { eyes, onTape } = await import('../../../src/city/tape/passes');
const { hhmm } = await import('../../../src/city/words');

/** One is missing, in these cities: his last evening is whole in the town two nights ago, and tonight he sits at his friend's. */
export function lostIn(seeds: number[]) {
  describe(`one who is missing, cities ${seeds.join(', ')}`, () => {
    for (const seed of seeds) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed, 5), n = 2, back = keep(city), k = dealCase(city, n, { frame: 'lost', then: () => town(seed, 5 - AGO) })!, L = k.lost!, V = k.victim;
      expect(k.frame).toBe('lost');
      expect(T).toBeGreaterThan(0);
      // Nobody is dead, nobody is after anybody.
      expect(k.suspects).toEqual([]);
      expect(k.clues.map((c) => c.kind).sort()).toEqual(['door', 'pegs']);
      expect(new Set([V, L.asker, L.host]).size).toBe(3);
      expect(L.b.id).not.toBe(k.b.id);
      expect(V.links.some((l) => l.to === L.host.id)).toBe(true);

      // The evening before last, by the clock.
      const v = L.then.people[V.id], t = [L.home, L.phoned, L.go, L.off.t, L.there];
      expect(v.name).toBe(V.name);
      expect(same(city, v)).toBe(V);
      expect(L.phoned).toBeLessThan(L.go);
      expect(L.go).toBeGreaterThanOrEqual(T0);
      expect(t.slice(1)).toEqual([...t.slice(1)].sort((a, b) => a - b));
      expect(L.atm).toBeGreaterThan(L.go);
      expect(L.there).toBeGreaterThan(L.atm);
      expect(L.there).toBeLessThan(TILL);
      expect(stayAt(L.then, v, L.go - 120)).toMatchObject({ k: 'in', unit: V.home });
      expect(locate(L.then, v, L.off.t).b).toBe(-1);
      expect(stayAt(L.then, v, L.there + 600)).toMatchObject({ k: 'in', unit: L.host.home });
      // The recordings of it can be followed from the crossings to the door.
      const way = onTape(L.then, eyes(L.then, -1), v, L.go - 60, L.there + 60);
      expect(way.filter((x) => x.eye.cross && x.face).length).toBeGreaterThanOrEqual(2);
      expect(way.some((x) => x.into === L.b.id)).toBe(true);
      for (const id of [...L.heard, ...L.saw]) expect([V.id, L.host.id, L.asker.id]).not.toContain(id);

      // Tonight: he and his friend at the friend's, whoever asks at the station.
      for (const at of [k.call, k.call + 3 * 3600, 29 * 3600]) {
        expect(stayAt(city, V, at)).toMatchObject({ unit: L.unit.id });
        expect(stayAt(city, L.host, at)).toMatchObject({ unit: L.unit.id });
        expect(city.buildings[(stayAt(city, L.asker, at) as { b: number }).b].kind).toBe('police');
      }

      // His home and his bank tell of the same evening; nothing there names his friend.
      const got = things(k, city), said = JSON.stringify(got.spots.map((s) => s.items.map((i) => i.ev?.key)));
      expect(said).toContain('paper:why');
      expect(got.phone).toBeNull();
      expect(got.spots.some((s) => s.items.some((i) => i.art === 'wallet'))).toBe(false);
      const cash = got.bank.statement.filter((x) => x.what.startsWith('Снятие наличных · банкомат') && x.time === hhmm(L.atm));
      expect(cash.map((x) => x.sum)).toEqual([-L.sum]);
      expect(got.bank.balance).toBe(L.rest);
      for (const text of [whyHeard(k), whySays(city, k), JSON.stringify(got.spots)]) { expect(text).not.toMatch(/undefined|null null|NaN/); expect(text).not.toContain(L.host.name); }

      // Made twice, it is the same.
      back();
      const again = dealCase(city, n, { frame: 'lost', then: () => town(seed, 5 - AGO) })!;
      expect([again.victim.id, again.lost!.host.id, again.lost!.go, again.lost!.atm, again.call]).toEqual([V.id, L.host.id, L.go, L.atm, k.call]);
      back();
    });
  });
}

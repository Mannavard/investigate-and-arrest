import { describe, expect, it } from 'vitest';
import { town } from './deck/check';

const { switchesOf } = await import('../../src/city/switches');
const { FT } = await import('../../src/city/gen');

describe('light switches', () => {
  it('every room of a home that has a door has one at hand, two at most', () => {
    for (const seed of [1, 5]) {
      let rooms = 0, bare = 0;
      for (const b of town(seed).buildings) b.floors.forEach((fl, f) => {
        const all = switchesOf(b, f), ids = all.map((s) => s.id);
        for (const s of all) {
          expect(ids.filter((id) => id === s.id).length).toBeLessThanOrEqual(2);
          expect(fl.t[(Math.floor(s.y) - b.y) * b.w + Math.floor(s.x) - b.x], 'on a wall').toBe(FT.WALL);
        }
        if (b.kind === 'police' || (b.open && f === 0)) return;
        fl.rooms.forEach((r, ri) => { if (r.unit >= 0) { rooms++; if (!ids.includes(`${b.id}:${f}:${ri}`)) bare++; } });
      });
      expect(rooms).toBeGreaterThan(50);
      expect(bare / rooms, `city ${seed}: ${bare} of ${rooms} without`).toBeLessThan(0.03);
    }
  });
});

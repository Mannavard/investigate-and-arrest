import { describe, expect, it } from 'vitest';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, clearOfThin } = await import('../../src/city/gen');

describe('thin furniture', () => {
  it('a radiator stops the detective at its ribs, not a whole tile from the wall', () => {
    const city = generateCity(1795840714);
    let n = 0;
    for (const b of city.buildings) b.floors.forEach((fl, f) => {
      for (const q of fl.furn) {
        if (q.kind !== 'radiator') continue;
        n++;
        // d: tiles out from the wall it hangs on.
        const at = (d: number): [number, number] => q.side === 'N' ? [q.x + 0.5, q.y + d] : q.side === 'S' ? [q.x + 0.5, q.y + q.h - d]
          : q.side === 'W' ? [q.x + d, q.y + 0.5] : [q.x + q.w - d, q.y + 0.5];
        expect(clearOfThin(b, f, ...at(0.2))).toBe(false);
        expect(clearOfThin(b, f, ...at(0.5))).toBe(true);
      }
    });
    expect(n).toBeGreaterThan(0);
  });
});

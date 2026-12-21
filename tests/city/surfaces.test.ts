import { describe, expect, it } from 'vitest';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { things, SURFACES, footprint } = await import('../../src/city/devices');

describe('scene furniture close-ups', () => {
  it('the flat offers its kitchen, bathroom and bedroom pieces, and things lie inside each picture', () => {
    const city = generateCity(7);
    const kinds = new Map<string, number>();
    const used = new Map<string, number>();
    let cases = 0;
    for (let n = 1; n <= 30; n++) {
      const k = makeCase(city, n);
      if (!k) continue;
      cases++;
      for (const s of k.surfaces) kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1);
      for (const sp of things(k, city).spots) {
        used.set(sp.surf, (used.get(sp.surf) ?? 0) + sp.items.length);
        if (sp.surf === 'shelf') continue;
        const A = SURFACES[sp.surf].area;
        const [x0, y0, x1, y1] = sp.flip ? [256 - A[2], A[1], 256 - A[0], A[3]] : A;
        for (const it of sp.items) {
          if (it.inside) continue;
          const [w, h] = footprint(it.art, it.k, it.rot);
          expect(it.x >= x0 && it.y >= y0 && it.x + w <= x1 && it.y + h <= y1, `${it.name} on ${sp.surf}`).toBe(true);
        }
      }
    }
    console.info(JSON.stringify({ cases, kinds: Object.fromEntries(kinds), items: Object.fromEntries(used) }));
    expect(cases).toBeGreaterThan(5);
    for (const s of ['stove', 'sink', 'fridge', 'bed', 'toilet', 'basin']) expect(kinds.get(s) ?? 0, s).toBeGreaterThan(0);
  });

  it('a nightstand stands by its bed\'s head, against the same wall, mirrored when the bed is on its right', () => {
    const city = generateCity(7);
    let n = 0;
    for (const b of city.buildings) for (const fl of b.floors ?? []) {
      const beds = fl.furn.filter((f) => f.kind === 'bed');
      for (const ns of fl.furn.filter((f) => f.kind === 'nightstand')) {
        n++;
        const bed = beds.find((d) => d.side === ns.side && (
          d.side === 'N' || d.side === 'S'
            ? ns.y === (d.side === 'N' ? d.y : d.y + d.h - 1) && (ns.x === d.x - 1 || ns.x === d.x + d.w)
            : ns.x === (d.side === 'W' ? d.x : d.x + d.w - 1) && (ns.y === d.y - 1 || ns.y === d.y + d.h)));
        expect(bed, `nightstand at ${ns.x},${ns.y} in ${b.id}`).toBeDefined();
        const right = bed!.side === 'N' ? ns.x > bed!.x : bed!.side === 'S' ? ns.x < bed!.x : bed!.side === 'W' ? ns.y < bed!.y : ns.y > bed!.y;
        expect(!!ns.flip).toBe(!right);
      }
    }
    expect(n).toBeGreaterThan(10);
  });
});

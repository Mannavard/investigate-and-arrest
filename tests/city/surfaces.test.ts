import { describe, expect, it } from 'vitest';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../lab/city/gen');
const { makeCase } = await import('../../lab/city/case');
const { things, SURFACES, SIZE } = await import('../../lab/city/devices');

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
        const [x0, y0, x1, y1] = SURFACES[sp.surf].area;
        for (const it of sp.items) {
          const [w, h] = SIZE[it.art];
          expect(it.x >= x0 && it.y >= y0 && it.x + w <= x1 && it.y + h <= y1, `${it.name} on ${sp.surf}`).toBe(true);
        }
      }
    }
    console.info(JSON.stringify({ cases, kinds: Object.fromEntries(kinds), items: Object.fromEntries(used) }));
    expect(cases).toBeGreaterThan(5);
    for (const s of ['stove', 'sink', 'fridge', 'bed', 'toilet', 'basin']) expect(kinds.get(s) ?? 0, s).toBeGreaterThan(0);
  });
});

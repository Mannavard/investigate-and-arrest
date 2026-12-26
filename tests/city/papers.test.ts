import { expect, test } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { things } = await import('../../src/city/devices');

test('a word of every suspect lies somewhere at the scene: on a piece of furniture, on the floor, in the phone or in the computer', () => {
  for (const seed of [11, 42]) {
    const city = generateCity(seed);
    for (let n = 1; n <= 8; n++) {
      const k = makeCase(city, n);
      if (!k) continue;
      const t = things(k, city);
      const all = [...t.spots.flatMap((s) => s.items).map((i) => i.ev), ...(t.pc ? [...t.pc.files, ...t.pc.mail].map((x) => x.ev) : []), ...(t.phone?.chats.flatMap((c) => c.ev ?? []) ?? [])];
      const about = new Set(all.flatMap((e) => e?.tags ?? []).filter((x) => x.cat === 'motive').map((x) => x.about));
      for (const s of k.suspects) expect(about.has(s.p.id), `seed ${seed}, case ${n}: ${s.p.name}, ${s.motive}`).toBe(true);
    }
  }
});

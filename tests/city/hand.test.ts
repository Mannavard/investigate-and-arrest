import { describe, expect, it } from 'vitest';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });

(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { makeCase, nearScene, tellsApart } = await import('../../src/city/case');
const { WEAPON, goneWeapon, touches, woundOf } = await import('../../src/city/hand');
const { armed } = await import('../../src/city/danger');
const { latents } = await import('../../src/city/prints');

const made = [3, 11, 42, 77].flatMap((seed) => {
  const city = generateCity(seed);
  return [2, 3, 4, 5, 6, 7].flatMap((n) => { const p = city.people.map((q) => [q.stays, q.segs, q.links] as const), k = makeCase(city, n), l = k && latents(k, city), near = k && nearScene(city, k.b, k.tk);
    const apart = k ? k.suspects.filter((s) => !s.killer).map((s) => tellsApart(city, k.killer, s.p, { near: near!, saw: k.saw.size > 0, stranger: k.stranger, hand: k.hand }).length) : [];
    city.people.forEach((q, i) => { [q.stays, q.segs, q.links] = p[i]; }); return k ? [{ city, k, l: l!, apart }] : []; });
});

describe('the killer’s hand', () => {
  it('leaves at least two things that show his touch, and every one of them is there to be found', () => {
    expect(made.length).toBeGreaterThan(20);
    for (const { k } of made) {
      const h = k.hand, has = (kind: string) => k.clues.some((c) => c.kind === kind);
      expect(touches(h).length, `${k.n}`).toBeGreaterThanOrEqual(2);
      expect(has('weapon')).toBe(h.way === 'house' || h.way === 'cord');
      expect(has('casing')).toBe(h.way === 'gun');
      expect(has('cups')).toBe(h.guest === 'cups');
      expect(has('print')).toBe(h.print);
      expect(has('torn')).toBe(!!h.torn);
      expect(k.cause).toBe(WEAPON[h.weapon].cause);
      // What is not there is spoken of: at the scene, and at the autopsy.
      expect(!!goneWeapon(h)).toBe(!has('weapon'));
      expect(!!woundOf(h)).toBe(!has('weapon'));
      for (const c of k.clues) if (c.takeable) expect(c.lab?.text, c.kind).toBeTruthy();
      for (const t of k.heard.values()) expect(t).not.toContain('{');
    }
  });
  it('one of them at least holds in court by itself: a shoe alone does not', () => {
    for (const { k } of made) expect(touches(k.hand).some((t) => t !== 'print'), `${k.n}`).toBe(true);
  });
  it('each innocent can be told from him', () => { for (const { apart } of made) for (const a of apart) expect(a).toBeGreaterThan(0); });
  it('only one who has a gun shoots', () => { for (const { city, k } of made) if (k.hand.way === 'gun') expect(armed(city, k.killer, k.n)).toBe(true); });
  it('gloves and a wiped flat leave none of his prints on the door', () => {
    for (const { k, l } of made) if (k.hand.gloves || k.hand.wiped) expect(l.some((p) => p.pid === k.killer.id && p.view === 'door')).toBe(false);
  });
  it('the first case, and one of an old save, are as they were', () => {
    for (const [n, plain] of [[1, undefined], [5, true]] as const) {
      const k = makeCase(generateCity(11), n, null, [], plain)!;
      expect(k.clues.map((c) => c.kind)).toEqual(['patrol', 'body', 'door', 'weapon', 'cups']);
      expect(['кухонный нож', 'бронзовая статуэтка']).toContain(k.weapon);
    }
  });
});

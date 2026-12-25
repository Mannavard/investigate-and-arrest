import { describe, expect, it } from 'vitest';

// The lab reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity, dressed, faceAt } = await import('../../src/city/gen');
const { WEAR, WEARS, WEAR_RE, fibreColour, inWear, underFor, wearAfar, wearFor, wearName, wearOf } = await import('../../src/city/wear');
const { spansOf } = await import('../../src/city/facts');
const { default: manifest } = await import('../../src/render/portrait/manifest.json');

const city = generateCity(42);
const own = city.people.filter((p) => p.gang === undefined);

describe('what people wear', () => {
  // The town is built in the snow (the default season).
  it('in the snow everyone is out in something warm, a coat is still rare, and inside all the light things are met', () => {
    const warm = ['bomber', 'parka', 'puffer', 'coat'];
    for (const p of city.people) expect(warm, p.name).toContain(p.genome.clothes);
    expect(own.filter((p) => p.genome.clothes === 'coat').length / own.length).toBeLessThan(0.2);
    for (const w of ['hoodie', 'zip', 'flannel', 'cardigan']) expect(own.filter((p) => p.under === w).length / own.length, w).toBeGreaterThan(0.1);
    const p = own.find((x) => !x.work)!;
    expect(faceAt(p, 0, true).clothes).toBe(p.under);
    expect(faceAt(p, 0).clothes).toBe(p.genome.clothes);
  });
  it('without snow a coat is a rare thing, every garment is met, and nothing is taken off inside', () => {
    const worn = own.map((p) => wearFor(42, p.id, p.age, p.hat, p.genome.cloth, false));
    own.forEach((p, i) => { if (p.hat === 'hood') expect(WEAR[worn[i]].hood).toBe(true); });
    expect(underFor(42, 1, 30, false)).toBeUndefined();
    const share = (w: string) => worn.filter((x) => x === w).length / own.length;
    expect(share('coat')).toBeLessThan(0.17);
    for (const w of WEARS) expect(share(w), w).toBeGreaterThan(0.03);
  });
  it('the name says what the portrait shows, and a hood is up only on a garment that has one', () => {
    for (const p of city.people) {
      expect(p.coatName.split(' ').slice(1).join(' ')).toBe(wearOf(p).name);
      if (dressed(p).hat === 'hood') expect(wearOf(p).hood, `${p.name}: ${p.coatName}`).toBe(true);
    }
  });
  it('a gang wears its own jacket', () => {
    for (const g of city.gangs) for (const id of g.members) expect(city.people[id].genome.clothes).toBe('bomber');
  });
  it('every garment is drawn on every body', () => {
    const names = JSON.stringify(manifest);
    for (const b of 'mfs') for (const w of WEARS) expect(names).toContain(`"cloth_${b}_${w}"`);
  });
  it('the words agree, and each is lit whole as a sign', () => {
    const p = (w: (typeof WEARS)[number], c: number) => ({ ...own[0], coatName: wearName(w, c), genome: { ...own[0].genome, clothes: w } });
    expect(WEARS.map((w) => inWear(p(w, 0)))).toEqual(['в синем худи', 'в синей толстовке', 'в синем бомбере', 'в синей джинсовке', 'в синей парке', 'в синем пуховике', 'в синей рубашке в клетку', 'в синем кардигане', 'в синем пальто']);
    expect(inWear(p('hoodie', 1))).toBe('в бордовом худи');
    expect([fibreColour(p('zip', 0)), fibreColour(p('puffer', 4)), fibreColour(p('coat', 3))]).toEqual(['синие', 'чёрные', 'серо-бежевые']);
    for (const g of city.gangs) expect(inWear(city.people[g.members[0]])).toMatch(/^в \S+(ом|ем) бомбере$/);
    const lit = (t: string) => spansOf(city, t, { src: '', who: () => undefined as never, victim: own[0], b: 0 }).filter((s) => s.fact.kind === 'look').map((s) => t.slice(s.a, s.b));
    const all = new RegExp(`^${WEAR_RE}$`, 'u');
    for (const w of WEARS) for (let c = 0; c < 9; c++) for (const t of [wearName(w, c), inWear(p(w, c)).slice(2), wearAfar(p(w, c)).slice(2)]) {
      expect(t).toMatch(all);
      expect(lit(`Мимо прошёл мужчина — в ${t}, без шапки.`)[0]).toBe(t);
    }
    expect(lit('Гулял в городском парке.')).toEqual([]);
    expect(WEAR.coat.cloth).toBe('wool');
  });
});

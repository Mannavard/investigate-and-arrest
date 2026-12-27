import { describe, expect, it } from 'vitest';
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } });
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { GEN, buildCity } = await import('../../src/city/world');
const { YEAR, bornPast, freeEvenings, pastOf, sortOf, tieOf, trystAt } = await import('../../src/city/past');
const { pastLines } = await import('../../src/city/pasttext');
const { armed } = await import('../../src/city/danger');
type City = ReturnType<typeof generateCity>;
type Person = City['people'][number];

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const born = SEEDS.map((s) => generateCity(s));
const fresh = (seed: number) => ({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] });
const adultsOf = (city: City) => city.people.slice(0, city.base).filter((p) => p.resident && p.home !== null && p.age >= 18);
const cityOf = (city: City, p: Person) => `${city.seed}: ${p.id} ${p.name}`;
const spouse = (p: Person) => p.links.find((l) => sortOf(l.kind) === 'spouse')?.to;

/** What must be so in any city on any day. */
function sound(city: City) {
  for (const p of adultsOf(city)) {
    const h = pastOf(city, p), at = cityOf(city, p);
    expect(h.ties.length, at).toBe(p.links.length);
    for (const t of h.ties) {
      const q = city.people[t.to], back = tieOf(city, q, p.id)!;
      expect(back, `${at} → ${q.name}`).toBeTruthy();
      expect([back.met, back.turn, back.sort]).toEqual([t.met, t.turn, t.sort]);
      expect(t.sort).toBe(sortOf(t.kind));
      expect(!!t.turn, `${at} ${t.kind}`).toBe(['quarrel', 'debt', 'ex'].includes(t.sort));
      expect(t.met.day, at).toBeLessThanOrEqual(city.day);
      if (t.turn) expect(t.turn.day, at).toBeGreaterThanOrEqual(t.met.day);
      // Nobody was married, lent to or worked with as a child; at school one is, and in a house one grows up.
      const years = (city.day - t.met.day) / YEAR, young = Math.min(p.age, q.age);
      if (t.met.how !== 'kin') expect(young - years, `${at} ${t.kind} ${t.met.how}`).toBeGreaterThanOrEqual(t.met.how === 'house' ? 0 : t.met.how === 'school' ? 6 : 17);
    }
    // One marriage after another.
    const wed = h.ties.find((t) => t.sort === 'spouse');
    if (wed) for (const x of h.ties) if (x.sort === 'ex') expect(wed.met.day, at).toBeGreaterThanOrEqual(x.turn!.day);
    const live = h.affairs.filter((a) => a.until === undefined);
    // One secret at a time.
    expect(live.filter((a) => !/любовни/.test(p.links.find((l) => l.to === a.other)?.kind ?? '')).length, at).toBeLessThanOrEqual(1);
    for (const a of live) {
      const o = city.people[a.other];
      expect(pastOf(city, o).affairs.some((x) => x.other === p.id && x.until === undefined && x.since === a.since), at).toBe(true);
      expect(o.gone, at).toBeUndefined();
      expect(o.id, at).not.toBe(spouse(p));
      expect(['child', 'heir', 'quarrel', 'gang'], at).not.toContain(sortOf(p.links.find((l) => l.to === o.id)?.kind ?? ''));
    }
    // A tie that says so is an affair, and an open one.
    for (const l of p.links) if (/любовни/.test(l.kind) && !city.people[l.to].gone) expect(live.some((a) => a.other === l.to), `${at} ${l.kind}`).toBe(true);
    for (const s of h.sides) {
      expect(city.buildings[s.b], at).toBeTruthy();
      if (s.until === undefined && s.kind !== 'cards') { expect(freeEvenings(p.job), at).toBe(true); expect(s.b, at).not.toBe(p.job?.b); }
    }
    for (const o of h.old) expect(p.age + (o.day - city.day) / YEAR, at).toBeGreaterThanOrEqual(17);
    for (const line of pastLines(city, p)) expect(line, at).not.toMatch(/undefined|NaN|null/);
  }
}

describe('a history of one’s own', () => {
  it('argues neither with the ties nor with itself, and is the same from both sides', () => { for (const c of born) sound(c); });

  it('a new city’s affairs are secret and have a place to go to', () => {
    for (const c of born) for (const a of c.past.affairs) {
      expect(pastOf(c, c.people[a.a]).affairs[0].hidden, `${c.seed}`).toContain(spouse(c.people[a.a]));
      expect(trystAt(c, a), `${c.seed}`).toBe(c.people[a.b].home);
      expect(a.since).toBeGreaterThanOrEqual(tieOf(c, c.people[a.a], spouse(c.people[a.a])!)!.met.day);
      const met = tieOf(c, c.people[a.a], a.b);
      if (met) expect(a.since).toBeGreaterThanOrEqual(met.met.day);
    }
  });

  it('a good part of the grown-ups have something: an affair, cards or work on the side, an old matter', () => {
    const n = { all: 0, affair: 0, cards: 0, job: 0, old: 0, mistake: 0, need: 0 };
    for (const c of born) {
      const here = { affair: 0, cards: 0, job: 0, old: 0 };
      for (const p of adultsOf(c)) {
        const h = pastOf(c, p);
        n.all++;
        if (h.affairs.length) here.affair++;
        if (h.sides.some((s) => s.kind === 'cards')) here.cards++; else if (h.sides.length) here.job++;
        if (h.old.length) here.old++;
        if (h.old.some((o) => o.what === 'mistake')) n.mistake++;
        if (h.need.level) n.need++;
      }
      for (const k of ['affair', 'cards', 'job', 'old'] as const) { expect(here[k], `${c.seed} ${k}`).toBeGreaterThan(1); n[k] += here[k]; }
    }
    const part = (x: number) => x / n.all;
    expect(part(n.affair)).toBeGreaterThan(0.05); expect(part(n.affair)).toBeLessThan(0.2);
    expect(part(n.cards + n.job)).toBeGreaterThan(0.08); expect(part(n.cards + n.job)).toBeLessThan(0.3);
    expect(part(n.old)).toBeGreaterThan(0.08); expect(part(n.old)).toBeLessThan(0.3);
    expect(part(n.mistake)).toBeGreaterThan(0.02);
    expect(part(n.need)).toBeLessThan(0.6);
  });

  it('comes from the character: gamblers play (but not in the bar they work in), the loyal have no affairs, a licence is not for the convicted', () => {
    const loyal: number[] = [], rest: number[] = [];
    for (const c of born) for (const p of adultsOf(c)) {
      const h = pastOf(c, p);
      if (p.traits.vice === 'gamble' && p.age >= 20 && c.buildings.some((b) => b.kind === 'bar' && b.id !== p.job?.b)) expect(h.sides.some((s) => s.kind === 'cards'), cityOf(c, p)).toBe(true);
      if (armed(c, p, 2) && p.gang === undefined) for (const o of h.old) expect(['cleared', 'dropped'], cityOf(c, p)).toContain(o.end);
      if (spouse(p) !== undefined) (h.affairs.length ? rest : loyal).push(p.traits.loyal);
    }
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean(loyal) - mean(rest)).toBeGreaterThan(0.15);
  });

  it('changes nothing in the people', () => {
    const c = generateCity(5), was = JSON.stringify(c.people.slice(0, c.base));
    bornPast(c);
    expect(JSON.stringify(c.people.slice(0, c.base))).toBe(was);
  });
});

describe('the days carry it on', () => {
  const lived = SEEDS.slice(0, 8).map((s) => { const w = fresh(s); return { w, city: buildCity(w, 150) }; });

  it('it stays sound after five months', () => { for (const { city } of lived) sound(city); });

  it('a new affair, loan, divorce or arrest goes into it, with its day', () => {
    const seen = new Set<string>();
    for (const { w, city } of lived) {
      const last = new Map<string, (typeof w.events)[number]>();
      for (const e of w.events as import('../../src/city/world').Ev[]) {
        if (e.k === 'tie') last.set([e.a, e.b].sort((x, y) => x - y).join('-'), e as never);
        if (e.k === 'jail' && !city.people[e.p].town) { seen.add('jail'); expect(pastOf(city, city.people[e.p]).old.some((o) => o.day === e.day)).toBe(true); }
      }
      for (const e of last.values() as Iterable<Extract<import('../../src/city/world').Ev, { k: 'tie' }>>) {
        const p = city.people[e.a], t = tieOf(city, p, e.b)!;
        if (t.turn) { seen.add(t.sort); expect(t.turn.day, `${city.seed} ${p.name}`).toBe(e.day); }
        if (t.sort === 'lovers') { seen.add('lovers'); expect(pastOf(city, p).affairs.some((a) => a.other === e.b)).toBe(true); }
      }
    }
    for (const k of ['quarrel', 'debt', 'lovers', 'ex', 'jail']) expect(seen).toContain(k);
  });

  it('read back from a save it is the same as lived', () => {
    for (const { w, city } of lived) {
      const again = buildCity(JSON.parse(JSON.stringify(w)), 150);
      expect(again.past).toEqual(city.past);
      for (const p of adultsOf(city)) expect(pastLines(again, again.people[p.id])).toEqual(pastLines(city, p));
    }
  });
});

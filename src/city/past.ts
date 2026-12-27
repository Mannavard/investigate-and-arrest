/**
 * What is in his life: the one place that answers it. Every resident has a history from the city's birth — where
 * his ties come from, an affair, cards or work on the side and where, an old police matter, a need of money. It
 * follows from his character and the ties he has, never argues with them, and the days (life.ts) carry it on: a
 * new affair or a new debt goes into the same history (`turnPast`, called for every event of the log).
 *
 * Nothing here changes the people, their ties or their evenings, and all the dice are its own: a city built before
 * there were histories gets one that fits what it already has. Whoever talks, lies or leaves traces only reads it
 * (`pastOf`); how it is put into words is pasttext.ts.
 */
import { Rng } from '../core/rng';
import { armed } from './danger';
import type { City, Person } from './gen';
import type { Ev } from './world';

export const YEAR = 365;

/** What two people are to each other, whichever of them is asked. */
export type Sort = 'spouse' | 'child' | 'heir' | 'ex' | 'lovers' | 'quarrel' | 'debt' | 'partner' | 'gang' | 'bar' | 'flat' | 'near' | 'work' | 'friend';
/** How they came to know each other. */
export type Met = 'kin' | 'love' | 'school' | 'study' | 'work' | 'house' | 'flat' | 'bar' | 'dogs' | 'street' | 'business' | 'people';
/** What a quarrel is about, what a loan was for, what a marriage ended of. */
export type Why = 'noise' | 'leak' | 'dog' | 'work' | 'drunk' | 'gang' | 'affair' | 'talk' | 'thing' | 'unpaid'
  | 'cards' | 'rent' | 'doctor' | 'shop' | 'car' | 'repair' | 'drugs' | 'temper' | 'apart' | 'drink';

/** Days are the city's: 0 is the first night of the game, what was before it is below zero. */
export interface Tie {
  sort: Sort;
  met: { day: number; how: Met };
  /** What came of it later: the quarrel, the loan, the divorce. */
  turn?: { day: number; why: Why };
}
export interface Affair {
  a: number; b: number; since: number; how: Met;
  /** Over since. */
  until?: number;
  /** The husband or the wife knows since. */
  known?: number;
}
export type SideKind = 'cards' | 'loader' | 'dishes' | 'cleaner' | 'ironing';
/** Where his free evenings go, and nobody is told: cards, or work on the side. `b`: the building. */
export interface Side { kind: SideKind; b: number; since: number; until?: number }
export type OldWhat = 'fight' | 'theft' | 'fraud' | 'drugs' | 'robbery' | 'murder' | 'mistake';
/** An old matter with the police. `mistake`: he was held for what someone else had done. */
export interface Old { day: number; what: OldWhat; end: 'cleared' | 'dropped' | 'fine' | 'probation' | 'term' }
export type NeedWhy = 'jobless' | 'cards' | 'debt' | 'shop' | 'divorce' | 'creditors' | 'habit' | 'means';

/** The city's histories. Kept as facts between people, so what is so for him is so for her. */
export interface PastBook {
  ties: Map<string, Tie>;
  affairs: Affair[];
  sides: Map<number, Side[]>;
  old: Map<number, Old[]>;
  /** Living in his present home since. */
  moved: Map<number, number>;
}
export interface Past {
  moved: number | null;
  ties: (Tie & { to: number; kind: string })[];
  /** The newest first. `other`: with whom; `hidden`: from whom of the two homes it is a secret. */
  affairs: (Affair & { other: number; hidden: number[] })[];
  sides: Side[];
  old: Old[];
  /** 0: gets by; 3: ready for much. */
  need: { level: 0 | 1 | 2 | 3; why: NeedWhy[] };
}

export const emptyPast = (): PastBook => ({ ties: new Map(), affairs: [], sides: new Map(), old: new Map(), moved: new Map() });

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const pairDice = (city: City, a: number, b: number, salt: number) => new Rng(`past ${city.seed} ${key(a, b)} ${salt}`);
const dice = (city: City, p: Person, what: string) => new Rng(`past ${city.seed} ${p.id} ${what}`);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const SPOUSE = /^(муж|жена)$/;
const WAS_SPOUSE = /^(муж|жена|бывший муж|бывшая жена)$/;
/** Whom an affair can begin with. */
const FREE_TIE = /^(коллега|сосед|соседка|друг|подруга|постоянный клиент|постоянная клиентка|бармен|барменша)(,|$)/;

export function sortOf(kind: string): Sort {
  if (SPOUSE.test(kind)) return 'spouse';
  if (/^(сын|дочь|отец|мать)$/.test(kind)) return 'child';
  if (/^(племянни|дядя|тётя)/.test(kind)) return 'heir';
  if (/^бывш/.test(kind)) return 'ex';
  if (/любовни/.test(kind)) return 'lovers';
  if (kind === 'в ссоре') return 'quarrel';
  if (/долг|должни|одолжил/.test(kind)) return 'debt';
  if (/компаньон/.test(kind)) return 'partner';
  if (/главарь|его людей/.test(kind)) return 'gang';
  if (/бармен|клиент/.test(kind)) return 'bar';
  if (/по квартире/.test(kind)) return 'flat';
  if (/сосед/.test(kind)) return 'near';
  if (/коллега/.test(kind)) return 'work';
  return 'friend';
}
/** Is `p` the one who owes, by his own word for the other. */
export const owes = (kind: string) => /^(дала? в долг|одолжила? денег)$/.test(kind);

// ---- born with the city --------------------------------------------------------------------------------

export function bornPast(city: City): void {
  const book = (city.past = emptyPast());
  const R = city.people.slice(0, city.base).filter((p) => p.resident && p.home !== null);
  const adults = R.filter((p) => p.age >= 18);
  // Cards and work on the side come first: a loan may have been for them.
  for (const p of adults) { const s = bornSide(city, p); if (s) book.sides.set(p.id, [s]); }
  // Marriages next, the ended ones before the living ones: how long a home has stood goes by them.
  const of = (sorts: Sort[]) => { for (const p of R) for (const l of p.links) { const q = city.people[l.to]; if (q && sorts.includes(sortOf(l.kind)) && !book.ties.has(key(p.id, q.id))) book.ties.set(key(p.id, q.id), bornTie(city, p, q, l.kind)); } };
  of(['ex']); of(['spouse']);
  for (const u of city.units) {
    const ms = u.residents.map((id) => city.people[id]).filter((p) => p.age >= 18);
    if (!ms.length) continue;
    // Two of them live here since they have been together; children do not count: they came with their parents.
    const parents = ms.filter((p) => !p.links.some((l) => /^(отец|мать)$/.test(l.kind)));
    const wed = parents.flatMap((p) => p.links.filter((l) => SPOUSE.test(l.kind)).map((l) => -book.ties.get(key(p.id, l.to))!.met.day));
    const most = Math.min(25 * YEAR, ...parents.map((p) => Math.max(0.4, p.age - 18) * YEAR), ...wed);
    const since = -Math.round(most * (0.25 + 0.75 * new Rng(`past ${city.seed} home ${u.id}`).next()));
    // One who grew up here has been here since he was born.
    for (const p of ms) book.moved.set(p.id, Math.max(since, -p.age * YEAR));
  }
  of(['child', 'heir', 'lovers', 'quarrel', 'debt', 'partner', 'gang', 'bar', 'flat', 'near', 'work', 'friend']);
  bornAffairs(city, adults);
  for (const p of adults) { const o = bornOld(city, p); if (o) book.old.set(p.id, [o]); }
}

/** Where a tie comes from: read out of the two of them, the same every time it is asked. */
function bornTie(city: City, p: Person, q: Person, kind: string): Tie {
  const [a, b] = p.id < q.id ? [p, q] : [q, p], r = pairDice(city, a.id, b.id, 1), sort = sortOf(kind), book = city.past;
  const young = Math.min(a.age, b.age), grown = Math.max(0.4, young - 18);
  const back = (years: number) => -Math.max(20, Math.round(years * YEAR));
  /** So long ago as both were of age, and no longer than `most` years. */
  const some = (most: number) => back(Math.min(grown, most) * (0.12 + 0.85 * r.next()));
  const endOf = (x: Person) => Math.min(...x.links.map((l) => (/^бывш/.test(l.kind) ? book.ties.get(key(x.id, l.to))?.turn?.day : undefined)).map((d) => (d === undefined ? Infinity : -d)));
  switch (sort) {
    case 'child': return { sort, met: { day: back(young), how: 'kin' } };
    case 'heir': return { sort, met: { day: back(young), how: 'kin' } };
    case 'ex': {
      const day = back(Math.max(0.3, Math.min(grown - 1, 12) * (0.25 + 0.75 * r.next())));
      return { sort, met: { day: Math.max(back(grown), day - Math.round((1 + 6 * r.next()) * YEAR)), how: 'love' }, turn: { day, why: whyEnded(city, a, b, r) } };
    }
    case 'spouse': {
      // After whoever either of them was married to before; about when the child was born, if there is one.
      const child = Math.max(0, ...a.links.filter((l) => /^(сын|дочь)$/.test(l.kind)).map((l) => city.people[l.to].age));
      const most = Math.min(grown, (Math.min(endOf(a), endOf(b)) / YEAR) * 0.9);
      return { sort, met: { day: back(child ? Math.min(most, child + r.int(0, 3)) : most * (0.2 + 0.75 * r.next())), how: 'love' } };
    }
  }
  const met = meeting(city, a, b, sort, r, some);
  if (sort !== 'quarrel' && sort !== 'debt') return { sort, met };
  const why = sort === 'debt' ? whyLent(city, owes(kind) ? p : q, r, (owes(kind) ? p : q).status) : whyFell(city, a, b, met.how, r);
  return { sort, met, turn: { day: Math.max(met.day + 5, -r.int(12, sort === 'debt' ? 200 : 400)), why } };
}

const sameHouse = (city: City, a: Person, b: Person) => a.home !== null && b.home !== null && city.units[a.home].b === city.units[b.home].b;
const sameWork = (a: Person, b: Person) => !!a.job && !!b.job && a.job.where === b.job.where;

function meeting(city: City, a: Person, b: Person, sort: Sort, r: Rng, some: (most: number) => number): Tie['met'] {
  const book = city.past;
  // In one house: since the later of the two moved in.
  const neighbours = () => ({ day: Math.max(book.moved.get(a.id) ?? -YEAR, book.moved.get(b.id) ?? -YEAR), how: 'house' as const });
  if (sort === 'flat') return { ...neighbours(), how: 'flat' };
  if (sort === 'near') return neighbours();
  if (sort === 'gang') return { day: some(8), how: 'street' };
  if (sort === 'bar') return { day: some(6), how: 'bar' };
  if (sort === 'partner') return { day: some(10), how: 'business' };
  if (sort === 'work') return { day: some(a.status === 'студент' && b.status === 'студент' ? 3 : 12), how: a.status === 'студент' && b.status === 'студент' ? 'study' : 'work' };
  // Friends, and those who have fallen out or lent: by what they have in common.
  if (a.home !== null && a.home === b.home) return { ...neighbours(), how: 'flat' };
  if (sameHouse(city, a, b)) return neighbours();
  if (sameWork(a, b)) return a.status === 'студент' ? { day: some(3), how: 'study' } : { day: some(12), how: 'work' };
  if (a.gang !== undefined && b.gang !== undefined) return { day: some(6), how: 'street' };
  if (a.haunt !== undefined && a.haunt === b.haunt) return { day: some(8), how: 'bar' };
  if (Math.abs(a.age - b.age) <= 1 && r.chance(0.6)) return { day: -Math.round((Math.min(a.age, b.age) - r.int(7, 14)) * YEAR), how: 'school' };
  if (a.dog && b.dog) return { day: some(5), how: 'dogs' };
  return { day: some(15), how: 'people' };
}

function whyFell(city: City, a: Person, b: Person, how: Met, r: Rng): Why {
  if (a.gang !== undefined && b.gang !== undefined && a.gang !== b.gang) return 'gang';
  if (how === 'work') return 'work';
  if (how === 'house' || how === 'flat') return r.pick<Why>([...(a.dog || b.dog ? ['dog' as const] : []), 'noise', 'leak', 'noise']);
  if (a.traits.vice === 'drink' || b.traits.vice === 'drink' || how === 'bar') return 'drunk';
  return r.pick<Why>(['talk', 'thing', 'unpaid', 'talk']);
}
/** What he borrowed for. `status`: left out when asked by an event, he may have lost his job later the same day. */
function whyLent(city: City, p: Person, r: Rng, status?: Person['status']): Why {
  if (cards(city, p)) return 'cards';
  if (p.traits.vice === 'drugs') return 'drugs';
  if (p.links.some((l) => sortOf(l.kind) === 'partner')) return 'shop';
  if (status === 'безработный' || status === 'студент') return 'rent';
  if (p.age >= 60) return 'doctor';
  return p.traits.greed > 0.55 ? 'car' : r.pick<Why>(['repair', 'doctor', 'car', ...(status ? [] : ['rent' as const])]);
}
function whyEnded(city: City, a: Person, b: Person, r: Rng): Why {
  const T = [a.traits, b.traits];
  if (T.some((t) => t.vice === 'drink')) return 'drink';
  if (cards(city, a) || cards(city, b)) return 'cards';
  if (T.some((t) => t.loyal < 0.45)) return 'affair';
  return T.some((t) => t.temper > 0.6) ? 'temper' : r.pick<Why>(['apart', 'apart', 'temper']);
}
const cards = (city: City, p: Person) => !!city.past.sides.get(p.id)?.some((s) => s.kind === 'cards' && s.until === undefined);

const LAW = ['police', 'prison', 'court'];
const servesLaw = (city: City, p: Person) => !!p.job && p.job.b !== null && LAW.includes(city.buildings[p.job.b].kind);
/** Work on the side is of an evening, nine to one: the job leaves that free, and the morning after it. */
export const freeEvenings = (j: Person['job']) => !j || (j.from >= 7 * 3600 && j.to <= 20 * 3600);

function bornSide(city: City, p: Person): Side | null {
  const r = dice(city, p, 'side'), t = p.traits, B = city.buildings;
  const since = -r.int(40, Math.min(1100, Math.round(Math.max(0.3, p.age - 18) * YEAR)));
  const bars = B.filter((b) => b.kind === 'bar' && b.id !== p.job?.b);
  if (p.age >= 20 && bars.length && (t.vice === 'gamble' || (t.nerve > 0.45 && t.greed > 0.5 && r.chance(0.3)))) {
    return { kind: 'cards', b: bars.find((b) => b.id === p.haunt)?.id ?? r.pick(bars).id, since };
  }
  const short = p.status === 'безработный' || p.status === 'студент' || t.greed > 0.55;
  if (!short || p.age > 60 || p.gang !== undefined || servesLaw(city, p) || !freeEvenings(p.job) || !r.chance(0.3)) return null;
  const WORK: [SideKind, string][] = [['loader', 'warehouse'], ['dishes', 'diner'], ['cleaner', 'mall'], ['ironing', 'laundry']];
  const open = WORK.filter(([k]) => k !== 'loader' || p.age < 50)
    .map(([kind, at]) => ({ kind, at: B.filter((b) => b.kind === at && b.id !== p.job?.b) })).filter((x) => x.at.length);
  if (!open.length) return null;
  const w = r.pick(open);
  return { kind: w.kind, b: r.pick(w.at).id, since: Math.max(since, -500) };
}

/**
 * Affairs nobody knows of: a husband or a wife not so loyal, and someone he meets anyway. The other one lives
 * without a family, so there is a place to go to. It is not among his ties: there they are what people take them for.
 */
function bornAffairs(city: City, adults: Person[]) {
  const book = city.past, P = city.people, taken = new Set<number>();
  const wife = (p: Person) => P[p.links.find((l) => SPOUSE.test(l.kind))?.to ?? -1];
  for (const p of adults) {
    const s = wife(p);
    if (!s || taken.has(p.id) || taken.has(s.id) || p.age > 65) continue;
    const r = dice(city, p, 'affair');
    if (!r.chance(0.6 * (1 - p.traits.loyal) ** 2 + (p.traits.loyal < 0.6 ? 0.08 : 0))) continue;
    const near = adults.flatMap((q): { q: Person; how: Met; day: number }[] => {
      if (q.sex === p.sex || q.age < 20 || Math.abs(q.age - p.age) > 15 || q.home === p.home || taken.has(q.id)) return [];
      if (q.links.some((l) => ['spouse', 'child'].includes(sortOf(l.kind)))) return [];
      if (q.links.some((l) => l.to === s.id && ['quarrel', 'child', 'heir', 'ex'].includes(sortOf(l.kind)))) return [];
      const l = p.links.find((x) => x.to === q.id);
      if (l) { const m = book.ties.get(key(p.id, q.id))!.met; return FREE_TIE.test(l.kind) ? [{ q, how: m.how, day: m.day }, { q, how: m.how, day: m.day }] : []; }
      if (sameHouse(city, p, q)) return [{ q, how: 'house', day: Math.max(book.moved.get(p.id)!, book.moved.get(q.id)!) }];
      return p.haunt !== undefined && p.haunt === q.haunt ? [{ q, how: 'bar', day: -700 }] : [];
    });
    if (!near.length) continue;
    const { q, how, day } = r.pick(near);
    // Neither before they met nor before the wedding, and both of age.
    const most = Math.min(900, -day, -book.ties.get(key(p.id, s.id))!.met.day, Math.round((Math.min(p.age, q.age) - 18) * YEAR));
    book.affairs.push({ a: p.id, b: q.id, since: -Math.round(most * (0.15 + 0.8 * r.next())), how });
    taken.add(p.id); taken.add(q.id);
  }
}

function bornOld(city: City, p: Person): Old | null {
  // Those who serve the law came to it clean.
  if (p.age < 20 || servesLaw(city, p)) return null;
  const r = dice(city, p, 'old'), t = p.traits, day = -Math.round(Math.max(0.5, Math.min(p.age - 18.5, 18) * (0.1 + 0.9 * r.next())) * YEAR);
  // Held for what another had done: it can happen to anyone.
  if (r.chance(0.045)) return { day, what: 'mistake', end: 'cleared' };
  const gang = p.gang !== undefined;
  const W: [OldWhat, number][] = [
    ['fight', 0.35 * Math.max(0, t.temper - 0.5) + (t.vice === 'drink' ? 0.12 : 0) + (gang ? 0.2 : 0)],
    ['theft', 0.25 * Math.max(0, t.greed - 0.5) + 0.05 * t.nerve + (gang ? 0.15 : 0)],
    ['fraud', t.greed > 0.55 && t.nerve > 0.4 ? 0.06 : 0], ['drugs', t.vice === 'drugs' ? 0.4 : 0],
  ];
  let x = r.next();
  const what = W.find(([, w]) => (x -= w) < 0)?.[0];
  if (!what) return null;
  const end = r.pick<Old['end']>(gang ? ['probation', 'term', 'fine'] : what === 'fight' ? ['fine', 'dropped', 'fine'] : ['probation', 'dropped', 'fine']);
  // A licence for a pistol is not given to one who was convicted; nor is he let near children or the sick.
  const clean = (!gang && armed(city, p, 2)) || /врач|учител|нотариус|медбрат|медсестра/.test(p.job?.title ?? '');
  // Time served is long behind him: since then he has studied, worked, made friends.
  return { day, what, end: clean ? 'dropped' : end === 'term' && day > -4 * YEAR ? 'probation' : end };
}

// ---- the days carry it on ------------------------------------------------------------------------------

/**
 * An event of the log goes into the history. It reads only the history itself, what never changes in a person and
 * who was married to whom, not where they live or work now: the day may have been lived already (life.ts) or be laid
 * over from a save, and both must come to the same.
 */
export function turnPast(city: City, e: Ev): void {
  const book = city.past, P = city.people;
  const mine = (a: Affair, id: number) => a.until === undefined && (a.a === id || a.b === id);
  const leave = (id: number) => {
    for (const a of book.affairs) if (mine(a, id)) a.until = e.day;
    for (const s of book.sides.get(id) ?? []) s.until ??= e.day;
  };
  if (e.k === 'tie') {
    const a = P[e.a], b = P[e.b];
    if (!a || !b || !e.ab) return;
    const k = key(a.id, b.id), was = book.ties.get(k), sort = sortOf(e.ab), r = pairDice(city, a.id, b.id, 1000 + e.day);
    const met = was?.met ?? { day: Math.min(e.day, 0) - 60, how: a.gang !== undefined && b.gang !== undefined ? 'street' as const : 'people' as const };
    const own = book.affairs.find((x) => mine(x, a.id) && mine(x, b.id));
    if (sort === 'lovers') {
      if (!own) {
        // The secret one before is over; one that is among their ties goes on until the days end it.
        for (const x of book.affairs) if ((mine(x, a.id) || mine(x, b.id)) && book.ties.get(key(x.a, x.b))?.sort !== 'lovers') x.until = e.day;
        book.affairs.push({ a: a.id, b: b.id, since: e.day, how: met.how });
      }
      book.ties.set(k, { sort, met });
      return;
    }
    let why: Why | undefined;
    if (sort === 'ex') why = book.affairs.some((x) => mine(x, a.id) || mine(x, b.id)) ? 'affair' : whyEnded(city, a, b, r);
    else if (sort === 'debt') why = whyLent(city, owes(e.ab) ? a : b, r);
    else if (sort === 'quarrel') {
      const cheated = (x: Person, y: Person) => book.affairs.filter((f) => mine(f, y.id) && x.links.some((l) => WAS_SPOUSE.test(l.kind) && (f.a === l.to || f.b === l.to)));
      const found = [...cheated(a, b), ...cheated(b, a)];
      for (const f of found) f.known ??= e.day;
      why = found.length || own ? 'affair' : whyFell(city, a, b, met.how, r);
    }
    if (own && sort === 'quarrel') own.until = e.day;
    book.ties.set(k, { sort, met, ...(why ? { turn: { day: e.day, why } } : {}) });
  } else if (e.k === 'job') {
    if (e.job && !freeEvenings(e.job)) for (const s of book.sides.get(e.p) ?? []) if (s.kind !== 'cards') s.until ??= e.day;
  } else if (e.k === 'move') book.moved.set(e.p, e.day);
  else if (e.k === 'dead' || e.k === 'away') leave(e.p);
  else if (e.k === 'jail') {
    leave(e.p);
    if (P[e.p] && !P[e.p].town) book.old.set(e.p, [...(book.old.get(e.p) ?? []), { day: e.day, what: e.until === undefined ? 'murder' : 'robbery', end: 'term' }]);
  }
}

// ---- asked ---------------------------------------------------------------------------------------------

/** Where a tie comes from. One the history has not heard of yet (a case ties people too) gets its own on the spot. */
export function tieOf(city: City, p: Person, to: number): (Tie & { to: number; kind: string }) | null {
  const kind = p.links.find((l) => l.to === to)?.kind, q = city.people[to];
  if (!kind || !q) return null;
  const t = city.past.ties.get(key(p.id, to)), sort = sortOf(kind);
  return { ...(t && t.sort === sort ? t : bornTie(city, p, q, kind)), to, kind };
}

/** Whose home they meet at: of the one who has no family there. Null: somewhere out of the district. */
export function trystAt(city: City, a: Affair): number | null {
  const free = [a.b, a.a].map((id) => city.people[id]).find((p) => p.home !== null && p.resident && !p.links.some((l) => SPOUSE.test(l.kind) && city.people[l.to]?.home === p.home));
  return free?.home ?? null;
}

/** What is in his life, as it is now. Everything asked of a person's life is asked here. */
export function pastOf(city: City, p: Person): Past {
  const book = city.past, P = city.people;
  const ties = p.links.map((l) => tieOf(city, p, l.to)).filter((t) => t !== null);
  const wedded = (id: number) => P[id].links.filter((l) => SPOUSE.test(l.kind) && P[l.to] && !P[l.to].gone).map((l) => l.to);
  const affairs = book.affairs.filter((a) => a.a === p.id || a.b === p.id)
    .map((a) => ({ ...a, other: a.a === p.id ? a.b : a.a, hidden: a.known === undefined && a.until === undefined ? [...wedded(a.a), ...wedded(a.b)] : [] }))
    .sort((x, y) => y.since - x.since);
  return { moved: book.moved.get(p.id) ?? null, ties, affairs, sides: book.sides.get(p.id) ?? [], old: book.old.get(p.id) ?? [], need: needOf(city, p, ties) };
}

function needOf(city: City, p: Person, ties: Past['ties']): Past['need'] {
  const why: NeedWhy[] = [], step = (m: string) => city.steps.some((s) => s.a === p.id && s.m === m && s.i >= 1);
  if (p.status === 'безработный') why.push('jobless');
  if (cards(city, p)) why.push('cards');
  if (ties.some((t) => t.sort === 'debt' && owes(t.kind))) why.push('debt');
  if (step('heir')) why.push('creditors');
  if (ties.some((t) => t.sort === 'partner')) why.push('shop');
  if (ties.some((t) => t.sort === 'ex' && city.day - t.turn!.day < YEAR)) why.push('divorce');
  if (p.traits.vice === 'drugs') why.push('habit');
  if (p.traits.greed > 0.66) why.push('means');
  return { level: Math.min(3, why.length) as Past['need']['level'], why };
}

/**
 * The city's own rules, a day at a time: what happens between the player's cases without him. Each rule
 * reads the people as they are now (their character, their ties) and writes what changed as events in the
 * world's log (world.ts), so a day lived is never lived differently again.
 *
 * Rates are per person per day, set for a district of a couple of hundred: in the few days between two
 * cases a handful of things happen — someone falls out with a neighbour, someone borrows, now and then an
 * affair, a divorce, an old man dies in his sleep.
 */
import { outsideJob, sleepRoom, type City, type Person } from './gen';
import type { Ev } from './world';
import { Rng } from '../../src/core/rng';
import { motiveOf, type Motive } from './case';
import { ARC_STEPS, arcGrows, arcKey } from './story';

const he = (p: Person, m: string, f: string) => (p.sex === 'm' ? m : f);
const FAMILY = /^(муж|жена|сын|дочь|отец|мать|племянни(к|ца)|дядя|тётя)$/;
/** Ties that are already something more than knowing each other: not to be overwritten by a quarrel. */
const CHARGED = /ссор|долг|должни|любовни|бывш|компаньон/;

/** What two people who know each other call each other when nothing is wrong. */
function usual(city: City, a: Person, b: Person): [string, string] {
  const ha = a.home !== null ? city.units[a.home]?.b : -1;
  const hb = b.home !== null ? city.units[b.home]?.b : -2;
  if (ha === hb) return [he(b, 'сосед', 'соседка'), he(a, 'сосед', 'соседка')];
  if (a.job && b.job && a.job.where === b.job.where) return ['коллега', 'коллега'];
  return [he(b, 'друг', 'подруга'), he(a, 'друг', 'подруга')];
}

const spouseOf = (city: City, p: Person) => {
  const l = p.links.find((x) => x.kind === 'муж' || x.kind === 'жена');
  const s = l ? city.people[l.to] : undefined;
  return s && !s.gone ? s : undefined;
};

export function liveDay(city: City, seed: number, day: number): Ev[] {
  const rng = new Rng(seed * 7907 + day * 131 + 17);
  const P = city.people;
  const R = P.slice(0, city.base).filter((p) => p.resident && !p.gone && p.home !== null);
  const evs: Ev[] = [];
  const tie = (a: Person, b: Person, ab: string, ba: string) => {
    evs.push({ day, k: 'tie', a: a.id, b: b.id, ab, ba });
    // At once, so the next rule today sees it.
    a.links = a.links.filter((l) => l.to !== b.id); b.links = b.links.filter((l) => l.to !== a.id);
    a.links.push({ to: b.id, kind: ab }); b.links.push({ to: a.id, kind: ba });
  };
  const alive = (id: number) => P[id] && !P[id].gone;

  for (const p of R) {
    const t = p.traits;
    // Falling out: a quick temper, and someone close at hand — a neighbour, a colleague, a friend.
    if (rng.chance(0.0035 * (0.3 + 1.8 * t.temper))) {
      const near = p.links.filter((l) => alive(l.to) && !FAMILY.test(l.kind) && !CHARGED.test(l.kind) && !/клиент|бармен/.test(l.kind));
      if (near.length) { const q = P[rng.pick(near).to]; tie(p, q, 'в ссоре', 'в ссоре'); }
    }
    // Making up, sooner for the easy-going.
    for (const l of p.links) {
      if (l.kind !== 'в ссоре' || l.to < p.id || !alive(l.to)) continue;
      const q = P[l.to];
      if (rng.chance(0.04 * (1.4 - (t.temper + q.traits.temper) / 2))) tie(p, q, ...usual(city, p, q));
    }
    // Borrowing: the greedy and the gamblers, from someone who knows them. A debt paid is forgotten.
    if (p.age >= 20 && !p.links.some((l) => /^дал(а)? в долг$/.test(l.kind)) && rng.chance(0.0015 * (t.vice === 'gamble' ? 5 : t.vice ? 2 : 1) * (0.4 + t.greed))) {
      const from = p.links.filter((l) => alive(l.to) && !CHARGED.test(l.kind) && !/^(муж|жена)$/.test(l.kind) && P[l.to].age >= 25);
      if (from.length) { const q = P[rng.pick(from).to]; tie(p, q, he(q, 'дал в долг', 'дала в долг'), he(p, 'должник', 'должница')); }
    }
    for (const l of p.links) {
      if (!/^дал(а)? в долг$/.test(l.kind) || !alive(l.to)) continue;
      if (rng.chance(0.012 * (1.2 - t.greed) * (t.vice === 'gamble' ? 0.4 : 1))) tie(p, P[l.to], ...usual(city, p, P[l.to]));
    }
    // An affair: married, not so loyal; someone of the other sex he sees often.
    const spouse = spouseOf(city, p);
    if (spouse && p.age < 66 && !p.links.some((l) => /любовни/.test(l.kind)) && rng.chance(0.002 * Math.pow(1 - t.loyal, 2) * 4)) {
      const near = p.links.filter((l) => alive(l.to) && l.to !== spouse.id && P[l.to].sex !== p.sex && Math.abs(P[l.to].age - p.age) <= 15 && /коллега|сосед|друг|подруга|клиент|бармен/.test(l.kind));
      if (near.length) { const q = P[rng.pick(near).to]; tie(p, q, he(q, 'любовник', 'любовница'), he(p, 'любовник', 'любовница')); }
    }
    // Found out: the wronged one and the lover are enemies; half the time the marriage ends.
    const affair = p.links.find((l) => /любовни/.test(l.kind) && alive(l.to));
    if (affair && spouse && rng.chance(0.025)) {
      const lover = P[affair.to];
      tie(spouse, lover, 'в ссоре', 'в ссоре');
      if (rng.chance(0.5)) divorce(city, rng, p, spouse, day, evs, tie);
    }
    // Work: a job lost now and then; the jobless find something outside the district.
    if (p.status === 'работает' && p.job && rng.chance(0.0004)) {
      evs.push({ day, k: 'job', p: p.id, job: null, status: 'безработный' });
      p.job = null; p.status = 'безработный';
    } else if (p.status === 'безработный' && p.age < 64 && rng.chance(0.006)) {
      const job = outsideJob(rng, p);
      evs.push({ day, k: 'job', p: p.id, job, status: 'работает' });
      p.job = job; p.status = 'работает';
    }
    // Old age: rare, and only for the old.
    if (p.age >= 76 && rng.chance(0.00006 * (p.age - 75))) {
      evs.push({ day, k: 'dead', p: p.id, why: 'age' });
      evs.push({ day, k: 'news', text: `${p.name}, ${p.age}, ${he(p, 'скончался', 'скончалась')} дома. Без признаков насилия.` });
      p.gone = 'dead';
    }
  }
  gangDay(city, rng, day, evs);
  jailDay(city, rng, day, evs);
  arcDay(city, seed, day, evs);
  return evs;
}


/**
 * The stories' day: between two people with a reason (a debt, a divorce, a quarrel, a wronged marriage,
 * an inheritance, a failing business) things go a step further now and then — the quick-tempered sooner.
 * A step is seen by someone close to one of them: a neighbour, a colleague, a friend. Its own dice, so the
 * other rules' days stay as they were.
 */
function arcDay(city: City, seed: number, day: number, evs: Ev[]) {
  const rng = new Rng(seed * 6007 + day * 977 + 5);
  const P = city.people;
  const ok = (p: Person | undefined): p is Person => !!p && p.resident && !p.gone && p.home !== null;
  const seen = new Set<string>();
  // Ties that changed today start their story over tomorrow (world.ts drops the arc).
  const changed = new Set(evs.filter((e) => e.k === 'tie').map((e) => e.k === 'tie' ? arcKey(e.a, e.b) : ''));
  for (let id = 0; id < city.base; id++) {
    const p = P[id];
    if (!ok(p)) continue;
    for (const l of p.links) {
      const q = P[l.to];
      if (!ok(q)) continue;
      const key = arcKey(p.id, q.id);
      if (seen.has(key) || changed.has(key)) continue;
      seen.add(key);
      const arc = city.arcs[key];
      let a: Person, b: Person, m: Motive;
      if (arc) {
        if (arc.n >= ARC_STEPS) continue;
        a = P[arc.a]; b = P[arc.b]; m = arc.m;
        // The reason went away (the debt paid by other means, a marriage over): the story stops here.
        if (motiveOf(city, a, b) !== m) continue;
      } else {
        const m1 = motiveOf(city, p, q), m2 = motiveOf(city, q, p);
        if (m1 && arcGrows(m1)) { a = p; b = q; m = m1; }
        else if (m2 && arcGrows(m2)) { a = q; b = p; m = m2; }
        else continue;
      }
      // Family ties that were always there (an heir, a partner) grow slowly; a fresh quarrel fast.
      const rate = (m === 'heir' || m === 'partner' ? 0.02 : 0.12) * (0.4 + (a.traits.temper + b.traits.temper) / 2);
      if (!rng.chance(rate)) continue;
      const near = [...a.links, ...b.links]
        .filter((x) => x.to !== a.id && x.to !== b.id && /сосед|коллега|друг|подруга/.test(x.kind) && ok(P[x.to]))
        .map((x) => x.to);
      const w = rng.shuffle([...new Set(near)]).slice(0, rng.chance(0.4) ? 2 : 1);
      evs.push({ day, k: 'step', a: a.id, b: b.id, m, i: arc ? arc.n : 0, w });
    }
  }
}

/**
 * The gangs' day. Bad blood between two of them creeps up on its own and jumps with every fight; now and
 * then a truce cools it. A fight: one from each side, one of them in hospital for a few nights. A robbery:
 * a shop, a café, once in a long while the bank; sometimes one of them is caught and goes to the county jail.
 * Killings are not here: those are the player's cases (case.ts picks them from this bad blood).
 */
function gangDay(city: City, rng: Rng, day: number, evs: Ev[]) {
  const P = city.people;
  const B = city.buildings;
  const free = (g: { members: number[] }) => g.members.map((id) => P[id]).filter((p) => p && !p.gone && (p.hurt ?? -1) <= day + 1);
  for (const a of city.gangs) for (const b of city.gangs) {
    if (a.id >= b.id) continue;
    const key = `${a.id}-${b.id}`;
    let level = city.feud[key] ?? 0.3;
    level += 0.002 + (rng.next() - 0.5) * 0.02;
    const ma = free(a), mb = free(b);
    if (ma.length && mb.length && rng.chance(0.012 + 0.05 * level)) {
      const x = rng.pick(ma), y = rng.pick(mb);
      const [hurt, other] = rng.chance(0.5) ? [x, y] : [y, x];
      const nights = rng.int(2, 6);
      const where = B[rng.chance(0.5) ? a.turf : b.turf];
      evs.push({ day, k: 'hurt', p: hurt.id, until: day + 1 + nights });
      hurt.hurt = day + 1 + nights;
      evs.push({ day, k: 'news', text: `Драка у входа: ${where.name}. ${hurt.name} — в больнице, ${other.name} ${he(other, 'скрылся', 'скрылась')} с места.` });
      if (!hurt.links.some((l) => l.to === other.id)) {
        evs.push({ day, k: 'tie', a: hurt.id, b: other.id, ab: 'в ссоре', ba: 'в ссоре' });
        hurt.links.push({ to: other.id, kind: 'в ссоре' }); other.links.push({ to: hurt.id, kind: 'в ссоре' });
      }
      level += 0.05 + rng.next() * 0.05;
    }
    if (level > 0.65 && rng.chance(0.03)) {
      level -= 0.3;
      evs.push({ day, k: 'news', text: `По слухам, ${a.name} и ${b.name} договорились: на время тихо.` });
    }
    level = Math.max(0, Math.min(1, level));
    city.feud[key] = level;
    evs.push({ day, k: 'feud', a: a.id, b: b.id, level: Math.round(level * 1000) / 1000 });
  }
  // Robberies.
  for (const g of city.gangs) {
    const ms = free(g);
    if (ms.length < 2 || !rng.chance(0.012)) continue;
    const bank = B.find((x) => x.kind === 'bank');
    const shops = B.filter((x) => ['shop', 'cafe', 'laundry', 'diner'].includes(x.kind) && x.id !== g.turf);
    const target = bank && rng.chance(0.15) ? bank : rng.pick(shops);
    if (!target) continue;
    const caught = rng.chance(0.4) ? rng.pick(ms) : null;
    evs.push({ day, k: 'news', text: `Ограблен${target.kind === 'bank' ? '' : 'о заведение'}: ${target.name}. Двое в масках${caught ? `; задержан${he(caught, '', 'а')} ${caught.name}` : ', не найдены'}.` });
    if (caught) {
      const cot = freeCot(city, caught);
      if (cot) { evs.push({ day, k: 'jail', p: caught.id, cell: cot, until: day + rng.int(20, 60) }); caught.gone = 'jail'; }
    }
  }
}

/** A free bunk in the county jail for him: men downstairs, women in the wing upstairs. */
export function freeCot(city: City, p: Person): { f: number; x: number; y: number } | null {
  const jail = city.buildings.find((b) => b.kind === 'prison');
  if (!jail) return null;
  const taken = new Set<string>();
  for (let i = 0; i < city.base; i++) { const c = city.people[i].cell; if (c && city.people[i].gone !== 'away' && city.people[i].gone !== 'dead') taken.add(`${c.f}:${c.x},${c.y}`); }
  const wing = jail.floors.length > 1 && p.sex === 'f' ? 1 : 0;
  const cots = jail.floors[wing].furn.filter((q) => q.kind === 'cot' && !taken.has(`${wing}:${q.x},${q.y}`));
  const c = cots[0];
  return c ? { f: wing, x: c.x, y: c.y } : null;
}

/** The county jail: now and then one is let out, and someone from the town is brought in. */
function jailDay(city: City, rng: Rng, day: number, evs: Ev[]) {
  const P = city.people;
  for (let i = 0; i < city.base; i++) {
    const p = P[i];
    // Only the jail's own (never one the player put away: his sentence is years).
    if (!p.cell || p.gone || p.resident || p.home !== null || !rng.chance(0.006)) continue;
    evs.push({ day, k: 'away', p: p.id });
    p.gone = 'away';
  }
  // A short term served: home again.
  for (let i = 0; i < city.base; i++) {
    const p = P[i];
    if (p.gone !== 'jail' || p.term === undefined || day < p.term) continue;
    evs.push({ day, k: 'free', p: p.id });
    if (p.home !== null) evs.push({ day, k: 'news', text: `${p.name} ${he(p, 'вышел', 'вышла')} из окружной тюрьмы.` });
    p.gone = undefined; p.term = undefined;
  }
  if (rng.chance(0.3)) {
    const town = P.slice(0, city.base).filter((q) => q.town && !q.gone && q.age >= 19 && q.age <= 60);
    const q = town.length ? rng.pick(town) : null;
    const cot = q ? freeCot(city, q) : null;
    if (q && cot) { evs.push({ day, k: 'jail', p: q.id, cell: cot }); q.gone = 'jail'; }
  }
}

/**
 * A marriage ends: they are each other's ex now, and one of them moves out — to a flat in the district no
 * one lives in, if there is one, else away from the district.
 */
function divorce(city: City, rng: Rng, a: Person, b: Person, day: number, evs: Ev[], tie: (a: Person, b: Person, ab: string, ba: string) => void) {
  tie(a, b, he(b, 'бывший муж', 'бывшая жена'), he(a, 'бывший муж', 'бывшая жена'));
  const mover = rng.chance(0.5) ? a : b;
  const empty = city.units.filter((u) => (u.kind === 'flat' || u.kind === 'house') && u.residents.length === 0 && sleepRoom(city, u.id) > 0);
  if (empty.length) {
    const u = rng.pick(empty);
    evs.push({ day, k: 'move', p: mover.id, unit: u.id });
    if (mover.home !== null) { const old = city.units[mover.home]; old.residents = old.residents.filter((id) => id !== mover.id); }
    mover.home = u.id;
    u.residents.push(mover.id);
  } else {
    evs.push({ day, k: 'away', p: mover.id });
    mover.gone = 'away';
  }
}

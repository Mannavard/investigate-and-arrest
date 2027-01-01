/**
 * One who is missing, and went of his own accord. Nobody is dead and nobody did it: he owes, or lost at cards, or fell out
 * with somebody, took what he had out of the bank the evening before last, put his phone out and went to a friend, who
 * keeps quiet about it. Whoever is close to him waits at the station with a photo and a spare key.
 *
 * That evening is a real one: the city is built once more as it was two nights ago (`then`), he walks it there from door to
 * door, and the cameras, the bank, the operator and the neighbours all tell of the same walk. Tonight he sits at his
 * friend's. What is known of the day is laid out in lastday.ts; what the detective asks and decides is search.ts.
 *
 * The other ways it can end are hidden.ts, where he never came out of that door, and held.ts, where he is kept behind it. They
 * begin alike, and the evening is laid here for all three.
 *
 * Draft wording.
 */
import { Rng } from '../core/rng';
import { SURF, during, homeAt, houseDoor, unitDoor, type Case, type Clue, type Surf } from './case';
import { standBy } from './crew';
import type { Doc } from './devices';
import { FT, SPEED, T0, asOf, guestPlace, homeAddress, isHome, streetLabel, streetNear, type Building, type City, type Person, type Place, type Seg, type Stay, type Unit } from './gen';
import { kindOf } from './grill';
import { WEAPON, plainHand } from './hand';
import type { Held } from './held';
import type { Dead } from './hidden';
import { findPath, locate, realize, stayAt } from './move';
import { owes, pastOf } from './past';
import { LENT } from './pasttext';
import { eyes, onTape } from './tape/passes';
import { cap, he } from './words';

/** How many nights ago he was last seen. */
export const AGO = 2;
/** Till when the recordings of that evening go. */
export const TILL = 26 * 3600;

export type Reason = 'debt' | 'cards' | 'loan' | 'quarrel' | 'jobless';
export interface Lost {
  /** The city of that evening: the same people by the same numbers, but the passers-by are others. */
  then: City;
  /** Who has come to the station, and what the missing one is to him. */
  asker: Person; bond: string;
  /** With whom he is now, and where. */
  host: Person; b: Building; unit: Unit;
  why: Reason; about: Person | null;
  /** The last time they spoke over the telephone. */
  phoned: number;
  /** At work that day; `mate`: who was there with him. */
  work: { a: number; b: number; mate: Person } | null;
  /** Home by then; out of the door; at the bank's machine, and how much; the phone put out, and where; at his friend's. */
  home: number; go: number; atm: number; sum: number; rest: number; off: { t: number; street: string }; there: number;
  /** Who heard him go; who saw somebody come to his friend's. */
  heard: number[]; saw: number[];
  /** A message to whoever asks, just before the phone was put out: that he has gone away. */
  sent?: number;
  /** He is dead, and lies where nobody has looked (hidden.ts). None: he went of his own accord. */
  dead?: Dead;
  /** He is kept there against his will (held.ts). If nobody comes in time, `dead` is set as well. */
  held?: Held;
  /** He went as he stood: the bag is at home. */
  bare?: true;
  /** The day after somebody rang whoever asks, from a number that says nothing: when, and for how many minutes. */
  rang: { t: number; min: number };
}
/** That evening, as it is laid by the clock. */
export type Hours = Pick<Lost, 'home' | 'go' | 'atm' | 'there' | 'off' | 'phoned' | 'dead'> & { held?: Pick<Held, 'left' | 'food'> };
/** What an evening is laid on: the two as they were then, their doors, and `head`: his own evening up to the hour he goes, null if he cannot go then. */
export interface Ground {
  city: City; then: City; n: number; V: Person; H: Person; v: Person; h: Person; b: Building; hb: Building; out: { x: number; y: number }; atm: Place; guest: Place; rng: Rng;
  walk(a: { x: number; y: number }, c: { x: number; y: number }): number;
  head(go: number): Stay[] | null;
  /** Home since when, and when they spoke last; null: there was no hour for it. `i`: his last stay before he went. */
  before(segs: Seg[], i: number, go: number): Pick<Lost, 'home' | 'phoned'> | null;
  undo(): void;
}
export const GOES = Array.from({ length: 23 }, (_, i) => T0 + 1200 + i * 600);

/** By the same number in the other of the two cities; a passer-by of that evening is nobody tonight. */
export const same = (city: City, p: Person): Person | null => (p.id < city.base ? city.people[p.id] : null);

// ---- why ----

export function reasonOf(city: City, V: Person): { why: Reason; about: Person | null } | null {
  const past = pastOf(city, V), P = city.people, who = (id: number) => (P[id] && !P[id].gone ? P[id] : null);
  const debt = past.ties.find((t) => t.sort === 'debt' && owes(t.kind) && who(t.to));
  if (debt) return { why: 'debt', about: who(debt.to) };
  if (past.sides.some((s) => s.kind === 'cards' && s.until === undefined)) return { why: 'cards', about: null };
  if (past.need.why.includes('creditors') || past.need.why.includes('shop')) return { why: 'loan', about: null };
  const row = past.ties.find((t) => t.sort === 'quarrel' && who(t.to));
  if (row) return { why: 'quarrel', about: who(row.to) };
  return past.need.why.includes('jobless') ? { why: 'jobless', about: null } : null;
}

const last = (p: Person) => p.name.split(' ').slice(1).join(' ');
const first = (p: Person) => p.name.split(' ')[0];
/** What a loan of his was for, by the history: «на лечение». */
const loanFor = (city: City, L: Lost, V: Person) => { const t = pastOf(city, V).ties.find((x) => x.to === L.about?.id && x.sort === 'debt'); return (t?.turn && LENT[t.turn.why]) || 'до зарплаты'; };

/** The paper about it at his home. */
export function whyPaper(city: City, k: Case): { name: string; art: 'note' | 'envelope'; title: string; text: string; doc: Doc } {
  const L = k.lost!, V = k.victim, a = L.about;
  const note = (title: string, body: string, sign?: string) => ({ name: 'Листок из блокнота', art: 'note' as const, title, text: `«${body.replace(/\n+/g, ' ')}»${sign ? ` Подпись: ${sign}.` : ''}`, doc: { paper: 'note', hand: true, body, ...(sign && { sign }) } as Doc });
  const letter = (firm: string, title: string, body: string) => ({ name: 'Конверт', art: 'envelope' as const, title, text: body.replace(/\n+/g, ' '), doc: { paper: 'a4', head: { name: firm, sub: 'отдел взыскания', color: '#1f5f7b', mark: firm.replace(/[«»]/g, '')[0] }, to: V.name, title, body } as Doc });
  switch (L.why) {
    case 'debt': return note('Записка о долге', `${first(V)}, ты ${he(V, 'брал', 'брала')} у меня ${loanFor(city, L, V)}. Сроки вышли все. В пятницу приду сам${he(a!, '', 'а')}.`, last(a!));
    case 'cards': return note('Столбик цифр', 'вт  −120\nчт  −260\nпт  −300\nсб  −410\nотдать до пятницы');
    case 'loan': return letter('«Северный кредит»', 'Требование о возврате', 'Платёж по кредиту просрочен. Если сумма не поступит до пятницы, дело будет передано взыскателям. Они приедут по адресу проживания.');
    case 'quarrel': return note('Записка', 'Ещё раз встречу у своей двери, пеняй на себя. Я не шучу.', last(a!));
    case 'jobless': return letter('Домоуправление', 'Последнее предупреждение', 'Оплата за жильё не поступала три месяца. Если долг не будет погашен до пятницы, вопрос о выселении решит суд.');
  }
}
/** His own words, once he is found. */
export function whySays(city: City, k: Case): string {
  const L = k.lost!, V = k.victim, a = he(V, '', 'а'), was = he(V, 'был', 'была');
  switch (L.why) {
    case 'debt': return `Я ${he(V, 'должен', 'должна')} ${he(L.about!, 'ему', 'ей')}. ${L.about!.name}. ${he(V, 'Брал', 'Брала')} ${loanFor(city, L, V)}, отдавать нечем. ${he(L.about!, 'Он обещал', 'Она обещала')} прийти в пятницу. Я решил${a}, что в пятницу меня дома не будет.`;
    case 'cards': return `Карты. Сначала везло, потом я отыгрывал${he(V, 'ся', 'ась')}. Там такие люди, что в долг дают легко, а назад просят один раз. Срок в пятницу.`;
    case 'loan': return `Кредит. Мне пишут каждую неделю, потом стали звонить, потом кто-то стоял под окнами. Я ${he(V, 'взял', 'взяла')} что осталось и ${he(V, 'ушёл', 'ушла')}.`;
    case 'quarrel': return `${L.about!.name}. Мы поссорились, и ${he(L.about!, 'он', 'она')} не отстаёт. Дома я не ${he(V, 'спал', 'спала')} неделю, слушал${a} лестницу. А здесь ${he(V, 'выспался', 'выспалась')}.`;
    case 'jobless': return `Работы нет, за жильё я ${he(V, 'должен', 'должна')} за три месяца. Все спрашивают, как дела. Я ${was} ${he(V, 'готов', 'готова')} уйти куда угодно, лишь бы не отвечать.`;
  }
}
/** What those who know him well have noticed. */
export function whyHeard(k: Case): string {
  const L = k.lost!, V = k.victim, a = he(V, '', 'а');
  switch (L.why) {
    case 'debt': return `${he(V, 'Он', 'Она')} кому-то ${he(V, 'должен', 'должна')}. Кому, не говорил${a}, но трубку в последнее время брал${a} не сразу.`;
    case 'cards': return `${he(V, 'Он', 'Она')} играет в карты. Думает, никто не знает. Недавно просил${a} взаймы.`;
    case 'loan': return `Из банка ${he(V, 'ему', 'ей')} пишут. ${he(V, 'Он', 'Она')} эти письма не открывает.`;
    case 'quarrel': return `С кем-то ${he(V, 'он поссорился', 'она поссорилась')}, и крепко. Имени не ${he(V, 'назвал', 'назвала')}.`;
    case 'jobless': return `Без работы ${he(V, 'он', 'она')} давно. Про деньги с ${he(V, 'ним', 'ней')} лучше не заговаривать.`;
  }
}

// ---- making it ----

/** Who would come to the station first; and whose door one would knock at, the friends' and a secret love's before the rest. */
const CLOSE = [/^(отец|мать|сын|дочь|брат|сестра|дядя|тётя|племянни)/, /друг|подруга/, /^бывш/, /коллега|напарни|компаньон/, /сосед|знаком/], ROOF = [/друг|подруга|любовни/, /^(брат|сестра|дядя|тётя|племянни)/, /коллега|напарни|компаньон/, /сосед|знаком|^бывш/];
const rank = (of: RegExp[], kind: string) => { const i = of.findIndex((r) => r.test(kind)); return i < 0 ? 9 : i; };

/** Null: nobody in this town would go off so tonight. `past`: the town two nights ago, built only once it is wanted. */
export function dealLost(city: City, n: number, past: () => City): Case | null {
  const d = deal(city, n, past);
  if (!d) return null;
  for (const V of d.all) {
    const why = reasonOf(city, V);
    if (!why) continue;
    for (const { q: H } of d.hosts(V, why.about)) {
      const asker = d.asker(V, H, why.about), k = asker && made(city, d.then, n, V, H, asker, why, d.bank, d.police, leaves);
      if (k) return k;
    }
  }
  return null;
}
/** Who might be missing in this town, at whose door he would knock, and who would come and ask. */
export function deal(city: City, n: number, past: () => City) {
  const then = past();
  // Building it has set the day the shifts go by; tonight's is put back.
  asOf(city.day);
  const P = city.people, Q = then.people, police = city.buildings.find((b) => b.kind === 'police')!, bank = city.buildings.find((b) => b.kind === 'bank');
  if (!bank) return null;
  const here = (p: Person | undefined): p is Person => !!p && p.resident && !p.gone && p.home !== null && isHome(city.units[p.home]) && p.gang === undefined && p.job?.b !== police.id
    && p.id < then.base && Q[p.id].resident && !Q[p.id].gone && Q[p.id].home === p.home;
  const alone = (p: Person) => city.units[p.home!].residents.length === 1;
  const all = new Rng(`lost ${city.seed} ${n}`).shuffle(P.filter((p) => here(p) && p.age >= 26 && p.age <= 68 && alone(p)));
  const tied = (V: Person, about: Person | null) => V.links.map((l) => ({ q: P[l.to], kind: l.kind })).filter(({ q }) => here(q) && q !== about && q.age >= 18 && q.home !== V.home);
  return {
    then, all, bank, police, here, alone,
    hosts: (V: Person, about: Person | null) => tied(V, about).filter(({ q, kind }) => alone(q) && rank(ROOF, kind) < 9 && city.units[q.home!].b !== city.units[V.home!].b).sort((a, b) => rank(ROOF, a.kind) - rank(ROOF, b.kind)),
    asker: (V: Person, H: Person, about: Person | null): Person | null => {
      // With nobody of his own left to miss him, it is somebody he works with.
      const work = P.filter((q) => here(q) && q !== V && q !== about && V.job?.b != null && q.job?.b === V.job.b && q.age >= 18).map((q) => ({ q, kind: 'коллега' }));
      return [...tied(V, about).filter((x) => rank(CLOSE, x.kind) < 5).sort((a, b) => rank(CLOSE, a.kind) - rank(CLOSE, b.kind)), ...work].find(({ q }) => q !== H && q.home !== H.home && q.home !== V.home)?.q ?? null;
    },
  };
}

/** He walks past the bank to his friend's, and stays there. */
function leaves(g: Ground): Hours | null {
  const { then, v, h, V, H, b, hb, out, atm, guest, rng } = g, W1 = g.walk(b.door, out), W2 = g.walk(out, hb.door);
  if (!W1 || !W2 || W1 + W2 > 2400) return null;
  for (const go of rng.shuffle(GOES.slice())) {
    const come = go + W1 + W2 + 240;
    if (come > TILL - 1800 || !during(come - 600, come + 1800, (t) => homeAt(then, h, t, false))) continue;
    const head = g.head(go);
    if (!head) continue;
    v.stays = [...head, { place: atm, until: go + W1 + 150 }, { place: guest, until: Infinity }];
    v.segs = null;
    const segs = realize(then, v).filter((s) => s.k === 'stay'), m = segs.find((s) => s.place === atm), q = segs.find((s) => s.place === guest);
    if (!m || !q) { g.undo(); continue; }
    const t = Math.round(m.t0 + 60), off = Math.round(go + Math.min(90, W1 / 2)), w = locate(then, v, off);
    if (w.b >= 0) { g.undo(); continue; }
    // The bank, and the door at the end of it, are to be seen: twice on the way at the least, and going in.
    const way = onTape(then, eyes(then, -1), v, go - 60, q.t0 + 60);
    if (way.filter((x) => x.eye.cross && x.face).length < 2 || !way.some((x) => x.into === hb.id)) { g.undo(); continue; }
    const was = g.before(segs, segs.indexOf(m) - 1, go);
    if (!was) { g.undo(); continue; }
    return { ...was, go: Math.round(segs[segs.indexOf(m) - 1].t1), atm: t, there: Math.round(q.t0), off: { t: off, street: streetLabel(streetNear(then, w.x, w.y)) } };
  }
  return null;
}

/** `lay`: how that evening went; it leaves the two of them walking it in the town of then. `den`: where it ended, if not at the other's own home. */
export function made(city: City, then: City, n: number, V: Person, H: Person, asker: Person, { why, about }: { why: Reason; about: Person | null }, bank: Building, police: Building, lay: (g: Ground) => Hours | null, den?: Unit): Case | null {
  const P = city.people, Q = then.people, rng = new Rng(`lost ${city.seed} ${n} ${V.id} ${H.id}`);
  const u = city.units[V.home!], b = city.buildings[u.b], unit = den ?? city.units[H.home!], hb = city.buildings[unit.b], house = u.kind === 'house';
  const door = house ? houseDoor(b) : unitDoor(b, u.floor, u.id);
  if (!door || hb === bank) return null;

  // ---- the evening before last ----
  const v = Q[V.id], h = Q[H.id], was = v.stays, his = h.stays;
  const out = { x: bank.door.x, y: bank.door.y + (bank.front === 'S' ? 1 : -1) }, atm: Place = { k: 'out', ...out, what: 'у банкомата' };
  const walk = (a: { x: number; y: number }, c: { x: number; y: number }) => findPath(then, a, c).length / SPEED;
  const undo = () => { v.stays = was; v.segs = null; h.stays = his; h.segs = null; return null; };
  const own = realize(then, v).flatMap((s) => (s.k === 'stay' && s.place.k === 'in' && s.place.unit === V.home && calm(s.place) ? [s.place] : []))[0] ?? { ...guestPlace(then, u.id, 'дома'), what: 'дома' };
  const hours = lay({
    city, then, n, V, H, v, h, b, hb, out, atm, guest: guestPlace(then, unit.id, `у ${H.name}`), rng, walk, undo,
    head(go) {
      const busy = (t: number) => { const pl = stayAt(then, v, t); return !pl || pl.k === 'edge' || pl.act === 'sleep' || (pl.k === 'in' && pl.b === V.job?.b); };
      const st = realize(then, v).filter((s) => s.k === 'stay'), at = (t: number) => st.findIndex((s) => s.t0 <= t && t < s.t1), i = at(go);
      if (i >= 0 && !busy(go) && homeAt(then, v, go) && go - st[i].t0 > 60) return [...was.slice(0, i), { place: was[i].place, until: go }];
      // Out somewhere: he goes home for his things first.
      const j = at(go - 2700);
      if (j < 0 || busy(go - 2700) || st[j].place.k === 'edge') return null;
      const pl = st[j].place, B = pl.k === 'in' ? then.buildings[pl.b].door : pl, back = walk({ x: Math.floor(B.x), y: Math.floor(B.y) }, b.door);
      if (homeAt(then, v, go - 2700)) return [...was.slice(0, j), { place: pl, until: go }];
      return back > 1200 ? null : [...was.slice(0, j), { place: pl, until: go - 2100 }, { place: own, until: go }];
    },
    before(segs, i, go) {
      // At home since when: over all he did there before it.
      while (i > 0 && inHome((segs[i - 1] as Seg & { k: 'stay' }).place, V.home!)) i--;
      const calls = [3600, 2700, 1800, 900].map((s) => go - s).filter((c) => c > 18 * 3600 && !busyAsleep(then, v, c) && !busyAsleep(then, Q[asker.id], c));
      return calls.length ? { home: Math.round(segs[i].t0), phoned: rng.pick(calls) + rng.int(1, 9) * 60 } : null;
    },
  });
  if (!hours) return undo();

  /** Awake at home at that hour then, and about tonight. */
  const by = (c: Building, t: number, but: Person[]) => P.filter((q) => q.id < then.base && q.resident && !q.gone && q.home !== null && q.age >= 14 && !but.includes(q) && Q[q.id].home === q.home && homeAt(then, Q[q.id], t))
    .map((q) => { const w = city.units[q.home!], d = city.buildings[w.b]; return { q, near: w.b === c.id ? 0 : Math.hypot(d.door.x - c.door.x, d.door.y - c.door.y), w }; });
  const next = (list: ReturnType<typeof by>, c: Building, f: number) => (c.kind === 'house' ? list.filter((x) => x.near > 0 && x.near < 26) : list.filter((x) => x.near === 0 && Math.abs(x.w.floor - f) <= 1)).sort((x, y) => x.near - y.near || Math.abs(x.w.floor - f) - Math.abs(y.w.floor - f)).slice(0, 5).map((x) => x.q.id);
  const heard = next(by(b, hours.go, [V, H, asker]), b, u.floor), saw = next(by(hb, hours.there, [V, H, asker]), hb, unit.floor);

  // At work that day, and somebody was there with him.
  const j = V.job, works = (p: Person, t: number) => { const pl = stayAt(then, Q[p.id], t); return !!pl && (pl.k === 'edge' || (pl.k === 'in' && pl.b === j!.b)); };
  const shift = j ? realize(then, v).filter((s) => s.k === 'stay' && s.t0 < hours.go && (j.b === null ? s.place.k === 'edge' : s.place.k === 'in' && s.place.b === j.b)) : [];
  const a0 = shift[0]?.t0 ?? 0, b0 = shift[shift.length - 1]?.t1 ?? 0;
  const mate = b0 - a0 > 3600 ? P.find((q) => q !== V && q !== H && q.id < then.base && !q.gone && q.resident && q.home !== null && q.age >= 18 && q.job?.where === j!.where && works(q, (a0 + b0) / 2)) : undefined;

  // ---- tonight ----
  const call = T0 + rng.int(30, 90) * 60;
  const sit = guestPlace(city, unit.id, den ? 'взаперти' : `у ${H.name}`), near = realize(city, H).flatMap((s) => (s.k === 'stay' && s.place.k === 'in' && s.place.unit === unit.id && calm(s.place) ? [s.place] : [])).find((p) => p.f !== sit.f || Math.hypot(p.x - sit.x, p.y - sit.y) > 0.9);
  const spot = near ?? (() => { const s = standBy(hb, sit.f, hb.x + sit.x + 0.5, hb.y + sit.y + 0.5, 1.5, (ri) => hb.floors[sit.f].rooms[ri].unit === unit.id); return s && { k: 'in' as const, b: hb.id, f: s.f, x: s.x, y: s.y, unit: unit.id, what: 'дома' }; })();
  const wait = standBy(police, 0, police.door.x + 0.5, police.door.y + 0.5, 3, () => true);
  if (!spot || !wait) return undo();
  const put = (p: Person, stays: Stay[]) => { p.stays = stays; p.segs = null; p.appears = T0; };
  // The dead are nowhere in the town tonight: where he lies nobody has looked.
  if (hours.dead) { put(V, [{ place: { k: 'edge', x: city.exits[0].x, y: city.exits[0].y, what: 'вне района' }, until: Infinity }]); V.appears = Infinity; }
  else put(V, [{ place: sit, until: Infinity }]);
  put(H, [{ place: spot, until: Infinity }]);
  put(asker, [{ place: { k: 'in', b: police.id, f: wait.f, x: wait.x, y: wait.y, unit: -1, what: 'ждёт детектива' }, until: Infinity }]);

  // ---- his home ----
  const fl = b.floors[u.floor], mine = (x: number, y: number) => { const ri = fl.room[y * b.w + x]; return ri >= 0 && fl.rooms[ri].unit === u.id; };
  const furn = (kinds: string[]) => fl.furn.find((f) => kinds.includes(f.kind) && mine(f.x, f.y));
  const mid = (f: { x: number; y: number; w: number; h: number }) => ({ x: b.x + f.x + f.w / 2, y: b.y + f.y + f.h / 2 });
  const clue = (kind: Clue['kind'], at: { x: number; y: number }, name: string): Clue => ({ kind, b: b.id, f: u.floor, ...at, name, seen: false, taken: false, takeable: false, sent: false });
  let floor: { x: number; y: number } | null = null;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (mine(x, y) && fl.t[y * b.w + x] === FT.FLOOR && !fl.solid[y * b.w + x] && (!floor || Math.hypot(x - door.ix, y - door.iy) < Math.hypot(floor.x - door.ix, floor.y - door.iy)) && (x !== door.ix || y !== door.iy)) floor = { x, y };
  if (!floor) return undo();
  const pegs = furn(['coats']) ?? furn(['wardrobe', 'closet']), at = { x: b.x + floor.x + 0.5, y: b.y + floor.y + 0.5 };
  const surfaces: Surf[] = SURF.flatMap(([kind, kinds]) => { const f = furn(kinds); return f && f !== pegs ? [{ kind, ...mid(f), ...(f.flip ? { flip: true } : {}) }] : []; });
  surfaces.push({ kind: 'floor', ...at });
  const rng2 = new Rng(`rang ${city.seed} ${n}`);
  const lost: Lost = {
    then, asker, bond: asker.links.find((l) => l.to === V.id)?.kind ?? 'коллега', host: H, b: hb, unit, why, about, ...hours, held: hours.held as Held | undefined, rang: { t: (19 * 60 + rng2.int(0, 110)) * 60, min: rng2.int(2, 5) },
    work: mate ? { a: Math.round(a0), b: Math.round(b0), mate } : null, sum: rng.int(4, 14) * 50, rest: rng.int(3, 38), heard, saw,
  };
  // Whether he went or was made to have gone, there may be a word of it: that alone tells nothing.
  if (new Rng(`sent ${city.seed} ${n}`).chance(0.6)) lost.sent = hours.off.t - 40;
  // … nor does the bag: he who hides may go as he stands, and he who is led away does.
  if (hours.held || (!hours.dead && new Rng(`bare ${city.seed} ${n}`).chance(0.4))) lost.bare = true;
  if (!hours.held) delete lost.held;
  const dead = hours.dead, by2 = dead || hours.held;
  return {
    n, victim: V, killer: by2 ? H : V, suspects: by2 ? [{ p: H, motive: why === 'debt' ? 'debt' : 'grudge', killer: true }] : [], unit: u, b, address: homeAddress(city, u), house, stranger: false, frame: dead ? 'hidden' : hours.held ? 'held' : 'lost',
    ...(dead ? { tk: dead.tk, dep: hours.there, arr: hours.there, leave: dead.lie.out, back: dead.home, rough: [hours.there, dead.lie.out] as [number, number], win: [dead.tk - 1200, dead.tk + 1200] as [number, number] }
      : { tk: call, dep: call, arr: call, leave: call, back: call, rough: [call, call] as [number, number], win: [call, call] as [number, number] }), surfaces, call, caller: asker,
    heard: new Map(), saw: new Map(), glimpse: new Map(), gossip: new Map(), claim: by2 ? his : V.stays,
    clues: [clue('door', { x: b.x + door.x + 0.5, y: b.y + door.y + 0.5 }, house ? 'Входная дверь' : 'Дверь квартиры'), clue('pegs', pegs ? mid(pegs) : at, pegs?.kind === 'coats' || !pegs ? 'Вешалка' : 'Шкаф')],
    ...(by2 ? { weapon: 'бутылка', cause: WEAPON.bottle.cause, hand: { ...plainHand(kindOf(H, why === 'debt' ? 'debt' : 'grudge'), 'bottle', false), guest: 'print' as const, fibres: false, phoneGone: true, clean: true } } : { weapon: '', cause: '', hand: { ...plainHand('soft', 'knife', false), guest: 'print', fibres: false, nails: false, phoneGone: true, clean: true, own: true } as Case['hand'] }),
    body: { x: at.x, y: at.y, side: 'N' }, papers: [], phone: [], lost,
  };
}
/** Cannot take the telephone: asleep, or on the way out of town. */
const busyAsleep = (city: City, p: Person, t: number) => { const s = stayAt(city, p, t); return !!s && (s.act === 'sleep' || s.k === 'edge'); };
/** What one can be at for a whole evening. */
export const calm = (p: Place) => !p.act || p.act === 'tv' || p.act === 'pc';
const inHome = (p: Place, unit: number) => p.k === 'in' && p.unit === unit && p.act !== 'sleep';

// ---- in words ----

/** The word that came from his phone. */
export const MESSAGE = (V: Person) => `«${he(V, 'Уехал', 'Уехала')}, не ищите».`;
/** What is gone from his home, and what is not. */
export const PEGS = (V: Person, bare?: boolean, old = false) => `${cap(V.coatName)} ${old ? 'не висит, хотя на улице мороз' : 'на вешалке нет'}. ${bare ? 'Дорожная сумка стоит на верхней полке, пустая.' : `На верхней полке чистый прямоугольник${old ? ': там стояла сумка' : ', вокруг пыль'}.`} Зубная щётка на месте, цветы политы. Следов борьбы нет.`;
export const DOOR = 'Замок цел, запасной ключ подходит. Дверь закрыта снаружи, на два оборота.';

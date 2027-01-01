/**
 * Who has a gun, and what tells of it before anyone knocks at his door: the department's base, those who live by
 * him, what lies in his home. The rule the player can go by: whoever is armed has two signs at least that can be
 * learned without setting foot in his home, whoever is not has one at most. And how a man takes it when they come.
 *
 * It goes by the man, not by whether he did it: an innocent may keep a pistol, and a killer mostly has none.
 */
import type { City, Person } from './gen';
import type { Kind } from './grill';
import type { World } from './world';
import { Rng } from '../core/rng';
import { he } from './words';

/** `word`: said by whoever lives by him; `home`: found where he lives; the rest are the base's. */
export type SignKind = 'licence' | 'army' | 'threat' | 'gang' | 'word' | 'home';
export interface DangerSign { kind: SignKind; text: string; src: string }
/** Whom the detective sends for. */
export type Force = 'patrol' | 'swat';
/** `storm`: the armed squad is on him before he can shoot. */
export type Reaction = 'comply' | 'confess' | 'flee' | 'fight' | 'shoot' | 'storm';

const BASE = 'база отдела';
const dice = (city: City, p: Person, salt: number) => new Rng(city.seed * 131 + p.id * 7919 + salt);

/** Whether he has a gun: about one in five, more in the gangs; nobody in the first case (`n`). */
export function armed(city: City, p: Person, n: number): boolean {
  if (n === 1 || p.age < 20) return false;
  return dice(city, p, 1).next() < (p.gang !== undefined ? 0.6 : 0.2);
}

/** Those who know him from day to day: the same home, the same house, next door out in the suburb. */
export function livesBy(city: City, q: Person, p: Person): boolean {
  if (q === p || !q.resident || q.gone || q.home === null || p.home === null || q.age < 16) return false;
  const a = city.units[q.home], b = city.units[p.home];
  if (a.b === b.b) return true;
  const A = city.buildings[a.b].door, B = city.buildings[b.b].door;
  return b.kind === 'house' && a.kind === 'house' && Math.hypot(A.x - B.x, A.y - B.y) < 24;
}

/** Everything there is to learn of it, known or not. */
export function signsOf(city: City, p: Person, n: number): DangerSign[] {
  const r = dice(city, p, 2), out: DangerSign[] = [], gang = city.gangs.find((g) => g.id === p.gang);
  const base = (kind: SignKind, text: string) => { out.push({ kind, text, src: BASE }); };
  const years = Math.max(1, Math.min(p.age - 21, r.int(2, 14)));
  const TEXT: [SignKind, string][] = r.shuffle<[SignKind, string]>([
    ['licence', 'Лицензия на пистолет, действует.'],
    ['army', `${he(p, 'Служил', 'Служила')} в армии, стрелковая рота. ${years === 1 ? 'Год' : 'Лет'} на гражданке: ${years}.`],
    ['threat', 'Заявление: угроза оружием. До суда не дошло.'],
  ]);
  if (gang) base('gang', `На учёте: ${gang.name}, ${p.rank}.`);
  if (armed(city, p, n)) {
    if (!gang) base(...TEXT[0]);
    // A second one always, and never only behind his own door.
    if (city.people.some((q) => livesBy(city, q, p))) out.push({ kind: 'word', text: `${he(p, 'Его', 'Её')} видели с пистолетом.`, src: 'соседи' });
    else base(...TEXT[1]);
    out.push({ kind: 'home', text: r.chance(0.5) ? 'Дома пустая кобура.' : 'Дома коробка патронов.', src: 'осмотр жилья' });
  } else if (!gang && p.age > 23 && r.chance(0.22)) base(...TEXT.find(([k]) => k !== 'licence')!);
  return out;
}

const key = (kind: SignKind) => `arm:${kind}`;
/** What the department knows of it: the base's lines come with his name, the rest once learned. */
export function knownSigns(w: Pick<World, 'dossier'>, city: City, p: Person, n: number): DangerSign[] {
  const f = w.dossier?.[p.id]?.f;
  if (!f?.name) return [];
  return signsOf(city, p, n).filter((s) => s.src === BASE || !!f[key(s.kind)]).map((s) => ({ ...s, src: f[key(s.kind)]?.src ?? s.src }));
}
export const signField = key;

/** What someone who lives by him says of it, if there is anything. */
export function wordOf(city: City, q: Person, p: Person, n: number): string | null {
  if (!livesBy(city, q, p) || !signsOf(city, p, n).some((s) => s.kind === 'word')) return null;
  const it = he(p, 'него', 'неё');
  return [`У ${it} пистолет. Я ${he(q, 'видел', 'видела')}, под курткой.`, `И ещё: ${he(p, 'он', 'она')} держит дома пистолет. ${he(p, 'Сам хвастался', 'Сама хвасталась')}.`,
    `Вы осторожнее: у ${it} есть пистолет, это весь дом знает.`][(q.id + p.id) % 3];
}

/**
 * How he takes it. `r`: 0…1, his own luck; `guilty`: he did it. An innocent goes with anyone; one with a gun who
 * did it shoots at a patrol, and has no time to before the squad; the rest goes by the kind of man he is.
 */
export function reaction(kind: Kind, o: { guilty: boolean; armed: boolean; force: Force }, r: number): Reaction {
  if (!o.guilty) return 'comply';
  if (o.force === 'swat') return o.armed ? 'storm' : 'comply';
  if (o.armed) return 'shoot';
  const TABLE: Record<Kind, [Reaction, number][]> = {
    soft: [['confess', 0.5], ['comply', 1]], hot: [['fight', 0.65], ['flee', 0.85], ['confess', 1]], sly: [['comply', 0.6], ['flee', 1]],
    cold: [['comply', 0.45], ['flee', 0.8], ['fight', 1]], gang: [['flee', 0.55], ['fight', 1]],
  };
  return TABLE[kind].find(([, to]) => r < to)![0];
}

/** What can be put to him: a reason, a chance to, a refused swab — two of them, or the laboratory's match alone. */
export interface Grounds { list: string[]; match: boolean; /** Let go once already. */ again: boolean }
export const enough = (g: Grounds) => g.match || (!g.again && g.list.length >= 2);
/** Why he cannot be taken yet, said outright. */
export function lackOf(g: Grounds, street = false, rule = false): string {
  if (enough(g)) return '';
  if (g.again) return 'Его дело уже проверяли и человека отпустили. Второй раз хватит только совпадения в лаборатории: ДНК, одежда или обувь.';
  return `${rule ? '' : g.list.length ? `Есть только одно: ${g.list[0]}. ` : 'Против этого человека пока ничего нет. '}Нужны два основания из трёх: ${street ? 'неполный отпечаток на гильзе' : 'мотив'}, был рядом в то время, отказ сдать образец. Или одно совпадение в лаборатории.`;
}

/** The department's points lost by it. */
export const FINE = { hurt: 2, dead: 4, swat: 1, innocent: 1 };
/** Of those shot at, so many do not live. */
export const DIES = 0.15;

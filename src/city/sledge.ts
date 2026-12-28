/**
 * The sled itself (moved.ts has its tracks). It is the killer's own: when it was done he walked home for it, came back,
 * took her to the park and put it back where it always stands. So it is in his home still, with a notch in the right
 * runner; and the dust of the place it stands in was on her back. Other homes have sleds too, with other runners.
 *
 * Asked whether he has one, an innocent simply says so. The killer says he has none, and the recording, the thing itself
 * or somebody of his own home says otherwise; then he was taking out an old carpet.
 *
 * Nothing in the case rests on it. Only a case dealt with the sled fetched from home (`moved.sled`) has any of this.
 * Dice of its own, by the town and the home. Draft wording.
 */
import { Rng } from '../core/rng';
import { homeAt, type Case, type Note } from './case';
import type { Item } from './devices';
import { FT, T, type City, type Person, type RoomType } from './gen';
import { nameIn } from './speech';
import type { Ctx as AskCtx, Kind, Word } from './grill';
import type { HomeSpot } from './home';
import type { Moved } from './moved';
import { he } from './words';

/** The ride of one who was taken away on a sled out of a home: found (moved.ts), or hidden (hidden.ts). */
const tripOf = (k: Case): Moved | null => (k.moved?.sled ? k.moved : k.lost?.dead?.lie ?? null);

export interface Sledge {
  /** Whose home, and where in it: the town's tiles. */
  unit: number; b: number; f: number; x: number; y: number; room: RoomType;
  /** It left the tracks in the park. */
  his: boolean;
  /** Between the runners, cm, and what is to be seen on them. */
  gauge: number; look: string;
  dust: Dust;
}
type Dust = 'coal' | 'saw' | 'lime' | 'brick';
/** As the eye has it, and as those who know. */
const DUST: Record<Dust, { eye: string; ins: string; is: string }> = {
  coal: { eye: 'чёрной пыли', ins: 'угольной пыли', is: 'Угольная пыль' }, saw: { eye: 'мелких опилках', ins: 'сосновых опилках', is: 'Сосновые опилки' },
  lime: { eye: 'белой пыли', ins: 'извёстке', is: 'Извёстка' }, brick: { eye: 'рыжей крошке', ins: 'кирпичной крошке', is: 'Кирпичная крошка' },
};
/** Of those that were in no park. */
const OTHERS: [number, string][] = [[30, 'Полозья узкие и ровные.'], [38, 'Полозья широкие, краска на них цела.'], [34, 'Полозья ровные, в старой ржавчине.']];
/** How many homes have one. */
const SHARE = 0.45;

/** Where in a home it would stand: out of the way if there is such a place, in a corner by the wall. */
const ROOMS: RoomType[] = ['garage', 'storage', 'hall', 'living', 'studio', 'dining', 'study', 'bedroom', 'kitchen'];
const PLACE: Partial<Record<RoomType, { name: string; at: string }>> = {
  garage: { name: 'Угол в гараже', at: 'в гараже' }, storage: { name: 'Кладовка', at: 'в кладовке' }, hall: { name: 'Угол в прихожей', at: 'в прихожей' }, living: { name: 'Угол в гостиной', at: 'в гостиной' },
  studio: { name: 'Угол комнаты', at: 'в углу' }, dining: { name: 'Угол в столовой', at: 'в столовой' }, study: { name: 'Угол в кабинете', at: 'в кабинете' }, bedroom: { name: 'Угол в спальне', at: 'в спальне' }, kitchen: { name: 'Угол на кухне', at: 'на кухне' },
};
/** The hall upstairs is no place to hang a coat. */
const placeOf = (city: City, s: Sledge) => (s.room === 'hall' && s.f > 0 && city.units[s.unit].kind === 'house' ? { name: 'Угол в коридоре', at: 'наверху, в коридоре' } : PLACE[s.room]!);
export function cornerOf(city: City, unit: number): Pick<Sledge, 'b' | 'f' | 'x' | 'y' | 'room'> | null {
  const b = city.buildings[city.units[unit].b];
  let best: (Pick<Sledge, 'b' | 'f' | 'x' | 'y' | 'room'> & { w: number }) | null = null;
  b.floors.forEach((fl, f) => {
    const at = (x: number, y: number) => fl.t[y * b.w + x], open = (x: number, y: number) => at(x, y) === FT.FLOOR && !fl.solid[y * b.w + x];
    for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) {
      const r = fl.rooms[fl.room[y * b.w + x]], rank = r ? ROOMS.indexOf(r.type) : -1;
      if (rank < 0 || r.unit !== unit || !open(x, y)) continue;
      const by = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
      // Not in a doorway, and with room to come up to it.
      if (by.some(([dx, dy]) => at(x + dx, y + dy) === FT.DOOR) || !by.some(([dx, dy]) => open(x + dx, y + dy))) continue;
      // Against the far wall, in a corner of it for choice; in a home packed full, by any wall, or where there is room.
      const beside = at(x - 1, y) === FT.WALL || at(x + 1, y) === FT.WALL, w = (at(x, y - 1) === FT.WALL ? 0 : beside ? 200 : 400) + rank * 10 + (beside ? 0 : 4) + f;
      if (!best || w < best.w) best = { b: b.id, f, x: b.x + x + 0.5, y: b.y + y + 0.5, room: r.type, w };
    }
  });
  return best;
}

const kept = new WeakMap<Case, Map<number, Sledge | null>>();
/** The sled of this home; null: it has none. */
export function sledgeAt(k: Case, city: City, unit: number): Sledge | null {
  if (!tripOf(k) || unit === k.unit.id) return null;
  let had = kept.get(k);
  if (!had) kept.set(k, (had = new Map()));
  if (!had.has(unit)) had.set(unit, made(k, city, unit));
  return had.get(unit)!;
}
function made(k: Case, city: City, unit: number): Sledge | null {
  const his = unit === k.killer.home, rng = new Rng(`sled ${city.seed} ${unit}`), at = cornerOf(city, unit), all = Object.keys(DUST) as Dust[];
  if (!at || (!his && rng.next() > SHARE)) return null;
  const own = dustOf(city, k.killer.home!), [gauge, look] = his ? [34, 'На правом полозе глубокая зазубрина.'] : rng.pick(OTHERS);
  // The dust on her back is to be found in one home only.
  return { unit, ...at, his, gauge, look, dust: his ? own : rng.pick(all.filter((d) => d !== own)) };
}
const dustOf = (city: City, unit: number): Dust => new Rng(`dust ${city.seed} ${unit}`).pick(Object.keys(DUST) as Dust[]);

// ---- what it left ----

/** On the back of the dead one, at a glance. */
export const backOf = (k: Case, city: City) => (tripOf(k) ? ` Вся спина в ${DUST[dustOf(city, k.killer.home!)].eye}.` : '');
/** The examiner's word on it. */
export const dustSays = (k: Case, city: City) => (tripOf(k) ? `${DUST[dustOf(city, k.killer.home!)].is} на спине и в волосах ${he(k.victim, 'погибшего', 'погибшей')}. На снегу такого нет: это с досок, на которых тело везли. Так же пыльно будет там, где стоят санки.` : null);

/** Laid by the lab against the tracks from the park. */
export function matchSays(k: Case, city: City, p: Person, tracks: boolean): { text: string; his: boolean } {
  const s = p.home === null ? null : sledgeAt(k, city, p.home), V = k.victim;
  if (!s) return { text: `Санки, ${p.name}: сравнить не с чем.`, his: false };
  // Long under the snow: what it carried is on the thing itself.
  if (k.lost) return s.his
    ? { text: `Санки, ${p.name}: в щелях между досками кровь, ДНК ${nameIn(V, 'gen')}. Доски вытирали, верёвку стирали. На них везли тело.`, his: true }
    : { text: `Санки, ${p.name}: крови нет.`, his: false };
  if (!tracks) return { text: `Санки, ${p.name}: сравнить не с чем, следы полозьев ещё в парке.`, his: false };
  return s.his
    ? { text: `Санки, ${p.name}: следы в парке от них. Между полозьями те же 34 см, зазубрина на правом сходится. Доски в ${DUST[s.dust].ins}, такая же пыль на спине ${he(V, 'погибшего', 'погибшей')}. В щели между досками ${he(V, 'его', 'её')} кровь.`, his: true }
    : { text: `Санки, ${p.name}: следы в парке не от них. ${s.gauge === 34 ? 'Ширина та же, но полозья без зазубрины' : `Между полозьями ${s.gauge} см, а в парке 34`}. Крови нет.`, his: false };
}

/** The corner of a home it stands in, to be looked at when the home is searched. `p`: whose it is taken for. */
export function sledgeSpot(k: Case, city: City, unit: number, p: Person): HomeSpot | null {
  const s = sledgeAt(k, city, unit);
  if (!s) return null;
  const text = `Старые деревянные санки. ${s.look} Доски в ${DUST[s.dust].eye}.${s.his ? k.lost ? ' Верёвку недавно стирали.' : ' Верёвка ещё сырая.' : ' Верёвка сухая, на ней паутина.'}`;
  const it: Item = { art: 'sledge', name: 'Санки', x: 101, y: 23, said: text, shot: { art: s.his ? 'runnernick' : 'runner', name: 'Полоз санок', text }, ev: { key: `look:${unit}:sledge:${p.id}`, title: 'Осмотр жилья', text: `Санки: ${p.name}. ${text}`, tags: [], take: { kind: 'sledge', pid: p.id } } };
  return { id: `${unit}:corner0`, surf: 'corner', name: placeOf(city, s).name, items: [it], b: s.b, f: s.f, x: s.x, y: s.y, hw: 0.4, hh: 0.4, near: 1.3, of: [], bare: `У стены след от санок и пол в ${DUST[s.dust].eye}.` };
}

// ---- what is said of it ----

/** The tracks are known: before that nobody would think of asking. */
export const sledgeOn = (k: Case) => (k.lost ? !!k.lost.dead?.sled : !!tripOf(k) && k.clues.some((c) => c.kind === 'sled' && (c.seen || c.taken)));

const NONE: Record<Kind, (p: Person) => string> = {
  soft: () => 'Нет. Откуда у меня санки?', hot: () => 'Какие ещё санки?! Нет у меня ничего!', sly: (p) => `Нет. Из этого возраста я ${he(p, 'вышел', 'вышла')} давно.`, cold: () => 'Нет.', gang: () => 'Вы меня с кем-то путаете. Нет.',
};
/** Caught with it: a carpet, and nobody has seen it. */
const CARPET: Record<Kind, (p: Person) => string> = {
  soft: (p) => `Я… ${he(p, 'вспомнил', 'вспомнила')}. Да. Старый ковёр ${he(p, 'отвозил', 'отвозила')} на свалку. ${he(p, 'Испугался', 'Испугалась')}, что вы подумаете не то.`,
  hot: (p) => `Ну, есть санки! Ковёр я ${he(p, 'вёз', 'везла')}, на свалку! Старый ковёр! Теперь и мусор вывезти нельзя?!`,
  sly: (p) => `Ах, эти. ${he(p, 'Вывозил', 'Вывозила')} старый ковёр. Ночью, чтобы соседи не ворчали. Мелочь, вот и ${he(p, 'забыл', 'забыла')}.`,
  cold: (p) => `Да, есть. Я ${he(p, 'вывозил', 'вывозила')} старый ковёр.`, gang: (p) => `Ковёр ${he(p, 'вывозил', 'вывозила')}. Старый.`,
};
export const carpet = (kind: Kind, p: Person) => CARPET[kind](p);

/** Whether there is one at his home, as he says it. */
export function hasOne(k: Case, city: City, p: Person, kind: Kind): string {
  if (p === k.killer) return NONE[kind](p);
  const s = p.home === null ? null : sledgeAt(k, city, p.home), m = tripOf(k)!;
  if (!s) return 'Нет. Мне на них и кататься негде.';
  const { at } = placeOf(city, s);
  if (!s.his) return `Есть, старые. Стоят ${at}, с прошлой зимы их никто не трогал.`;
  // Of the killer's own home: he does not know what he is saying.
  return `Есть, стоят ${at}.${!k.lost && homeAt(city, p, (m.sled!.got + m.off) / 2) ? ' Вечером их, кстати, на месте не было. А потом опять стоят, и под ними лужа.' : ''}`;
}
/** What of the notes says that the killer has one after all. */
export const tellsOfSled = (k: Case, city: City, n: Note) => {
  const K = k.killer, by = city.people[Number(/^talk:(\d+):sled:/.exec(n.key)?.[1] ?? -1)];
  return (n.key === `cam:${K.id}` && n.text.includes('санками')) || (n.key === `lab:sledge:${K.id}` && n.tags.length > 0) || n.key.endsWith(`:sledge:${K.id}`)
    || (!!by && by !== K && by.home !== null && by.home === K.home);
};

/** Across the table (grill.ts). */
export function sledWord(c: AskCtx): Word {
  const { p, k } = c, a = he(p, '', 'а'), ask = 'У вас есть санки?', { has, owned, kind } = c.sled!;
  if (p !== k.killer) return { ask, say: has, claim: /^Есть/.test(has) ? 'Санки дома есть' : 'Санок нет', caught: '', early: 'И что? Санки у половины города.' };
  if (owned) return { ask, say: `Есть. ${he(p, 'Отвозил', 'Отвозила')} на них старый ковёр, я же говорил${a}.`, claim: `${he(p, 'Вёз', 'Везла')} на санках старый ковёр`, caught: 'Хорошо. Не было никакого ковра.', early: `Я же сказал${a}: ковёр.` };
  return { ask, say: has, claim: 'Санок нет', caught: carpet(kind, p), early: carpet(kind, p) };
}

// ---- drawn ----

/** Stood on its end by the wall, seen as the furniture is. */
export function drawSledge(g: CanvasRenderingContext2D, s: Sledge, vx: number, vy: number) {
  const x = Math.round(s.x * T - vx) - 5, y = Math.round((s.y + 0.4) * T - vy) - 21, px = (c: string, dx: number, dy: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
  px('rgba(0,0,0,.35)', -1, 19, 13, 4);
  px('#4e5866', 0, 1, 1, 20); px('#4e5866', 10, 1, 1, 20); px('#8a96a4', 0, 1, 1, 5); px('#8a96a4', 10, 1, 1, 5);
  for (const dx of [2, 5, 8]) { px('#7a4a24', dx - 1, 2, 2, 18); px('#a86a38', dx - 1, 2, 1, 18); }
  px('#5a3418', 1, 5, 9, 1); px('#5a3418', 1, 16, 9, 1);
  px('#c8b48a', 3, 0, 5, 1); px('#c8b48a', 2, 1, 1, 2); px('#c8b48a', 8, 1, 1, 2);
}

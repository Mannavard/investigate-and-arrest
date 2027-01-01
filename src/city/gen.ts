/**
 * Lab (dev only): a generated city district — streets, blocks, buildings with floors, flats and rooms,
 * residents with a night's schedule. Seeded: same seed, same city, same night.
 */
import { he } from './words';
import { MODELS, SALE_COLORS, SALE_IDS, modelFor, type ModelId } from './core/models';
import { Rng } from '../core/rng';
import { HOUSES, houseCells, houseMirror, planFits, planFlat, roomsOf, type Laid } from './plans';
import type { Side } from '../core/types';
import { FURNITURE } from '../data/furniture';
import { GARAGE, GARAGE_POSTS, GROUND_EXTRAS, POSTS, ROUNDS, STATION, type Piece, type Post, type StationFloor } from './precinct';
import { THING_DEFS } from './things';
import { WEATHER } from './season';
import { FACE_PALETTES, makeGenome, uniformColour, uniformFor, uniformNoun, type Genome, type Uniform } from '../render/faceGen';
import { WEAR, underFor, wearFor, wearName, wearOf, type Wear } from './wear';
import { giveFace } from '../render/portrait/faces';
import type { Headwear } from '../render/portrait/bust';
import { likeCast } from './cast';
import { bornPast, emptyPast, type PastBook } from './past';

export const T = 12;
export const ROAD = 8;
export const SW = 3;
export const BW = 30;
export const BH = 36;
/** Blocks across and down; what each one is, the district plan below (PLAN). */
export const NX = 6;
export const NY = 5;
/** The strip of neighbouring blocks shown around the district (not enterable). */
export const O = 7;
export const PX = ROAD + 2 * SW + BW;
export const PY = ROAD + 2 * SW + BH;
/**
 * The avenues (AVE tiles wide against a street's ROAD): from the kerb in, a wide pavement strip (2),
 * two lanes, a planted median (2), two lanes, the strip (2). No parking on them: a car stops only in a
 * pocket cut into the strip — at a bus stop, or before the door of what faces the avenue. As a town is
 * planned, they run along the edges of its districts, not through them: the north–south one between
 * the old town and the civic blocks, the east–west one between the town and the houses south of it.
 * The streets inside the districts are local: a lane each way, parking at both kerbs.
 */
export const AVE = 14;
export const AVE_X = [3];
export const AVE_Y = [3];
export const aveX = (i: number) => AVE_X.includes(i);
export const aveY = (j: number) => AVE_Y.includes(j);
/** How wide road i (north–south) and road j (east–west) are, in tiles. */
export const roadWX = (i: number) => (aveX(i) ? AVE : ROAD);
export const roadWY = (j: number) => (aveY(j) ? AVE : ROAD);
export const roadX = (i: number) => O + i * PX + (AVE - ROAD) * AVE_X.filter((a) => a < i).length;
export const roadY = (j: number) => O + j * PY + (AVE - ROAD) * AVE_Y.filter((a) => a < j).length;
export const MW = roadX(NX) + ROAD + O;
export const MH = roadY(NY) + ROAD + O;

/**
 * Ground. LAWN: a kept lawn (front and back yards; people keep to the paths, the detective may cross it);
 * DRIVE: a concrete driveway or garden path; WALL: the jail's perimeter wall (no one goes through).
 */
export const GD = { ROAD: 0, PARK: 1, WALK: 2, CROSS: 3, YARD: 4, GRASS: 5, LOT: 6, BLD: 7, INTER: 8, OUTER: 9, LAWN: 10, DRIVE: 11, WALL: 12 } as const;

/**
 * What a block is. core: the old town's heart — the bars, the restaurant, the diner, the market, shops
 * and cafés under flats; flats: blocks of flats; office: the offices; mall: the shopping centre on the
 * avenues' corner, its car park, flats behind; civic: the hospital and the bus station on the avenue;
 * police, court; park; suburb: houses on their own lots; woods: a belt of trees; prison.
 */
export type Role = 'core' | 'flats' | 'office' | 'mall' | 'civic' | 'police' | 'court' | 'park' | 'suburb' | 'woods' | 'prison'
  // rich: mansions on wide lots; industry: warehouses in their yards; towers: tall blocks of flats round a court.
  | 'rich' | 'industry' | 'towers';
/**
 * The district plan, north row first. West of the north–south avenue the old town: its heart round two
 * streets, the flats on its western edge, the park, the mall at the avenues' corner. East of it the
 * civic spine on the avenue — police, court, hospital and bus station — the offices and more flats
 * behind; in the north-east corner the rich, their mansions in big gardens behind hedges. West, past
 * the old flats, the towers of the new estate. South of the east–west avenue the houses round a green;
 * in the south-east the works and warehouses by the railway's yards, the prison beyond them.
 */
const PLAN: Role[][] = [
  ['flats', 'core', 'core', 'police', 'office', 'rich'],
  ['flats', 'core', 'core', 'court', 'office', 'rich'],
  ['towers', 'park', 'mall', 'civic', 'flats', 'woods'],
  ['towers', 'suburb', 'suburb', 'suburb', 'industry', 'industry'],
  ['suburb', 'suburb', 'park', 'suburb', 'industry', 'prison'],
];
export function blockRole(bx: number, by: number): Role { return PLAN[by][bx]; }
/** A crossing with lights: wherever an avenue is one of its roads. Two streets meet at a stop sign each way. */
export const litAt = (i: number, j: number) => aveX(i) || aveY(j);
/** The crossing (i, j) whose box or crosswalks hold tile (x, y), or null. */
export function crossingOf(x: number, y: number): [number, number] | null {
  let ci = -1, cj = -1;
  for (let i = 0; i <= NX; i++) if (x >= roadX(i) - 3 && x < roadX(i) + roadWX(i) + 3) ci = i;
  for (let j = 0; j <= NY; j++) if (y >= roadY(j) - 3 && y < roadY(j) + roadWY(j) + 3) cj = j;
  return ci < 0 || cj < 0 ? null : [ci, cj];
}
/** The block (bx, by) a tile lies in or beside (its pavement ring included), or null on a road. */
export function blockAt(x: number, y: number): { bx: number; by: number } | null {
  let bx = -1, by = -1;
  for (let i = 0; i < NX; i++) if (x >= roadX(i) + roadWX(i) && x < roadX(i + 1)) bx = i;
  for (let j = 0; j < NY; j++) if (y >= roadY(j) + roadWY(j) && y < roadY(j + 1)) by = j;
  return bx < 0 || by < 0 ? null : { bx, by };
}
export const FT = { VOID: 0, WALL: 1, FLOOR: 2, DOOR: 3, WIN: 4, STAIRS: 5 } as const;

/** Night window: 20:00 → 06:00 next day, in game seconds since midnight. */
export const T0 = 20 * 3600;
export const TEND = 30 * 3600;
/**
 * The city lives longer than the night: from 04:00 of the day of the night (everyone in bed) through the
 * next day to its night. The day before is lived before the player comes; cameras and alibis see it as it was.
 */
export const SIM0 = 4 * 3600;
const DAY = 24 * 3600;
/** The night liveNight last built (its day number): which days a rota works. */
let simDay = 0;
/** The shifts go by this night: put back once a city of another day has been built beside tonight's (lost.ts). */
export function asOf(day: number) { simDay = day; }
/** Walking speed, tiles per game second. */
export const SPEED = 1.1;

/**
 * Traffic lights, one clock for the whole district (game seconds): east-west green 30 s, yellow 3 s,
 * all red 2 s, then the same for north-south. Pedestrians cross with the cars running alongside
 * them, and step off the kerb only in the first part of that green, so they are over before the red.
 */
export const LIGHT_CYCLE = 70;
const GREEN = 30;
const YELLOW = 3;
const WALK = 20;
export type Signal = 'g' | 'y' | 'r';
const phaseOf = (horiz: boolean, t: number) => {
  const c = ((t % LIGHT_CYCLE) + LIGHT_CYCLE) % LIGHT_CYCLE;
  return horiz ? c : (c + LIGHT_CYCLE / 2) % LIGHT_CYCLE;
};
/** The car light for traffic running east-west (`horiz`) or north-south. */
export function signalAt(horiz: boolean, t: number): Signal {
  const c = phaseOf(horiz, t);
  return c < GREEN ? 'g' : c < GREEN + YELLOW ? 'y' : 'r';
}
/** The walk light for people going east-west (`horiz`, over the north-south roads) or north-south. */
export const walkAt = (horiz: boolean, t: number) => phaseOf(horiz, t) < WALK;
/** The pedestrian head, New York style: walking figure, then the flashing hand till the cars' red, then the steady hand. */
export type Ped = 'walk' | 'flash' | 'stop';
export function pedAt(horiz: boolean, t: number): Ped {
  const c = phaseOf(horiz, t);
  return c < WALK ? 'walk' : c < GREEN + YELLOW ? 'flash' : 'stop';
}
/** The earliest time ≥ t he may step onto a crossing going that way. */
export function nextWalk(horiz: boolean, t: number): number {
  const c = phaseOf(horiz, t);
  return c < WALK ? t : t + (LIGHT_CYCLE - c);
}

export type Kind = 'flat' | 'office' | 'bar' | 'shop' | 'laundry' | 'cafe' | 'restaurant' | 'diner'
  | 'mall' | 'market' | 'bus' | 'hospital' | 'police' | 'court' | 'house' | 'prison' | 'bank' | 'warehouse'
  /** The police garage behind the station's car park (see addPoliceGarage). */
  | 'depot';
export type RoomType =
  | 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'studio' | 'office' | 'hall' | 'storage'
  | 'bar' | 'shop' | 'laundry' | 'cafe' | 'restaurant' | 'diner'
  | 'mall' | 'market' | 'station' | 'reception' | 'ward' | 'precinct' | 'cells' | 'interview' | 'lobby' | 'courtroom' | 'wc'
  // The jail: one cell, the tier (the walkway in front of the cells), the visiting room.
  | 'cell' | 'tier' | 'visit'
  // The police station above the ground floor (precinct.ts).
  | 'bureau' | 'chief' | 'briefing' | 'observe' | 'evidence' | 'crimelab' | 'ballistics' | 'armoury' | 'locker' | 'breakroom'
  // A house's garage, built in at the front beside the hall.
  | 'garage'
  // A house's dining room: the table and its chairs, a sideboard.
  | 'dining'
  // A small room kept as a study: a desk with a computer, shelves of books, a chair to read in.
  | 'study'
  // A bank: the banking hall (tellers' line, waiting), the vault behind it.
  | 'bank' | 'vault';
/** Places that serve food or drink: a hall laid out as a set, customers seated, staff at their posts. */
export const EATERY: readonly Kind[] = ['bar', 'cafe', 'restaurant', 'diner'];
export const isEatery = (k: Kind) => EATERY.includes(k);

export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Room extends Rect { type: RoomType; unit: number }
/** `look`: how it is drawn where it stands (a restaurant's stove is a steel range), when not as `kind`. */
export interface Furn extends Rect {
  kind: string; side: Side; blocks: boolean; look?: string;
  /** Mirrored: a nightstand with its bed on the right as one faces the wall (its close-up); a bunk with its
   *  pillow at the right end as one faces the wall, not the left. */
  flip?: boolean;
}
export interface Floor { t: Uint8Array; room: Int16Array; rooms: Room[]; furn: Furn[]; solid: Uint8Array }
/** `house`: a whole house, every floor of it (its rooms carry the unit's id on each floor). */
export interface Unit { id: number; b: number; floor: number; label: string; kind: 'flat' | 'office' | 'biz' | 'house'; residents: number[] }
/** Somebody's home: a flat or a house. */
export const isHome = (u: Unit | undefined) => !!u && (u.kind === 'flat' || u.kind === 'house');
/** How a home is written: «Кленовая, 20, кв. 2», a house just by its address. */
export const homeAddress = (city: City, u: Unit) => `${city.buildings[u.b].address}${u.label ? `, ${u.label}` : ''}`;
export interface Building extends Rect {
  id: number;
  front: 'N' | 'S';
  kind: Kind;
  floors: Floor[];
  /** Global tile of the front door. */
  door: Pt;
  /** Local tiles of the stairs (same on every floor). */
  stairs: Pt[];
  /** The dog-leg stair, local tiles: flight A (up from this floor) in column `a`, flight B (up to this
   *  floor from the landing below) in `b`, the half-landing row `land`, flight rows nearest the landing first. */
  stair: { a: number; b: number; land: number; rows: number[] } | null;
  name: string;
  address: string;
  sign: { text: string; color: string } | null;
  roof: string;
  open: [number, number] | null;
  units: number[];
  /** A house's built-in garage: its overhead door in the front wall, local columns x0..x1. */
  garage?: { x0: number; x1: number } | null;
}
export interface Cam { id: number; b: number; x: number; y: number; dir: number; fov: number; range: number; name: string; poly: Pt[] }

export type Act = 'tv' | 'pc' | 'read' | 'cook' | 'eat' | 'bath' | 'sleep' | 'phone' | 'music' | 'chores' | 'toilet'
  // Away from home: what the figure is drawn doing.
  | 'drink' | 'serve' | 'smoke' | 'shop' | 'work' | 'wash' | 'bench';
export const ACT_TEXT: Record<Act, string> = {
  tv: 'смотрит телевизор', pc: 'за компьютером', read: 'читает', cook: 'готовит', eat: 'ужинает', bath: 'в ванной',
  sleep: 'спит', phone: 'говорит по телефону', music: 'слушает музыку', chores: 'занят по дому', toilet: 'в туалете',
  drink: 'выпивает', serve: 'за стойкой', smoke: 'курит', shop: 'выбирает товар', work: 'работает', wash: 'стирает', bench: 'сидит',
};

export type Place =
  | { k: 'in'; b: number; f: number; x: number; y: number; unit: number; what: string; act?: Act; pose?: 'sit' | 'lie'; side?: Side; /** Lying: length of the bed or sofa, tiles. */ span?: number }
  | { k: 'out'; x: number; y: number; what: string; act?: Act; pose?: 'sit' | 'lie' }
  | { k: 'edge'; x: number; y: number; what: string; act?: undefined; pose?: undefined };
export interface Stay { place: Place; until: number; /** A piece cut out of a longer stay for a call (order.ts): he does not move for it. */ call?: true }
export type Seg =
  | { k: 'stay'; place: Place; t0: number; t1: number }
  | { k: 'walk'; path: Int32Array; t0: number; t1: number; /** Arrival at each tile, and when he leaves it (later at a red light). */ at: Float64Array; go: Float64Array }
  /** Inside building `b`: each step packs (level, y, x), level = floor × 2 + (on the half-landing below it). */
  | { k: 'iwalk'; b: number; path: Int32Array; t0: number; t1: number; at: Float64Array }
  /** In the back of a car (`car`): wherever it is driving him. */
  | { k: 'ride'; car: Car; t0: number; t1: number };

/** A car with a job of its own (the patrol taking someone in, game/squad.ts): where it is now, world px. */
export interface Car {
  readonly color: string;
  readonly x: number;
  readonly y: number;
  readonly a: number;
}

/** A job: where, and the hours (seconds from midnight; `to` past 24 h runs into the next day). */
export interface Job { title: string; where: string; b: number | null; from: number; to: number }
/** What `to` is to this person: «жена», «коллега», «должник»… */
export interface Link { to: number; kind: string }
export type Status = 'работает' | 'пенсионер' | 'студент' | 'безработный';

/**
 * A street gang: its colour (every member's jacket), the place it hangs out in front of (`turf`, a
 * building), its boss and the rest.
 */
export interface Gang { id: number; name: string; cloth: number; jacket: string; turf: number; boss: number; members: number[] }

/**
 * Character, 0..1 each. temper: flares up, holds a grudge; greed: wants what others have, lives beyond his
 * means; nerve: would cross a line (and keeps calm after); loyal: keeps his word and his marriage.
 */
export interface Traits { temper: number; greed: number; nerve: number; loyal: number; vice: 'drink' | 'gamble' | 'drugs' | null }

export interface Person {
  id: number;
  name: string;
  sex: 'm' | 'f';
  age: number;
  genome: Genome;
  height: number;
  coat: string;
  coatName: string;
  /** Under the coat when it snows: what he is seen in indoors. None: the same as outside. */
  under?: Wear;
  hair: string;
  skin: string;
  bald: boolean;
  /** What he wears on his head when it rains or it is mild (with an umbrella, mostly nothing). */
  hat: 'hat' | 'hood' | 'cap' | 'beanie' | null;
  hatColor: string;
  /** His umbrella, if he owns one: out only in the rain (see dressed). */
  umbrella: string | null;
  umbrellaName: string;
  /** What he puts on in the snow: a knitted cap, the hood up, his hat, or nothing at all; its colour. */
  winterHat: 'beanie' | 'hood' | 'hat' | null;
  winterColor: string;
  /** A uniform's hat by name (фуражка, колпак), set by lookAt: `hat` alone would read as кепка / шляпа. */
  capName?: string;
  status: Status;
  job: Job | null;
  /** Work clothes the job puts on, worn only during the shift (see faceAt, lookAt). */
  work: { uniform: Uniform; cap: boolean } | null;
  /** Who he is inside, never shown as numbers: how quick to anger, to want, to dare, and what he can't leave alone. */
  traits: Traits;
  /** In a gang (its id), and his place in it. */
  gang?: number;
  rank?: 'главарь' | 'правая рука' | 'боец';
  /** In jail until this night (a short term); none: for years. */
  term?: number;
  /** Hurt (a fight, an accident): in a hospital bed until this night. */
  hurt?: number;
  /** His bar, if he has one: where he goes of an evening, more on a Friday or a Saturday. */
  haunt?: number;
  /** On the station's roster upstairs, every shift of it (see dutyCrew). */
  crew?: boolean;
  /** From the rest of the town: passes through the district on some nights (see liveNight). */
  town?: boolean;
  /** His bunk in the county jail, for as long as he is in. */
  cell?: Place & { k: 'in' };
  /** Tonight is his night off: the job is his, the evening his own (see liveNight, onShift). */
  off?: boolean;
  /** Out of the district's life after an earlier case: killed, or serving his sentence. See history.ts. */
  gone?: 'dead' | 'jail' | 'away';
  /** In the jail's orange from this time on, round the clock (an inmate; a convict once booked in). */
  inmate?: number;
  resident: boolean;
  home: number | null;
  links: Link[];
  /** What he does at home of an evening, most liked first. */
  habits: Act[];
  dog: boolean;
  sleepAt: number;
  stays: Stay[];
  segs: Seg[] | null;
  /** Called to his own door: the plan he goes back to after (see toDoor, fromDoor in move.ts). */
  away?: Seg[];
  /** Stopped by the detective since this time (talking): stays where he is until let go. */
  held?: number;
  /** Before this time he is off the map: no need to work out his walks yet. */
  appears: number;
  ox: number;
  oy: number;
}

export interface Parked extends Pt { horiz: boolean; color: string; model?: ModelId; a?: number; live?: boolean }

export interface City {
  seed: number;
  /** The night lived now, counted from the night the city was built (see liveNight). */
  day: number;
  /** People[0..base) are the city's own, kept from night to night; those after are tonight's passers-through. */
  base: number;
  ground: Uint8Array;
  bidx: Int16Array;
  buildings: Building[];
  units: Unit[];
  outer: (Rect & { roof: string })[];
  /**
   * `kind`: 'double' — two arms on a post down an avenue's median, one over each carriageway; 'arm' — a
   * kerb lamp, one arm out over the road toward (ax, ay); 'post' — a low post-top lantern (the suburb's
   * verges). None: a park / yard lamp, drawn by where it stands.
   */
  lamps: (Pt & { mode: 'ok' | 'flicker' | 'dead'; kind?: 'double' | 'arm' | 'post'; ax?: number; ay?: number })[];
  trees: (Pt & { r: number })[];
  benches: (Pt & { horiz: boolean })[];
  /**
   * Parked cars. `a`: the way its nose points (else square: horiz 0, upright π/2). `live`: drawn each
   * frame, not painted into the ground (the lot's cars for sale, his own car, the patrol at a scene).
   */
  parked: Parked[];
  /** Painted lines on the ground (bay lines in the car parks), world px. */
  stripes: { x: number; y: number; w: number; h: number }[];
  /** The used-car lot: one of the open lots, its cars for sale (live entries of `parked`). */
  dealer: (Rect & { front: 'N' | 'S'; cars: Parked[]; booth: Rect }) | null;
  /** The district's gangs (see makeGangs): who, where they hang out, in what colour. */
  gangs: Gang[];
  /** Bad blood between two gangs, 0..1, by `${a}-${b}` (a < b): rises with every fight (life.ts). */
  feud: Record<string, number>;
  /** Stories growing between two people (story.ts), by arcKey: the reason, whose it is, how many steps so far. */
  arcs: Record<string, { m: import('./case').Motive; a: number; b: number; n: number }>;
  /** Every step of every story so far, in order (the log's 'step' events). */
  steps: import('./story').Step[];
  /** Everyone's history: affairs, old matters, where the ties come from. Asked through past.ts only. */
  past: PastBook;
  puddles: (Pt & { rx: number; ry: number })[];
  /** Low clipped hedges (the avenues' medians), world px rectangles. */
  hedges: { x0: number; y0: number; x1: number; y1: number }[];
  decor: (Pt & { kind: 'hydrant' | 'bin' | 'dumpster' | 'manhole' | 'drain' | 'mailbox' | 'flag' | 'hoop' | 'shelter' | 'pool'; horiz?: boolean })[];
  /** Garden fences, world px: a line of boards between two points. */
  fences: { x0: number; y0: number; x1: number; y1: number; kind: 'wood' | 'picket' | 'wire' }[];
  /** The jail's wall and its towers, tiles: drawn as low boxes. */
  walls: (Rect & { tower: boolean })[];
  cams: Cam[];
  /** A piece of the pavement taped off tonight, and from when (street.ts): people go round it. */
  cordon?: { box: { x0: number; y0: number; x1: number; y1: number }; from: number };
  people: Person[];
  exits: Pt[];
  streetsH: string[];
  streetsV: string[];
}

const at = (x: number, y: number) => y * MW + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < MW && y < MH;

// ---- names ---------------------------------------------------------------------------------------

const MALE = ['Даниэль', 'Эрик', 'Лукас', 'Виктор', 'Томас', 'Феликс', 'Оскар', 'Марко', 'Адам', 'Йонас', 'Артур', 'Леон', 'Самуэль', 'Генри', 'Матиас', 'Пол', 'Рафаэль', 'Иван', 'Кристиан', 'Нико', 'Бруно', 'Эмиль', 'Габриэль', 'Отто'];
const FEMALE = ['Нора', 'Мира', 'Клара', 'Ева', 'Лина', 'Ирен', 'Софи', 'Хелена', 'Анна', 'Вера', 'Юлия', 'Марта', 'Ида', 'Элиза', 'Роза', 'Агата', 'Лея', 'Дана', 'Ингрид', 'Камила', 'Ольга', 'Тесса', 'Зоя', 'Петра'];
const LAST = ['Вос', 'Ланге', 'Беллами', 'Кольт', 'Харт', 'Мельер', 'Брандт', 'Остин', 'Ферро', 'Рейес', 'Новак', 'Дюпре', 'Келлер', 'Сторм', 'Вейл', 'Морено', 'Шайн', 'Бергман', 'Лоран', 'Хольм', 'Фишер', 'Ковач', 'Делакруа', 'Росси', 'Линд', 'Эванс', 'Мартен', 'Краус', 'Сальва', 'Блейк', 'Вендт', 'Галло'];
const STREETS_H = ['Портовая', 'Кленовый бульвар', 'Мельничная', 'Северная', 'Тополиная', 'Липовая'];
const STREETS_V = ['Каштановая', 'Литейная', 'Часовая', 'Озёрный бульвар', 'Садовая', 'Вязовая', 'Дубовая'];
const BARS = ['«Якорь»', '«Синяя сова»', '«Полночь»'];

/** Who rents an office building, and the people who work there (he, she). */
export const TENANTS: { name: string; titles: [string, string][] }[] = [
  { name: 'юридическая фирма «Харт и Вос»', titles: [['юрист', 'юрист'], ['помощник юриста', 'помощница юриста'], ['секретарь', 'секретарь']] },
  { name: 'страховая компания «Атлас»', titles: [['страховой агент', 'страховой агент'], ['оценщик', 'оценщица'], ['менеджер', 'менеджер']] },
  { name: 'нотариальная контора', titles: [['нотариус', 'нотариус'], ['помощник нотариуса', 'помощница нотариуса'], ['секретарь', 'секретарь']] },
  { name: 'агентство недвижимости «Ключ»', titles: [['риелтор', 'риелтор'], ['менеджер', 'менеджер']] },
  { name: 'микрофинансовая контора «Быстрые деньги»', titles: [['кредитный менеджер', 'кредитный менеджер'], ['коллектор', 'коллектор']] },
  { name: 'бухгалтерская фирма «Сигма»', titles: [['бухгалтер', 'бухгалтер'], ['аудитор', 'аудитор']] },
  { name: 'логистическая компания «Норд»', titles: [['логист', 'логист'], ['диспетчер', 'диспетчер'], ['менеджер', 'менеджер']] },
  { name: 'архитектурное бюро «Меридиан»', titles: [['архитектор', 'архитектор'], ['чертёжник', 'чертёжница']] },
];
const UMBRELLAS: [string, string][] = [
  ['#18181c', 'чёрный зонт'], ['#1e2e4a', 'синий зонт'], ['#5a1a22', 'бордовый зонт'], ['#34343a', 'серый зонт'],
  ['#2e4026', 'зелёный зонт'], ['#7a6420', 'жёлтый зонт'], ['#7a2246', 'розовый зонт'], ['#c8c4b8', 'белый зонт'],
];
/** A patrol car: drawn in its livery (paint.ts). */
/** The service cars' own colours, as the car models have them: a colour stands for its model. */
export const POLICE_CAR = MODELS.police.service!.color;
export const AMBULANCE = MODELS.ambulance.service!.color;

/**
 * A murder at a family house: the ambulance pulled up at the kerb across the path to the door, whoever
 * was parked there moved off. Only here may a car stand across a drive.
 */
export function sceneCars(city: City, b: Building): void {
  const g = city.ground;
  const dir = b.front === 'N' ? -1 : 1;
  let y = b.door.y;
  while (y > 0 && y < MH - 1 && g[at(b.door.x, y)] !== GD.PARK) y += dir;
  if (g[at(b.door.x, y)] !== GD.PARK) return;
  const ly = dir < 0 ? y - 1 : y;
  const lane = (x0: number) => { for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) if (g[at(x0 + k, ly + j)] !== GD.PARK) return false; return true; };
  const spots: number[] = [];
  // The ambulance, across the drive by the door if it must; the patrol cars are game/garage.ts's (scene).
  for (const x0 of [b.door.x - 2, b.door.x + 3, b.door.x - 7]) if (!spots.length && lane(x0)) spots.push(x0);
  const hit = (p: { x: number; y: number; horiz: boolean }, x0: number) => {
    const w = p.horiz ? 4 : 2, h = p.horiz ? 2 : 4;
    const px = p.x / T - w / 2, py = p.y / T - h / 2;
    return px < x0 + 4 && px + w > x0 && py < ly + 2 && py + h > ly;
  };
  city.parked = city.parked.filter((p) => !spots.some((x0) => hit(p, x0)));
  for (const x0 of spots) city.parked.push({ x: (x0 + 2) * T, y: (ly + 1) * T, horiz: true, color: AMBULANCE, model: 'ambulance' });
}
const CAR_COLORS = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#4a3a2a', '#7a7468', '#1e1e22', '#c8a030'];

// ---- ground ---------------------------------------------------------------------------------------

function fill(ground: Uint8Array, x: number, y: number, w: number, h: number, v: number) {
  for (let yy = Math.max(0, y); yy < Math.min(MH, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(MW, x + w); xx++) ground[at(xx, yy)] = v;
}

const blockRect = (bx: number, by: number): Rect => ({ x: roadX(bx) + roadWX(bx) + SW, y: roadY(by) + roadWY(by) + SW, w: BW, h: BH });

function layGround(ground: Uint8Array) {
  ground.fill(GD.OUTER);
  for (let by = -1; by <= NY; by++)
    for (let bx = -1; bx <= NX; bx++) {
      const r = blockRect(bx, by);
      fill(ground, r.x - SW, r.y - SW, r.w + 2 * SW, r.h + 2 * SW, GD.WALK);
      const role = bx < 0 || by < 0 || bx >= NX || by >= NY ? null : blockRole(bx, by);
      fill(ground, r.x, r.y, r.w, r.h, role === null ? GD.OUTER : role === 'suburb' || role === 'rich' || role === 'court' || role === 'towers' ? GD.LAWN : role === 'woods' ? GD.GRASS : role === 'industry' ? GD.LOT : GD.YARD);
    }
  for (let i = 0; i <= NX; i++) fill(ground, roadX(i), 0, roadWX(i), MH, GD.ROAD);
  for (let j = 0; j <= NY; j++) fill(ground, 0, roadY(j), MW, roadWY(j), GD.ROAD);
  // A street: parking along both kerbs. An avenue: the pavement out over its strips, the median planted.
  for (let i = 0; i <= NX; i++)
    for (let y = 0; y < MH; y++) {
      if (inHRoad(y)) continue;
      const x0 = roadX(i), w = roadWX(i);
      if (aveX(i)) { for (const dx of [0, 1, w - 2, w - 1]) ground[at(x0 + dx, y)] = GD.WALK; for (const dx of [6, 7]) ground[at(x0 + dx, y)] = GD.LAWN; }
      else for (const dx of [0, 1, w - 2, w - 1]) if (ground[at(x0 + dx, y)] === GD.ROAD) ground[at(x0 + dx, y)] = GD.PARK;
    }
  for (let j = 0; j <= NY; j++)
    for (let x = 0; x < MW; x++) {
      if (inVRoad(x)) continue;
      const y0 = roadY(j), h = roadWY(j);
      if (aveY(j)) { for (const dy of [0, 1, h - 2, h - 1]) ground[at(x, y0 + dy)] = GD.WALK; for (const dy of [6, 7]) ground[at(x, y0 + dy)] = GD.LAWN; }
      else for (const dy of [0, 1, h - 2, h - 1]) if (ground[at(x, y0 + dy)] === GD.ROAD) ground[at(x, y0 + dy)] = GD.PARK;
    }
  // The crossings: the box, and a crosswalk over each road into it (on an avenue, kerb to kerb over the
  // lanes and the median, the strips being pavement).
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++) {
      const x0 = roadX(i), w = roadWX(i), sx = aveX(i) ? 2 : 0;
      const y0 = roadY(j), h = roadWY(j), sy = aveY(j) ? 2 : 0;
      fill(ground, x0, y0, w, h, GD.INTER);
      fill(ground, x0 + sx, y0 - 3, w - 2 * sx, 3, GD.CROSS);
      fill(ground, x0 + sx, y0 + h, w - 2 * sx, 3, GD.CROSS);
      fill(ground, x0 - 3, y0 + sy, 3, h - 2 * sy, GD.CROSS);
      fill(ground, x0 + w, y0 + sy, 3, h - 2 * sy, GD.CROSS);
    }
  // In the suburb a strip of lawn runs between the kerb and the pavement (the corners stay paved).
  for (let by = 0; by < NY; by++)
    for (let bx = 0; bx < NX; bx++) {
      if (blockRole(bx, by) !== 'suburb' && blockRole(bx, by) !== 'rich') continue;
      const r = blockRect(bx, by);
      fill(ground, r.x, r.y - SW, r.w, 1, GD.LAWN);
      fill(ground, r.x, r.y + r.h + SW - 1, r.w, 1, GD.LAWN);
      fill(ground, r.x - SW, r.y, 1, r.h, GD.LAWN);
      fill(ground, r.x + r.w + SW - 1, r.y, 1, r.h, GD.LAWN);
    }
}

export const inVRoad = (x: number) => { for (let i = 0; i <= NX; i++) if (x >= roadX(i) && x < roadX(i) + roadWX(i)) return true; return false; };
export const inHRoad = (y: number) => { for (let j = 0; j <= NY; j++) if (y >= roadY(j) && y < roadY(j) + roadWY(j)) return true; return false; };
/** How a street is named in a line of text: «ул. Кленовая», but «Озёрный бульвар». */
export const streetLabel = (name: string) => (name.includes('бульвар') ? name : `ул. ${name}`);
/** The street nearest a point (tiles), by the middle of each road. */
export function streetNear(city: City, x: number, y: number): string {
  let best = city.streetsH[0];
  let bd = Infinity;
  for (let j = 0; j <= NY; j++) { const d = Math.abs(y - (roadY(j) + roadWY(j) / 2)); if (d < bd) { bd = d; best = city.streetsH[j]; } }
  for (let i = 0; i <= NX; i++) { const d = Math.abs(x - (roadX(i) + roadWX(i) / 2)); if (d < bd) { bd = d; best = city.streetsV[i]; } }
  return best;
}

// ---- floors ---------------------------------------------------------------------------------------

function newFloor(w: number, h: number): Floor {
  const t = new Uint8Array(w * h).fill(FT.FLOOR);
  for (let x = 0; x < w; x++) { t[x] = FT.WALL; t[(h - 1) * w + x] = FT.WALL; }
  for (let y = 0; y < h; y++) { t[y * w] = FT.WALL; t[y * w + w - 1] = FT.WALL; }
  return { t, room: new Int16Array(w * h).fill(-1), rooms: [], furn: [], solid: new Uint8Array(w * h) };
}

function addRoom(f: Floor, w: number, r: Rect, type: RoomType, unit: number): number {
  const id = f.rooms.length;
  f.rooms.push({ ...r, type, unit });
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) f.room[y * w + x] = id;
  return id;
}

/**
 * Where a building's windows go, along one wall `n` tiles long: every `step` tiles, centred, the same on
 * every floor (the walls' end tiles and the corners stay blank).
 */
export function rhythm(n: number, step: number): Set<number> {
  const out = new Set<number>();
  if (n < 5) return out;
  const k = Math.floor((n - 5) / step) + 1;
  const s0 = 2 + Math.floor((n - 5 - (k - 1) * step) / 2);
  for (let i = 0; i < k; i++) out.add(s0 + i * step);
  return out;
}
/** A building's window columns (front and back) and rows (the sides). */
export interface Grid { cols: Set<number>; rows: Set<number> }

/** Splits a region into rooms with walls between them; returns the leaf rects. A wall never runs where a window is (`grid`). */
function bsp(rng: Rng, f: Floor, w: number, r: Rect, depth: number, out: Rect[], splits: { v: boolean; p: number; r: Rect }[], grid?: Grid) {
  const canV = r.w >= 6;
  const canH = r.h >= 6;
  if (depth <= 0 || (!canV && !canH)) { out.push(r); return; }
  const v = canV && canH ? (r.w === r.h ? rng.chance(0.5) : r.w > r.h) : canV;
  // Where the wall may go: not on a window's line, if there is any other place.
  const at = (a: number, b: number, bad?: Set<number>) => { const all: number[] = []; for (let i = a; i <= b; i++) all.push(i); const ok = all.filter((i) => !bad?.has(i)); return rng.pick(ok.length ? ok : all); };
  if (v) {
    const p = at(r.x + 2, r.x + r.w - 3, grid?.cols);
    for (let y = r.y; y < r.y + r.h; y++) f.t[y * w + p] = FT.WALL;
    splits.push({ v, p, r });
    bsp(rng, f, w, { x: r.x, y: r.y, w: p - r.x, h: r.h }, depth - 1, out, splits, grid);
    bsp(rng, f, w, { x: p + 1, y: r.y, w: r.x + r.w - 1 - p, h: r.h }, depth - 1, out, splits, grid);
  } else {
    const p = at(r.y + 2, r.y + r.h - 3, grid?.rows);
    for (let x = r.x; x < r.x + r.w; x++) f.t[p * w + x] = FT.WALL;
    splits.push({ v, p, r });
    bsp(rng, f, w, { x: r.x, y: r.y, w: r.w, h: p - r.y }, depth - 1, out, splits, grid);
    bsp(rng, f, w, { x: r.x, y: p + 1, w: r.w, h: r.y + r.h - 1 - p }, depth - 1, out, splits, grid);
  }
}

const FLAT_TYPES: Record<number, RoomType[]> = {
  1: ['studio'], 2: ['studio', 'bathroom'], 3: ['living', 'bedroom', 'bathroom'], 4: ['living', 'bedroom', 'kitchen', 'bathroom'],
};

/**
 * A dog-leg stair at the back of the corridor, canonical (front at the bottom): columns c (flight A,
 * up from this floor) and c + 1 (flight B, up from the landing below to this floor), STAIR_ROWS
 * flight rows and the half-landing on row 1 across both. Nothing goes up from the top floor (A is a
 * wall there) and nothing comes up to the ground floor (B is a wall).
 */
export const STAIR_ROWS = 2;
function layStair(f: Floor, w: number, c: number, level: number, top: boolean) {
  f.t[w + c] = FT.STAIRS;
  f.t[w + c + 1] = FT.STAIRS;
  for (let y = 2; y < 2 + STAIR_ROWS; y++) {
    f.t[y * w + c] = top ? FT.WALL : FT.STAIRS;
    f.t[y * w + c + 1] = level === 0 ? FT.WALL : FT.STAIRS;
  }
}

/** Corridor + flats (or offices) on both sides. Canonical: front at the bottom. */
function layFlats(rng: Rng, f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, kind: 'flat' | 'office', mkUnit: () => number, grid?: Grid) {
  if (c > 1) for (let y = 1; y < h - 1; y++) f.t[y * w + c - 1] = FT.WALL;
  for (let y = 1; y < h - 1; y++) f.t[y * w + c + 2] = FT.WALL;
  addRoom(f, w, { x: c, y: 1, w: 2, h: h - 2 }, 'hall', -1);
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
  else f.t[(h - 1) * w + c] = FT.WIN;
  if (multi) layStair(f, w, c, level, top);
  const regions: { r: Rect; wallX: number; side: -1 | 1 }[] = [];
  if (c > 1) regions.push({ r: { x: 1, y: 1, w: c - 2, h: h - 2 }, wallX: c - 1, side: -1 });
  regions.push({ r: { x: c + 3, y: 1, w: w - 4 - c, h: h - 2 }, wallX: c + 2, side: 1 });
  for (const { r, wallX, side } of regions) {
    if (r.w < 3) continue;
    const unit = mkUnit();
    // A home is laid from the library of real plans (plans.ts); the random cut below is the fallback, and offices'.
    if (kind === 'flat') {
      const entryOk = (row: number) => {
        const y = r.y + row;
        return !((side < 0 && y <= 2) || (multi && y <= 1 + STAIR_ROWS)) && f.t[y * w + wallX - side] !== FT.WALL;
      };
      const windowed = (x0: number, x1: number, yy: number) => {
        if (yy !== 1 && yy !== h - 2) return false;
        for (let x = Math.max(2, x0); x <= Math.min(w - 3, x1); x++) if (grid?.cols.has(x) ?? true) return true;
        return false;
      };
      const score = (l: Laid) => l.rooms.reduce((s, q) => {
        const lit = windowed(r.x + q.x, r.x + q.x + q.w - 1, r.y + q.y) || windowed(r.x + q.x, r.x + q.x + q.w - 1, r.y + q.y + q.h - 1);
        return s + (lit ? (q.type === 'kitchen' ? 1 : q.type === 'living' || q.type === 'bedroom' || q.type === 'studio' ? 3 : 0) : 0);
      }, 0);
      const plan = planFlat(rng, r.w, r.h, side < 0, entryOk, score);
      if (plan) {
        plan.cells.forEach((row, yy) => row.forEach((ch, xx) => {
          f.t[(r.y + yy) * w + r.x + xx] = ch === '#' ? FT.WALL : ch === '+' ? FT.DOOR : FT.FLOOR;
        }));
        for (const q of plan.rooms) addRoom(f, w, { x: r.x + q.x, y: r.y + q.y, w: q.w, h: q.h }, q.type, unit);
        f.t[(r.y + rng.pick(plan.entries)) * w + wallX] = FT.DOOR;
        continue;
      }
    }
    const leaves: Rect[] = [];
    const splits: { v: boolean; p: number; r: Rect }[] = [];
    bsp(rng, f, w, r, 2, leaves, splits, grid);
    for (const s of splits) {
      const opts: Pt[] = [];
      if (s.v) {
        for (let y = s.r.y; y < s.r.y + s.r.h; y++) if (f.t[y * w + s.p - 1] === FT.FLOOR && f.t[y * w + s.p + 1] === FT.FLOOR) opts.push({ x: s.p, y });
      } else {
        for (let x = s.r.x; x < s.r.x + s.r.w; x++) if (f.t[(s.p - 1) * w + x] === FT.FLOOR && f.t[(s.p + 1) * w + x] === FT.FLOOR) opts.push({ x, y: s.p });
      }
      const d = opts.length ? rng.pick(opts) : s.v ? { x: s.p, y: s.r.y + 1 } : { x: s.r.x + 1, y: s.p };
      f.t[d.y * w + d.x] = FT.DOOR;
    }
    const sorted = leaves.slice().sort((a, b) => b.w * b.h - a.w * a.h);
    const types = kind === 'office'
      ? sorted.map((_, i) => (i > 0 && i === sorted.length - 1 && sorted.length >= 3 ? 'storage' : 'office') as RoomType)
      : FLAT_TYPES[Math.min(4, sorted.length)] ?? FLAT_TYPES[4];
    sorted.forEach((lr, i) => addRoom(f, w, lr, types[i] ?? 'bedroom', unit));
    // Entry from the corridor.
    const rows: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      // Not into the stairwell.
      if ((side < 0 && y <= 2) || (multi && y <= 1 + STAIR_ROWS)) continue;
      if (f.t[y * w + wallX + side] === FT.FLOOR && f.t[y * w + wallX - side] !== FT.WALL) rows.push(y);
    }
    // Prefer the living room / biggest room.
    const best = rows.filter((y) => { const ri = f.room[y * w + wallX + side]; return ri >= 0 && f.rooms[ri].type !== 'bathroom' && f.rooms[ri].type !== 'storage'; });
    const y = rng.pick(best.length ? best : rows.length ? rows : [Math.floor(h / 2)]);
    f.t[y * w + wallX] = FT.DOOR;
  }
}

/**
 * A house's rooms by size, biggest first; the smallest are bathrooms. Downstairs the living room, the
 * kitchen, then a study or a guest room; upstairs the bedrooms. A one-storey house has it all on one floor.
 */
function houseTypes(n: number, level: number, multi: boolean): RoomType[] {
  const baths = n >= 6 ? 2 : n >= 2 ? 1 : 0;
  const head: RoomType[] = !multi ? ['living', 'kitchen'] : level === 0 ? ['living', 'kitchen', 'office'] : [];
  const out: RoomType[] = [];
  for (let i = 0; i < n - baths; i++) out.push(head[i] ?? 'bedroom');
  for (let i = 0; i < baths; i++) out.push('bathroom');
  return out;
}

/**
 * One floor of a family house (canonical: street at the bottom), a centre-hall plan: the hall runs from
 * the front door to the stairs at the back, the rooms either side of it, each side reached by one door
 * from the hall and its rooms opening one into another. Every room, the hall too, is the household's (`unit`).
 */
/** A floor of a house laid from its real plan (plans.ts HOUSES): the rooms as drawn, the front door, the stair. */
function layHousePlan(f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, unit: number, cells: string[][]) {
  cells.forEach((row, y) => row.forEach((ch, x) => { f.t[(y + 1) * w + x + 1] = ch === '#' ? FT.WALL : ch === '+' ? FT.DOOR : FT.FLOOR; }));
  for (const q of roomsOf(cells)) addRoom(f, w, { x: q.x + 1, y: q.y + 1, w: q.w, h: q.h }, q.type, unit);
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
  if (multi) layStair(f, w, c, level, top);
}

function layHouse(rng: Rng, f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, unit: number, garage: { x0: number; x1: number } | null = null, grid?: Grid) {
  if (c > 1) for (let y = 1; y < h - 1; y++) f.t[y * w + c - 1] = FT.WALL;
  if (c + 2 < w - 1) for (let y = 1; y < h - 1; y++) f.t[y * w + c + 2] = FT.WALL;
  addRoom(f, w, { x: c, y: 1, w: 2, h: h - 2 }, 'hall', unit);
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
  if (multi) layStair(f, w, c, level, top);
  const sides: { r: Rect; wallX: number; side: -1 | 1 }[] = [];
  if (c - 2 >= 3) sides.push({ r: { x: 1, y: 1, w: c - 2, h: h - 2 }, wallX: c - 1, side: -1 });
  if (w - 4 - c >= 3) sides.push({ r: { x: c + 3, y: 1, w: w - 4 - c, h: h - 2 }, wallX: c + 2, side: 1 });
  const leaves: Rect[] = [];
  // The garage, downstairs at the front on its side: walled off, a door at its back into the room behind
  // (the laundry) and one into the house — the hall, or the room beside it.
  const G = level === 0 && garage ? garage : null;
  const regions: { r: Rect; depth: number }[] = [];
  for (const { r, wallX } of sides) {
    const gside = G && G.x0 >= r.x && G.x1 < r.x + r.w;
    if (!gside) { regions.push({ r, depth: r.w >= 8 && rng.chance(0.5) ? 2 : 1 }); continue; }
    const gy = h - 1 - GARAGE_D;
    for (let x = G.x0; x <= G.x1; x++) f.t[gy * w + x] = FT.WALL;
    const inner = G.x0 === r.x ? G.x1 + 1 : G.x0 - 1;
    const besideW = r.w - (G.x1 - G.x0 + 1) - 1;
    if (besideW >= 2) for (let y = 1; y < h - 1; y++) f.t[y * w + inner] = FT.WALL;
    addRoom(f, w, { x: G.x0, y: gy + 1, w: G.x1 - G.x0 + 1, h: GARAGE_D - 1 }, 'garage', unit);
    leaves.push({ x: G.x0, y: 1, w: G.x1 - G.x0 + 1, h: gy - 1 });
    // Into the room behind (the laundry) at the hall's end of the garage, leaving the back wall for the bench.
    f.t[gy * w + (Math.abs(G.x1 - wallX) < Math.abs(G.x0 - wallX) ? G.x1 : G.x0)] = FT.DOOR;
    if (besideW >= 2) {
      const bx0 = G.x0 === r.x ? inner + 1 : r.x;
      regions.push({ r: { x: bx0, y: 1, w: besideW, h: h - 2 }, depth: 1 });
      f.t[(h - 4) * w + inner] = FT.DOOR;
      // The room behind the garage opens onto the room beside it too.
      f.t[Math.max(1, gy - 1) * w + inner] = FT.DOOR;
    } else f.t[(h - 4) * w + wallX] = FT.DOOR;
  }
  for (const { r, depth } of regions) {
    const splits: { v: boolean; p: number; r: Rect }[] = [];
    // Rooms of a decent size, as in a real house: a narrow side is split once, a wide one maybe twice.
    bsp(rng, f, w, r, depth, leaves, splits, grid);
    for (const s of splits) {
      const opts: Pt[] = [];
      if (s.v) { for (let y = s.r.y; y < s.r.y + s.r.h; y++) if (f.t[y * w + s.p - 1] === FT.FLOOR && f.t[y * w + s.p + 1] === FT.FLOOR) opts.push({ x: s.p, y }); }
      else for (let x = s.r.x; x < s.r.x + s.r.w; x++) if (f.t[(s.p - 1) * w + x] === FT.FLOOR && f.t[(s.p + 1) * w + x] === FT.FLOOR) opts.push({ x, y: s.p });
      const d = opts.length ? rng.pick(opts) : s.v ? { x: s.p, y: s.r.y + 1 } : { x: s.r.x + 1, y: s.p };
      f.t[d.y * w + d.x] = FT.DOOR;
    }
  }
  const sorted = leaves.slice().sort((a, b) => b.w * b.h - a.w * a.h);
  const types = houseTypes(sorted.length, level, multi);
  sorted.forEach((lr, i) => addRoom(f, w, lr, types[i], unit));
  for (const { wallX, side } of sides) {
    const rows: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      if (multi && y <= 1 + STAIR_ROWS) continue;
      if (f.t[y * w + wallX + side] === FT.FLOOR) rows.push(y);
    }
    // Into the garage from the hall only by its own door (laid above).
    const best = rows.filter((y) => { const ri = f.room[y * w + wallX + side]; return ri >= 0 && f.rooms[ri].type !== 'bathroom' && f.rooms[ri].type !== 'garage'; });
    if (!best.length && rows.some((y) => f.rooms[f.room[y * w + wallX + side]]?.type === 'garage')) continue;
    f.t[rng.pick(best.length ? best : rows.length ? rows : [h - 2]) * w + wallX] = FT.DOOR;
  }
}

/**
 * A floor of the county jail (canonical: street at the bottom), as small jails are planned. A spine runs
 * from the front door to the stairs at the back. Across it at the back is the cell block: on each side
 * of the spine a row of cells against the back wall and a row facing them over the tier (the walkway),
 * each cell two tiles wide with a barred front onto the tier. One door leads from the front into the
 * block. At the front, off the spine: the visiting room and the officers' room (upstairs: offices).
 */
const JAIL_BLOCK = 11;
function layJail(f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, unit: number) {
  const W = (x: number, y: number) => { f.t[y * w + x] = FT.WALL; };
  for (let y = 1; y < h - 1; y++) { W(c - 1, y); W(c + 2, y); }
  for (let x = 1; x < w - 1; x++) W(x, JAIL_BLOCK);
  addRoom(f, w, { x: c, y: 1, w: 2, h: JAIL_BLOCK - 1 }, 'hall', unit);
  addRoom(f, w, { x: c, y: JAIL_BLOCK + 1, w: 2, h: h - 2 - JAIL_BLOCK }, 'hall', unit);
  f.t[JAIL_BLOCK * w + c + 1] = FT.DOOR;
  for (const [x0, x1, wallX] of [[1, c - 2, c - 1], [c + 3, w - 2, c + 2]]) {
    if (x1 - x0 < 1) continue;
    // The tier, rows 5–6, and its door from the spine.
    addRoom(f, w, { x: x0, y: 5, w: x1 - x0 + 1, h: 2 }, 'tier', unit);
    f.t[5 * w + wallX] = FT.DOOR;
    // Cells: rows 1–4 (bars on row 4) and 7–10 (bars on row 7), walls between.
    let x = x0;
    for (; x + 1 <= x1; x += 3) {
      addRoom(f, w, { x, y: 1, w: 2, h: 4 }, 'cell', unit);
      addRoom(f, w, { x, y: 7, w: 2, h: 4 }, 'cell', unit);
      if (x + 2 <= x1) for (const y of [1, 2, 3, 4, 7, 8, 9, 10]) W(x + 2, y);
    }
    // A last column too narrow for a cell is wall.
    for (let xx = x; xx <= x1; xx++) for (const y of [1, 2, 3, 4, 7, 8, 9, 10]) if (f.room[y * w + xx] < 0) W(xx, y);
  }
  const fy = JAIL_BLOCK + 1;
  const fh = h - 2 - JAIL_BLOCK;
  addRoom(f, w, { x: 1, y: fy, w: c - 2, h: fh }, level === 0 ? 'visit' : 'office', unit);
  addRoom(f, w, { x: c + 3, y: fy, w: w - 4 - c, h: fh }, 'office', unit);
  f.t[(fy + 1) * w + c - 1] = FT.DOOR;
  f.t[(fy + 1) * w + c + 2] = FT.DOOR;
  if (multi) layStair(f, w, c, level, top);
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
}

/** Ground floor of a shop, bar, laundry or café: one hall at the front, back room(s), stairs up if any. */
function layBiz(f: Floor, w: number, h: number, c: number, kind: RoomType, multi: boolean, mkUnit: () => number) {
  // Back rooms are as deep as the stairwell; a wall, then the hall to the front.
  const B = 1 + STAIR_ROWS;
  for (let x = 1; x < w - 1; x++) f.t[(B + 1) * w + x] = FT.WALL;
  let k = -1;
  if (c + 3 <= w - 5) { k = c + 3; for (let y = 1; y <= B; y++) f.t[y * w + k] = FT.WALL; }
  const unit = mkUnit();
  addRoom(f, w, { x: 1, y: B + 2, w: w - 2, h: h - B - 3 }, kind, unit);
  if (multi) {
    // The stairwell walled off from the storeroom; the stairs open straight onto the hall.
    for (let y = 1; y <= B; y++) { if (c - 1 >= 1) f.t[y * w + c - 1] = FT.WALL; f.t[y * w + c + 2] = FT.WALL; }
    if (c - 2 >= 1) { addRoom(f, w, { x: 1, y: 1, w: c - 2, h: B }, 'storage', unit); f.t[(B + 1) * w + c - 2] = FT.DOOR; }
    layStair(f, w, c, 0, false);
    f.t[(B + 1) * w + c] = FT.DOOR;
  } else {
    addRoom(f, w, { x: 1, y: 1, w: k < 0 ? w - 2 : k - 1, h: B }, 'storage', unit);
    f.t[(B + 1) * w + c + 1] = FT.DOOR;
  }
  if (k > 0) {
    addRoom(f, w, { x: k + 1, y: 1, w: w - 2 - k, h: B }, 'bathroom', unit);
    f.t[(B + 1) * w + k + 2] = FT.DOOR;
  }
  f.t[(h - 1) * w + c + 1] = FT.DOOR;
}

/**
 * Ground floor of a venue on a deep lot (canonical: street at the bottom). At the back, DEEP_BACK rows:
 * the kitchen on one side, a storeroom on the other, and between them a two-wide service corridor
 * (with the stairs up at its end, if there are floors above) that opens onto the hall. The hall takes
 * the rest, out to the street windows.
 */
const DEEP_BACK = 8;
function layEatery(f: Floor, w: number, h: number, c: number, kind: RoomType, multi: boolean, mkUnit: () => number) {
  // A bar keeps its kegs and crates in back; the others cook.
  layDeep(f, w, h, c, { hall: kind, left: kind === 'bar' ? 'storage' : 'kitchen', right: 'storage' }, multi, 0, false, mkUnit);
}
function layDeep(f: Floor, w: number, h: number, c: number, L: DeepLevel, multi: boolean, level: number, top: boolean, mkUnit: () => number) {
  // As in a real plan: the public toilets (men's and women's, each a toilet and a basin) open off the
  // hall on the wider side of the back, with that side's own room behind them; the other side's room
  // opens onto the hall and the service corridor.
  const D = DEEP_BACK;
  const W = (x: number, y: number) => { f.t[y * w + x] = FT.WALL; };
  for (let x = 1; x < w - 1; x++) W(x, D + 1);
  for (let y = 1; y <= D; y++) { if (c - 1 >= 1) W(c - 1, y); W(c + 2, y); }
  const unit = mkUnit();
  addRoom(f, w, { x: 1, y: D + 2, w: w - 2, h: h - D - 3 }, L.hall, unit);
  addRoom(f, w, { x: c, y: 1, w: 2, h: D }, 'hall', unit);
  const lw = c - 2;
  const rx = c + 3;
  const rw = w - 2 - rx + 1;
  const wcRight = rw >= lw;
  const [wx, ww] = wcRight ? [rx, rw] : [1, lw];
  const WC = 3; // rows of toilets, at the bottom of the back
  const top0 = D - WC; // wall row between the toilets and the room behind
  if (ww >= 3) {
    for (let x = wx; x < wx + ww; x++) W(x, top0);
    if (ww >= 5) {
      // Two toilets side by side, a wall between.
      const half = Math.floor((ww - 1) / 2);
      for (let y = top0 + 1; y <= D; y++) W(wx + half, y);
      addRoom(f, w, { x: wx, y: top0 + 1, w: half, h: WC }, 'wc', unit);
      addRoom(f, w, { x: wx + half + 1, y: top0 + 1, w: ww - half - 1, h: WC }, 'wc', unit);
      f.t[(D + 1) * w + wx] = FT.DOOR;
      f.t[(D + 1) * w + wx + ww - 1] = FT.DOOR;
    } else {
      addRoom(f, w, { x: wx, y: top0 + 1, w: ww, h: WC }, 'wc', unit);
      f.t[(D + 1) * w + wx + Math.floor(ww / 2)] = FT.DOOR;
    }
    // The room behind, off the corridor (below the stairs).
    addRoom(f, w, { x: wx, y: 1, w: ww, h: top0 - 1 }, wcRight ? L.right : L.left, unit);
    f.t[(top0 - 1) * w + (wcRight ? c + 2 : c - 1)] = FT.DOOR;
  }
  // The other side: one room, onto the hall and the corridor.
  const [ox, ow] = wcRight ? [1, lw] : [rx, rw];
  if (ow >= 1) {
    addRoom(f, w, { x: ox, y: 1, w: ow, h: D }, wcRight ? L.left : L.right, unit);
    f.t[(D + 1) * w + (wcRight ? ox + ow - 1 : ox)] = FT.DOOR;
    f.t[(D - 1) * w + (wcRight ? c - 1 : c + 2)] = FT.DOOR;
  }
  if (multi) layStair(f, w, c, level, top);
  f.t[(D + 1) * w + c + 1] = FT.DOOR;
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
  if (L.hall === 'mall') layShopUnits(f, w, h, D, unit);
}

/**
 * A mall floor as malls are planned: small shop units, 3 × 3, down both sides of a central concourse,
 * each walled off with its door (the shop front) onto the concourse; the rows by the entrance left open.
 */
function layShopUnits(f: Floor, w: number, h: number, D: number, unit: number) {
  const y0 = D + 2;
  const yEnd = h - 4; // last row of units; two open rows before the street wall
  for (const [ux, wallX] of [[1, 4], [w - 4, w - 5]] as const) {
    for (let y = y0; y <= yEnd; y++) f.t[y * w + wallX] = FT.WALL;
    for (let y = y0; y + 3 <= yEnd + 1; y += 4) {
      addRoom(f, w, { x: ux, y, w: 3, h: 3 }, 'shop', unit);
      if (y + 3 <= yEnd) for (let x = ux; x < ux + 3; x++) f.t[(y + 3) * w + x] = FT.WALL;
      f.t[(y + 1) * w + wallX] = FT.DOOR;
    }
    // Whatever is left below the last unit stays walled.
    for (let y = y0; y <= yEnd; y++) if (f.room[y * w + ux] < 0 || f.rooms[f.room[y * w + ux]].type !== 'shop')
      for (let x = ux; x < ux + 3; x++) if (f.t[y * w + x] === FT.FLOOR) f.t[y * w + x] = FT.WALL;
  }
  // A back room's door onto the concourse may now face a unit's side wall: move it along the wall to the
  // nearest place with floor on both sides — most often the shop behind it (a stockroom's back door).
  for (let x = 1; x < w - 1; x++) {
    const i = (D + 1) * w + x;
    if (f.t[i] !== FT.DOOR || f.t[(D + 2) * w + x] === FT.FLOOR) continue;
    const behind = f.room[D * w + x];
    for (const dx of [1, -1, 2, -2, 3, -3]) {
      const nx = x + dx;
      if (nx < 1 || nx >= w - 1 || f.t[(D + 1) * w + nx] !== FT.WALL) continue;
      if (f.room[D * w + nx] !== behind || f.t[D * w + nx] !== FT.FLOOR || f.t[(D + 2) * w + nx] !== FT.FLOOR) continue;
      f.t[i] = FT.WALL;
      f.t[(D + 1) * w + nx] = FT.DOOR;
      break;
    }
  }
}

/** Windows on the building's grid, column over column on every floor; a shop's ground floor is all glass. */
function layWindows(f: Floor, w: number, h: number, level: number, biz: boolean, touchL: boolean, touchR: boolean, grid: Grid) {
  const inner = (x: number, y: number) => {
    const v = f.t[y * w + x];
    if (v !== FT.FLOOR) return false;
    const ri = f.room[y * w + x];
    return ri >= 0 && f.rooms[ri].type !== 'storage' && f.rooms[ri].type !== 'garage';
  };
  const nearDoor = (x: number, y: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => f.t[(y + dy) * w + x + dx] === FT.DOOR);
  for (let x = 2; x < w - 2; x++) {
    if (grid.cols.has(x) && inner(x, 1) && f.t[x] === FT.WALL) f.t[x] = FT.WIN;
    const fy = (h - 1) * w + x;
    if (f.t[fy] !== FT.WALL) continue;
    if (biz && level === 0) { if (inner(x, h - 2) && !nearDoor(x, h - 1)) f.t[fy] = FT.WIN; }
    else if (grid.cols.has(x) && inner(x, h - 2) && !nearDoor(x, h - 1)) f.t[fy] = FT.WIN;
  }
  for (let y = 2; y < h - 2; y++) {
    if (!grid.rows.has(y)) continue;
    if (!touchL && inner(1, y)) f.t[y * w] = FT.WIN;
    if (!touchR && inner(w - 2, y)) f.t[y * w + w - 1] = FT.WIN;
  }
}

function flipFloor(f: Floor, w: number, h: number): Floor {
  const t = new Uint8Array(w * h);
  const room = new Int16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { t[(h - 1 - y) * w + x] = f.t[y * w + x]; room[(h - 1 - y) * w + x] = f.room[y * w + x]; }
  return { t, room, rooms: f.rooms.map((r) => ({ ...r, y: h - r.y - r.h })), furn: [], solid: new Uint8Array(w * h) };
}

// ---- furniture ------------------------------------------------------------------------------------

/**
 * What each room is furnished with, most needed first. An entry is `kind`, or `kind=look` (the same
 * piece drawn otherwise: a worktop with the microwave on it is still a worktop to the residents);
 * `*` stands it in the room rather than at a wall; `?` puts it in one room of two; `a|b` takes one
 * of them. So no two homes come out alike.
 */
const LISTS: Record<RoomType, string[]> = {
  living: ['sofa', 'tv', 'armchair', 'bookshelf|sideboard', 'plant', 'lamp', 'rug*|rug*|rug=rug22*|rug=rugbig*|rug=roundrug*', 'coffee*',
    'sideboard?', 'stereo?', 'phonetable?', 'fireplace?', 'piano?', 'aquarium?', 'clock?', 'cat?', 'radiator?', 'plant?', 'table=dining*?', 'desk=pcdesk?', 'sidetable', 'sidetable?'],
  bedroom: ['bed|bed|bed=single', 'nightstand', 'wardrobe|closet', 'dresser|dresser|vanitytable', 'lamp', 'rug=rug22*?|rug=roundrug*?|rug=runner*?',
    'mirror?', 'desk=pcdesk?|desk?', 'bookshelf?', 'hamper?', 'ironing?', 'crib?', 'toys?', 'cat?', 'radiator?', 'plant?'],
  kitchen: ['counter', 'stove', 'sink', 'fridge', 'bistro|table*|table=dining*', 'counter=micro?', 'counter=kettle?',
    'dishwasher?', 'bin', 'jars?', 'radiator?', 'plant?'],
  // The shower (or the bath) first: put in last, it found no room left in a small bathroom.
  bathroom: ['shower|shower|bathtub', 'toilet', 'basin', 'bathmat', 'washer', 'towels?', 'cabinet?', 'hamper?', 'bucket?', 'mirror?'],
  studio: ['bed|bed=single', 'sofa', 'counter', 'stove', 'fridge', 'tv', 'table*', 'counter=kettle?', 'armchair?', 'lamp?',
    'stereo?', 'plant?', 'bin?', 'cat?', 'bookshelf?', 'rug*?|rug=rug22*?|rug=roundrug*?', 'desk=pcdesk?'],
  office: ['desk', 'desk', 'rug=rugbig*?', 'bookshelf', 'plant', 'chair*', 'printer?', 'water?', 'coffeept?', 'board?', 'table=meeting*?', 'safe?', 'lockers?', 'coatstand?', 'plant?'],
  hall: ['rug=runner*?', 'plant', 'coats?', 'shoes?', 'umbrella?', 'hallbench?', 'mirror?', 'bike?'],
  storage: ['boxes', 'boxes', 'pipes', 'boiler', 'toolbench?', 'ladder?', 'bucket?', 'bike?', 'jars?'],
  // Counter, stools and tables come from furnishHall first; these fill in round them.
  bar: ['piano', 'darts', 'arcade?', 'plant', 'plant', 'arcade?'],
  shop: ['fridge', 'fridge', 'fridge', 'bookshelf', 'bookshelf*', 'bookshelf*', 'counter', 'counter', 'freezer', 'magrack', 'baskets', 'atm?'],
  laundry: ['washer', 'washer', 'washer', 'dryer', 'washer', 'dryer', 'washer', 'dryer', 'folding', 'laundry', 'cart*', 'table*', 'vending?'],
  cafe: ['menuboard', 'cakestand', 'plant', 'coatstand?', 'plant'],
  restaurant: ['winerack', 'coatstand', 'plant', 'plant', 'coats', 'aquarium'],
  diner: ['plant', 'arcade?', 'menuboard?'],
  mall: ['plant', 'plant', 'plant', 'atm?'],
  market: [],
  station: ['plant', 'lockers', 'atm?', 'magrack?'],
  reception: ['plant', 'plant', 'water?', 'wheelchair?'],
  ward: ['hbed', 'ivstand', 'hbed', 'ivstand?', 'hbed', 'hbed', 'medcab', 'wardscreen?', 'wheelchair?', 'hbed', 'hbed'],
  precinct: [], // laid as a set by furnishHall
  cells: [], // laid by furnishCells
  interview: [], // laid by furnishInterview
  lobby: ['plant', 'plant', 'flag?'],
  courtroom: ['flag', 'plant', 'plant'],
  wc: [], // laid by furnishWCs, not from the home set
  study: ['desk=pcdesk', 'bookshelf', 'bookshelf', 'armchair', 'lamp', 'plant', 'rug=rug22*?', 'stereo?', 'sofa?', 'radiator?'],
  dining: ['table=dining*', 'sideboard', 'plant', 'clock?', 'lamp?', 'radiator?', 'aquarium?'],
  cell: [], // laid by furnishJailCells
  garage: [], // laid by furnishGarage
  tier: [],
  visit: ['plant'], // the booths come from furnishJailCells
  bank: ['plant', 'plant'], // the tellers' line and the waiting benches come from furnishHall
  vault: [], // laid by furnishVault
  // The station's upper floors, laid by layStation.
  bureau: [], chief: [], briefing: [], observe: [], evidence: [], crimelab: [], ballistics: [], armoury: [], locker: [], breakroom: [],
};
/** Lab pieces the game's furniture set doesn't have, for the plain wall-placement in `furnish`. */
/** Things that lie flat on the floor: walked over, never in the way. */
const FLAT = new Set(['bathmat']);
const LOCAL_DEFS: Record<string, { len: number; depth: number }> = {
  hbed: { len: 1, depth: 2 }, cot: { len: 2, depth: 1 }, medcab: { len: 1, depth: 1 },
  pcdesk: { len: 2, depth: 2 }, printer: { len: 1, depth: 1 }, water: { len: 1, depth: 1 }, coffeept: { len: 1, depth: 1 }, board: { len: 3, depth: 1 }, vending: { len: 1, depth: 1 },
  ...THING_DEFS,
};

/**
 * The public buildings on deep lots: floors, and per floor the hall at the front and the two back rooms
 * either side of the service corridor (null: an ordinary floor of offices, `wards` turned into wards).
 */
interface DeepLevel { hall: RoomType; left: RoomType; right: RoomType }
const DEEP_SPEC: Partial<Record<Kind, { floors: [number, number]; levels: (DeepLevel | 'wards' | null)[] }>> = {
  mall: { floors: [2, 2], levels: [{ hall: 'mall', left: 'storage', right: 'storage' }, { hall: 'mall', left: 'storage', right: 'office' }] },
  market: { floors: [1, 1], levels: [{ hall: 'market', left: 'storage', right: 'storage' }] },
  // A warehouse: one hall of racks under the roof, the office and a storeroom at the back.
  warehouse: { floors: [1, 1], levels: [{ hall: 'storage', left: 'office', right: 'storage' }] },
  bus: { floors: [1, 1], levels: [{ hall: 'station', left: 'office', right: 'storage' }] },
  hospital: { floors: [3, 4], levels: [{ hall: 'reception', left: 'ward', right: 'storage' }, 'wards', 'wards', 'wards'] },
  police: { floors: [3, 3], levels: [{ hall: 'precinct', left: 'cells', right: 'interview' }, null, null] },
  court: { floors: [3, 3], levels: [{ hall: 'lobby', left: 'office', right: 'storage' }, { hall: 'courtroom', left: 'office', right: 'office' }, null] },
};

const walkable = (v: number) => v === FT.FLOOR || v === FT.DOOR || v === FT.STAIRS;

function reachable(f: Floor, w: number, h: number): boolean {
  const seen = new Uint8Array(w * h);
  const q: number[] = [];
  for (let i = 0; i < w * h; i++) if ((f.t[i] === FT.DOOR || f.t[i] === FT.STAIRS) && !f.solid[i]) { q.push(i); seen[i] = 1; break; }
  while (q.length) {
    const i = q.pop()!;
    const x = i % w;
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (j < 0 || j >= w * h || seen[j]) continue;
      if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
      if (!walkable(f.t[j]) || f.solid[j]) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  const roomSeen = new Uint8Array(f.rooms.length);
  for (let i = 0; i < w * h; i++) {
    if ((f.t[i] === FT.DOOR || f.t[i] === FT.STAIRS) && !seen[i]) return false;
    if (seen[i] && f.room[i] >= 0) roomSeen[f.room[i]] = 1;
  }
  return roomSeen.every((v, i) => v || f.rooms[i].w * f.rooms[i].h === 0);
}

/** Free floor tiles of room `ri` that cannot be walked to from the doors (or the whole room, if it cannot be entered). */
function stranded(f: Floor, w: number, h: number, ri: number): number {
  const seen = new Uint8Array(w * h);
  const q: number[] = [];
  for (let i = 0; i < w * h; i++) if ((f.t[i] === FT.DOOR || f.t[i] === FT.STAIRS) && !f.solid[i]) { q.push(i); seen[i] = 1; }
  while (q.length) {
    const i = q.pop()!;
    const x = i % w;
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (j < 0 || j >= w * h || seen[j]) continue;
      if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
      if (!walkable(f.t[j]) || f.solid[j]) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  let n = 0;
  for (let i = 0; i < w * h; i++) if (f.room[i] === ri && f.t[i] === FT.FLOOR && !f.solid[i] && !seen[i]) n++;
  return n;
}

/**
 * Pieces one uses from the front (sits on, opens, stands at, watches): the tile before it stays free,
 * so it can be walked up to. A bed is got into from its side or its foot; a table from any side.
 */
const USED_FROM_FRONT = new Set(['sofa', 'armchair', 'wardrobe', 'closet', 'dresser', 'vanitytable', 'bookshelf', 'sideboard', 'desk', 'tv',
  'stove', 'counter', 'sink', 'fridge', 'dishwasher', 'washer', 'toilet', 'basin', 'shower', 'bathtub', 'piano', 'chest', 'stereo', 'fireplace']);
const USED_ALL_ROUND = new Set(['bed', 'table']);
/** Tiles from which a piece is used: before its face; a bed's sides and foot; all round a table. */
function useTiles(c: Furn): [number, number][] {
  const out: [number, number][] = [];
  if (USED_ALL_ROUND.has(c.kind)) {
    for (let x = c.x; x < c.x + c.w; x++) { out.push([x, c.y - 1], [x, c.y + c.h]); }
    for (let y = c.y; y < c.y + c.h; y++) { out.push([c.x - 1, y], [c.x + c.w, y]); }
    return out;
  }
  if (!USED_FROM_FRONT.has(c.kind)) return out;
  if (c.side === 'N') for (let x = c.x; x < c.x + c.w; x++) out.push([x, c.y + c.h]);
  else if (c.side === 'S') for (let x = c.x; x < c.x + c.w; x++) out.push([x, c.y - 1]);
  else if (c.side === 'W') for (let y = c.y; y < c.y + c.h; y++) out.push([c.x + c.w, y]);
  else for (let y = c.y; y < c.y + c.h; y++) out.push([c.x - 1, y]);
  return out;
}
const opp = (s: Side): Side => (s === 'N' ? 'S' : s === 'S' ? 'N' : s === 'W' ? 'E' : 'W');

/**
 * The home sets, piece by piece. A piece goes in only if every free tile of its room can still be walked
 * to (nothing walled off behind a sofa), and only if it and every piece before it can still be walked up
 * to and used (useTiles); in a home the extras stop once a third of the room's floor is taken.
 *
 * A living room starts from its TV corner, laid as people lay it: the sofa against a wall, the coffee
 * table just before it (shorter, so one end of the sofa stays open to sit down at), a free aisle, and the
 * TV against the opposite wall facing the sofa. The aisle is kept clear of whatever comes after. A room
 * too shallow for the table gets sofa, aisle and TV; too shallow for that, the pieces go one by one.
 */
const HOME_ROOMS: RoomType[] = ['living', 'bedroom', 'kitchen', 'bathroom', 'studio', 'hall'];
export function furnish(rng: Rng, f: Floor, w: number, h: number) {
  const free = (x: number, y: number, ri: number) =>
    x >= 0 && y >= 0 && x < w && y < h && f.t[y * w + x] === FT.FLOOR && f.room[y * w + x] === ri && !f.solid[y * w + x];
  const nearOpening = (x: number, y: number) =>
    [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const v = f.t[(y + dy) * w + x + dx]; return v === FT.DOOR || v === FT.STAIRS; });
  const wallish = (x: number, y: number) => { const v = f.t[y * w + x]; return v === FT.WALL || v === FT.WIN; };
  /** Tiles nothing may stand on: the aisle of a TV corner. */
  const keep = new Set<number>();

  f.rooms.forEach((r, ri) => {
    const area = r.w * r.h;
    let full = 0;
    for (let i = 0; i < w * h; i++) if (f.room[i] === ri && f.solid[i]) full++;
    const placed: Furn[] = [];
    // A kept aisle stays free for good, so a piece used from it is usable (the TV across the aisle, the sofa's open end).
    const usable = (c: Furn) => { const t = useTiles(c); return !t.length || t.some(([x, y]) => free(x, y, ri)); };
    const backToWall = (c: Furn) => {
      for (let i = 0; i < (c.side === 'N' || c.side === 'S' ? c.w : c.h); i++) {
        const bx = c.side === 'W' ? c.x - 1 : c.side === 'E' ? c.x + c.w : c.x + i;
        const by = c.side === 'N' ? c.y - 1 : c.side === 'S' ? c.y + c.h : c.y + i;
        if (!wallish(bx, by)) return false;
      }
      return true;
    };
    /** Puts a group in together, or none of it: every check of a single piece, for all of them at once. */
    const tryGroup = (cs: Furn[], wall: boolean[], aisle: number[] = []): boolean => {
      for (const [k, c] of cs.entries()) {
        for (let y = c.y; y < c.y + c.h; y++)
          for (let x = c.x; x < c.x + c.w; x++) if (!free(x, y, ri) || (c.blocks && (keep.has(y * w + x) || nearOpening(x, y)))) return false;
        if (wall[k] && !backToWall(c)) return false;
      }
      for (const i of aisle) if (!free(i % w, Math.floor(i / w), ri)) return false;
      const solid = cs.filter((c) => c.blocks);
      const before = stranded(f, w, h, ri);
      const set = (v: 0 | 1) => { for (const c of solid) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) f.solid[y * w + x] = v; };
      set(1);
      aisle.forEach((i) => keep.add(i));
      if (!reachable(f, w, h) || stranded(f, w, h, ri) > before || ![...placed, ...solid].every(usable)) {
        set(0);
        aisle.forEach((i) => keep.delete(i));
        return false;
      }
      for (const c of cs) {
        if (!c.blocks) { f.furn.unshift(c); continue; }
        full += c.w * c.h;
        f.furn.push(c);
        placed.push(c);
      }
      return true;
    };

    // The TV corner first.
    const skip = new Set<string>();
    if ((r.type === 'living' || r.type === 'studio') && !rng.chance(0.08)) {
      const sides = rng.shuffle<Side>(['N', 'S', 'W', 'E']);
      /** A piece `len` long and `dep` deep, its back to wall `s`, `u` along that wall, `v` out from it. */
      const at = (kind: string, s: Side, u: number, v: number, len: number, dep: number): Furn =>
        s === 'N' ? { kind, x: r.x + u, y: r.y + v, w: len, h: dep, side: s, blocks: true }
          : s === 'S' ? { kind, x: r.x + u, y: r.y + r.h - v - dep, w: len, h: dep, side: s, blocks: true }
            : s === 'W' ? { kind, x: r.x + v, y: r.y + u, w: dep, h: len, side: s, blocks: true }
              : { kind, x: r.x + r.w - v - dep, y: r.y + u, w: dep, h: len, side: s, blocks: true };
      const tile = (s: Side, u: number, v: number) => { const c = at('', s, u, v, 1, 1); return c.y * w + c.x; };
      const S = FURNITURE.sofa, C = FURNITURE.coffee, V = FURNITURE.tv;
      let done = false;
      for (const withTable of [true, false]) {
        for (const s of sides) {
          const long = s === 'N' || s === 'S' ? r.w : r.h;
          const deep = s === 'N' || s === 'S' ? r.h : r.w;
          // sofa, (table), at least one tile of aisle, TV.
          const need = S.depth + (withTable ? C.depth : 0) + 1 + V.depth;
          // The TV across the room from the sofa, not a hall's length away: three tiles of aisle at most.
          if (deep < need || deep > need + 2) continue;
          for (const su of rng.shuffle(Array.from({ length: Math.max(0, long - S.len + 1) }, (_, i) => i))) {
            const sofa = at('sofa', s, su, 0, S.len, S.depth);
            // The TV across from the sofa's middle, give or take a tile.
            const tvs = rng.shuffle([0, S.len - V.len].map((d) => su + d).filter((u, i, a) => u >= 0 && u + V.len <= long && a.indexOf(u) === i));
            const offs = withTable ? rng.shuffle([0, S.len - C.len].filter((d, i, a) => a.indexOf(d) === i)) : [0];
            for (const tu of tvs) {
              for (const off of offs) {
                const group = [sofa];
                const walls = [true];
                const v0 = S.depth + (withTable ? C.depth : 0);
                if (withTable) { group.push({ ...at('coffee', s, su + off, S.depth, C.len, C.depth), side: 'N' }); walls.push(false); }
                group.push(at('tv', opp(s), tu, 0, V.len, V.depth));
                walls.push(true);
                // The aisle: every tile between the table (or the sofa) and the TV, across the TV's width,
                // and the open end of the sofa.
                const aisle: number[] = [];
                for (let v = v0; v < deep - V.depth; v++) for (let u = tu; u < tu + V.len; u++) aisle.push(tile(s, u, v));
                if (withTable) for (let u = su; u < su + S.len; u++) if (u < su + off || u >= su + off + C.len) aisle.push(tile(s, u, S.depth));
                if (tryGroup(group, walls, aisle)) { done = true; break; }
              }
              if (done) break;
            }
            if (done) break;
          }
          if (done) break;
        }
        if (done) { skip.add('sofa'); skip.add('tv'); if (withTable) skip.add('coffee'); break; }
      }
    }
    // A coffee table is only ever the sofa's: touching its front, never out in the room on its own.
    const coffeeDone = skip.has('coffee');

    // A room with a kitchen of its own beside it keeps no stove: the cooking is done in the kitchen.
    const ownKitchen = r.type === 'studio' && r.unit >= 0 && f.rooms.some((q) => q.unit === r.unit && q.type === 'kitchen');
    // The TV only ever stands across from the sofa: when that set did not go in, the room has none.
    const tvSet = skip.has('tv');
    // A block's stairwell is nobody's: a plant on the landing, a bike or two, the radiator; no coats or shoes.
    const list = r.type === 'hall' && r.unit === -1 ? ['plant?', 'bike?', 'radiator?'] : LISTS[r.type];
    const fill = () => { for (const entry of list) {
      if (ownKitchen && /^(counter|stove|fridge|sink)/.test(entry)) continue;
      let raw = rng.pick(entry.split('|'));
      const extra = raw.endsWith('?');
      if (extra) { if (!rng.chance(0.5)) continue; raw = raw.slice(0, -1); }
      const center = raw.endsWith('*');
      let [kind, look] = raw.replace('*', '').split('=');
      // A bath takes two tiles: a bathroom two tiles across gets a shower, or the toilet and the basin would not fit.
      if (kind === 'bathtub' && Math.min(r.w, r.h) < 3) kind = 'shower';
      if (skip.has(kind)) { skip.delete(kind); continue; }
      if (kind === 'tv' && !tvSet && (r.type === 'living' || r.type === 'studio')) continue;
      const def = (look ? LOCAL_DEFS[look] : undefined) ?? FURNITURE[kind] ?? LOCAL_DEFS[kind];
      if (!def) continue;
      const L = def.len;
      const D = def.depth;
      const cands: Furn[] = [];
      const bed = placed.find((p) => p.kind === 'bed');
      const sofa = placed.find((p) => p.kind === 'sofa');
      if (kind === 'coffee') {
        if (coffeeDone || !sofa || placed.some((p) => p.kind === 'coffee')) continue;
        const C = FURNITURE.coffee;
        const s = sofa.side;
        const along = s === 'N' || s === 'S';
        const tries: Furn[] = [];
        for (const off of rng.shuffle([0, (along ? sofa.w : sofa.h) - C.len])) {
          if (along) tries.push({ kind, x: sofa.x + off, y: s === 'N' ? sofa.y + sofa.h : sofa.y - C.depth, w: C.len, h: C.depth, side: 'N', blocks: true });
          else tries.push({ kind, x: s === 'W' ? sofa.x + sofa.w : sofa.x - C.depth, y: sofa.y + off, w: C.depth, h: C.len, side: 'N', blocks: true });
        }
        for (const c of tries) if (tryGroup([c], [false])) break;
        continue;
      }
      if (kind === 'sidetable' && sofa) {
        // A side table at an arm of the sofa, against the same wall, for the lamp and a book.
        const s = sofa.side;
        const along = s === 'N' || s === 'S';
        const lo: Furn = along ? { kind, x: sofa.x - 1, y: sofa.y, w: 1, h: 1, side: s, blocks: true } : { kind, x: sofa.x, y: sofa.y - 1, w: 1, h: 1, side: s, blocks: true };
        const hi: Furn = along ? { ...lo, x: sofa.x + sofa.w } : { ...lo, y: sofa.y + sofa.h };
        for (const c of rng.shuffle([lo, hi])) if (tryGroup([c], [true])) break;
        continue;
      }
      if (kind === 'nightstand') {
        // A nightstand stands by the bed's head, against the same wall, on one side or the other; with no bed, nowhere.
        if (!bed) continue;
        const s = bed.side;
        const along = s === 'N' || s === 'S';
        const lo: Furn = along ? { kind, x: bed.x - 1, y: s === 'N' ? bed.y : bed.y + bed.h - 1, w: 1, h: 1, side: s, blocks: true }
          : { kind, x: s === 'W' ? bed.x : bed.x + bed.w - 1, y: bed.y - 1, w: 1, h: 1, side: s, blocks: true };
        const hi: Furn = along ? { ...lo, x: bed.x + bed.w } : { ...lo, y: bed.y + bed.h };
        // Facing the wall, the bed lies left of the stand when the stand is on the viewer's right:
        // east of it on a north wall, west on a south wall, north on a west wall, south on an east wall.
        const right = s === 'N' || s === 'E' ? hi : lo;
        for (const c of [lo, hi]) c.flip = c !== right;
        for (const c of rng.shuffle([lo, hi])) if (tryGroup([c], [true])) break;
        continue;
      }
      if (center) {
        for (let y = r.y + 1; y + D <= r.y + r.h - 1; y++)
          for (let x = r.x + 1; x + L <= r.x + r.w - 1; x++) cands.push({ kind, look, x, y, w: L, h: D, side: 'N', blocks: kind !== 'rug' });
      } else {
        for (let x = r.x; x + L <= r.x + r.w; x++) {
          cands.push({ kind, look, x, y: r.y, w: L, h: D, side: 'N', blocks: !FLAT.has(kind) });
          cands.push({ kind, look, x, y: r.y + r.h - D, w: L, h: D, side: 'S', blocks: !FLAT.has(kind) });
        }
        for (let y = r.y; y + L <= r.y + r.h; y++) {
          cands.push({ kind, look, x: r.x, y, w: D, h: L, side: 'W', blocks: !FLAT.has(kind) });
          cands.push({ kind, look, x: r.x + r.w - D, y, w: D, h: L, side: 'E', blocks: !FLAT.has(kind) });
        }
      }
      for (const c of rng.shuffle(cands)) {
        if (c.blocks && extra && HOME_ROOMS.includes(r.type) && full + c.w * c.h > area * 0.34) break;
        if (tryGroup([c], [!center])) break;
      }
    } };
    // A bathroom is furnished again till it has its shower (or bath), toilet and basin: put in one way,
    // the first piece can leave no room to step up to the next.
    const inside = (k: RegExp) => f.furn.some((q) => k.test(q.kind) && f.room[q.y * w + q.x] === ri);
    const whole = () => r.type !== 'bathroom' || (inside(/^(shower|bathtub)$/) && inside(/^toilet$/) && inside(/^basin$/));
    const saved = { furn: f.furn.slice(), solid: f.solid.slice(), keep: new Set(keep), placed: placed.length, full, skip: new Set(skip) };
    for (let tries = 0; ; tries++) {
      fill();
      if (whole() || tries >= 15) break;
      f.furn.splice(0, f.furn.length, ...saved.furn);
      f.solid.set(saved.solid);
      keep.clear(); saved.keep.forEach((i) => keep.add(i));
      placed.length = saved.placed;
      full = saved.full;
      skip.clear(); saved.skip.forEach((k) => skip.add(k));
    }
  });
}

/**
 * A bar or café hall is laid out as a set before anything else: the counter along the back wall with the
 * staff aisle behind it (open at one end), a stool in front of each counter tile, then tables of four
 * across the floor with aisles between. Built canonically (back wall on top) and mirrored for a
 * north-facing house. Each group goes in only if the room stays walkable.
 */
const HALL_SETS: RoomType[] = ['bar', 'cafe', 'restaurant', 'diner', 'mall', 'market', 'station', 'reception', 'precinct', 'lobby', 'courtroom', 'bank'];
function furnishHall(_rng: Rng, f: Floor, w: number, h: number, front: 'N' | 'S', kind: RoomType, _upper = false) {
  const ri = f.rooms.findIndex((r) => r.type === kind);
  if (ri < 0) return;
  const r = f.rooms[ri];
  // Canonical: back wall on top (k = 0), counter against the left wall (dx = 0). The counter goes on
  // the side away from the front door, so the way in stays clear.
  const doorX = (() => { for (let x = 0; x < w; x++) if (f.t[(front === 'S' ? h - 1 : 0) * w + x] === FT.DOOR) return x; return r.x; })();
  const mirror = doorX - r.x < r.w / 2;
  const Y = (k: number) => (front === 'S' ? r.y + k : r.y + r.h - 1 - k);
  const X = (dx: number) => (mirror ? r.x + r.w - 1 - dx : r.x + dx);
  const S = (s: Side): Side => {
    let o = s;
    if (front === 'N') o = o === 'N' ? 'S' : o === 'S' ? 'N' : o;
    if (mirror) o = o === 'W' ? 'E' : o === 'E' ? 'W' : o;
    return o;
  };
  const free = (x: number, y: number) =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h && f.t[y * w + x] === FT.FLOOR && f.room[y * w + x] === ri && !f.solid[y * w + x];
  const opening = (x: number, y: number) =>
    [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const v = f.t[(y + dy) * w + x + dx]; return v === FT.DOOR || v === FT.STAIRS; });
  /** Places a group of 1×1 / n×m pieces (canonical k rows) together, or none of it. */
  const group = (items: { kind: string; x: number; k: number; w: number; hk: number; side: Side }[]) => {
    const tiles: number[] = [];
    for (const it of items)
      for (let k = it.k; k < it.k + it.hk; k++)
        for (let d = it.x; d < it.x + it.w; d++) {
          const x = X(d);
          const y = Y(k);
          if (!free(x, y) || opening(x, y)) return false;
          tiles.push(y * w + x);
        }
    tiles.forEach((i) => (f.solid[i] = 1));
    if (!reachable(f, w, h)) { tiles.forEach((i) => (f.solid[i] = 0)); return false; }
    for (const it of items) {
      const ys = [Y(it.k), Y(it.k + it.hk - 1)];
      const xs = [X(it.x), X(it.x + it.w - 1)];
      f.furn.push({ kind: it.kind, x: Math.min(...xs), y: Math.min(...ys), w: it.w, h: it.hk, side: S(it.side), blocks: true });
    }
    return true;
  };
  const one = (kind: string, x: number, k: number, side: Side, w = 1, hk = 1) => ({ kind, x, k, w, hk, side });
  /** Table of four: a 2×2 table, a chair on each side, all facing it. Footprint 4×4 from (d, k). */
  const four = (d: number, k: number, table: string) => group([
    one(table, d + 1, k + 1, 'N', 2, 2),
    one('chair', d + 1, k, 'N'), one('chair', d + 2, k + 3, 'S'), one('chair', d, k + 2, 'W'), one('chair', d + 3, k + 1, 'E'),
  ]);
  /** Table for two: a small table, a chair each side. Footprint 3×1. */
  const two = (d: number, k: number) => group([one('table2', d + 1, k, 'N'), one('chair', d, k, 'W'), one('chair', d + 2, k, 'E')]);
  // Where the street door is, in canonical columns.
  const doorD = mirror ? r.x + r.w - 1 - doorX : doorX - r.x;

  /** A piece you walk over or past (a floor marking, a door frame): drawn, not solid. */
  const deco = (kind: string, d: number, k: number, side: Side, ww = 1, hk = 1) => {
    const xs = [X(d), X(d + ww - 1)];
    const ys = [Y(k), Y(k + hk - 1)];
    f.furn.push({ kind, x: Math.min(...xs), y: Math.min(...ys), w: ww, h: hk, side: S(side), blocks: false });
  };
  const mid = Math.floor(r.w / 2);

  if (kind === 'market') {
    // Stalls in rows, two tiles square, an aisle all round each; vendors stand on their back side.
    for (let k = 1; k + 2 <= r.h - 2; k += 4)
      for (let d = 1; d + 2 <= r.w - 1; d += 4) group([one('stall', d, k, 'N', 2, 2)]);
    for (let k = 0; k < r.h - 3; k += 3) group([one('crates', r.w - 1, k, 'E')]);
    return;
  }
  if (kind === 'mall') {
    // The shops are rooms of their own (layShopUnits); down the concourse, kiosks with a bench after each.
    for (let k = 1; k + 2 <= r.h - 3; k += 5) {
      group([one('kiosk', mid - 1, k, 'N', 2, 2)]);
      group([one('mbench', mid - 1, k + 3, 'S', 2, 1)]);
    }
    return;
  }
  if (kind === 'bank') {
    // The tellers' line across the back, behind glass; the staff gate at its far end, the aisle behind it
    // to the vault. Waiting benches facing the windows, a plant either side, the ATM by the street door.
    for (let d = 0; d < r.w - 1; d++) group([one('teller', d, 2, 'N')]);
    deco('gate', r.w - 1, 2, 'E');
    for (let k = 5; k + 1 <= r.h - 3; k += 3)
      for (let d = 1; d + 3 <= r.w - 2; d += 4) group([one('sbench', d, k, 'N', 3, 1)]);
    // The ATM against a side wall near the street door: the first spot along either wall that is free.
    for (let k = r.h - 2; k >= 3; k--) if (group([one('atm', r.w - 1, k, 'E')]) || group([one('atm', 0, k, 'W')])) break;
    return;
  }
  if (kind === 'station') {
    // Ticket windows across the back (the cashier behind, in the aisle by the wall), the timetable
    // beside them, rows of benches facing it, a vending machine by the door.
    for (let d = 1; d <= 4; d++) group([one(d === 2 ? 'ticket' : 'counter', d, 1, 'N')]);
    group([one('timetable', r.w - 4, 0, 'N', 3, 1)]);
    for (let k = 4; k + 1 <= r.h - 2; k += 3)
      for (let d = 1; d + 3 <= r.w - 1; d += 4) group([one('sbench', d, k, 'S', 3, 1)]);
    group([one('vending', r.w - 1, r.h - 3, 'E')]);
    return;
  }
  if (kind === 'reception') {
    // The desk near the back with the nurse behind it, rows of waiting benches, a trolley parked.
    for (let d = 1; d <= 4; d++) group([one('counter', d, 2, 'N')]);
    group([one('gurney', r.w - 1, 0, 'E', 1, 2)]);
    for (let k = 5; k + 1 <= r.h - 2; k += 3)
      for (let d = 1; d + 3 <= r.w - 1; d += 4) group([one('wbench', d, k, 'S', 3, 1)]);
    group([one('vending', r.w - 1, r.h - 3, 'E')]);
    deco('cross', mid, r.h - 3, 'N');
    return;
  }
  if (kind === 'precinct') {
    // As a district station is planned (docs/blueprint-precinct.md): the public area by the door, the
    // front desk right across with a swing gate at its end, the duty officers behind it; then the squad
    // room — desks in pairs back to back, a chair at each — and the roster, printer, coffee and files
    // along the back wall.
    const fk = r.h - 5;
    const first = (...tries: (() => boolean)[]) => tries.some((t) => t());
    for (let d = 0; d < r.w - 1; d++) group([one('counter', d, fk, 'N')]);
    deco('gate', r.w - 1, fk, 'N');
    // Two duty places in the middle of the desk, a chair behind each.
    for (const d of [mid - 1, mid]) group([one('chair', d, fk - 1, 'N')]);
    // Desk clusters: chair, desk (sitter to the north), desk (sitter to the south), chair.
    for (let d = 1; d + 2 <= r.w - 1; d += 4)
      group([
        one('chair', d + 1, 1, 'N'), one('pdesk', d, 2, 'S', 2, 1),
        one('pdesk', d, 3, 'N', 2, 1), one('chair', d, 4, 'S'),
      ]);
    // The back wall: roster board, printer, coffee, files in the corners — wherever the doors allow.
    first(...[mid - 1, mid - 2, mid, 1, r.w - 4].map((d) => () => group([one('board', d, 0, 'N', 3, 1)])));
    first(...[0, 1, 2].map((d) => () => group([one('filing', d, 0, 'N')])));
    first(...[r.w - 1, r.w - 2].map((d) => () => group([one('filing', d, 0, 'N')])));
    first(...Array.from({ length: r.w - 2 }, (_, i) => i + 1).map((d) => () => group([one('printer', d, 0, 'N')])));
    first(...[r.w - 3, r.w - 4, r.w - 2].map((d) => () => group([one('coffeept', d, 0, 'N')])));
    group([one('filing', 0, fk - 2, 'W')]);
    group([one('water', r.w - 1, fk - 2, 'E')]);
    // Public side: benches along both walls facing in, a plant, the mat inside the door.
    group([one('wbench', 0, fk + 1, 'W', 1, 3)]);
    group([one('wbench', r.w - 1, fk + 2, 'E', 1, 3)]);
    group([one('plant', 0, r.h - 1, 'W')]);
    deco('mat', doorD, r.h - 1, 'N');
    // Each desk is one workplace: its monitor, keyboard and mouse go on the half its chair is at.
    // (The plan may be mirrored, and a desk facing south is drawn turned round: work it out on the map.)
    const chairs = f.furn.filter((p) => p.kind === 'chair' && f.room[p.y * w + p.x] === ri);
    for (const p of f.furn) {
      if (p.kind !== 'pdesk' || f.room[p.y * w + p.x] !== ri) continue;
      const ch = chairs.find((c) => (c.y === p.y - 1 || c.y === p.y + 1) && c.x >= p.x && c.x < p.x + p.w);
      const atLeft = ch ? ch.x === p.x : true;
      p.look = atLeft === (p.side === 'N') ? 'pdeskL' : 'pdeskR';
    }
    for (const p of f.furn) if (p.kind === 'counter' && f.room[p.y * w + p.x] === ri && chairs.some((c) => c.x === p.x && Math.abs(c.y - p.y) === 1)) p.look = 'fdesk';
    return;
  }
  if (kind === 'lobby') {
    // Security at the door: an arch to walk through and a belt for the bags; then the information desk
    // and benches along the walls.
    const dk = r.h - 3;
    deco('arch', doorD, dk, 'N');
    group([one('xray', doorD + 1, dk - 1, 'E', 1, 3)]);
    for (let d = 1; d <= 3; d++) group([one('counter', d, 1, 'N')]);
    for (let k = 4; k + 3 <= r.h - 4; k += 4) { group([one('wbench', 0, k, 'W', 1, 3)]); group([one('wbench', r.w - 1, k, 'E', 1, 3)]); }
    return;
  }
  if (kind === 'courtroom') {
    // The judge's bench across the back, the judge's chair behind it, the witness box to one side;
    // the two parties' tables facing it; the rail; then the public in pews with an aisle down the middle.
    // Row 0 stays clear: the judge comes in from chambers through the back door.
    group([one('judge', mid - 2, 2, 'N', 4, 1), one('chair', mid - 1, 1, 'N')]) || group([one('judge', mid - 3, 2, 'N', 4, 1), one('chair', mid - 2, 1, 'N')]);
    group([one('witness', mid + 3, 3, 'N')]) || group([one('witness', mid - 5, 3, 'N')]);
    for (const d of [1, r.w - 4]) group([one('ctable', d, 4, 'N', 3, 1), one('chair', d + 1, 5, 'S')]);
    for (let d = 0; d < r.w; d++) if (Math.abs(d - mid + 0.5) > 1) deco('rail', d, 7, 'N');
    // Pews: left from column 1 up to the aisle (columns mid-1, mid), right from mid+1 to the wall but one.
    for (let k = 8; k + 1 <= r.h - 1; k += 2) {
      group([one('pew', 1, k, 'S', mid - 2, 1)]);
      group([one('pew', mid + 1, k, 'S', r.w - 2 - mid, 1)]);
    }
    return;
  }
  if (kind === 'diner') {
    // The long counter across the back with the cooks' aisle behind it (the kitchen door opens into
    // it), the till at its open end, a stool for every counter tile.
    // Behind the cooks' aisle, against the wall: the pass from the kitchen, coffee, the pie case.
    for (let d = 1; d < r.w - 2; d++) group([one(d === 1 ? 'espresso' : d === 2 ? 'piecase' : 'backbar', d, 0, 'N')]);
    for (let d = 1; d < r.w - 2; d++) {
      if (!group([one(d === r.w - 3 ? 'register' : 'counter', d, 2, 'N')])) continue;
      group([one('stool', d, 3, 'S')]);
    }
    // Booths down the side wall: bench, table, bench, end-on to the wall.
    for (let k = 5; k + 4 <= r.h; k += 5)
      group([one('booth', 0, k, 'N', 2, 1), one('dtable', 0, k + 1, 'N', 2, 2), one('booth', 0, k + 3, 'S', 2, 1)]);
    // Booths along the street windows, packed side by side, the door kept clear.
    for (let d = 0; d + 4 <= r.w;) {
      const clear = doorD < d - 1 || doorD > d + 4;
      if (clear && group([one('booth', d, r.h - 2, 'W', 1, 2), one('dtable', d + 1, r.h - 2, 'N', 2, 2), one('booth', d + 3, r.h - 2, 'E', 1, 2)])) d += 4;
      else d++;
    }
    group([one('jukebox', r.w - 1, 5, 'E')]);
    // Loose tables of four on the floor between.
    for (let k = 5; k + 4 <= r.h - 2; k += 5)
      for (let d = 3; d + 4 <= r.w; d += 5) four(d, k, 'dtable');
    return;
  }
  if (kind === 'restaurant') {
    // The host's stand beside the door, then tables of four in a grid with tables for two between.
    group([one('podium', doorD + 2, r.h - 2, 'S')]) || group([one('podium', doorD - 2, r.h - 2, 'S')]);
    for (let k = 1; k + 4 <= r.h - 2; k += 5)
      for (let d = 1; d + 4 <= r.w; d += 5) four(d, k, 'rtable');
    for (let k = 0; k < r.h - 2; k += 2)
      for (let d = 0; d + 3 <= r.w; d += 4) two(d, k);
    return;
  }
  // Bar and café: the counter down the side wall — staff aisle in column 0, counter in 1, a stool in
  // 2 for each counter tile; the row nearest the front stays open as the way behind the counter.
  // Against the wall behind the barman, the back bar: bottles on shelves, glasses, the till, a
  // fridge under. The bartender's aisle runs between it and the counter.
  for (let k = 0; k < r.h - 2; k++) group([one(k === 2 ? 'till' : kind === 'bar' ? 'backbar' : 'espresso', 0, k, 'W')]);
  for (let k = 0; k < r.h - 2; k++) {
    if (!group([one(k === 0 ? 'taps' : 'counter', 2, k, 'W')])) continue;
    group([one(kind === 'bar' ? 'stool' : 'chair', 3, k, 'E')]);
  }
  // A bar with room for it has a pool table, free all round, and a jukebox.
  if (kind === 'bar' && r.w >= 11 && r.h >= 8) {
    for (let k = 1; k + 4 <= r.h - 2; k++) if (group([one('pool', r.w - 4, k + 1, 'N', 2, 3)])) break;
    group([one('jukebox', r.w - 1, 0, 'E')]);
  }
  // Tables of four in the rest of the hall, a free column between them and the stools.
  for (let k = 0; k + 4 <= r.h; k += 5)
    for (let d = 5; d + 4 <= r.w; d += 5) four(d, k, kind === 'bar' ? 'btable' : 'table');
}

/**
 * Public toilets, not a home bathroom: cubicles (a toilet behind partitions with a door), urinals on the
 * wall in the men's, a vanity with basins under a mirror. Each piece against a wall, the farthest
 * corners first, the tiles by the door left clear. The toilets come in pairs: men's, then women's.
 */
function furnishWCs(f: Floor, w: number, h: number) {
  let n = 0;
  f.rooms.forEach((r, ri) => {
    if (r.type !== 'wc') return;
    const men = n++ % 2 === 0;
    // A staff WC of a few square metres is one room: the toilet at the far end, the basin by the door.
    if (r.w * r.h <= 8) { alongWalls(f, w, h, r, ri, ['wctoilet']); alongWalls(f, w, h, r, ri, ['wcbasin'], true); return; }
    alongWalls(f, w, h, r, ri, men ? ['wcstall', 'urinal', 'urinal', 'vanity'] : ['wcstall', 'wcstall', 'vanity']);
  });
}

/**
 * Custody as it is built: a corridor along the cells joining the custody doors, and off it cells of
 * 3 × 2, walls between them, each with a steel bunk, a steel toilet and a barred front with its door.
 */
function furnishCells(f: Floor, w: number, h: number) {
  const n0 = f.rooms.length;
  for (let ri = 0; ri < n0; ri++) {
    const r = f.rooms[ri];
    if (r.type !== 'cells' || r.w < 3 || r.h < 2) continue;
    // The corridor is the column on the side with a door in the wall beside it.
    const doorIn = (x: number) => { for (let y = r.y; y < r.y + r.h; y++) if (f.t[y * w + x] === FT.DOOR) return true; return false; };
    const east = doorIn(r.x + r.w) || !doorIn(r.x - 1);
    const cx = east ? r.x + r.w - 1 : r.x;
    const x0 = east ? r.x : r.x + 1;
    const cw = r.w - 1;
    const unit = r.unit;
    // The corridor keeps the room's index; the cells are rooms of their own.
    const corridor = { x: cx, y: r.y, w: 1, h: r.h };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = x0; x < x0 + cw; x++) f.room[y * w + x] = -1;
    Object.assign(r, corridor);
    const n = Math.max(1, Math.floor((r.h + 1) / 3));
    let y = corridor.y;
    for (let k = 0; k < n; k++) {
      const ch = k === n - 1 ? corridor.y + corridor.h - y : 2;
      if (k < n - 1) for (let x = x0; x < x0 + cw; x++) f.t[(y + ch) * w + x] = FT.WALL;
      addRoom(f, w, { x: x0, y, w: cw, h: ch }, 'cells', unit);
      // Bunk along the back wall, toilet in the corner by the bars, the bars and their door.
      const back = east ? x0 : x0 + cw - 1;
      const front = east ? x0 + cw - 1 : x0;
      const inner = east ? back + 1 : back - 1;
      const put = (kind: string, x: number, yy: number, ww: number, hh: number, side: Side, blocks = true) => {
        f.furn.push({ kind, x, y: yy, w: ww, h: hh, side, blocks });
        if (blocks) for (let j = yy; j < yy + hh; j++) for (let i = x; i < x + ww; i++) f.solid[j * w + i] = 1;
      };
      put('cot', back, y, 1, Math.min(2, ch), east ? 'W' : 'E');
      // The pillow at the end away from the toilet, whichever wall the bunk is on.
      if (!east) f.furn[f.furn.length - 1].flip = true;
      // The toilet by the bars, clear of the door and of the bunk.
      if (cw >= 3) put('steelwc', cw >= 4 ? (east ? front - 1 : front + 1) : inner, y, 1, 1, 'N');
      for (let j = 0; j < ch; j++) put(j === ch - 1 ? 'bardoor' : 'bars', front, y + j, 1, 1, east ? 'E' : 'W', j !== ch - 1);
      y += ch + 1;
    }
  }
}

/**
 * The jail's cells, as real ones are planned: the bunk along a side wall at the back, the head away from
 * the bars; a table with its stool beside it at the back wall; the steel toilet-and-basin at the front,
 * by the bars, where the pipes run and nobody sleeps next to it; the barred front on the row by the tier
 * with its door shut. Laid last: a cell is closed, and `furnish` wants every room reachable.
 */
/**
 * The vault: deposit boxes along the walls, floor to ceiling, the wall the door is in left clear; a cash
 * cart in the middle.
 */
function furnishVault(f: Floor, w: number) {
  f.rooms.forEach((r, ri) => {
    if (r.type !== 'vault') return;
    const doorAt = (x: number, y: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => f.t[(y + dy) * w + x + dx] === FT.DOOR);
    const put = (kind: string, x: number, y: number, side: Side) => {
      if (f.room[y * w + x] !== ri || f.solid[y * w + x] || f.t[y * w + x] !== FT.FLOOR || doorAt(x, y)) return;
      f.solid[y * w + x] = 1;
      if (!reachable(f, w, f.room.length / w)) { f.solid[y * w + x] = 0; return; }
      f.furn.push({ kind, x, y, w: 1, h: 1, side, blocks: true });
    };
    const doorRow = [r.y - 1, r.y + r.h].find((y) => Array.from({ length: r.w }, (_, i) => f.t[y * w + r.x + i]).includes(FT.DOOR));
    const far = doorRow === r.y - 1 ? r.y + r.h - 1 : r.y;
    for (let x = r.x; x < r.x + r.w; x++) put('safebox', x, far, far === r.y ? 'N' : 'S');
    for (let y = r.y; y < r.y + r.h; y++) { put('safebox', r.x, y, 'W'); put('safebox', r.x + r.w - 1, y, 'E'); }
  });
}

function furnishJailCells(f: Floor, w: number) {
  f.rooms.forEach((r) => {
    if (r.type !== 'cell') return;
    const tierAbove = r.y > 0 && f.room[(r.y - 1) * w + r.x] >= 0 && f.rooms[f.room[(r.y - 1) * w + r.x]].type === 'tier';
    const bars = tierAbove ? r.y : r.y + r.h - 1;
    const back = tierAbove ? r.y + r.h - 1 : r.y;
    const put = (kind: string, x: number, y: number, ww: number, hh: number, side: Side) => {
      f.furn.push({ kind, x, y, w: ww, h: hh, side, blocks: true });
      for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) f.solid[j * w + i] = 1;
    };
    put('cot', r.x, tierAbove ? back - 1 : back, 1, 2, 'W');
    // Every bunk the same way to the bars: the head at the back wall, the feet toward the tier.
    if (!tierAbove) f.furn[f.furn.length - 1].flip = true;
    put('celltable', r.x + 1, back, 1, 1, tierAbove ? 'S' : 'N');
    put('steelwc', r.x, tierAbove ? bars + 1 : bars - 1, 1, 1, 'W');
    put('bars', r.x, bars, 1, 1, tierAbove ? 'N' : 'S');
    put('bardoor', r.x + 1, bars, 1, 1, tierAbove ? 'N' : 'S');
  });
  // Visiting: tables down the middle row, a chair either side of each, a step apart.
  f.rooms.forEach((r) => {
    if (r.type !== 'visit' || r.h < 3) return;
    const y = r.y + (r.h >> 1);
    for (let x = r.x + 1; x + 2 < r.x + r.w; x += 4) {
      if ([0, 1].some((i) => f.solid[y * w + x + i] || f.t[y * w + x + i] !== FT.FLOOR)) continue;
      f.furn.push({ kind: 'itable', x, y, w: 2, h: 1, side: 'N', blocks: true }, { kind: 'chair', x, y: y - 1, w: 1, h: 1, side: 'N', blocks: false }, { kind: 'chair', x: x + 1, y: y + 1, w: 1, h: 1, side: 'S', blocks: false });
      f.solid[y * w + x] = f.solid[y * w + x + 1] = 1;
    }
  });
}

/**
 * A built-in garage, laid out as people keep theirs: the cars nose-in from the overhead door (two if it is
 * wide enough, else one and the bikes beside it), a workbench against the back wall with the tools hung
 * over it, shelving and the chest freezer in the back corners, the water heater, the mower and the bins
 * by the door. A walkway stays clear to the doors into the house.
 */
export function furnishGarage(rng: Rng, f: Floor, w: number, front: 'N' | 'S') {
  const ri = f.rooms.findIndex((r) => r.type === 'garage');
  if (ri < 0) return;
  const r = f.rooms[ri];
  const frontRow = front === 'S' ? r.y + r.h - 1 : r.y;
  const backRow = front === 'S' ? r.y : r.y + r.h - 1;
  const dir = front === 'S' ? -1 : 1; // from the door inward
  const back: Side = front === 'S' ? 'N' : 'S';
  const free = (x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && f.t[y * w + x] === FT.FLOOR && !f.solid[y * w + x];
  const byOpening = (x: number, y: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => f.t[(y + dy) * w + x + dx] === FT.DOOR);
  const put = (kind: string, x: number, y: number, ww: number, hh: number, side: Side, blocks = true): boolean => {
    for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (!free(i, j) || (blocks && byOpening(i, j))) return false;
    f.furn.push({ kind, x, y, w: ww, h: hh, side, blocks });
    if (blocks) for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) f.solid[j * w + i] = 1;
    return true;
  };
  const carY = front === 'S' ? frontRow - 3 : frontRow;
  // Two cars side by side when it is wide enough, the way into the house between them.
  const cars = r.w >= 7 ? [r.x + 1, r.x + 4] : r.w === 6 ? [r.x, r.x + 4] : [r.x + 1];
  for (const cx of cars) {
    f.furn.unshift({ kind: 'oilstain', x: cx, y: carY + 1, w: 2, h: 2, side: back, blocks: false });
    if (rng.chance(0.8)) put('gcar', cx, carY, 2, 4, front);
  }
  if (r.w < 6) for (let k = 0; k < 2; k++) put('bikes', r.x + 3 + k, carY + (front === 'S' ? 1 : 1), 1, 2, front === 'S' ? 'E' : 'W');
  const bench = r.x + Math.max(0, (r.w - 3) >> 1);
  put('workbench', bench, backRow, 3, 1, back);
  put('toolwall', bench, backRow, 3, 1, back, false);
  put('gshelf', r.x, backRow + (front === 'S' ? 0 : -1), 1, 2, 'W') || put('gshelf', r.x, backRow, 1, 1, 'W');
  put('freezer', r.x + r.w - 1, backRow, 1, 1, back) || put('freezer', r.x + r.w - 1, backRow + dir, 1, 1, 'E');
  put('wheater', r.x + r.w - 1, backRow + dir, 1, 1, 'E');
  put('mower', r.x, frontRow, 1, 1, 'W');
  put('gbins', r.x + r.w - 1, frontRow, 1, 1, 'E');
  if (!reachable(f, w, f.t.length / w)) {
    // Something cut the house in two: clear the back of the garage again.
    for (const p of f.furn.filter((q) => f.room[q.y * w + q.x] === ri && q.kind !== 'gcar' && q.blocks)) for (let j = p.y; j < p.y + p.h; j++) for (let i = p.x; i < p.x + p.w; i++) f.solid[j * w + i] = 0;
  }
}

/**
 * An interview room: a table in the middle, the detectives' two chairs on the side from the door, the
 * suspect's chair across from them, a camera up in the far corner, a cabinet. No other furniture.
 */
function furnishInterview(f: Floor, w: number, h: number) {
  f.rooms.forEach((r, ri) => {
    if (r.type !== 'interview') return;
    if (r.w < 4 || r.h < 3) { r.type = 'office'; return; }
    let door = { x: r.x, y: r.y };
    for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) if (f.t[y * w + x] === FT.DOOR) door = { x, y };
    // Table rows: the middle of the room; the chairs above and below it.
    const ty = r.y + Math.floor((r.h - 1) / 2);
    const tx = r.x + Math.floor((r.w - 2) / 2) + (door.x < r.x ? 1 : 0);
    const put = (kind: string, x: number, y: number, ww: number, hh: number, side: Side, blocks = true) => {
      if (x < r.x || y < r.y || x + ww > r.x + r.w || y + hh > r.y + r.h) return;
      for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (f.solid[j * w + i] || f.t[j * w + i] !== FT.FLOOR) return;
      f.furn.push({ kind, x, y, w: ww, h: hh, side, blocks });
      if (blocks) for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) f.solid[j * w + i] = 1;
    };
    // The detectives sit with their backs to the wall away from the door; the suspect faces them.
    const detTop = Math.abs(door.y - r.y) > Math.abs(door.y - (r.y + r.h - 1));
    put('itable', tx, ty, 2, 1, 'N');
    const dy = detTop ? ty - 1 : ty + 1;
    const sy = detTop ? ty + 1 : ty - 1;
    put('chair', tx, dy, 1, 1, detTop ? 'N' : 'S');
    put('chair', tx + 1, dy, 1, 1, detTop ? 'N' : 'S');
    put('chair', tx + (door.x < r.x ? 1 : 0), sy, 1, 1, detTop ? 'S' : 'N');
    const farX = door.x < r.x ? r.x + r.w - 1 : r.x;
    put('camera', farX, detTop ? r.y + r.h - 1 : r.y, 1, 1, detTop ? 'S' : 'N', false);
    put('filing', farX, detTop ? r.y : r.y + r.h - 1, 1, 1, door.x < r.x ? 'E' : 'W');
    if (!reachable(f, w, h)) for (const p of f.furn) if (f.room[p.y * w + p.x] === ri) for (let j = p.y; j < p.y + p.h; j++) for (let i = p.x; i < p.x + p.w; i++) f.solid[j * w + i] = 0;
    void ri;
  });
}

/**
 * A restaurant's or a diner's kitchen, as a line kitchen is laid out: the ranges together on one wall
 * (under the hood), prep tables beside them, the dish sinks, the steel fridges by the door. Not the
 * home kitchen set.
 */
function furnishCommercialKitchen(f: Floor, w: number, h: number) {
  f.rooms.forEach((r, ri) => {
    if (r.type !== 'kitchen') return;
    alongWalls(f, w, h, r, ri, ['range', 'range', 'range', 'prep', 'prep', 'ssink', 'ssink', 'cfridge', 'cfridge', 'prep']);
  });
}

/** Pieces of 1 × 1 against the walls of a room, farthest from its door first, the way kept open. */
function alongWalls(f: Floor, w: number, h: number, r: Room, ri: number, want: string[], nearFirst = false) {
  {
    const near = (x: number, y: number, v: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => f.t[(y + dy) * w + x + dx] === v);
    const wallSide = (x: number, y: number): Side | null => {
      const wl = (xx: number, yy: number) => f.t[yy * w + xx] === FT.WALL || f.t[yy * w + xx] === FT.WIN;
      return wl(x, y - 1) ? 'N' : wl(x, y + 1) ? 'S' : wl(x - 1, y) ? 'W' : wl(x + 1, y) ? 'E' : null;
    };
    let door = { x: r.x, y: r.y };
    for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) if (f.t[y * w + x] === FT.DOOR) door = { x, y };
    const tiles: Pt[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++)
      if (f.room[y * w + x] === ri && f.t[y * w + x] === FT.FLOOR && !near(x, y, FT.DOOR)) tiles.push({ x, y });
    tiles.sort((a, b) => Math.hypot(b.x - door.x, b.y - door.y) - Math.hypot(a.x - door.x, a.y - door.y));
    if (nearFirst) tiles.reverse();
    for (const kind of want) {
      for (const t of tiles) {
        const i = t.y * w + t.x;
        const side = wallSide(t.x, t.y);
        if (f.solid[i] || !side) continue;
        f.solid[i] = 1;
        if (!reachable(f, w, h)) { f.solid[i] = 0; continue; }
        f.furn.push({ kind, x: t.x, y: t.y, w: 1, h: 1, side, blocks: true });
        break;
      }
    }
  }
}

/**
 * What only a home has, by the room it would stand in: nobody leaves shoes, umbrellas and a mirror in the
 * corridor of a police station, takes a bath in a shop's back room or keeps a bicycle in a hospital's store.
 */
const HOME_ONLY: Partial<Record<RoomType, ReadonlySet<string>>> = {
  hall: new Set(['coats', 'shoes', 'umbrella', 'hallbench', 'mirror', 'bike', 'rug']),
  bathroom: new Set(['shower', 'bathtub', 'bathmat', 'washer', 'towels', 'cabinet', 'hamper', 'mirror']),
  storage: new Set(['bike', 'jars']),
};
/** Whether `kind` has no business in room `r` (`home`: whether a unit is somebody's home). */
export function outOfPlace(f: Floor, r: Room, kind: string, home: (unit: number) => boolean): boolean {
  // A stairwell is nobody's: it goes by who lives off it (a neighbour's bike on the landing is fine).
  const lived = r.unit >= 0 ? home(r.unit) : f.rooms.some((q) => q.unit >= 0 && home(q.unit));
  return !lived && !!HOME_ONLY[r.type]?.has(kind);
}
/**
 * Takes the home things out of workplaces and public buildings. Done after `furnish`, not by giving it
 * other lists: the dice fall as they did, so a saved city stays the same city.
 */
function clearHomeThings(f: Floor, w: number, home: (unit: number) => boolean) {
  f.furn = f.furn.filter((p) => {
    const ri = f.room[p.y * w + p.x];
    if (ri < 0 || !outOfPlace(f, f.rooms[ri], p.kind, home)) return true;
    if (p.blocks) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) f.solid[y * w + x] = 0;
    return false;
  });
}

/**
 * The same piece is not the same thing everywhere: a stove in a restaurant kitchen is a steel range, a
 * fridge in a shop a glass-door cooler, a desk in an office grey with a monitor and a phone. Homes keep
 * the game's own furniture; elsewhere each piece gets the look of its place. Only the look changes: the
 * kind stays, so seats and posts work as before.
 */
const COMMERCIAL_KITCHEN: Record<string, string> = { stove: 'range', sink: 'ssink', fridge: 'cfridge', counter: 'prep', table: 'prep' };
const WORKPLACE: Record<string, string> = { desk: 'odesk', bookshelf: 'filing', chair: 'ochair' };
const SHOPFLOOR: Record<string, string> = { fridge: 'cooler', bookshelf: 'gondola', counter: 'checkout' };
function restyle(f: Floor, w: number, kind: Kind, home: (unit: number) => boolean) {
  if (kind === 'flat' || kind === 'house') return;
  for (const p of f.furn) {
    if (p.look) continue;
    const ri = f.room[p.y * w + p.x];
    // The flats over a shop or a restaurant are homes like any other.
    if (ri >= 0 && home(f.rooms[ri].unit)) continue;
    const rt = ri >= 0 ? f.rooms[ri].type : null;
    let look: string | undefined;
    if (rt === 'kitchen') look = COMMERCIAL_KITCHEN[p.kind];
    else if (rt === 'shop' || rt === 'mall') look = SHOPFLOOR[p.kind];
    else if (rt === 'office' || rt === 'interview' || rt === 'precinct' || rt === 'courtroom' || rt === 'lobby' || rt === 'reception' || rt === 'station') look = WORKPLACE[p.kind];
    else if (rt === 'restaurant' && p.kind === 'chair') look = 'rchair';
    else if (rt === 'bar' && p.kind === 'counter') look = 'barcounter';
    else if (rt === 'diner' && p.kind === 'counter') look = 'dcounter';
    if (p.kind === 'counter' && (rt === 'station' || rt === 'reception' || rt === 'precinct' || rt === 'lobby')) look = 'scounter';
    if (p.kind === 'boxes' && rt === 'storage') look = kind === 'market' || isEatery(kind) ? 'crates2' : 'shelving';
    if (look) p.look = look;
  }
}

/**
 * A floor of the police station as precinct.ts draws it, in place of the offices `f`; the ground floor
 * keeps its set and gets a few things more, each only where it stands clear and leaves the way through.
 */
function layStation(f: Floor, w: number, h: number, lot: Lot, level: number, grid: Grid): Floor {
  const flip = lot.front === 'N';
  const S = STATION[level];
  if (!S) {
    for (const q of GROUND_EXTRAS) {
      const p = placed(q, h, flip);
      const on = tilesOf(p, w);
      if (on.some((i) => f.t[i] !== FT.FLOOR || f.solid[i] || (p.blocks && [i - 1, i + 1, i - w, i + w].some((j) => f.t[j] === FT.DOOR)))) continue;
      if (p.blocks) { on.forEach((i) => (f.solid[i] = 1)); if (!reachable(f, w, h)) { on.forEach((i) => (f.solid[i] = 0)); continue; } }
      f.furn.push(p);
    }
    return f;
  }
  return planned(S, w, h, flip, f.rooms.find((r) => r.unit >= 0)?.unit ?? -1, (n) => layWindows(n, w, h, level, false, lot.touchL, lot.touchR, grid));
}
/** A piece of a drawn plan as it stands in the building (`flip`: turned over to face north). */
function placed([kind, x, y, side, pw = 1, ph = 1, flat = false]: Piece, h: number, flip: boolean): Furn {
  const base = kind.startsWith('cubicle') ? 'cubicle' : kind;
  return {
    kind: base, x, y: flip ? h - y - ph : y, w: pw, h: ph, side: flip && side === 'N' ? 'S' : flip && side === 'S' ? 'N' : side, blocks: !flat,
    look: kind === 'chair' ? 'ochair' : kind === 'desk' ? 'odesk' : kind === 'bookshelf' ? 'filing' : kind === 'boxes' ? 'shelving' : base !== kind ? kind : undefined,
  };
}
const tilesOf = (p: Furn, w: number) => { const out: number[] = []; for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) out.push(y * w + x); return out; };
/** A floor laid as drawn: walls, rooms, windows, then the furniture. */
function planned(S: StationFloor, w: number, h: number, flip: boolean, unit: number, windows?: (f: Floor) => void): Floor {
  let n = newFloor(w, h);
  const at = (x: number, y: number) => S.plan[y][x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = at(x, y); n.t[y * w + x] = v === '#' ? FT.WALL : v === '+' ? FT.DOOR : v === 'w' ? FT.WIN : v === 'S' ? FT.STAIRS : FT.FLOOR; }
  for (const [ch, type] of Object.entries(S.rooms)) {
    const xs: number[] = [], ys: number[] = [];
    // The hall takes in the stairs, as on every floor.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === ch) { xs.push(x); ys.push(y); }
    const x0 = Math.min(...xs), y0 = type === 'hall' ? 1 : Math.min(...ys);
    addRoom(n, w, { x: x0, y: y0, w: Math.max(...xs) - x0 + 1, h: Math.max(...ys) - y0 + 1 }, type, unit);
  }
  windows?.(n);
  if (flip) n = flipFloor(n, w, h);
  for (const q of S.pieces) {
    const p = placed(q, h, flip);
    n.furn.push(p);
    if (p.blocks) for (const i of tilesOf(p, w)) n.solid[i] = 1;
  }
  furnishWCs(n, w, h);
  return n;
}

// ---- buildings --------------------------------------------------------------------------------------

/** `deep`: the whole depth of the block, street to street (a venue with its kitchen at the back). */
/** `c`: where the corridor goes (a house's hall), when the lot decides it; `garage`: a house's built-in garage. */
interface Lot extends Rect { house?: { plan: string; mirror: boolean }; front: 'N' | 'S'; touchL: boolean; touchR: boolean; bx: number; by: number; deep?: boolean; c?: number; garage?: { x0: number; x1: number } | null; floors?: [number, number] }

/** How deep a built-in garage is, in rows from the front wall: a car and the bench behind it. */
const GARAGE_D = 7;
/**
 * Where a garage fits in a house `w` wide with its hall at `c`: on the given side, the whole side if it is
 * narrow, else 7 wide (two cars) by the outer wall. Null if that side is too narrow for a car.
 */
export function garageCols(w: number, c: number, side: 'L' | 'R'): { x0: number; x1: number } | null {
  const sw = side === 'L' ? c - 2 : w - 4 - c;
  if (sw < 5) return null;
  const gw = sw <= 9 ? sw : 7;
  return side === 'L' ? { x0: 1, x1: gw } : { x0: w - 1 - gw, x1: w - 2 };
}

const SIGNS: Partial<Record<Kind, { text: string; color: string }>> = {
  bar: { text: 'BAR', color: '#ff4f9a' },
  shop: { text: '24/7', color: '#4fffd2' },
  laundry: { text: 'LAUNDRY', color: '#5fb0ff' },
  cafe: { text: 'CAFE', color: '#ffb04f' },
  restaurant: { text: 'RESTAURANT', color: '#ffd27a' },
  diner: { text: 'DINER', color: '#ff5a5a' },
  mall: { text: 'MALL', color: '#c88aff' },
  market: { text: 'MARKET', color: '#9ae07a' },
  bus: { text: 'BUS', color: '#ffd23a' },
  hospital: { text: 'HOSPITAL', color: '#ff6a6a' },
  police: { text: 'POLICE', color: '#6a9aff' },
  court: { text: 'COURT', color: '#e8d8a8' },
  prison: { text: 'COUNTY JAIL', color: '#d8d0b0' },
  bank: { text: 'BANK', color: '#e8c86a' },
};
/** The high street's shops, after the all-night one: name, and the sign over the window. */
const SHOPS: { name: string; sign: { text: string; color: string } }[] = [
  { name: 'аптека «Фиалка»', sign: { text: 'АПТЕКА', color: '#5aff8a' } },
  { name: 'цветы «Флора»', sign: { text: 'ЦВЕТЫ', color: '#ff8ac8' } },
  { name: 'книжный «Переплёт»', sign: { text: 'КНИГИ', color: '#ffd27a' } },
  { name: 'пекарня «Колос»', sign: { text: 'ХЛЕБ', color: '#ffb04f' } },
  { name: 'часовая мастерская', sign: { text: 'ЧАСЫ', color: '#a8d8ff' } },
  { name: 'ломбард «Залог»', sign: { text: 'ЛОМБАРД', color: '#e8c86a' } },
  { name: 'обувь «Шаг»', sign: { text: 'ОБУВЬ', color: '#c88aff' } },
  { name: 'табак и газеты', sign: { text: 'ТАБАК', color: '#ff7a5a' } },
  { name: 'хозяйственный', sign: { text: 'ВСЁ ДЛЯ ДОМА', color: '#7ad8ff' } },
  { name: 'оптика «Линза»', sign: { text: 'ОПТИКА', color: '#5fb0ff' } },
];
const WAREHOUSES = ['склад «Норд-Транс»', 'склад «Меридиан»', 'склад «Балтик Карго»', 'склад «Атлас»', 'склад «Порт-Сервис»', 'склад «Вега»'];
const ROOFS = ['#3a3842', '#403f48', '#36383f', '#433a38', '#3c3d38', '#3a3c46'];
/** Shingles: a house's pitched roof. */
const HOUSE_ROOFS = ['#4a3434', '#3a3e4c', '#4e4436', '#3a463c', '#46403e', '#3c3446'];

/**
 * Where the stair goes in a block of flats `w` wide: two flats a landing, each a real width (a studio from
 * 3 tiles, a two-bedroom from 10), the stair in the middle of a wide block; a narrow one has a single flat
 * a floor beside the stair.
 */
function flatStair(rng: Rng, w: number, h = 14): number {
  const ok: number[] = [];
  for (let c = 5; c <= w - 7; c++) if (planFits(c - 2, h - 2) && planFits(w - 4 - c, h - 2)) ok.push(c);
  if (ok.length) return rng.pick(ok);
  return planFits(w - 5, h - 2) ? 1 : w - 5 <= 12 ? 1 : (w >> 1) - 1;
}
/** Whether a block of flats `w` × `h` can be laid from the plans (one flat or two on a landing). */
export function flatsFit(w: number, h: number): boolean {
  if (planFits(w - 5, h - 2)) return true;
  for (let c = 5; c <= w - 7; c++) if (planFits(c - 2, h - 2) && planFits(w - 4 - c, h - 2)) return true;
  return false;
}
/** The widths blocks of flats are built to: one flat beside its stair, or two on a landing. */
const FLAT_WIDTHS = Array.from({ length: 31 }, (_, w) => w).filter((w) => w >= 12 && flatsFit(w, 14));

function makeBuilding(rng: Rng, city: City, lot: Lot, kind: Kind, id: number, num: { n: number }): Building {
  const { w, h } = lot;
  const spec = DEEP_SPEC[kind];
  const floors = lot.floors ? rng.int(...lot.floors) : spec ? rng.int(...spec.floors) : kind === 'flat' ? rng.int(2, 5) : kind === 'office' ? rng.int(3, 6)
    : kind === 'house' ? (rng.chance(0.6) ? 2 : 1) : kind === 'prison' ? 2 : rng.int(1, 3);
  // Deep lots: the corridor placed so the toilets' side is 5 wide (men's and women's side by side).
  const c = kind === 'prison' ? (w >> 1) - 1 : kind === 'house' ? lot.c ?? (rng.chance(0.5) ? 1 : w - 3)
    : lot.c ?? (lot.deep ? w - 9 : kind === 'flat' ? flatStair(rng, w, h) : w >= 12 ? rng.int(5, w - 7) : 1);
  const multi = floors > 1;
  const units: number[] = [];
  let flatNo = 0;
  const mk = (floor: number, k: Unit['kind']) => () => {
    const u: Unit = { id: city.units.length, b: id, floor, label: k === 'flat' ? `кв. ${++flatNo}` : k === 'office' ? `офис ${floor + 1}0${++flatNo}` : '', kind: k, residents: [] };
    city.units.push(u);
    units.push(u.id);
    return u.id;
  };
  // A house is one household on every floor; the jail one institution.
  const whole = kind === 'house' ? mk(0, 'house')() : kind === 'prison' ? mk(0, 'biz')() : -1;
  const biz = kind === 'shop' || kind === 'laundry' || kind === 'bank' || isEatery(kind) || !!spec;
  // The windows' rhythm, the building's own: office and public blocks close-set, homes every third tile
  // (a few blocks of flats wider apart); the same on every floor.
  const step = kind === 'office' || !!spec ? 2 : kind === 'flat' && rng.chance(0.3) ? 4 : 3;
  const grid: Grid = { cols: rhythm(w, step), rows: rhythm(h, kind === 'house' ? 3 : step) };
  // Flats are planned once and the plan repeated up the building, as they are built.
  const plan = rng.int(0, 2 ** 30);
  const list: Floor[] = [];
  for (let level = 0; level < floors; level++) {
    let f = newFloor(w, h);
    const top = level === floors - 1;
    const lv = spec ? spec.levels[level] ?? null : null;
    const offices = kind === 'office' || (!!spec && !lv) || lv === 'wards';
    const hp = kind === 'house' && lot.house ? HOUSES.find((p) => p.id === lot.house!.plan) : undefined;
    if (hp) layHousePlan(f, w, h, c, level, multi, top, whole, houseCells(hp, level, lot.house!.mirror));
    else if (kind === 'house') layHouse(rng, f, w, h, c, level, multi, top, whole, lot.garage ?? null, grid);
    else if (kind === 'prison') layJail(f, w, h, c, level, multi, top, whole);
    else if (lv && lv !== 'wards') layDeep(f, w, h, c, lv, multi, level, top, mk(level, 'biz'));
    else if (lot.deep && level === 0) layEatery(f, w, h, c, kind as RoomType, multi, mk(level, 'biz'));
    else if (biz && level === 0) {
      layBiz(f, w, h, c, kind as RoomType, multi, mk(level, 'biz'));
      // A bank's storeroom is its vault.
      // A bank's storeroom is its vault (no storeroom beside the stairs: the back room it has).
      if (kind === 'bank') {
        const back = f.rooms.find((r) => r.type === 'storage') ?? f.rooms.find((r) => r.type === 'bathroom');
        if (back) back.type = 'vault';
      }
    }
    else layFlats(new Rng(plan), f, w, h, c, level, multi, top, offices ? 'office' : 'flat', mk(level, offices ? 'office' : 'flat'), grid);
    // A hospital's upper floors: the same rooms, as wards.
    // A hospital's upper floors: each section's smallest room its washroom, one room on the floor the
    // nurses' post, the rest wards.
    if (lv === 'wards') {
      const byUnit = new Map<number, Room[]>();
      for (const r of f.rooms) if (r.type === 'office') byUnit.set(r.unit, [...(byUnit.get(r.unit) ?? []), r]);
      let post = false;
      for (const rs of byUnit.values()) {
        rs.sort((a, b) => a.w * a.h - b.w * b.h);
        rs.forEach((r, i) => { r.type = i === 0 && rs.length > 1 ? 'wc' : !post && i === 1 ? 'office' : 'ward'; if (i === 1) post = true; });
      }
    }
    layWindows(f, w, h, level, biz && level === 0, lot.touchL, lot.touchR, grid);
    if (lot.front === 'N') f = flipFloor(f, w, h);
    const hall = f.rooms.find((r) => r.y > 0 && HALL_SETS.includes(r.type));
    if (hall && (lot.deep || level === 0)) furnishHall(rng, f, w, h, lot.front, hall.type, level > 0);
    furnishWCs(f, w, h);
    furnishCells(f, w, h);
    furnishInterview(f, w, h);
    if (level === 0 && (kind === 'restaurant' || kind === 'diner')) furnishCommercialKitchen(f, w, h);
    furnish(rng, f, w, h);
    const home = (unit: number) => isHome(city.units[unit]);
    clearHomeThings(f, w, home);
    if (kind === 'prison') furnishJailCells(f, w);
    if (kind === 'bank' && level === 0) furnishVault(f, w);
    if (kind === 'house' && level === 0 && lot.garage) furnishGarage(rng, f, w, lot.front);
    restyle(f, w, kind, home);
    // Drawn to a plan after the dice have fallen as they always did: a saved city stays the same city.
    if (kind === 'police') f = layStation(f, w, h, lot, level, grid);
    list.push(f);
  }
  const stairs: Pt[] = [];
  for (let i = 0; i < w * h; i++) if (list[0].t[i] === FT.STAIRS || (list[1]?.t[i] === FT.STAIRS)) stairs.push({ x: i % w, y: Math.floor(i / w) });
  const doorLocal = { x: c + 1, y: lot.front === 'S' ? h - 1 : 0 };
  const street = lot.front === 'N' ? STREETS_H[lot.by] : STREETS_H[lot.by + 1];
  const house = 2 * Math.floor((lot.x - O) / 6) + (lot.front === 'N' ? 2 : 1);
  num.n++;
  const address = `${street}, ${house}`;
  const barName = kind === 'bar' ? BARS[city.buildings.filter((b) => b.kind === 'bar').length % BARS.length] : '';
  // The first shop is the all-night one; the rest are the high street's own, shut for the night.
  const shopNo = kind === 'shop' ? city.buildings.filter((b) => b.kind === 'shop').length : -1;
  const own = shopNo > 0 ? SHOPS[(shopNo - 1) % SHOPS.length] : null;
  const name = kind === 'bar' ? `бар ${barName}` : own ? own.name : kind === 'shop' ? 'магазин «24/7»' : kind === 'warehouse' ? WAREHOUSES[city.buildings.filter((b) => b.kind === 'warehouse').length % WAREHOUSES.length] : kind === 'laundry' ? 'прачечная' : kind === 'cafe' ? 'кафе «Утро»'
    : kind === 'restaurant' ? 'ресторан «Гавань»' : kind === 'diner' ? 'закусочная «Ночная смена»'
    : kind === 'mall' ? 'торговый центр «Пассаж»' : kind === 'market' ? 'крытый рынок' : kind === 'bus' ? 'автостанция'
    : kind === 'hospital' ? 'городская больница' : kind === 'police' ? 'полицейский участок' : kind === 'court' ? 'здание суда'
    : kind === 'prison' ? 'окружная тюрьма' : kind === 'bank' ? 'банк «Северный кредит»'
    : kind === 'office' ? TENANTS[city.buildings.filter((x) => x.kind === 'office').length % TENANTS.length].name : address;
  const bld: Building = {
    id, x: lot.x, y: lot.y, w, h, front: lot.front, kind, floors: list,
    door: { x: lot.x + doorLocal.x, y: lot.y + doorLocal.y }, stairs, name, address,
    stair: multi ? (lot.front === 'S'
      ? { a: c, b: c + 1, land: 1, rows: Array.from({ length: STAIR_ROWS }, (_, i) => 2 + i) }
      : { a: c, b: c + 1, land: h - 2, rows: Array.from({ length: STAIR_ROWS }, (_, i) => h - 3 - i) }) : null,
    sign: kind === 'bar' && barName !== BARS[0] ? { text: 'PUB', color: '#ff7a3a' } : own ? own.sign : SIGNS[kind] ?? null,
    roof: rng.pick(kind === 'house' ? HOUSE_ROOFS : ROOFS),
    open: kind === 'bar' ? [18 * 3600, 26.5 * 3600] : own ? [9 * 3600, 19 * 3600] : kind === 'shop' ? [0, 48 * 3600] : kind === 'laundry' ? [7 * 3600, 23 * 3600] : kind === 'cafe' ? [7 * 3600, 21 * 3600]
      : kind === 'restaurant' ? [18 * 3600, 24 * 3600] : kind === 'diner' ? [0, 48 * 3600]
      : kind === 'mall' ? [10 * 3600, 22 * 3600] : kind === 'market' ? [29 * 3600, 43 * 3600] : kind === 'court' || kind === 'bank' ? [9 * 3600, 18 * 3600]
      : kind === 'bus' || kind === 'hospital' || kind === 'police' || kind === 'prison' ? [0, 48 * 3600] : null,
    units,
    garage: kind === 'house' ? lot.garage ?? null : null,
  };
  clearStairExits(bld);
  return bld;
}

/**
 * The tile at the foot of each flight stays free on every floor: nothing that blocks is left where
 * one steps off the stairs into the corridor (a plant there walled the way up or down).
 */
function clearStairExits(b: Building) {
  const s = b.stair;
  if (!s) return;
  const last = s.rows[s.rows.length - 1];
  const ey = last + (last > s.land ? 1 : -1);
  for (const f of b.floors) {
    const hit = (p: Furn) => p.blocks && [s.a, s.b].some((x) => x >= p.x && x < p.x + p.w && ey >= p.y && ey < p.y + p.h);
    const gone = f.furn.filter(hit);
    if (!gone.length) continue;
    f.furn = f.furn.filter((p) => !hit(p));
    for (const p of gone) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) f.solid[y * b.w + x] = 0;
    for (const p of f.furn) if (p.blocks) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) f.solid[y * b.w + x] = 1;
  }
}

function lotsOfRow(rng: Rng, x0: number, x1: number, y: number, h: number, front: 'N' | 'S', bx: number, by: number, out: Lot[], ground: Uint8Array, flats = false) {
  let x = x0;
  let prevTouch = false;
  while (x1 - x >= 9) {
    const rest = x1 - x;
    // A row of flats is built to its flats' plans: each block as wide as its flats and stair, what is left a yard.
    const fw = flats ? FLAT_WIDTHS.filter((v) => v <= rest && (rest - v === 0 || rest - v >= 12 || rest - v <= 2)) : [];
    if (flats && !fw.length) break;
    const w = flats ? rng.pick(fw) : rest <= 16 ? rest : rng.int(9, Math.min(14, rest - 9));
    const gap = x + w < x1 && x1 - (x + w) >= 11 && rng.chance(0.3);
    out.push({ x, y, w, h, front, touchL: prevTouch, touchR: x + w < x1 && !gap, bx, by });
    x += w;
    prevTouch = !gap;
    if (gap) { fill(ground, x, y, 2, h, GD.YARD); x += 2; }
  }
  if (flats && x < x1) {
    fill(ground, x, y, x1 - x, h, GD.YARD);
    if (out.length && out[out.length - 1].x + out[out.length - 1].w === x) out[out.length - 1].touchR = false;
  }
}

// ---- the city -------------------------------------------------------------------------------------

/**
 * The city of `seed`: streets, buildings, the people and their ties, built the same every time; then
 * `world` (what has happened in it since, see world.ts) and the night of `day` lived on top.
 */
export function generateCity(seed: number, day = 0, world?: (city: City) => void): City {
  deskTaken.clear(); seatCache.clear(); spotCache.clear(); postTaken.clear();
  const rng = new Rng(seed);
  const ground = new Uint8Array(MW * MH);
  layGround(ground);
  const city: City = {
    seed, ground, bidx: new Int16Array(MW * MH).fill(-1), buildings: [], units: [], outer: [], lamps: [], trees: [], hedges: [], benches: [],
    parked: [], stripes: [], dealer: null, puddles: [], decor: [], fences: [], walls: [], cams: [], people: [], base: 0, day: 0, gangs: [], feud: {}, arcs: {}, steps: [], past: emptyPast(), exits: [], streetsH: STREETS_H, streetsV: STREETS_V,
  };

  // Neighbouring blocks: just roofs.
  const orng = rng.fork('outer');
  for (let by = -1; by <= NY; by++)
    for (let bx = -1; bx <= NX; bx++) {
      if (bx >= 0 && by >= 0 && bx < NX && by < NY) continue;
      const r = blockRect(bx, by);
      let x = r.x;
      while (x < r.x + r.w) {
        const w = Math.min(orng.int(8, 14), r.x + r.w - x);
        const hN = orng.int(10, 12);
        city.outer.push({ x, y: r.y, w, h: hN, roof: orng.pick(ROOFS) });
        city.outer.push({ x, y: r.y + hN, w, h: r.h - hN, roof: orng.pick(ROOFS) });
        x += w;
      }
    }

  // The blocks of buildings on lots. A deep lot at one end of a block holds a public building: each of the
  // heart's blocks one of its venues, the mall on its corner by the avenues, the hospital and the bus
  // station side by side on the avenue. The rest of a block: lots along both streets.
  const lots: Lot[] = [];
  const lotRole: Role[] = [];
  const deepLots: { lot: Lot; kind: Kind }[] = [];
  const venues = rng.shuffle<Kind>(['bar', 'restaurant', 'diner', 'market']);
  const ROWS: Role[] = ['core', 'flats', 'office', 'mall', 'civic'];
  for (let by = 0; by < NY; by++)
    for (let bx = 0; bx < NX; bx++) {
      const role = blockRole(bx, by);
      if (!ROWS.includes(role)) continue;
      const r = blockRect(bx, by);
      // The end by the north–south avenue, if the block has one.
      const aveEnd: 'L' | 'R' | null = aveX(bx) ? 'L' : aveX(bx + 1) ? 'R' : null;
      const want: { end: 'L' | 'R'; kind: Kind; front: 'N' | 'S' }[] = [];
      if (role === 'core') want.push({ end: rng.chance(0.5) ? 'L' : 'R', kind: venues.pop()!, front: rng.chance(0.5) ? 'S' : 'N' });
      if (role === 'mall') want.push({ end: aveEnd ?? 'R', kind: 'mall', front: onAve(by, 'S') });
      if (role === 'civic') {
        const e = aveEnd ?? 'L';
        want.push({ end: e, kind: 'hospital', front: onAve(by, 'S') }, { end: e === 'L' ? 'R' : 'L', kind: 'bus', front: onAve(by, 'S') });
      }
      let x0 = r.x;
      let x1 = r.x + r.w;
      for (const w of want) {
        const dw = want.length > 1 ? 15 : 16;
        const left = w.end === 'L';
        const dh = Math.min(r.h, 24);
        deepLots.push({ lot: { x: left ? r.x : r.x + r.w - dw, y: w.front === 'S' ? r.y + r.h - dh : r.y, w: dw, h: dh, front: w.front, touchL: !left, touchR: left || want.length > 1, bx, by, deep: true }, kind: w.kind });
        if (left) x0 += dw; else x1 -= dw;
      }
      if (x1 - x0 < 9 && x1 > x0) fill(ground, x0, r.y, x1 - x0, r.h, GD.YARD);
      // Homes are 14 deep (a real flat's 12 rows inside its walls); the shops and offices of the town its own.
      const homes = role === 'flats' || role === 'core';
      const dN = homes ? 14 : rng.int(11, 13);
      const dS = homes ? 14 : rng.int(11, 13);
      const n0 = lots.length;
      lotsOfRow(rng, x0, x1, r.y, dN, 'N', bx, by, lots, ground, role === 'flats');
      // The mall's car park along the avenue beside it, in place of the row there.
      if (role === 'mall') layParking(rng.fork('mallpark'), city, { x: x0, y: r.y + dN + 2, w: x1 - x0, h: r.h - dN - 2 }, onAve(by, 'S'), (q) => ({ color: q.pick(OWN_CARS) }), 0.7);
      else lotsOfRow(rng, x0, x1, r.y + r.h - dS, dS, 'S', bx, by, lots, ground, role === 'flats');
      for (let k = n0; k < lots.length; k++) lotRole.push(role === 'mall' || role === 'civic' ? 'flats' : role);
    }
  // The civic blocks, the houses, the parks and the woods: their buildings are what they are.
  const fixed: { lot: Lot; kind: Kind }[] = [];
  for (let by = 0; by < NY; by++)
    for (let bx = 0; bx < NX; bx++) {
      const role = blockRole(bx, by);
      const r = blockRect(bx, by);
      const brng = rng.fork(`block${bx},${by}`);
      if (role === 'police') layPoliceBlock(brng, city, r, bx, by, fixed);
      else if (role === 'court') layCourtBlock(brng, city, r, bx, by, fixed);
      else if (role === 'prison') layJailBlock(brng, city, r, bx, by, fixed);
      else if (role === 'suburb') laySuburb(brng, city, r, bx, by, fixed);
      else if (role === 'rich') laySuburb(brng, city, r, bx, by, fixed, true);
      else if (role === 'industry') layIndustry(brng, city, r, bx, by, fixed);
      else if (role === 'towers') layTowers(brng, city, r, bx, by, fixed);
      else if (role === 'park') layPark(brng, city, r);
      else if (role === 'woods') layWoods(brng, city, r);
    }
  // What stands on each lot. A few of each district's own kind are sure to be there; on an avenue a row
  // has shops and offices, not homes (they look onto the side streets).
  const SURE_KINDS: Partial<Record<Role, (Kind | 'lot')[]>> = {
    core: ['shop', 'cafe', 'laundry', 'cafe', 'shop'],
    flats: ['lot', 'laundry', 'shop', 'lot'],
    office: ['lot', 'cafe', 'office', 'office'],
  };
  const sure = new Map<Role, (Kind | 'lot')[]>(Object.entries(SURE_KINDS).map(([k, v]) => [k as Role, [...v!]]));
  const onAvenue = (lot: Lot) => aveY(lot.front === 'N' ? lot.by : lot.by + 1);
  const kinds = new Map<number, Kind | 'lot'>();
  for (const li of rng.shuffle(lots.map((_, i) => i))) {
    const role = lotRole[li];
    const first = sure.get(role)?.shift();
    const kind: Kind | 'lot' = first ?? (onAvenue(lots[li]) ? rng.pick<Kind>(['shop', 'cafe', 'office', 'office'])
      : role === 'office' ? (rng.chance(0.8) ? 'office' : 'flat')
      // The old town's streets are its high street: shops on the ground floor, flats over them.
      : role === 'core' ? (rng.chance(0.55) ? 'shop' : rng.chance(0.7) ? 'flat' : 'office')
      : rng.chance(0.92) ? 'flat' : 'office');
    // A lot no flat plan fits is built as offices, never cut into rooms at random.
    kinds.set(li, kind === 'flat' && !flatsFit(lots[li].w, lots[li].h) ? 'office' : kind);
  }
  // The bank: on an avenue in the old town or the business blocks, where the money is; else any office.
  {
    const cand = [...kinds].filter(([li, k]) => (k === 'office' || k === 'shop' || k === 'cafe') && (lotRole[li] === 'office' || lotRole[li] === 'core'));
    const best = cand.find(([li]) => onAvenue(lots[li])) ?? cand.find(([, k]) => k === 'office');
    if (best) kinds.set(best[0], 'bank');
  }
  for (const d of deepLots) { lots.push(d.lot); kinds.set(lots.length - 1, d.kind); }
  for (const { lot, kind } of fixed) { lots.push(lot); kinds.set(lots.length - 1, kind); }
  const num = { n: 0 };
  const dealerLi = [...kinds].filter(([, k]) => k === 'lot').map(([li]) => li).sort((a, b) => lots[b].w - lots[a].w || a - b)[0] ?? -1;
  lots.forEach((lot, li) => {
    const kind = kinds.get(li)!;
    if (kind === 'lot') {
      // The widest open lot sells used cars; the rest are car parks.
      if (li === dealerLi) {
        fill(ground, lot.x, lot.y, lot.w, lot.h, GD.LOT);
        city.dealer = { x: lot.x, y: lot.y, w: lot.w, h: lot.h, front: lot.front, cars: [], booth: { x: 0, y: 0, w: 0, h: 0 } };
        layDealer(city, city.dealer);
      } else layParking(rng.fork(`park${li}`), city, lot, lot.front, (q) => ({ color: q.pick(OWN_CARS) }), 0.6, awayFromCorner(lot));
      return;
    }
    const b = makeBuilding(rng.fork(`b${li}`), city, lot, kind, city.buildings.length, num);
    city.buildings.push(b);
    fill(ground, b.x, b.y, b.w, b.h, GD.BLD);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) city.bidx[at(x, y)] = b.id;
  });

  dressStreets(rng.fork('streets'), city);
  keepCrownsOffRoofs(city);
  // A dream car in the street wears its own loud colours, not the street's.
  for (const p of city.parked) { const pal = p.model && !p.live ? MODELS[p.model].colors : undefined; if (pal) p.color = pal[Math.floor(p.x + p.y) % pal.length]; }
  placeCams(rng.fork('cams'), city);
  for (let x = 0; x < MW; x++) for (const y of [0, MH - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  for (let y = 0; y < MH; y++) for (const x of [0, MW - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  addPoliceGarage(city);
  populate(rng.fork('people'), city);
  bornPast(city);
  world?.(city);
  liveNight(city, day);
  return city;
}

/**
 * A tree's crown never hangs over a roof: one planted near a house grows smaller to fit beside it, and
 * one with no room for a crown at all is not planted. The crown spreads some 1.4 × its radius once its
 * height is drawn, a little more on the side it leans to.
 */
function keepCrownsOffRoofs(city: City) {
  const SPREAD = 1.45, MIN = 7;
  const near = (t: { x: number; y: number }) => {
    let d = Infinity;
    for (const b of city.buildings) {
      const dx = Math.max(b.x * T - t.x, 0, t.x - (b.x + b.w) * T), dy = Math.max(b.y * T - t.y, 0, t.y - (b.y + b.h) * T);
      d = Math.min(d, Math.hypot(dx, dy));
    }
    return d;
  };
  city.trees = city.trees.filter((t) => {
    const room = (near(t) - 4) / SPREAD;
    if (room >= t.r) return true;
    if (room < MIN) return false;
    t.r = Math.floor(room);
    return true;
  });
}

/**
 * The police garage across the far end of the station's car park. Put up when the rest of the town stands,
 * last on every list and without its dice: the numbers of the houses in a saved game stay theirs.
 */
function addPoliceGarage(city: City) {
  const s = city.buildings.find((b) => b.kind === 'police');
  if (!s) return;
  const w = GARAGE.plan[0].length, h = GARAGE.plan.length;
  const bi = Array.from({ length: NX }, (_, i) => i).find((i) => { const r = blockRect(i, 0); return s.x >= r.x && s.x < r.x + r.w; });
  const bj = Array.from({ length: NY }, (_, j) => j).find((j) => { const r = blockRect(0, j); return s.y >= r.y && s.y < r.y + r.h; });
  if (bi === undefined || bj === undefined) return;
  const r = blockRect(bi, bj);
  const x = s.x === r.x ? s.x + s.w : r.x;
  const y = s.front === 'S' ? r.y : r.y + r.h - h;
  if (r.w - s.w < w || r.h < h + 8) return;
  const id = city.buildings.length;
  const unit: Unit = { id: city.units.length, b: id, floor: 0, label: '', kind: 'biz', residents: [] };
  city.units.push(unit);
  const flip = s.front === 'N';
  city.buildings.push({
    id, x, y, w, h, front: s.front, kind: 'depot', floors: [planned(GARAGE, w, h, flip, unit.id)],
    door: { x: x + GARAGE.door, y: flip ? y : y + h - 1 }, stairs: [], stair: null, name: 'полицейский гараж', address: s.address,
    sign: { text: 'GARAGE', color: '#6a9aff' }, roof: s.roof, open: [0, 48 * 3600], units: [unit.id], garage: GARAGE.gate,
  });
  fill(city.ground, x, y, w, h, GD.BLD);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) city.bidx[at(i, j)] = id;
  // The bays it stands on are gone, and those right before the gate and the door.
  const CLEAR = 3;
  const y0 = (flip ? y - CLEAR : y) * T, y1 = (flip ? y + h : y + h + CLEAR) * T;
  const on = (p: { x: number; y: number }, m = 0) => p.x > x * T - m && p.x < (x + w) * T + m && p.y > y0 - m && p.y < y1 + m;
  city.parked = city.parked.filter((p) => !on(p, 8));
  city.stripes = city.stripes.filter((p) => !on({ x: p.x + p.w / 2, y: p.y }));
  city.trees = city.trees.filter((t) => !on(t));
  city.puddles = city.puddles.filter((p) => !on(p));
  keepCrownsOffRoofs(city);
}

type Fixed = { lot: Lot; kind: Kind }[];
/** What faces the avenue where its block has one: the mall, the hospital, the bus station, the prison's gate, the shops by the houses. */
const onAve = (by: number, dflt: 'N' | 'S'): 'N' | 'S' => (aveY(by + 1) ? 'S' : aveY(by) ? 'N' : dflt);
/** People's own cars: not a cab. */
const OWN_CARS = CAR_COLORS.filter((c) => c !== '#c8a030');

/** The police station at one end of its block, its car park beside it: patrol cars in the bays, some officers' own. */
function layPoliceBlock(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const front = onAve(by, rng.chance(0.5) ? 'S' : 'N');
  // The station's end on the avenue, if the block is on one.
  const left = aveX(bx) ? true : aveX(bx + 1) ? false : rng.chance(0.5);
  const w = 16, h = 24;
  out.push({ lot: { x: left ? r.x : r.x + r.w - w, y: front === 'S' ? r.y + r.h - h : r.y, w, h, front, touchL: false, touchR: false, bx, by, deep: true }, kind: 'police' });
  // Beside it the station's car park, in off the same street: the patrol cars, the staff's own.
  const x0 = left ? r.x + w : r.x;
  const x1 = left ? r.x + r.w : r.x + r.w - w;
  layParking(rng, city, { x: x0, y: r.y, w: x1 - x0, h: r.h }, front, (q) => (q.chance(0.65) ? { color: POLICE_CAR, model: 'police' } : { color: q.pick(OWN_CARS) }), 0.75);
}

/** The courthouse set back from the street behind its square: flags, benches, lamps; lawns and trees either side. */
function layCourtBlock(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const front = onAve(by, rng.chance(0.5) ? 'S' : 'N');
  const w = 18, h = 24;
  const x = r.x + ((r.w - w) >> 1);
  const y = front === 'S' ? r.y + 1 : r.y + r.h - 1 - h;
  out.push({ lot: { x, y, w, h, front, touchL: false, touchR: false, bx, by, deep: true }, kind: 'court' });
  const sy0 = front === 'S' ? y + h : r.y;
  const sy1 = front === 'S' ? r.y + r.h : y;
  fill(city.ground, x - 2, sy0, w + 4, sy1 - sy0, GD.WALK);
  const near = front === 'S' ? sy0 : sy1 - 1;
  const far = front === 'S' ? sy1 - 1 : sy0;
  for (const fx of [x - 1, x + w]) city.decor.push({ x: fx * T + T / 2, y: near * T + T / 2, kind: 'flag' });
  for (const fx of [x - 1, x + w]) city.lamps.push({ x: fx * T + T / 2, y: far * T + T / 2, mode: 'ok' });
  for (let k = 0; k < 2; k++) {
    const yy = (sy0 + sy1) / 2 + (k ? 1.5 : -1.5);
    city.benches.push({ x: (x - 1) * T + T / 2, y: yy * T, horiz: false }, { x: (x + w) * T + T / 2, y: yy * T, horiz: false });
  }
  for (const [lx0, lx1] of [[r.x, x - 2], [x + w + 2, r.x + r.w]])
    for (let ty = r.y + 3; ty < r.y + r.h - 2; ty += 6) city.trees.push({ x: ((lx0 + lx1) / 2) * T + rng.int(-4, 4), y: ty * T + rng.int(-4, 4), r: rng.int(10, 13) });
}

/**
 * The county jail: a wall on the edge of the block with a watchtower at each corner and the gate before
 * the front door; inside, the concrete forecourt, the jail, and behind it the exercise yard.
 */
function layJailBlock(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const g = city.ground;
  const front: 'N' | 'S' = onAve(by, rng.chance(0.5) ? 'S' : 'N');
  const w = 24, h = 16;
  const jx = r.x + 3;
  const jy = front === 'S' ? r.y + r.h - 5 - h : r.y + 5;
  out.push({ lot: { x: jx, y: jy, w, h, front, touchL: false, touchR: false, bx, by }, kind: 'prison' });
  const doorX = jx + (w >> 1);
  fill(g, r.x, r.y, r.w, 1, GD.WALL);
  fill(g, r.x, r.y + r.h - 1, r.w, 1, GD.WALL);
  fill(g, r.x, r.y, 1, r.h, GD.WALL);
  fill(g, r.x + r.w - 1, r.y, 1, r.h, GD.WALL);
  fill(g, r.x + 1, front === 'S' ? jy + h : r.y + 1, r.w - 2, 4, GD.DRIVE);
  const wy = front === 'S' ? r.y + r.h - 1 : r.y;
  const farY = front === 'S' ? r.y : r.y + r.h - 1;
  fill(g, doorX - 1, wy, 3, 1, GD.DRIVE);
  city.walls.push(
    { x: r.x, y: r.y + 2, w: 1, h: r.h - 4, tower: false }, { x: r.x + r.w - 1, y: r.y + 2, w: 1, h: r.h - 4, tower: false },
    { x: r.x + 2, y: farY, w: r.w - 4, h: 1, tower: false },
    { x: r.x + 2, y: wy, w: doorX - 1 - (r.x + 2), h: 1, tower: false }, { x: doorX + 2, y: wy, w: r.x + r.w - 2 - (doorX + 2), h: 1, tower: false },
  );
  for (const [tx, ty] of [[r.x, r.y], [r.x + r.w - 2, r.y], [r.x, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]]) {
    city.walls.push({ x: tx, y: ty, w: 2, h: 2, tower: true });
    fill(g, tx, ty, 2, 2, GD.WALL);
  }
  // Floodlights over the yard and the forecourt; a basketball hoop in the yard.
  const yard0 = front === 'S' ? r.y + 2 : jy + h + 1;
  for (const [lx, ly] of [[r.x + 3, yard0], [r.x + r.w - 4, yard0], [r.x + 3, front === 'S' ? jy + h + 2 : r.y + 3], [r.x + r.w - 4, front === 'S' ? jy + h + 2 : r.y + 3]])
    city.lamps.push({ x: lx * T + T / 2, y: ly * T + T / 2, mode: rng.chance(0.1) ? 'flicker' : 'ok' });
  city.decor.push({ x: (r.x + (r.w >> 1)) * T, y: (yard0 + 2) * T, kind: 'hoop' });
}

/**
 * A suburban block: one house on each side, back to back, each on a lot the width of the block. A lawn in
 * front with the path to the door, the driveway beside the house (the car on it), the mailbox at the end
 * of the drive, the back garden fenced in. Trees on the lawns and along the kerb.
 */
function laySuburb(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed, rich = false) {
  const g = city.ground;
  const LD = r.h >> 1;
  // A mansion is shallower for its width, to leave the garden behind it room for the pool.
  // Houses from their real plans (plans.ts HOUSES): the mansion the one-storey ranch, the street's houses two storeys.
  const plan = HOUSES.find((p) => p.id === (rich ? 'ranch' : 'two-storey'))!;
  const HH = plan.h;
  const fence = (x0: number, y0: number, x1: number, y1: number, kind: 'wood' | 'picket' = 'wood') => city.fences.push({ x0: x0 * T, y0: y0 * T, x1: x1 * T, y1: y1 * T, kind });
  fence(r.x, r.y + LD, r.x + r.w, r.y + LD);
  for (const front of ['N', 'S'] as const) {
    const y0 = front === 'N' ? r.y : r.y + LD;
    // No driveways onto an avenue. On that side by the avenues' crossing, two shops set back behind their
    // car park; elsewhere the gardens end at a fence and a belt of trees along it.
    if (aveY(front === 'N' ? by : by + 1)) {
      if (aveX(bx) || aveX(bx + 1)) layStrip(rng, city, r, y0, LD, front, bx, by, out);
      else layBelt(rng, city, r, y0, LD);
      continue;
    }
    const lawn = rich ? 1 : 2;
    const hy = front === 'N' ? y0 + lawn : y0 + LD - lawn - HH;
    const strip = front === 'N' ? r.y - SW : r.y + r.h + SW - 1;
    const edgeY = front === 'N' ? y0 : y0 + LD;
    const back0 = front === 'N' ? hy + HH : y0;
    const backH = front === 'N' ? y0 + LD - back0 : hy - y0;
    const backLine = front === 'N' ? hy + HH : hy;
    // A row of houses, two to a half-block, each on its own lot with its drive beside it, as a street of
    // houses is built: some 15 m across a house, 18 m a lot. The hall runs along the drive's
    // side, the rooms off it. No garage built in: the car stands on the drive.
    // The rich: one mansion to the half-block, 25 m across, the garage built in for two cars.
    const LOTS = rich ? 1 : 2;
    const LW = Math.floor(r.w / LOTS);
    for (let k = 0; k < LOTS; k++) {
    const lx = r.x + k * LW;
    // The street's drives all on one side, so each house stands apart with its drive beside it.
    const driveLeft = rich ? rng.chance(0.5) : (by + bx + (front === 'N' ? 1 : 0)) % 2 === 0;
    const hw = plan.w;
    // A house's drive on one side, a strip of yard on the other: never the house against its neighbour's drive.
    const hx = rich ? (driveLeft ? lx + 4 : lx + LW - 4 - hw) : driveLeft ? lx + 2 : lx + LW - 2 - hw;
    // The plan has its hall (and garage) on the left: mirrored for a drive on the right.
    const { c, garage } = driveLeft ? { c: plan.c, garage: plan.garage } : houseMirror(plan);
    out.push({ lot: { x: hx, y: hy, w: hw, h: HH, front, touchL: false, touchR: false, bx, by, c, garage, house: { plan: plan.id, mirror: !driveLeft }, floors: rich ? [1, 1] : [2, 2] }, kind: 'house' });
    const dx = garage ? hx + garage.x0 : rich ? (driveLeft ? lx + 1 : lx + LW - 3) : driveLeft ? lx : lx + LW - 2;
    const dw = garage ? garage.x1 - garage.x0 + 1 : 2;
    const dy0 = front === 'N' ? y0 : garage ? hy + HH : hy;
    const dy1 = front === 'N' ? (garage ? hy : hy + HH) : y0 + LD;
    fill(g, dx, dy0, dw, dy1 - dy0, GD.DRIVE);
    fill(g, dx, strip, dw, 1, GD.DRIVE);
    const doorX = hx + c + 1;
    fill(g, doorX, front === 'N' ? y0 : hy + HH, 1, lawn, GD.DRIVE);
    fill(g, doorX, strip, 1, 1, GD.DRIVE);
    if (!garage) {
      if (rng.chance(0.75)) city.parked.push({ x: (dx + 1) * T, y: (front === 'N' ? y0 + 5.5 : y0 + LD - 5.5) * T, horiz: false, color: rng.pick(OWN_CARS), model: rich ? 'luxury' : undefined });
      if (rng.chance(0.3)) city.parked.push({ x: (dx + 1) * T, y: (front === 'N' ? y0 + 10.5 : y0 + LD - 10.5) * T, horiz: false, color: rng.pick(OWN_CARS) });
    }
    city.decor.push({ x: (driveLeft ? dx + dw : dx - 1) * T + T / 2, y: (front === 'N' ? y0 : y0 + LD - 1) * T + T / 2, kind: 'mailbox' });
    // The back garden: the block's sides, and across the side yards at the back of the house (a gate over the drive).
    fence(lx, back0, lx, back0 + backH);
    if (k === LOTS - 1) fence(r.x + r.w, back0, r.x + r.w, back0 + backH);
    fence(lx, backLine, hx, backLine);
    fence(hx + hw, backLine, lx + LW, backLine);
    if (rich) {
      // A clipped hedge along the front, open at the drive and the path; behind the house the pool.
      const gaps = [[dx, dx + dw], [doorX, doorX + 1]].sort((a, b) => a[0] - b[0]);
      const hy0 = (front === 'N' ? edgeY : edgeY - 1) * T + T / 2;
      let x = lx;
      for (const [a, b] of gaps) { if (a - x >= 1) city.hedges.push({ x0: x * T, y0: hy0 - 6, x1: a * T, y1: hy0 + 6 }); x = Math.max(x, b); }
      if (lx + LW - x >= 1) city.hedges.push({ x0: x * T, y0: hy0 - 6, x1: (lx + LW) * T, y1: hy0 + 6 });
      const px = driveLeft ? hx + hw - 6 : hx + 6;
      city.decor.push({ x: px * T, y: (back0 + backH / 2) * T, kind: 'pool' });
    } else if (rng.chance(0.35)) {
      const gaps = [[dx, dx + dw], [doorX, doorX + 1]].sort((a, b) => a[0] - b[0]);
      let x = lx;
      for (const [a, b] of gaps) { if (a > x) fence(x, edgeY, a, edgeY, 'picket'); x = Math.max(x, b); }
      if (x < lx + LW) fence(x, edgeY, lx + LW, edgeY, 'picket');
    }
    // Trees on the front lawn either side of the path, one or two in the back garden.
    const ty = (front === 'N' ? y0 + 1.5 : y0 + LD - 1.5) * T;
    for (const tx of [hx + 2, hx + hw - 3]) if (Math.abs(tx - doorX) > 2 && !(tx >= dx - 1 && tx <= dx + dw) && rng.chance(0.6)) city.trees.push({ x: tx * T + T / 2, y: ty, r: rng.int(9, 12) });
    for (let n = rich ? -1 : rng.int(0, 1); n >= 0; n--) {
      let bt = lx + rng.int(3, LW - 3);
      if (bt >= dx - 1 && bt <= dx + 2) bt = driveLeft ? lx + LW - 3 : lx + 3;
      city.trees.push({ x: bt * T, y: (back0 + backH / 2) * T, r: rng.int(10, 14) });
    }
    }
  }
  // The kerbside verges are planted with the street (dressStreets), on its rhythm.
}

/**
 * The works: on each side of the block a warehouse at the back of its half, a concrete yard before it out
 * to the street behind a wire fence, the gate wide enough for a lorry, lorries at the loading doors,
 * skips and floodlights. Its long blank side is the street's.
 */
function layIndustry(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const g = city.ground;
  const LD = r.h >> 1;
  const fence = (x0: number, y0: number, x1: number, y1: number) => city.fences.push({ x0: x0 * T, y0: y0 * T, x1: x1 * T, y1: y1 * T, kind: 'wire' });
  fence(r.x, r.y + LD, r.x + r.w, r.y + LD);
  for (const front of ['N', 'S'] as const) {
    const y0 = front === 'N' ? r.y : r.y + LD;
    const HH = 12;
    const ww = rng.int(20, 24);
    const wx = rng.chance(0.5) ? r.x + 1 : r.x + r.w - 1 - ww;
    // The warehouse against the block's middle, its door toward the street.
    const wy = front === 'N' ? y0 + LD - HH - 1 : y0 + 1;
    out.push({ lot: { x: wx, y: wy, w: ww, h: HH, front, touchL: false, touchR: false, bx, by, deep: true }, kind: 'warehouse' });
    // The yard: concrete between the warehouse and the street, the fence along the street with the gate.
    const yd0 = front === 'N' ? y0 : wy + HH;
    const ydH = front === 'N' ? wy - y0 : y0 + LD - (wy + HH);
    fill(g, r.x, yd0, r.w, ydH, GD.LOT);
    const edge = front === 'N' ? y0 : y0 + LD;
    const gate = wx + (ww >> 1) - 3;
    fence(r.x, edge, gate, edge);
    fence(gate + 6, edge, r.x + r.w, edge);
    fence(r.x, front === 'N' ? y0 : y0 + LD, r.x, front === 'N' ? y0 + LD : y0);
    fence(r.x + r.w, front === 'N' ? y0 : y0 + LD, r.x + r.w, front === 'N' ? y0 + LD : y0);
    driveway(city, gate, 6, front === 'N' ? y0 : y0 + LD - 1, front);
    // Lorries backed up to the loading doors, nose to the gate; a skip by the wall.
    const ly = (front === 'N' ? wy - 3 : wy + HH + 3) * T;
    for (const tx of [wx + 3, wx + ww - 4]) if (rng.chance(0.7)) city.parked.push({ x: tx * T, y: ly, horiz: false, color: rng.pick(['#6a6a62', '#3a4a6a', '#7a3a2a', '#d8d0c0']), model: 'truck', a: front === 'N' ? -Math.PI / 2 : Math.PI / 2 });
    city.decor.push({ x: (wx + (ww >> 1)) * T + T, y: (front === 'N' ? wy - 1 : wy + HH + 1) * T + T / 2, kind: 'dumpster' });
    for (const lx of [r.x + 2, r.x + r.w - 3]) city.lamps.push({ x: lx * T + T / 2, y: (front === 'N' ? y0 + 2 : y0 + LD - 3) * T + T / 2, mode: rng.chance(0.15) ? 'flicker' : 'ok' });
  }
}

/**
 * The new estate: two tall blocks of flats, one to each street, set back behind a lawn, and between them
 * the court they share — grass, trees, benches and a half court for the boys.
 */
function layTowers(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const g = city.ground;
  const HH = 14;
  const set = 2;
  for (const front of ['N', 'S'] as const) {
    const hy = front === 'N' ? r.y + set : r.y + r.h - set - HH;
    const ww = r.w - 4;
    const c = flatStair(rng, ww, HH);
    out.push({ lot: { x: r.x + 2, y: hy, w: ww, h: HH, front, touchL: false, touchR: false, bx, by, c, floors: [6, 8] }, kind: 'flat' });
    // The path from the street to the door, and one through to the court behind.
    const doorX = r.x + 2 + c + 1;
    fill(g, doorX - 1, front === 'N' ? r.y : hy + HH, 3, set, GD.DRIVE);
    fill(g, r.x, front === 'N' ? hy + HH : hy - 1, r.w, 1, GD.DRIVE);
  }
  // The court: a path round it, the half court in the middle, benches and trees.
  const cy0 = r.y + set + HH + 1, cy1 = r.y + r.h - set - HH - 1;
  const mid = (cy0 + cy1) / 2;
  city.decor.push({ x: (r.x + (r.w >> 1)) * T, y: (mid - 1) * T, kind: 'hoop' });
  for (const dx of [4, r.w - 5]) {
    city.benches.push({ x: (r.x + dx) * T + T / 2, y: mid * T, horiz: false });
    city.trees.push({ x: (r.x + dx + (dx < 10 ? -2 : 2)) * T, y: (mid - 2) * T, r: rng.int(10, 13) });
    city.trees.push({ x: (r.x + dx + (dx < 10 ? -2 : 2)) * T, y: (mid + 2) * T, r: rng.int(10, 13) });
  }
}

/**
 * The suburb's side on an avenue by the crossing: a strip of two shops at the back of the half-block, a
 * walk along their fronts, and before it the car park, as such strips are built: one row of bays nosed
 * to the shops, a one-way aisle in from the street at one end and out at the other, a planted edge
 * against the pavement. The block's fence behind, against the gardens.
 */
function layStrip(rng: Rng, city: City, r: Rect, y0: number, LD: number, front: 'N' | 'S', bx: number, by: number, out: Fixed) {
  const g = city.ground;
  const HH = 8;
  // u: tiles in from the street edge of the half-block.
  const yAt = (u: number) => (front === 'N' ? y0 + u : y0 + LD - u - 1);
  const hy = front === 'N' ? y0 + LD - HH : y0;
  fill(g, r.x, front === 'N' ? y0 : y0 + HH, r.w, LD - HH, GD.LOT);
  fill(g, r.x, yAt(0), r.w, 1, GD.LAWN);
  fill(g, r.x, yAt(9), r.w, 1, GD.WALK);
  const kinds = rng.shuffle<Kind>(['shop', 'laundry', 'cafe']);
  const w = Math.floor((r.w - 2) / 2);
  for (let k = 0; k < 2; k++) out.push({ lot: { x: r.x + 1 + k * w, y: hy, w: w - (k === 0 ? 1 : 0), h: HH, front, touchL: false, touchR: false, bx, by }, kind: kinds[k] });
  // In and out: right-hand traffic keeps to the kerb, so in at the end the street's near lane comes from.
  for (const ex of [r.x + 1, r.x + r.w - 5]) driveway(city, ex, 4, yAt(0), front);
  // The bays: u 5..9, square to the shops.
  const BW_ = 2.2;
  const by0 = front === 'N' ? y0 + 5 : y0 + LD - 9;
  for (let x = r.x + 5; x + BW_ <= r.x + r.w - 5 + 0.01; x += BW_) {
    city.stripes.push({ x: Math.round(x * T), y: by0 * T, w: 1, h: 4 * T });
    if (rng.chance(0.55)) city.parked.push({ x: (x + BW_ / 2) * T, y: (by0 + 2) * T, horiz: false, color: rng.pick(OWN_CARS), model: parkedModel(Math.floor(x), by0), a: front === 'N' ? Math.PI / 2 : -Math.PI / 2 });
  }
  for (const tx of [r.x + 2, r.x + r.w / 2, r.x + r.w - 3]) if (tx > r.x + 5 && tx < r.x + r.w - 6) city.trees.push({ x: tx * T, y: (yAt(0) + 0.5) * T, r: rng.int(8, 10) });
}

/**
 * A driveway: the kerb dropped and the pavement crossed in concrete, `w` tiles wide from x, out from the
 * lot's street edge (row y) to the road.
 */
function driveway(city: City, x: number, w: number, y: number, front: 'N' | 'S') {
  const g = city.ground;
  const d = front === 'N' ? -1 : 1;
  for (let k = 0; k <= 8; k++) {
    const yy = y + d * k;
    const v = g[at(x, yy)];
    if (k > 0 && v !== GD.WALK && v !== GD.LAWN) break;
    fill(g, x, yy, w, 1, GD.DRIVE);
  }
}

/** The side of a lot away from its block's nearer corner: where its driveway goes, clear of the crossing. */
function awayFromCorner(lot: Lot): 'L' | 'R' {
  const r = blockRect(lot.bx, lot.by);
  return lot.x + lot.w / 2 < r.x + r.w / 2 ? 'R' : 'L';
}

/** A bay is 2.5 × 5 m (a car 4.4 m long is 44 px: a tile is 1.2 m), the aisle between the rows 6 m. */
const BAY_W = 2.2, BAY_D = 4, AISLE = 5;
/**
 * A surface car park laid out as real ones are. One aisle in from the street square to it — the
 * driveway at its mouth, dropped kerb and all — and bays square to the aisle on both sides where the lot
 * is wide enough, on one where it is not (the aisle then down the side `side`, clear of the corner).
 * A planted edge along the street with a tree at the end of each row of bays; what is left over planted.
 * `full`: the share of bays taken; `pick`: what stands in one.
 */
function layParking(rng: Rng, city: City, r: Rect, front: 'N' | 'S', pick: (q: Rng) => { color: string; model?: ModelId }, full: number, side: 'L' | 'R' = 'L') {
  const g = city.ground;
  fill(g, r.x, r.y, r.w, r.h, GD.LOT);
  const both = r.w >= 2 * BAY_D + AISLE + 1;
  const ax = both ? r.x + Math.floor((r.w - AISLE) / 2) : side === 'L' ? r.x : r.x + r.w - AISLE;
  const rows: { x0: number; nose: number }[] = [];
  if (both || side === 'R') rows.push({ x0: ax - BAY_D, nose: Math.PI });
  if (both || side === 'L') rows.push({ x0: ax + AISLE, nose: 0 });
  // Planted: the strip along the street, and the margins beside the rows.
  const yEdge = front === 'N' ? r.y : r.y + r.h - 1;
  fill(g, r.x, yEdge, r.w, 1, GD.LAWN);
  const used = rows.map((q) => [q.x0, q.x0 + BAY_D]).concat([[ax, ax + AISLE]]);
  for (let x = r.x; x < r.x + r.w; x++) if (!used.some(([a, b]) => x >= a && x < b)) fill(g, x, r.y, 1, r.h, GD.LAWN);
  driveway(city, ax, AISLE, yEdge, front);
  for (const q of rows) {
    city.trees.push({ x: (q.x0 + BAY_D / 2) * T, y: (yEdge + 0.5) * T, r: rng.int(8, 11) });
    // u: tiles in from the street, the bays one after another to the back.
    for (let u = 1; u + BAY_W <= r.h + 0.01; u += BAY_W) {
      const yTop = front === 'N' ? r.y + u : r.y + r.h - u - BAY_W;
      city.stripes.push({ x: q.x0 * T + (q.nose ? 0 : 4), y: Math.round(yTop * T), w: BAY_D * T - 4, h: 1 });
      if (!rng.chance(full)) continue;
      const c = pick(rng);
      // Most nose in; now and then one has backed in.
      const a = rng.chance(0.15) ? q.nose + Math.PI : q.nose;
      city.parked.push({ x: (q.x0 + BAY_D / 2) * T, y: (yTop + BAY_W / 2) * T, horiz: true, color: c.color, model: c.model ?? parkedModel(q.x0, Math.floor(yTop)), a });
    }
  }
  // Lawn margins wide enough for one: a tree now and then.
  for (let x = r.x; x < r.x + r.w; x++) if (g[at(x, r.y + 2)] === GD.LAWN && (x === r.x || g[at(x - 1, r.y + 2)] !== GD.LAWN))
    for (let y = r.y + 3; y < r.y + r.h - 2; y += 5) city.trees.push({ x: (x + 0.5) * T, y: y * T, r: rng.int(7, 10) });
}

/** A belt of trees on rough grass between the avenue and the gardens behind it. */
function layBelt(rng: Rng, city: City, r: Rect, y0: number, LD: number) {
  fill(city.ground, r.x, y0, r.w, LD, GD.GRASS);
  for (let k = 0; k < r.w * 0.9; k++) {
    const x = r.x + 1 + rng.next() * (r.w - 2), y = y0 + 1 + rng.next() * (LD - 2);
    if (city.trees.some((t) => Math.hypot(t.x - x * T, t.y - y * T) < 20)) continue;
    city.trees.push({ x: x * T, y: y * T, r: rng.int(10, 15) });
  }
}

/** Woods: a block of trees left standing, no paths through. */
function layWoods(rng: Rng, city: City, r: Rect) {
  fill(city.ground, r.x, r.y, r.w, r.h, GD.GRASS);
  for (let k = 0; k < r.w * r.h * 0.12; k++) {
    const x = r.x + 0.5 + rng.next() * (r.w - 1), y = r.y + 0.5 + rng.next() * (r.h - 1);
    if (city.trees.some((t) => Math.hypot(t.x - x * T, t.y - y * T) < 17)) continue;
    city.trees.push({ x: x * T, y: y * T, r: rng.int(11, 16) });
  }
}

/** A parked car's model: by where it stands, not drawn from the city's dice. No patrol cars or ambulances left about. */
function parkedModel(x: number, y: number): ModelId {
  const m = modelFor(x * 7919 + y * 104729 + 17);
  return m === 'police' || m === 'ambulance' ? 'sedan' : m;
}

/**
 * The used-car lot. A drive-out lane at one end; the front row noses to the street beside it; the back
 * row side-on along the back, noses to the lane, so every car can be driven off; the seller's booth in
 * the far back corner. Cheap and dear ones mixed, as many as there is room for.
 */
function layDealer(city: City, d: NonNullable<City['dealer']>) {
  // The two dream cars take the front row's best places; the rest rotate day by day (game/garage.ts).
  const ids: ModelId[] = (['hyper', 'sedan', 'roadster', 'compact', 'suv', 'wagon'] as ModelId[]).filter((id) => SALE_IDS.includes(id));
  // u: tiles in from the street edge.
  const yOf = (u: number) => (d.front === 'N' ? d.y + u : d.y + d.h - u);
  const toStreet = d.front === 'N' ? -Math.PI / 2 : Math.PI / 2;
  let k = 0;
  const put = (x: number, y: number, a: number) => {
    const car: Parked = { x: x * T, y: y * T, horiz: Math.abs(Math.cos(a)) > 0.5, color: '', model: ids[k % ids.length], a, live: true };
    const pal = MODELS[car.model!].colors ?? SALE_COLORS;
    car.color = pal[(k * 5 + city.seed) % pal.length];
    city.parked.push(car);
    d.cars.push(car);
    k++;
  };
  // Front row: a car every 2.6 tiles (room to squeeze between); back row side-on, up to the booth.
  for (let cx = d.x + 5.2; cx + 0.85 <= d.x + d.w - 0.1; cx += 2.6) put(cx, yOf(2.5), toStreet);
  for (let cx = d.x + 6; cx + 1.85 <= d.x + d.w - 2.1; cx += 3.95) put(cx, yOf(d.h - 1.6), Math.PI);
  d.booth = { x: d.x + d.w - 2, y: d.front === 'N' ? d.y + d.h - 2 : d.y, w: 2, h: 2 };
  // The drive-out lane's dropped kerb.
  driveway(city, d.x, 4, d.front === 'N' ? d.y : d.y + d.h - 1, d.front);
}

function layPark(rng: Rng, city: City, r: Rect) {
  fill(city.ground, r.x, r.y, r.w, r.h, GD.GRASS);
  const cx = r.x + Math.floor(r.w / 2) - 1;
  const cy = r.y + Math.floor(r.h / 2) - 1;
  fill(city.ground, cx, r.y, 2, r.h, GD.YARD);
  fill(city.ground, r.x, cy, r.w, 2, GD.YARD);
  fill(city.ground, cx - 3, cy - 3, 8, 8, GD.YARD);
  for (let i = 0; i < 40; i++) {
    const x = r.x + 1 + rng.next() * (r.w - 2);
    const y = r.y + 1 + rng.next() * (r.h - 2);
    if (city.ground[at(Math.floor(x), Math.floor(y))] !== GD.GRASS) continue;
    if (Math.abs(x - cx - 1) < 3 || Math.abs(y - cy - 1) < 3) continue;
    if (city.trees.some((t) => Math.hypot(t.x - x * T, t.y - y * T) < 22)) continue;
    city.trees.push({ x: x * T, y: y * T, r: rng.int(9, 15) });
  }
  for (const [dx, dy, horiz] of [[-6, -1.6, true], [5, -1.6, true], [-6, 2.6, true], [5, 2.6, true], [-1.6, -7, false], [2.6, 6, false]] as [number, number, boolean][])
    city.benches.push({ x: (cx + 1 + dx) * T, y: (cy + 1 + dy) * T, horiz });
  for (const [dx, dy] of [[-8, -2], [8, -2], [-2, -8], [-2, 8], [-3, -3], [4, 4]]) city.lamps.push({ x: (cx + 1 + dx) * T, y: (cy + 1 + dy) * T, mode: 'ok' });
}

/** The kerb trees' rhythm: one every LAMP_P tiles. */
const LAMP_P = 10;
/** On an avenue's planted median (its two middle tiles). */
const median = (x: number, y: number) =>
  AVE_X.some((i) => x === roadX(i) + 6 || x === roadX(i) + 7) || AVE_Y.some((j) => y === roadY(j) + 6 || y === roadY(j) + 7);

/** Nothing stuck on anything else: a tree or a hedge keeps clear of the lamps, a hydrant of both. */
function spaceOut(city: City) {
  const lamps = city.lamps;
  const trees: City['trees'] = [];
  // None left standing where a pocket or a drive was cut after it was planted.
  const g = city.ground;
  const offRoad = (t: { x: number; y: number }) => { const v = g[at(Math.floor(t.x / T), Math.floor(t.y / T))]; return v !== GD.PARK && v !== GD.ROAD && v !== GD.CROSS && v !== GD.INTER && v !== GD.DRIVE; };
  for (const t of city.trees)
    if (offRoad(t) && !lamps.some((l) => Math.hypot(l.x - t.x, l.y - t.y) < 2 * T) && !trees.some((o) => Math.hypot(o.x - t.x, o.y - t.y) < 1.8 * T)) trees.push(t);
  city.trees = trees;
  city.hedges = city.hedges.filter((h) => !lamps.some((l) => l.x > h.x0 - T && l.x < h.x1 + T && l.y > h.y0 - T && l.y < h.y1 + T));
  city.decor = city.decor.filter((d) => d.kind !== 'hydrant' || ![...lamps, ...trees].some((o) => Math.hypot(o.x - d.x, o.y - d.y) < 1.5 * T));
}

function dressStreets(rng: Rng, city: City) {
  const g = city.ground;
  const kerb = (x: number, y: number) => {
    const n = [g[at(x, y - 1)], g[at(x, y + 1)], g[at(x - 1, y)], g[at(x + 1, y)]];
    return n.map((v) => v === GD.PARK || v === GD.ROAD);
  };
  for (let y = 1; y < MH - 1; y++)
    for (let x = 1; x < MW - 1; x++) {
      const lawn = g[at(x, y)] === GD.LAWN;
      if (g[at(x, y)] !== GD.WALK && !lawn) continue;
      const [up, down, left, right] = kerb(x, y);
      if (lawn && !(up || down || left || right)) continue;
      const nearCross = [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => g[at(x + dx, y + dy)] === GD.CROSS);
      if (nearCross) continue;
      if (((up || down) && x % 9 === 4) || ((left || right) && !(up || down) && y % 9 === 4)) {
        const r = rng.next();
        const mode = r < 0.04 ? 'dead' as const : r < 0.08 ? 'flicker' as const : 'ok' as const;
        const horiz = up || down;
        if (median(x, y)) {
          // One double lamp down the middle of the median (its first tile lays it, the second none).
          const first = horiz ? AVE_Y.some((j) => y === roadY(j) + 6) : AVE_X.some((i) => x === roadX(i) + 6);
          if (first) city.lamps.push(horiz ? { x: x * T + T / 2, y: (y + 1) * T, mode, kind: 'double', ax: 0, ay: 1 } : { x: (x + 1) * T, y: y * T + T / 2, mode, kind: 'double', ax: 1, ay: 0 });
        } else if (lawn) {
          // The suburb's grass verge: a low lantern on a post, in the middle of the strip.
          city.lamps.push({ x: x * T + T / 2, y: y * T + T / 2, mode, kind: 'post' });
        } else if (horiz) city.lamps.push({ x: x * T + T / 2, y: up ? y * T + 2 : y * T + T - 2, mode, kind: 'arm', ax: 0, ay: up ? -1 : 1 });
        else city.lamps.push({ x: left ? x * T + 2 : x * T + T - 2, y: y * T + T / 2, mode, kind: 'arm', ax: left ? -1 : 1, ay: 0 });
      } else if (median(x, y)) {
        // The avenue's median is planted on its own (below).
      } else if ((up || down || left || right) && (up || down ? x : y) % (2 * LAMP_P) === 5) {
        // A tree in a pit right at the kerb (never out on the pavement), every other lamp's span, where
        // nothing else needs it (kept clear of the lamps after). Not in front of a door, across a drive,
        // nor by a pocket where cars pull in and people get out.
        const busy = [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => { const v = g[at(x + dx, y + dy)]; return v === GD.DRIVE || v === GD.BLD || v === GD.LOT; });
        if (!busy && (lawn || rng.chance(0.6))) city.trees.push({ x: x * T + T / 2, y: y * T + T / 2, r: lawn ? rng.int(9, 11) : rng.int(8, 10) });
      } else if (!lawn && (up || down || left || right) && (x * 7 + y * 13) % 41 === 0) {
        city.decor.push({ x: x * T + T / 2, y: y * T + T / 2, kind: 'hydrant' });
      }
    }
  // Bins by the shop doors, dumpsters in the yards.
  for (const b of city.buildings) {
    if (b.kind !== 'flat' && b.kind !== 'office' && b.kind !== 'house' && b.kind !== 'prison') city.decor.push({ x: (b.door.x + 2) * T + T / 2, y: (b.front === 'S' ? b.door.y + 1 : b.door.y - 1) * T + T / 2, kind: 'bin' });
    const by = b.front === 'S' ? b.y - 1 : b.y + b.h;
    if (g[at(b.x + 2, by)] === GD.YARD && rng.chance(0.35)) city.decor.push({ x: (b.x + 2) * T + T, y: by * T + T / 2, kind: 'dumpster' });
  }
  layPockets(city);
  // The avenues' medians: a tree every LAMP_P tiles, a low clipped hedge in the gaps; nothing within reach
  // of a crossing (the lamps stand on the median's kerbs, laid above).
  const clear = (x: number, y: number) => { for (let d = -3; d <= 3; d++) for (const [a, b] of [[x + d, y], [x, y + d]]) { const v = g[at(a, b)]; if (v === GD.CROSS || v === GD.INTER) return false; } return true; };
  const plant = (cx: number, cy: number, horiz: boolean, k: number) => {
    const m = k % LAMP_P;
    const tx = Math.floor(cx / T), ty = Math.floor(cy / T);
    if (!clear(tx, ty)) return;
    if (m === 7) city.trees.push({ x: cx, y: cy, r: rng.int(10, 12) });
    else if (m === 4 || m === 9) city.hedges.push(horiz ? { x0: cx - T / 2, y0: cy - 7, x1: cx + T * 1.5, y1: cy + 7 } : { x0: cx - 7, y0: cy - T / 2, x1: cx + 7, y1: cy + T * 1.5 });
  };
  for (let i = 0; i <= NX; i++) if (aveX(i)) for (let y = 0; y < MH; y++) if (g[at(roadX(i) + 6, y)] === GD.LAWN) plant((roadX(i) + 7) * T, y * T + T / 2, false, y);
  for (let j = 0; j <= NY; j++) if (aveY(j)) for (let x = 0; x < MW; x++) if (g[at(x, roadY(j) + 6)] === GD.LAWN) plant(x * T + T / 2, (roadY(j) + 7) * T, true, x);
  spaceOut(city);
  // Parked cars along the kerbs — never across a driveway: the kerb beside the bay, a tile either side, has no drive on it.
  const drive = (x: number, y: number) => x >= 0 && y >= 0 && x < MW && y < MH && g[at(x, y)] === GD.DRIVE;
  for (let i = 0; i <= NX; i++)
    if (!aveX(i)) for (const dx of [0, roadWX(i) - 2])
      for (let y = 0; y < MH - 4; y += 5) {
        const x = roadX(i) + dx;
        const kx = dx === 0 ? x - 1 : x + 2;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x, y + k)] !== GD.PARK) ok = false;
        // Not across a driveway, and a car's length clear of a crosswalk.
        for (let k = -1; k <= 4; k++) if (drive(kx, y + k)) ok = false;
        for (let k = -3; k <= 6; k++) if (g[at(x, y + k)] === GD.CROSS) ok = false;
        // Right-hand traffic: the west strip is the southbound side, the east one northbound.
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 1) * T, y: (y + 2) * T, horiz: false, color: rng.pick(CAR_COLORS), model: parkedModel(x, y), a: dx === 0 ? Math.PI / 2 : -Math.PI / 2 });
      }
  for (let j = 0; j <= NY; j++)
    if (!aveY(j)) for (const dy of [0, roadWY(j) - 2])
      for (let x = 0; x < MW - 4; x += 5) {
        const y = roadY(j) + dy;
        const ky = dy === 0 ? y - 1 : y + 2;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x + k, y)] !== GD.PARK) ok = false;
        for (let k = -1; k <= 4; k++) if (drive(x + k, ky)) ok = false;
        for (let k = -3; k <= 6; k++) if (g[at(x + k, y)] === GD.CROSS) ok = false;
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 2) * T, y: (y + 1) * T, horiz: true, color: rng.pick(CAR_COLORS), model: parkedModel(x, y), a: dy === 0 ? Math.PI : 0 });
      }
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) city.decor.push({ x: (roadX(i) + roadWX(i) / 2) * T, y: (roadY(j) + roadWY(j) / 2) * T, kind: 'manhole' });
  for (let k = 0; k < 160; k++) {
    const x = rng.int(0, MW - 1);
    const y = rng.int(0, MH - 1);
    const v = g[at(x, y)];
    if (v !== GD.ROAD && v !== GD.WALK && v !== GD.YARD && v !== GD.PARK && v !== GD.INTER && v !== GD.DRIVE) continue;
    city.puddles.push({ x: x * T + rng.int(0, T), y: y * T + rng.int(0, T), rx: rng.int(5, 16), ry: rng.int(3, 7) });
  }
}

/**
 * The pockets off the avenues: a bay cut into the pavement strip where a car may stop — before the door
 * of whatever faces the avenue (not a home), and on each stretch with none a bus stop, its shelter on
 * the pavement behind. Kept clear of the crossings, so a car can pull in and out of it.
 */
function layPockets(city: City) {
  const g = city.ground;
  const LEN = 13;
  // Along an avenue: its stretches between crossings, each side; long = tiles along it.
  const doIt = (horiz: boolean, road: number) => {
    const a0 = horiz ? roadY(road) : roadX(road), W = AVE;
    const bands = horiz ? Array.from({ length: NX + 1 }, (_, i) => [roadX(i), roadX(i) + roadWX(i)]) : Array.from({ length: NY + 1 }, (_, j) => [roadY(j), roadY(j) + roadWY(j)]);
    for (let k = 0; k + 1 < bands.length; k++) {
      const lo = bands[k][1] + 10, hi = bands[k + 1][0] - 10;
      for (const side of [0, 1]) {
        // side 0: the strip on the low side (north / west); 1: the high side.
        const s0 = side ? a0 + W - 2 : a0;
        const doors = city.buildings.filter((b) => horiz && b.kind !== 'flat' && b.kind !== 'house' && b.kind !== 'office'
          && (side === 0 ? b.front === 'S' && b.y + b.h <= a0 && b.y + b.h >= a0 - 12 : b.front === 'N' && b.y >= a0 + W && b.y <= a0 + W + 12)
          && b.door.x >= bands[k][1] && b.door.x < bands[k + 1][0]);
        const at0 = doors.length ? doors.map((b) => b.door.x) : [];
        let stop = false;
        if (!at0.length && (k + side + road) % 2 === 0) { at0.push(Math.round((lo + hi) / 2)); stop = true; }
        for (const c0 of at0) {
          const c = Math.max(lo, Math.min(hi, c0));
          for (let t = c - (LEN >> 1); t <= c + (LEN >> 1); t++)
            for (const q of [s0, s0 + 1]) { const [x, y] = horiz ? [t, q] : [q, t]; g[at(x, y)] = GD.PARK; }
          if (stop) {
            const q = side ? a0 + W + 1.5 : a0 - 1.5;
            city.decor.push(horiz ? { x: c * T + T / 2, y: q * T, kind: 'shelter', horiz: true } : { x: q * T, y: c * T + T / 2, kind: 'shelter', horiz: false });
          }
        }
      }
    }
  };
  for (const i of AVE_X) doIt(false, i);
  for (const j of AVE_Y) doIt(true, j);
}

// ---- cameras --------------------------------------------------------------------------------------

/** Pieces drawn much shallower than the tile they stand on: how far they reach from the wall, in tiles. */
const THIN: Record<string, number> = { radiator: 4 / T, tv: 7 / T };
/**
 * Whether the point (building coords, tiles) is on a tile taken by a thin piece but in front of it, on
 * bare floor. The tile stays taken for furnishing and for people's paths; the detective, who moves
 * freely, is stopped by the piece itself.
 */
export function clearOfThin(b: Building, f: number, x: number, y: number): boolean {
  const q = b.floors[f].furn.find((p) => p.blocks && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  const deep = q && THIN[q.look ?? q.kind];
  if (!q || !deep) return false;
  const out = q.side === 'N' ? y - q.y : q.side === 'S' ? q.y + q.h - y : q.side === 'W' ? x - q.x : q.x + q.w - x;
  return out >= deep;
}

export const blocksSight = (city: City, x: number, y: number) => {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!inMap(tx, ty)) return true;
  const v = city.ground[at(tx, ty)];
  return v === GD.BLD || v === GD.OUTER || v === GD.WALL;
};

/** Cone polygon (tile coords) a camera sees, cut by buildings. */
export function sightPoly(city: City, x: number, y: number, dir: number, fov: number, range: number): Pt[] {
  const pts: Pt[] = [{ x, y }];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = dir - fov / 2 + (fov * i) / n;
    let d = 0;
    while (d < range) {
      const nx = x + Math.cos(a) * (d + 0.2);
      const ny = y + Math.sin(a) * (d + 0.2);
      if (blocksSight(city, nx, ny)) break;
      d += 0.2;
    }
    pts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
  }
  return pts;
}

function placeCams(rng: Rng, city: City) {
  const picks = city.buildings.filter((b) => b.kind !== 'flat' && b.kind !== 'house');
  const flats = rng.shuffle(city.buildings.filter((b) => b.kind === 'flat')).slice(0, 3);
  // A doorbell with a camera on a few houses.
  const bells = city.buildings.filter((b) => b.kind === 'house' && rng.chance(0.2));
  for (const b of [...picks, ...flats, ...bells]) {
    const out = b.front === 'S' ? 1 : -1;
    const side = rng.chance(0.5) ? -1 : 1;
    const x = b.door.x + 0.5 + side * 1.5;
    const y = b.front === 'S' ? b.y + b.h + 0.15 : b.y - 0.15;
    const base = out > 0 ? Math.PI / 2 : -Math.PI / 2;
    const dir = base - side * out * (0.35 + rng.next() * 0.35);
    const fov = (70 * Math.PI) / 180;
    const range = b.kind === 'house' ? 5 + rng.int(0, 2) : 8 + rng.int(0, 3);
    city.cams.push({ id: city.cams.length + 1, b: b.id, x, y, dir, fov, range, name: b.kind === 'flat' || b.kind === 'house' ? b.address : b.name, poly: sightPoly(city, x, y, dir, fov, range) });
  }
}

type InPlace = Place & { k: 'in' };

function spotIn(rng: Rng, _city: City, b: Building, f: number, ok: (r: Room) => boolean): InPlace {
  const fl = b.floors[f];
  const opts: Pt[] = [];
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x;
      if (fl.t[i] !== FT.FLOOR || fl.solid[i] || fl.room[i] < 0) continue;
      if (ok(fl.rooms[fl.room[i]])) opts.push({ x, y });
    }
  const p = opts.length ? rng.pick(opts) : { x: b.door.x - b.x, y: b.door.y - b.y };
  const ri = fl.room[p.y * b.w + p.x];
  return { k: 'in', b: b.id, f, x: p.x, y: p.y, unit: ri >= 0 ? fl.rooms[ri].unit : -1, what: '' };
}

// ---- where a customer stands -----------------------------------------------------------------------

/**
 * Customers don't stand on any free tile: they take a place at the counter, round a table, in front of
 * a shelf or a washer, facing it, one person to a place. `side` is where their back is (as for home
 * seats), so they face the furniture.
 */
interface Seat extends Pt { side: Side; busy: [number, number][]; uses: number }
const FACES: Partial<Record<Kind, string[]>> = {
  bar: ['counter', 'table'], cafe: ['counter', 'table'], shop: ['fridge', 'bookshelf', 'counter'], laundry: ['washer', 'dryer', 'laundry', 'table', 'folding'],
  mall: ['rack', 'kiosk', 'fridge', 'bookshelf', 'counter'], market: ['stall'],
};
/** Where customers sit, building by building; elsewhere they stand facing FACES. */
const SEATERS: Partial<Record<Kind, string[]>> = {
  bar: ['chair', 'stool', 'booth'], cafe: ['chair', 'stool', 'booth'], restaurant: ['chair', 'stool', 'booth'], diner: ['chair', 'stool', 'booth'],
  bus: ['sbench'], hospital: ['wbench'], police: ['wbench'],
};
const seatCache = new Map<number, Seat[]>();
function seatsOf(b: Building): Seat[] {
  const hit = seatCache.get(b.id);
  if (hit) return hit;
  const want = FACES[b.kind] ?? [];
  const fl = b.floors[0];
  const seaters = SEATERS[b.kind];
  if (seaters) {
    // Seated customers: one to a chair, a stool or a place on a bench, facing what it faces.
    const chairs: Seat[] = [];
    for (const p of fl.furn)
      if (seaters.includes(p.kind))
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) chairs.push({ x, y, side: p.side, busy: [], uses: 0 });
    seatCache.set(b.id, chairs);
    return chairs;
  }
  const kindAt = new Map<number, string>();
  for (const p of fl.furn) if (p.blocks) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) kindAt.set(y * b.w + x, p.kind);
  const out: Seat[] = [];
  for (let y = 1; y < b.h - 1; y++)
    for (let x = 1; x < b.w - 1; x++) {
      const i = y * b.w + x;
      if (fl.t[i] !== FT.FLOOR || fl.solid[i] || fl.room[i] < 0) continue;
      const rt = fl.rooms[fl.room[i]].type;
      if (rt !== b.kind && !(b.kind === 'mall' && rt === 'shop')) continue;
      for (const [dx, dy, back] of [[0, -1, 'S'], [0, 1, 'N'], [-1, 0, 'E'], [1, 0, 'W']] as const) {
        const k = kindAt.get((y + dy) * b.w + x + dx);
        if (k && want.includes(k)) { out.push({ x, y, side: back, busy: [], uses: 0 }); break; }
      }
    }
  seatCache.set(b.id, out);
  return out;
}

/**
 * A customer's place in a bar, café, shop or laundry. With a time span, only a place free for all of
 * it (null if the house is full: the caller skips the visit); without one, the least used place.
 */
function visit(rng: Rng, city: City, b: Building, what: string, t0?: number, t1?: number): InPlace | null {
  const seats = seatsOf(b);
  if (!seats.length) return t0 === undefined ? { ...spotIn(rng, city, b, 0, (r) => r.type === b.kind), what } : null;
  // Never where a worker has his post.
  let pool = seats.filter((s) => !postTaken.has(`${b.id}:0:${s.x},${s.y}`));
  if (!pool.length) return t0 === undefined ? { ...spotIn(rng, city, b, 0, (r) => r.type === b.kind), what } : null;
  if (t0 !== undefined && t1 !== undefined) {
    pool = pool.filter((s) => s.busy.every(([a, z]) => t1 + 60 <= a || t0 - 60 >= z));
    if (!pool.length) return null;
  }
  const least = Math.min(...pool.map((s) => s.uses));
  const s = rng.pick(pool.filter((q) => q.uses === least));
  s.uses++;
  if (t0 !== undefined && t1 !== undefined) s.busy.push([t0, t1]);
  const ri = b.floors[0].room[s.y * b.w + s.x];
  const sit = !!SEATERS[b.kind];
  return { k: 'in', b: b.id, f: 0, x: s.x, y: s.y, unit: ri >= 0 ? b.floors[0].rooms[ri].unit : -1, what, side: s.side, pose: sit ? 'sit' : undefined, act: VISIT_ACT[b.kind] };
}
const VISIT_ACT: Partial<Record<Kind, Act>> = { bar: 'drink', cafe: 'eat', restaurant: 'eat', diner: 'eat', shop: 'shop', laundry: 'wash', mall: 'shop', market: 'shop' };

/**
 * A worker's post by a piece of furniture, one to a tile for the whole night: standing beside it and
 * facing it, or (`sit`) on the chair that stands at it. `back`: only the piece's back side (behind a
 * counter or a stall). Floors in `floors`, rooms passing `ok`.
 */
const postTaken = new Set<string>();
/** A customer's place already given out (customers come first only by chance of order). */
const customerAt = (b: Building, x: number, y: number) => (seatCache.get(b.id) ?? []).some((s) => s.x === x && s.y === y && s.uses > 0);
function postAt(rng: Rng, city: City, b: Building, targets: string[], what: string,
  o: { sit?: boolean; back?: boolean; floors?: number[]; ok?: (r: Room) => boolean; act?: Act; pose?: 'sit' | 'lie' } = {}): InPlace {
  const opts: (Pt & { f: number; side: Side; pose?: 'sit' | 'lie'; key: string })[] = [];
  const floors = o.floors ?? b.floors.map((_, i) => i);
  for (const fi of floors) {
    const fl = b.floors[fi];
    if (!fl) continue;
    const chairAt = new Map<number, Furn>();
    for (const p of fl.furn) if (p.kind === 'chair') chairAt.set(p.y * b.w + p.x, p);
    for (const p of fl.furn) {
      if (!targets.includes(p.kind)) continue;
      if (o.pose === 'lie') {
        // On it: a bed or a cot.
        const key = `${b.id}:${fi}:${p.x},${p.y}`;
        if (!postTaken.has(key)) opts.push({ x: p.x, y: p.y, f: fi, side: p.side, pose: 'lie', key });
        continue;
      }
      for (let y = p.y - 1; y <= p.y + p.h; y++)
        for (let x = p.x - 1; x <= p.x + p.w; x++) {
          const inX = x >= p.x && x < p.x + p.w;
          const inY = y >= p.y && y < p.y + p.h;
          if (inX === inY || x < 0 || y < 0 || x >= b.w || y >= b.h) continue;
          // The side of the piece this tile is on = where the worker's back is.
          const side: Side = inX ? (y < p.y ? 'N' : 'S') : x < p.x ? 'W' : 'E';
          if (o.back && side !== p.side) continue;
          const i = y * b.w + x;
          const ri = fl.room[i];
          if (ri < 0 || (o.ok && !o.ok(fl.rooms[ri]))) continue;
          const key = `${b.id}:${fi}:${x},${y}`;
          if (postTaken.has(key) || (fi === 0 && customerAt(b, x, y))) continue;
          if (o.sit) { const ch = chairAt.get(i); if (ch) opts.push({ x, y, f: fi, side: ch.side, pose: 'sit', key }); continue; }
          if (fl.t[i] === FT.FLOOR && !fl.solid[i]) opts.push({ x, y, f: fi, side, pose: o.pose, key });
        }
    }
  }
  if (!opts.length) {
    // No post by the furniture: any free floor in the right rooms, off the customers' places.
    const fi = floors[0] ?? 0;
    const fl = b.floors[fi];
    const seats = fi === 0 ? seatsOf(b) : [];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x;
      if (fl.t[i] !== FT.FLOOR || fl.solid[i] || fl.room[i] < 0 || (o.ok && !o.ok(fl.rooms[fl.room[i]]))) continue;
      const key = `${b.id}:${fi}:${x},${y}`;
      if (!postTaken.has(key) && !seats.some((q) => q.x === x && q.y === y)) opts.push({ x, y, f: fi, side: 'S', key });
    }
    if (!opts.length) return { ...spotIn(rng, city, b, fi, o.ok ?? (() => true)), what, act: o.act };
  }
  const s = rng.pick(opts);
  postTaken.add(s.key);
  const fl = b.floors[s.f];
  const ri = fl.room[s.y * b.w + s.x];
  return { k: 'in', b: b.id, f: s.f, x: s.x, y: s.y, unit: ri >= 0 ? fl.rooms[ri].unit : -1, what, side: s.side, pose: s.pose, act: o.act };
}

/** A free place in front of an office desk, facing it; each desk taken once. */
const deskTaken = new Set<string>();
function deskSeat(rng: Rng, b: Building, f: number): InPlace | null {
  const fl = b.floors[f];
  const opts: (Pt & { side: Side; key: string })[] = [];
  for (const p of fl.furn) {
    if (p.kind !== 'desk') continue;
    const key = `${b.id}:${f}:${p.x}:${p.y}`;
    if (deskTaken.has(key)) continue;
    const [dx, dy] = p.side === 'N' ? [0, 1] : p.side === 'S' ? [0, -1] : p.side === 'W' ? [1, 0] : [-1, 0];
    const x = p.side === 'N' || p.side === 'S' ? p.x + Math.floor(p.w / 2) : dx > 0 ? p.x + p.w : p.x - 1;
    const y = p.side === 'W' || p.side === 'E' ? p.y + Math.floor(p.h / 2) : dy > 0 ? p.y + p.h : p.y - 1;
    void dx;
    const i = y * b.w + x;
    if (x < 0 || y < 0 || x >= b.w || y >= b.h || fl.t[i] !== FT.FLOOR || fl.solid[i]) continue;
    const side: Side = p.side === 'N' ? 'S' : p.side === 'S' ? 'N' : p.side === 'W' ? 'E' : 'W';
    opts.push({ x, y, side, key });
  }
  if (!opts.length) return null;
  const s = rng.pick(opts);
  deskTaken.add(s.key);
  const ri = fl.room[s.y * b.w + s.x];
  return { k: 'in', b: b.id, f, x: s.x, y: s.y, unit: ri >= 0 ? fl.rooms[ri].unit : -1, what: '', side: s.side, pose: 'sit' };
}

// ---- where in a flat each pastime happens ----------------------------------------------------------

/** A place in a home: `f`, the floor (a house has two). */
interface Spot { x: number; y: number; f?: number; pose?: 'sit' | 'lie'; side?: Side; span?: number }
const spotCache = new Map<number, Record<Act, Spot[]>>();

/**
 * Where people sleep, as in life: a double bed sleeps two (one on each side), a single bed one, a sofa
 * one. Nobody sleeps on the floor, and never more than two to a place.
 */
interface SleepPlace { kind: 'double' | 'single' | 'sofa'; spots: Spot[] }
function sleepPlacesOf(furn: readonly (Furn & { f: number })[]): SleepPlace[] {
  const out: SleepPlace[] = [];
  const along = (p: Furn) => p.side === 'N' || p.side === 'S';
  for (const p of furn) {
    if (p.kind !== 'bed') continue;
    const span = along(p) ? p.h : p.w;
    const lie = (x: number, y: number): Spot => ({ x, y, f: p.f, pose: 'lie', side: p.side, span });
    const wide = along(p) ? p.w : p.h;
    if (p.look === 'single' || wide < 2) {
      out.push({ kind: 'single', spots: [lie(p.x + p.w / 2 - 0.5, p.y + p.h / 2 - 0.5)] });
      continue;
    }
    out.push({
      kind: 'double',
      spots: along(p) ? [p.x, p.x + p.w - 1].map((x) => lie(x, p.y + p.h / 2 - 0.5)) : [p.y, p.y + p.h - 1].map((y) => lie(p.x + p.w / 2 - 0.5, y)),
    });
  }
  for (const p of furn) {
    if (p.kind !== 'sofa') continue;
    // Along the sofa, head at one arm: a sofa on a north or south wall runs east–west.
    const across = along(p);
    out.push({ kind: 'sofa', spots: [{ x: p.x + p.w / 2 - 0.5, y: p.y + p.h / 2 - 0.5, f: p.f, pose: 'lie', side: across ? 'W' : 'N', span: across ? p.w : p.h }] });
  }
  return out;
}
/** What someone lies on, and how: the middle of his place on it, `side` toward the pillow, its length in tiles. */
export interface Rest { kind: 'bed' | 'sofa' | 'cot' | 'hbed'; x: number; y: number; side: Side; span: number }
/**
 * The bed under a lying person. A place at home carries its side and length already; a bunk or a hospital
 * bed is kept by its first tile only, and is measured here. Null: he lies on no bed (the floor).
 */
export function restOn(b: Building, pl: Place & { k: 'in' }): Rest | null {
  const on = b.floors[pl.f].furn.find((q) => ['bed', 'sofa', 'cot', 'hbed'].includes(q.kind)
    && pl.x + 0.5 > q.x && pl.x + 0.5 < q.x + q.w && pl.y + 0.5 > q.y && pl.y + 0.5 < q.y + q.h);
  if (!on) return null;
  const kind = on.kind as Rest['kind'];
  if (pl.span !== undefined) return { kind, x: pl.x, y: pl.y, side: pl.side ?? on.side, span: pl.span };
  // A bunk hangs on the wall by its long side, the pillow at its left end as one faces the wall (`flip`: the right).
  const left = ({ N: 'W', W: 'S', S: 'E', E: 'N' } as const)[on.side];
  const side: Side = kind !== 'cot' ? on.side : on.flip ? opp(left) : left;
  return { kind, x: on.x + on.w / 2 - 0.5, y: on.y + on.h / 2 - 0.5, side, span: side === 'N' || side === 'S' ? on.h : on.w };
}
/** A home's places to sleep, every floor of it. */
function homeSleep(city: City, unitId: number): SleepPlace[] {
  const u = city.units[unitId];
  const b = city.buildings[u.b];
  const floors = u.kind === 'house' ? b.floors.map((_, i) => i) : [u.floor];
  const furn: (Furn & { f: number })[] = [];
  for (const fi of floors) {
    const f = b.floors[fi];
    for (const p of f.furn) { const ri = f.room[p.y * b.w + p.x]; if (ri >= 0 && f.rooms[ri].unit === unitId) furn.push({ ...p, f: fi }); }
  }
  return sleepPlacesOf(furn);
}
/** How many can sleep in a home: two to a double bed, one to a single bed or a sofa. */
export function sleepRoom(city: City, unitId: number): number {
  return homeSleep(city, unitId).reduce((n, q) => n + q.spots.length, 0);
}
const isSpouse = (kind: string) => kind === 'муж' || kind === 'жена';
/**
 * Who sleeps where in a home, by the index into its `sleep` spots. A married couple shares a double bed;
 * everybody else gets a place of his own — a single bed, then a sofa, then a double bed alone — and only
 * when the home has nothing else left do two share one (never three).
 */
function bedsOf(city: City, unitId: number): Map<number, number> {
  const places = homeSleep(city, unitId);
  const idx: number[] = [];
  let n = 0;
  for (const q of places) { idx.push(n); n += q.spots.length; }
  const used = places.map(() => 0);
  const out = new Map<number, number>();
  const home = city.units[unitId].residents.map((id) => city.people[id]).filter((p) => p && !p.gone && !p.town);
  const take = (pid: number, pi: number) => { out.set(pid, idx[pi] + used[pi]); used[pi]++; };
  // Couples first, one double bed each.
  for (const p of home) {
    if (out.has(p.id)) continue;
    const mate = home.find((q) => q !== p && !out.has(q.id) && p.links.some((l) => l.to === q.id && isSpouse(l.kind)));
    if (!mate) continue;
    const pi = places.findIndex((q, i) => q.kind === 'double' && used[i] === 0);
    if (pi < 0) continue;
    take(p.id, pi);
    take(mate.id, pi);
  }
  const order: SleepPlace['kind'][] = ['single', 'sofa', 'double'];
  for (const p of home) {
    if (out.has(p.id)) continue;
    let pi = -1;
    for (const k of order) { pi = places.findIndex((q, i) => q.kind === k && used[i] === 0); if (pi >= 0) break; }
    // Nothing free: share the other side of a double bed.
    if (pi < 0) pi = places.findIndex((q, i) => q.kind === 'double' && used[i] === 1);
    if (pi >= 0) take(p.id, pi);
  }
  return out;
}

/** Where each of a home sleeps (the house's own tiles, `f`: the floor): whose room it is. */
export function bedAt(city: City, unitId: number): Map<number, { f: number; x: number; y: number }> {
  const all = homeSleep(city, unitId).flatMap((q) => q.spots);
  return new Map([...bedsOf(city, unitId)].map(([id, i]) => [id, { f: all[i].f!, x: Math.floor(all[i].x), y: Math.floor(all[i].y) }]));
}

/** A guest's place in someone's home: before the television, as friends sit. */
export function guestPlace(city: City, unit: number, what: string): Place & { k: 'in' } {
  const u = city.units[unit], s = unitSpots(city, unit).tv, q: Spot = s[s.length > 1 ? 1 : 0] ?? { x: 1, y: 1 };
  return { k: 'in', b: u.b, f: q.f ?? u.floor, x: q.x, y: q.y, unit, what, pose: 'sit' };
}

/** Where in a home each pastime happens: by the furniture for it, on whatever floor it stands. */
function unitSpots(city: City, unitId: number): Record<Act, Spot[]> {
  const hit = spotCache.get(unitId);
  if (hit) return hit;
  const u = city.units[unitId];
  const b = city.buildings[u.b];
  const w = b.w;
  const floors = u.kind === 'house' ? b.floors.map((_, i) => i) : [u.floor];
  const all = { furn: [] as (Furn & { f: number })[], anyFree: [] as Spot[], bathSpots: [] as Spot[] };
  const frees: ((x: number, y: number) => boolean)[] = [];
  for (const fi of floors) {
    const f = b.floors[fi];
    const mine = (x: number, y: number) => { const ri = f.room[y * w + x]; return ri >= 0 && f.rooms[ri].unit === unitId; };
    const free = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < b.h && f.t[y * w + x] === FT.FLOOR && !f.solid[y * w + x] && mine(x, y);
    frees[fi] = free;
    for (const p of f.furn) if (mine(p.x, p.y)) all.furn.push({ ...p, f: fi });
    for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) {
      if (!free(x, y)) continue;
      const t = f.rooms[f.room[y * w + x]].type;
      if (t === 'bathroom') all.bathSpots.push({ x, y, f: fi }); else if (t !== 'hall') all.anyFree.push({ x, y, f: fi });
    }
  }
  const { anyFree, bathSpots } = all;
  const of = (...kinds: string[]) => all.furn.filter((p) => kinds.includes(p.kind));
  const center = (p: Furn & { f: number }, pose?: 'sit' | 'lie'): Spot => ({ x: p.x + p.w / 2 - 0.5, y: p.y + p.h / 2 - 0.5, f: p.f, pose, side: p.side });
  const back = (s: Side): Side => (s === 'N' ? 'S' : s === 'S' ? 'N' : s === 'W' ? 'E' : 'W');
  const front = (p: Furn & { f: number }, stand = false): Spot | null => {
    const q = p.side === 'N' ? { x: p.x + Math.floor(p.w / 2), y: p.y + p.h } : p.side === 'S' ? { x: p.x + Math.floor(p.w / 2), y: p.y - 1 }
      : p.side === 'W' ? { x: p.x + p.w, y: p.y + Math.floor(p.h / 2) } : { x: p.x - 1, y: p.y + Math.floor(p.h / 2) };
    // Facing the piece: his back is away from it.
    return frees[p.f](q.x, q.y) ? { ...q, f: p.f, pose: stand ? undefined : 'sit', side: back(p.side) } : null;
  };
  const around = (p: Furn & { f: number }): Spot[] => {
    const out: Spot[] = [];
    for (let y = p.y - 1; y <= p.y + p.h; y++) for (let x = p.x - 1; x <= p.x + p.w; x++) {
      if (!frees[p.f](x, y)) continue;
      const inX = x >= p.x && x < p.x + p.w;
      const inY = y >= p.y && y < p.y + p.h;
      if (inX === inY) continue; // corners: not at the table
      const side: Side = inX ? (y < p.y ? 'N' : 'S') : x < p.x ? 'W' : 'E';
      out.push({ x, y, f: p.f, pose: 'sit', side });
    }
    return out;
  };
  const places = sleepPlacesOf(all.furn);
  const beds = places.filter((q) => q.kind !== 'sofa').flatMap((q) => q.spots);
  const sofas = of('sofa', 'armchair').map((p) => center(p, 'sit'));
  const pick = <T,>(...lists: T[][]) => lists.find((l) => l.length) ?? [];
  const res: Record<Act, Spot[]> = {
    tv: pick(sofas, beds.map((q) => ({ ...q, pose: 'sit' as const })), anyFree),
    pc: pick(of('desk').map((p) => front(p)).filter((q): q is Spot => !!q), sofas, anyFree),
    read: pick(of('armchair').map((p) => center(p, 'sit')), sofas, beds.map((q) => ({ ...q, pose: 'sit' as const })), anyFree),
    cook: pick(of('stove', 'counter').map((p) => front(p, true)).filter((q): q is Spot => !!q), anyFree),
    eat: pick(of('table').flatMap(around), sofas, anyFree),
    bath: pick(of('shower', 'bathtub').map((p) => center(p)), bathSpots, anyFree),
    toilet: pick(of('toilet').map((p) => center(p, 'sit')), bathSpots, anyFree),
    // Every bed and sofa, a place each spot: whose is whose comes from bedsOf, never two to a spot.
    sleep: places.flatMap((q) => q.spots),
    phone: pick(anyFree, sofas),
    music: pick(sofas, anyFree),
    chores: pick(of('sink', 'washer', 'counter').map((p) => front(p, true)).filter((q): q is Spot => !!q), anyFree, sofas),
    drink: [], serve: [], smoke: [], shop: [], work: [], wash: [], bench: [],
  };
  spotCache.set(unitId, res);
  return res;
}

// ---- jobs -----------------------------------------------------------------------------------------

const hm = (h: number, m = 0) => h * 3600 + m * 60;

/** Jobs outside the district: [he, she, where, shifts in hours]. */
const OUTSIDE: [string, string, string, [number, number][]][] = [
  ['медбрат', 'медсестра', 'городская больница', [[8, 17], [22, 30], [20, 32]]],
  ['врач', 'врач', 'городская больница', [[8, 18], [20, 32]]],
  ['докер', 'докер', 'порт', [[7, 16], [22, 30]]],
  ['водитель автобуса', 'водитель автобуса', 'автобусный парк', [[6, 15], [14, 23]]],
  ['учитель', 'учительница', 'школа №4', [[8, 16]]],
  ['бухгалтер', 'бухгалтер', 'банк «Меридиан»', [[9, 18]]],
  ['программист', 'программистка', 'студия «Пиксель»', [[10, 19]]],
  ['механик', 'механик', 'автосервис на Литейной', [[8, 17]]],
  ['почтальон', 'почтальон', 'почтовое отделение', [[6, 14]]],
  ['пекарь', 'пекарь', 'пекарня «Колос»', [[4, 12]]],
  ['таксист', 'таксистка', 'такси «Ночной город»', [[18, 28], [20, 30]]],
  ['охранник', 'охранница', 'торговый центр', [[20, 32]]],
  ['диспетчер', 'диспетчер', 'аварийная служба', [[20, 32], [8, 20]]],
  ['повар', 'повар', 'ресторан «Гавань»', [[12, 23]]],
];

interface Slot { he: string; she: string; where: string; b: number; from: number; to: number; taken: number | null }

/** At work at `t` (window time): inside one of his shifts of the day before, that day or the next, on a day he works. */
export function onShift(p: Person, t: number): boolean {
  const j = p.job;
  if (!j) return false;
  const to = j.to <= j.from ? j.to + DAY : j.to;
  for (const k of [-1, 0, 1]) if (t >= j.from + k * DAY && t < to + k * DAY && worksOn(p, j, simDay + k)) return true;
  return false;
}

const ORANGE = { uniform: 'inmate' as const, cap: false };
/** What he has on at t, over his own clothes: the jail's orange, the uniform on shift, or nothing. */
function wornAt(p: Person, t: number): { uniform: Uniform; cap: boolean } | null {
  if (p.inmate !== undefined && t >= p.inmate) return ORANGE;
  return p.work && onShift(p, t) ? p.work : null;
}

/** The face as seen at `t`: in work clothes during the shift, in orange in jail, else in his own; `inside`, with the warm things off. */
export function faceAt(p: Person, t: number, inside = false): Genome {
  const w = wornAt(p, t);
  return w ? { ...p.genome, ...w } : inside && p.under ? { ...p.genome, clothes: p.under } : p.genome;
}
/** What he has on indoors, in words; null: what he wears outside, or his work clothes. */
export const underName = (p: Person, t: number) => (p.under && !wornAt(p, t) ? wearName(p.under, p.genome.cloth) : null);

/**
 * The figure as seen at `t`, matching faceAt: on shift the coat is the uniform's colour, a patrolman wears
 * his cap and a cook the white toque (round from above); no hat or hood of his own over a uniform.
 */
export function lookAt(p0: Person, t: number): Person {
  const p = dressed(p0);
  const w = wornAt(p, t);
  if (!w) return p;
  const { uniform, cap } = w;
  const hat = !cap ? null : uniform === 'police' ? 'cap' as const : 'hat' as const;
  return {
    ...p, coat: uniformColour(uniform, p.genome.cloth), coatName: uniformNoun(uniform),
    hat, hatColor: uniform === 'police' ? '#1c2640' : '#ece8de', capName: !cap ? undefined : uniform === 'police' ? 'фуражка' : 'поварской колпак',
  };
}

/** What his portrait has on its head at `t` out of doors: none under a uniform or an umbrella. */
export function wornOn(p: Person, t: number): Headwear | undefined {
  const q = lookAt(p, t);
  return q.capName || q.umbrella || !q.hat || q.hat === 'cap' ? undefined : { kind: q.hat, colour: q.hatColor ?? q.coat };
}

/** Shift hours that fall into tonight's window, as [start, end] in window time. */
function shiftsTonight(job: Job): [number, number][] {
  const out: [number, number][] = [];
  const to = job.to <= job.from ? job.to + 24 * 3600 : job.to;
  for (const k of [-1, 0, 1]) {
    const a = job.from + k * 24 * 3600;
    const b = to + k * 24 * 3600;
    if (b > T0 && a < TEND) out.push([Math.max(a, T0 - 1), Math.min(b, TEND + 3600)]);
  }
  return out;
}

// ---- making people ----------------------------------------------------------------------------------

const UMBRELLA_CHANCE = 0.45;
const KNITS = ['#8a2a2a', '#2a4a7a', '#d8d0c0', '#3a5a3a', '#5a3a5a', '#c0782a', '#2a2a30', '#a85a7a'];

/**
 * What he wears in the snow, from what he is like (a hat man keeps his hat, a cap goes for a knitted one);
 * fixed by who he is, not drawn from the town's dice, so the rest of the town comes out the same.
 */
function winterWear(seed: number, id: number, hat: Person['hat'], age: number, hooded: boolean): Pick<Person, 'winterHat' | 'winterColor'> {
  const h = (((seed * 73856093) ^ (id * 19349663) ^ 0x5bd1e995) >>> 0) % 1000 / 1000;
  const winterHat = hat === 'hat' ? 'hat' : hat === 'hood' ? (h < 0.6 && hooded ? 'hood' : 'beanie') : h < 0.08 && age < 45 ? null : h < 0.3 && hooded ? 'hood' : 'beanie';
  return { winterHat, winterColor: hat === 'hat' ? '#2a2420' : KNITS[Math.floor(h * 977) % KNITS.length] };
}

/** Dressed for the weather: the umbrella only in the rain; in the snow his winter headwear. */
export function dressed(p: Person): Person {
  if (WEATHER === 'rain') return p;
  if (WEATHER === 'snow') return { ...p, umbrella: null, umbrellaName: '', hat: p.winterHat, hatColor: p.winterHat === 'hood' ? p.coat : p.winterColor };
  return { ...p, umbrella: null, umbrellaName: '' };
}

/** What is on his head, as a word for a camera log or a card ('' for nothing). */
export function headName(p: Person): string {
  return p.umbrella ? p.umbrellaName : p.capName ? p.capName : p.hat === 'hood' ? 'капюшон' : p.hat === 'hat' ? 'шляпа' : p.hat === 'cap' ? 'кепка' : p.hat === 'beanie' ? 'вязаная шапка' : '';
}

/** The district's own people so far (they come first, the rest of the town after): the ones a new face must not repeat. */
function* district(city: City): Generator<Genome> {
  for (const p of city.people) { if (p.town) return; yield p.genome; }
}

function newPerson(rng: Rng, city: City, resident: boolean, want: { sex?: 'm' | 'f'; age?: number; last?: string; crowd?: boolean } = {}): Person {
  const sex = want.sex ?? (rng.chance(0.5) ? 'm' : 'f');
  const age = want.age ?? rng.int(18, 84);
  const band = age < 36 ? 0 : age < 61 ? 1 : 2;
  const id = city.people.length;
  const genome: Genome = giveFace(makeGenome(`city${city.seed}-${id}`, { sex, age: band }), district(city), want.crowd);
  if (likeCast(genome)) genome.hair = sex === 'm' ? 'part' : 'bob'; // nobody's double among the lasting characters
  const um = rng.chance(UMBRELLA_CHANCE) ? rng.pick(UMBRELLAS) : null;
  const hatR = rng.next();
  const hat = um ? (hatR < 0.12 ? 'hat' : null) : hatR < 0.3 ? 'hood' : hatR < 0.42 ? 'hat' : hatR < 0.52 ? 'cap' : null;
  const coat = FACE_PALETTES.CLOTH[genome.cloth];
  const wear = wearFor(city.seed, id, age, hat, genome.cloth);
  genome.clothes = wear;
  return {
    id,
    name: `${rng.pick(sex === 'm' ? MALE : FEMALE)} ${want.last ?? rng.pick(LAST)}`,
    sex, age, genome,
    height: sex === 'm' ? rng.int(165, 196) : rng.int(154, 182),
    coat, coatName: wearName(wear, genome.cloth), under: underFor(city.seed, id, age),
    hair: FACE_PALETTES.HAIR[genome.hairColor].c[1],
    skin: FACE_PALETTES.SKIN[genome.skin][1],
    bald: genome.hair === 'bald',
    hat, hatColor: hat === 'hood' ? coat : rng.pick(['#2a2420', '#1c1c22', '#3a3026', '#4a2a2a']),
    umbrella: um?.[0] ?? null, umbrellaName: um?.[1] ?? '',
    ...winterWear(city.seed, id, hat, age, !!WEAR[wear].hood),
    status: 'работает', job: null, work: null, resident, home: null, links: [], habits: [], dog: false,
    traits: { temper: 0.5, greed: 0.5, nerve: 0.3, loyal: 0.7, vice: null },
    sleepAt: hm(23), stays: [], segs: null, appears: T0,
    ox: (rng.next() - 0.5) * 0.5, oy: (rng.next() - 0.5) * 0.5,
  };
}

function habitsOf(rng: Rng, p: Person): Act[] {
  const w: [Act, number][] = p.age > 62
    ? [['tv', 5], ['read', 4], ['music', 2], ['chores', 2], ['phone', 1]]
    : p.age < 30
      ? [['pc', 5], ['phone', 4], ['music', 3], ['tv', 2], ['read', 1]]
      : [['tv', 4], ['pc', 3], ['read', 2], ['chores', 2], ['phone', 2], ['music', 1]];
  const out: Act[] = [];
  const pool = w.slice();
  while (pool.length && out.length < 3) {
    let sum = 0;
    for (const [, k] of pool) sum += k;
    let r = rng.next() * sum;
    const i = pool.findIndex(([, k]) => (r -= k) < 0);
    out.push(pool[i][0]);
    pool.splice(i, 1);
  }
  return out;
}


function link(a: Person, b: Person, ab: string, ba: string) {
  if (a === b || a.links.some((l) => l.to === b.id)) return;
  a.links.push({ to: b.id, kind: ab });
  b.links.push({ to: a.id, kind: ba });
}

function populate(rng: Rng, city: City) {
  const B = city.buildings;
  const bars = B.filter((b) => b.kind === 'bar');
  const shop = B.find((b) => b.kind === 'shop')!;
  const laundry = B.find((b) => b.kind === 'laundry')!;
  const offices = B.filter((b) => b.kind === 'office');
  const people = city.people;

  // 1. Households.
  for (const u of city.units) {
    if (u.kind !== 'flat' && u.kind !== 'house') continue;
    // A house is more often a family's, seldom empty.
    const r0 = rng.next();
    const r = u.kind !== 'house' ? r0 : r0 < 0.05 ? 0 : r0 < 0.2 ? 0.3 : r0 < 0.55 ? 0.6 : 0.9;
    if (r < 0.14) continue;
    // No more people than the home has beds for: a double bed sleeps two, a single bed or a sofa one.
    // A married couple fits a double bed; anyone else wants a place of his own.
    const places = homeSleep(city, u.id);
    const room = places.reduce((n, q) => n + q.spots.length, 0);
    const doubles = places.filter((q) => q.kind === 'double').length;
    const own = places.length;
    if (room < 1) continue;
    const pairFits = room >= 2;
    const familyFits = pairFits && ((doubles >= 1 && own >= 2) || own >= 3);
    const kind = r < 0.52 || !pairFits ? 'one' : r < 0.82 || !familyFits ? 'pair' : 'family';
    const last = rng.pick(LAST);
    const members: Person[] = [];
    const add = (want: Parameters<typeof newPerson>[3]) => { const p = newPerson(rng, city, true, want); p.home = u.id; u.residents.push(p.id); people.push(p); members.push(p); return p; };
    if (kind === 'one') add({});
    else if (kind === 'pair') {
      const a = add({ age: rng.int(23, 80), last });
      // One double bed and nothing else: only a couple shares it.
      const married = rng.chance(0.7) || own < 2;
      const bb = add({ sex: married ? (a.sex === 'm' ? 'f' : 'm') : undefined, age: Math.max(18, Math.min(84, a.age + rng.int(-6, 6))), last: married && rng.chance(0.7) ? last : undefined });
      if (married) link(a, bb, he(bb, 'муж', 'жена'), he(a, 'муж', 'жена'));
      else link(a, bb, he(bb, 'сосед по квартире', 'соседка по квартире'), he(a, 'сосед по квартире', 'соседка по квартире'));
    } else {
      const a = add({ age: rng.int(42, 62), last });
      const bb = add({ sex: a.sex === 'm' ? 'f' : 'm', age: Math.max(40, Math.min(66, a.age + rng.int(-4, 4))), last });
      link(a, bb, he(bb, 'муж', 'жена'), he(a, 'муж', 'жена'));
      const c = add({ age: rng.int(18, 24), last });
      for (const parent of [a, bb]) link(parent, c, he(c, 'сын', 'дочь'), he(parent, 'отец', 'мать'));
    }
    for (const p of members) { p.dog = rng.chance(0.1); p.habits = habitsOf(rng, p); }
  }
  const residents = people.slice();

  // 2. Jobs: the district's own first, then the city.
  const slots: Slot[] = [];
  const slot = (he_: string, she: string, where: string, b: number, from: number, to: number) => slots.push({ he: he_, she, where, b, from, to, taken: null });
  for (const bar of bars) for (let k = 0; k < 2; k++) slot('бармен', 'барменша', bar.name, bar.id, hm(18), hm(26, 30));
  slot('продавец', 'продавщица', shop.name, shop.id, hm(14), hm(23));
  slot('продавец', 'продавщица', shop.name, shop.id, hm(23), hm(32));
  slot('работник прачечной', 'работница прачечной', laundry.name, laundry.id, hm(10), hm(23));
  const cafe = B.find((b) => b.kind === 'cafe');
  if (cafe) for (let k = 0; k < 2; k++) slot('бариста', 'бариста', cafe.name, cafe.id, hm(7), hm(16));
  for (const r of B.filter((b) => b.kind === 'restaurant')) {
    slot('повар', 'повариха', r.name, r.id, hm(16), hm(24, 30));
    slot('повар', 'повариха', r.name, r.id, hm(16), hm(24, 30));
    for (let k = 0; k < 3; k++) slot('официант', 'официантка', r.name, r.id, hm(17), hm(24, 30));
  }
  for (const d of B.filter((b) => b.kind === 'diner')) {
    slot('повар', 'повариха', d.name, d.id, hm(18), hm(30));
    slot('официант', 'официантка', d.name, d.id, hm(18), hm(30));
    slot('кассир', 'кассирша', d.name, d.id, hm(18), hm(30));
  }
  const one = (k: Kind) => B.find((b) => b.kind === k);
  const mall = one('mall'), market = one('market'), bus = one('bus'), hospital = one('hospital'), police = one('police'), court = one('court');
  if (mall) {
    for (let k = 0; k < 3; k++) slot('продавец', 'продавщица', mall.name, mall.id, hm(12), hm(22));
    slot('охранник', 'охранница', mall.name, mall.id, hm(20), hm(32));
  }
  // The market wakes before dawn: the traders come to lay out their stalls.
  if (market) for (let k = 0; k < 4; k++) slot('торговец', 'торговка', market.name, market.id, hm(28, 30), hm(42));
  if (bus) { slot('кассир', 'кассирша', bus.name, bus.id, hm(18), hm(30)); slot('диспетчер', 'диспетчер', bus.name, bus.id, hm(18), hm(30)); }
  if (hospital) {
    for (let k = 0; k < 2; k++) slot('дежурный врач', 'дежурный врач', hospital.name, hospital.id, hm(19), hm(31));
    for (let k = 0; k < 3; k++) slot('медбрат', 'медсестра', hospital.name, hospital.id, hm(19), hm(31));
    slot('регистратор', 'регистратор', hospital.name, hospital.id, hm(19), hm(31));
    slot('охранник', 'охранница', hospital.name, hospital.id, hm(20), hm(32));
  }
  if (police) {
    for (let k = 0; k < 2; k++) slot('дежурный', 'дежурная', police.name, police.id, hm(19), hm(31));
    // One of the three is the district's own officer: complaints from the residents come to him.
    slot('участковый', 'участковая', police.name, police.id, hm(19), hm(31));
    for (let k = 0; k < 2; k++) slot('полицейский', 'полицейская', police.name, police.id, hm(19), hm(31));
  }
  if (court) slot('охранник', 'охранница', court.name, court.id, hm(20), hm(32));
  // A warehouse at night: its watchman.
  for (const w of B.filter((b) => b.kind === 'warehouse')) slot('сторож', 'сторож', w.name, w.id, hm(20), hm(32));
  const jail = one('prison');
  if (jail) {
    slot('дежурный', 'дежурная', jail.name, jail.id, hm(19), hm(31));
    for (let k = 0; k < 3; k++) slot('надзиратель', 'надзирательница', jail.name, jail.id, hm(19), hm(31));
  }
  const bank = one('bank');
  if (bank) {
    for (let k = 0; k < 3; k++) slot('кассир', 'кассирша', bank.name, bank.id, hm(9), hm(18));
    slot('управляющий', 'управляющая', bank.name, bank.id, hm(9), hm(19));
    slot('консультант', 'консультант', bank.name, bank.id, hm(9), hm(18));
    slot('охранник', 'охранница', bank.name, bank.id, hm(8), hm(19));
    slot('ночной охранник', 'ночная охранница', bank.name, bank.id, hm(19), hm(31));
    slot('ночной охранник', 'ночная охранница', bank.name, bank.id, hm(19), hm(31));
  }
  for (const o of offices) {
    const titles = (TENANTS.find((t) => t.name === o.name) ?? TENANTS[0]).titles;
    for (let k = 0, n = rng.int(4, 7); k < n; k++) { const [m, f] = rng.pick(titles); slot(m, f, o.name, o.id, hm(9), hm(18)); }
    slot('охранник', 'охранница', o.name, o.id, hm(20), hm(32));
    slot('уборщик', 'уборщица', o.name, o.id, hm(18, 30), hm(23, 30));
  }
  const giveOutside = (p: Person) => {
    const [m, f, where, shifts] = rng.pick(OUTSIDE);
    const [a, b] = rng.pick(shifts);
    p.job = { title: he(p, m, f), where, b: null, from: hm(a), to: hm(b) };
  };
  for (const p of residents) {
    if (p.age >= 67) { p.status = 'пенсионер'; continue; }
    if (p.age < 25 && rng.chance(0.45)) { p.status = 'студент'; p.job = { title: he(p, 'студент', 'студентка'), where: 'университет', b: null, from: hm(9), to: hm(16) }; continue; }
    if (rng.chance(0.08)) { p.status = 'безработный'; continue; }
    const free = slots.filter((s) => s.taken === null);
    if (free.length && rng.chance(0.3)) {
      const s = rng.pick(free);
      s.taken = p.id;
      p.job = { title: he(p, s.he, s.she), where: s.where, b: s.b, from: s.from, to: s.to };
    } else giveOutside(p);
  }
  for (const s of slots) {
    if (s.taken !== null) continue;
    const p = newPerson(rng, city, false, { age: rng.int(19, 64) });
    people.push(p);
    p.job = { title: he(p, s.he, s.she), where: s.where, b: s.b, from: s.from, to: s.to };
    p.habits = habitsOf(rng, p);
    s.taken = p.id;
  }

  // 3. Links beyond the family.
  const byWork = new Map<string, Person[]>();
  for (const p of people) if (p.job) { const k = p.job.where; byWork.set(k, [...(byWork.get(k) ?? []), p]); }
  for (const team of byWork.values()) {
    if (team.length < 2) continue;
    for (const p of team) for (let k = p.job!.b === null ? 1 : 2; k > 0; k--) link(p, rng.pick(team), 'коллега', 'коллега');
  }
  for (const b of B) {
    const here = residents.filter((p) => p.home !== null && city.units[p.home].b === b.id);
    for (const p of here) if (rng.chance(0.5)) { const q = rng.pick(here); if (q.home !== p.home) link(p, q, he(q, 'сосед', 'соседка'), he(p, 'сосед', 'соседка')); }
  }
  for (const p of residents) {
    for (let k = rng.int(0, 2); k > 0; k--) { const q = rng.pick(people); link(p, q, he(q, 'друг', 'подруга'), he(p, 'друг', 'подруга')); }
    const r = rng.next();
    const q = rng.pick(residents);
    if (r < 0.04) link(p, q, 'в ссоре', 'в ссоре');
    else if (r < 0.07) link(p, q, he(q, 'одолжил денег', 'одолжила денег'), he(p, 'должник', 'должница'));
    else if (r < 0.09 && q.sex !== p.sex) link(p, q, he(q, 'бывший', 'бывшая'), he(p, 'бывший', 'бывшая'));
  }

  // 3b. The county jail's inmates, men on the ground-floor tiers, the women's wing upstairs (a jail of one
  // floor is all men); one to a cell, each with his own bunk for as long as he is in.
  if (jail) {
    const cotsOn = (f: number) => jail.floors[f]?.furn.filter((q) => q.kind === 'cot').length ?? 0;
    const lock = (n: number, sex: 'm' | 'f', floor: number, age: [number, number]) => {
      for (let k = 0; k < n; k++) {
        const p = newPerson(rng, city, false, { age: rng.int(...age), sex });
        p.habits = habitsOf(rng, p);
        p.inmate = 0;
        p.cell = postAt(rng, city, jail, ['cot'], `заключённ${sex === 'm' ? 'ый' : 'ая'}: ${jail.name}`, { pose: 'lie', floors: [floor] });
        people.push(p);
      }
    };
    lock(Math.floor(cotsOn(0) * (0.6 + rng.next() * 0.25)), 'm', 0, [19, 62]);
    if (jail.floors.length > 1) lock(Math.floor(cotsOn(1) * (0.3 + rng.next() * 0.2)), 'f', 1, [19, 58]);
  }
  // 3b'. Who they are: character; the old ties that a life in one district makes.
  giveTraits(rng.fork('traits'), city, residents);
  makeGangs(rng.fork('gangs'), city, residents);

  // 3c. The rest of the town: people from the other districts, each with a name, a face, a job of his own.
  // Some of them come through here of a night (see liveNight); the same ones, night after night.
  for (let k = 0; k < TOWN; k++) {
    const p = newPerson(rng, city, false, { crowd: true });
    p.town = true;
    if (p.age >= 67) p.status = 'пенсионер'; else giveOutside(p);
    people.push(p);
  }
  city.base = people.length;
}
/** A job out of the district for him: a hospital, the docks, a warehouse… with its own shift. */
export function outsideJob(rng: Rng, p: Person): Job {
  const [m, f, where, shifts] = rng.pick(OUTSIDE);
  const [a, b] = rng.pick(shifts);
  return { title: he(p, m, f), where, b: null, from: hm(a), to: hm(b) };
}

/** A spread that leans to the middle: most people are ordinary, a few are not. */
const mid = (rng: Rng) => (rng.next() + rng.next() + rng.next()) / 3;

function giveTraits(rng: Rng, city: City, residents: Person[]) {
  const people = city.people;
  for (const p of people) {
    const vr = rng.next();
    p.traits = {
      temper: mid(rng), greed: mid(rng), nerve: Math.pow(rng.next(), 1.8), loyal: 1 - Math.pow(rng.next(), 2.2),
      vice: p.age < 18 ? null : vr < 0.1 ? 'drink' : vr < 0.15 ? 'gamble' : vr < 0.18 && p.age < 45 ? 'drugs' : null,
    };
  }
  const bars = city.buildings.filter((b) => b.kind === 'bar');
  const adults = residents.filter((p) => p.age >= 20);
  for (const p of adults) {
    // A bar of his own: a drinker always, others now and then; the bartenders know their regulars.
    if (bars.length && p.age >= 21 && p.age < 70 && (p.traits.vice === 'drink' || rng.chance(0.18))) {
      const bar = rng.pick(bars);
      p.haunt = bar.id;
      const staff = people.filter((q) => q.job?.b === bar.id);
      if (staff.length) { const q = rng.pick(staff); link(p, q, he(q, 'бармен', 'барменша') + `, ${bar.name}`, he(p, 'постоянный клиент', 'постоянная клиентка')); }
    }
  }
  // Old lone people with a nephew or a niece in the district: the only family left, and what they leave behind.
  const young = adults.filter((q) => q.age >= 20 && q.age <= 45);
  for (const p of adults) {
    if (p.age < 58 || p.home === null || city.units[p.home].residents.length !== 1 || !rng.chance(0.45)) continue;
    const q = rng.pick(young);
    if (q.home === p.home) continue;
    link(p, q, he(q, 'племянник', 'племянница'), he(p, 'дядя', 'тётя'));
  }
  // Partners in a small business out of the district: a garage, a workshop. Shares split down the middle.
  const SHOPS = ['автомастерская «Ковач и партнёры»', 'мастерская «Северный бокс»', 'автосервис на Портовой', 'шиномонтаж «Колесо»'];
  const free = rng.shuffle(adults.filter((q) => q.age >= 28 && q.age <= 62 && q.job && q.job.b === null && q.status === 'работает'));
  for (let k = 0; k + 1 < free.length && k < SHOPS.length * 2; k += 2) {
    const [a, b] = [free[k], free[k + 1]];
    const where = SHOPS[k / 2];
    for (const q of [a, b]) q.job = { title: he(q, 'совладелец', 'совладелица'), where, b: null, from: hm(8), to: hm(18) };
    link(a, b, he(b, 'компаньон', 'компаньонка'), he(a, 'компаньон', 'компаньонка'));
  }
  // An ex-wife's or an ex-husband's divorce, in the past: «бывший» now says whose.
  for (const p of adults) for (const l of p.links) if (/^бывш(ий|ая)$/.test(l.kind)) l.kind = he(people[l.to], 'бывший муж', 'бывшая жена');
}

const GANGS: { name: string; cloth: number; jacket: string }[] = [
  { name: '«Портовые»', cloth: 2, jacket: 'тёмно-зелёный бомбер' },
  { name: '«Ястребы»', cloth: 8, jacket: 'винно-красный бомбер' },
  { name: '«Северяне»', cloth: 0, jacket: 'синий бомбер' },
];

/**
 * Two or three gangs, each with a place of its own in front of a bar, a diner, a shop — as far from the
 * others' as can be. Their people: the young and the reckless living nearest, a boss (the oldest with the
 * most nerve) and his right hand. A member wears the gang's colour, in the portrait and in the street.
 */
function makeGangs(rng: Rng, city: City, residents: Person[]) {
  const B = city.buildings;
  const venues = B.filter((b) => ['bar', 'diner', 'shop', 'laundry', 'cafe'].includes(b.kind) && !(b.kind === 'shop' && b.open && b.open[1] < 20 * 3600));
  if (venues.length < 2) return;
  const n = rng.chance(0.5) ? 3 : 2;
  const turfs: Building[] = [rng.pick(venues)];
  while (turfs.length < n) {
    const far = venues.filter((v) => !turfs.includes(v)).sort((a, b) => Math.min(...turfs.map((t) => Math.hypot(t.door.x - b.door.x, t.door.y - b.door.y))) - Math.min(...turfs.map((t) => Math.hypot(t.door.x - a.door.x, t.door.y - a.door.y))))[0];
    if (!far) break;
    turfs.push(far);
  }
  const homeOf = (p: Person) => B[city.units[p.home!].b].door;
  const pool = rng.shuffle(residents.filter((p) => p.age >= 17 && p.age <= 38 && p.home !== null && !(p.job?.b !== undefined && p.job?.b !== null && ['police', 'prison', 'court'].includes(B[p.job.b].kind))))
    .map((p) => ({ p, score: (p.traits.nerve + p.traits.temper) / 2 + (p.status === 'безработный' ? 0.2 : 0) + (p.sex === 'm' ? 0.15 : 0) + rng.next() * 0.2 }))
    .sort((a, b) => b.score - a.score);
  city.gangs = turfs.map((t, id) => ({ id, ...GANGS[id], turf: t.id, boss: -1, members: [] }));
  for (const { p } of pool) {
    const h = homeOf(p);
    const g = [...city.gangs].sort((a, b) => Math.hypot(B[a.turf].door.x - h.x, B[a.turf].door.y - h.y) - Math.hypot(B[b.turf].door.x - h.x, B[b.turf].door.y - h.y))
      .find((x) => x.members.length < 8);
    if (!g) break;
    g.members.push(p.id);
  }
  for (const g of city.gangs) {
    const ms = g.members.map((id) => city.people[id]).sort((a, b) => (b.age / 40 + b.traits.nerve) - (a.age / 40 + a.traits.nerve));
    ms.forEach((p, i) => {
      p.gang = g.id;
      p.rank = i === 0 ? 'главарь' : i === 1 ? 'правая рука' : 'боец';
      // The colours: a jacket in the gang's colour, the same in the portrait.
      p.genome = { ...p.genome, cloth: g.cloth, clothes: 'bomber' };
      p.coat = FACE_PALETTES.CLOTH[g.cloth];
      p.coatName = g.jacket;
      // A bomber has no hood: a cap instead, in the snow a knitted one.
      if (p.hat === 'hood') { p.hat = 'cap'; p.hatColor = '#1c1c22'; }
      if (p.winterHat === 'hood') p.winterHat = 'beanie';
      if (i > 0) link(p, ms[0], he(ms[0], 'главарь', 'главарь'), he(p, 'из его людей', 'из его людей'));
    });
    g.boss = ms[0]?.id ?? -1;
  }
  for (const a of city.gangs) for (const b of city.gangs) if (a.id < b.id) city.feud[`${a.id}-${b.id}`] = 0.2 + rng.next() * 0.3;
}

/** The town beyond the district, as many as pass through it in the busiest night and more. */
const TOWN = 7000;

/** Monday is 0. Day 0 of a city is a Friday: the first night out is a busy one. */
export const weekday = (day: number) => (day + 4) % 7;
export const WEEKDAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];

/**
 * Whether his job has him in tonight. Offices, students and most jobs out of the district: Monday to Friday
 * (a Sunday night shift starts the week). Shops, bars, the hospital, the police, the jail: five nights in
 * seven, each on his own rota. The market: every day but Monday.
 */
function worksTonight(p: Person, day: number): boolean {
  return worksOn(p, p.job!, day);
}
/** Whether his shift that starts on `day` is one he works (`j`: his job, even when put by for a night off). */
function worksOn(p: Person, j: Job, day: number): boolean {
  if (p.crew) return true;
  const wd = weekday(day);
  const B = j.b;
  // Day jobs (over by seven in the evening) are Monday to Friday; the night ones go by rota.
  const weekdayJob = p.status === 'студент' || (j.to <= hm(19) && !/торгов/.test(j.title)) || (B === null && j.from < hm(17));
  if (weekdayJob) return j.from >= hm(20) ? wd !== 4 && wd !== 5 : wd < 5;
  if (/торгов/.test(j.title)) return wd !== 0;
  // Two nights off a week, his own two: a rota by who he is.
  const off = (p.id * 2654435761) >>> 0;
  const a = off % 7, b = (a + 1 + ((off >>> 8) % 6)) % 7;
  return wd !== a && wd !== b;
}

/**
 * The station's upper floors and its garage, manned: two shifts, seven to seven, each at its own place (precinct.ts), the
 * same people every day. Built last and from dice of its own, so everybody else's evening stays as it was.
 */
function dutyCrew(city: City, b: Building, posts: Post[], tag: string) {
  const rng = new Rng(city.seed * 1_000_003 + city.day * 7919).fork(`station${tag}`);
  const turn = (y: number) => (b.front === 'N' ? b.h - 1 - y : y);
  const back = (s: Side): Side => (b.front === 'N' ? (s === 'N' ? 'S' : s === 'S' ? 'N' : s) : s);
  const spot = (f: number, x: number, y: number, side: Side, what: string): InPlace => {
    const ri = b.floors[f].room[turn(y) * b.w + x];
    return { k: 'in', b: b.id, f, x, y: turn(y), unit: ri >= 0 ? b.floors[f].rooms[ri].unit : -1, what, side: back(side) };
  };
  posts.forEach((post, k) => {
    for (const night of post.day ? [false] : [false, true]) {
      const key = `${tag}${k}${night ? 'n' : 'd'}`;
      const who = new Rng(city.seed).fork(`crew${key}`);
      const p = newPerson(who, city, false, { age: who.int(27, 58) });
      // His face goes by his place on the roster, not by how many people the night has.
      p.genome = { ...makeGenome(`city${city.seed}-crew${key}`, { sex: p.sex, age: p.age < 36 ? 0 : 1 }) };
      const wear = wearFor(city.seed, `crew${key}`, p.age, p.hat, p.genome.cloth);
      p.genome.clothes = wear; p.coat = FACE_PALETTES.CLOTH[p.genome.cloth]; p.coatName = wearName(wear, p.genome.cloth); p.under = underFor(city.seed, `crew${key}`, p.age);
      if (p.hat === 'hood') p.hatColor = p.coat;
      if (p.winterHat === 'hood' && !wearOf(p).hood) p.winterHat = 'beanie';
      p.hair = FACE_PALETTES.HAIR[p.genome.hairColor].c[1]; p.skin = FACE_PALETTES.SKIN[p.genome.skin][1]; p.bald = p.genome.hair === 'bald';
      p.crew = true;
      const title = he(p, post.he, post.she);
      p.job = { title, where: b.name, b: null, from: hm(night ? 19 : 7), to: hm(night ? 31 : 19) };
      const what = `на работе: ${title}, ${b.name}`;
      const seat: Place = { ...spot(post.f, post.x, post.y, post.side, what), act: post.act, ...(post.sit ? { pose: 'sit' as const } : {}) };
      const e = rng.pick(city.exits);
      const away: Place = { k: 'edge', x: e.x, y: e.y, what: 'вне района' };
      const stays: Stay[] = [];
      const shift = (from: number, to: number) => {
        let t = from;
        while (post.rounds && t + 5400 < to) {
          t += rng.int(35, 80) * 60;
          stays.push({ place: seat, until: t });
          const r = rng.pick(ROUNDS);
          stays.push({ place: spot(post.f, r.x, r.y, r.side, what), until: (t += rng.int(4, 9) * 60) });
        }
        stays.push({ place: seat, until: to });
      };
      if (night) { shift(SIM0, hm(7)); stays.push({ place: away, until: hm(19) }); shift(hm(19), hm(31)); stays.push({ place: away, until: hm(43) }); shift(hm(43), hm(54)); }
      else { stays.push({ place: away, until: hm(7) }); shift(hm(7), hm(19)); stays.push({ place: away, until: hm(31) }); shift(hm(31), hm(43)); stays.push({ place: away, until: Infinity }); }
      stays[stays.length - 1].until = Infinity;
      p.stays = stays;
      p.appears = SIM0;
      city.people.push(p);
    }
  });
}

/**
 * A long time out at `place`, `dur` seconds of it: someone who smokes there has a cigarette now and then,
 * a few minutes each, and just stands between them. Lengths come from `n` (who he is), not from the
 * night's dice. The errands put a minute between stays: it is taken off here, so he leaves when he would have.
 */
export function smokes(place: Place, dur: number, n: number): Stay[] {
  if (place.act !== 'smoke') return [{ place, until: dur }];
  const idle: Place = { ...place, act: undefined };
  const out: Stay[] = [];
  let left = dur;
  for (let k = 0; left > 0; k++) {
    const h = (Math.imul(n * 64 + k + 1, 2654435761) >>> 0) / 4294967296;
    // By turns: standing about (the first time only a little), a cigarette.
    const lit = k % 2 === 1;
    const len = Math.round((lit ? 4 + 3 * h : k === 0 ? 2 + 12 * h : 18 + 22 * h) * 60);
    // The last stretch takes what is left.
    const last = left < len + 600;
    out.push({ place: lit && !last ? place : idle, until: last ? left : len });
    if (last) break;
    left -= len + 60;
  }
  return out;
}

/**
 * Tonight in the city (night `day` since it was built): who works, who goes out, who stays in, who passes
 * through. The people built once by generateCity keep who they are; only the evening is new. Anyone the
 * world has taken out (gone, see world.ts) keeps the place it gave him.
 */
export function liveNight(city: City, day: number) {
  postTaken.clear(); deskTaken.clear(); seatCache.clear();
  const rng = new Rng(city.seed * 1_000_003 + day * 7919).fork('night');
  city.day = day;
  city.cordon = undefined;
  simDay = day;
  const B = city.buildings;
  const people = city.people;
  people.length = city.base;
  const bars = B.filter((b) => b.kind === 'bar');
  const shop = B.find((b) => b.kind === 'shop')!;
  const laundry = B.find((b) => b.kind === 'laundry')!;
  const parkPts: Pt[] = [];
  for (let i = 0; i < MW * MH; i++) if (city.ground[i] === GD.YARD) {
    const x = i % MW, y = (i - x) / MW;
    if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => city.ground[at(x + dx, y + dy)] === GD.GRASS)) parkPts.push({ x, y });
  }
  const edge = (what = 'вне района'): Place => { const e = rng.pick(city.exits); return { k: 'edge', x: e.x, y: e.y, what }; };
  const inBiz = (b: Building, what: string, ok: (r: Room) => boolean = (r) => r.type === b.kind) => ({ ...spotIn(rng, city, b, 0, ok), what });
  const smokeSpot = (b: Building): Place => ({ k: 'out', x: b.door.x + 0.5 + (rng.chance(0.5) ? -1.2 : 1.6), y: b.front === 'S' ? b.door.y + 1.4 : b.door.y - 0.4, what: `курит у входа: ${b.name}`, act: 'smoke' });
  const one = (k: Kind) => B.find((b) => b.kind === k);
  const mall = one('mall'), bus = one('bus'), hospital = one('hospital'), police = one('police'), jail = one('prison');
  const giveOutside = (p: Person) => {
    const [m, f, where, shifts] = rng.pick(OUTSIDE);
    const [a, b] = rng.pick(shifts);
    p.job = { title: he(p, m, f), where, b: null, from: hm(a), to: hm(b) };
  };
  // Who has the night off: the job is put by till the morning, so the evening is built as a free one.
  const kept = new Map<Person, Job>();
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    p.segs = null; p.held = undefined; p.off = false;
    if (p.gone) continue;
    p.appears = T0;
    if (p.job && !worksTonight(p, day)) {
      kept.set(p, p.job); p.job = null; p.off = true;
      // From out of town and not working tonight: not here at all.
      if (!p.resident) { p.stays = [{ place: edge(), until: Infinity }]; p.appears = Infinity; }
    }
  }

  // 4. Tonight, person by person.
  const workPlace = (p: Person): Place => {
    const j = p.job!;
    if (j.b === null) return edge(`на работе: ${j.where}`);
    const b = B[j.b];
    if (b.kind === 'office') {
      const night = j.from >= hm(20);
      const f = night ? 0 : rng.int(1, Math.max(1, b.floors.length - 1));
      const ff = Math.min(f, b.floors.length - 1);
      const what = `на работе: ${p.job!.title}, ${b.name}`;
      if (!night) {
        const desk = deskSeat(rng, b, ff);
        if (desk) return { ...desk, what, act: 'pc' };
      }
      return { ...spotIn(rng, city, b, ff, (r) => (night ? r.type === 'hall' : r.type === 'office')), what, act: 'work' };
    }
    if (isEatery(b.kind)) {
      const what = `на работе: ${p.job!.title}, ${b.name}`;
      // Cooks at the stove, waiters on the floor of the hall, the rest behind the counter.
      if (/повар/.test(p.job!.title)) return postAt(rng, city, b, ['range', 'prep'], what, { floors: [0], act: 'cook' });
      if (/официант/.test(p.job!.title)) return { ...spotIn(rng, city, b, 0, (r) => r.type === b.kind), what };
      return postAt(rng, city, b, ['counter', 'register', 'taps'], what, { back: true, floors: [0], act: 'serve' });
    }
    const what = `на работе: ${p.job!.title}, ${b.name}`;
    const title = p.job!.title;
    const room = (...t: RoomType[]) => (r: Room) => t.includes(r.type);
    switch (b.kind) {
      case 'mall':
        if (/охран/.test(title)) return postAt(rng, city, b, ['mbench'], what, { floors: [0], act: 'work' });
        return postAt(rng, city, b, ['kiosk', 'counter'], what, { act: 'serve' });
      case 'market':
        return postAt(rng, city, b, ['stall'], what, { back: true, act: 'serve' });
      case 'bus':
        if (/касс/.test(title)) return postAt(rng, city, b, ['ticket', 'counter'], what, { back: true, act: 'serve' });
        return postAt(rng, city, b, ['timetable'], what, { act: 'work' });
      case 'hospital':
        if (/регистратор/.test(title)) return postAt(rng, city, b, ['counter'], what, { back: true, floors: [0], act: 'serve' });
        if (/охран/.test(title)) return postAt(rng, city, b, ['vending'], what, { floors: [0], act: 'work' });
        return postAt(rng, city, b, ['hbed'], what, { ok: room('ward'), act: 'work' });
      case 'police':
        if (/дежурн/.test(title)) return postAt(rng, city, b, ['counter'], what, { sit: true, floors: [0], act: 'serve' });
        return postAt(rng, city, b, ['pdesk', 'desk'], what, { sit: true, act: 'pc' });
      case 'court':
        return postAt(rng, city, b, ['xray'], what, { floors: [0], act: 'work' });
      case 'prison':
        // The duty officer at the desk in front; the officers on the tiers, by the cells.
        if (/дежурн/.test(title)) return postAt(rng, city, b, ['desk'], what, { floors: [0], ok: room('office'), act: 'work' });
        return { ...spotIn(rng, city, b, rng.int(0, b.floors.length - 1), room('tier')), what, act: 'work' };
    }
    if (b.kind === 'bank') {
      // At night only the guards: one in the hall by the gate, one on his rounds of the floors above.
      if (/охран/.test(title)) return { ...spotIn(rng, city, b, rng.chance(0.5) || b.floors.length === 1 ? 0 : 1, (r) => r.type === 'bank' || r.type === 'hall' || r.type === 'office'), what, act: 'work' };
      if (/касс/.test(title)) return postAt(rng, city, b, ['teller'], what, { back: true, floors: [0], act: 'serve' });
      return { ...spotIn(rng, city, b, 0, (r) => r.type === 'bank'), what, act: 'work' };
    }
    if (b.kind === 'laundry') return postAt(rng, city, b, ['table', 'folding', 'laundry'], what, { floors: [0], ok: room('laundry'), act: 'work' });
    if (b.kind === 'shop') return postAt(rng, city, b, ['counter'], what, { floors: [0], ok: room('shop'), act: 'serve' });
    return inBiz(b, `на работе: ${b.name}`);
  };

  /**
   * The days either side of the night, home by home. The day of the night from 04:00, when everyone is in
   * bed, up to the evening liveNight built; and after that night the next day, to its bedtime.
   *
   * A morning: whoever must be at work by a time gets up just early enough for it. The bathroom goes by
   * turns: the first one up has it; the next one up, if he is in no hurry, lies a while longer, if he has
   * time, goes to the kitchen first, else waits his turn and goes without breakfast. Those who can still
   * make it sit down to breakfast together at the table (the first one ready makes it). Then work — at
   * his post, all the shift — and after it home, or now and then supper at the restaurant or a drink at
   * his bar. A free day: home, and an errand or two (the shop, the mall, the café, a walk in the park).
   * Night shift: home after it and to bed, up in the afternoon.
   */
  function liveDays(homes: Map<Person, Home>) {
    const jobOf = (p: Person): Job | null => p.job ?? kept.get(p) ?? null;
    const commute = (j: Job) => (j.b === null ? rng.int(30, 45) : rng.int(8, 15)) * 60;
    /** His shift that starts on day k (0: the day of the night), if it is one he works. */
    const shiftOf = (p: Person, k: number): [number, number] | null => {
      const j = jobOf(p);
      if (!j || !worksOn(p, j, day + k)) return null;
      const to = j.to <= j.from ? j.to + DAY : j.to;
      return [j.from + k * DAY, to + k * DAY];
    };
    const atWork = (p: Person): Place => { const own = p.job; p.job = jobOf(p); const pl = workPlace(p); p.job = own; return pl; };
    const openAt = (b: Building, t: number) => {
      if (!b.open) return true;
      const h = ((t % DAY) + DAY) % DAY;
      return (h >= b.open[0] && h < b.open[1]) || (h + DAY >= b.open[0] && h + DAY < b.open[1]);
    };
    const restaurant = B.find((b) => b.kind === 'restaurant');
    const cafe = B.find((b) => b.kind === 'cafe');
    const weekend = (k: number) => weekday(day + k) >= 5;

    /** One home's morning, for those of it who wake in their beds. `leave`: when each must be out (null: no hurry). */
    const morning = (hs: Home[], base: number, k: number, leave: Map<Person, number | null>, into: Map<Person, Stay[]>, ready: Map<Person, number>) => {
      const plan = hs.map((h) => {
        const L = leave.get(h.p) ?? null;
        const bath = rng.int(12, 24) * 60;
        const eat = rng.int(12, 20) * 60;
        const lazy = weekend(k) ? hm(8, 30) : hm(7, 15);
        const wake = L !== null ? L - bath - eat - rng.int(5, 15) * 60 : base + (h.p.age > 62 ? hm(6, 30) : lazy) + rng.int(0, 120) * 60;
        return { h, L, bath, eat, wake, bathAt: wake };
      }).sort((a, b) => a.wake - b.wake);
      let bt = -Infinity;
      const unit = hs[0]?.unit.id ?? -1;
      for (const m of plan) {
        // Taken already (someone home from the night shift): after him.
        while (!looFree(unit, Math.max(m.wake, bt), Math.max(m.wake, bt) + m.bath)) bt = Math.max(m.wake, bt) + 120;
        if (m.wake < bt) {
          // Someone is in the bathroom. No hurry: a while longer in bed. Time to spare: the kitchen first.
          if (m.L === null) m.wake = bt;
          m.bathAt = bt;
        }
        bt = m.bathAt + m.bath;
        looBook(unit, m.bathAt, bt);
      }
      // Breakfast together: everyone who can still sit down before he must go.
      let group = plan.filter((m) => m.L === null || m.bathAt + m.bath + m.eat <= m.L);
      let S = 0;
      while (group.length) {
        S = Math.max(...group.map((m) => m.bathAt + m.bath));
        const ok = group.filter((m) => m.L === null || S + m.eat <= m.L);
        if (ok.length === group.length) break;
        group = ok;
      }
      plan.forEach((m, i) => {
        const st: Stay[] = [];
        st.push({ place: m.h.atHome('sleep', m.h.bed), until: m.wake });
        if (m.bathAt > m.wake + 60) st.push({ place: m.h.atHome('cook'), until: m.bathAt });
        const loo = Math.min(m.bathAt + rng.int(3, 6) * 60, m.bathAt + m.bath - 60);
        st.push({ place: m.h.atHome('toilet'), until: loo });
        st.push({ place: m.h.atHome('bath'), until: m.bathAt + m.bath });
        let t = m.bathAt + m.bath;
        const g = group.indexOf(m);
        if (g >= 0) {
          // The first one ready lays the table; the others wait about the kitchen.
          // A long wait for the others: something of his own first, the cooking at the end.
          if (S > t + 25 * 60) { st.push({ place: m.h.atHome(m.h.p.habits[0] ?? 'tv'), until: S - 20 * 60 }); t = S - 20 * 60; }
          if (S > t + 60) st.push({ place: m.h.atHome(g === 0 ? 'cook' : 'chores'), until: S });
          t = Math.max(t, S) + m.eat;
          st.push({ place: m.h.atHome('eat', g), until: t });
        } else if (m.L === null || t + m.eat <= m.L) {
          t += m.eat;
          st.push({ place: m.h.atHome('eat', i), until: t });
        }
        into.set(m.h.p, st);
        ready.set(m.h.p, t);
      });
    };

    /** Supper was had at the restaurant (afterWork). */
    let ateOut = false;
    /** After work: home, or supper at the restaurant, or a drink at his bar. When he is back. */
    const afterWork = (h: Home, end: number, st: Stay[]): number => {
      ateOut = false;
      const p = h.p;
      const r = rng.next();
      if (restaurant && r < 0.15 && openAt(restaurant, end + 600) && ((end % DAY) / 3600) < 21.5) {
        const dur = rng.int(50, 90) * 60;
        const seat = visit(rng, city, restaurant, restaurant.name, end + 600, end + 600 + dur);
        if (seat) { st.push({ place: seat, until: end + 600 + dur }); ateOut = true; return end + 600 + dur + 900; }
      }
      if (p.haunt !== undefined && r > 0.85) {
        const bar = B[p.haunt];
        const dur = rng.int(40, 100) * 60;
        if (openAt(bar, end + 600)) {
          const seat = visit(rng, city, bar, bar.name, end + 600, end + 600 + dur);
          if (seat) { st.push({ place: seat, until: end + 600 + dur }); return end + 600 + dur + 900; }
        }
      }
      return end + 300;
    };

    /** A free stretch of the day at home, with an errand or two. */
    const freeDay = (h: Home, a: number, b: number, st: Stay[], base: number) => {
      const p = h.p;
      const errands: { dep: number; place: Place; dur: number }[] = [];
      const span = (lo: number, hi: number) => lo + rng.int(0, Math.max(0, Math.floor((hi - lo) / 60))) * 60;
      const lo = Math.max(a + 1800, base + hm(9, 30));
      const hi = Math.min(b, base + hm(19)) - 3600;
      if (hi > lo) {
        const n = rng.chance(0.25) ? 0 : rng.chance(0.6) ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const dep = span(lo, hi);
          const r = rng.next();
          let place: Place | null = null;
          let dur = 0;
          if (r < 0.35) { dur = rng.int(5, 15) * 60; place = visit(rng, city, shop, 'магазин «24/7»', dep, dep + dur + 900); }
          else if (r < 0.55 && mall && openAt(mall, dep + 600)) { dur = rng.int(30, 70) * 60; place = visit(rng, city, mall, mall.name, dep, dep + dur + 900); }
          else if (r < 0.7 && cafe && openAt(cafe, dep + 600)) { dur = rng.int(25, 50) * 60; place = visit(rng, city, cafe, cafe.name, dep, dep + dur + 900); }
          else if (r < 0.8 && rng.chance(0.4)) { dur = rng.int(30, 50) * 60; place = visit(rng, city, laundry, 'прачечная', dep, dep + dur + 900); }
          else if (p.age > 62 && city.benches.length) { const bn = rng.pick(city.benches); dur = rng.int(20, 45) * 60; place = { k: 'out', x: bn.x / T, y: bn.y / T, what: 'сидит на скамейке', act: 'bench', pose: 'sit' }; }
          else if (parkPts.length) { const q = rng.pick(parkPts); dur = rng.int(20, 40) * 60; place = { k: 'out', x: q.x + 0.5, y: q.y + 0.5, what: p.dog ? 'гуляет с собакой' : 'гуляет' }; }
          if (place) errands.push({ dep, place, dur });
        }
      }
      // The dog goes out in the morning and again later, whatever the day.
      if (p.dog && parkPts.length && b - a > 3600) { const q = rng.pick(parkPts); errands.push({ dep: a + 600, place: { k: 'out', x: q.x + 0.5, y: q.y + 0.5, what: 'гуляет с собакой' }, dur: rng.int(15, 25) * 60 }); }
      errands.sort((x, y) => x.dep - y.dep);
      let t = a;
      let first = true;
      for (const e of errands) {
        if (e.dep < t + 300 || e.dep + e.dur > b - 900) continue;
        h.homeBlock(t, e.dep, !first, st, base, first ? true : undefined);
        st.push({ place: e.place, until: e.dep + 300 + e.dur });
        t = e.dep + 300 + e.dur + 600;
        first = false;
      }
      h.homeBlock(t, b, !first, st, base, first ? true : undefined);
    };

    /**
     * One person's day `k` (0, DAY) from `t` (up and dressed, at home) to `end`: work if he has it that day,
     * else free; then the evening at home to bed. `until`: where the day must hand over (null: it runs on).
     */
    const dayFrom = (h: Home, k: number, t: number, end: number, st: Stay[]) => {
      const base = k * DAY;
      const p = h.p;
      const sh = shiftOf(p, k);
      const j = jobOf(p);
      if (sh && j && sh[1] > t && sh[0] < end) {
        const leave = Math.max(t, sh[0] - commute(j));
        if (leave > t + 300) h.homeBlock(t, leave, false, st, base, true);
        st.push({ place: atWork(p), until: sh[1] });
        if (sh[1] >= end) return;
        t = afterWork(h, sh[1], st);
        h.homeBlock(t, end, true, st, base, ateOut || undefined);
        return;
      }
      const upto = Math.min(end, base + hm(19, 30));
      freeDay(h, t, upto, st, base);
      if (upto < end) h.homeBlock(upto, end, false, st, base, false);
    };

    // By home: whoever lives there and has a home helper.
    const byUnit = new Map<number, Home[]>();
    for (const h of homes.values()) { const l = byUnit.get(h.unit.id) ?? []; l.push(h); byUnit.set(h.unit.id, l); }

    // ---- the day of the night, 04:00 to the evening ----
    for (const hs of byUnit.values()) {
      const inBed: Home[] = [];
      const leave = new Map<Person, number | null>();
      const pre = new Map<Person, Stay[]>();
      const handAt = new Map<Person, number>();
      for (const h of hs) {
        const p = h.p;
        const first = p.stays[0];
        // A placeholder evening start «по дороге домой»: the day itself says where he was.
        if (first?.place.k === 'edge' && /по дороге домой/.test(first.place.what) && p.stays.length > 1) p.stays.shift();
        const j = jobOf(p);
        const sh0 = shiftOf(p, 0);
        // At work since before the evening: the day ends when he leaves for it.
        const fromWork = !!sh0 && sh0[0] < T0 && sh0[1] > T0 && !!j;
        handAt.set(p, fromWork ? sh0![0] - commute(j!) : T0);
        // Out all last night at work: home from it at dawn, to bed, up after noon.
        const prev = shiftOf(p, -1);
        if (prev && j && prev[0] <= SIM0 && prev[1] > SIM0) {
          const st: Stay[] = [{ place: atWork(p), until: prev[1] }];
          const up = prev[1] + commute(j) + rng.int(6 * 60, 8 * 60) * 60;
          st.push({ place: h.atHome('sleep', h.bed), until: up });
          const to = handAt.get(p)!;
          if (to > up + 600) freeDay(h, up, to, st, 0);
          pre.set(p, st);
          continue;
        }
        inBed.push(h);
        const L = sh0 && j && sh0[0] >= hm(5) && sh0[0] <= hm(15) ? sh0[0] - commute(j) : null;
        leave.set(p, L);
      }
      const ready = new Map<Person, number>();
      morning(inBed, 0, 0, leave, pre, ready);
      for (const h of inBed) {
        const st = pre.get(h.p)!;
        const to = handAt.get(h.p)!;
        const t = ready.get(h.p)!;
        if (to > t) dayFrom(h, 0, t, to, st);
        // Never past the hand-over: the evening takes it from there.
        for (const s of st) s.until = Math.min(s.until, to);
      }
      for (const h of hs) {
        const st = (pre.get(h.p) ?? []).filter((s, i, a) => i === 0 || s.until > a[i - 1].until);
        if (!st.length) continue;
        // Supper had before the evening: the evening does not cook it again.
        let t0 = SIM0;
        const supped = st.some((s) => { const a = t0; t0 = s.until; return (s.place.act === 'eat' || s.place.k === 'in' && /ресторан/.test(s.place.what)) && a >= hm(16); });
        if (supped) h.p.stays = h.p.stays.map((s) => (s.until <= hm(21, 30) && s.place.k === 'in' && s.place.unit === h.unit.id && (s.place.act === 'eat' || s.place.act === 'cook') ? { ...s, place: h.atHome(h.p.habits[0] ?? 'tv') } : s));
        h.p.stays = [...st, ...h.p.stays];
      }
    }

    // ---- after the night: the next day and the one after, each to its bedtime ----
    for (const k of [1, 2]) {
      const base = k * DAY;
      const dawn = base + (TEND - DAY);
      for (const hs of byUnit.values()) {
        const inBed: Home[] = [];
        const leave = new Map<Person, number | null>();
        const post = new Map<Person, Stay[]>();
        for (const h of hs) {
          const p = h.p;
          const last = p.stays[p.stays.length - 1];
          const pl = last.place;
          const j = jobOf(p);
          if (pl.k === 'in' && pl.unit === h.unit.id && pl.act === 'sleep') {
            last.until = dawn;
            inBed.push(h);
            const sh = shiftOf(p, k);
            leave.set(p, sh && j && sh[0] >= base + hm(5) && sh[0] <= base + hm(15) ? sh[0] - commute(j) : null);
            continue;
          }
          // On the night shift: to its real end, home, to bed, up in the afternoon, and on with his day.
          const sh0 = shiftOf(p, k - 1);
          if (sh0 && j && sh0[1] > dawn - 3600 && /^на работе/.test(pl.what)) {
            last.until = sh0[1];
            const st: Stay[] = [];
            const up = sh0[1] + commute(j) + rng.int(6 * 60, 8 * 60) * 60;
            st.push({ place: h.atHome('sleep', h.bed), until: up });
            dayFrom(h, k, up, base + TEND, st);
            post.set(p, st);
          }
        }
        const ready = new Map<Person, number>();
        morning(inBed, base, k, leave, post, ready);
        for (const h of inBed) dayFrom(h, k, ready.get(h.p)!, base + TEND, post.get(h.p)!);
        for (const [p, st] of post) {
          const ok = st.filter((s, i, a) => i === 0 || s.until > a[i - 1].until);
          if (!ok.length) continue;
          ok[ok.length - 1] = { ...ok[ok.length - 1], until: Infinity };
          p.stays = [...p.stays, ...ok];
        }
      }
      // Those from out of town with a job here: in for the shift, out again after it.
      for (let i = 0; i < city.base; i++) {
        const p = people[i];
        if (p.resident || p.town || p.gone || homes.has(p)) continue;
        const j = jobOf(p);
        const sh = shiftOf(p, k);
        if (!j || j.b === null || !sh) continue;
        const last = p.stays[p.stays.length - 1];
        if (!last || last.place.k !== 'edge') continue;
        last.until = sh[0] - 600;
        // Off tonight, he was not to come at all: now he does, a day later.
        p.appears = Math.min(p.appears, last.until - 60);
        p.stays.push({ place: atWork(p), until: sh[1] }, { place: edge(), until: Infinity });
      }
    }
    // They are about all day now, not only from the evening. A meal at home is named by its hour.
    for (const h of homes.values()) {
      h.p.appears = SIM0;
      let t = SIM0;
      h.p.stays = h.p.stays.map((s) => {
        const a = t;
        t = s.until;
        if (s.place.k !== 'in' || s.place.act !== 'eat' || !/^дома/.test(s.place.what)) return s;
        const hr = (a % DAY) / 3600;
        return { ...s, place: { ...s.place, what: hr >= 4 && hr < 11 ? 'дома: завтракает' : hr >= 11 && hr < 16 ? 'дома: обедает' : 'дома: ужинает' } };
      });
    }
  }

  /** Each home's bathroom: when it is taken. One goes in only when it is free. */
  const loo = new Map<number, [number, number][]>();
  const looFree = (unit: number, a: number, b: number) => (loo.get(unit) ?? []).every(([x, y]) => b <= x || a >= y);
  const looBook = (unit: number, a: number, b: number) => { const l = loo.get(unit) ?? []; l.push([a, b]); loo.set(unit, l); };
  /** A resident's own helpers, for the days either side of the night (liveDays). */
  interface Home { p: Person; unit: Unit; atHome: (act: Act, k?: number) => Place; homeBlock: (a: number, b: number, arrived: boolean, into?: Stay[], off?: number, ateYet?: boolean) => void; bed: number }
  const homes = new Map<Person, Home>();
  // Whose bed is whose, home by home, from who lives there tonight.
  const bedMaps = new Map<number, Map<number, number>>();
  const bedOf = (unit: number, pid: number) => {
    let m = bedMaps.get(unit);
    if (!m) bedMaps.set(unit, (m = bedsOf(city, unit)));
    return m.get(pid) ?? 0;
  };
  for (const p of people) {
    if ((!p.resident && !p.job) || p.town || p.gone || (p.hurt ?? -1) > day) continue;
    const homeUnit = p.home !== null ? city.units[p.home] : null;
    const homeB = homeUnit ? B[homeUnit.b] : null;
    const atHome = (act: Act, k = 0): Place => {
      const spots = unitSpots(city, homeUnit!.id)[act];
      const s: Spot = spots.length ? spots[k % spots.length] : { x: 1, y: 1 };
      return { k: 'in', b: homeB!.id, f: s.f ?? homeUnit!.floor, x: s.x, y: s.y, unit: homeUnit!.id, what: `дома: ${ACT_TEXT[act]}`, act, pose: s.pose, side: s.side, span: s.span };
    };
    const slotInFamily = homeUnit ? homeUnit.residents.indexOf(p.id) : 0;
    // Bedtime: his own.
    p.sleepAt = p.age > 62 ? hm(21, 30) + rng.int(0, 100) * 60 : p.age < 30 ? hm(23, 30) + rng.int(0, 150) * 60 : hm(22, 30) + rng.int(0, 120) * 60;
    if (p.job && p.job.from < hm(7)) p.sleepAt = hm(21) + rng.int(0, 50) * 60;
    const stays: Stay[] = [];

    /**
     * At home from `a` to `b`, one pastime after another, then bed. `off`: which day (0 the day of the
     * night, DAY the next), so bedtime and supper fall on that day; `into`: the list it goes in.
     */
    const homeBlock = (a: number, b: number, arrived: boolean, into: Stay[] = stays, off = 0, ateYet?: boolean) => {
      const sleepAt = p.sleepAt + off;
      let t = a;
      let ate = ateYet ?? t > hm(21, 30) + off;
      let lastAct: Act | null = null;
      const unit = homeUnit!.id;
      // Home late, a wash before bed, if there is still time for bed after it.
      if (arrived && t >= sleepAt && t + 20 * 60 < b - 60 && looFree(unit, t, t + 20 * 60)) { const e = t + rng.int(8, 20) * 60; looBook(unit, t, e); into.push({ place: atHome('bath'), until: e }); t = e; }
      while (t < b - 60) {
        if (t >= sleepAt) { into.push({ place: atHome('sleep', bedOf(homeUnit!.id, p.id)), until: b }); return; }
        let act: Act;
        if (!ate) { act = rng.chance(0.5) ? 'cook' : 'eat'; ate = true; }
        else if (t > sleepAt - 40 * 60 && lastAct !== 'bath' && rng.chance(0.6)) act = 'bath';
        else { const opts = p.habits.filter((h) => h !== lastAct); act = opts.length ? (rng.chance(0.65) ? opts[0] : rng.pick(opts)) : 'tv'; }
        const dur = act === 'bath' ? rng.int(10, 30) : act === 'cook' || act === 'eat' ? rng.int(20, 40) : rng.int(25, 100);
        let end = Math.min(t + dur * 60, b, act === 'bath' ? b : Math.max(sleepAt, t + 600));
        // Someone else is in the bathroom: something else for now.
        if (act === 'bath' && !looFree(unit, t, end)) { act = p.habits[0] ?? 'tv'; end = Math.min(t + rng.int(20, 40) * 60, b); }
        if (act === 'bath') looBook(unit, t, end);
        into.push({ place: atHome(act, slotInFamily), until: end });
        lastAct = act;
        t = end;
        // Now and then, a few minutes in the bathroom between things.
        if (t < b - 600 && t < sleepAt - 300 && act !== 'bath' && rng.chance(0.22)) {
          const e = t + rng.int(3, 8) * 60;
          if (!looFree(unit, t, e)) continue;
          looBook(unit, t, e);
          into.push({ place: atHome('toilet'), until: e });
          t = e;
        }
      }
    };

    /** Free time at home, with an errand or two. */
    const freeTime = (a: number, b: number, arrived: boolean) => {
      if (!homeUnit) { stays.push({ place: edge('вне района, свободное время'), until: b }); return; }
      const errands: { dep: number; go: (dep: number) => Stay[] }[] = [];
      const span = (lo: number, hi: number) => lo + rng.int(0, Math.max(0, Math.floor((hi - lo) / 60))) * 60;
      const lo = Math.max(a + 600, hm(20, 15));
      if (b - lo > 1800) {
        if (rng.chance(0.3)) errands.push({ dep: span(lo, Math.min(b, hm(25)) - 900), go: (dep) => { const dur = rng.int(3, 8) * 60; const spot = visit(rng, city, shop, 'магазин «24/7»', dep, dep + dur + 900); return spot ? [{ place: spot, until: dur }] : []; } });
        const wd = weekday(day);
        const barNight = (p.haunt !== undefined ? (wd === 4 || wd === 5 ? 0.6 : 0.3) * (p.traits.vice === 'drink' ? 1.5 : 1) : p.age < 62 && p.age >= 21 ? 0.04 : 0);
        if (bars.length && rng.chance(barNight)) {
          const bar = p.haunt !== undefined ? B[p.haunt] : rng.pick(bars);
          errands.push({
            dep: span(lo, Math.min(b, hm(23, 30)) - 1800),
            go: (dep) => {
              const dur = rng.int(50, 170) * 60;
              // The seat is held from leaving home to leaving the bar, walk included; a full bar, he stays in.
              const spot = visit(rng, city, bar, bar.name, dep, dep + dur + 1500);
              if (!spot) return [];
              if (!rng.chance(0.7)) return [{ place: spot, until: dur }];
              const k = Math.floor(dur * (0.3 + rng.next() * 0.4));
              return [{ place: spot, until: k }, { place: smokeSpot(bar), until: 300 }, { place: spot, until: dur - k }];
            },
          });
        }
        if (rng.chance(0.07)) errands.push({ dep: span(lo, Math.min(b, hm(22)) - 2700), go: (dep) => { const dur = rng.int(25, 45) * 60; const spot = visit(rng, city, laundry, 'прачечная', dep, dep + dur + 900); return spot ? [{ place: spot, until: dur }] : []; } });
        if (p.dog && parkPts.length) errands.push({
          dep: span(Math.max(lo, hm(21)), Math.min(b, hm(23, 30)) - 1200),
          go: () => Array.from({ length: 3 }, () => { const q = rng.pick(parkPts); return { place: { k: 'out', x: q.x + 0.5, y: q.y + 0.5, what: 'гуляет с собакой' } as Place, until: 20 }; }),
        });
        const friend = p.links.map((l) => people[l.to]).find((q) => q && q.resident && q.home !== p.home && /друг|подруга/.test(p.links.find((l) => l.to === q.id)!.kind));
        if (friend && rng.chance(0.15)) {
          const fu = city.units[friend.home!];
          errands.push({
            dep: span(lo, Math.min(b, hm(22, 30)) - 3600),
            go: () => { const s = unitSpots(city, fu.id).tv; const q: Spot = s[(s.length > 1 ? 1 : 0)] ?? { x: 1, y: 1 }; return [{ place: { k: 'in', b: fu.b, f: q.f ?? fu.floor, x: q.x, y: q.y, unit: fu.id, what: `в гостях у ${friend.name}`, pose: 'sit' } as Place, until: rng.int(60, 150) * 60 }]; },
          });
        }
        // The gang: out in front of its place with the others, more of a weekend.
        const gang = p.gang !== undefined ? city.gangs[p.gang] : undefined;
        if (gang && rng.chance(weekday(day) >= 4 ? 0.7 : 0.35)) {
          const tb = B[gang.turf];
          const k = gang.members.indexOf(p.id);
          const spot: Place = { k: 'out', x: tb.door.x + 0.5 + ((k % 4) - 1.5) * 0.9, y: tb.front === 'S' ? tb.door.y + 1.6 + (k >> 2) * 0.8 : tb.door.y - 0.6 - (k >> 2) * 0.8, what: `с компанией у входа: ${tb.name}`, act: rng.chance(0.5) ? 'smoke' : undefined };
          errands.push({ dep: span(Math.max(lo, hm(21)), Math.min(b, hm(23)) - 1800), go: () => smokes(spot, rng.int(80, 220) * 60, p.id) });
        }
        // An affair: now and then an evening at the other's, when it can be managed.
        const lover = p.links.map((l) => (/любовни/.test(l.kind) ? people[l.to] : undefined)).find((q) => q && q.resident && !q.gone && q.home !== null && q.home !== p.home);
        if (lover && rng.chance(0.2)) {
          const lu = city.units[lover.home!];
          errands.push({
            dep: span(lo, Math.min(b, hm(22, 30)) - 3600),
            go: () => { const s = unitSpots(city, lu.id).tv; const q: Spot = s[0] ?? { x: 1, y: 1 }; return [{ place: { k: 'in', b: lu.b, f: q.f ?? lu.floor, x: q.x, y: q.y, unit: lu.id, what: `в гостях у ${lover.name}`, pose: 'sit' } as Place, until: rng.int(50, 130) * 60 }]; },
          });
        }
        if (p.age > 66 && rng.chance(0.08) && city.benches.length) errands.push({
          dep: span(lo, Math.min(b, hm(22, 30)) - 1800),
          go: () => { const bn = rng.pick(city.benches); return [{ place: { k: 'out', x: bn.x / T, y: bn.y / T, what: 'сидит на скамейке', act: 'bench', pose: 'sit' }, until: rng.int(15, 40) * 60 }]; },
        });
      }
      errands.sort((x, y) => x.dep - y.dep);
      let t = a;
      let came = arrived;
      for (const e of errands) {
        if (e.dep < t + 600 || e.dep > b - 900) continue;
        homeBlock(t, e.dep, came);
        let c = e.dep + 240;
        for (const s of e.go(e.dep)) { c += s.until; stays.push({ place: s.place, until: c }); c += 60; }
        t = c + 400;
        came = true;
      }
      homeBlock(t, b, came);
    };

    const shifts = p.job ? shiftsTonight(p.job) : [];
    let t = T0;
    let arrived = false;
    if (shifts.length && shifts[0][0] <= T0) {
      stays.push({ place: workPlace(p), until: shifts[0][1] });
      t = shifts[0][1];
      shifts.shift();
      arrived = true;
    } else if (homeUnit && p.status !== 'пенсионер' && rng.chance(0.2)) {
      t = T0 + rng.int(0, 150) * 60;
      stays.push({ place: edge('по дороге домой'), until: t });
      arrived = true;
    }
    for (const [a, b] of shifts) {
      const leave = a - 15 * 60;
      if (leave > t) freeTime(t, leave, arrived);
      stays.push({ place: workPlace(p), until: b });
      t = b;
      arrived = true;
    }
    if (t < TEND) freeTime(t, TEND, arrived);
    // The last stay lasts.
    if (stays.length) stays[stays.length - 1] = { ...stays[stays.length - 1], until: Infinity };
    if (!homeUnit) {
      // From outside: off the map until the shift.
      if (stays[0]?.place.k === 'edge') p.appears = stays[0].until - 60;
    }
    p.stays = stays.length ? stays : [{ place: edge(), until: Infinity }];
    if (homeUnit && p.resident) homes.set(p, { p, unit: homeUnit, atHome, homeBlock, bed: bedOf(homeUnit.id, p.id) });
  }
  liveDays(homes);

  // Those who spend the whole night in one place: patients in the wards, detainees in the station's cells.
  const lodged = (b: Building | undefined, n: number, kinds: string[], what: string, age: [number, number]) => {
    if (!b) return;
    for (let k = 0; k < n; k++) {
      const p = newPerson(rng, city, false, { age: rng.int(...age) });
      p.habits = habitsOf(rng, p);
      p.stays = [{ place: postAt(rng, city, b, kinds, what, { pose: 'lie' }), until: Infinity }];
      people.push(p);
    }
  };
  lodged(hospital, rng.int(4, 8), ['hbed'], `пациент: ${hospital?.name ?? ''}`, [24, 88]);
  // The district's own in the wards: hurt in a fight, not out yet.
  if (hospital) for (let i = 0; i < city.base; i++) {
    const p = people[i];
    if ((p.hurt ?? -1) <= day || p.gone) continue;
    p.stays = [{ place: postAt(rng, city, hospital, ['hbed'], `в больнице: ${hospital.name}`, { pose: 'lie' }), until: Infinity }];
  }
  lodged(police, rng.int(1, 3), ['cot'], `задержан: ${police?.name ?? ''}`, [19, 50]);
  // The jail: locked in. One stands at the bars of his cell watching the tier, another sits on his cot; asleep by midnight.
  if (jail) for (let i = 0; i < city.base; i++) {
    const p = people[i];
    const cell = p.cell;
    if (!cell || p.gone === 'dead') continue;
    postTaken.add(`${jail.id}:${cell.f}:${cell.x},${cell.y}`);
    const fl = jail.floors[cell.f];
    const r = fl.rooms[fl.room[cell.y * jail.w + cell.x]];
    const tierAbove = r.y > 0 && fl.room[(r.y - 1) * jail.w + r.x] >= 0 && fl.rooms[fl.room[(r.y - 1) * jail.w + r.x]].type === 'tier';
    const sleep = hm(22, 30) + rng.int(0, 90) * 60;
    // Lights out till seven; the day in the cell.
    const stays: Stay[] = [{ place: { ...cell, pose: 'lie', what: `спит в камере: ${jail.name}` }, until: hm(7) + rng.int(0, 40) * 60 }, { place: { ...cell, pose: 'sit', what: `в камере: ${jail.name}` }, until: hm(19) + rng.int(0, 90) * 60 }];
    if (rng.chance(0.4)) {
      const barsAt: InPlace = { k: 'in', b: jail.id, f: cell.f, x: r.x + 1, y: tierAbove ? r.y + 1 : r.y + r.h - 2, unit: cell.unit, what: `у решётки: ${jail.name}`, side: tierAbove ? 'N' : 'S' };
      stays.push({ place: barsAt, until: hm(21) + rng.int(0, 90) * 60 });
    }
    stays.push({ place: { ...cell, pose: 'sit', what: `в камере: ${jail.name}` }, until: sleep });
    stays.push({ place: { ...cell, pose: 'lie', what: `спит в камере: ${jail.name}` }, until: Infinity });
    p.stays = stays;
    p.appears = T0;
  }

  // 5. Passers-by: people from elsewhere crossing the district, some stop at the shop or a bar.
  const town = rng.shuffle(people.slice(0, city.base).filter((p) => p.town && !p.gone));
  for (const p of town) { p.stays = [{ place: edge(), until: Infinity }]; p.appears = Infinity; }
  let nextTown = 0;
  let t = T0;
  while (t < TEND) {
    const hour = (t / 3600) % 24;
    const mean = hour >= 20 && hour < 23 ? 3 : hour >= 23 || hour < 1 ? 6 : hour < 5 ? 25 : 10;
    t += -Math.log(1 - rng.next()) * mean;
    // Someone from the rest of the town; when all of them have been by, a stranger to it.
    let p = town[nextTown++];
    if (!p) { p = newPerson(rng, city, false, { crowd: true }); people.push(p); if (p.age >= 67) p.status = 'пенсионер'; else giveOutside(p); }
    p.appears = t;
    const stays: Stay[] = [{ place: edge(), until: t }];
    const r = rng.next();
    if (r < 0.15) {
      const until = t + 240 + rng.int(120, 420);
      const spot = visit(rng, city, shop, 'магазин «24/7»', t, until);
      if (spot) stays.push({ place: spot, until });
    }
    else if (r < 0.22 && bars.length) {
      // Only if a stool or chair is free for the whole stay: a full bar turns people away.
      const bar = rng.pick(bars);
      const until = t + 600 + rng.int(30, 120) * 60;
      const seat = visit(rng, city, bar, bar.name, t, until);
      if (seat) stays.push({ place: seat, until });
    } else if (r < 0.28) {
      // Supper: the restaurant while its kitchen is open (a long sit), else the all-night diner (a quick one).
      const hourNow = (t / 3600) % 24;
      const rest = hourNow >= 18 && hourNow < 22.5 ? B.find((b) => b.kind === 'restaurant') : undefined;
      const place = rest ?? B.find((b) => b.kind === 'diner');
      if (place) {
        const until = t + 300 + (rest ? rng.int(60, 120) : rng.int(15, 45)) * 60;
        const seat = visit(rng, city, place, place.name, t, until);
        if (seat) stays.push({ place: seat, until });
      }
    } else if (r < 0.33 && mall && (t / 3600) % 24 < 21.6) {
      // The last shoppers before the mall shuts at ten.
      const until = Math.min(t + 300 + rng.int(10, 30) * 60, 22 * 3600 - 120);
      const spot = visit(rng, city, mall, mall.name, t, until);
      if (spot) stays.push({ place: spot, until });
    } else if (r < 0.36 && bus) {
      // Waiting for a night bus: a bench in the station, then out the other way.
      const until = t + 240 + rng.int(5, 30) * 60;
      const seat = visit(rng, city, bus, `ждёт автобус: ${bus.name}`, t, until);
      if (seat) stays.push({ place: seat, until });
    } else if (r < 0.38 && hospital) {
      const until = t + 240 + rng.int(20, 90) * 60;
      const seat = visit(rng, city, hospital, `ждёт приёма: ${hospital.name}`, t, until);
      if (seat) stays.push({ place: seat, until });
    }
    stays.push({ place: edge(), until: Infinity });
    p.stays = stays;
  }

  if (police) dutyCrew(city, police, POSTS, '');
  const depot = one('depot');
  if (depot) dutyCrew(city, depot, GARAGE_POSTS, 'g');

  for (const [p, j] of kept) p.job = j;
  // Work clothes, once every job is given (passers-by included). Worn on shift only: see faceAt, lookAt.
  for (const p of people) p.work = p.job ? uniformFor(p.job.title) : null;
}

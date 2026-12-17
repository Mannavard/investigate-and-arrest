/**
 * Lab (dev only): a generated city district — streets, blocks, buildings with floors, flats and rooms,
 * residents with a night's schedule. Seeded: same seed, same city, same night.
 */
import { MODELS, SALE_COLORS, SALE_IDS, modelFor, type ModelId } from './core/models';
import { Rng } from '../../src/core/rng';
import type { Side } from '../../src/core/types';
import { FURNITURE } from '../../src/data/furniture';
import { FACE_PALETTES, makeGenome, uniformColour, uniformFor, uniformNoun, type Genome, type Uniform } from '../../src/render/faceGen';

export const T = 12;
export const ROAD = 8;
export const SW = 3;
export const BW = 30;
export const BH = 36;
/** Blocks across and down: the old town in the north-west 3 × 3, the civic blocks east of it, the suburb round them. */
export const NX = 6;
export const NY = 4;
/** The strip of neighbouring blocks shown around the district (not enterable). */
export const O = 7;
export const PX = ROAD + 2 * SW + BW;
export const PY = ROAD + 2 * SW + BH;
export const MW = 2 * O + NX * PX + ROAD;
export const MH = 2 * O + NY * PY + ROAD;
export const roadX = (i: number) => O + i * PX;
export const roadY = (j: number) => O + j * PY;

/**
 * Ground. LAWN: a kept lawn (front and back yards; people keep to the paths, the detective may cross it);
 * DRIVE: a concrete driveway or garden path; WALL: the jail's perimeter wall (no one goes through).
 */
export const GD = { ROAD: 0, PARK: 1, WALK: 2, CROSS: 3, YARD: 4, GRASS: 5, LOT: 6, BLD: 7, INTER: 8, OUTER: 9, LAWN: 10, DRIVE: 11, WALL: 12 } as const;

/** What a block of the district is. */
export type Role = 'town' | 'police' | 'court' | 'prison' | 'suburb' | 'green';
export function blockRole(bx: number, by: number): Role {
  if (bx < 3 && by < 3) return 'town';
  if (bx === 3 && by === 0) return 'police';
  if (bx === 3 && by === 1) return 'court';
  if (bx === 5 && by === 0) return 'prison';
  if (bx === 2 && by === 3) return 'green';
  return 'suburb';
}
/** The block (bx, by) a tile lies in or beside (its pavement ring included), or null on a road. */
export function blockAt(x: number, y: number): { bx: number; by: number } | null {
  const bx = Math.floor((x - O - ROAD) / PX);
  const by = Math.floor((y - O - ROAD) / PY);
  if (bx < 0 || by < 0 || bx >= NX || by >= NY) return null;
  const lx = x - (O + ROAD + bx * PX);
  const ly = y - (O + ROAD + by * PY);
  return lx < 2 * SW + BW && ly < 2 * SW + BH ? { bx, by } : null;
}
export const FT = { VOID: 0, WALL: 1, FLOOR: 2, DOOR: 3, WIN: 4, STAIRS: 5 } as const;

/** Night window: 20:00 → 06:00 next day, in game seconds since midnight. */
export const T0 = 20 * 3600;
export const TEND = 30 * 3600;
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
  | 'mall' | 'market' | 'bus' | 'hospital' | 'police' | 'court' | 'house' | 'prison';
export type RoomType =
  | 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'studio' | 'office' | 'hall' | 'storage'
  | 'bar' | 'shop' | 'laundry' | 'cafe' | 'restaurant' | 'diner'
  | 'mall' | 'market' | 'station' | 'reception' | 'ward' | 'precinct' | 'cells' | 'interview' | 'lobby' | 'courtroom' | 'wc'
  // The jail: one cell, the tier (the walkway in front of the cells), the visiting room.
  | 'cell' | 'tier' | 'visit'
  // A house's garage, built in at the front beside the hall.
  | 'garage';
/** Places that serve food or drink: a hall laid out as a set, customers seated, staff at their posts. */
export const EATERY: readonly Kind[] = ['bar', 'cafe', 'restaurant', 'diner'];
export const isEatery = (k: Kind) => EATERY.includes(k);

export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Room extends Rect { type: RoomType; unit: number }
/** `look`: how it is drawn where it stands (a restaurant's stove is a steel range), when not as `kind`. */
export interface Furn extends Rect { kind: string; side: Side; blocks: boolean; look?: string }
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
export interface Stay { place: Place; until: number }
export type Seg =
  | { k: 'stay'; place: Place; t0: number; t1: number }
  | { k: 'walk'; path: Int32Array; t0: number; t1: number; /** Arrival at each tile, and when he leaves it (later at a red light). */ at: Float64Array; go: Float64Array }
  /** Inside building `b`: each step packs (level, y, x), level = floor × 2 + (on the half-landing below it). */
  | { k: 'iwalk'; b: number; path: Int32Array; t0: number; t1: number; at: Float64Array }
  /** In the back of a car (`car`): the car's own timeline says where. */
  | { k: 'ride'; car: Car; t0: number; t1: number };

/**
 * A car with a job of its own (the patrol taking someone in): legs in order, driving a road path or
 * pulled up at the kerb. Before its first leg and after its last it is not in the street.
 */
export interface Car {
  color: string;
  legs: ({ k: 'drive'; pts: Int32Array; at: Float64Array; t0: number; t1: number } | { k: 'park'; x: number; y: number; horiz: boolean; t0: number; t1: number })[];
}

/** A job: where, and the hours (seconds from midnight; `to` past 24 h runs into the next day). */
export interface Job { title: string; where: string; b: number | null; from: number; to: number }
/** What `to` is to this person: «жена», «коллега», «должник»… */
export interface Link { to: number; kind: string }
export type Status = 'работает' | 'пенсионер' | 'студент' | 'безработный';

export interface Person {
  id: number;
  name: string;
  sex: 'm' | 'f';
  age: number;
  genome: Genome;
  height: number;
  coat: string;
  coatName: string;
  hair: string;
  skin: string;
  bald: boolean;
  hat: 'hat' | 'hood' | 'cap' | null;
  hatColor: string;
  umbrella: string | null;
  umbrellaName: string;
  /** A uniform's hat by name (фуражка, колпак), set by lookAt: `hat` alone would read as кепка / шляпа. */
  capName?: string;
  status: Status;
  job: Job | null;
  /** Work clothes the job puts on, worn only during the shift (see faceAt, lookAt). */
  work: { uniform: Uniform; cap: boolean } | null;
  resident: boolean;
  home: number | null;
  links: Link[];
  /** What he does at home of an evening, most liked first. */
  habits: Act[];
  dog: boolean;
  sleepAt: number;
  stays: Stay[];
  segs: Seg[] | null;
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
  ground: Uint8Array;
  bidx: Int16Array;
  buildings: Building[];
  units: Unit[];
  outer: (Rect & { roof: string })[];
  lamps: (Pt & { mode: 'ok' | 'flicker' | 'dead' })[];
  trees: (Pt & { r: number })[];
  benches: (Pt & { horiz: boolean })[];
  /**
   * Parked cars. `a`: the way its nose points (else square: horiz 0, upright π/2). `live`: drawn each
   * frame, not painted into the ground (the lot's cars for sale, his own car, the patrol at a scene).
   */
  parked: Parked[];
  /** The used-car lot: one of the open lots, its cars for sale (live entries of `parked`). */
  dealer: (Rect & { front: 'N' | 'S'; cars: Parked[]; booth: Rect }) | null;
  puddles: (Pt & { rx: number; ry: number })[];
  decor: (Pt & { kind: 'hydrant' | 'bin' | 'dumpster' | 'manhole' | 'drain' | 'mailbox' | 'flag' | 'hoop' })[];
  /** Garden fences, world px: a line of boards between two points. */
  fences: { x0: number; y0: number; x1: number; y1: number; kind: 'wood' | 'picket' | 'wire' }[];
  /** The jail's wall and its towers, tiles: drawn as low boxes. */
  walls: (Rect & { tower: boolean })[];
  cams: Cam[];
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
const STREETS_H = ['Портовая', 'Кленовая', 'Мельничная', 'Северная', 'Тополиная'];
const STREETS_V = ['Каштановая', 'Литейная', 'Часовая', 'Озёрная', 'Садовая', 'Вязовая', 'Дубовая'];
const BARS = ['«Якорь»', '«Синяя сова»', '«Полночь»'];

/** Names for the face generator's clothes colours (same order): the coat in the street is the one in the portrait. */
const COAT_NAMES = ['синее пальто', 'бордовое пальто', 'зелёное пальто', 'серо-бежевое пальто', 'чёрное пальто', 'лиловое пальто', 'коричневое пальто', 'серое пальто', 'винное пальто'];
const COMPANIES = ['«Норд Логистик»', '«Харт и Вос»', '«Атлас Страхование»', '«Меридиан Консалт»', '«Сигма Принт»'];
const UMBRELLAS: [string, string][] = [
  ['#18181c', 'чёрный зонт'], ['#1e2e4a', 'синий зонт'], ['#5a1a22', 'бордовый зонт'], ['#34343a', 'серый зонт'],
  ['#2e4026', 'зелёный зонт'], ['#7a6420', 'жёлтый зонт'], ['#7a2246', 'розовый зонт'], ['#c8c4b8', 'белый зонт'],
];
/** A patrol car: drawn in its livery (paint.ts). */
/** The service cars' own colours, as the car models have them: a colour stands for its model. */
export const POLICE_CAR = MODELS.police.service!.color;
export const AMBULANCE = MODELS.ambulance.service!.color;
/** Which model a case's car is, by its colour. */
export const carModel = (color: string): ModelId => (color === POLICE_CAR ? 'police' : color === AMBULANCE ? 'ambulance' : 'sedan');

/**
 * A murder at a family house: the patrol car pulled up at the kerb across the path to the door, the
 * ambulance beside it, whoever was parked there moved off. Only here may a car stand across a drive.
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
  const cop = b.door.x - 2;
  if (lane(cop)) spots.push(cop);
  for (const x0 of [cop + 5, cop - 5]) if (spots.length < 2 && lane(x0)) spots.push(x0);
  const hit = (p: { x: number; y: number; horiz: boolean }, x0: number) => {
    const w = p.horiz ? 4 : 2, h = p.horiz ? 2 : 4;
    const px = p.x / T - w / 2, py = p.y / T - h / 2;
    return px < x0 + 4 && px + w > x0 && py < ly + 2 && py + h > ly;
  };
  city.parked = city.parked.filter((p) => !spots.some((x0) => hit(p, x0)));
  spots.forEach((x0, i) => city.parked.push({ x: (x0 + 2) * T, y: (ly + 1) * T, horiz: true, color: i === 0 ? POLICE_CAR : AMBULANCE, model: i === 0 ? 'police' : 'ambulance' }));
}
const CAR_COLORS = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#4a3a2a', '#7a7468', '#1e1e22', '#c8a030'];

// ---- ground ---------------------------------------------------------------------------------------

function fill(ground: Uint8Array, x: number, y: number, w: number, h: number, v: number) {
  for (let yy = Math.max(0, y); yy < Math.min(MH, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(MW, x + w); xx++) ground[at(xx, yy)] = v;
}

const blockRect = (bx: number, by: number): Rect => ({ x: roadX(bx) + ROAD + SW, y: roadY(by) + ROAD + SW, w: BW, h: BH });

function layGround(ground: Uint8Array) {
  ground.fill(GD.OUTER);
  for (let by = -1; by <= NY; by++)
    for (let bx = -1; bx <= NX; bx++) {
      const r = blockRect(bx, by);
      fill(ground, r.x - SW, r.y - SW, r.w + 2 * SW, r.h + 2 * SW, GD.WALK);
      const role = bx < 0 || by < 0 || bx >= NX || by >= NY ? null : blockRole(bx, by);
      fill(ground, r.x, r.y, r.w, r.h, role === null ? GD.OUTER : role === 'suburb' || role === 'court' ? GD.LAWN : role === 'police' ? GD.LOT : GD.YARD);
    }
  for (let i = 0; i <= NX; i++) fill(ground, roadX(i), 0, ROAD, MH, GD.ROAD);
  for (let j = 0; j <= NY; j++) fill(ground, 0, roadY(j), MW, ROAD, GD.ROAD);
  // Parking along both kerbs.
  for (let i = 0; i <= NX; i++)
    for (let y = 0; y < MH; y++)
      for (const dx of [0, 1, ROAD - 2, ROAD - 1]) if (ground[at(roadX(i) + dx, y)] === GD.ROAD && !inHRoad(y)) ground[at(roadX(i) + dx, y)] = GD.PARK;
  for (let j = 0; j <= NY; j++)
    for (let x = 0; x < MW; x++)
      for (const dy of [0, 1, ROAD - 2, ROAD - 1]) if (ground[at(x, roadY(j) + dy)] === GD.ROAD && !inVRoad(x)) ground[at(x, roadY(j) + dy)] = GD.PARK;
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++) {
      const x0 = roadX(i);
      const y0 = roadY(j);
      fill(ground, x0, y0, ROAD, ROAD, GD.INTER);
      fill(ground, x0, y0 - 3, ROAD, 3, GD.CROSS);
      fill(ground, x0, y0 + ROAD, ROAD, 3, GD.CROSS);
      fill(ground, x0 - 3, y0, 3, ROAD, GD.CROSS);
      fill(ground, x0 + ROAD, y0, 3, ROAD, GD.CROSS);
    }
  // In the suburb a strip of lawn runs between the kerb and the pavement (the corners stay paved).
  for (let by = 0; by < NY; by++)
    for (let bx = 0; bx < NX; bx++) {
      if (blockRole(bx, by) !== 'suburb') continue;
      const r = blockRect(bx, by);
      fill(ground, r.x, r.y - SW, r.w, 1, GD.LAWN);
      fill(ground, r.x, r.y + r.h + SW - 1, r.w, 1, GD.LAWN);
      fill(ground, r.x - SW, r.y, 1, r.h, GD.LAWN);
      fill(ground, r.x + r.w + SW - 1, r.y, 1, r.h, GD.LAWN);
    }
}

export const inVRoad = (x: number) => { for (let i = 0; i <= NX; i++) if (x >= roadX(i) && x < roadX(i) + ROAD) return true; return false; };
export const inHRoad = (y: number) => { for (let j = 0; j <= NY; j++) if (y >= roadY(j) && y < roadY(j) + ROAD) return true; return false; };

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

/** Splits a region into rooms with walls between them; returns the leaf rects. */
function bsp(rng: Rng, f: Floor, w: number, r: Rect, depth: number, out: Rect[], splits: { v: boolean; p: number; r: Rect }[]) {
  const canV = r.w >= 6;
  const canH = r.h >= 6;
  if (depth <= 0 || (!canV && !canH)) { out.push(r); return; }
  const v = canV && canH ? (r.w === r.h ? rng.chance(0.5) : r.w > r.h) : canV;
  if (v) {
    const p = r.x + rng.int(2, r.w - 3);
    for (let y = r.y; y < r.y + r.h; y++) f.t[y * w + p] = FT.WALL;
    splits.push({ v, p, r });
    bsp(rng, f, w, { x: r.x, y: r.y, w: p - r.x, h: r.h }, depth - 1, out, splits);
    bsp(rng, f, w, { x: p + 1, y: r.y, w: r.x + r.w - 1 - p, h: r.h }, depth - 1, out, splits);
  } else {
    const p = r.y + rng.int(2, r.h - 3);
    for (let x = r.x; x < r.x + r.w; x++) f.t[p * w + x] = FT.WALL;
    splits.push({ v, p, r });
    bsp(rng, f, w, { x: r.x, y: r.y, w: r.w, h: p - r.y }, depth - 1, out, splits);
    bsp(rng, f, w, { x: r.x, y: p + 1, w: r.w, h: r.y + r.h - 1 - p }, depth - 1, out, splits);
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
function layFlats(rng: Rng, f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, kind: 'flat' | 'office', mkUnit: () => number) {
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
    const leaves: Rect[] = [];
    const splits: { v: boolean; p: number; r: Rect }[] = [];
    bsp(rng, f, w, r, 2, leaves, splits);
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
function layHouse(rng: Rng, f: Floor, w: number, h: number, c: number, level: number, multi: boolean, top: boolean, unit: number, garage: { x0: number; x1: number } | null = null) {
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
    bsp(rng, f, w, r, depth, leaves, splits);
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
}

function layWindows(f: Floor, w: number, h: number, level: number, biz: boolean, touchL: boolean, touchR: boolean) {
  const inner = (x: number, y: number) => {
    const v = f.t[y * w + x];
    if (v !== FT.FLOOR) return false;
    const ri = f.room[y * w + x];
    return ri >= 0 && f.rooms[ri].type !== 'storage' && f.rooms[ri].type !== 'garage';
  };
  const nearDoor = (x: number, y: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => f.t[(y + dy) * w + x + dx] === FT.DOOR);
  for (let x = 2; x < w - 2; x++) {
    if ((x + level) % 3 === 1 && inner(x, 1) && f.t[x] === FT.WALL) f.t[x] = FT.WIN;
    const fy = (h - 1) * w + x;
    if (f.t[fy] !== FT.WALL) continue;
    if (biz && level === 0) { if (inner(x, h - 2) && !nearDoor(x, h - 1)) f.t[fy] = FT.WIN; }
    else if ((x + level) % 3 === 1 && inner(x, h - 2) && !nearDoor(x, h - 1)) f.t[fy] = FT.WIN;
  }
  for (let y = 2; y < h - 2; y++) {
    if (!touchL && (y + level) % 3 === 1 && inner(1, y)) f.t[y * w] = FT.WIN;
    if (!touchR && (y + level) % 3 === 1 && inner(w - 2, y)) f.t[y * w + w - 1] = FT.WIN;
  }
}

function flipFloor(f: Floor, w: number, h: number): Floor {
  const t = new Uint8Array(w * h);
  const room = new Int16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { t[(h - 1 - y) * w + x] = f.t[y * w + x]; room[(h - 1 - y) * w + x] = f.room[y * w + x]; }
  return { t, room, rooms: f.rooms.map((r) => ({ ...r, y: h - r.y - r.h })), furn: [], solid: new Uint8Array(w * h) };
}

// ---- furniture ------------------------------------------------------------------------------------

const LISTS: Record<RoomType, string[]> = {
  living: ['sofa', 'tv', 'armchair', 'bookshelf', 'plant', 'lamp', 'rug*', 'coffee*'],
  bedroom: ['bed', 'nightstand', 'wardrobe', 'dresser', 'lamp'],
  kitchen: ['counter', 'stove', 'sink', 'fridge', 'table*'],
  bathroom: ['toilet', 'basin', 'shower', 'washer'],
  studio: ['bed', 'sofa', 'counter', 'stove', 'fridge', 'tv', 'table*'],
  office: ['desk', 'desk', 'bookshelf', 'plant', 'chair*'],
  hall: ['plant'],
  storage: ['boxes', 'boxes', 'pipes', 'boiler'],
  // Counter, stools and tables come from furnishHall first; these fill in round them.
  bar: ['piano', 'plant', 'plant'],
  shop: ['fridge', 'fridge', 'fridge', 'bookshelf', 'bookshelf*', 'bookshelf*', 'counter', 'counter'],
  laundry: ['washer', 'washer', 'washer', 'washer', 'washer', 'laundry', 'washer', 'washer', 'table*'],
  cafe: ['plant', 'plant'],
  restaurant: ['plant', 'plant', 'coats', 'aquarium'],
  diner: ['plant'],
  mall: ['plant', 'plant', 'plant'],
  market: [],
  station: ['plant'],
  reception: ['plant', 'plant'],
  ward: ['hbed', 'hbed', 'hbed', 'hbed', 'medcab', 'hbed', 'hbed'],
  precinct: [], // laid as a set by furnishHall
  cells: [], // laid by furnishCells
  interview: [], // laid by furnishInterview
  lobby: ['plant', 'plant'],
  courtroom: ['plant', 'plant'],
  wc: [], // laid by furnishWCs, not from the home set
  cell: [], // laid by furnishJailCells
  garage: [], // laid by furnishGarage
  tier: [],
  visit: ['plant'], // the booths come from furnishJailCells
};
/** Lab pieces the game's furniture set doesn't have, for the plain wall-placement in `furnish`. */
const LOCAL_DEFS: Record<string, { len: number; depth: number }> = { hbed: { len: 1, depth: 2 }, cot: { len: 2, depth: 1 }, medcab: { len: 1, depth: 1 } };

/**
 * The public buildings on deep lots: floors, and per floor the hall at the front and the two back rooms
 * either side of the service corridor (null: an ordinary floor of offices, `wards` turned into wards).
 */
interface DeepLevel { hall: RoomType; left: RoomType; right: RoomType }
const DEEP_SPEC: Partial<Record<Kind, { floors: [number, number]; levels: (DeepLevel | 'wards' | null)[] }>> = {
  mall: { floors: [2, 2], levels: [{ hall: 'mall', left: 'storage', right: 'storage' }, { hall: 'mall', left: 'storage', right: 'office' }] },
  market: { floors: [1, 1], levels: [{ hall: 'market', left: 'storage', right: 'storage' }] },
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

function furnish(rng: Rng, f: Floor, w: number, h: number) {
  const free = (x: number, y: number, ri: number) =>
    x >= 0 && y >= 0 && x < w && y < h && f.t[y * w + x] === FT.FLOOR && f.room[y * w + x] === ri && !f.solid[y * w + x];
  const nearOpening = (x: number, y: number) =>
    [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => { const v = f.t[(y + dy) * w + x + dx]; return v === FT.DOOR || v === FT.STAIRS; });
  const wallish = (x: number, y: number) => { const v = f.t[y * w + x]; return v === FT.WALL || v === FT.WIN; };

  f.rooms.forEach((r, ri) => {
    for (const raw of LISTS[r.type]) {
      const center = raw.endsWith('*');
      const kind = raw.replace('*', '');
      const def = FURNITURE[kind] ?? LOCAL_DEFS[kind];
      if (!def) continue;
      const L = def.len;
      const D = def.depth;
      const cands: Furn[] = [];
      if (center) {
        for (let y = r.y + 1; y + D <= r.y + r.h - 1; y++)
          for (let x = r.x + 1; x + L <= r.x + r.w - 1; x++) cands.push({ kind, x, y, w: L, h: D, side: 'N', blocks: kind !== 'rug' });
      } else {
        for (let x = r.x; x + L <= r.x + r.w; x++) {
          cands.push({ kind, x, y: r.y, w: L, h: D, side: 'N', blocks: true });
          cands.push({ kind, x, y: r.y + r.h - D, w: L, h: D, side: 'S', blocks: true });
        }
        for (let y = r.y; y + L <= r.y + r.h; y++) {
          cands.push({ kind, x: r.x, y, w: D, h: L, side: 'W', blocks: true });
          cands.push({ kind, x: r.x + r.w - D, y, w: D, h: L, side: 'E', blocks: true });
        }
      }
      for (const c of rng.shuffle(cands)) {
        let ok = true;
        for (let y = c.y; y < c.y + c.h && ok; y++)
          for (let x = c.x; x < c.x + c.w && ok; x++) if (!free(x, y, ri) || (c.blocks && nearOpening(x, y))) ok = false;
        if (!ok) continue;
        if (!center) {
          // Its back must be against a wall all along.
          for (let i = 0; i < (c.side === 'N' || c.side === 'S' ? c.w : c.h) && ok; i++) {
            const bx = c.side === 'W' ? c.x - 1 : c.side === 'E' ? c.x + c.w : c.x + i;
            const by = c.side === 'N' ? c.y - 1 : c.side === 'S' ? c.y + c.h : c.y + i;
            if (!wallish(bx, by)) ok = false;
          }
          if (!ok) continue;
        }
        if (!c.blocks) { f.furn.unshift(c); break; }
        for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) f.solid[y * w + x] = 1;
        if (!reachable(f, w, h)) {
          for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) f.solid[y * w + x] = 0;
          continue;
        }
        f.furn.push(c);
        break;
      }
    }
  });
}

/**
 * A bar or café hall is laid out as a set before anything else: the counter along the back wall with the
 * staff aisle behind it (open at one end), a stool in front of each counter tile, then tables of four
 * across the floor with aisles between. Built canonically (back wall on top) and mirrored for a
 * north-facing house. Each group goes in only if the room stays walkable.
 */
const HALL_SETS: RoomType[] = ['bar', 'cafe', 'restaurant', 'diner', 'mall', 'market', 'station', 'reception', 'precinct', 'lobby', 'courtroom'];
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
    first(...[r.w - 3, r.w - 4, r.w - 2].map((d) => () => group([one('coffee', d, 0, 'N')])));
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
      if (cw >= 3) put('steelwc', inner, y, 1, 1, 'N');
      for (let j = 0; j < ch; j++) put(j === ch - 1 ? 'bardoor' : 'bars', front, y + j, 1, 1, east ? 'E' : 'W', j !== ch - 1);
      y += ch + 1;
    }
  }
}

/**
 * The jail's cells: a cot along one side wall at the back, a steel toilet beside its head, the barred
 * front on the row by the tier with its door shut. Laid last: a cell is closed, and `furnish` wants every
 * room reachable.
 */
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
    put('steelwc', r.x + 1, back, 1, 1, tierAbove ? 'S' : 'N');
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
function furnishGarage(rng: Rng, f: Floor, w: number, front: 'N' | 'S') {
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
  const cars = r.w >= 7 ? [r.x + 1, r.x + 4] : [r.x + 1];
  for (const cx of cars) {
    f.furn.unshift({ kind: 'oilstain', x: cx, y: carY + 1, w: 2, h: 2, side: back, blocks: false });
    if (rng.chance(0.8)) put('gcar', cx, carY, 2, 4, front);
  }
  if (r.w < 7) for (let k = 0; k < 2; k++) put('bikes', r.x + 3 + k, carY + (front === 'S' ? 1 : 1), 1, 2, front === 'S' ? 'E' : 'W');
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
 * The same piece is not the same thing everywhere: a stove in a restaurant kitchen is a steel range, a
 * fridge in a shop a glass-door cooler, a desk in an office grey with a monitor and a phone. Homes keep
 * the game's own furniture; elsewhere each piece gets the look of its place. Only the look changes: the
 * kind stays, so seats and posts work as before.
 */
const COMMERCIAL_KITCHEN: Record<string, string> = { stove: 'range', sink: 'ssink', fridge: 'cfridge', counter: 'prep', table: 'prep' };
const WORKPLACE: Record<string, string> = { desk: 'odesk', bookshelf: 'filing', chair: 'ochair' };
const SHOPFLOOR: Record<string, string> = { fridge: 'cooler', bookshelf: 'gondola', counter: 'checkout' };
function restyle(f: Floor, w: number, kind: Kind) {
  if (kind === 'flat' || kind === 'house') return;
  for (const p of f.furn) {
    if (p.look) continue;
    const ri = f.room[p.y * w + p.x];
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

// ---- buildings --------------------------------------------------------------------------------------

/** `deep`: the whole depth of the block, street to street (a venue with its kitchen at the back). */
/** `c`: where the corridor goes (a house's hall), when the lot decides it; `garage`: a house's built-in garage. */
interface Lot extends Rect { front: 'N' | 'S'; touchL: boolean; touchR: boolean; bx: number; by: number; deep?: boolean; c?: number; garage?: { x0: number; x1: number } | null }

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
};
const ROOFS = ['#3a3842', '#403f48', '#36383f', '#433a38', '#3c3d38', '#3a3c46'];
/** Shingles: a house's pitched roof. */
const HOUSE_ROOFS = ['#4a3434', '#3a3e4c', '#4e4436', '#3a463c', '#46403e', '#3c3446'];

function makeBuilding(rng: Rng, city: City, lot: Lot, kind: Kind, id: number, num: { n: number }): Building {
  const { w, h } = lot;
  const spec = DEEP_SPEC[kind];
  const floors = spec ? rng.int(...spec.floors) : kind === 'flat' ? rng.int(2, 5) : kind === 'office' ? rng.int(3, 6)
    : kind === 'house' ? (rng.chance(0.6) ? 2 : 1) : kind === 'prison' ? 2 : rng.int(1, 3);
  // Deep lots: the corridor placed so the toilets' side is 5 wide (men's and women's side by side).
  const c = kind === 'prison' ? (w >> 1) - 1 : kind === 'house' ? lot.c ?? (rng.chance(0.5) ? 1 : w - 3)
    : lot.deep ? w - 9 : w >= 12 ? rng.int(5, w - 7) : 1;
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
  const biz = kind === 'shop' || kind === 'laundry' || isEatery(kind) || !!spec;
  const list: Floor[] = [];
  for (let level = 0; level < floors; level++) {
    let f = newFloor(w, h);
    const top = level === floors - 1;
    const lv = spec ? spec.levels[level] ?? null : null;
    const offices = kind === 'office' || (!!spec && !lv) || lv === 'wards';
    if (kind === 'house') layHouse(rng, f, w, h, c, level, multi, top, whole, lot.garage ?? null);
    else if (kind === 'prison') layJail(f, w, h, c, level, multi, top, whole);
    else if (lv && lv !== 'wards') layDeep(f, w, h, c, lv, multi, level, top, mk(level, 'biz'));
    else if (lot.deep && level === 0) layEatery(f, w, h, c, kind as RoomType, multi, mk(level, 'biz'));
    else if (biz && level === 0) layBiz(f, w, h, c, kind as RoomType, multi, mk(level, 'biz'));
    else layFlats(rng, f, w, h, c, level, multi, top, offices ? 'office' : 'flat', mk(level, offices ? 'office' : 'flat'));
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
    layWindows(f, w, h, level, biz && level === 0, lot.touchL, lot.touchR);
    if (lot.front === 'N') f = flipFloor(f, w, h);
    const hall = f.rooms.find((r) => r.y > 0 && HALL_SETS.includes(r.type));
    if (hall && (lot.deep || level === 0)) furnishHall(rng, f, w, h, lot.front, hall.type, level > 0);
    furnishWCs(f, w, h);
    furnishCells(f, w, h);
    furnishInterview(f, w, h);
    if (level === 0 && (kind === 'restaurant' || kind === 'diner')) furnishCommercialKitchen(f, w, h);
    furnish(rng, f, w, h);
    if (kind === 'prison') furnishJailCells(f, w);
    if (kind === 'house' && level === 0 && lot.garage) furnishGarage(rng, f, w, lot.front);
    restyle(f, w, kind);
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
  const name = kind === 'bar' ? `бар ${barName}` : kind === 'shop' ? 'магазин «24/7»' : kind === 'laundry' ? 'прачечная' : kind === 'cafe' ? 'кафе «Утро»'
    : kind === 'restaurant' ? 'ресторан «Гавань»' : kind === 'diner' ? 'закусочная «Ночная смена»'
    : kind === 'mall' ? 'торговый центр «Пассаж»' : kind === 'market' ? 'крытый рынок' : kind === 'bus' ? 'автостанция'
    : kind === 'hospital' ? 'городская больница' : kind === 'police' ? 'полицейский участок' : kind === 'court' ? 'здание суда'
    : kind === 'prison' ? 'окружная тюрьма' : kind === 'office' ? `офисы ${COMPANIES[city.buildings.filter((x) => x.kind === 'office').length % COMPANIES.length]}` : address;
  return {
    id, x: lot.x, y: lot.y, w, h, front: lot.front, kind, floors: list,
    door: { x: lot.x + doorLocal.x, y: lot.y + doorLocal.y }, stairs, name, address,
    stair: multi ? (lot.front === 'S'
      ? { a: c, b: c + 1, land: 1, rows: Array.from({ length: STAIR_ROWS }, (_, i) => 2 + i) }
      : { a: c, b: c + 1, land: h - 2, rows: Array.from({ length: STAIR_ROWS }, (_, i) => h - 3 - i) }) : null,
    sign: kind === 'bar' && barName !== BARS[0] ? { text: 'PUB', color: '#ff7a3a' } : SIGNS[kind] ?? null,
    roof: rng.pick(kind === 'house' ? HOUSE_ROOFS : ROOFS),
    open: kind === 'bar' ? [18 * 3600, 26.5 * 3600] : kind === 'shop' ? [0, 48 * 3600] : kind === 'laundry' ? [7 * 3600, 23 * 3600] : kind === 'cafe' ? [7 * 3600, 21 * 3600]
      : kind === 'restaurant' ? [18 * 3600, 24 * 3600] : kind === 'diner' ? [0, 48 * 3600]
      : kind === 'mall' ? [10 * 3600, 22 * 3600] : kind === 'market' ? [29 * 3600, 43 * 3600] : kind === 'court' ? [9 * 3600, 18 * 3600]
      : kind === 'bus' || kind === 'hospital' || kind === 'police' || kind === 'prison' ? [0, 48 * 3600] : null,
    units,
    garage: kind === 'house' ? lot.garage ?? null : null,
  };
}

function lotsOfRow(rng: Rng, x0: number, x1: number, y: number, h: number, front: 'N' | 'S', bx: number, by: number, out: Lot[], ground: Uint8Array) {
  let x = x0;
  let prevTouch = false;
  while (x1 - x >= 9) {
    const rest = x1 - x;
    const w = rest <= 16 ? rest : rng.int(9, Math.min(14, rest - 9));
    const gap = x + w < x1 && x1 - (x + w) >= 11 && rng.chance(0.3);
    out.push({ x, y, w, h, front, touchL: prevTouch, touchR: x + w < x1 && !gap, bx, by });
    x += w;
    prevTouch = !gap;
    if (gap) { fill(ground, x, y, 2, h, GD.YARD); x += 2; }
  }
}

// ---- the city -------------------------------------------------------------------------------------

export function generateCity(seed: number): City {
  deskTaken.clear(); seatCache.clear(); spotCache.clear(); postTaken.clear();
  const rng = new Rng(seed);
  const ground = new Uint8Array(MW * MH);
  layGround(ground);
  const city: City = {
    seed, ground, bidx: new Int16Array(MW * MH).fill(-1), buildings: [], units: [], outer: [], lamps: [], trees: [], benches: [],
    parked: [], dealer: null, puddles: [], decor: [], fences: [], walls: [], cams: [], people: [], exits: [], streetsH: STREETS_H, streetsV: STREETS_V,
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

  // The old town: a park, and on every other block a public building on a deep lot at one end (one
  // block gets one at each end), houses of flats and offices along both streets.
  const town: number[] = [];
  for (let by = 0; by < NY; by++) for (let bx = 0; bx < NX; bx++) if (blockRole(bx, by) === 'town') town.push(by * NX + bx);
  const parkBlock = rng.pick(town);
  const lots: Lot[] = [];
  const deepLots: Lot[] = [];
  const venues: Kind[] = rng.shuffle<Kind>(['bar', 'restaurant', 'diner', 'mall', 'market', 'bus', 'hospital']);
  const blocks = rng.shuffle(town.filter((i) => i !== parkBlock));
  const ends = new Map<number, ('L' | 'R')[]>();
  blocks.forEach((bi, k) => ends.set(bi, k === 0 ? ['L', 'R'] : [rng.chance(0.5) ? 'L' : 'R']));
  for (const bi of town) {
    const bx = bi % NX;
    const by = (bi - bx) / NX;
    const r = blockRect(bx, by);
    if (bi === parkBlock) { layPark(rng.fork('park'), city, r); continue; }
    const dN = rng.int(11, 13);
    const dS = rng.int(11, 13);
    let x0 = r.x;
    let x1 = r.x + r.w;
    const mine = ends.get(bi) ?? [];
    for (const end of mine) {
      if (deepLots.length >= venues.length) break;
      const dw = mine.length > 1 ? 15 : 16;
      const left = end === 'L';
      const lx = left ? r.x : r.x + r.w - dw;
      // As deep as the venues were planned for; the yard behind.
      const front: 'N' | 'S' = rng.chance(0.5) ? 'S' : 'N';
      const dh = Math.min(r.h, 24);
      deepLots.push({ x: lx, y: front === 'S' ? r.y + r.h - dh : r.y, w: dw, h: dh, front, touchL: !left, touchR: left || mine.length > 1, bx, by, deep: true });
      if (left) x0 += dw; else x1 -= dw;
    }
    if (x1 - x0 < 9 && x1 > x0) fill(ground, x0, r.y, x1 - x0, r.h, GD.YARD);
    lotsOfRow(rng, x0, x1, r.y, dN, 'N', bx, by, lots, ground);
    lotsOfRow(rng, x0, x1, r.y + r.h - dS, dS, 'S', bx, by, lots, ground);
  }
  // The civic blocks and the suburb: their buildings are what they are.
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
      else if (role === 'green') layPark(brng, city, r);
    }
  const order = rng.shuffle(lots.map((_, i) => i));
  const kinds = new Map<number, Kind | 'lot'>();
  const forced: (Kind | 'lot')[] = ['shop', 'laundry', 'cafe', 'lot', 'office', 'office', 'office', 'lot'];
  order.forEach((li, k) => kinds.set(li, forced[k] ?? (rng.chance(0.85) ? 'flat' : 'office')));
  deepLots.forEach((lot, i) => { lots.push(lot); kinds.set(lots.length - 1, venues[i]); });
  for (const { lot, kind } of fixed) { lots.push(lot); kinds.set(lots.length - 1, kind); }
  const num = { n: 0 };
  const dealerLi = [...kinds].filter(([, k]) => k === 'lot').map(([li]) => li).sort((a, b) => lots[b].w - lots[a].w || a - b)[0] ?? -1;
  lots.forEach((lot, li) => {
    const kind = kinds.get(li)!;
    if (kind === 'lot') {
      fill(ground, lot.x, lot.y, lot.w, lot.h, GD.LOT);
      // The widest open lot sells used cars (its draws are still made, so the rest of the city stays as it was).
      const sale = li === dealerLi;
      if (sale) city.dealer = { x: lot.x, y: lot.y, w: lot.w, h: lot.h, front: lot.front, cars: [], booth: { x: 0, y: 0, w: 0, h: 0 } };
      for (let x = lot.x + 1; x + 2 <= lot.x + lot.w - 1; x += 3)
        if (rng.chance(0.6)) {
          const color = rng.pick(CAR_COLORS);
          if (!sale) city.parked.push({ x: (x + 1) * T, y: (lot.front === 'N' ? lot.y + 2.5 : lot.y + lot.h - 2.5) * T, horiz: false, color, model: parkedModel(x, lot.y) });
        }
      if (sale) layDealer(city, city.dealer!);
      return;
    }
    const b = makeBuilding(rng.fork(`b${li}`), city, lot, kind, city.buildings.length, num);
    city.buildings.push(b);
    fill(ground, b.x, b.y, b.w, b.h, GD.BLD);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) city.bidx[at(x, y)] = b.id;
  });

  dressStreets(rng.fork('streets'), city);
  // A dream car in the street wears its own loud colours, not the street's.
  for (const p of city.parked) { const pal = p.model && !p.live ? MODELS[p.model].colors : undefined; if (pal) p.color = pal[Math.floor(p.x + p.y) % pal.length]; }
  placeCams(rng.fork('cams'), city);
  for (let x = 0; x < MW; x++) for (const y of [0, MH - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  for (let y = 0; y < MH; y++) for (const x of [0, MW - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  populate(rng.fork('people'), city);
  return city;
}

type Fixed = { lot: Lot; kind: Kind }[];
/** People's own cars: not a cab. */
const OWN_CARS = CAR_COLORS.filter((c) => c !== '#c8a030');

/** The police station at one end of its block, its car park beside it: patrol cars in the bays, some officers' own. */
function layPoliceBlock(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const front: 'N' | 'S' = rng.chance(0.5) ? 'S' : 'N';
  const left = rng.chance(0.5);
  const w = 16, h = 24;
  out.push({ lot: { x: left ? r.x : r.x + r.w - w, y: front === 'S' ? r.y + r.h - h : r.y, w, h, front, touchL: false, touchR: false, bx, by, deep: true }, kind: 'police' });
  const x0 = left ? r.x + w + 1 : r.x + 1;
  const x1 = left ? r.x + r.w - 1 : r.x + r.w - w - 1;
  for (const row of [r.y + 2.5, r.y + r.h / 2, r.y + r.h - 2.5])
    for (let x = Math.ceil(x0 / 3) * 3; x + 3 <= x1; x += 3)
      if (rng.chance(0.75)) { const cop = rng.chance(0.7); city.parked.push({ x: (x + 1.5) * T, y: row * T, horiz: false, color: cop ? POLICE_CAR : rng.pick(OWN_CARS), model: cop ? 'police' : parkedModel(x, row) }); }
}

/** The courthouse set back from the street behind its square: flags, benches, lamps; lawns and trees either side. */
function layCourtBlock(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const front: 'N' | 'S' = rng.chance(0.5) ? 'S' : 'N';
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
  const front: 'N' | 'S' = rng.chance(0.5) ? 'S' : 'N';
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
function laySuburb(rng: Rng, city: City, r: Rect, bx: number, by: number, out: Fixed) {
  const g = city.ground;
  const LD = r.h >> 1;
  const HH = 12;
  const fence = (x0: number, y0: number, x1: number, y1: number, kind: 'wood' | 'picket' = 'wood') => city.fences.push({ x0: x0 * T, y0: y0 * T, x1: x1 * T, y1: y1 * T, kind });
  fence(r.x, r.y + LD, r.x + r.w, r.y + LD);
  for (const front of ['N', 'S'] as const) {
    const y0 = front === 'N' ? r.y : r.y + LD;
    const lawn = 3;
    const hy = front === 'N' ? y0 + lawn : y0 + LD - lawn - HH;
    const strip = front === 'N' ? r.y - SW : r.y + r.h + SW - 1;
    const edgeY = front === 'N' ? y0 : y0 + LD;
    const back0 = front === 'N' ? hy + HH : y0;
    const backH = front === 'N' ? y0 + LD - back0 : hy - y0;
    const backLine = front === 'N' ? hy + HH : hy;
    const lx = r.x;
    const LW = r.w;
    const driveLeft = rng.chance(0.5);
    const hw = rng.int(20, 23);
    const hx = driveLeft ? lx + 4 : lx + LW - 4 - hw;
    // The hall from the front door to the stairs, off the middle (rooms either side).
    const c = rng.int(Math.floor(hw * 0.35), Math.floor(hw * 0.55));
    // Half the houses have the garage built in on the driveway's side, the drive running up to its door.
    const garage = rng.chance(0.55) ? garageCols(hw, c, driveLeft ? 'L' : 'R') : null;
    out.push({ lot: { x: hx, y: hy, w: hw, h: HH, front, touchL: false, touchR: false, bx, by, c, garage }, kind: 'house' });
    const dx = garage ? hx + garage.x0 : driveLeft ? lx + 1 : lx + LW - 3;
    const dw = garage ? garage.x1 - garage.x0 + 1 : 2;
    const dy0 = front === 'N' ? y0 : garage ? hy + HH : hy;
    const dy1 = front === 'N' ? (garage ? hy : hy + HH) : y0 + LD;
    fill(g, dx, dy0, dw, dy1 - dy0, GD.DRIVE);
    fill(g, dx, strip, dw, 1, GD.DRIVE);
    const doorX = hx + c + 1;
    fill(g, doorX, front === 'N' ? y0 : hy + HH, 1, lawn, GD.DRIVE);
    fill(g, doorX, strip, 1, 1, GD.DRIVE);
    if (!garage) {
      if (rng.chance(0.75)) city.parked.push({ x: (dx + 1) * T, y: (front === 'N' ? y0 + 5.5 : y0 + LD - 5.5) * T, horiz: false, color: rng.pick(OWN_CARS) });
      if (rng.chance(0.3)) city.parked.push({ x: (dx + 1) * T, y: (front === 'N' ? y0 + 10.5 : y0 + LD - 10.5) * T, horiz: false, color: rng.pick(OWN_CARS) });
    }
    city.decor.push({ x: (driveLeft ? dx + dw : dx - 1) * T + T / 2, y: (front === 'N' ? y0 : y0 + LD - 1) * T + T / 2, kind: 'mailbox' });
    // The back garden: the block's sides, and across the side yards at the back of the house (a gate over the drive).
    fence(lx, back0, lx, back0 + backH);
    fence(lx + LW, back0, lx + LW, back0 + backH);
    fence(lx, backLine, hx, backLine);
    fence(hx + hw, backLine, lx + LW, backLine);
    if (rng.chance(0.35)) {
      const gaps = [[dx, dx + dw], [doorX, doorX + 1]].sort((a, b) => a[0] - b[0]);
      let x = lx;
      for (const [a, b] of gaps) { if (a > x) fence(x, edgeY, a, edgeY, 'picket'); x = Math.max(x, b); }
      if (x < lx + LW) fence(x, edgeY, lx + LW, edgeY, 'picket');
    }
    // Trees on the front lawn either side of the path, one or two in the back garden.
    const ty = (front === 'N' ? y0 + 1.5 : y0 + LD - 1.5) * T;
    for (const tx of [hx + 2, hx + hw - 3]) if (Math.abs(tx - doorX) > 2 && !(tx >= dx - 1 && tx <= dx + dw) && rng.chance(0.6)) city.trees.push({ x: tx * T + T / 2, y: ty, r: rng.int(9, 12) });
    for (let k = rng.int(1, 2); k > 0; k--) {
      let bt = lx + rng.int(4, LW - 4);
      if (bt >= dx - 1 && bt <= dx + 2) bt = driveLeft ? lx + LW - 4 : lx + 4;
      city.trees.push({ x: bt * T, y: (back0 + backH / 2) * T, r: rng.int(10, 14) });
    }
  }
  const kerb = (x: number, y: number, i: number) => { if (g[at(x, y)] === GD.LAWN && i % 6 === 3) city.trees.push({ x: x * T + T / 2, y: y * T + T / 2, r: rng.int(8, 11) }); };
  for (let i = 0; i < r.w; i++) { kerb(r.x + i, r.y - SW, i); kerb(r.x + i, r.y + r.h + SW - 1, i); }
  for (let i = 0; i < r.h; i++) { kerb(r.x - SW, r.y + i, i); kerb(r.x + r.w + SW - 1, r.y + i, i); }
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
      if ((up || down) && x % 9 === 4) {
        const r = rng.next();
        city.lamps.push({ x: x * T + T / 2, y: up ? y * T + 2 : y * T + T - 2, mode: r < 0.04 ? 'dead' : r < 0.08 ? 'flicker' : 'ok' });
      } else if ((left || right) && y % 9 === 4) {
        const r = rng.next();
        city.lamps.push({ x: left ? x * T + 2 : x * T + T - 2, y: y * T + T / 2, mode: r < 0.04 ? 'dead' : r < 0.08 ? 'flicker' : 'ok' });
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
  // Parked cars along the kerbs — never across a driveway: the kerb beside the bay, a tile either side, has no drive on it.
  const drive = (x: number, y: number) => x >= 0 && y >= 0 && x < MW && y < MH && g[at(x, y)] === GD.DRIVE;
  for (let i = 0; i <= NX; i++)
    for (const dx of [0, ROAD - 2])
      for (let y = 0; y < MH - 4; y += 5) {
        const x = roadX(i) + dx;
        const kx = dx === 0 ? x - 1 : x + 2;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x, y + k)] !== GD.PARK) ok = false;
        for (let k = -1; k <= 4; k++) if (drive(kx, y + k)) ok = false;
        // Right-hand traffic: the west strip is the southbound side, the east one northbound.
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 1) * T, y: (y + 2) * T, horiz: false, color: rng.pick(CAR_COLORS), model: parkedModel(x, y), a: dx === 0 ? Math.PI / 2 : -Math.PI / 2 });
      }
  for (let j = 0; j <= NY; j++)
    for (const dy of [0, ROAD - 2])
      for (let x = 0; x < MW - 4; x += 5) {
        const y = roadY(j) + dy;
        const ky = dy === 0 ? y - 1 : y + 2;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x + k, y)] !== GD.PARK) ok = false;
        for (let k = -1; k <= 4; k++) if (drive(x + k, ky)) ok = false;
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 2) * T, y: (y + 1) * T, horiz: true, color: rng.pick(CAR_COLORS), model: parkedModel(x, y), a: dy === 0 ? Math.PI : 0 });
      }
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) city.decor.push({ x: (roadX(i) + ROAD / 2) * T, y: (roadY(j) + ROAD / 2) * T, kind: 'manhole' });
  for (let k = 0; k < 160; k++) {
    const x = rng.int(0, MW - 1);
    const y = rng.int(0, MH - 1);
    const v = g[at(x, y)];
    if (v !== GD.ROAD && v !== GD.WALK && v !== GD.YARD && v !== GD.PARK && v !== GD.INTER && v !== GD.DRIVE) continue;
    city.puddles.push({ x: x * T + rng.int(0, T), y: y * T + rng.int(0, T), rx: rng.int(5, 16), ry: rng.int(3, 7) });
  }
}

// ---- cameras --------------------------------------------------------------------------------------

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
  bar: ['counter', 'table'], cafe: ['counter', 'table'], shop: ['fridge', 'bookshelf', 'counter'], laundry: ['washer', 'laundry', 'table'],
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
  const beds = of('bed').flatMap((p) => {
    const two = p.side === 'N' || p.side === 'S' ? [p.x, p.x + p.w - 1].map((x) => ({ x, y: p.y + p.h / 2 - 0.5 })) : [p.y, p.y + p.h - 1].map((y) => ({ x: p.x + p.w / 2 - 0.5, y }));
    return two.map((q) => ({ ...q, f: p.f, pose: 'lie' as const, side: p.side, span: p.side === 'N' || p.side === 'S' ? p.h : p.w }));
  });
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
    sleep: pick(beds, of('sofa').map((p): Spot => {
      // Along the sofa, head at one arm: a sofa on a north or south wall runs east–west.
      const across = p.side === 'N' || p.side === 'S';
      return { ...center(p), pose: 'lie', side: across ? 'W' : 'N', span: across ? p.w : p.h };
    }), anyFree),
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

/** At work at `t` (window time): inside one of tonight's shifts. */
export function onShift(p: Person, t: number): boolean {
  return !!p.job && shiftsTonight(p.job).some(([a, b]) => t >= a && t < b);
}

/** The face as seen at `t`: in work clothes during the shift, else in his own. */
export function faceAt(p: Person, t: number): Genome {
  return p.work && onShift(p, t) ? { ...p.genome, ...p.work } : p.genome;
}

/**
 * The figure as seen at `t`, matching faceAt: on shift the coat is the uniform's colour, a patrolman wears
 * his cap and a cook the white toque (round from above); no hat or hood of his own over a uniform.
 */
export function lookAt(p: Person, t: number): Person {
  if (!p.work || !onShift(p, t)) return p;
  const { uniform, cap } = p.work;
  const hat = !cap ? null : uniform === 'police' ? 'cap' as const : 'hat' as const;
  return {
    ...p, coat: uniformColour(uniform, p.genome.cloth), coatName: uniformNoun(uniform),
    hat, hatColor: uniform === 'police' ? '#1c2640' : '#ece8de', capName: !cap ? undefined : uniform === 'police' ? 'фуражка' : 'поварской колпак',
  };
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

function newPerson(rng: Rng, city: City, resident: boolean, want: { sex?: 'm' | 'f'; age?: number; last?: string } = {}): Person {
  const sex = want.sex ?? (rng.chance(0.5) ? 'm' : 'f');
  const age = want.age ?? rng.int(18, 84);
  const band = age < 36 ? 0 : age < 61 ? 1 : 2;
  const id = city.people.length;
  const genome: Genome = { ...makeGenome(`city${city.seed}-${id}`, { sex, age: band }), clothes: 'coat' };
  const um = rng.chance(UMBRELLA_CHANCE) ? rng.pick(UMBRELLAS) : null;
  const hatR = rng.next();
  const hat = um ? (hatR < 0.12 ? 'hat' : null) : hatR < 0.3 ? 'hood' : hatR < 0.42 ? 'hat' : hatR < 0.52 ? 'cap' : null;
  const coat = FACE_PALETTES.CLOTH[genome.cloth];
  return {
    id,
    name: `${rng.pick(sex === 'm' ? MALE : FEMALE)} ${want.last ?? rng.pick(LAST)}`,
    sex, age, genome,
    height: sex === 'm' ? rng.int(165, 196) : rng.int(154, 182),
    coat, coatName: COAT_NAMES[genome.cloth] ?? 'пальто',
    hair: FACE_PALETTES.HAIR[genome.hairColor].c[1],
    skin: FACE_PALETTES.SKIN[genome.skin][1],
    bald: genome.hair === 'bald',
    hat, hatColor: hat === 'hood' ? coat : rng.pick(['#2a2420', '#1c1c22', '#3a3026', '#4a2a2a']),
    umbrella: um?.[0] ?? null, umbrellaName: um?.[1] ?? '',
    status: 'работает', job: null, work: null, resident, home: null, links: [], habits: [], dog: false,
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

const he = (p: Person, m: string, f: string) => (p.sex === 'm' ? m : f);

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
  const parkPts: Pt[] = [];
  for (let i = 0; i < MW * MH; i++) if (city.ground[i] === GD.YARD) {
    const x = i % MW, y = (i - x) / MW;
    if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => city.ground[at(x + dx, y + dy)] === GD.GRASS)) parkPts.push({ x, y });
  }
  const edge = (what = 'вне района'): Place => { const e = rng.pick(city.exits); return { k: 'edge', x: e.x, y: e.y, what }; };
  const inBiz = (b: Building, what: string, ok: (r: Room) => boolean = (r) => r.type === b.kind) => ({ ...spotIn(rng, city, b, 0, ok), what });
  const smokeSpot = (b: Building): Place => ({ k: 'out', x: b.door.x + 0.5 + (rng.chance(0.5) ? -1.2 : 1.6), y: b.front === 'S' ? b.door.y + 1.4 : b.door.y - 0.4, what: `курит у входа: ${b.name}`, act: 'smoke' });
  const people = city.people;

  // 1. Households.
  for (const u of city.units) {
    if (u.kind !== 'flat' && u.kind !== 'house') continue;
    // A house is more often a family's, seldom empty.
    const r0 = rng.next();
    const r = u.kind !== 'house' ? r0 : r0 < 0.05 ? 0 : r0 < 0.2 ? 0.3 : r0 < 0.55 ? 0.6 : 0.9;
    if (r < 0.14) continue;
    const last = rng.pick(LAST);
    const members: Person[] = [];
    const add = (want: Parameters<typeof newPerson>[3]) => { const p = newPerson(rng, city, true, want); p.home = u.id; u.residents.push(p.id); people.push(p); members.push(p); return p; };
    if (r < 0.52) add({});
    else if (r < 0.82) {
      const a = add({ age: rng.int(23, 80), last });
      const married = rng.chance(0.7);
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
    for (let k = 0; k < 3; k++) slot('полицейский', 'полицейская', police.name, police.id, hm(19), hm(31));
  }
  if (court) slot('охранник', 'охранница', court.name, court.id, hm(20), hm(32));
  const jail = one('prison');
  if (jail) {
    slot('дежурный', 'дежурная', jail.name, jail.id, hm(19), hm(31));
    for (let k = 0; k < 3; k++) slot('надзиратель', 'надзирательница', jail.name, jail.id, hm(19), hm(31));
  }
  for (const o of offices) {
    const titles: [string, string][] = [['менеджер', 'менеджер'], ['юрист', 'юрист'], ['аналитик', 'аналитик'], ['секретарь', 'секретарь'], ['бухгалтер', 'бухгалтер']];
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

  // 4. Tonight, person by person.
  const bartenders = (bar: Building) => people.filter((q) => q.job?.b === bar.id);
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
    if (b.kind === 'laundry') return postAt(rng, city, b, ['table', 'laundry'], what, { floors: [0], ok: room('laundry'), act: 'work' });
    if (b.kind === 'shop') return postAt(rng, city, b, ['counter'], what, { floors: [0], ok: room('shop'), act: 'serve' });
    return inBiz(b, `на работе: ${b.name}`);
  };

  for (const p of people) {
    if (!p.resident && !p.job) continue;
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

    /** At home from `a` to `b`, one pastime after another, then bed. */
    const homeBlock = (a: number, b: number, arrived: boolean) => {
      let t = a;
      let ate = t > hm(21, 30);
      let lastAct: Act | null = null;
      if (arrived && t >= p.sleepAt) { stays.push({ place: atHome('bath'), until: t + rng.int(8, 20) * 60 }); t += 15 * 60; }
      while (t < b - 60) {
        if (t >= p.sleepAt) { stays.push({ place: atHome('sleep', slotInFamily), until: b }); return; }
        let act: Act;
        if (!ate) { act = rng.chance(0.5) ? 'cook' : 'eat'; ate = true; }
        else if (t > p.sleepAt - 40 * 60 && lastAct !== 'bath' && rng.chance(0.6)) act = 'bath';
        else { const opts = p.habits.filter((h) => h !== lastAct); act = opts.length ? (rng.chance(0.65) ? opts[0] : rng.pick(opts)) : 'tv'; }
        const dur = act === 'bath' ? rng.int(10, 30) : act === 'cook' || act === 'eat' ? rng.int(20, 40) : rng.int(25, 100);
        const end = Math.min(t + dur * 60, b, act === 'bath' ? b : Math.max(p.sleepAt, t + 600));
        stays.push({ place: atHome(act, slotInFamily), until: end });
        lastAct = act;
        t = end;
        // Now and then, a few minutes in the bathroom between things.
        if (t < b - 600 && t < p.sleepAt - 300 && act !== 'bath' && rng.chance(0.22)) {
          const e = t + rng.int(3, 8) * 60;
          stays.push({ place: atHome('toilet'), until: e });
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
        if (p.age < 62 && p.age >= 21 && rng.chance(0.22) && bars.length) {
          const bar = rng.pick(bars);
          const staff = bartenders(bar);
          if (staff.length) link(p, rng.pick(staff), he(staff[0], 'бармен', 'барменша') + `, ${bar.name}`, he(p, 'постоянный клиент', 'постоянная клиентка'));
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
  }

  // 4b. Those who spend the whole night in one place: patients in the wards, detainees in the cells.
  const lodged = (b: Building | undefined, n: number, kinds: string[], what: string, age: [number, number], pose: 'lie' | 'sit', sex?: 'm' | 'f') => {
    if (!b) return;
    for (let k = 0; k < n; k++) {
      const p = newPerson(rng, city, false, { age: rng.int(...age), sex });
      p.habits = habitsOf(rng, p);
      const place = postAt(rng, city, b, kinds, what, { pose: 'lie' });
      if (pose === 'sit') place.pose = 'sit';
      p.stays = [{ place, until: Infinity }];
      people.push(p);
    }
  };
  lodged(hospital, rng.int(5, 9), ['hbed'], `пациент: ${hospital?.name ?? ''}`, [24, 88], 'lie');
  lodged(police, rng.int(1, 3), ['cot'], `задержан: ${police?.name ?? ''}`, [19, 50], 'lie');
  // The jail is a men's jail; most cells taken, one to a cell.
  const cots = jail ? jail.floors.reduce((n, f) => n + f.furn.filter((q) => q.kind === 'cot').length, 0) : 0;
  lodged(jail, Math.floor(cots * (0.6 + rng.next() * 0.25)), ['cot'], `заключённый: ${jail?.name ?? ''}`, [19, 62], 'lie', 'm');

  // 5. Passers-by: people from elsewhere crossing the district, some stop at the shop or a bar.
  let t = T0;
  while (t < TEND) {
    const hour = (t / 3600) % 24;
    const mean = hour >= 20 && hour < 23 ? 3 : hour >= 23 || hour < 1 ? 6 : hour < 5 ? 25 : 10;
    t += -Math.log(1 - rng.next()) * mean;
    const p = newPerson(rng, city, false);
    people.push(p);
    if (p.age >= 67) p.status = 'пенсионер'; else giveOutside(p);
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

  // Work clothes, once every job is given (passers-by included). Worn on shift only: see faceAt, lookAt.
  for (const p of people) p.work = p.job ? uniformFor(p.job.title) : null;
}

/**
 * Lab (dev only): a generated city district — streets, blocks, buildings with floors, flats and rooms,
 * residents with a night's schedule. Seeded: same seed, same city, same night.
 */
import { Rng } from '../../src/core/rng';
import type { Side } from '../../src/core/types';
import { FURNITURE } from '../../src/data/furniture';
import { FACE_PALETTES, makeGenome, type Genome } from '../../src/render/faceGen';

export const T = 12;
export const ROAD = 8;
export const SW = 3;
export const BW = 30;
export const BH = 24;
export const NX = 3;
export const NY = 3;
/** The strip of neighbouring blocks shown around the district (not enterable). */
export const O = 7;
export const PX = ROAD + 2 * SW + BW;
export const PY = ROAD + 2 * SW + BH;
export const MW = 2 * O + NX * PX + ROAD;
export const MH = 2 * O + NY * PY + ROAD;
export const roadX = (i: number) => O + i * PX;
export const roadY = (j: number) => O + j * PY;

export const GD = { ROAD: 0, PARK: 1, WALK: 2, CROSS: 3, YARD: 4, GRASS: 5, LOT: 6, BLD: 7, INTER: 8, OUTER: 9 } as const;
export const FT = { VOID: 0, WALL: 1, FLOOR: 2, DOOR: 3, WIN: 4, STAIRS: 5 } as const;

/** Night window: 20:00 → 06:00 next day, in game seconds since midnight. */
export const T0 = 20 * 3600;
export const TEND = 30 * 3600;
/** Walking speed, tiles per game second. */
export const SPEED = 1.1;

export type Kind = 'flat' | 'office' | 'bar' | 'shop' | 'laundry' | 'cafe';
export type RoomType =
  | 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'studio' | 'office' | 'hall' | 'storage'
  | 'bar' | 'shop' | 'laundry' | 'cafe';

export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Room extends Rect { type: RoomType; unit: number }
export interface Furn extends Rect { kind: string; side: Side; blocks: boolean }
export interface Floor { t: Uint8Array; room: Int16Array; rooms: Room[]; furn: Furn[]; solid: Uint8Array }
export interface Unit { id: number; b: number; floor: number; label: string; kind: 'flat' | 'office' | 'biz'; residents: number[] }
export interface Building extends Rect {
  id: number;
  front: 'N' | 'S';
  kind: Kind;
  floors: Floor[];
  /** Global tile of the front door. */
  door: Pt;
  /** Local tiles of the stairs (same on every floor). */
  stairs: Pt[];
  name: string;
  address: string;
  sign: { text: string; color: string } | null;
  roof: string;
  open: [number, number] | null;
  units: number[];
}
export interface Cam { id: number; b: number; x: number; y: number; dir: number; fov: number; range: number; name: string; poly: Pt[] }

export type Act = 'tv' | 'pc' | 'read' | 'cook' | 'eat' | 'bath' | 'sleep' | 'phone' | 'music' | 'chores';
export const ACT_TEXT: Record<Act, string> = {
  tv: 'смотрит телевизор', pc: 'за компьютером', read: 'читает', cook: 'готовит', eat: 'ужинает', bath: 'в ванной',
  sleep: 'спит', phone: 'говорит по телефону', music: 'слушает музыку', chores: 'занят по дому',
};

export type Place =
  | { k: 'in'; b: number; f: number; x: number; y: number; unit: number; what: string; act?: Act; pose?: 'sit' | 'lie'; side?: Side }
  | { k: 'out'; x: number; y: number; what: string }
  | { k: 'edge'; x: number; y: number; what: string };
export interface Stay { place: Place; until: number }
export type Seg =
  | { k: 'stay'; place: Place; t0: number; t1: number }
  | { k: 'walk'; path: Int32Array; t0: number; t1: number };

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
  status: Status;
  job: Job | null;
  resident: boolean;
  home: number | null;
  links: Link[];
  /** What he does at home of an evening, most liked first. */
  habits: Act[];
  dog: boolean;
  sleepAt: number;
  stays: Stay[];
  segs: Seg[] | null;
  /** Before this time he is off the map: no need to work out his walks yet. */
  appears: number;
  ox: number;
  oy: number;
}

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
  parked: (Pt & { horiz: boolean; color: string })[];
  puddles: (Pt & { rx: number; ry: number })[];
  decor: (Pt & { kind: 'hydrant' | 'bin' | 'dumpster' | 'manhole' | 'drain' })[];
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
const STREETS_H = ['Портовая', 'Кленовая', 'Мельничная', 'Северная'];
const STREETS_V = ['Каштановая', 'Литейная', 'Часовая', 'Озёрная'];
const BARS = ['«Якорь»', '«Синяя сова»', '«Полночь»'];

/** Names for the face generator's clothes colours (same order): the coat in the street is the one in the portrait. */
const COAT_NAMES = ['синее пальто', 'бордовое пальто', 'зелёное пальто', 'серо-бежевое пальто', 'чёрное пальто', 'лиловое пальто', 'коричневое пальто', 'серое пальто', 'винное пальто'];
const COMPANIES = ['«Норд Логистик»', '«Харт и Вос»', '«Атлас Страхование»', '«Меридиан Консалт»', '«Сигма Принт»'];
const UMBRELLAS: [string, string][] = [
  ['#18181c', 'чёрный зонт'], ['#1e2e4a', 'синий зонт'], ['#5a1a22', 'бордовый зонт'], ['#34343a', 'серый зонт'],
  ['#2e4026', 'зелёный зонт'], ['#7a6420', 'жёлтый зонт'], ['#7a2246', 'розовый зонт'], ['#c8c4b8', 'белый зонт'],
];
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
      fill(ground, r.x, r.y, r.w, r.h, bx < 0 || by < 0 || bx >= NX || by >= NY ? GD.OUTER : GD.YARD);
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

/** Corridor + flats (or offices) on both sides. Canonical: front at the bottom. */
function layFlats(rng: Rng, f: Floor, w: number, h: number, c: number, level: number, multi: boolean, kind: 'flat' | 'office', mkUnit: () => number) {
  if (c > 1) for (let y = 1; y < h - 1; y++) f.t[y * w + c - 1] = FT.WALL;
  for (let y = 1; y < h - 1; y++) f.t[y * w + c + 2] = FT.WALL;
  addRoom(f, w, { x: c, y: 1, w: 2, h: h - 2 }, 'hall', -1);
  if (level === 0) f.t[(h - 1) * w + c + 1] = FT.DOOR;
  else f.t[(h - 1) * w + c] = FT.WIN;
  if (multi) { f.t[w + c] = FT.STAIRS; f.t[2 * w + c] = FT.STAIRS; }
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
      if (side < 0 && y <= 2) continue;
      if (f.t[y * w + wallX + side] === FT.FLOOR && f.t[y * w + wallX - side] !== FT.WALL) rows.push(y);
    }
    // Prefer the living room / biggest room.
    const best = rows.filter((y) => { const ri = f.room[y * w + wallX + side]; return ri >= 0 && f.rooms[ri].type !== 'bathroom' && f.rooms[ri].type !== 'storage'; });
    const y = rng.pick(best.length ? best : rows.length ? rows : [Math.floor(h / 2)]);
    f.t[y * w + wallX] = FT.DOOR;
  }
}

/** Ground floor of a shop, bar, laundry or café: one hall at the front, back room(s), stairs up if any. */
function layBiz(f: Floor, w: number, h: number, c: number, kind: RoomType, multi: boolean, mkUnit: () => number) {
  for (let x = 1; x < w - 1; x++) f.t[3 * w + x] = FT.WALL;
  let k = -1;
  if (c + 3 <= w - 5) { k = c + 3; for (let y = 1; y <= 2; y++) f.t[y * w + k] = FT.WALL; }
  const unit = mkUnit();
  addRoom(f, w, { x: 1, y: 4, w: w - 2, h: h - 5 }, kind, unit);
  addRoom(f, w, { x: 1, y: 1, w: k < 0 ? w - 2 : k - 1, h: 2 }, 'storage', unit);
  f.t[3 * w + c + 1] = FT.DOOR;
  if (k > 0) {
    addRoom(f, w, { x: k + 1, y: 1, w: w - 2 - k, h: 2 }, 'bathroom', unit);
    f.t[3 * w + k + 2] = FT.DOOR;
  }
  if (multi) { f.t[w + c] = FT.STAIRS; f.t[2 * w + c] = FT.STAIRS; }
  f.t[(h - 1) * w + c + 1] = FT.DOOR;
}

function layWindows(f: Floor, w: number, h: number, level: number, biz: boolean, touchL: boolean, touchR: boolean) {
  const inner = (x: number, y: number) => {
    const v = f.t[y * w + x];
    if (v !== FT.FLOOR) return false;
    const ri = f.room[y * w + x];
    return ri >= 0 && f.rooms[ri].type !== 'storage';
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
  bar: ['counter', 'counter', 'counter', 'counter', 'table*', 'table*', 'table*', 'piano', 'plant'],
  shop: ['fridge', 'fridge', 'fridge', 'bookshelf', 'bookshelf*', 'bookshelf*', 'counter', 'counter'],
  laundry: ['washer', 'washer', 'washer', 'washer', 'washer', 'laundry', 'washer', 'washer', 'table*'],
  cafe: ['counter', 'counter', 'table*', 'table*', 'table*', 'plant'],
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
      const def = FURNITURE[kind];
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

// ---- buildings --------------------------------------------------------------------------------------

interface Lot extends Rect { front: 'N' | 'S'; touchL: boolean; touchR: boolean; bx: number; by: number }

const SIGNS: Partial<Record<Kind, { text: string; color: string }>> = {
  bar: { text: 'BAR', color: '#ff4f9a' },
  shop: { text: '24/7', color: '#4fffd2' },
  laundry: { text: 'LAUNDRY', color: '#5fb0ff' },
  cafe: { text: 'CAFE', color: '#ffb04f' },
};
const ROOFS = ['#3a3842', '#403f48', '#36383f', '#433a38', '#3c3d38', '#3a3c46'];

function makeBuilding(rng: Rng, city: City, lot: Lot, kind: Kind, id: number, num: { n: number }): Building {
  const { w, h } = lot;
  const floors = kind === 'flat' ? rng.int(2, 5) : kind === 'office' ? rng.int(3, 6) : rng.int(1, 3);
  const c = w >= 12 ? rng.int(5, w - 7) : 1;
  const multi = floors > 1;
  const units: number[] = [];
  let flatNo = 0;
  const mk = (floor: number, k: Unit['kind']) => () => {
    const u: Unit = { id: city.units.length, b: id, floor, label: k === 'flat' ? `кв. ${++flatNo}` : k === 'office' ? `офис ${floor + 1}0${++flatNo}` : '', kind: k, residents: [] };
    city.units.push(u);
    units.push(u.id);
    return u.id;
  };
  const biz = kind === 'bar' || kind === 'shop' || kind === 'laundry' || kind === 'cafe';
  const list: Floor[] = [];
  for (let level = 0; level < floors; level++) {
    let f = newFloor(w, h);
    if (biz && level === 0) layBiz(f, w, h, c, kind as RoomType, multi, mk(level, 'biz'));
    else layFlats(rng, f, w, h, c, level, multi, kind === 'office' ? 'office' : 'flat', mk(level, kind === 'office' ? 'office' : 'flat'));
    layWindows(f, w, h, level, biz, lot.touchL, lot.touchR);
    if (lot.front === 'N') f = flipFloor(f, w, h);
    furnish(rng, f, w, h);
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
  const name = kind === 'bar' ? `бар ${barName}` : kind === 'shop' ? 'магазин «24/7»' : kind === 'laundry' ? 'прачечная' : kind === 'cafe' ? 'кафе «Утро»' : kind === 'office' ? `офисы ${COMPANIES[city.buildings.filter((x) => x.kind === 'office').length % COMPANIES.length]}` : address;
  return {
    id, x: lot.x, y: lot.y, w, h, front: lot.front, kind, floors: list,
    door: { x: lot.x + doorLocal.x, y: lot.y + doorLocal.y }, stairs, name, address,
    sign: kind === 'bar' && barName !== BARS[0] ? { text: 'PUB', color: '#ff7a3a' } : SIGNS[kind] ?? null,
    roof: rng.pick(ROOFS),
    open: kind === 'bar' ? [18 * 3600, 26.5 * 3600] : kind === 'shop' ? [0, 48 * 3600] : kind === 'laundry' ? [7 * 3600, 23 * 3600] : kind === 'cafe' ? [7 * 3600, 21 * 3600] : null,
    units,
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
  const rng = new Rng(seed);
  const ground = new Uint8Array(MW * MH);
  layGround(ground);
  const city: City = {
    seed, ground, bidx: new Int16Array(MW * MH).fill(-1), buildings: [], units: [], outer: [], lamps: [], trees: [], benches: [],
    parked: [], puddles: [], decor: [], cams: [], people: [], exits: [], streetsH: STREETS_H, streetsV: STREETS_V,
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

  // District blocks.
  const parkBlock = rng.int(0, NX * NY - 1);
  const lots: Lot[] = [];
  for (let by = 0; by < NY; by++)
    for (let bx = 0; bx < NX; bx++) {
      const r = blockRect(bx, by);
      if (by * NX + bx === parkBlock) { layPark(rng.fork('park'), city, r); continue; }
      const dN = rng.int(10, 11);
      const dS = rng.int(10, 11);
      lotsOfRow(rng, r.x, r.x + r.w, r.y, dN, 'N', bx, by, lots, ground);
      lotsOfRow(rng, r.x, r.x + r.w, r.y + r.h - dS, dS, 'S', bx, by, lots, ground);
    }
  const order = rng.shuffle(lots.map((_, i) => i));
  const kinds = new Map<number, Kind | 'lot'>();
  const forced: (Kind | 'lot')[] = ['bar', 'shop', 'laundry', 'cafe', 'bar', 'lot', 'office', 'office', 'office', 'lot'];
  order.forEach((li, k) => kinds.set(li, forced[k] ?? (rng.chance(0.85) ? 'flat' : 'office')));
  const num = { n: 0 };
  lots.forEach((lot, li) => {
    const kind = kinds.get(li)!;
    if (kind === 'lot') {
      fill(ground, lot.x, lot.y, lot.w, lot.h, GD.LOT);
      for (let x = lot.x + 1; x + 2 <= lot.x + lot.w - 1; x += 3)
        if (rng.chance(0.6)) city.parked.push({ x: (x + 1) * T, y: (lot.front === 'N' ? lot.y + 2.5 : lot.y + lot.h - 2.5) * T, horiz: false, color: rng.pick(CAR_COLORS) });
      return;
    }
    const b = makeBuilding(rng.fork(`b${li}`), city, lot, kind, city.buildings.length, num);
    city.buildings.push(b);
    fill(ground, b.x, b.y, b.w, b.h, GD.BLD);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) city.bidx[at(x, y)] = b.id;
  });

  dressStreets(rng.fork('streets'), city);
  placeCams(rng.fork('cams'), city);
  for (let x = 0; x < MW; x++) for (const y of [0, MH - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  for (let y = 0; y < MH; y++) for (const x of [0, MW - 1]) if (ground[at(x, y)] === GD.WALK) city.exits.push({ x, y });
  populate(rng.fork('people'), city);
  return city;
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
      if (g[at(x, y)] !== GD.WALK) continue;
      const [up, down, left, right] = kerb(x, y);
      const nearCross = [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => g[at(x + dx, y + dy)] === GD.CROSS);
      if (nearCross) continue;
      if ((up || down) && x % 9 === 4) {
        const r = rng.next();
        city.lamps.push({ x: x * T + T / 2, y: up ? y * T + 2 : y * T + T - 2, mode: r < 0.04 ? 'dead' : r < 0.08 ? 'flicker' : 'ok' });
      } else if ((left || right) && y % 9 === 4) {
        const r = rng.next();
        city.lamps.push({ x: left ? x * T + 2 : x * T + T - 2, y: y * T + T / 2, mode: r < 0.04 ? 'dead' : r < 0.08 ? 'flicker' : 'ok' });
      } else if ((up || down || left || right) && (x * 7 + y * 13) % 41 === 0) {
        city.decor.push({ x: x * T + T / 2, y: y * T + T / 2, kind: 'hydrant' });
      }
    }
  // Bins by the shop doors, dumpsters in the yards.
  for (const b of city.buildings) {
    if (b.kind !== 'flat' && b.kind !== 'office') city.decor.push({ x: (b.door.x + 2) * T + T / 2, y: (b.front === 'S' ? b.door.y + 1 : b.door.y - 1) * T + T / 2, kind: 'bin' });
    const by = b.front === 'S' ? b.y - 1 : b.y + b.h;
    if (g[at(b.x + 2, by)] === GD.YARD && rng.chance(0.35)) city.decor.push({ x: (b.x + 2) * T + T, y: by * T + T / 2, kind: 'dumpster' });
  }
  // Parked cars along the kerbs.
  for (let i = 0; i <= NX; i++)
    for (const dx of [0, ROAD - 2])
      for (let y = 0; y < MH - 4; y += 5) {
        const x = roadX(i) + dx;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x, y + k)] !== GD.PARK) ok = false;
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 1) * T, y: (y + 2) * T, horiz: false, color: rng.pick(CAR_COLORS) });
      }
  for (let j = 0; j <= NY; j++)
    for (const dy of [0, ROAD - 2])
      for (let x = 0; x < MW - 4; x += 5) {
        const y = roadY(j) + dy;
        let ok = true;
        for (let k = 0; k < 4; k++) if (g[at(x + k, y)] !== GD.PARK) ok = false;
        if (ok && rng.chance(0.55)) city.parked.push({ x: (x + 2) * T, y: (y + 1) * T, horiz: true, color: rng.pick(CAR_COLORS) });
      }
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) city.decor.push({ x: (roadX(i) + ROAD / 2) * T, y: (roadY(j) + ROAD / 2) * T, kind: 'manhole' });
  for (let k = 0; k < 90; k++) {
    const x = rng.int(0, MW - 1);
    const y = rng.int(0, MH - 1);
    const v = g[at(x, y)];
    if (v !== GD.ROAD && v !== GD.WALK && v !== GD.YARD && v !== GD.PARK && v !== GD.INTER) continue;
    city.puddles.push({ x: x * T + rng.int(0, T), y: y * T + rng.int(0, T), rx: rng.int(5, 16), ry: rng.int(3, 7) });
  }
}

// ---- cameras --------------------------------------------------------------------------------------

export const blocksSight = (city: City, x: number, y: number) => {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!inMap(tx, ty)) return true;
  const v = city.ground[at(tx, ty)];
  return v === GD.BLD || v === GD.OUTER;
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
  const picks = city.buildings.filter((b) => b.kind !== 'flat');
  const flats = rng.shuffle(city.buildings.filter((b) => b.kind === 'flat')).slice(0, 3);
  for (const b of [...picks, ...flats]) {
    const out = b.front === 'S' ? 1 : -1;
    const side = rng.chance(0.5) ? -1 : 1;
    const x = b.door.x + 0.5 + side * 1.5;
    const y = b.front === 'S' ? b.y + b.h + 0.15 : b.y - 0.15;
    const base = out > 0 ? Math.PI / 2 : -Math.PI / 2;
    const dir = base - side * out * (0.35 + rng.next() * 0.35);
    const fov = (70 * Math.PI) / 180;
    const range = 8 + rng.int(0, 3);
    city.cams.push({ id: city.cams.length + 1, b: b.id, x, y, dir, fov, range, name: b.kind === 'flat' ? b.address : b.name, poly: sightPoly(city, x, y, dir, fov, range) });
  }
}

// ---- people ---------------------------------------------------------------------------------------

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT;
const prev = new Int32Array(MW * MH);
const queue = new Int32Array(MW * MH);

/** Shortest walk on pavements and crossings (4-way BFS). */
export function findPath(city: City, from: Pt, to: Pt): Int32Array {
  const s = at(from.x, from.y);
  const e = at(to.x, to.y);
  prev.fill(-2);
  let qh = 0;
  let qt = 0;
  queue[qt++] = s;
  prev[s] = -1;
  while (qh < qt) {
    const i = queue[qh++];
    if (i === e) break;
    const x = i % MW;
    const y = (i - x) / MW;
    const nb = [x > 0 ? i - 1 : -1, x < MW - 1 ? i + 1 : -1, y > 0 ? i - MW : -1, y < MH - 1 ? i + MW : -1];
    for (const j of nb) {
      if (j < 0 || prev[j] !== -2) continue;
      if (j !== e && !pedOk(city.ground[j])) continue;
      prev[j] = i;
      queue[qt++] = j;
    }
  }
  if (prev[e] === -2) return new Int32Array([s, e]);
  const out: number[] = [];
  for (let i = e; i !== -1; i = prev[i]) out.push(i);
  return Int32Array.from(out.reverse());
}

const entryOf = (city: City, p: Place): Pt => (p.k === 'in' ? city.buildings[p.b].door : { x: Math.floor(p.x), y: Math.floor(p.y) });
const sameRoof = (a: Place, b: Place) => a.k === 'in' && b.k === 'in' && a.b === b.b;

export function realize(city: City, p: Person): Seg[] {
  if (p.segs) return p.segs;
  const segs: Seg[] = [];
  let t = T0;
  p.stays.forEach((s, i) => {
    const last = i === p.stays.length - 1;
    const dep = last ? Infinity : Math.max(s.until, t + 30);
    segs.push({ k: 'stay', place: s.place, t0: t, t1: dep });
    if (last) return;
    const next = p.stays[i + 1].place;
    // Room to room under one roof: no street walk.
    if (sameRoof(s.place, next)) { t = dep; return; }
    const path = findPath(city, entryOf(city, s.place), entryOf(city, next));
    const t1 = dep + (path.length - 1) / SPEED;
    segs.push({ k: 'walk', path, t0: dep, t1 });
    t = t1;
  });
  p.segs = segs;
  return segs;
}

/** Where he is at time t: on the street (tile coords, float) or inside a place. */
export function whereAt(city: City, p: Person, t: number): { seg: Seg; x: number; y: number; dx: number; dy: number } {
  const segs = realize(city, p);
  let seg = segs[0];
  for (const s of segs) if (t >= s.t0) seg = s; else break;
  if (seg.k === 'walk') {
    const d = Math.min((t - seg.t0) * SPEED, seg.path.length - 1);
    const i = Math.floor(d);
    const a = seg.path[i];
    const b = seg.path[Math.min(i + 1, seg.path.length - 1)];
    const ax = a % MW, ay = (a - ax) / MW, bx = b % MW, by = (b - bx) / MW;
    const f = d - i;
    return { seg, x: ax + (bx - ax) * f + 0.5 + p.ox, y: ay + (by - ay) * f + 0.5 + p.oy, dx: bx - ax, dy: by - ay };
  }
  const pl = seg.place;
  if (pl.k === 'in') return { seg, x: pl.x + 0.5, y: pl.y + 0.5, dx: 0, dy: 1 };
  return { seg, x: pl.x, y: pl.y, dx: 0, dy: 1 };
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

// ---- where in a flat each pastime happens ----------------------------------------------------------

interface Spot { x: number; y: number; pose?: 'sit' | 'lie'; side?: Side }
const spotCache = new Map<number, Record<Act, Spot[]>>();

function unitSpots(city: City, unitId: number): Record<Act, Spot[]> {
  const hit = spotCache.get(unitId);
  if (hit) return hit;
  const u = city.units[unitId];
  const b = city.buildings[u.b];
  const f = b.floors[u.floor];
  const w = b.w;
  const mine = (x: number, y: number) => { const ri = f.room[y * w + x]; return ri >= 0 && f.rooms[ri].unit === unitId; };
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < b.h && f.t[y * w + x] === FT.FLOOR && !f.solid[y * w + x] && mine(x, y);
  const furn = f.furn.filter((p) => mine(p.x, p.y));
  const of = (...kinds: string[]) => furn.filter((p) => kinds.includes(p.kind));
  const center = (p: Furn, pose?: 'sit' | 'lie'): Spot => ({ x: p.x + p.w / 2 - 0.5, y: p.y + p.h / 2 - 0.5, pose, side: p.side });
  const front = (p: Furn): Spot | null => {
    const cands = p.side === 'N' ? [{ x: p.x + Math.floor(p.w / 2), y: p.y + p.h }] : p.side === 'S' ? [{ x: p.x + Math.floor(p.w / 2), y: p.y - 1 }]
      : p.side === 'W' ? [{ x: p.x + p.w, y: p.y + Math.floor(p.h / 2) }] : [{ x: p.x - 1, y: p.y + Math.floor(p.h / 2) }];
    const c = cands.find((q) => free(q.x, q.y));
    return c ? { ...c, pose: 'sit' } : null;
  };
  const around = (p: Furn): Spot[] => {
    const out: Spot[] = [];
    for (let y = p.y - 1; y <= p.y + p.h; y++) for (let x = p.x - 1; x <= p.x + p.w; x++) if (free(x, y)) out.push({ x, y, pose: 'sit' });
    return out;
  };
  const anyFree: Spot[] = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) if (free(x, y) && f.rooms[f.room[y * w + x]].type !== 'bathroom') anyFree.push({ x, y });
  const beds = of('bed').flatMap((p) => {
    const two = p.side === 'N' || p.side === 'S' ? [p.x, p.x + p.w - 1].map((x) => ({ x, y: p.y + p.h / 2 - 0.5 })) : [p.y, p.y + p.h - 1].map((y) => ({ x: p.x + p.w / 2 - 0.5, y }));
    return two.map((q) => ({ ...q, pose: 'lie' as const, side: p.side }));
  });
  const sofas = of('sofa', 'armchair').map((p) => center(p, 'sit'));
  const pick = <T,>(...lists: T[][]) => lists.find((l) => l.length) ?? [];
  const bathroom = f.rooms.map((r, i) => ({ r, i })).filter(({ r }) => r.unit === unitId && r.type === 'bathroom');
  const bathSpots: Spot[] = [];
  for (const { r } of bathroom) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (f.t[y * w + x] === FT.FLOOR && !f.solid[y * w + x]) bathSpots.push({ x, y });
  const res: Record<Act, Spot[]> = {
    tv: pick(sofas, beds.map((q) => ({ ...q, pose: 'sit' as const })), anyFree),
    pc: pick(of('desk').map(front).filter((q): q is Spot => !!q), sofas, anyFree),
    read: pick(of('armchair').map((p) => center(p, 'sit')), sofas, beds.map((q) => ({ ...q, pose: 'sit' as const })), anyFree),
    cook: pick(of('stove', 'counter').map(front).filter((q): q is Spot => !!q), anyFree),
    eat: pick(of('table').flatMap(around), sofas, anyFree),
    bath: pick(of('bathtub', 'shower').map((p) => center(p)), bathSpots, anyFree),
    sleep: pick(beds, sofas.map((q) => ({ ...q, pose: 'lie' as const, side: 'W' as Side })), anyFree),
    phone: pick(anyFree, sofas),
    music: pick(sofas, anyFree),
    chores: pick(anyFree, sofas),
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
    status: 'работает', job: null, resident, home: null, links: [], habits: [], dog: false,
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
  const smokeSpot = (b: Building): Place => ({ k: 'out', x: b.door.x + 0.5 + (rng.chance(0.5) ? -1.2 : 1.6), y: b.front === 'S' ? b.door.y + 1.4 : b.door.y - 0.4, what: `курит у входа: ${b.name}` });
  const people = city.people;

  // 1. Households.
  for (const u of city.units) {
    if (u.kind !== 'flat') continue;
    const r = rng.next();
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
      return { ...spotIn(rng, city, b, Math.min(f, b.floors.length - 1), (r) => (night ? r.type === 'hall' : r.type === 'office')), what: `на работе: ${p.job!.title}, ${b.name}` };
    }
    return inBiz(b, `на работе: ${b.name}`);
  };

  for (const p of people) {
    if (!p.resident && !p.job) continue;
    const homeUnit = p.home !== null ? city.units[p.home] : null;
    const homeB = homeUnit ? B[homeUnit.b] : null;
    const atHome = (act: Act, k = 0): Place => {
      const spots = unitSpots(city, homeUnit!.id)[act];
      const s = spots.length ? spots[k % spots.length] : { x: 1, y: 1 };
      return { k: 'in', b: homeB!.id, f: homeUnit!.floor, x: s.x, y: s.y, unit: homeUnit!.id, what: `дома: ${ACT_TEXT[act]}`, act, pose: s.pose, side: s.side };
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
      }
    };

    /** Free time at home, with an errand or two. */
    const freeTime = (a: number, b: number, arrived: boolean) => {
      if (!homeUnit) { stays.push({ place: edge('вне района, свободное время'), until: b }); return; }
      const errands: { dep: number; go: () => Stay[] }[] = [];
      const span = (lo: number, hi: number) => lo + rng.int(0, Math.max(0, Math.floor((hi - lo) / 60))) * 60;
      const lo = Math.max(a + 600, hm(20, 15));
      if (b - lo > 1800) {
        if (rng.chance(0.3)) errands.push({ dep: span(lo, Math.min(b, hm(25)) - 900), go: () => [{ place: inBiz(shop, 'магазин «24/7»'), until: rng.int(3, 8) * 60 }] });
        if (p.age < 62 && p.age >= 21 && rng.chance(0.22) && bars.length) {
          const bar = rng.pick(bars);
          const staff = bartenders(bar);
          if (staff.length) link(p, rng.pick(staff), he(staff[0], 'бармен', 'барменша') + `, ${bar.name}`, he(p, 'постоянный клиент', 'постоянная клиентка'));
          errands.push({
            dep: span(lo, Math.min(b, hm(23, 30)) - 1800),
            go: () => {
              const dur = rng.int(50, 170) * 60;
              const spot = inBiz(bar, bar.name);
              if (!rng.chance(0.7)) return [{ place: spot, until: dur }];
              const k = Math.floor(dur * (0.3 + rng.next() * 0.4));
              return [{ place: spot, until: k }, { place: smokeSpot(bar), until: 300 }, { place: spot, until: dur - k }];
            },
          });
        }
        if (rng.chance(0.07)) errands.push({ dep: span(lo, Math.min(b, hm(22)) - 2700), go: () => [{ place: inBiz(laundry, 'прачечная'), until: rng.int(25, 45) * 60 }] });
        if (p.dog && parkPts.length) errands.push({
          dep: span(Math.max(lo, hm(21)), Math.min(b, hm(23, 30)) - 1200),
          go: () => Array.from({ length: 3 }, () => { const q = rng.pick(parkPts); return { place: { k: 'out', x: q.x + 0.5, y: q.y + 0.5, what: 'гуляет с собакой' } as Place, until: 20 }; }),
        });
        const friend = p.links.map((l) => people[l.to]).find((q) => q && q.resident && q.home !== p.home && /друг|подруга/.test(p.links.find((l) => l.to === q.id)!.kind));
        if (friend && rng.chance(0.15)) {
          const fu = city.units[friend.home!];
          errands.push({
            dep: span(lo, Math.min(b, hm(22, 30)) - 3600),
            go: () => { const s = unitSpots(city, fu.id).tv; const q = s[(s.length > 1 ? 1 : 0)] ?? { x: 1, y: 1 }; return [{ place: { k: 'in', b: fu.b, f: fu.floor, x: q.x, y: q.y, unit: fu.id, what: `в гостях у ${friend.name}`, pose: 'sit' } as Place, until: rng.int(60, 150) * 60 }]; },
          });
        }
        if (p.age > 66 && rng.chance(0.08) && city.benches.length) errands.push({
          dep: span(lo, Math.min(b, hm(22, 30)) - 1800),
          go: () => { const bn = rng.pick(city.benches); return [{ place: { k: 'out', x: bn.x / T, y: bn.y / T, what: 'сидит на скамейке' }, until: rng.int(15, 40) * 60 }]; },
        });
      }
      errands.sort((x, y) => x.dep - y.dep);
      let t = a;
      let came = arrived;
      for (const e of errands) {
        if (e.dep < t + 600 || e.dep > b - 900) continue;
        homeBlock(t, e.dep, came);
        let c = e.dep + 240;
        for (const s of e.go()) { c += s.until; stays.push({ place: s.place, until: c }); c += 60; }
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
    if (r < 0.15) stays.push({ place: inBiz(shop, 'магазин «24/7»'), until: t + 240 + rng.int(120, 420) });
    else if (r < 0.22 && bars.length) { const bar = rng.pick(bars); stays.push({ place: inBiz(bar, bar.name), until: t + 600 + rng.int(30, 120) * 60 }); }
    stays.push({ place: edge(), until: Infinity });
    p.stays = stays;
  }
}

/**
 * The town's map as ONE picture, a px to a tile, icons and all: the whole map shows it entire and the corner
 * map a piece of it, so the two cannot differ. Quiet on purpose: the places one goes to are on amber tabs,
 * the small trade in grey, the rest of the houses only shapes. (Two louder takes are on the branch lab/map.)
 */
import { aveX, aveY, blockAt, GD, inHRoad, inVRoad, MH, MW, NX, NY, roadWX, roadWY, roadX, roadY, T, type Building, type City, type Kind } from './gen';
import { P } from './frame';

/** The map's pictures: `#` the figure, `o` what is cut out of it. */
const ICON = {
  police: ['....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'],
  court: ['....#....', '.#######.', '.#..#..#.', '#.#.#.#.#', '###.#.###', '....#....', '....#....', '..#####..'],
  hospital: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
  prison: ['#########', '#o#o#o#o#', '#o#o#o#o#', '#o#o#o#o#', '#########', '#o#o#o#o#', '#o#o#o#o#', '#########'],
  bus: ['.#######.', '#########', '#oo#oo#o#', '#oo#oo#o#', '#########', '#########', '.##...##.'],
  mall: ['..###..', '.#...#.', '#######', '#o###o#', '##ooo##', '#######', '#######', '#######'],
  market: ['.#######.', '##o#o#o##', '##o#o#o##', '#.#.#.#.#', '.#.....#.', '.#######.', '.#######.', '.#.....#.'],
  bank: ['....#....', '..#####..', '#########', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.#.', '#########'],
  bar: ['.####...', '######..', '#######.', '#o#o#.#.', '#o#o#.#.', '#o#o###.', '#o#o#...', '#####...'],
  food: ['#.#.#..##', '#.#.#.###', '#.#.#.###', '#####.###', '..#...###', '..#....##', '..#....##', '..#....##'],
  cafe: ['..#..#...', '...#..#..', '.........', '#######..', '#########', '#######.#', '#########', '.#####...'],
  shop: ['#####...', '#o####..', '#######.', '########', '.#######', '..#####.', '...###..', '....#...'],
  laundry: ['########', '#oo##o##', '########', '##oooo##', '#oo##oo#', '#oo##oo#', '##oooo##', '########'],
  home: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.##o#oo#.', '.##o#oo#.', '.##o####.'],
  crime: ['..#####..', '.#######.', '####o####', '####o####', '####o####', '#########', '.###o###.', '..#####..', '...###...', '....#....'],
  flag: ['o###.....', 'o#####...', 'o########', 'o#####...', 'o###.....', 'o........', 'o........', 'o........'],
} satisfies Record<string, string[]>;
export type IconId = keyof typeof ICON;

/** The places one goes to on purpose, then the small trade: in the legend's order. */
export const MAJOR: [IconId, string][] = [['police', 'Участок'], ['court', 'Суд'], ['prison', 'Тюрьма'], ['hospital', 'Больница'], ['bus', 'Автовокзал'], ['mall', 'Торговый центр'], ['market', 'Рынок']];
export const MINOR: [IconId, string][] = [['bank', 'Банк'], ['bar', 'Бар'], ['food', 'Ресторан'], ['cafe', 'Кафе'], ['shop', 'Магазин'], ['laundry', 'Прачечная']];
const ALL = new Set<string>([...MAJOR, ...MINOR].map(([k]) => k));
export const iconOf = (k: Kind): IconId | null => (k === 'restaurant' || k === 'diner' ? 'food' : ALL.has(k) ? (k as IconId) : null);
const isMajor = (i: IconId) => MAJOR.some(([k]) => k === i);

type Ctx = CanvasRenderingContext2D;
/** An icon in its colour with a dark edge, its middle at (x, y). */
function putIcon(g: Ctx, id: IconId, x: number, y: number, color: string, hole: string = P.ink, edge = true) {
  const rows = ICON[id], X = Math.round(x - rows[0].length / 2), Y = Math.round(y - rows.length / 2);
  const each = (f: (i: number, j: number, c: string) => void) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') f(X + i, Y + j, c); }));
  if (edge) { g.fillStyle = P.ink; each((i, j) => g.fillRect(i - 1, j - 1, 3, 3)); }
  each((i, j, c) => { g.fillStyle = c === 'o' ? hole : color; g.fillRect(i, j, 1, 1); });
}
/** The same in ink on a raised tab. */
function putTab(g: Ctx, id: IconId, x: number, y: number, face: string, top: string) {
  const n = 13, X = Math.round(x - n / 2), Y = Math.round(y - n / 2);
  g.fillStyle = P.ink; g.fillRect(X, Y - 1, n, n + 2); g.fillRect(X - 1, Y, n + 2, n);
  g.fillStyle = face; g.fillRect(X + 1, Y, n - 2, n); g.fillRect(X, Y + 1, n, n - 2);
  g.fillStyle = top; g.fillRect(X + 1, Y, n - 2, 1);
  putIcon(g, id, X + n / 2, Y + n / 2 + 0.5, P.ink, face, false);
}

/** What is marked over the picture: the body, his home, the jail with someone he put away in it, where the way ends. */
export type MarkId = 'crime' | 'home' | 'jail' | 'flag';
/** The marks' colours, a tick at the corner map's edge in the same; the flag's own, to read on an amber tab. */
export const MARK_COLOR: Record<MarkId, string> = { crime: P.alarm, home: P.bone, jail: P.bone, flag: '#6fd0c0' };
export function putMark(g: Ctx, id: MarkId, x: number, y: number) {
  if (id === 'jail') putTab(g, 'prison', x, y, P.bone, '#ffffff');
  else putIcon(g, id, x, y, MARK_COLOR[id], id === 'home' ? P.brown : P.bone);
}
/** A place's icon, on the map and in the legend alike. */
export function putPlace(g: Ctx, id: IconId, x: number, y: number) {
  if (isMajor(id)) putTab(g, id, x, y, P.amber, P.glow); else putIcon(g, id, x, y, P.ash);
}

type RGB = number[];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = (c: RGB) => `rgb(${c.join(',')})`;
const INK = rgb(P.ink), BONE = rgb(P.bone);

export const OUT = '#1a172b';
const TREE = '#3d5f57';
const [BLOCK, LOT, ROAD, AVE, LINE, GREEN, WALL, NOWHERE] = ['#2b2743', '#322d4c', '#56527a', '#7d7899', '#6e6992', '#2c4646', '#837f9c', OUT].map(rgb);
const ROADS = new Set<number>([GD.ROAD, GD.INTER, GD.CROSS, GD.PARK]);

export function paintMap(city: City): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MW; c.height = MH;
  const g = c.getContext('2d')!, img = g.createImageData(MW, MH);
  const set = (x: number, y: number, v: RGB) => img.data.set([v[0], v[1], v[2], 255], (y * MW + x) * 4);
  // Which columns and rows the avenues run on.
  const aveCol = new Uint8Array(MW), aveRow = new Uint8Array(MH);
  for (let i = 0; i <= NX; i++) if (aveX(i)) aveCol.fill(1, roadX(i), roadX(i) + roadWX(i));
  for (let j = 0; j <= NY; j++) if (aveY(j)) aveRow.fill(1, roadY(j), roadY(j) + roadWY(j));
  const zebra = [ROAD, AVE].map((v) => mix(v, LINE, 0.8));
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const v = city.ground[y * MW + x];
    let p: RGB;
    if (ROADS.has(v)) {
      const ave = aveCol[x] || aveRow[y];
      // A crossing's stripes run the way people walk over it.
      p = v === GD.CROSS && (inVRoad(x) && !inHRoad(y) ? y : x) % 2 === 0 ? zebra[ave ? 1 : 0] : ave ? AVE : ROAD;
    } else if (v === GD.GRASS || v === GD.LAWN) p = GREEN;
    else if (v === GD.WALL) p = WALL;
    else if (v === GD.OUTER || !blockAt(x, y)) p = NOWHERE;
    else p = v === GD.LOT ? LOT : BLOCK;
    set(x, y, p);
  }
  // The middle line of a street, dashed; an avenue has its own green down the middle.
  const line = (x: number, y: number) => { if (city.ground[y * MW + x] === GD.ROAD) set(x, y, LINE); };
  for (let i = 0; i <= NX; i++) if (!aveX(i)) for (let y = 0; y < MH; y++) if (y % 4 < 2) line(roadX(i) + (roadWX(i) >> 1), y);
  for (let j = 0; j <= NY; j++) if (!aveY(j)) for (let x = 0; x < MW; x++) if (x % 4 < 2) line(x, roadY(j) + (roadWY(j) >> 1));
  g.putImageData(img, 0, 0);
  // The town beyond the district.
  g.fillStyle = css(mix(NOWHERE, rgb(P.slate), 0.14));
  for (const o of city.outer) g.fillRect(o.x, o.y, o.w, o.h);
  // Trees: a crown of three px and its lit corner.
  const lit = css(mix(rgb(TREE), BONE, 0.22));
  for (const t of city.trees) {
    const x = Math.floor(t.x / T), y = Math.floor(t.y / T);
    g.fillStyle = TREE; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
    g.fillStyle = lit; g.fillRect(x - 1, y - 1, 1, 1);
  }
  for (const b of city.buildings) roof(g, b);
  for (const b of city.buildings) { const i = iconOf(b.kind); if (i) putPlace(g, i, b.x + b.w / 2, b.y + b.h / 2); }
  return c;
}

/** A roof: its shadow to the south-east, a dark edge, the lit sides; the ridge of a house, the ribs of a warehouse. */
function roof(g: Ctx, b: Building) {
  const { x, y, w, h } = b, id = iconOf(b.kind);
  const face = rgb(b.kind === 'depot' || (id && isMajor(id)) ? '#6a4a48' : id ? '#4a4566' : '#3f3b5a');
  g.fillStyle = 'rgba(10,8,20,.5)'; g.fillRect(x + 1, y + 1, w + 1, h + 1);
  g.fillStyle = css(mix(face, INK, 0.62)); g.fillRect(x, y, w, h);
  g.fillStyle = css(face); g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = css(mix(face, BONE, 0.22)); g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + 1, 1, h - 2);
  g.fillStyle = css(mix(face, INK, 0.28));
  if (b.kind === 'house') { if (w >= h) g.fillRect(x + 2, y + (h >> 1), w - 4, 1); else g.fillRect(x + (w >> 1), y + 2, 1, h - 4); }
  if (b.kind === 'warehouse') for (let i = x + 4; i < x + w - 2; i += 4) g.fillRect(i, y + 2, 1, h - 3);
}

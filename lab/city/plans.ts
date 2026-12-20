/**
 * Flat plans: real layouts (docs/plans-ref/adapted.js), and the blocks of flats are built to their sizes
 * (gen.ts: FLAT_WIDTHS, 14 deep), instead of rooms cut at random. The stairwell stays the game's own.
 *
 * Every plan here follows the rules ordinary flats are built by (US walk-ups and European tenements of the
 * 1920s–60s, through-flats in a block 13 m deep with the stair between two flats on each landing):
 * - the front door opens into a hall, never straight into a room;
 * - the bathroom and the bedrooms are reached from the hall, never through another room;
 * - kitchen and bathroom are rooms of their own (a studio keeps its kitchenette);
 * - the living room and the bedrooms are on the outer walls, where the windows are;
 * - the plan is drawn once and repeated on every floor, so bathrooms and kitchens stand one above the
 *   other on the same risers (gen.ts repeats it).
 * A tile is 1.2 m and a wall is a whole tile, so a flat 9 rows deep fits three bands: a room band on the
 * back wall, the hall across the middle, a room band on the street wall.
 *
 * Drawn canonically: the corridor (and the flat's front door) on the left, the street at the bottom. Each
 * line is a row marker, a space, then the cells. Row markers: `>` the hall row the front door may open
 * onto, `*` a row that may be repeated to fill the height (up to 3 times), a digit the same with that
 * cap, a space a fixed row. The header line (marker ` `) marks the columns the same way.
 * Cells: `#` wall, `+` door, a letter a room (each letter's tiles one rectangle).
 */
import type { Rng } from '../../src/core/rng';

export type PlanRoom = 'hall' | 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'studio' | 'storage' | 'study' | 'dining' | 'garage';
const LETTER: Record<string, PlanRoom> = { H: 'hall', L: 'living', K: 'kitchen', B: 'bedroom', C: 'bedroom', D: 'bedroom', W: 'bathroom', V: 'bathroom', S: 'studio', s: 'storage', O: 'study', E: 'dining', N: 'bedroom', M: 'bedroom', h: 'hall', R: 'garage' };

interface Template { id: string; lines: string[] }

export const TEMPLATES: Template[] = [
  // The real plans of docs/plans-ref/adapted.js (flats of a 4-flat walk-up, 1970s–2000s) inside their walls,
  // mirrored so the front door is on the stair's side. Halls 2 wide, bedrooms 4 × 4, every room walkable.
  // A studio: the room on the yard, the hall with the kitchen niche beside it, the bathroom off the hall.
  { id: 'studio', lines: [
    '       1',
    '2 SSSSSSS',
    '  SSSSSSS',
    '  SSSSSSS',
    '  SSSSSSS',
    '  ##+####',
    '> HHH+KKK',
    '> HHH#KKK',
    '  #+##KKK',
    '  WWW#KKK',
    '  WWW####',
  ] },
  // One bedroom (Unit A): kitchen, bathroom and bedroom on the yard, the hall across, the living room on the street.
  { id: 'one-bed', lines: [
    '           2',
    '  KKK#WW#BBBB',
    '  KKK#WW#BBBB',
    '  KKK#WW#BBBB',
    '  KKK#WW#BBBB',
    '  #+##+###+##',
    '> HHHHHHHHHHH',
    '> HHHHHHHHHHH',
    '  ####+######',
    '1 LLLLLLLLLLL',
    '  LLLLLLLLLLL',
    '  LLLLLLLLLLL',
    '  LLLLLLLLLLL',
  ] },
  // Two bedrooms (Unit B / D): the same back row; the living room and the second bedroom on the street.
  { id: 'two-bed', lines: [
    '            2',
    '  KKKK#WW#BBBB',
    '  KKKK#WW#BBBB',
    '  KKKK#WW#BBBB',
    '  KKKK#WW#BBBB',
    '  ##+##+###+##',
    '> HHHHHHHHHHHH',
    '> HHHHHHHHHHHH',
    '  ####+####+##',
    '1 LLLLLLL#CCCC',
    '  LLLLLLL#CCCC',
    '  LLLLLLL#CCCC',
    '  LLLLLLL#CCCC',
  ] },
  // Two bedrooms, a study and two bathrooms (Unit C).
  { id: 'three-bed', lines: [
    '                1',
    '  OOOO#KKK#WW#BBBB',
    '  OOOO#KKK#WW#BBBB',
    '  OOOO#KKK#WW#BBBB',
    '  OOOO#KKK#WW#BBBB',
    '  ##+###+##+###+##',
    '> HHHHHHHHHHHHHHHH',
    '> HHHHHHHHHHHHHHHH',
    '  #+#####+#####+##',
    '1 VVV#LLLLLLL#CCCC',
    '  VVV#LLLLLLL#CCCC',
    '  VVV#LLLLLLL#CCCC',
    '  VVV#LLLLLLL#CCCC',
  ] },
];

interface Parsed { id: string; cells: string[][]; rowMk: string[]; colMk: string[]; w: number; h: number }

function parse(t: Template): Parsed {
  const [head, ...body] = t.lines;
  const cells = body.map((l) => l.slice(2).split(''));
  const w = Math.max(...cells.map((r) => r.length));
  return {
    id: t.id, cells, w, h: cells.length,
    rowMk: body.map((l) => l[0]),
    colMk: Array.from({ length: w }, (_, i) => head[i + 2] ?? ' '),
  };
}
const PARSED = TEMPLATES.map(parse);
const cap = (m: string) => (m === '*' ? 3 : /\d/.test(m) ? Number(m) : 0);

/** Spreads `extra` over the slots by their caps, at random; null if it cannot be spread. */
function spread(rng: Rng, caps: number[], extra: number): number[] | null {
  const add = caps.map(() => 0);
  if (caps.reduce((a, b) => a + b, 0) < extra) return null;
  for (let k = 0; k < extra; k++) {
    const open = caps.map((c, i) => (add[i] < c ? i : -1)).filter((i) => i >= 0);
    // The unlimited-looking slots (cap 3) first, evenly: the smallest so far.
    const min = Math.min(...open.map((i) => add[i] / Math.max(1, caps[i])));
    add[rng.pick(open.filter((i) => add[i] / Math.max(1, caps[i]) === min))]++;
  }
  return add;
}

export interface Laid {
  id: string;
  /** Cells, `w` × `h`, in place: corridor on the left unless mirrored. */
  cells: string[][];
  /** Rows the front door may open on (into the hall). */
  entries: number[];
  rooms: { x: number; y: number; w: number; h: number; type: PlanRoom }[];
}

function stretch(rng: Rng, p: Parsed, W: number, H: number): Laid | null {
  if (W < p.w || H < p.h) return null;
  const ca = p.colMk.map(cap);
  const ra = p.rowMk.map(cap);
  const cx = spread(rng, ca, W - p.w);
  const ry = spread(rng, ra, H - p.h);
  if (!cx || !ry) return null;
  const rows: string[][] = [];
  const entries: number[] = [];
  p.cells.forEach((row, y) => {
    const wide: string[] = [];
    row.forEach((c, x) => { for (let k = 0; k <= cx[x]; k++) wide.push(k > 0 && c === '+' ? '#' : c); });
    for (let k = 0; k <= ry[y]; k++) {
      // A repeated wall row keeps its doors only once (in the first copy).
      rows.push(k === 0 ? wide.slice() : wide.map((c) => (c === '+' ? '#' : c)));
      if (p.rowMk[y] === '>' && k === 0) entries.push(rows.length - 1);
    }
  });
  return { id: p.id, cells: rows, entries, rooms: roomsOf(rows) };
}

/** Each letter's connected tiles, as one rectangle (throws if a template draws anything else). */
export function roomsOf(cells: string[][]): Laid['rooms'] {
  const H = cells.length, W = cells[0].length;
  const seen = cells.map((r) => r.map(() => false));
  const out: Laid['rooms'] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cells[y][x];
    if (!LETTER[ch] || seen[y][x]) continue;
    let x1 = x, y1 = y;
    while (x1 + 1 < W && cells[y][x1 + 1] === ch) x1++;
    while (y1 + 1 < H && cells[y1 + 1][x] === ch) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) {
      if (cells[yy][xx] !== ch) throw new Error(`plan room ${ch} is not a rectangle`);
      seen[yy][xx] = true;
    }
    out.push({ x, y, w: x1 - x + 1, h: y1 - y + 1, type: LETTER[ch] });
  }
  return out;
}

export function mirrorX(l: Laid): Laid {
  const cells = l.cells.map((r) => r.slice().reverse());
  return { ...l, cells, rooms: roomsOf(cells) };
}
export function flipY(l: Laid): Laid {
  const cells = l.cells.slice().reverse();
  const H = cells.length;
  return { ...l, cells, entries: l.entries.map((y) => H - 1 - y), rooms: roomsOf(cells) };
}

/**
 * A plan for a flat `W` × `H`, the corridor on its left (`mirror`: on its right). `entryOk(row)` says on
 * which rows the front door may go; `score` rates a candidate (windows), higher is better. Null when no
 * plan in the library fits.
 */
/** Whether some plan fits a flat `W` × `H` exactly or by stretching: the sizes a block of flats is built to. */
export function planFits(W: number, H: number): boolean {
  const sum = (m: string[]) => m.map(cap).reduce((a, b) => a + b, 0);
  return PARSED.some((p) => W >= p.w && H >= p.h && W - p.w <= sum(p.colMk) && H - p.h <= sum(p.rowMk));
}

export function planFlat(rng: Rng, W: number, H: number, mirror: boolean, entryOk: (row: number) => boolean, score: (l: Laid) => number): Laid | null {
  let best: Laid | null = null;
  let bestS = -Infinity;
  const fits = PARSED.filter((p) => W >= p.w && H >= p.h);
  for (let tries = 0; tries < 24 && fits.length; tries++) {
    const p = rng.pick(fits);
    let l = stretch(rng, p, W, H);
    if (!l) continue;
    if (rng.chance(0.5)) l = flipY(l);
    if (mirror) l = mirrorX(l);
    const col = mirror ? W - 1 : 0;
    l = { ...l, entries: l.entries.filter((y) => entryOk(y) && l!.cells[y][col] === 'H') };
    if (!l.entries.length) continue;
    // Bigger plans for bigger flats: a plan stretched far past its own size scores lower.
    const s = score(l) - ((W - p.w) + (H - p.h)) * 0.3 + (rng.int(0, 100) / 200);
    if (s > bestS) { best = l; bestS = s; }
  }
  return best;
}

/**
 * Houses, inside their outer walls, street at the bottom. `c` is the street hall's first column in the
 * building (the front door at c + 1 in the front wall, the stair at the hall's back, columns c and c + 1);
 * `garage` the garage's columns, its overhead door in the front wall. Letters as above, plus `h` a landing
 * (hall) and `R` the garage.
 */
export interface HousePlan { id: string; w: number; h: number; c: number; garage: { x0: number; x1: number } | null; floors: string[][] }
export const HOUSES: HousePlan[] = [
  // The one-storey ranch of docs/plans-ref/adapted.js (16 × 18 m): the master suite and the garage on one
  // wing, the living room in the middle on the garden, the children's bedrooms down the corridor; the front
  // door opens on the corridor.
  { id: 'ranch', w: 24, h: 15, c: 16, garage: { x0: 1, x1: 6 }, floors: [[
    'MMMMMM#LLLLLLL#HH#CCCC',
    'MMMMMM#LLLLLLL#HH+CCCC',
    'MMMMMM+LLLLLLL+HH#CCCC',
    '#+#####LLLLLLL#HH#CCCC',
    'VV#####LLLLLLL#HH#####',
    'VV#KKK#LLLLLLL#HH+WWWW',
    'VV#KKK+LLLLLLL#HH#WWWW',
    '###KKK######+##HH#####',
    '###+###EEEE#hh#HH#BBBB', // into the kitchen between the two cars
    'RRRRRR#EEEE#hh#HH#BBBB',
    'RRRRRR#EEEE+hh+HH+BBBB',
    'RRRRRR#EEEE#hh#HH#BBBB',
    'RRRRRR#EEEE#hh#HH#BBBB',
  ]] },
  // A two-storey house on an 18 m lot, a strip of yard on the side away from its drive (after houseplans 927-827, narrowed): the hall up the side by the drive
  // with the stair at its back; downstairs the kitchen with the laundry off it and the living room on the
  // street; upstairs the bathroom and three bedrooms off the landing.
  { id: 'two-storey', w: 12, h: 14, c: 1, garage: null, floors: [[
    'HH#KKKK#WW',
    'HH#KKKK+WW',
    'HH#KKKK#WW',
    'HH+KKKK#WW',
    'HH#KKKK#WW',
    'HH####+###',
    'HH#LLLLLLL',
    'HH#LLLLLLL',
    'HH+LLLLLLL',
    'HH#LLLLLLL',
    'HH#LLLLLLL',
    'HH#LLLLLLL',
  ], [
    'HH#WW#MMMM',
    'HH#WW#MMMM',
    'HH#WW#MMMM',
    'HH#WW#MMMM',
    '#+#+###+##',
    'hhhhhhhhhh',
    'hhhhhhhhhh',
    '##+####+##',
    'CCCC#BBBBB',
    'CCCC#BBBBB',
    'CCCC#BBBBB',
    'CCCC#BBBBB',
  ]] },
];

/** A house plan's floor as cells, mirrored (`mirror`) for a drive on the other side. */
export function houseCells(p: HousePlan, level: number, mirror: boolean): string[][] {
  const rows = p.floors[Math.min(level, p.floors.length - 1)].map((l) => l.split(''));
  return mirror ? rows.map((r) => r.slice().reverse()) : rows;
}
/** The plan's c and garage when mirrored for the drive on the other side. */
export function houseMirror(p: HousePlan): { c: number; garage: { x0: number; x1: number } | null } {
  return { c: p.w - 1 - (p.c + 1), garage: p.garage ? { x0: p.w - 1 - p.garage.x1, x1: p.w - 1 - p.garage.x0 } : null };
}

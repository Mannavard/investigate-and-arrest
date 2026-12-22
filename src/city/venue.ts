/**
 * Lab (dev only): furniture of bars, restaurants and diners, drawn from above in code. Pieces the game's
 * own furniture set doesn't have: stools, booths, diner and restaurant tables, a pool table, a jukebox,
 * the host's stand, the till. `side` is where the piece's back is (a booth's backrest, the stand's lamp).
 */
import type { Side } from '../core/types';
import { toned, type Tone } from '../render/furniture';
import { STATION_THINGS } from './stationthings';
import { THINGS } from './things';

type Ctx = CanvasRenderingContext2D;
const R = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const dot = (g: Ctx, c: string, cx: number, cy: number, r: number) => {
  g.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) { const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6)); g.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2 + 1, 1); }
};

function stool(g: Ctx, x: number, y: number) {
  dot(g, 'rgba(0,0,0,0.35)', x + 7, y + 7, 4);
  dot(g, '#2a2a30', x + 6, y + 6, 4);
  dot(g, '#8a2a2e', x + 6, y + 6, 3);
  R(g, '#b04a4a', x + 4, y + 4, 2, 1);
}

function booth(g: Ctx, x: number, y: number, w: number, h: number, side: Side) {
  // Wooden frame, red seat; the backrest a thick tufted band on the `side` edge.
  R(g, '#3a2418', x, y, w, h);
  R(g, '#7a2430', x + 1, y + 1, w - 2, h - 2);
  const horiz = side === 'N' || side === 'S';
  const bx = side === 'E' ? x + w - 4 : x;
  const by = side === 'S' ? y + h - 4 : y;
  const bw = horiz ? w : 4;
  const bh = horiz ? 4 : h;
  R(g, '#561820', bx, by, bw, bh);
  R(g, '#6a2028', bx + (horiz ? 0 : 1), by + (horiz ? 1 : 0), horiz ? bw : 2, horiz ? 2 : bh);
  for (let k = 3; k < (horiz ? w : h) - 2; k += 4) R(g, '#3e1016', horiz ? bx + k : bx + 1, horiz ? by + 1 : by + k, 1, 1);
  // Seams between seats, one per tile.
  for (let k = 12; k < (horiz ? w : h); k += 12) R(g, '#4a1820', horiz ? x + k : x, horiz ? y : y + k, horiz ? 1 : w, horiz ? h : 1);
}

function dinerTable(g: Ctx, x: number, y: number, w: number, h: number) {
  R(g, 'rgba(0,0,0,0.35)', x + 3, y + 3, w - 4, h - 4);
  R(g, '#9aa0aa', x + 1, y + 1, w - 3, h - 3);
  R(g, '#d8d0bc', x + 2, y + 2, w - 5, h - 5);
  // Flecks in the formica, the napkin box, ketchup and mustard.
  for (let k = 0; k < 6; k++) R(g, '#bfb6a0', x + 4 + ((k * 7) % (w - 9)), y + 4 + ((k * 5) % (h - 9)), 1, 1);
  const cx = x + w / 2;
  const cy = y + h / 2;
  R(g, '#a8b0bc', cx - 2, cy - 1, 4, 3);
  R(g, '#e8e8ee', cx - 1, cy - 1, 2, 1);
  R(g, '#c02828', cx + 3, cy - 1, 2, 3);
  R(g, '#e0b020', cx - 5, cy - 1, 2, 3);
}

function clothTable(g: Ctx, x: number, y: number, w: number, h: number, round: boolean) {
  if (round) {
    dot(g, 'rgba(0,0,0,0.35)', x + w / 2 + 1, y + h / 2 + 1, 5);
    dot(g, '#b8b0a2', x + w / 2, y + h / 2, 5);
    dot(g, '#ece6da', x + w / 2, y + h / 2, 4);
  } else {
    R(g, 'rgba(0,0,0,0.35)', x + 3, y + 3, w - 4, h - 4);
    R(g, '#b8b0a2', x + 1, y + 1, w - 3, h - 3);
    R(g, '#ece6da', x + 2, y + 2, w - 5, h - 5);
    // Folds of the cloth at the corners.
    R(g, '#d6cfc2', x + 2, y + 2, 2, 2);
    R(g, '#d6cfc2', x + w - 5, y + h - 5, 2, 2);
    // A plate at each place.
    for (const [px, py] of [[w / 2, 4], [w / 2, h - 6], [4, h / 2], [w - 6, h / 2]]) { dot(g, '#c8c4bc', x + px, y + py, 2); R(g, '#f6f4ee', x + px, y + py, 1, 1); }
  }
  // The candle, lit.
  R(g, '#f4e8c8', x + w / 2 - 1, y + h / 2 - 1, 2, 2);
  R(g, '#ffcc66', x + w / 2 - 1, y + h / 2 - 1, 1, 1);
}

/** A bar table: dark varnished wood, rings from glasses, a beer or two, an ashtray. */
function barTable(g: Ctx, x: number, y: number, w: number, h: number) {
  R(g, 'rgba(0,0,0,0.4)', x + 3, y + 3, w - 4, h - 4);
  R(g, '#2a1810', x + 1, y + 1, w - 3, h - 3);
  R(g, '#4a2c1a', x + 2, y + 2, w - 5, h - 5);
  R(g, '#5a3822', x + 2, y + 2, w - 5, 1);
  R(g, '#3a2214', x + 6, y + 9, 3, 1);
  R(g, '#3a2214', x + 13, y + 6, 1, 3);
  for (const [px, py] of [[7, 6], [w - 9, h - 9]]) { R(g, '#d8a030', x + px, y + py, 3, 3); R(g, '#f4ecd8', x + px, y + py, 3, 1); }
  dot(g, '#6a6e78', x + w - 8, y + 7, 1);
}

function pool(g: Ctx, x: number, y: number, w: number, h: number) {
  R(g, 'rgba(0,0,0,0.4)', x + 3, y + 3, w - 2, h - 2);
  R(g, '#4a2c1a', x, y, w, h);
  R(g, '#5e3a22', x + 1, y + 1, w - 2, 1);
  R(g, '#1c5a32', x + 3, y + 3, w - 6, h - 6);
  R(g, '#22683a', x + 4, y + 4, w - 8, h - 8);
  for (const [px, py] of [[2, 2], [w - 4, 2], [2, h / 2 - 1], [w - 4, h / 2 - 1], [2, h - 4], [w - 4, h - 4]]) R(g, '#0c0c10', x + px, y + py, 2, 2);
  const balls = ['#e8e4d8', '#e0b020', '#c02828', '#2a4ab0', '#5a2a8a', '#d86a20', '#1c1c20'];
  balls.forEach((c, i) => R(g, c, x + 7 + ((i * 5) % (w - 14)), y + 8 + ((i * 7) % (h - 16)), 2, 2));
  // The cue left across the felt.
  for (let k = 0; k < h - 12; k++) R(g, k < 3 ? '#2a1a10' : '#c8a26a', x + 5 + Math.floor(k / 3), y + 6 + k, 1, 1);
}

/** A jukebox against the wall: the chrome arch lit orange, the record window, bars of coloured light, the grille. */
function jukebox(g: Ctx, x: number, y: number) {
  R(g, 'rgba(0,0,0,0.4)', x + 2, y + 2, 11, 11);
  R(g, '#1a0e08', x + 1, y + 1, 10, 10);
  R(g, '#5a2a1a', x + 2, y + 5, 8, 5);
  dot(g, '#e8ecf0', x + 6, y + 5, 4); // the chrome arch
  dot(g, '#ff8a3a', x + 6, y + 5, 3);
  dot(g, '#1a1a1e', x + 6, y + 5, 1.6); R(g, '#ffd27a', x + 5, y + 4, 1, 1); // the record behind glass
  R(g, '#c84aa0', x + 2, y + 6, 1, 4); R(g, '#3ac8e0', x + 9, y + 6, 1, 4);
  R(g, '#c8a060', x + 4, y + 7, 4, 1); R(g, '#c8a060', x + 4, y + 9, 4, 1);
  R(g, '#e8ecf0', x + 2, y + 10, 8, 1);
}

function podium(g: Ctx, x: number, y: number) {
  R(g, 'rgba(0,0,0,0.4)', x + 3, y + 3, 9, 8);
  R(g, '#3a2418', x + 2, y + 2, 9, 8);
  R(g, '#5a3a24', x + 3, y + 3, 7, 6);
  // The reservations book, open.
  R(g, '#e8e0cc', x + 4, y + 4, 5, 4);
  R(g, '#8a8070', x + 6, y + 4, 1, 4);
  R(g, '#ffcc66', x + 9, y + 3, 1, 1);
}

function register(g: Ctx, x: number, y: number, w: number, h: number) {
  // A counter tile with the till on it.
  R(g, '#5a3a28', x, y, w, h);
  R(g, '#6e4a34', x, y, w, 2);
  R(g, '#6a6e78', x + 2, y + 3, 8, 7);
  R(g, '#8a8e98', x + 2, y + 3, 8, 1);
  R(g, '#3ac870', x + 3, y + 4, 4, 2);
  for (let k = 0; k < 3; k++) R(g, '#d8d8de', x + 3 + k * 2, y + 7, 1, 1);
}

/**
 * Draws `draw(W, D)` in the piece's own frame: back along the top edge (v = 0), W along the wall, D out
 * from it; turned so the back lies on `side`.
 */
function framed(g: Ctx, x: number, y: number, w: number, h: number, side: Side, draw: (W: number, D: number) => void) {
  g.save();
  if (side === 'N') g.translate(x, y);
  else if (side === 'S') { g.translate(x + w, y + h); g.rotate(Math.PI); }
  else if (side === 'W') { g.translate(x, y + h); g.rotate(-Math.PI / 2); }
  else { g.translate(x + w, y); g.rotate(Math.PI / 2); }
  const horiz = side === 'N' || side === 'S';
  draw(horiz ? w : h, horiz ? h : w);
  g.restore();
}
const STEEL = '#9aa2ac', STEEL_HI = '#c8d0d8', STEEL_LO = '#6a727c';
const BOTTLES = ['#3a6a3a', '#7a4a1a', '#c8c0a8', '#2a4a6a', '#8a2a2a', '#d8a030'];

/** Shelves of bottles against the wall behind a bar. */
const backbar = (g: Ctx, W: number, D: number) => {
  R(g, '#241610', 0, 0, W, D - 2);
  R(g, '#3a2418', 0, D - 4, W, 2);
  for (let i = 0; i < W - 2; i += 2) R(g, BOTTLES[(i / 2) % BOTTLES.length], 1 + i, 1, 1, 3);
  for (let i = 0; i < W - 2; i += 3) R(g, '#a8c0c8', 1 + i, 5, 2, 1);
};
const till = (g: Ctx, W: number, D: number) => {
  backbar(g, W, D);
  R(g, '#4a4e58', 3, 2, 6, 5);
  R(g, '#3ac870', 4, 3, 4, 1);
};
const espresso = (g: Ctx, W: number, D: number) => {
  R(g, '#2a2a30', 0, 0, W, D - 2);
  R(g, '#b8bcc4', 2, 1, W - 4, 6);
  R(g, '#e8ecf0', 2, 1, W - 4, 1);
  R(g, '#1a1a1e', 4, 5, 1, 2); R(g, '#1a1a1e', 7, 5, 1, 2);
};
const piecase = (g: Ctx, W: number, D: number) => {
  R(g, '#2a2a30', 0, 0, W, D - 2);
  R(g, '#a8d0e0', 1, 1, W - 2, 7);
  dot(g, '#c88a3a', 4, 4, 2); dot(g, '#d85a6a', 8, 5, 2);
};
/** Beer taps: a counter tile with a row of handles. */
const taps = (g: Ctx, W: number, D: number) => {
  R(g, '#5a3a28', 0, 0, W, D); R(g, '#6e4a34', 0, D - 2, W, 2);
  // The chrome tower with four tall handles, the drip tray under it, a pint poured.
  R(g, '#e8ecf0', 1, 3, W - 2, 1); R(g, '#9aa2ac', 1, 4, W - 2, 1);
  ['#c02828', '#e0b020', '#f0e8d0', '#3a8a4a'].forEach((c, i) => { R(g, '#1a1a1e', 1 + i * 3, 0, 2, 4); R(g, c, 1 + i * 3, 0, 2, 2); });
  R(g, '#2a2c30', 1, 6, W - 2, 2); for (let x = 2; x < W - 1; x += 2) R(g, '#6a727c', x, 6, 1, 2);
  R(g, '#d8a030', W - 4, 6, 3, 3); R(g, '#f4ecd8', W - 4, 6, 3, 1);
};

const stall = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#4a3420', 0, 0, W, D);
  // Awning stripes along the back, produce in crates on the front.
  for (let i = 0; i < W; i += 4) { R(g, '#c03a3a', i, 0, 2, 5); R(g, '#e8e0cc', i + 2, 0, 2, 5); }
  const goods = ['#d85a2a', '#e0c030', '#5aa03a', '#a83a5a', '#d8a050', '#7ac04a'];
  for (let i = 0; i < 4; i++) { R(g, '#6a4a2a', 2 + i * 5, 8, 4, D - 10); for (let k = 0; k < 4; k++) R(g, goods[(i * 2 + k) % goods.length], 3 + i * 5 + (k % 2) * 2, 9 + Math.floor(k / 2) * 3 + (i % 2), 2, 2); }
};
const crates = (g: Ctx, W: number, D: number) => {
  R(g, '#5a3e22', 1, 1, W - 2, D - 2); R(g, '#3a2814', 1, D / 2, W - 2, 1); R(g, '#3a2814', W / 2, 1, 1, D - 2);
};
/** A shop front in a mall: shelves of goods behind a lit glass edge. */
const rack = (g: Ctx, W: number, D: number) => {
  R(g, '#22202a', 0, 0, W, D);
  const goods = ['#c84a7a', '#4a8ac8', '#e8d8a8', '#5ab87a', '#e0a030'];
  for (let i = 0; i < W - 2; i += 3) R(g, goods[(i / 3) % goods.length], 1 + i, 2, 2, 5);
  R(g, '#a8d8f0', 0, D - 2, W, 1);
};
/** A kiosk in the concourse: a ring of glass counter round the seller, goods laid out under the glass,
 *  the till, the seller's stool in the middle, the lit sign along the back. */
const kiosk = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#2a2034', 0, 0, W, D);
  R(g, '#c88aff', 0, 0, W, 2); R(g, '#f0e0ff', 2, 0, W - 4, 1);
  // the counter: four runs of glass round a square of floor
  R(g, '#a8d0e0', 1, 3, W - 2, 4); R(g, '#a8d0e0', 1, 3, 4, D - 4); R(g, '#a8d0e0', W - 5, 3, 4, D - 4); R(g, '#a8d0e0', 1, D - 5, W - 2, 4);
  const goods = ['#c84a7a', '#4a8ac8', '#e0a030', '#5ab87a', '#e8e4ec'];
  for (let i = 0; i < 6; i++) R(g, goods[i % goods.length], 3 + i * 3, 4, 2, 2);
  for (let i = 0; i < 6; i++) R(g, goods[(i + 2) % goods.length], 3 + i * 3, D - 4, 2, 2);
  for (let k = 0; k < 2; k++) { R(g, goods[k], 2, 9 + k * 4, 2, 2); R(g, goods[k + 2], W - 4, 9 + k * 4, 2, 2); }
  R(g, '#3a3e48', 5, 7, W - 10, D - 12);
  dot(g, '#121214', W / 2, D / 2, 2); dot(g, '#c84a7a', W / 2, D / 2, 1);
  R(g, '#4a4e58', W - 8, 8, 3, 2); R(g, '#3ac870', W - 8, 8, 2, 1);
};
/** A bench: seat and back, slats; `metal` for a station's steel seats. */
const bench = (wood: string, back: string) => (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, back, 0, 0, W, 3);
  R(g, wood, 0, 3, W, D - 5);
  for (let i = 12; i < W; i += 12) R(g, back, i, 3, 1, D - 5);
};
/** A board on the wall: a timetable at a station; elsewhere a whiteboard — the roster in marker, photos
 *  and notes pinned up, magnets. Seen from above it is shallow: it hangs, it doesn't stand. */
const board = (g: Ctx, W: number, _D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 4, W - 2, 2);
  R(g, '#8a8e98', 0, 0, W, 5);
  R(g, '#e8eaee', 1, 1, W - 2, 3);
  for (let x = 3; x < W / 2; x += 4) R(g, '#3a5aa8', x, 2, 2, 1);
  R(g, '#c83a3a', W / 2 - 3, 1, 1, 1);
  R(g, '#d8c8a0', W / 2 + 1, 1, 3, 3); R(g, '#e8e0c8', W / 2 + 6, 1, 3, 2); R(g, '#a8b8d0', W / 2 + 11, 2, 3, 2);
  R(g, '#3ac870', W - 5, 1, 1, 1); R(g, '#e8b030', W - 3, 3, 1, 1);
  R(g, '#2a2c32', 2, 4, 6, 1);
};
const timetable = (g: Ctx, W: number, _D: number) => {
  R(g, '#1a1a1e', 0, 0, W, 5);
  for (let i = 0; i < 3; i++) { R(g, '#ffd23a', 2, 1 + i, W / 3, 1); R(g, '#e8e8ee', W / 2, 1 + i, W / 3, 1); }
};
const vending = (g: Ctx, W: number, D: number) => {
  R(g, '#7a1a22', 1, 0, W - 2, D - 2);
  R(g, '#a8d8f0', 2, 1, 6, D - 5);
  for (let k = 0; k < 3; k++) R(g, BOTTLES[k], 3 + k * 2, 2 + k * 2, 1, 2);
  R(g, '#e8e8ee', 9, 2, 1, 3);
};
const gurney = (g: Ctx, W: number, D: number) => {
  R(g, '#8a8e98', 1, 1, W - 2, D - 2);
  R(g, '#e8ecf0', 2, 2, W - 4, D - 4);
  R(g, '#c8d8e8', 2, 2, 6, D - 4);
};
const hbed = (g: Ctx, W: number, D: number) => {
  // Head to the wall: rails, white sheets, a pillow, a blue blanket, the monitor on the wall.
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#9aa0aa', 1, 0, W - 2, D - 1);
  R(g, '#eef0f2', 2, 1, W - 4, D - 3);
  R(g, '#ffffff', 3, 2, W - 6, 4);
  R(g, '#5a7ab0', 2, 9, W - 4, D - 12);
  R(g, '#6a8ac0', 2, 9, W - 4, 1);
  R(g, '#3ac870', W - 3, 0, 2, 1);
};
/** A cell bunk: a steel shelf bolted to the wall, a thin blue mattress, a grey blanket, a flat pillow
 *  at the head (canonical: length along x, the wall at the top). */
const cot = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, STEEL_LO, 0, 0, W, D - 1); R(g, STEEL, 0, 0, W, 1);
  R(g, '#3a4a5e', 1, 1, W - 2, D - 3);
  R(g, '#d8d8d0', 2, 2, 5, D - 5); R(g, '#b8b8b0', 2, D - 4, 5, 1);
  R(g, '#5a5a62', 8, 1, W - 9, D - 3); R(g, '#6a6a72', 8, 1, 1, D - 3);
};
const medcab = (g: Ctx, W: number, D: number) => {
  R(g, '#c8ccd4', 1, 0, W - 2, D - 3);
  R(g, '#c02828', W / 2 - 2, 3, 4, 1); R(g, '#c02828', W / 2 - 0.5, 1.5, 1, 4);
};
/**
 * An officer's desk, one workplace (canonical: back edge at the top, the chair below the left half).
 * Left half: the monitor at the back facing the chair, keyboard, mouse on its pad. Right half: case
 * papers, a folder, the phone, a mug.
 */
const workdesk = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 1);
  R(g, '#2e2a26', 0, 0, W, D - 1);
  R(g, '#5c564e', 0, 0, W, D - 3); R(g, '#6e685e', 0, 0, W, 1);
  // monitor: foot, then the screen seen from above, lit side toward the sitter
  R(g, '#1a1a1e', 5, 1, 2, 1);
  R(g, '#121216', 2, 2, 8, 2); R(g, '#6ab0ff', 3, 3, 6, 1);
  // keyboard and mouse
  R(g, '#b8bcc4', 2, 5, 7, 2); for (let x = 3; x < 8; x += 2) R(g, '#80848e', x, 5, 1, 1);
  R(g, '#26262c', 9, 5, 3, 3); R(g, '#d8dce0', 10, 5, 1, 2);
  // the other half: a case file open, the phone
  R(g, '#e8e4d8', 14, 2, 5, 4); R(g, '#a8783a', 13, 2, 1, 4); R(g, '#b8b4a8', 15, 3, 3, 1);
  R(g, '#1a1a1e', 20, 2, 3, 3); R(g, '#3ac870', 21, 3, 1, 1);
  // the screen panel along the back edge that parts the desk from the one behind it
  R(g, '#2a3242', 0, 0, W, 1);
};
const pdeskL = workdesk;
const pdeskR = (g: Ctx, W: number, D: number) => { g.save(); g.translate(W, 0); g.scale(-1, 1); workdesk(g, W, D); g.restore(); };
const pdesk = workdesk;
/** A low swing gate at the end of the front desk: posts and a rail you push through. Not solid. */
const gate = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.3)', 1, D - 3, W - 2, 2);
  R(g, '#5a544c', 0, 1, 2, D - 2); R(g, '#6e685e', 0, 1, 2, 1); // post against the desk
  R(g, '#6a645c', 2, D - 6, W - 3, 3); R(g, '#8a8478', 2, D - 6, W - 3, 1); // the half-door
  R(g, '#c9a24a', W - 2, D - 5, 1, 1);
};
/** Door mat inside the street door. */
const mat = (g: Ctx, W: number, D: number) => {
  R(g, '#241c1a', 1, 2, W - 2, D - 4); R(g, '#3a2e2a', 2, 3, W - 4, D - 6);
  for (let y = 4; y < D - 3; y += 2) R(g, '#2c2220', 2, y, W - 4, 1);
};
const printer = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 3);
  R(g, '#8a8e98', 1, 0, W - 2, D - 4); R(g, '#c8ccd4', 1, 0, W - 2, 1);
  R(g, '#3a3e48', 2, 3, W - 4, 1);
  R(g, '#f4f2ea', 3, 5, W - 6, 4); R(g, '#d8d4c8', 4, 6, W - 8, 1);
  R(g, '#3ac870', W - 3, 1, 1, 1);
};
/** Coffee corner: a low cabinet, the machine, mugs, a jar of sugar. (Not the home's coffee table.) */
const coffeept = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 3);
  R(g, '#3a2e26', 0, 0, W, D - 3); R(g, '#4e3e32', 0, 0, W, 1);
  R(g, '#1a1a1e', 1, 1, 5, 6); R(g, '#3a3a42', 2, 2, 3, 2); R(g, '#c83a2a', 4, 5, 1, 1);
  dot(g, '#e8e4d8', 8, 3, 1.4); R(g, '#3a2214', 8, 3, 1, 1);
  dot(g, '#c8b088', 10, 6, 1.4);
};
/** Water cooler: the blue bottle seen from above on its white stand. */
const water = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 3, 3, W - 4, D - 4);
  R(g, '#d8dce0', 2, 1, W - 4, D - 3);
  dot(g, '#4a88c8', W / 2, D / 2 - 1, 3.6); dot(g, '#7ab8e8', W / 2 - 1, D / 2 - 2, 1.6);
};
/** A cell's steel toilet with its little basin on top. */
const steelwc = (g: Ctx, W: number, D: number) => {
  // One steel fixture, as cells have: the washbasin in the top of the block on the wall, the bowl before it.
  const m = W / 2;
  R(g, 'rgba(0,0,0,0.35)', m - 3, 1, 8, D - 1);
  R(g, STEEL_LO, m - 4, 0, 8, 5); R(g, STEEL, m - 4, 0, 8, 4); R(g, STEEL_HI, m - 4, 0, 8, 1);
  R(g, '#4a5560', m - 2, 1, 4, 3); R(g, '#86a4b4', m - 1, 2, 2, 1); R(g, STEEL_HI, m - 1, 0, 1, 2); // basin, water, tap
  R(g, STEEL, m - 3, 5, 6, 4); R(g, STEEL, m - 2, 9, 4, 1); R(g, STEEL_HI, m - 3, 5, 1, 4); // the bowl, rounded at the front
  R(g, '#2a3038', m - 2, 6, 4, 2); R(g, '#7f9cac', m - 1, 6, 2, 1);
};
/** A cell's writing table: a steel shelf bolted to the wall, a book and a paper cup on it, its round stool fixed to the floor. */
const celltable = (g: Ctx, W: number, D: number) => {
  const m = W / 2;
  R(g, 'rgba(0,0,0,0.35)', 2, 1, W - 2, 6);
  R(g, STEEL_LO, 1, 0, W - 2, 6); R(g, STEEL, 1, 0, W - 2, 5); R(g, STEEL_HI, 1, 0, W - 2, 1);
  R(g, '#7a3a34', 2, 2, 3, 2); R(g, '#d8d2c0', 4, 2, 1, 2); R(g, '#e8e4da', W - 4, 2, 2, 2); R(g, '#5a3a22', W - 4, 2, 1, 1);
  R(g, 'rgba(0,0,0,0.35)', m - 1, D - 4, 4, 4);
  R(g, STEEL_LO, m - 2, D - 4, 4, 3); R(g, STEEL, m - 1, D - 4, 2, 3); R(g, STEEL_HI, m - 1, D - 4, 1, 1);
};
/** Cell bars along the corridor edge (canonical: the edge at the top), with their stripes of shadow. */
const barsAt = (g: Ctx, W: number, door: boolean) => {
  for (let x = 0; x < W; x += 3) R(g, 'rgba(0,0,0,0.28)', x, 2, 1, 4);
  R(g, '#2a2c32', 0, 0, W, 2);
  for (let x = 0; x < W; x += 3) { R(g, door ? '#a8b0ba' : '#8a929c', x, 0, 2, 2); R(g, '#d8e0e8', x, 0, 1, 1); }
  if (door) { R(g, '#4a4e58', 0, 0, 1, 2); R(g, '#c9a24a', W - 2, 1, 2, 1); }
};
const bars = (g: Ctx, W: number, _D: number) => barsAt(g, W, false);
const bardoor = (g: Ctx, W: number, _D: number) => barsAt(g, W, true);
/** Interview table: bare steel, a recorder with its red light, a case file, the cuff ring. */
const itable = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 3, W - 1, D - 4);
  R(g, '#4a4e58', 0, 2, W, D - 5); R(g, '#7a7e88', 0, 2, W, 1);
  R(g, '#1a1a1e', 3, 4, 5, 3); R(g, '#e83030', 4, 5, 1, 1); R(g, '#5a5e68', 6, 5, 1, 1);
  R(g, '#a8783a', 13, 4, 6, 4); R(g, '#e8e4d8', 14, 4, 4, 1);
  dot(g, STEEL_HI, W / 2, D - 4, 1);
};
/** A camera high in the corner (canonical: the wall at the top), the red light showing it's on. */
const camera = (g: Ctx, _W: number, _D: number) => {
  R(g, '#1a1a1e', 1, 0, 4, 3); R(g, '#3a3e48', 2, 1, 2, 1); R(g, '#e83030', 4, 2, 1, 1);
};
/** A staff WC's toilet: the cistern against the wall, the bowl and its seat. */
const wctoilet = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.3)', 3, 1, W - 5, D - 2);
  R(g, '#c8ccd2', 3, 0, W - 6, 3); R(g, '#eef0f2', 3, 0, W - 6, 1);
  dot(g, '#e8ecf0', W / 2, 7, 3.6); dot(g, '#a8c0d0', W / 2, 7, 2);
};
/** Basin under a mirror, the tap at the back. */
const wcbasin = (g: Ctx, W: number, _D: number) => {
  R(g, '#a8d0e0', 1, 0, W - 2, 1);
  R(g, '#d8dce0', 2, 1, W - 4, 6); R(g, '#b8c8d4', 3, 2, W - 6, 4);
  R(g, STEEL_HI, W / 2 - 1, 1, 2, 1);
};
/** The bag scanner: rollers in, the lead-curtained tunnel in the middle, rollers out, a bag going through. */
const xray = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, '#2a2c32', 0, 2, W, D - 4);
  for (let x = 1; x < W - 1; x += 2) R(g, '#5a5e68', x, 3, 1, D - 6);
  R(g, '#8a8e98', W / 3, 0, W / 3, D); R(g, '#c8ccd4', W / 3, 0, W / 3, 1);
  for (let x = W / 3 + 1; x < (2 * W) / 3 - 1; x += 2) R(g, '#3a3e48', x, 2, 1, D - 4); // the strips of the curtain
  R(g, '#7a4a2a', 3, 4, 6, 4); R(g, '#a86a3a', 3, 4, 6, 1); R(g, '#1a1a1e', 5, 3, 2, 1); // a bag on the belt
  R(g, '#3ac870', (2 * W) / 3 - 2, 1, 1, 1);
};
const judge = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.4)', 2, 2, W - 2, D - 1);
  R(g, '#3a2214', 0, 0, W, D);
  R(g, '#5a3a22', 1, 1, W - 2, D - 3);
  R(g, '#6e4a2e', 1, 1, W - 2, 1);
  R(g, '#e8e0cc', W / 2 - 4, 3, 6, 4);
  R(g, '#2a1a10', W / 2 + 5, 4, 4, 2);
};
/** The witness box: a waist-high wooden pen with its rail, the step in at the back, a chair inside. */
const witness = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 1);
  R(g, '#3a2214', 0, 0, W, D);
  R(g, '#7a5232', 0, 0, W, 1); R(g, '#7a5232', 0, 0, 1, D); R(g, '#7a5232', W - 1, 0, 1, D); R(g, '#7a5232', 0, D - 1, W, 1);
  R(g, '#2e1c12', 2, 2, W - 4, D - 4);
  R(g, '#5a3a22', 4, 3, 4, 2); R(g, '#7a2838', 4, 5, 4, 3); // the chair
  R(g, '#2e1c12', W / 2 - 1, 0, 2, 1); // the gap one steps in by
};
const ctable = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#4a2c1a', 0, 1, W, D - 2); R(g, '#5a3822', 1, 2, W - 2, 1);
  R(g, '#e8e0cc', 5, 4, 5, 5); R(g, '#d8d0bc', 18, 5, 6, 4);
};
const pew = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, '#3a2214', 0, 0, W, 3);
  R(g, '#5a3a22', 0, 3, W, D - 5);
  R(g, '#6e4a2e', 0, 3, W, 1);
};

/** A toilet cubicle: grey partitions either side, the door across the front, the bowl against the wall. */
const wcstall = (g: Ctx, W: number, D: number) => {
  R(g, '#5a6470', 0, 0, 1, D); R(g, '#5a6470', W - 1, 0, 1, D);
  R(g, '#8a96a4', 0, 0, 1, 1); R(g, '#8a96a4', W - 1, 0, 1, 1);
  // The door, ajar: a panel along the front with a gap.
  R(g, '#6e7a88', 1, D - 1, W - 5, 1);
  R(g, '#c02828', W - 6, D - 1, 1, 1);
  R(g, '#d8dce0', W / 2 - 2, 0, 4, 2);
  dot(g, '#e8ecf0', W / 2, 4, 2);
  R(g, '#a8b0b8', W / 2 - 1, 4, 2, 1);
};
const urinal = (g: Ctx, W: number, _D: number) => {
  R(g, '#5a6470', 0, 0, 1, 6); R(g, '#5a6470', W - 1, 0, 1, 6);
  R(g, '#d8dce0', W / 2 - 2, 0, 4, 4);
  R(g, '#a8b4bc', W / 2 - 1, 1, 2, 2);
  R(g, '#9aa4ac', W / 2 - 1, 0, 2, 1);
};
const vanity = (g: Ctx, W: number, _D: number) => {
  R(g, '#a8d0e0', 0, 0, W, 1);
  R(g, '#3a3e48', 0, 1, W, 5);
  R(g, '#e8ecf0', 3, 2, 6, 3);
  R(g, '#b8c4cc', 5, 3, 2, 1);
  R(g, '#c8ccd4', W - 2, 1, 2, 2);
};

// ---- the same piece, drawn for its place -----------------------------------------------------------

/** Commercial kitchen: a six-burner range with the hood's edge, a steel double sink, a steel upright
 *  fridge, a steel prep table with a cutting board. */
const range = (g: Ctx, W: number, D: number) => {
  // A steel top with four black burners, each under its grate's cross, one lit blue; the knobs in front.
  R(g, '#2a2c30', 0, 0, W, D - 1);
  R(g, STEEL, 0, 0, W, D - 3); R(g, STEEL_HI, 0, 0, W, 1);
  for (const [cx, cy] of [[3, 3], [8, 3], [3, 7], [8, 7]]) {
    dot(g, '#121214', cx, cy, 2);
    R(g, '#4a4e58', cx - 2, cy, 5, 1); R(g, '#4a4e58', cx, cy - 2, 1, 5);
  }
  R(g, '#4a8aff', 6, 7, 1, 1); R(g, '#4a8aff', 10, 7, 1, 1); R(g, '#4a8aff', 8, 5, 1, 1); R(g, '#4a8aff', 8, 9, 1, 1);
  for (let x = 2; x < W - 1; x += 3) R(g, '#e8ecf0', x, D - 2, 1, 1);
};
const ssink = (g: Ctx, W: number, D: number) => {
  R(g, STEEL, 0, 0, W, D - 1); R(g, STEEL_HI, 0, 0, W, 1);
  R(g, '#5a646e', 1, 3, W / 2 - 2, D - 6); R(g, '#5a646e', W / 2 + 1, 3, W / 2 - 2, D - 6);
  R(g, STEEL_HI, W / 2 - 1, 1, 2, 3);
};
const cfridge = (g: Ctx, W: number, D: number) => {
  R(g, STEEL, 0, 0, W, D - 1); R(g, STEEL_HI, 0, 0, W, 1);
  R(g, STEEL_LO, W / 2, 1, 1, D - 3);
  R(g, '#2a2c30', W / 2 - 2, D - 4, 1, 2); R(g, '#2a2c30', W / 2 + 2, D - 4, 1, 2);
};
const prep = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.3)', 2, 2, W - 2, D - 2);
  R(g, STEEL, 0, 0, W, D - 1); R(g, STEEL_HI, 0, 0, W, 1);
  R(g, '#c8a26a', 2, 2, Math.min(7, W - 4), Math.min(5, D - 4));
  R(g, '#e8e0cc', W - 5, D - 5, 3, 2);
};
/** Workplace: a grey desk with a monitor, keyboard and a phone; grey filing cabinets; a black swivel chair. */
const odesk = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.3)', 2, 2, W - 2, D - 2);
  R(g, '#4a4e58', 0, 0, W, D - 1); R(g, '#5a5e6a', 0, 0, W, 1);
  R(g, '#1a1c22', 3, 1, 7, 4); R(g, '#4a7ab8', 4, 2, 5, 2);
  R(g, '#2a2c32', 3, 6, 7, 2);
  R(g, '#1a1a1e', W - 6, 2, 3, 3); R(g, '#c02828', W - 5, 3, 1, 1);
  R(g, '#e8e4d8', W - 12, 3, 4, 5);
};
/** A home desk with a computer (2 × 2: the desk against the wall, the chair pulled out before it): the
 *  monitor's thin back on its stand, the keyboard and mouse, a mug, a pile of papers; the office chair
 *  turned to the desk. */
const pcdesk = (g: Ctx, W: number, D: number) => {
  const d = Math.round(D / 2); // the desk's depth; the chair stands in the other half
  // The desk: a wooden top with its lit back edge and shaded front, a shadow under it.
  R(g, 'rgba(0,0,0,0.3)', 2, 2, W - 2, d - 1);
  R(g, '#5a3c28', 1, 0, W - 2, d - 1); R(g, '#7a5638', 1, 0, W - 2, 1); R(g, '#3e2a1c', 1, d - 2, W - 2, 1);
  // The monitor facing the chair: a bezel, the lit screen with a window on it, the stand's foot.
  const mx = Math.round(W / 2) - 6;
  R(g, '#2a2c32', mx + 4, 6, 4, 2);
  R(g, '#111216', mx, 1, 12, 6);
  R(g, '#2c5a8c', mx + 1, 2, 10, 4);
  R(g, '#5a8cc0', mx + 1, 2, 10, 1);
  R(g, '#d8e4ee', mx + 2, 3, 5, 2); R(g, '#8aa4bc', mx + 2, 3, 5, 1);
  // Keyboard and mouse before it; a mug and a few papers to the sides.
  R(g, '#c8c6bc', mx + 2, 8, 8, 2); R(g, '#8a887e', mx + 3, 9, 6, 1);
  R(g, '#c8c6bc', mx + 12, 8, 2, 2);
  dot(g, '#e8e4d8', 3.5, 4.5, 1.6); R(g, '#5a2a1a', 3, 4, 1, 1);
  R(g, '#e8e4d8', W - 6, 1, 4, 5); R(g, '#c8c4b8', W - 5, 2, 3, 1); R(g, '#c8c4b8', W - 5, 4, 3, 1);
  // The office chair pulled out before it, its back away from the desk.
  const cx = Math.round(W / 2) - 4, cy = d + 1;
  dot(g, 'rgba(0,0,0,0.35)', cx + 5, cy + 6, 5);
  R(g, '#121216', cx, cy, 8, 7);
  R(g, '#2c2f38', cx, cy + 1, 1, 5); R(g, '#2c2f38', cx + 7, cy + 1, 1, 5);
  R(g, '#4a4e5c', cx + 1, cy, 6, 6); R(g, '#5c6172', cx + 1, cy, 6, 1);
  R(g, '#121216', cx, cy + 7, 8, 3); R(g, '#3a3e4a', cx + 1, cy + 7, 6, 2); R(g, '#5c6172', cx + 1, cy + 7, 6, 1);
};
const filing = (g: Ctx, W: number, D: number) => {
  R(g, '#6a6e78', 0, 0, W, D - 2); R(g, '#8a8e98', 0, 0, W, 1);
  for (let x = 6; x < W; x += 6) R(g, '#4a4e58', x, 0, 1, D - 2);
  for (let x = 2; x < W; x += 6) R(g, '#c8ccd4', x, D - 5, 2, 1);
};
/** Office chair from above: five-star base just showing, a padded seat with armrests, the back on the
 *  far side from the desk (canonical: the back at the top, the desk below). Outlined to stand off the floor. */
const ochair = (g: Ctx, W: number, D: number) => {
  dot(g, 'rgba(0,0,0,0.35)', W / 2 + 1, D / 2 + 2, 5);
  for (let a = 0; a < 5; a++) {
    const ex = W / 2 + Math.round(Math.cos(a * 1.2566 + 0.3) * 5), ey = D / 2 + 1 + Math.round(Math.sin(a * 1.2566 + 0.3) * 5);
    R(g, '#121216', ex, ey, 1, 1);
  }
  R(g, '#15161b', 1, 3, W - 2, D - 4); // outline of seat + arms
  R(g, '#2c2f38', 1, 4, 2, 5); R(g, '#2c2f38', W - 3, 4, 2, 5); // armrests
  R(g, '#4a4e5c', 3, 4, W - 6, D - 6); // seat
  R(g, '#5c6172', 3, 4, W - 6, 1);
  R(g, '#15161b', 2, 0, W - 4, 4); // back
  R(g, '#3a3e4a', 3, 1, W - 6, 2);
  R(g, '#5c6172', 3, 1, W - 6, 1);
};
const rchair = (g: Ctx, W: number, D: number) => {
  // Upholstered dining chair: a curved wooden back, a padded burgundy seat, a leg at each corner.
  R(g, 'rgba(0,0,0,0.3)', 3, 3, W - 4, D - 4);
  R(g, '#2a1810', 2, 1, W - 4, 2); R(g, '#5a3a22', 3, 1, W - 6, 1);
  R(g, '#2a1810', 2, 3, W - 4, D - 5);
  R(g, '#7a2838', 3, 4, W - 6, D - 7);
  R(g, '#b04a5e', 3, 4, W - 6, 1);
  R(g, '#5a1a28', 3, D - 4, W - 6, 1);
  for (const [x, y] of [[2, 3], [W - 3, 3], [2, D - 3], [W - 3, D - 3]]) R(g, '#111018', x, y, 1, 1);
};
/** Shop floor: a glass-door drinks cooler lit from inside, a two-sided gondola of goods, a checkout with
 *  a belt and a till. */
const cooler = (g: Ctx, W: number, D: number) => {
  R(g, '#2a2c34', 0, 0, W, D - 1);
  R(g, '#bfe8f8', 1, 1, W - 2, D - 4);
  for (let x = 2; x < W - 2; x += 2) R(g, BOTTLES[(x / 2) % BOTTLES.length], x, 2, 1, D - 6);
  R(g, '#e8f8ff', 1, 1, W - 2, 1);
};
const gondola = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.3)', 2, 2, W - 2, D - 2);
  R(g, '#d8dce4', 0, 0, W, D - 1);
  const goods = ['#e05a3a', '#3a8ac8', '#e8c040', '#6ab84a', '#c84a8a', '#e8e0cc'];
  for (let x = 1; x < W - 1; x += 3) { R(g, goods[(x / 3 | 0) % goods.length], x, 1, 2, 3); R(g, goods[((x / 3 | 0) + 2) % goods.length], x, 5, 2, 3); }
};
/** A checkout: the light counter, the black belt with shopping riding on it, the till with its lit display. */
const checkout = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, '#5a5e68', 0, 0, W, D - 1);
  R(g, '#a8acb4', 0, 0, W, D - 3); R(g, '#c8ccd4', 0, 0, W, 1);
  R(g, '#121214', 1, 5, W - 2, 4);
  for (let x = 2; x < W - 1; x += 3) R(g, '#2a2c32', x, 5, 1, 4);
  R(g, '#e05a3a', 2, 6, 2, 2); R(g, '#e8c040', 5, 6, 3, 2); R(g, '#3a8ac8', 9, 7, 1, 1);
  R(g, '#2a2c32', W - 5, 1, 4, 3); R(g, '#3ac870', W - 4, 1, 2, 1);
};
/** Counters: a bar's dark wood with a brass rail; a diner's formica with a chrome edge; a service
 *  counter (reception, ticket hall, front desk) in grey laminate with a raised top. */
const barcounter = (g: Ctx, W: number, D: number) => {
  R(g, '#2a1810', 0, 0, W, D); R(g, '#5a3420', 0, 1, W, D - 4); R(g, '#7a4a2c', 0, 1, W, 1);
  R(g, '#c8a040', 0, D - 2, W, 1);
};
const dcounter = (g: Ctx, W: number, D: number) => {
  R(g, '#8a2a2e', 0, 0, W, D); R(g, '#e8e0d0', 0, 1, W, D - 4); R(g, '#d8d0bc', 0, 4, W, 1);
  R(g, STEEL_HI, 0, D - 3, W, 1);
};
/** A front desk: the staff's worktop (top, canonical), a glass screen, the public's ledge (bottom). */
const scounter = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 0, D - 1, W, 1);
  R(g, '#3e3a36', 0, 0, W, D - 1);
  R(g, '#6a645c', 0, 1, W, D - 7); R(g, '#7a746a', 0, 1, W, 1);
  R(g, '#2a3a44', 0, D - 6, W, 2); R(g, '#a8d8ec', 0, D - 6, W, 1); // glass, its top edge catching light
  R(g, '#5a544c', 0, D - 4, W, 3); R(g, '#6e685e', 0, D - 4, W, 1);
};
/** The same desk with a duty officer's place: monitor facing the staff side, keyboard and mouse, phone. */
const fdesk = (g: Ctx, W: number, D: number) => {
  scounter(g, W, D);
  R(g, '#1a1a1e', 4, 4, 4, 1); // monitor foot
  R(g, '#121216', 2, 5, 8, 1); R(g, '#6ab0ff', 3, 4, 6, 1); // screen edge-on, its glow toward the officer
  R(g, '#b8bcc4', 2, 2, 6, 1); R(g, '#8a8e98', 3, 2, 1, 1); R(g, '#8a8e98', 5, 2, 1, 1);
  R(g, '#d8dce0', 9, 2, 1, 1);
  R(g, '#d8c060', W - 3, D - 3, 1, 1); // bell for the public
};
/** Back rooms: plastic crates (food and drink), steel shelving with cartons. */
const crates2 = (g: Ctx, W: number, D: number) => {
  for (let x = 0; x + 5 <= W; x += 6) { R(g, x % 12 ? '#3a6a9a' : '#c8402a', x + 1, 1, 5, D - 3); R(g, '#1a1a1e', x + 2, 2, 3, 1); }
};
const shelving = (g: Ctx, W: number, D: number) => {
  R(g, STEEL_LO, 0, 0, W, D - 2);
  for (let x = 1; x + 4 < W; x += 5) R(g, '#b08a5a', x, 1, 4, D - 5);
  R(g, STEEL, 0, 0, W, 1);
};

/**
 * A bank teller's window, back (the teller's side) on top: a wooden counter, the worktop with papers and a
 * stamp, a pane of glass along the customer's edge with the pass-through slot under it.
 */
const teller = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 3, W - 1, D - 3);
  R(g, '#3e2c1e', 0, 1, W, D - 2);
  R(g, '#6a4e34', 0, 1, W, 4); R(g, '#7e6040', 0, 1, W, 1);
  R(g, '#e8e0cc', 2, 2, 3, 2); R(g, '#2a2a30', 7, 2, 2, 2); R(g, '#a8262e', 7, 2, 2, 1);
  R(g, '#2a3e4a', 0, D - 5, W, 1); R(g, '#9ed0e6', 0, D - 4, W, 1); R(g, '#d8f0fa', 1, D - 4, 3, 1);
  R(g, '#1a1410', 4, D - 3, 4, 1);
  R(g, '#2a1c12', W - 1, 1, 1, D - 2);
};
/** A cash machine against the wall: steel body, the green screen, the keypad, the card slot in brass. */
const atm = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, STEEL_LO, 1, 0, W - 2, D - 2); R(g, STEEL, 1, 0, W - 2, 1);
  R(g, '#1a2a24', 3, 1, W - 6, 4); R(g, '#3ac890', 4, 2, W - 8, 2);
  for (let k = 0; k < 3; k++) R(g, '#d8dce4', 3 + k * 2, 6, 1, 1);
  R(g, '#c9a24a', W - 4, 6, 2, 1);
};
/** Safe-deposit boxes, a wall of them: small steel doors in rows, each with its brass keyhole. */
const safebox = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, '#5a5e66', 0, 0, W, D - 3); R(g, STEEL_HI, 0, 0, W, 1);
  for (let x = 1; x + 3 <= W; x += 4) for (let y = 2; y + 2 <= D - 3; y += 3) { R(g, '#7a7e88', x, y, 3, 2); R(g, '#c9a24a', x + 1, y + 1, 1, 1); }
};

/** Draws a venue piece (`flip`: mirrored along its wall); false if `kind` isn't one of them (the game's painter takes it). */
export function paintVenue(g: Ctx, kind: string, x: number, y: number, w: number, h: number, side: Side, tone?: Tone, flip = false): boolean {
  const thing = THINGS[kind];
  if (thing) { const t = toned(tone); framed(g, x, y, w, h, side, (W, D) => thing(g, W, D, t)); return true; }
  const F: Record<string, (g: Ctx, W: number, D: number) => void> = {
    ...STATION_THINGS,
    range, ssink, cfridge, prep, odesk, pcdesk, filing, ochair, rchair, cooler, gondola, checkout, barcounter, dcounter, scounter, crates2, shelving,
    wcstall, urinal, vanity, backbar, till, espresso, piecase, taps, stall, crates, rack, kiosk, board, timetable, vending, gurney, hbed, cot, medcab, pdesk, pdeskL, pdeskR, fdesk, gate, mat, printer, coffeept, water, steelwc, celltable, bars, bardoor, itable, camera, wctoilet, wcbasin, xray, judge, witness, ctable, pew, teller, atm, safebox,
    mbench: bench('#6a5a7a', '#4a3e58'), sbench: bench('#8a8e98', '#5a5e68'), wbench: bench('#4a6a7a', '#34505e'),
  };
  if (F[kind]) { framed(g, x, y, w, h, side, (W, D) => { if (flip) { g.translate(W, 0); g.scale(-1, 1); } F[kind](g, W, D); }); return true; }
  switch (kind) {
    case 'ticket': register(g, x, y, w, h); return true;
    case 'cross': R(g, '#a83a3a', x + 4, y + 1, 4, 10); R(g, '#a83a3a', x + 1, y + 4, 10, 4); return true;
    case 'arch': R(g, '#6a6e78', x, y + 1, 2, 10); R(g, '#6a6e78', x + 10, y + 1, 2, 10); R(g, '#8a8e98', x, y + 1, 12, 2); R(g, '#3ac870', x + 5, y + 1, 2, 1); return true;
    case 'rail': R(g, '#3a2214', x, y + 5, w, 2); R(g, '#6e4a2e', x, y + 5, w, 1); R(g, '#2a1a10', x + 5, y + 4, 2, 4); return true;
    case 'stool': stool(g, x, y); return true;
    case 'booth': booth(g, x, y, w, h, side); return true;
    case 'dtable': dinerTable(g, x, y, w, h); return true;
    case 'btable': barTable(g, x, y, w, h); return true;
    case 'rtable': clothTable(g, x, y, w, h, false); return true;
    case 'table2': clothTable(g, x, y, w, h, true); return true;
    case 'pool': pool(g, x, y, w, h); return true;
    case 'jukebox': jukebox(g, x, y); return true;
    case 'podium': podium(g, x, y); return true;
    case 'register': register(g, x, y, w, h); return true;
    default: return false;
  }
}

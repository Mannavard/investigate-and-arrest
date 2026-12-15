/**
 * Lab (dev only): furniture of bars, restaurants and diners, drawn from above in code. Pieces the game's
 * own furniture set doesn't have: stools, booths, diner and restaurant tables, a pool table, a jukebox,
 * the host's stand, the till. `side` is where the piece's back is (a booth's backrest, the stand's lamp).
 */
import type { Side } from '../../src/core/types';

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

function jukebox(g: Ctx, x: number, y: number) {
  R(g, 'rgba(0,0,0,0.4)', x + 2, y + 2, 11, 11);
  R(g, '#4a2a1a', x + 1, y + 1, 10, 10);
  dot(g, '#ff8a3a', x + 6, y + 4, 3);
  R(g, '#c84aa0', x + 2, y + 6, 8, 1);
  R(g, '#3ac8e0', x + 2, y + 8, 8, 1);
  R(g, '#ffd27a', x + 5, y + 3, 2, 1);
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
  R(g, '#b8bcc4', 1, 3, W - 2, 2);
  ['#c02828', '#e0b020', '#2a2a30', '#3a8a4a'].forEach((c, i) => R(g, c, 2 + i * 2, 1, 1, 3));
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
const kiosk = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#3a2a4a', 0, 0, W, D);
  R(g, '#e8e4ec', 2, 2, W - 4, D - 4);
  for (let i = 0; i < 4; i++) R(g, ['#c84a7a', '#4a8ac8', '#e0a030', '#5ab87a'][i], 4 + (i % 2) * 9, 4 + Math.floor(i / 2) * 9, 6, 6);
  R(g, '#c88aff', 0, 0, W, 1);
};
/** A bench: seat and back, slats; `metal` for a station's steel seats. */
const bench = (wood: string, back: string) => (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 1, 2, W - 1, D - 2);
  R(g, back, 0, 0, W, 3);
  R(g, wood, 0, 3, W, D - 5);
  for (let i = 12; i < W; i += 12) R(g, back, i, 3, 1, D - 5);
};
const board = (g: Ctx, W: number, _D: number) => {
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
const cot = (g: Ctx, W: number, D: number) => {
  R(g, '#4a4c52', 0, 1, W, D - 2);
  R(g, '#6a6c64', 1, 2, W - 2, D - 4);
  R(g, '#8a8a80', 1, 2, 5, D - 4);
};
const medcab = (g: Ctx, W: number, D: number) => {
  R(g, '#c8ccd4', 1, 0, W - 2, D - 3);
  R(g, '#c02828', W / 2 - 2, 3, 4, 1); R(g, '#c02828', W / 2 - 0.5, 1.5, 1, 4);
};
const pdesk = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.35)', 2, 2, W - 2, D - 2);
  R(g, '#3a3e48', 0, 0, W, D - 1);
  R(g, '#4a4e5a', 1, 1, W - 2, D - 3);
  R(g, '#1a1c22', 4, 1, 7, 5); R(g, '#5a8ac8', 5, 2, 5, 3);
  R(g, '#e8e4d8', W - 10, 4, 6, 4);
};
const xray = (g: Ctx, W: number, D: number) => {
  R(g, '#2a2c32', 0, 1, W, D - 2);
  R(g, '#5a5e68', 1, 3, W - 2, 6);
  R(g, '#1a1c22', 2, 4, W - 4, 4);
};
const judge = (g: Ctx, W: number, D: number) => {
  R(g, 'rgba(0,0,0,0.4)', 2, 2, W - 2, D - 1);
  R(g, '#3a2214', 0, 0, W, D);
  R(g, '#5a3a22', 1, 1, W - 2, D - 3);
  R(g, '#6e4a2e', 1, 1, W - 2, 1);
  R(g, '#e8e0cc', W / 2 - 4, 3, 6, 4);
  R(g, '#2a1a10', W / 2 + 5, 4, 4, 2);
};
const witness = (g: Ctx, W: number, D: number) => {
  R(g, '#3a2214', 0, 0, W, D); R(g, '#5a3a22', 2, 2, W - 4, D - 4);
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
const STEEL = '#9aa2ac', STEEL_HI = '#c8d0d8', STEEL_LO = '#6a727c';

/** Commercial kitchen: a six-burner range with the hood's edge, a steel double sink, a steel upright
 *  fridge, a steel prep table with a cutting board. */
const range = (g: Ctx, W: number, D: number) => {
  R(g, '#2a2c30', 0, 0, W, D - 1);
  R(g, STEEL_LO, 0, 0, W, 2);
  for (let i = 0; i < 6; i++) { const cx = 2 + (i % 3) * 3.5, cy = 4 + Math.floor(i / 3) * 3.5; dot(g, '#1a1a1e', cx + 1, cy, 1); R(g, '#3a3c42', cx + 1, cy, 1, 1); }
  R(g, '#e86a2a', 5, 4, 1, 1);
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
const filing = (g: Ctx, W: number, D: number) => {
  R(g, '#6a6e78', 0, 0, W, D - 2); R(g, '#8a8e98', 0, 0, W, 1);
  for (let x = 6; x < W; x += 6) R(g, '#4a4e58', x, 0, 1, D - 2);
  for (let x = 2; x < W; x += 6) R(g, '#c8ccd4', x, D - 5, 2, 1);
};
const ochair = (g: Ctx, W: number, D: number) => {
  dot(g, 'rgba(0,0,0,0.3)', W / 2 + 1, D / 2 + 1, 4);
  for (let a = 0; a < 5; a++) R(g, '#2a2a30', W / 2 + Math.round(Math.cos(a * 1.26) * 4), D / 2 + Math.round(Math.sin(a * 1.26) * 4), 1, 1);
  dot(g, '#1e1e24', W / 2, D / 2 + 1, 3);
  R(g, '#2a2a32', W / 2 - 3, 1, 6, 2);
};
const rchair = (g: Ctx, W: number, D: number) => {
  // Upholstered dining chair: dark wood frame, burgundy seat, a curved back.
  R(g, 'rgba(0,0,0,0.3)', 3, 3, W - 5, D - 5);
  R(g, '#2a1810', 2, 1, W - 4, 3);
  R(g, '#3a2214', 2, 4, W - 4, D - 6);
  R(g, '#7a2838', 3, 5, W - 6, D - 8);
  R(g, '#94344a', 3, 5, W - 6, 1);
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
const checkout = (g: Ctx, W: number, D: number) => {
  R(g, '#3a3e48', 0, 0, W, D - 1);
  R(g, '#1a1c20', 1, 4, W - 2, 3);
  R(g, '#2a2c30', 1, 5, W - 2, 1);
  R(g, '#6a6e78', W - 5, 1, 4, 3); R(g, '#3ac870', W - 4, 1, 2, 1);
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
const scounter = (g: Ctx, W: number, D: number) => {
  R(g, '#3a3e48', 0, 0, W, D); R(g, '#8a8e98', 0, D - 4, W, 3); R(g, '#a8acb6', 0, D - 4, W, 1);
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

/** Draws a venue piece; false if `kind` isn't one of them (the game's painter takes it). */
export function paintVenue(g: Ctx, kind: string, x: number, y: number, w: number, h: number, side: Side): boolean {
  const F: Record<string, (g: Ctx, W: number, D: number) => void> = {
    range, ssink, cfridge, prep, odesk, filing, ochair, rchair, cooler, gondola, checkout, barcounter, dcounter, scounter, crates2, shelving,
    wcstall, urinal, vanity, backbar, till, espresso, piecase, taps, stall, crates, rack, kiosk, board, vending, gurney, hbed, cot, medcab, pdesk, xray, judge, witness, ctable, pew,
    mbench: bench('#6a5a7a', '#4a3e58'), sbench: bench('#8a8e98', '#5a5e68'), wbench: bench('#4a6a7a', '#34505e'),
  };
  if (F[kind]) { framed(g, x, y, w, h, side, (W, D) => F[kind](g, W, D)); return true; }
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

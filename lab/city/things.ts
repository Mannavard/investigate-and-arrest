/**
 * Lab (dev only): the city's own furniture beyond the game's set — the things homes, shops, bars,
 * wards and courts have that a hiding house doesn't: a sideboard, a record player, a cat asleep in its
 * basket, a dishwasher left open, a dartboard, an ATM, dryers... Drawn from above in code, 12 px a tile,
 * in the canonical frame of venue.ts: W along the wall, D into the room, the wall at the top.
 * Things hung on a wall (a clock, a dartboard, a menu, a flag) are drawn upright, as one sees them.
 * Home pieces take the household's tone (its upholstery, bedding and wood) like the game's furniture.
 */
import type { Tone } from '../../src/render/furniture';

type Ctx = CanvasRenderingContext2D;
type Painter = (g: Ctx, W: number, D: number, t: Required<Pick<Tone, Cols>> & { seed: number }) => void;
type Cols = 'wood' | 'woodDark' | 'woodLight' | 'red' | 'redDark' | 'redLight' | 'pink' | 'pinkLight' | 'pinkDark' | 'chair' | 'chairLight' | 'chairDark' | 'rug' | 'rugEdge';

const R = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const dot = (g: Ctx, c: string, cx: number, cy: number, r: number) => {
  g.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) { const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6)); g.fillRect(Math.round(cx) - half, Math.round(cy + dy), half * 2 + 1, 1); }
};
const shadow = (g: Ctx, x: number, y: number, w: number, h: number) => R(g, 'rgba(0,0,0,0.35)', x, y, w, h);

const INK = '#111018', WHITE = '#e6e2d6', CREAM = '#f0e8d0', STEEL = '#a8b0b8', STEEL_LO = '#6a727c', STEEL_HI = '#d8e0e8';
const GLASS = '#8fc4e8', BRASS = '#e8b23a', GREEN = '#4f8a3c', BLUE = '#4f78a8';
const COUNTER = '#c8c4bc';

/** A kitchen worktop tile, the base of the things that stand on one. */
const worktop = (g: Ctx, W: number, D: number, t: { wood: string }) => {
  R(g, t.wood, 0, D - 3, W, 3);
  R(g, COUNTER, 0, 0, W, D - 3);
  R(g, '#b0aca4', 0, 0, W, 1);
};

export const THINGS: Record<string, Painter> = {
  // ---- kitchen ----
  /** A little table under the kitchen window and two folding chairs at its ends, a cushion on each; a jug of flowers. */
  bistro: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    const tx = Math.round(W / 2) - 4;
    R(g, '#b85a2a', tx, 0, 8, D - 3); R(g, '#d8784a', tx, 0, 8, 1); R(g, '#8a3e1a', tx, D - 4, 8, 1);
    dot(g, WHITE, tx + 4, 3, 1.4); R(g, '#d85a7a', tx + 3, 2, 1, 1); R(g, '#c8a8e8', tx + 5, 2, 1, 1);
    for (const cx of [tx - 5, tx + 9]) {
      R(g, '#8a3e1a', cx, 1, 4, 6); R(g, '#d8784a', cx, 1, 4, 1);
      R(g, '#4a78a8', cx + 1, 2, 2, 4); R(g, WHITE, cx + 1, 3, 2, 1);
    }
  },
  // ---- bathroom ----
  /** A bath mat on the tiles, its pile and a fringe of tufts. */
  bathmat: (g, W, D) => {
    R(g, '#7a4a5a', 1, 2, W - 2, D - 4);
    R(g, '#9a6a7a', 2, 3, W - 4, D - 6);
    for (let x = 2; x < W - 2; x += 2) { R(g, '#7a4a5a', x, 1, 1, 1); R(g, '#7a4a5a', x, D - 2, 1, 1); }
  },
  // ---- living room ----
  /** A sideboard: a lace runner along its top, a vase of flowers, a framed photo; glass doors at the front. */
  sideboard: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, t.woodDark, 0, 0, W, D - 1);
    R(g, t.wood, 1, 1, W - 2, D - 4);
    R(g, t.woodLight, 1, 1, W - 2, 1);
    R(g, CREAM, 3, 3, W - 6, 2); // the runner
    dot(g, BLUE, 6, 4, 1.6); R(g, '#d85a7a', 5, 2, 1, 1); R(g, BRASS, 7, 2, 1, 1); R(g, GREEN, 6, 2, 1, 1); // vase, flowers
    R(g, BRASS, W - 9, 2, 4, 3); R(g, '#3a5a7a', W - 8, 3, 2, 1); // the photo
    R(g, '#2a3440', 1, D - 3, W - 2, 2); R(g, GLASS, 2, D - 3, W / 2 - 3, 1); R(g, GLASS, W / 2 + 1, D - 3, W / 2 - 3, 1); // glass doors
  },
  /** A side table by the sofa: round, a lamp's shade on it (lit from inside), a paperback left open. */
  sidetable: (g, W, D, t) => {
    shadow(g, 3, 3, W - 4, D - 4);
    dot(g, t.woodDark, W / 2, D / 2, 4);
    dot(g, t.wood, W / 2, D / 2, 3.4);
    R(g, t.woodLight, W / 2 - 2, D / 2 - 3, 4, 1);
    dot(g, '#e8d4a0', W / 2 - 1, D / 2 - 1, 1.8); R(g, '#fff4d0', W / 2 - 1, D / 2 - 1, 1, 1); // the shade
    R(g, '#3a5a8a', W / 2 + 1, D / 2 + 1, 3, 2); R(g, CREAM, W / 2 + 1, D / 2 + 1, 1, 2); // the book
  },
  /** A record player on its cabinet: the black disc with its grooves, the red label, the silver arm. */
  stereo: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, t.woodDark, 0, 0, W, D - 1);
    R(g, t.wood, 1, 1, W - 2, D - 3);
    R(g, t.woodLight, 1, 1, W - 2, 1);
    dot(g, '#4a4650', 5, 5, 3.6);
    dot(g, INK, 5, 5, 3);
    R(g, '#3a3840', 3, 5, 1, 1); R(g, '#3a3840', 6, 3, 1, 1);
    R(g, '#e8586a', 4, 4, 2, 2); R(g, WHITE, 5, 5, 1, 1);
    R(g, STEEL_HI, 9, 2, 2, 2); R(g, STEEL_HI, 9, 4, 1, 2); R(g, STEEL_HI, 8, 6, 1, 1); // the arm
  },
  /** A little table by the armchair: the telephone on it, its handset across, a notepad and pencil. */
  phonetable: (g, W, D, t) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, t.woodDark, 1, 1, W - 2, D - 2);
    R(g, t.woodLight, 2, 2, W - 4, D - 4);
    R(g, INK, 2, 3, 6, 5); R(g, '#4a4650', 3, 4, 4, 3); dot(g, '#d8d4c8', 5, 5, 1); // the base and its dial
    R(g, INK, 2, 2, 6, 2); R(g, '#4a4650', 2, 2, 1, 2); R(g, '#4a4650', 7, 2, 1, 2); // the handset
    R(g, WHITE, 7, 7, 3, 3); R(g, '#c8283a', 8, 8, 2, 1);
  },
  /** A round wooden dining table, a chair pushed in on each side, two places laid. */
  dining: (g, W, D, t) => {
    const cx = W / 2, cy = D / 2;
    const chair = (x: number, y: number, w: number, h: number) => { R(g, t.woodDark, x, y, w, h); R(g, t.wood, x + 1, y + 1, w - 2, h - 2); };
    chair(cx - 3, 0, 6, 3); chair(cx - 3, D - 3, 6, 3); chair(0, cy - 3, 3, 6); chair(W - 3, cy - 3, 3, 6);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(cx + 1, cy + 1, 8.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = t.woodDark; g.beginPath(); g.arc(cx, cy, 8.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = t.woodLight; g.beginPath(); g.arc(cx, cy, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = t.wood; g.beginPath(); g.arc(cx, cy, 7.5, 0.2, Math.PI - 0.2); g.fill();
    dot(g, CREAM, cx - 3, cy - 3, 1.6); R(g, '#c8c4bc', cx - 3, cy - 3, 1, 1);
    dot(g, CREAM, cx + 3, cy + 3, 1.6); R(g, '#c8c4bc', cx + 3, cy + 3, 1, 1);
    R(g, BRASS, cx - 1, cy, 2, 1); R(g, CREAM, cx - 1, cy - 2, 1, 2);
  },
  /** A grandfather clock against the wall, seen from the front: the dial, its hands, the pendulum. */
  clock: (g, W, D, t) => {
    shadow(g, 3, 2, W - 5, D - 2);
    R(g, t.woodDark, 2, 0, W - 4, D - 1);
    R(g, t.wood, 3, 1, W - 6, D - 3);
    dot(g, CREAM, W / 2, 4, 2.6); R(g, INK, W / 2, 2, 1, 3); R(g, INK, W / 2, 4, 2, 1);
    R(g, '#2a1a10', W / 2 - 1, 7, 3, D - 9); dot(g, BRASS, W / 2, D - 3, 1);
  },
  /** A cat asleep, curled up in its wicker basket, drawn pixel by pixel: the rim, the cushion, the
   *  cat's round back, its head with two ears and shut eyes at the top, the tail wrapped round the front. */
  cat: (g, W, D, t) => {
    const cols = [['#d8843a', '#a85a20'], ['#8a8a92', '#4a4a52'], ['#3a3840', '#111018'], ['#e8e0d0', '#9a9080']];
    const [fur, dark] = cols[t.seed % cols.length];
    const C: Record<string, string> = { b: '#3a2414', w: '#9a7040', p: t.pinkDark, f: fur, d: dark };
    const map = [
      '..bbbbbbbb..',
      '.bwwwwdwwdwb',
      'bwpppffffffb',
      'bwpffffdffdb',
      'bwffffffffwb',
      'bwfdfffffpwb',
      'bwffdffffpwb',
      'bwpffffffdwb',
      'bwpddddddpwb',
      '.bwppppppwb.',
      '.bbwwwwwwbb.',
      '..bbbbbbbb..',
    ];
    const ox = Math.round((W - 12) / 2), oy = Math.round((D - 12) / 2);
    map.forEach((row, y) => [...row].forEach((ch, x) => { if (C[ch]) R(g, C[ch], ox + x, oy + y, 1, 1); }));
  },

  // ---- bedroom ----
  /** A single bed: the headboard, one pillow, the blanket turned down. */
  single: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 1);
    R(g, t.woodDark, 0, 0, W, D);
    R(g, t.woodLight, 1, 1, W - 2, 1);
    R(g, WHITE, 1, 3, W - 2, D - 4);
    R(g, '#ffffff', 2, 4, W - 4, 4); R(g, '#d8d4cc', 2, 7, W - 4, 1);
    R(g, t.pink, 0, D * 0.42, W, D * 0.58);
    R(g, t.pinkLight, 0, D * 0.42, W, 2);
    R(g, t.pinkDark, 0, D - 1, W, 1);
  },
  /** A cot: a white rail round it with bars, a pale blue mattress, a little pillow, a teddy. */
  crib: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, '#8a867e', 1, 0, W - 2, D - 1);
    R(g, '#ffffff', 1, 0, W - 2, 1); R(g, '#ffffff', 1, D - 2, W - 2, 1); R(g, '#ffffff', 1, 0, 1, D - 1); R(g, '#ffffff', W - 2, 0, 1, D - 1);
    R(g, '#a8c8e0', 2, 1, W - 4, D - 3);
    for (let x = 3; x < W - 2; x += 2) R(g, '#ffffff', x, D - 3, 1, 1);
    R(g, '#f0f0f8', 3, 2, 4, 2);
    dot(g, '#b8864a', W - 4, D - 5, 1.2); R(g, '#b8864a', W - 6, D - 7, 1, 1); R(g, '#b8864a', W - 3, D - 7, 1, 1);
  },
  /** An ironing board standing out from the wall, its nose pointed, the iron upright at the wide end. */
  ironing: (g, W, D) => {
    const top = 3, hh = 6;
    shadow(g, 2, top + 2, W - 5, hh);
    R(g, '#3a3640', 1, top, W - 6, hh);
    for (let k = 0; k < 5; k++) R(g, '#3a3640', W - 5 + k, top + 1 + k / 2, 1, hh - 2 - k);
    R(g, '#a8c8dc', 2, top + 1, W - 8, hh - 2);
    for (let k = 0; k < 4; k++) R(g, '#a8c8dc', W - 6 + k, top + 2 + k / 2, 1, hh - 4 - k);
    for (let x = 4; x < W - 6; x += 3) { R(g, '#7aa0bc', x, top + 2, 1, 1); R(g, '#7aa0bc', x + 1, top + 4, 1, 1); }
    R(g, INK, 2, top + 1, 5, 4); R(g, '#d8dce0', 3, top + 1, 3, 3); R(g, '#c8283a', 5, top + 2, 1, 1); R(g, INK, 3, top + 2, 2, 1);
  },
  /** A dressing table: the round mirror upright at the back, scent bottles, a hairbrush, a jewel box. */
  vanitytable: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, t.woodDark, 0, 0, W, D - 1);
    R(g, t.wood, 1, 1, W - 2, D - 3);
    R(g, t.woodLight, 1, D - 4, W - 2, 1);
    dot(g, BRASS, W / 2, 3, 3); dot(g, GLASS, W / 2, 3, 2); R(g, '#e8f4fc', W / 2 - 1, 2, 1, 1);
    R(g, '#d85a8a', 3, 4, 2, 3); R(g, BRASS, 3, 4, 2, 1);
    R(g, '#8ac8a8', 6, 5, 1, 2);
    R(g, '#2a1a10', W - 8, 6, 4, 1); R(g, '#c8a070', W - 5, 5, 2, 3); // hairbrush
    R(g, '#7a2a5a', W - 4, 2, 3, 2);
  },
  /** A wicker laundry basket, its lid pushed back, a shirt's sleeve hanging over the rim. */
  hamper: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, '#5a3a18', 1, 0, W - 2, D - 1);
    R(g, '#c89a5a', 2, 1, W - 4, D - 3);
    for (let y = 1; y < D - 2; y++) for (let x = 2 + (y % 2); x < W - 2; x += 2) R(g, '#9a7642', x, y, 1, 1);
    R(g, '#3a2a18', 3, 2, W - 6, D - 5);
    R(g, WHITE, 3, 2, 3, 3); R(g, BLUE, 5, 3, 3, 3); R(g, '#c88aa8', 4, 5, 3, 2);
    R(g, BLUE, W - 3, D - 5, 2, 4); R(g, '#2e4a6e', W - 3, D - 2, 2, 1);
  },

  // ---- kitchen ----
  /** A dishwasher with its door down: the rack pulled out, plates standing in it. */
  dishwasher: (g, W, D) => {
    R(g, COUNTER, 0, 0, W, 4); R(g, '#b0aca4', 0, 0, W, 1);
    R(g, '#3a3e48', 0, 4, W, D - 4);
    R(g, STEEL, 1, 5, W - 2, D - 6);
    for (let x = 2; x < W - 2; x += 2) { R(g, WHITE, x, 6, 1, D - 8); R(g, '#c8c4bc', x, D - 3, 1, 1); }
    R(g, '#3ac870', W - 2, 1, 1, 1);
  },
  /** The worktop with a microwave on it: dark door glass, the keypad, a plate turning inside. */
  micro: (g, W, D, t) => {
    worktop(g, W, D, t);
    R(g, INK, 1, 1, W - 2, 7);
    R(g, '#3a3e48', 2, 2, W - 2, 5);
    R(g, '#1a2028', 2, 3, 6, 3); dot(g, '#e8c878', 5, 4, 1);
    R(g, '#3ac870', W - 3, 3, 1, 1); R(g, '#8a8e98', W - 3, 5, 1, 1);
  },
  /** The worktop with the kettle, two mugs and the bread board. */
  kettle: (g, W, D, t) => {
    worktop(g, W, D, t);
    dot(g, INK, 4, 4, 2.6); dot(g, '#c8283a', 4, 4, 2); R(g, '#e8586a', 3, 3, 1, 1); R(g, INK, 7, 3, 2, 1); // kettle and spout
    dot(g, WHITE, 9, 6, 1.2); R(g, '#4a2e18', 9, 6, 1, 1);
    dot(g, BLUE, 9, 2, 1.1);
  },

  // ---- bathroom ----
  /** A heated towel rail on the wall, a towel over each bar. */
  towels: (g, W, D) => {
    R(g, STEEL_LO, 1, 0, W - 2, 2); R(g, STEEL_HI, 1, 0, W - 2, 1);
    R(g, STEEL_LO, 1, 0, 1, 4); R(g, STEEL_LO, W - 2, 0, 1, 4);
    R(g, '#c8283a', 2, 2, 4, D - 5); R(g, '#e84a5a', 2, 2, 4, 1); R(g, '#8a1a2a', 2, D - 4, 4, 1);
    R(g, WHITE, 6, 2, 4, D - 6); R(g, '#ffffff', 6, 2, 4, 1); R(g, '#b8b4a8', 6, D - 5, 4, 1);
  },
  /** A bathroom shelf: towels folded in two stacks, a bottle of shampoo, a glass with toothbrushes. */
  cabinet: (g, W, D) => {
    shadow(g, 1, 2, W - 1, D - 3);
    R(g, '#4a2e18', 0, 0, W, D - 2);
    R(g, '#7a4e2a', 1, 1, W - 2, D - 4);
    const stack = (x: number, c: string, d: string) => { R(g, d, x, 2, 4, 6); R(g, c, x, 2, 4, 1); R(g, c, x, 4, 4, 1); R(g, c, x, 6, 4, 1); };
    stack(1, '#ffffff', '#b8b4a8');
    stack(5, '#6aa8d8', '#3a6a98');
    R(g, '#5ab88a', 9, 2, 2, 5); R(g, '#ffffff', 9, 2, 2, 1);
    R(g, '#e84a5a', 9, 8, 1, 1); R(g, '#4a9ae8', 10, 8, 1, 1);
  },

  // ---- hall, storage ----
  /** A bench in the hall: its cushion, a hat left on it, a pair of boots under the end. */
  hallbench: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, t.woodDark, 0, 1, W, D - 3);
    R(g, t.red, 1, 2, W - 2, D - 6); R(g, t.redLight, 1, 2, W - 2, 1);
    for (let x = 6; x < W - 2; x += 6) R(g, t.redDark, x, 2, 1, D - 6);
    dot(g, '#2a2830', 6, 5, 3); dot(g, '#4a4650', 6, 5, 1.6); R(g, '#8a2a2a', 4, 5, 5, 1); // the hat, its band
    R(g, '#4a2e18', W - 6, D - 3, 2, 3); R(g, '#4a2e18', W - 3, D - 3, 2, 3);
  },
  /** A workbench: the pegboard on the wall with its tools, the vice, a hammer and a saw on the top. */
  toolbench: (g, W, D) => {
    R(g, '#6a5a42', 0, 0, W, 3);
    for (let x = 1; x < W; x += 3) R(g, '#4a3e2c', x, 1, 1, 1);
    R(g, '#c86a2a', 3, 0, 1, 3); R(g, STEEL, 8, 0, 3, 1); R(g, '#3a6ab0', 14, 0, 1, 3); R(g, STEEL, W - 5, 0, 2, 2);
    shadow(g, 1, 4, W - 1, D - 4);
    R(g, '#4a2e18', 0, 3, W, D - 4);
    R(g, '#b88a54', 1, 4, W - 2, D - 6); R(g, '#c89a64', 1, 4, W - 2, 1);
    R(g, '#3a5a8a', 1, 5, 4, 4); R(g, STEEL, 2, 6, 2, 2); // the vice
    R(g, '#7a4e2a', 8, 7, 6, 1); R(g, '#4a4e58', 13, 6, 2, 3); // hammer
    R(g, STEEL, 16, 5, 5, 2); R(g, '#c86a2a', W - 3, 5, 2, 2); // saw
  },

  // ---- bar, café, restaurant ----
  /** A dartboard on the wall, seen as one faces it: black and cream, the red and green rings, darts in it. */
  darts: (g, W, D) => {
    R(g, '#3a2418', 1, 0, W - 2, 2);
    dot(g, INK, W / 2, 5, 4.6);
    for (let k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? CREAM : '#1a1820';
      g.beginPath(); g.moveTo(W / 2 + 0.5, 5.5); g.arc(W / 2 + 0.5, 5.5, 3.6, (k * Math.PI) / 4, ((k + 1) * Math.PI) / 4); g.fill();
    }
    g.strokeStyle = '#c8283a'; g.lineWidth = 1; g.beginPath(); g.arc(W / 2 + 0.5, 5.5, 3.2, 0, Math.PI * 2); g.stroke();
    R(g, '#3a8a4a', W / 2, 5, 1, 1);
    R(g, '#e84a3a', W / 2 + 2, 3, 1, 1); R(g, '#4ac8e0', W / 2 - 2, 6, 1, 1);
    R(g, '#c8c4b8', 2, D - 2, W - 4, 1); // the throw line on the floor
  },
  /** An arcade cabinet from above: the marquee at the back, the glowing screen, the stick and buttons. */
  arcade: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, INK, 1, 0, W - 2, D - 1);
    R(g, '#c84aa0', 2, 1, W - 4, 2); // the lit marquee
    R(g, '#1a3a4a', 2, 3, W - 4, 4); R(g, '#4ae0c8', 3, 4, 2, 1); R(g, '#ffd23a', 6, 5, 2, 1); R(g, '#e84a3a', 8, 4, 1, 1);
    R(g, '#3a3640', 2, 7, W - 4, D - 9);
    dot(g, '#e83030', 4, 8, 1); R(g, '#ffd23a', 7, 8, 1, 1); R(g, '#3a8aff', 9, 8, 1, 1);
  },
  /** A wine rack: a lattice of wood, a bottle's round end in each cell, red and green glass. */
  winerack: (g, W, D, t) => {
    shadow(g, 1, 2, W - 1, D - 3);
    R(g, t.woodDark, 0, 0, W, D - 3);
    for (let x = 1; x + 3 <= W; x += 3) for (let y = 1; y + 3 <= D - 3; y += 3) {
      R(g, '#1a0e08', x, y, 3, 3);
      R(g, (x + y + t.seed) % 4 ? '#3a1018' : '#1e3a22', x + 1, y + 1, 2, 2);
      R(g, '#c8b088', x + 1, y + 1, 1, 1);
    }
  },
  /** A coat stand by the door, upright as one sees it: the pole, its hooks, a long coat and a hat on it. */
  coatstand: (g, W, D) => {
    dot(g, 'rgba(0,0,0,0.35)', W / 2 + 1, D - 2, 3);
    dot(g, '#3a2418', W / 2, D - 2, 2.4);
    R(g, '#5a3a22', W / 2, 1, 1, D - 3);
    R(g, '#5a3a22', W / 2 - 3, 2, 7, 1);
    R(g, '#4a3424', W / 2 - 4, 3, 4, D - 6); R(g, '#7a5a42', W / 2 - 4, 3, 3, D - 7); R(g, '#4a3424', W / 2 - 3, 3, 1, 3); // the coat
    R(g, '#8a2a2a', W / 2 + 1, 3, 2, 5); // a scarf
    R(g, INK, W / 2 - 2, 0, 5, 1); R(g, '#3a3640', W / 2 - 1, 0, 3, 1); // the hat on top
  },
  /** A chalk menu board on the wall: a light wooden frame, lines of chalk, a drawn cup, colour for the prices. */
  menuboard: (g, W, D) => {
    R(g, 'rgba(0,0,0,0.3)', 1, 8, W - 2, 1);
    R(g, '#9a6a3c', 0, 0, W, 8);
    R(g, '#1e2a24', 1, 1, W - 2, 6);
    for (let y = 2; y < 7; y += 2) R(g, '#d8d4cc', 3, y, W / 2 - 3, 1);
    for (let y = 2; y < 7; y += 2) R(g, '#ffd23a', W / 2 + 2, y, 2, 1);
    R(g, '#e86a8a', W / 2 + 6, 2, 1, 1);
    R(g, WHITE, W - 6, 3, 3, 3); R(g, '#1e2a24', W - 5, 3, 1, 1); R(g, WHITE, W - 3, 4, 1, 1);
  },
  /** A glass cake dome on its stand: a cake cut into, a cherry on top. */
  cakestand: (g, W, D) => {
    R(g, '#5a3a28', 0, 0, W, D - 1); R(g, '#6e4a34', 0, 0, W, 1);
    dot(g, '#c8d8e0', W / 2, D / 2, 4.4);
    dot(g, '#e8f0f4', W / 2, D / 2, 3.6);
    dot(g, '#e8a0b0', W / 2, D / 2, 2.8);
    R(g, '#f8e8d0', W / 2, D / 2, 3, 3); // the slice cut out shows the sponge
    R(g, '#c8283a', W / 2 - 1, D / 2 - 2, 1, 1);
    R(g, '#ffffff', W / 2 - 3, D / 2 - 3, 1, 2);
  },

  // ---- shop, laundry ----
  /** A rack of papers: folded newspapers and bright magazine covers in rows. */
  magrack: (g, W, D) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, STEEL_LO, 0, 0, W, D - 1);
    const cov = ['#e84a5a', '#3a8ac8', '#ffd23a', '#5ab87a', '#c84aa0'];
    for (let i = 0; i < 3; i++) { R(g, cov[i], 1 + i * 4, 1, 3, 4); R(g, WHITE, 1 + i * 4, 1, 3, 1); }
    for (let i = 0; i < 3; i++) { R(g, '#d8d4c8', 1 + i * 4, 6, 3, 4); R(g, '#7d7a72', 1 + i * 4, 7, 2, 1); R(g, cov[(i + 3) % 5], 2 + i * 4, 9, 1, 1); }
  },
  /** A cash machine set in the wall: its lit screen, the keypad, the card slot, the bank's stripe. */
  atm: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, '#3a3e48', 1, 0, W - 2, D - 1);
    R(g, '#2a8a6a', 1, 0, W - 2, 2);
    R(g, '#1a2a3a', 2, 3, W - 4, 3); R(g, '#6ad8ff', 3, 4, W - 6, 1);
    for (let y = 7; y < 10; y++) for (let x = 3; x < 8; x += 2) R(g, '#c8ccd4', x, y, 1, 1);
    R(g, '#e8b23a', 8, 7, 2, 1); R(g, INK, 8, 9, 2, 1);
  },
  /** A tumble dryer: white, its big round door, clothes tumbling inside, a vent at the back. */
  dryer: (g, W, D) => {
    R(g, '#7d7a72', 1, 0, W - 2, D - 1);
    R(g, '#f0eee8', 2, 1, W - 4, D - 3);
    R(g, '#c8c4bc', 3, 1, W - 6, 1);
    dot(g, '#5a5e68', W / 2, D / 2, 3.6);
    dot(g, '#2a2830', W / 2, D / 2, 2.8);
    R(g, '#c88aa8', W / 2 - 2, D / 2 - 1, 2, 2); R(g, BLUE, W / 2, D / 2, 2, 2); R(g, '#e8b23a', W / 2 - 1, D / 2 + 1, 1, 1);
    R(g, '#e85a2a', W - 3, 2, 1, 1);
  },
  /** The folding table: stacks of folded clothes, a basket waiting. */
  folding: (g, W, D) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, '#6a6e78', 0, 0, W, D - 1);
    R(g, '#c8ccd4', 1, 1, W - 2, D - 3); R(g, '#e0e4e8', 1, 1, W - 2, 1);
    const cols = ['#4f78a8', '#e6e2d6', '#c88aa8', '#5a6a4a'];
    for (let i = 0; i < 3; i++) { R(g, cols[i], 2 + i * 5, 3, 4, 4); R(g, 'rgba(0,0,0,0.25)', 2 + i * 5, 5, 4, 1); }
    R(g, '#b8925a', W - 6, 2, 5, 6); R(g, '#9a7642', W - 5, 3, 3, 4); R(g, WHITE, W - 5, 3, 2, 2);
  },
  /** A laundry cart: a steel frame on castors, a canvas bag full of washing. */
  cart: (g, W, D) => {
    dot(g, 'rgba(0,0,0,0.35)', W / 2 + 1, D / 2 + 1, 5);
    for (const [x, y] of [[1, 1], [W - 3, 1], [1, D - 3], [W - 3, D - 3]]) R(g, INK, x, y, 2, 2);
    R(g, STEEL, 1, 2, W - 2, D - 4); R(g, STEEL_HI, 1, 2, W - 2, 1);
    R(g, '#5a6a8a', 2, 3, W - 4, D - 6);
    R(g, WHITE, 3, 4, 3, 2); R(g, '#c88aa8', 6, 5, 3, 2); R(g, '#e8b23a', 4, 6, 2, 1);
  },

  // ---- ward, court ----
  /** A drip stand by the bed: the five-footed base, the pole, the bag of saline hung high, its tube. */
  ivstand: (g, W, D) => {
    for (let a = 0; a < 5; a++) { const ex = W / 2 + Math.round(Math.cos(a * 1.2566) * 4), ey = D / 2 + 2 + Math.round(Math.sin(a * 1.2566) * 3); R(g, STEEL_LO, ex, ey, 2, 2); }
    R(g, STEEL, W / 2, 1, 1, D - 3);
    R(g, STEEL_HI, W / 2 - 3, 1, 7, 1);
    R(g, '#7aa0bc', W / 2 - 4, 2, 4, 5); R(g, '#d8f0ff', W / 2 - 3, 3, 2, 3); R(g, '#ffffff', W / 2 - 3, 3, 1, 1); // the bag
    R(g, '#d8f0ff', W / 2 - 2, 7, 1, 4);
  },
  /** A screen round a bed: panels of pale green cloth on a steel frame, on wheels, folded in a zigzag. */
  wardscreen: (g, W, D) => {
    const n = 3, p = W / n;
    for (let i = 0; i < n; i++) {
      const y = i % 2 ? 5 : 2;
      R(g, 'rgba(0,0,0,0.3)', i * p + 1, y + 2, p, 3);
      R(g, STEEL, i * p, y, p + 1, 3);
      R(g, '#a8d0b8', i * p + 1, y + 1, p - 1, 1);
      R(g, INK, i * p, y + 3, 1, 1);
    }
  },
  /** A flag on its pole in the courtroom's corner: a navy cloth hanging in folds, a gold emblem, the finial. */
  flag: (g, W, D) => {
    dot(g, '#3a2418', 3, D - 2, 2);
    R(g, BRASS, 2, 0, 2, 1);
    R(g, '#c8a040', 3, 1, 1, D - 3);
    R(g, '#16223e', 4, 1, W - 5, D - 4);
    R(g, '#24365e', 4, 1, W - 6, D - 5);
    for (let x = 5; x < W - 2; x += 2) R(g, '#2c4c86', x, 1, 1, D - 5);
    R(g, BRASS, W / 2, 3, 3, 3); R(g, '#7a5a1c', W / 2 + 1, 4, 1, 1);
  },

  // ---- office, police, shop, hospital, station ----
  /** A meeting table: long, grey-topped, black chairs all round it, a water jug, papers at two places. */
  meeting: (g, W, D) => {
    const seat = (x: number, y: number) => { R(g, '#15161b', x, y, 4, 4); R(g, '#3a3e4a', x + 1, y + 1, 2, 2); };
    for (const x of [3, W - 7]) { seat(x, 0); seat(x, D - 4); }
    seat(0, D / 2 - 2); seat(W - 4, D / 2 - 2);
    shadow(g, 4, 5, W - 7, D - 8);
    R(g, '#2e2a26', 3, 3, W - 6, D - 6);
    R(g, '#6e685e', 4, 4, W - 8, D - 8); R(g, '#8a8478', 4, 4, W - 8, 1);
    R(g, '#a8d0e0', W / 2 - 1, D / 2 - 2, 2, 3); R(g, '#e8f4fc', W / 2 - 1, D / 2 - 2, 1, 1);
    R(g, WHITE, 6, 6, 3, 4); R(g, WHITE, W - 9, D - 10, 3, 4); R(g, INK, 7, 7, 1, 2);
  },
  /** A safe in the corner: a heavy dark box, the brass dial, the handle beside it. */
  safe: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, '#121418', 1, 0, W - 2, D - 1);
    R(g, '#2e3a36', 2, 1, W - 4, D - 3); R(g, '#3e4c46', 2, 1, W - 4, 1);
    dot(g, '#121418', 5, 5, 2); dot(g, BRASS, 5, 5, 1); R(g, '#7a5a1c', 5, 5, 1, 1);
    R(g, STEEL_HI, 8, 4, 1, 4); R(g, STEEL, 8, 6, 2, 1);
  },
  /** Staff lockers: a row of grey-blue doors with vent slits and handles, one left ajar. */
  lockers: (g, W, D) => {
    shadow(g, 1, 2, W - 1, D - 3);
    R(g, '#1a1e26', 0, 0, W, D - 2);
    for (let x = 0, i = 0; x + 4 <= W; x += 4, i++) {
      const open = i === 2;
      R(g, open ? '#0a0c10' : '#4a5a72', x + 1, 1, 3, D - 4);
      if (open) { R(g, '#6a7a92', x + 1, D - 3, 3, 1); R(g, '#8a5a3a', x + 2, 2, 1, 3); continue; }
      R(g, '#6a7a92', x + 1, 1, 3, 1);
      R(g, '#2a3242', x + 1, 3, 3, 1); R(g, '#2a3242', x + 1, 5, 3, 1);
      R(g, STEEL_HI, x + 3, 7, 1, 1);
    }
  },
  /** A chest freezer: white, its glass lids slid half open, tubs of ice cream in rows under them. */
  freezer: (g, W, D) => {
    shadow(g, 1, 2, W - 1, D - 2);
    R(g, '#8a867e', 0, 0, W, D - 1);
    R(g, '#f0eee8', 1, 1, W - 2, D - 3);
    R(g, '#2a4a5a', 2, 2, W - 4, D - 5);
    const tubs = ['#f0d8e0', '#e8c080', '#8a5a3a', '#a8e0c8', '#f0e8d0', '#e86a8a'];
    for (let x = 3, i = 0; x + 2 < W - 2; x += 3, i++) { R(g, tubs[i % tubs.length], x, 3, 2, 2); R(g, tubs[(i + 3) % tubs.length], x, 6, 2, 1); }
    R(g, '#c8e8f8', 2, 2, W / 2 - 2, 1); R(g, '#c8e8f8', W / 2 + 1, D - 4, W / 2 - 3, 1); // the glass catching light
    R(g, '#3a8ac8', 1, D - 2, W - 2, 1);
  },
  /** A stack of red shopping baskets by the door, their handles laid flat. */
  baskets: (g, W, D) => {
    shadow(g, 3, 3, W - 4, D - 4);
    R(g, '#6a1018', 2, 2, W - 4, D - 4);
    R(g, '#c8283a', 3, 3, W - 6, D - 6);
    for (let x = 4; x < W - 3; x += 2) R(g, '#8a1a2a', x, 4, 1, D - 8);
    R(g, '#2a2c32', 2, 4, W - 4, 1); R(g, '#2a2c32', 2, D - 5, W - 4, 1); // the two handles
    R(g, '#e84a5a', 3, 3, W - 6, 1);
  },
  /** A wheelchair parked by the wall: the seat, the big wheels either side, the push handles behind. */
  wheelchair: (g, W, D) => {
    shadow(g, 2, 2, W - 2, D - 2);
    R(g, INK, 1, 1, 2, D - 3); R(g, INK, W - 3, 1, 2, D - 3);
    R(g, '#8a8e98', 1, 2, 1, D - 5); R(g, '#8a8e98', W - 2, 2, 1, D - 5);
    R(g, '#2a3a5a', 3, 2, W - 6, D - 5); R(g, '#3a4e78', 3, 2, W - 6, 1);
    R(g, STEEL_HI, 3, 0, 1, 2); R(g, STEEL_HI, W - 4, 0, 1, 2);
    R(g, INK, 4, D - 2, 1, 1); R(g, INK, W - 5, D - 2, 1, 1); // the small front wheels
  },
};

/** A colour lighter (k > 0) or darker (k < 0). */
const mix = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};
type RugPattern = 'medallion' | 'kilim' | 'lattice' | 'blocks' | 'round' | 'runner' | 'plain';
const RUG_PATTERNS: RugPattern[] = ['medallion', 'kilim', 'lattice', 'blocks', 'plain'];
/**
 * A rug laid on the floor, drawn pixel by pixel so its weave stays crisp: a dark edge, a border band,
 * the field with its pattern, a fringe on the two short ends. The household's colours; the pattern by
 * the piece's seed (a round rug and a runner keep their own).
 */
function rug(g: Ctx, W: number, D: number, t: { rug: string; rugEdge: string; seed: number }, pattern: RugPattern) {
  const field = t.rug, edge = t.rugEdge, dark = mix(t.rug, -0.45), lite = mix(t.rug, 0.22), cream = '#e8dcc0';
  const w = W - 2, h = D - 2, cx = (w - 1) / 2, cy = (h - 1) / 2;
  const at = (u: number, v: number): string | null => {
    if (pattern === 'round') {
      const r = Math.hypot((u - cx) / (w / 2), (v - cy) / (h / 2));
      if (r > 1) return null;
      const ring = Math.floor(r * 6);
      return r > 0.9 ? dark : [edge, field, cream, field, edge, field][ring];
    }
    if (u === 0 || v === 0 || u === w - 1 || v === h - 1) return dark;
    const band = pattern === 'runner' ? 2 : 3;
    if (pattern !== 'plain' && pattern !== 'kilim' && (u < band || v < band || u >= w - band || v >= h - band)) return (u + v) % 3 ? edge : field;
    const fu = u - band, fv = v - band;
    switch (pattern) {
      case 'medallion': {
        const d = Math.abs(u - cx) / Math.max(2, w * 0.22) + Math.abs(v - cy) / Math.max(2, h * 0.3);
        if (d <= 0.45) return dark;
        if (d <= 1) return edge;
        if (fu + fv < 3 || (w - 1 - u - band) + fv < 3 || fu + (h - 1 - v - band) < 3 || (w - 1 - u - band) + (h - 1 - v - band) < 3) return edge;
        return field;
      }
      case 'kilim': {
        const k = Math.floor((u + (v % 4 < 2 ? 0 : 1)) / 3) % 4;
        return [field, edge, dark, cream][k];
      }
      case 'lattice':
        if ((fu + fv) % 5 === 0 || (fu - fv + 500) % 5 === 0) return edge;
        return (fu + fv) % 5 === 2 && (fu - fv + 500) % 5 === 2 ? cream : field;
      case 'blocks': {
        const bx = Math.floor(fu / 4), by = Math.floor(fv / 4);
        const hsh = (bx * 7 + by * 13 + t.seed) % 5;
        return hsh === 0 ? edge : hsh === 1 ? cream : (bx + by) % 2 ? lite : field;
      }
      case 'runner': {
        const m = (fu % 6 + 6) % 6;
        const d = Math.abs(m - 2.5) + Math.abs(v - cy);
        return d <= 1.5 ? edge : d <= 2.5 ? dark : field;
      }
      default:
        return u < 2 || v < 2 || u >= w - 2 || v >= h - 2 ? edge : field;
    }
  };
  g.globalAlpha = 0.88;
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const c = at(u, v); if (c) R(g, c, u + 1, v + 1, 1, 1); }
  g.globalAlpha = 0.7;
  if (pattern !== 'round') for (let v = 1; v < D - 1; v += 2) { R(g, cream, 0, v, 1, 1); R(g, cream, W - 1, v, 1, 1); }
  g.globalAlpha = 1;
}
const rugBy = (fixed?: RugPattern): Painter => (g, W, D, t) => rug(g, W, D, t, fixed ?? RUG_PATTERNS[t.seed % RUG_PATTERNS.length]);
Object.assign(THINGS, { rug: rugBy(), rug22: rugBy(), rugbig: rugBy(), runner: rugBy('runner'), roundrug: rugBy('round') });

/** How big each new piece is, in tiles: `len` along the wall, `depth` into the room. */
export const THING_DEFS: Record<string, { len: number; depth: number }> = {
  sidetable: { len: 1, depth: 1 }, bistro: { len: 2, depth: 1 }, bathmat: { len: 1, depth: 1 },
  sideboard: { len: 2, depth: 1 }, stereo: { len: 1, depth: 1 }, phonetable: { len: 1, depth: 1 }, dining: { len: 2, depth: 2 },
  clock: { len: 1, depth: 1 }, cat: { len: 1, depth: 1 }, single: { len: 1, depth: 2 }, crib: { len: 1, depth: 1 },
  ironing: { len: 2, depth: 1 }, vanitytable: { len: 2, depth: 1 }, hamper: { len: 1, depth: 1 }, dishwasher: { len: 1, depth: 1 },
  micro: { len: 1, depth: 1 }, kettle: { len: 1, depth: 1 }, towels: { len: 1, depth: 1 }, cabinet: { len: 1, depth: 1 },
  hallbench: { len: 2, depth: 1 }, toolbench: { len: 2, depth: 1 }, darts: { len: 1, depth: 1 }, arcade: { len: 1, depth: 1 },
  winerack: { len: 2, depth: 1 }, coatstand: { len: 1, depth: 1 }, menuboard: { len: 2, depth: 1 }, cakestand: { len: 1, depth: 1 },
  magrack: { len: 1, depth: 1 }, atm: { len: 1, depth: 1 }, dryer: { len: 1, depth: 1 }, folding: { len: 2, depth: 1 },
  cart: { len: 1, depth: 1 }, ivstand: { len: 1, depth: 1 }, wardscreen: { len: 2, depth: 1 }, flag: { len: 1, depth: 1 },
  meeting: { len: 2, depth: 2 }, safe: { len: 1, depth: 1 }, lockers: { len: 2, depth: 1 }, freezer: { len: 2, depth: 1 },
  baskets: { len: 1, depth: 1 }, wheelchair: { len: 1, depth: 1 },
  // Rugs of other sizes than the game's 3 × 2 (lain on, never in the way).
  rug22: { len: 2, depth: 2 }, rugbig: { len: 4, depth: 3 }, runner: { len: 3, depth: 1 }, roundrug: { len: 2, depth: 2 },
};

/**
 * A household's taste, so no two flats look furnished from one catalogue: the upholstery (sofa, the
 * hall bench), the armchair's cover, the bedding, the wood, the rug. Picked by the flat; `seed` picks
 * small things (which plant, which cat, the shoes).
 */
const UPHOLSTERY = [
  { red: '#a8283a', redDark: '#6e1424', redLight: '#c8485a' }, // burgundy velvet
  { red: '#3a7a5a', redDark: '#1e4a36', redLight: '#5a9a78' }, // emerald
  { red: '#3a5a8a', redDark: '#1e3054', redLight: '#5a7aaa' }, // navy
  { red: '#b8862a', redDark: '#6e4e14', redLight: '#d8a64a' }, // mustard
  { red: '#7a4a6e', redDark: '#4a2844', redLight: '#9a6a8e' }, // plum
  { red: '#6a6e78', redDark: '#3a3e48', redLight: '#8a8e98' }, // grey
];
const ARMCHAIR = [
  { chair: '#4a5a7a', chairLight: '#6a7ea8', chairDark: '#2e3a52' },
  { chair: '#7a4a2a', chairLight: '#a06a3e', chairDark: '#4a2a16' }, // leather
  { chair: '#5a6a3a', chairLight: '#7a8a52', chairDark: '#36421e' },
  { chair: '#8a3a3a', chairLight: '#aa5a52', chairDark: '#5a1e20' },
];
const BEDDING = [
  { pink: '#c88aa8', pinkLight: '#d9a2bd', pinkDark: '#9a6080' },
  { pink: '#6a8ac0', pinkLight: '#8aa8d8', pinkDark: '#4a6494' },
  { pink: '#7aa87a', pinkLight: '#9ac49a', pinkDark: '#547e54' },
  { pink: '#d8c8a0', pinkLight: '#ece0c0', pinkDark: '#a8987a' },
  { pink: '#a84a4a', pinkLight: '#c86a62', pinkDark: '#7a2e30' },
];
const WOOD = [
  { wood: '#7a4e2a', woodDark: '#4a2e18', woodLight: '#9a6a3c' }, // walnut
  { wood: '#a87a48', woodDark: '#6a4a28', woodLight: '#c89a5e' }, // oak
  { wood: '#5a3420', woodDark: '#341c10', woodLight: '#74462a' }, // dark
];
const RUG = [
  { rug: '#6e1424', rugEdge: '#e8b23a' }, { rug: '#1e3054', rugEdge: '#c8a060' },
  { rug: '#2e4a36', rugEdge: '#d8c8a0' }, { rug: '#6a4a2a', rugEdge: '#a8283a' },
];
export function toneFor(n: number): Tone {
  // Each choice from its own well-mixed hash (a plain multiply leaves the low bits in step from flat to flat).
  const h = (salt: number) => {
    let x = (n * 16 + salt) | 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
    return x >>> 0;
  };
  return {
    ...UPHOLSTERY[h(3) % UPHOLSTERY.length], ...ARMCHAIR[h(7) % ARMCHAIR.length], ...BEDDING[h(11) % BEDDING.length],
    ...WOOD[h(13) % WOOD.length], ...RUG[h(17) % RUG.length], seed: h(19) % 97,
  };
}

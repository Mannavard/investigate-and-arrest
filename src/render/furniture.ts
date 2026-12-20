import type { Side } from '../core/types';

/**
 * Furniture drawn in code, seen from above, any size. Every painter draws in a "canonical"
 * frame: `w` along the wall, `h` into the room, the wall at the top (y = 0), the front at the bottom.
 * `paintFurniture` rotates that frame onto the real wall.
 */
type Ctx = CanvasRenderingContext2D;
type Painter = (g: Ctx, w: number, h: number) => void;

const BASE = {
  wood: '#7a4e2a', woodDark: '#4a2e18', woodLight: '#9a6a3c',
  white: '#e6e2d6', grey: '#7d7a72', steel: '#a8b0b8', dark: '#2a2830', black: '#111018',
  red: '#a8283a', redDark: '#6e1424', redLight: '#c8485a', blue: '#4f78a8', water: '#5f9fd0', glass: '#8fc4e8',
  green: '#4f8a3c', greenDark: '#2f5a26', yellow: '#e8b23a', pink: '#c88aa8', orange: '#c86a2a', card: '#b8864a',
  // The bedding (blanket, its fold, its shade) and the armchair's cover: a household's own colours.
  pinkLight: '#d9a2bd', pinkDark: '#9a6080', chair: '#4a5a7a', chairLight: '#6a7ea8', chairDark: '#2e3a52',
  rug: '#6e1424', rugEdge: '#e8b23a',
};
/**
 * The colours the painters use right now: BASE, or a household's taste laid over it for one call
 * (paintFurniture's `tone`). Painters read C, never BASE.
 */
const C = { ...BASE };
/** A household's taste: some of the colours above, and a number that picks small things (which plant). */
export type Tone = Partial<typeof BASE> & { seed?: number };
let seed = 0;
/** Every colour a painter may use, with a household's taste laid over BASE (for painters outside this file). */
export const toned = (tone?: Tone): typeof BASE & { seed: number } => ({ ...BASE, ...tone, seed: tone?.seed ?? 0 });

const rect = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const frame = (g: Ctx, fill: string, edge: string, x: number, y: number, w: number, h: number) => {
  rect(g, edge, x, y, w, h);
  rect(g, fill, x + 1, y + 1, w - 2, h - 2);
};
const LINEN = '#b8a88c';
const circle = (g: Ctx, c: string, x: number, y: number, r: number) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};

/*
 * Windows and balconies are set into the thick outer wall: the painter's rect is the wall itself,
 * y = 0 the outside face, y = h the room side.
 */
const WALL_FILL = '#4a4566';
const WALL_LIP = '#6d6794';
const NIGHT = '#07061a';
const niche = (g: Ctx, w: number, h: number) => {
  rect(g, WALL_FILL, 0, 0, w, h);
  rect(g, WALL_LIP, 0, 0, 1, h); // the reveal on both sides of the opening
  rect(g, WALL_LIP, w - 1, 0, 1, h);
  rect(g, '#3a3654', 1, 0, w - 2, h);
};
const pane = (g: Ctx, w: number, grille: boolean) => {
  rect(g, C.glass, 1, 1, w - 2, 3);
  rect(g, C.white, 1, 4, w - 2, 1);
  rect(g, C.white, Math.round(w / 2), 1, 1, 3);
  if (grille) for (let x = 3; x < w - 1; x += 3) rect(g, C.grey, x, 1, 1, 3);
};

/** A sofa from above: the back along the wall, an arm at each end, seat cushions between with seams. */
const sofaBody = (g: Ctx, w: number, h: number, off: number) => {
  const d = h - off;
  rect(g, C.redDark, 0, off, w, d);
  rect(g, C.red, 1, off + 1, w - 2, 2); // the back
  rect(g, C.redLight, 1, off + 1, w - 2, 1);
  rect(g, C.red, 1, off + 1, 3, d - 2); // the arms, lit along the top
  rect(g, C.red, w - 4, off + 1, 3, d - 2);
  rect(g, C.redLight, 1, off + 1, 1, d - 2);
  rect(g, C.redLight, w - 4, off + 1, 1, d - 2);
  // Seat cushions, one per tile, a dark seam between, each lit along its back edge.
  const n = Math.max(1, Math.round((w - 8) / 10));
  const cw = (w - 8) / n;
  for (let i = 0; i < n; i++) {
    const x = 4 + Math.round(i * cw);
    const x2 = 4 + Math.round((i + 1) * cw);
    rect(g, C.red, x + (i ? 1 : 0), off + 4, x2 - x - (i ? 1 : 0), d - 5);
    rect(g, C.redLight, x + (i ? 1 : 0), off + 4, x2 - x - (i ? 1 : 0), 1);
  }
};

const P: Record<string, Painter> = {
  window: (g, w, h) => {
    // A deep niche in the wall, the window pushed wide open onto the ledge: night outside.
    niche(g, w, h);
    rect(g, NIGHT, 1, 0, w - 2, 5);
    rect(g, '#151233', 2, 1, 1, 1);
    frame(g, C.glass, C.white, 1, 5, w / 2 - 1, 5); // a sash swung into the niche
    rect(g, '#5a5478', w / 2, 5, w / 2 - 1, h - 6); // the deep sill
  },
  curtain: (g, w, h) => {
    // Window in a deep niche; heavy curtains drawn across it, pooled on the floor: room to stand behind.
    niche(g, w, h);
    pane(g, w, false);
    rect(g, C.black, 1, 5, w - 2, 3);
    rect(g, C.steel, 0, 7, w, 1);
    for (let x = 0; x < w; x += 2) rect(g, x % 4 ? C.red : C.redDark, x, 8, 2, h - 8);
    rect(g, C.redDark, 0, h - 1, w, 1);
  },
  balcony: (g, w, h) => {
    // A loggia cut into the wall: a railing on the outside, a slab to stand on, the door left open.
    rect(g, WALL_FILL, 0, 0, w, h);
    rect(g, '#2e3448', 1, 0, w - 2, h - 2);
    for (let x = 2; x < w - 2; x += 4) rect(g, '#262b3c', x, 2, 2, h - 5);
    rect(g, C.grey, 1, 0, w - 2, 1);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.steel, x, 0, 1, 2);
    rect(g, C.black, 1, 2, 3, h - 4); // a dark corner
    frame(g, C.glass, C.white, w / 2, h - 2, w / 2 - 1, 2); // glass door, pushed open
  },
  bed: (g, w, h) => {
    frame(g, C.woodLight, C.woodDark, 0, 0, w, h);
    rect(g, C.woodDark, 0, 0, w, 3); // headboard
    rect(g, C.white, 2, 3, w - 4, h - 5);
    rect(g, '#fff', 3, 4, w / 2 - 4, 6); // pillows
    rect(g, '#fff', w / 2 + 1, 4, w / 2 - 4, 6);
    rect(g, C.black, 0, 3, 1, h * 0.38 - 3); // on legs: darkness under the frame
    rect(g, C.black, w - 1, 3, 1, h * 0.38 - 3);
    // The blanket hangs over the sides down to the floor: room underneath.
    rect(g, C.pink, 0, h * 0.38, w, h * 0.62);
    rect(g, C.pinkLight, 0, h * 0.38, w, 3); // fold
    rect(g, C.pinkDark, 0, h * 0.38 + 3, 1, h * 0.62 - 3);
    rect(g, C.pinkDark, w - 1, h * 0.38 + 3, 1, h * 0.62 - 3);
    rect(g, C.pinkDark, 0, h - 1, w, 1);
  },
  nightstand: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 2, 1, w - 4, h - 3);
    circle(g, C.yellow, w / 2, h / 2 - 1, 2);
  },
  wardrobe: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.black, w / 2 - 1, 1, 3, h - 3); // a door left ajar, dark inside
    rect(g, C.woodLight, w / 2 - 4, h - 1, 4, 1); // its edge sticking out
    rect(g, C.yellow, w / 2 + 3, h - 4, 1, 2);
  },
  furs: (g, w, h) => {
    P.wardrobe(g, w, h);
    rect(g, '#8a6a52', 3, h - 3, 4, 2);
    rect(g, '#b8a080', w - 8, h - 3, 5, 2);
  },
  closet: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    for (let x = 3; x < w - 2; x += 3) rect(g, C.woodDark, x, 2, 1, h - 4);
  },
  sofa: (g, w, h) => {
    rect(g, C.black, 1, 0, w - 2, 3); // pulled off the wall: a gap behind the back
    sofaBody(g, w, h, 3);
  },
  armchair: (g, w, h) => {
    // A U from above: the back along the wall, a fat arm each side, the seat cushion between.
    rect(g, C.chairDark, 1, 0, w - 2, h - 1);
    rect(g, C.chair, 2, 1, w - 4, 3);
    rect(g, C.chair, 2, 1, 2, h - 3);
    rect(g, C.chair, w - 4, 1, 2, h - 3);
    rect(g, C.chairLight, 2, 1, w - 4, 1);
    rect(g, C.chairLight, 2, 1, 1, h - 3);
    rect(g, C.chairLight, w - 4, 1, 1, h - 3);
    rect(g, C.chairLight, 5, 5, w - 10, h - 7);
  },
  coffee: (g, w, h) => {
    // A low table: a cup on its saucer, a magazine left open.
    frame(g, C.woodLight, C.woodDark, 1, 2, w - 2, h - 4);
    rect(g, C.wood, 2, h - 4, w - 4, 1);
    circle(g, C.white, w * 0.25, h / 2, 2);
    rect(g, C.woodDark, Math.round(w * 0.25) - 1, Math.round(h / 2) - 1, 1, 1);
    rect(g, C.white, w * 0.55, 4, 6, 4);
    rect(g, C.red, w * 0.55, 4, 3, 4);
    rect(g, C.grey, w * 0.55 + 4, 5, 1, 2);
  },
  tv: (g, w) => {
    // A low stand; the set at its back, by the wall; the lit screen faces the room.
    frame(g, C.wood, C.woodDark, 0, 0, w, 7);
    rect(g, C.black, 2, 1, w - 4, 3);
    rect(g, '#9cc4ff', 3, 3, w - 6, 1);
    // The screen's light falls forward, onto the floor in front of it.
    for (let k = 0; k < 6; k++) rect(g, `rgba(130,175,255,${0.32 - k * 0.05})`, 3 - k / 2, 4 + k, w - 6 + k, 1);
  },
  bookshelf: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h - 2);
    const cols = [C.red, C.blue, C.yellow, C.green, C.pink, C.white];
    for (let x = 1, i = 0; x < w - 2; x += 2, i++) rect(g, cols[(i * 7) % cols.length], x, 1, 2, h - 5);
  },
  table: (g, w, h) => {
    // A long tablecloth down to the floor on every side, folds at the hem.
    rect(g, '#b8aca4', 0, 0, w, h);
    rect(g, C.white, 1, 1, w - 2, h - 2);
    for (let x = 2; x < w - 2; x += 4) for (let y = 2; y < h - 2; y += 4) if (((x + y) / 4) % 2 === 0) rect(g, '#d8c8c0', x, y, 2, 2);
    for (let x = 2; x < w - 1; x += 4) { rect(g, '#b8aca4', x, 0, 1, 2); rect(g, '#b8aca4', x, h - 2, 1, 2); }
    for (let y = 2; y < h - 1; y += 4) { rect(g, '#b8aca4', 0, y, 2, 1); rect(g, '#b8aca4', w - 2, y, 2, 1); }
    circle(g, C.yellow, w / 2, h / 2, 2);
  },
  chair: (g, w, h) => {
    // The backrest along the back edge on its two posts, the seat square in front, a leg at each corner.
    rect(g, C.woodDark, 2, 1, w - 4, 2);
    rect(g, C.woodLight, 3, 1, w - 6, 1);
    rect(g, C.woodDark, 2, 3, w - 4, h - 5);
    rect(g, C.wood, 3, 4, w - 6, h - 7);
    rect(g, C.woodLight, 3, 4, w - 6, 1);
    for (const [x, y] of [[2, 3], [w - 3, 3], [2, h - 3], [w - 3, h - 3]]) rect(g, C.black, x, y, 1, 1);
  },
  desk: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.white, 3, 3, 5, 4);
    circle(g, C.yellow, w - 4, 3, 2);
  },
  counter: (g, w, h) => {
    rect(g, C.wood, 0, h - 3, w, 3);
    rect(g, '#c8c4bc', 0, 0, w, h - 3);
    rect(g, '#b0aca4', 0, 0, w, 1);
  },
  sink: (g, w, h) => {
    P.counter(g, w, h);
    // A bowl one pixel wider than the middle: the tap sits dead centre.
    frame(g, C.steel, C.grey, 2, 2, w - 3, h - 6);
    rect(g, C.grey, Math.round(w / 2) - 1, 0, 3, 3);
  },
  stove: (g, w, h) => {
    frame(g, C.white, C.grey, 0, 0, w, h);
    for (const [x, y] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) circle(g, C.black, x + 1, y + 1, 1.8);
  },
  fridge: (g, w, h) => {
    // Tall and white: a long shadow off it, its top, the door's face below with the freezer line and the long handle.
    rect(g, 'rgba(0,0,0,.4)', 2, 2, w - 2, h - 1);
    frame(g, '#f0eee8', C.grey, 1, 0, w - 2, h - 1);
    rect(g, '#ffffff', 2, 1, w - 4, 1);
    rect(g, '#c8c4bc', 2, h - 5, w - 4, 3);
    rect(g, C.grey, 2, h - 4, w - 4, 1);
    rect(g, C.steel, 3, h - 5, 1, 3);
    rect(g, C.steel, w - 4, h - 5, 1, 3);
  },
  bathtub: (g, w, h) => {
    frame(g, C.white, C.grey, 0, 0, w, h);
    rect(g, C.water, 2, 2, w - 4, 2);
    // An opaque shower curtain drawn along the whole tub.
    rect(g, C.steel, 1, 4, w - 2, 1);
    rect(g, '#c8d4dc', 1, 5, w - 2, h - 6);
    for (let x = 3; x < w - 2; x += 3) rect(g, '#9aacb8', x, 5, 1, h - 6);
  },
  shower: (g, w, h) => {
    rect(g, '#9cb8c8', 0, 0, w, h);
    for (let i = 0; i < w; i += 3) rect(g, '#86a2b4', i, 0, 1, h);
    circle(g, C.grey, w / 2, h / 2, 1.5);
    rect(g, C.white, 0, h - 1, w, 1);
  },
  toilet: (g, w, h) => {
    rect(g, C.white, 2, 0, w - 4, 3);
    g.fillStyle = C.white;
    g.beginPath();
    g.ellipse(w / 2, h / 2 + 1, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2);
    g.fill();
    circle(g, '#b8c8d0', w / 2, h / 2 + 1, 2);
  },
  basin: (g, w, h) => {
    g.fillStyle = C.white;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 2, 0, 0, Math.PI * 2);
    g.fill();
    circle(g, '#b8c8d0', w / 2, h / 2, 2);
    rect(g, C.steel, w / 2 - 1, 0, 2, 3);
  },
  washer: (g, w, h) => {
    frame(g, C.white, C.grey, 1, 0, w - 2, h - 1);
    circle(g, C.grey, w / 2, h / 2, 3.5);
    circle(g, C.glass, w / 2, h / 2, 2.5);
  },
  laundry: (g, w, h) => {
    // A heap of towels and clothes taller than a crouching person: jeans, a shirt, a towel, a sleeve.
    circle(g, '#3a3640', w / 2, h / 2, w / 2);
    circle(g, '#9a9488', w / 2, h / 2, w / 2 - 1);
    rect(g, C.white, 1, h / 2, 5, 4); // towel, folded once
    rect(g, '#c8c4b8', 1, h / 2 + 2, 5, 1);
    rect(g, C.pink, w / 2, h / 2 - 1, 5, 4); // shirt and its sleeve
    rect(g, C.pink, w - 3, h / 2 + 3, 2, 3);
    rect(g, C.pinkDark, w / 2, h / 2 + 2, 5, 1);
    rect(g, C.blue, 3, 1, 2, 6); // jeans: two legs
    rect(g, '#3a5a88', 5, 2, 2, 6);
    rect(g, '#2a4068', 5, 2, 1, 6);
    rect(g, C.yellow, w - 4, 2, 2, 2); // a sock
  },
  chest: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 1, w, h - 2);
    rect(g, C.grey, 3, 1, 1, h - 2);
    rect(g, C.grey, w - 4, 1, 1, h - 2);
    rect(g, C.yellow, w / 2 - 1, h - 3, 2, 2);
  },
  boxes: (g, w, h) => {
    frame(g, C.card, '#8a6030', 0, 1, w / 2, h - 2);
    frame(g, C.card, '#8a6030', w / 2, 0, w / 2, h - 1);
    rect(g, '#d8c090', w / 4 - 1, 1, 2, h - 2);
    rect(g, '#d8c090', (w * 3) / 4 - 1, 0, 2, h - 1);
  },
  jars: (g, w, h) => {
    // A shelf of preserves: glass jars, each its colour (jam, peaches, pickles, honey), a golden lid on top.
    rect(g, C.woodDark, 0, 0, w, h - 3);
    rect(g, C.wood, 0, h - 4, w, 1);
    const fill = ['#a8283a', '#e08a3a', '#5a8a3c', '#e8b23a', '#7a2a5a'];
    for (let x = 1, i = 0; x + 3 < w; x += 4, i++) {
      rect(g, '#1a1820', x, 2, 4, 5);
      rect(g, fill[(i + seed) % fill.length], x + 1, 3, 2, 4);
      rect(g, '#f0e8d0', x + 1, 3, 1, 1);
      rect(g, C.yellow, x, 1, 4, 1);
    }
  },
  pipes: (g, w, h) => {
    rect(g, C.black, 0, 0, w, 3); // standing off the wall: a gap behind them
    rect(g, C.grey, 0, 3, w, 3);
    rect(g, C.steel, 0, 7, w, 3);
    rect(g, C.red, w / 3, 2, 2, 5);
    rect(g, C.water, w - 5, h - 1, 3, 1);
  },
  boiler: (g, w, h) => {
    rect(g, C.black, 0, 0, w, 3); // space behind the big tank
    circle(g, C.grey, w / 2, h / 2, Math.min(w, h) / 2 - 1);
    circle(g, C.steel, w / 2, h / 2, Math.min(w, h) / 2 - 3);
    circle(g, C.red, w / 2 + 1, h / 2 - 1, 1);
  },
  stairs: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, C.woodLight, 1, y, w - 3, 2);
    rect(g, C.black, w - 3, 2, 3, h / 2); // open underneath: a dark hollow beside the steps
  },
  ladder: (g, w, h) => {
    rect(g, C.woodDark, 2, 0, 1, h);
    rect(g, C.woodDark, w - 3, 0, 1, h);
    for (let y = 2; y < h; y += 3) rect(g, C.wood, 2, y, w - 4, 1);
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.strokeRect(1.5, 0.5, w - 3, 4);
  },
  cellar: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 1, 1, w - 2, h - 2);
    for (let y = 4; y < h - 2; y += 3) rect(g, C.woodDark, 2, y, w - 4, 1);
    circle(g, C.grey, w / 2, h / 2, 1.5);
  },
  coats: (g, w, h) => {
    // A rail of hooks on the wall, long winter coats down to the floor: shoulders, a collar, the hem.
    rect(g, C.woodDark, 0, 0, w, 2);
    rect(g, C.yellow, 2, 0, 1, 1);
    rect(g, C.yellow, w - 3, 0, 1, 1);
    const coat = (x: number, cw: number, col: string, dark: string) => {
      rect(g, dark, x, 2, cw, h - 2);
      rect(g, col, x, 2, cw - 1, h - 3);
      rect(g, dark, x + Math.floor(cw / 2) - 1, 2, 1, 3); // the collar's v
    };
    coat(0, 4, '#7a5a42', '#4a3424');
    coat(4, 4, C.blue, '#2e4a6e');
    coat(8, 4, '#5a6a4a', '#36422c');
  },
  shoes: (g, w, h) => {
    // A doormat by the wall, its fringe, and a few pairs of shoes left on it toes to the room; one kicked off askew.
    rect(g, '#4a3a2e', 1, 1, w - 2, h - 2);
    rect(g, '#5a4836', 2, 2, w - 4, h - 4);
    for (let x = 2; x < w - 2; x += 2) { rect(g, '#3a2c22', x, 0, 1, 1); rect(g, '#3a2c22', x, h - 1, 1, 1); }
    const cols = [C.black, '#6a3a2a', C.white, '#2a3a5a', '#8a2a2a'];
    /** One shoe from above: the heel at the wall, a rounded toe, a sole edge round it. */
    const shoe = (x: number, c: string) => {
      rect(g, C.black, x, 3, 3, 6);
      rect(g, c, x, 3, 3, 5);
      rect(g, c, x + 1, 8, 1, 1);
      rect(g, shadeHex(c), x + 1, 4, 1, 2); // the opening
    };
    let i = 0;
    for (let x = 3; x + 7 <= w - 2; x += 9, i++) { const c = cols[(i + seed) % cols.length]; shoe(x, c); shoe(x + 4, c); }
    // One left lying on its side.
    const c = cols[(i + seed) % cols.length];
    rect(g, C.black, w - 8, h - 5, 6, 3);
    rect(g, c, w - 8, h - 5, 5, 2);
  },
  umbrella: (g, w, h) => {
    // An open umbrella left to dry: eight panels from above, two colours, the tip in the middle.
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 1;
    circle(g, C.black, cx, cy, R + 0.8);
    for (let k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? C.white : C.red;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, R, (k * Math.PI) / 4, ((k + 1) * Math.PI) / 4);
      g.fill();
    }
    rect(g, C.black, Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
  },
  screen: (g, w) => {
    // A folding screen by the doorway, three linen panels on a wooden frame, zigzag from above;
    // a strip of dark floor between it and the wall: room for one to stand.
    rect(g, 'rgba(0,0,0,.45)', 1, 0, w - 2, 3);
    // Each panel a slanted strip: lit where it faces the room's light, in shade where it turns away.
    const p = Math.floor(w / 3);
    for (let i = 0; i < 3; i++) {
      const x = i * p;
      const pw = i === 2 ? w - x : p + 1;
      for (let k = 0; k < pw; k++) {
        const y = 3 + (i % 2 ? pw - 1 - k : k) * (3 / pw);
        rect(g, C.woodDark, x + k, y, 1, 4);
        rect(g, i % 2 ? '#8a7a62' : LINEN, x + k, y + 1, 1, 2);
      }
    }
  },
  plant: (g, w, h) => {
    // A pot, the earth in it, the leaves over it; which plant it is goes by the household.
    const cx = w / 2, cy = h / 2;
    circle(g, '#3a1c10', cx, cy + 1, 4);
    circle(g, C.orange, cx, cy + 1, 3.4);
    circle(g, '#3a2418', cx, cy + 1, 2.2);
    const kind = seed % 3;
    if (kind === 0) {
      // A fern: leaves fanning out from the middle.
      for (const [dx, dy] of [[-4, -3], [3, -4], [-4, 2], [4, 1], [0, -5]]) {
        rect(g, C.greenDark, cx + dx / 2 - 1, cy + dy / 2 - 1, 2, 2);
        rect(g, C.green, cx + dx - 1, cy + dy, 2, 1);
        rect(g, C.green, cx + dx * 0.7 - 1, cy + dy * 0.7, 2, 1);
      }
    } else if (kind === 1) {
      // A rubber plant: a few big round leaves.
      circle(g, C.greenDark, cx - 2, cy - 2, 2.6);
      circle(g, C.greenDark, cx + 2, cy - 1, 2.6);
      circle(g, C.greenDark, cx - 1, cy + 2, 2.4);
      circle(g, C.green, cx - 2.5, cy - 2.5, 1.4);
      circle(g, C.green, cx + 1.5, cy - 1.5, 1.4);
    } else {
      // A cactus: a fat green round with spines, a pink flower.
      circle(g, C.greenDark, cx, cy, 3);
      circle(g, C.green, cx - 0.5, cy - 0.5, 2);
      rect(g, '#d8e8c0', cx - 3, cy, 1, 1);
      rect(g, '#d8e8c0', cx + 2, cy - 2, 1, 1);
      rect(g, C.pink, cx, cy - 3, 2, 1);
    }
  },
  lamp: (g, w, h) => {
    // A floor lamp from above: the shade's rim, the shade, the bulb's light inside it.
    circle(g, '#3a2c18', w / 2, h / 2, 4.4);
    circle(g, '#e8c878', w / 2, h / 2, 3.6);
    circle(g, '#c8a050', w / 2, h / 2, 2.4);
    circle(g, '#fff4c8', w / 2, h / 2, 1.4);
  },
  rug: (g, w, h) => {
    g.globalAlpha = 0.7;
    rect(g, C.rug, 1, 1, w - 2, h - 2);
    g.globalAlpha = 0.55;
    g.strokeStyle = C.rugEdge;
    g.strokeRect(3.5, 3.5, w - 7, h - 7);
    rect(g, C.rugEdge, w / 2 - 3, h / 2 - 2, 6, 4);
    g.globalAlpha = 0.35;
    for (let x = 2; x < w - 2; x += 2) { rect(g, C.white, x, 0, 1, 1); rect(g, C.white, x, h - 1, 1, 1); } // the fringe
    g.globalAlpha = 1;
  },
  fireplace: (g, w, h) => {
    rect(g, '#6a3a2a', 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, '#5a2e22', 0, y, w, 1);
    rect(g, C.black, 4, 1, w - 8, h - 4);
    rect(g, C.orange, 6, h - 6, w - 12, 2);
    rect(g, C.yellow, 8, h - 7, w - 16, 1);
  },
  piano: (g, w, h) => {
    rect(g, C.black, 0, 0, w, h - 2);
    rect(g, C.white, 1, h - 5, w - 2, 3);
    for (let x = 2; x < w - 1; x += 2) rect(g, C.black, x, h - 5, 1, 2);
  },
  dresser: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.woodDark, 1, h / 2, w - 2, 1);
    circle(g, C.pink, 4, 4, 1.5);
    rect(g, C.white, w - 6, 2, 3, 3);
  },
  mirror: (g, w, h) => {
    // A tall oval mirror: a gilt frame, the glass with the room's light across it in two streaks.
    g.fillStyle = C.woodDark;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.yellow;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 2.6, h / 2 - 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.glass;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 3.4, h / 2 - 2.4, 0, 0, Math.PI * 2);
    g.fill();
    rect(g, '#e8f4fc', w / 2 - 1, 3, 1, 2);
    rect(g, '#e8f4fc', w / 2, 2, 1, 1);
    rect(g, '#e8f4fc', w / 2 + 1, 5, 1, 3);
  },
  bin: (g, w, h) => {
    // A pedal bin with its lid up against the wall: the rim, rubbish inside, the pedal in front.
    rect(g, C.grey, w / 2 - 3, 1, 6, 2);
    circle(g, C.black, w / 2, h / 2 + 1, 3.8);
    circle(g, C.steel, w / 2, h / 2 + 1, 3.2);
    circle(g, C.dark, w / 2, h / 2 + 1, 2.2);
    rect(g, C.white, w / 2 - 2, h / 2, 2, 2);
    rect(g, '#d8c890', w / 2, h / 2 + 1, 2, 1);
    rect(g, C.black, w / 2 - 1, h / 2 + 5, 2, 1);
  },
  aquarium: (g, w, h) => {
    frame(g, C.water, C.black, 0, 1, w, h - 3);
    circle(g, C.orange, w / 3, h / 2, 1);
    circle(g, C.yellow, (w * 2) / 3, h / 2 - 1, 1);
    rect(g, C.green, 2, h - 4, 3, 1);
  },
  toys: (g, w, h) => {
    // An open toy box against the wall, a teddy sat on the floor in front of it, a ball, a block.
    rect(g, C.woodDark, 1, 0, w - 2, 5);
    rect(g, C.wood, 2, 1, w - 4, 3);
    rect(g, C.red, 3, 1, 2, 2); rect(g, C.blue, 6, 2, 2, 2); rect(g, C.yellow, 8, 1, 1, 1);
    circle(g, '#b8864a', 5, h - 4, 2.2); // the teddy: head, ears, muzzle
    rect(g, '#b8864a', 2, h - 7, 2, 2); rect(g, '#b8864a', 6, h - 7, 2, 2);
    rect(g, '#e8d0a8', 4, h - 4, 2, 1); rect(g, C.black, 4, h - 5, 1, 1); rect(g, C.black, 6, h - 5, 1, 1);
    circle(g, C.green, w - 3, h - 3, 1.6);
    rect(g, C.yellow, w - 4, 6, 2, 2);
  },
  radiator: (g, w) => {
    for (let x = 0; x < w; x += 2) rect(g, x % 4 ? C.steel : C.white, x, 0, 2, 4);
  },
  bike: (g, w, h) => {
    // Leant on the wall, seen from the side: two wheels (black tyre, grey rim, hub), the frame's
    // triangle in red, the saddle and the handlebar.
    const wy = h / 2 + 1;
    for (const wx of [5, w - 5]) {
      circle(g, C.black, wx, wy, 4.5);
      circle(g, '#9a9aa2', wx, wy, 3.6);
      circle(g, '#3a3640', wx, wy, 2.6);
      rect(g, '#9a9aa2', wx - 0.5, wy - 2.6, 1, 5.2);
      rect(g, '#9a9aa2', wx - 2.6, wy - 0.5, 5.2, 1);
      rect(g, C.steel, wx - 1, wy - 1, 2, 2);
    }
    const mx = w / 2;
    g.strokeStyle = C.red;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(5, wy); g.lineTo(mx, wy); g.lineTo(mx - 2, wy - 4); g.lineTo(5, wy);
    g.moveTo(mx, wy); g.lineTo(w - 7, wy - 4); g.lineTo(mx - 2, wy - 4);
    g.moveTo(w - 7, wy - 4); g.lineTo(w - 5, wy);
    g.stroke();
    rect(g, C.black, mx - 4, wy - 6, 4, 2); // the saddle
    rect(g, C.black, w - 8, wy - 6, 3, 1); // the handlebar
  },
  bucket: (g, w, h) => {
    // A yellow mop bucket, grey water in it, the mop stood in with its handle against the wall.
    circle(g, C.black, w / 2 - 1, h / 2 + 1, 3.8);
    circle(g, C.yellow, w / 2 - 1, h / 2 + 1, 3.2);
    circle(g, '#6a8090', w / 2 - 1, h / 2 + 1, 2.2);
    rect(g, C.white, w / 2 - 2, h / 2, 2, 2);
    rect(g, C.white, w / 2 - 1, h / 2 + 1, 2, 1);
    rect(g, C.woodLight, w / 2, 1, 1, h / 2);
  },
};

/**
 * The same furniture where nobody could hide: what a real person would see at a glance.
 * Same footprint and colours as in P, only the thing that decides "fits a person or not" changes.
 */
const SOLID: Record<string, Painter> = {
  window: (g, w, h) => {
    // Shut, a grille on the glass, flower pots on a shallow sill.
    niche(g, w, h);
    pane(g, w, true);
    rect(g, '#5a5478', 1, 5, w - 2, 3);
    circle(g, C.green, w * 0.3, 6, 1.5);
    circle(g, C.green, w * 0.7, 6, 1.5);
  },
  curtain: (g, w, h) => {
    // Blinds down over the glass and a short valance: nothing reaches the floor.
    niche(g, w, h);
    pane(g, w, false);
    for (let y = 1; y < 4; y += 1) rect(g, y % 2 ? C.white : '#b8b4c8', 1, y, w - 2, 1);
    rect(g, C.red, 0, 5, w, 2);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.redDark, x, 5, 1, 2);
    rect(g, '#5a5478', 1, 7, w - 2, 2);
  },
  balcony: (g, w, h) => {
    // A French balcony: a railing right on the glass door, no floor out there.
    niche(g, w, h);
    rect(g, NIGHT, 1, 0, w - 2, 4);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.grey, x, 3, 1, 3);
    rect(g, C.grey, 1, 5, w - 2, 1);
    frame(g, C.glass, C.white, 1, 6, w - 2, 4);
    rect(g, C.white, w / 2, 6, 1, 4);
  },
  bed: (g, w, h) => {
    // On a solid platform with drawers: the mattress sits inside a wide wooden base.
    frame(g, C.wood, C.woodDark, 0, 0, w, h);
    rect(g, C.woodDark, 0, 0, w, 3);
    rect(g, C.white, 3, 3, w - 6, h - 6);
    rect(g, '#fff', 4, 4, w / 2 - 5, 6);
    rect(g, '#fff', w / 2 + 1, 4, w / 2 - 5, 6);
    rect(g, C.pink, 3, h * 0.38, w - 6, h * 0.62 - 3);
    rect(g, C.pinkLight, 3, h * 0.38, w - 6, 3);
    for (const y of [h * 0.5, h * 0.8]) { rect(g, C.yellow, 1, y, 1, 2); rect(g, C.yellow, w - 2, y, 1, 2); }
  },
  wardrobe: (g, w, h) => {
    // Open shelves: folded clothes, the back wall seen through.
    rect(g, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.dark, 1, 1, w - 2, h - 3);
    rect(g, C.woodDark, w / 2, 1, 1, h - 3);
    const cols = [C.blue, C.white, C.pink, '#5a6a4a'];
    for (let x = 2, i = 0; x < w - 2; x += 4, i++) if (x !== w / 2) rect(g, cols[i % cols.length], x, 2, 3, h - 5);
  },
  furs: (g, w, h) => {
    // A shallow chest of drawers, no doors at all.
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 3);
    rect(g, C.woodDark, 1, (h - 3) / 2, w - 2, 1);
    for (const x of [w / 4, (w * 3) / 4]) rect(g, C.yellow, x, 2, 2, 1);
  },
  closet: (g, w, h) => {
    // An open clothes rail with short shirts, the floor visible under them.
    rect(g, C.steel, 0, 1, w, 1);
    const cols = [C.white, C.blue, C.pink, '#5a6a4a', C.yellow];
    for (let x = 1, i = 0; x < w - 2; x += 3, i++) rect(g, cols[i % cols.length], x, 2, 2, h / 2 - 1);
  },
  coats: (g, w, h) => {
    // Short jackets on wall hooks, floor below.
    rect(g, C.woodDark, 0, 0, w, 2);
    rect(g, '#6a4a3a', 1, 2, 4, h / 2 - 1);
    rect(g, C.blue, 7, 2, 4, h / 2 - 2);
  },
  stairs: (g, w, h) => {
    // The space under the steps is closed in: a cupboard front.
    rect(g, C.woodDark, 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, C.woodLight, 1, y, w - 3, 2);
    rect(g, C.wood, w - 3, 2, 3, h / 2);
    rect(g, C.yellow, w - 2, h / 4, 1, 2);
  },
  sofa: (g, w, h) => sofaBody(g, w, h, 0),
  table: (g, w, h) => {
    // A bare wooden table: the floor shows all round, nothing hangs down.
    rect(g, C.woodDark, 2, 2, w - 4, h - 4);
    rect(g, C.woodLight, 3, 3, w - 6, h - 6);
    for (let y = 5; y < h - 3; y += 4) rect(g, C.wood, 3, y, w - 6, 1);
    rect(g, C.white, w / 2 - 3, h / 2 - 2, 6, 4); // placemat
    circle(g, C.yellow, w / 2, h / 2, 1.5);
  },
  bathtub: (g, w, h) => bathOpen(g, w, h),
  shower: (g, w, h) => {
    // Clear glass: an empty tray, the drain plainly visible.
    rect(g, '#2a3a40', 0, 0, w, h);
    g.strokeStyle = C.glass;
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    circle(g, C.grey, w / 2, h / 2, 1.5);
    rect(g, C.white, 0, h - 1, w, 1);
  },
  laundry: (g, w, h) => {
    // A small basket with a few things in it.
    frame(g, '#c8c4bc', '#8a867e', w / 2 - 3, h / 2 - 2, 6, 5);
    rect(g, C.pink, w / 2 - 2, h / 2 - 1, 2, 2);
    rect(g, C.blue, w / 2, h / 2, 2, 2);
  },
  pipes: (g, w) => {
    // Thin pipes clamped flat to the wall.
    rect(g, C.grey, 0, 0, w, 1);
    rect(g, C.steel, 0, 2, w, 1);
    for (let x = 3; x < w; x += 8) rect(g, C.dark, x, 0, 1, 3);
  },
  boiler: (g, w) => {
    // A small boiler on the wall, the floor under it empty.
    frame(g, C.white, C.grey, w / 2 - 3, 0, 6, 5);
    circle(g, C.red, w / 2, 2, 1);
  },
  boxes: (g, w, h) => {
    // One low row of flat boxes.
    frame(g, C.card, '#8a6030', 1, 1, w / 2 - 2, h / 2);
    frame(g, C.card, '#8a6030', w / 2 + 1, 1, w / 2 - 2, h / 2);
    rect(g, '#d8c090', 2, h / 4, w / 2 - 4, 1);
    rect(g, '#d8c090', w / 2 + 2, h / 4, w / 2 - 4, 1);
  },
  chest: (g, w, h) => {
    // Lid thrown open against the wall, packed to the top.
    rect(g, C.woodDark, 0, 0, w, 2);
    frame(g, C.wood, C.woodDark, 0, 3, w, h - 4);
    const cols = [C.white, C.pink, C.blue, C.yellow, '#5a6a4a'];
    for (let x = 1, i = 0; x < w - 2; x += 3, i++) rect(g, cols[i % cols.length], x + 1, 4, 2, h - 7);
  },
};

/** The bath as it was: no curtain, water in plain view. */
function bathOpen(g: Ctx, w: number, h: number) {
  frame(g, C.white, C.grey, 0, 0, w, h);
  rect(g, C.water, 2, 2, w - 4, h - 4);
  rect(g, C.glass, 3, 3, w / 3, 1);
  rect(g, C.steel, 1, h / 2 - 1, 2, 2);
}

const generic: Painter = (g, w, h) => frame(g, C.wood, C.woodDark, 0, 0, w, h);

/** A colour a step darker (for a shoe's opening). */
function shadeHex(c: string): string {
  const n = parseInt(c.slice(1), 16);
  const k = (v: number) => Math.max(0, Math.round(v * 0.55));
  return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`;
}

/** Pieces with no front or back, seen from above: never turned to their wall. */
const UPRIGHT = new Set(['plant', 'lamp', 'bin', 'bucket', 'umbrella', 'laundry']);

/**
 * Paint `kind` into the pixel rect (x, y, w, h), its back against `side`. `solid`: the twin nobody could hide in.
 * `tone`: a household's colours for this one piece (its upholstery, bedding, wood), and its `seed` for small choices.
 */
export function paintFurniture(g: Ctx, kind: string, x: number, y: number, w: number, h: number, side: Side, solid = false, tone?: Tone): void {
  const vertical = side === 'W' || side === 'E';
  const cw = vertical ? h : w;
  const ch = vertical ? w : h;
  // Round things with no front (a pot plant, a lamp, a bin) are drawn the same way up whatever wall they stand by:
  // turned, a pot plant would show its leaves under the pot.
  const angle = UPRIGHT.has(kind) && w === h ? 0 : side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? -Math.PI / 2 : Math.PI / 2;
  if (tone) { const { seed: s, ...cols } = tone; Object.assign(C, cols); seed = s ?? 0; }
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(angle);
  g.translate(-cw / 2, -ch / 2);
  ((solid ? SOLID[kind] : undefined) ?? P[kind] ?? generic)(g, cw, ch);
  g.restore();
  if (tone) { Object.assign(C, BASE); seed = 0; }
}

/** Kinds that give off light at night (for the renderer's glow pass). */
export const LIGHTS: Record<string, string> = {
  lamp: 'rgba(255,190,90,.24)',
  fireplace: 'rgba(255,140,60,.26)',
  tv: 'rgba(120,170,255,.18)',
  aquarium: 'rgba(90,170,255,.18)',
  window: 'rgba(150,190,255,.16)',
  curtain: 'rgba(150,190,255,.14)',
  balcony: 'rgba(150,190,255,.18)',
};

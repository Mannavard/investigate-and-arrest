/**
 * The police station's own furniture, drawn from above in code, 12 px a tile, in the canonical frame of
 * venue.ts: W along the wall, D into the room, the piece's back at the top. What hangs on a wall or a
 * partition is drawn upright, as one sees it standing before it.
 */
type Ctx = CanvasRenderingContext2D;
type Paint = (g: Ctx, W: number, D: number) => void;

const R = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const SH = 'rgba(0,0,0,0.35)', INK = '#14151a', PAPER = '#ece7d8', STEEL = '#9aa2ac', STEEL_HI = '#ccd4dc', STEEL_LO = '#646c76';
const LIT = '#6ab0ff', MANILA = '#c89a50', RED = '#d03a34', GREEN = '#3ac870', BRASS = '#d8a83a';

/** A partition's cloth: a frame along the top, what its owner has pinned to it. */
const FABRIC = '#53617a', FABRIC_HI = '#7d8cab', FABRIC_LO = '#36415a';
const cubicle = (o: { left: 'lamp' | 'files' | 'photo'; right: 'mug' | 'tray' | 'plant'; mine?: boolean }): Paint => (g, W, D) => {
  R(g, SH, 1, D - 1, W - 2, 1);
  // The worktop, L to L, its front edge.
  R(g, '#8a7a62', 0, 3, W, D - 4); R(g, '#a39176', 2, 4, W - 4, 1); R(g, '#54483a', 0, D - 2, W, 1);
  // The partition behind it and at both ends.
  R(g, FABRIC, 0, 0, W, 4); R(g, FABRIC_HI, 0, 0, W, 1); R(g, FABRIC_LO, 0, 3, W, 1);
  R(g, FABRIC, 0, 0, 2, D - 1); R(g, FABRIC_HI, 0, 0, 1, D - 1); R(g, FABRIC, W - 2, 0, 2, D - 1); R(g, FABRIC_HI, W - 1, 0, 1, D - 1);
  // Pinned up: notes, a photograph, a card on a red pin.
  R(g, '#f0d850', 4, 1, 2, 2); R(g, PAPER, 7, 1, 3, 2); R(g, '#8a8478', 8, 2, 1, 1); R(g, '#f08aa0', 11, 1, 2, 2);
  R(g, PAPER, W - 12, 1, 3, 2); R(g, '#4a5a6a', W - 11, 1, 1, 2); R(g, RED, W - 8, 1, 1, 1); R(g, '#a8d870', W - 6, 1, 2, 2);
  // The monitor over the chair, the keyboard, the mouse.
  const m = W / 2;
  R(g, INK, m - 5, 2, 10, 3); R(g, LIT, m - 4, 3, 8, 1); R(g, '#d8ecff', m - 4, 3, 3, 1); R(g, INK, m - 1, 5, 2, 1);
  R(g, '#d0d4da', m - 4, 7, 7, 2); R(g, '#8a8e98', m - 3, 8, 5, 1); R(g, '#e8eaee', m + 4, 7, 1, 2);
  if (o.left === 'lamp') { R(g, '#1f4a38', 4, 5, 4, 2); R(g, '#ffe8a0', 4, 7, 4, 1); R(g, BRASS, 5, 8, 2, 1); }
  else if (o.left === 'files') { R(g, MANILA, 3, 5, 6, 4); R(g, '#e0b870', 3, 5, 6, 1); R(g, PAPER, 4, 7, 5, 1); }
  else { R(g, '#3a2418', 4, 5, 4, 4); R(g, '#a8c8e0', 5, 6, 2, 2); }
  if (o.right === 'mug') { R(g, '#f0f0ea', W - 7, 5, 3, 3); R(g, '#4a2a16', W - 6, 6, 1, 1); R(g, INK, W - 11, 5, 3, 4); R(g, GREEN, W - 10, 6, 1, 1); }
  else if (o.right === 'tray') { R(g, '#3a3e48', W - 9, 5, 6, 4); R(g, PAPER, W - 8, 5, 4, 3); }
  else { R(g, '#a85a34', W - 7, 6, 3, 3); R(g, '#5aa04a', W - 8, 4, 5, 3); R(g, '#7cc468', W - 7, 4, 2, 1); }
  // The detective's own: the open case file, a brass plate on the edge.
  if (o.mine) { R(g, MANILA, 3, 6, 8, 4); R(g, PAPER, 4, 6, 3, 3); R(g, PAPER, 8, 6, 2, 3); R(g, RED, 5, 7, 1, 1); R(g, BRASS, m - 3, D - 2, 6, 1); }
};
/** A cubicle's wing beside the chair: the partition, the return of the desk, the drawers under it. */
const cubside: Paint = (g, W, D) => {
  R(g, FABRIC, 0, 0, W, 3); R(g, FABRIC_HI, 0, 0, W, 1);
  R(g, PAPER, 2, 1, 2, 2); R(g, '#f0d850', 6, 1, 2, 1);
  R(g, SH, 0, D - 3, W, 1);
  R(g, '#8a7a62', 0, 3, W, D - 6); R(g, '#a39176', 0, 3, W, 1); R(g, '#54483a', 0, D - 4, W, 1);
  R(g, MANILA, 2, 4, 5, 3); R(g, PAPER, 3, 4, 3, 1); R(g, '#3a5a8a', 8, 4, 2, 3);
};
/** The case board: cork in a wooden frame, faces and papers joined by red string. */
const caseboard: Paint = (g, W) => {
  R(g, SH, 1, 9, W - 1, 2);
  R(g, '#4a2e1a', 0, 0, W, 9); R(g, '#7a5232', 0, 0, W, 1); R(g, '#b88a56', 1, 1, W - 2, 7); R(g, '#a4784a', 1, 7, W - 2, 1);
  const face = (x: number, y: number) => { R(g, PAPER, x, y, 4, 5); R(g, '#3a4a5e', x + 1, y + 1, 2, 3); R(g, '#d8a888', x + 1, y + 1, 2, 1); };
  face(3, 2); face(14, 1); face(25, 2); face(38, 1);
  R(g, PAPER, 9, 3, 3, 4); R(g, '#8a8478', 10, 4, 1, 1); R(g, '#a8c0d8', 31, 2, 5, 4); R(g, '#5a7a9a', 32, 3, 3, 1); R(g, '#f0d850', 20, 4, 3, 3); R(g, PAPER, 43, 3, 3, 4);
  R(g, RED, 5, 2, 10, 1); R(g, RED, 16, 1, 1, 1); R(g, RED, 17, 3, 9, 1); R(g, RED, 27, 2, 12, 1); R(g, RED, 27, 2, 1, 2);
};
/** The chief's: dark wood, a green-shaded lamp, a blotter, the nameplate toward the visitors. */
const chiefdesk: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1);
  R(g, '#3a1f12', 0, 0, W, D - 1); R(g, '#6a3c22', 1, 1, W - 2, D - 3); R(g, '#8a5432', 1, 1, W - 2, 1);
  R(g, BRASS, W / 2 - 5, 1, 10, 1);
  R(g, '#1f3a2e', W / 2 - 6, 4, 12, 6); R(g, PAPER, W / 2 - 3, 5, 6, 4); R(g, '#8a8478', W / 2 - 2, 6, 4, 1);
  R(g, '#1f6a48', 3, 3, 5, 3); R(g, '#ffe8a0', 3, 6, 5, 1); R(g, INK, W - 8, 3, 5, 4); R(g, RED, W - 7, 4, 1, 1); R(g, MANILA, W - 9, 8, 5, 2);
};
/** A wall of glass: steel posts, blinds half drawn. */
const glasswall: Paint = (g, W, D) => {
  R(g, '#2c3a48', 0, 3, W, D - 6); R(g, '#7ab0cc', 0, 4, W, D - 8); R(g, '#c4e4f2', 0, 4, W, 1);
  for (let x = 2; x < W; x += 3) R(g, '#dfe4e6', x, 5, 1, 2);
  for (let x = 0; x <= W; x += 12) R(g, STEEL, Math.min(x, W - 1), 3, 1, D - 6);
};
/** The one-way glass in the interview room's wall: a mirror on its side. */
const mirrorglass: Paint = (g, W, D) => {
  R(g, INK, 0, 2, W, D - 4); R(g, '#5a7a8c', 1, 3, W - 2, D - 6);
  for (let x = 4; x < W - 4; x += 9) { R(g, '#b8d8e6', x, 3, 3, 1); R(g, '#b8d8e6', x - 1, 5, 3, 1); R(g, '#8ab0c2', x - 2, 7, 3, 1); }
};
/** The recording desk behind the glass: two screens showing the room, sliders, headphones. */
const obsdesk: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1);
  R(g, '#2c2f38', 0, 0, W, D - 1); R(g, '#4a4e5c', 0, 1, W, 1); R(g, '#1c1e24', 0, D - 2, W, 1);
  for (const x of [2, W - 12]) { R(g, INK, x, 1, 10, 5); R(g, '#7a9a8a', x + 1, 2, 8, 3); R(g, '#d8e8dc', x + 3, 3, 1, 1); R(g, '#2a3a34', x + 5, 3, 2, 2); }
  R(g, RED, W / 2 - 1, 2, 2, 1);
  for (let x = W / 2 - 4; x < W / 2 + 4; x += 2) { R(g, '#8a8e98', x, 5, 1, 4); R(g, '#f0f0f0', x, 5 + ((x * 7) % 3), 1, 1); }
  R(g, '#e8b030', 4, 8, 4, 1); R(g, '#e8b030', 4, 8, 1, 2); R(g, '#e8b030', 7, 8, 1, 2);
};
/** Closed cases: shelves of folder spines. */
const folders: Paint = (g, W, D) => {
  R(g, SH, 1, D - 2, W - 1, 2); R(g, STEEL_LO, 0, 0, W, D - 2); R(g, INK, 1, 1, W - 2, D - 4);
  const c = [MANILA, '#a87838', '#7a8aa0', '#c8b080', '#8a4a3a', MANILA, '#5a6a58'];
  for (let x = 1; x < W - 1; x += 2) { const i = (x * 13) % 7; if (i === 6 && x % 5 === 0) continue; R(g, c[i], x, 1 + (i % 2), 2, D - 5 - (i % 2)); R(g, INK, x + 1, 2, 1, D - 6); R(g, PAPER, x, 4, 1, 1); }
  R(g, STEEL_HI, 0, D - 3, W, 1);
};
/** The district on the wall: blocks, the river of an avenue, pins. */
const citymap: Paint = (g, W) => {
  R(g, '#3a2a1c', 0, 0, W, 8); R(g, '#d8e0d0', 1, 1, W - 2, 6);
  for (let x = 2; x < W - 4; x += 5) for (const y of [1, 4]) R(g, (x + y) % 3 ? '#a8b8a4' : '#c8b89a', x, y, 4, 2);
  R(g, '#e8c860', 16, 1, 1, 6); R(g, RED, 8, 3, 2, 2); R(g, RED, 25, 2, 2, 2); R(g, '#3a6ac8', 13, 4, 2, 2);
};
/** Wanted: faces in rows under a red heading. */
const wanted: Paint = (g, W) => {
  R(g, '#3a2a1c', 0, 0, W, 9); R(g, '#c0a070', 1, 1, W - 2, 7);
  for (let x = 2; x + 5 <= W - 1; x += 6) { R(g, PAPER, x, 1, 5, 7); R(g, RED, x, 1, 5, 1); R(g, '#3a4250', x + 1, 3, 3, 3); R(g, '#d8a888', x + 2, 3, 1, 2); R(g, '#8a8478', x + 1, 7, 3, 1); }
};
/** Where they are photographed: the height lines on the wall, a figure's mark on the floor, the camera. */
const heightwall: Paint = (g, W, D) => {
  R(g, '#e4e6e2', 0, 0, W, 8);
  for (let y = 1; y < 8; y += 2) { R(g, '#3a3e48', 0, y, W, 1); R(g, INK, 0, y, 3, 1); }
  R(g, '#e8c030', W / 2 - 4, D - 3, 3, 2); R(g, '#e8c030', W / 2 + 1, D - 3, 3, 2);
};

const long = (g: Ctx, x: number, y: number, c: string) => { R(g, INK, x, y, 2, 9); R(g, c, x, y + 6, 2, 3); R(g, STEEL, x, y, 1, 4); };
/** Long guns upright in their rack, a chain across. */
const gunrack: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#4e5a50', 0, 0, W, D - 1); R(g, '#7a887c', 0, 0, W, 1); R(g, '#2c342e', 1, 1, W - 2, D - 3);
  for (let x = 2, i = 0; x + 2 < W; x += 4, i++) long(g, x, 1, i % 3 ? '#7a4a28' : '#2e3036');
  R(g, STEEL_HI, 0, 5, W, 1);
};
const ammobox: Paint = (g, W, D) => {
  for (let x = 0; x + 7 < W; x += 8) { R(g, SH, x + 1, D - 2, 8, 1); R(g, '#4f5a34', x, 1, 7, D - 4); R(g, '#707e4a', x, 1, 7, 2); R(g, '#e8c030', x + 2, 5, 3, 2); R(g, INK, x + 3, 2, 1, 1); }
};
/** The issue counter: a pistol and its magazine on the mat, the book to sign. */
const guncounter: Paint = (g, W, D) => {
  R(g, SH, 0, D - 1, W, 1); R(g, '#3a3e44', 0, 0, W, D - 1); R(g, STEEL, 0, 1, W, D - 4); R(g, STEEL_HI, 0, 1, W, 1);
  R(g, '#2a4a3a', 1, 3, 7, 5); R(g, INK, 2, 4, 5, 2); R(g, INK, 5, 6, 2, 2); R(g, PAPER, 9, 3, 3, 4); R(g, '#8a8478', 9, 5, 2, 1);
};
/** Body armour on hangers. */
const vests: Paint = (g, W, D) => {
  R(g, STEEL_HI, 0, 1, W, 1);
  for (const x of [0, 6]) { R(g, SH, x + 1, 9, 5, 1); R(g, '#1e2838', x, 2, 5, D - 5); R(g, '#34445e', x + 1, 3, 3, 3); R(g, '#e8e8e8', x + 1, 6, 3, 1); }
};
const lockbench: Paint = (g, W, D) => {
  R(g, SH, 1, D - 4, W - 1, 1); R(g, INK, 2, 3, 2, 6); R(g, INK, W - 4, 3, 2, 6);
  R(g, '#9a6c42', 0, 3, W, 5); R(g, '#bc8a58', 0, 3, W, 1); R(g, '#6e4a2c', 0, 5, W, 1); R(g, '#e4e8ec', W - 9, 3, 5, 3); R(g, '#34445e', W - 9, 5, 5, 1);
};

const benchTop = (g: Ctx, W: number, D: number) => { R(g, SH, 1, D - 1, W - 1, 1); R(g, '#5a646e', 0, 0, W, D - 1); R(g, '#d4dade', 0, 0, W, D - 3); R(g, '#f0f4f6', 0, 0, W, 1); };
const flask = (g: Ctx, x: number, y: number, c: string) => { R(g, '#a8c4d0', x + 1, y, 1, 2); R(g, c, x, y + 2, 3, 3); R(g, '#ffffff', x, y + 2, 1, 1); };
const scope = (g: Ctx, x: number, y: number) => { R(g, INK, x, y + 6, 6, 2); R(g, '#2e3038', x + 1, y, 3, 7); R(g, '#e8ecf0', x + 1, y + 1, 1, 4); R(g, '#8fd0ff', x + 3, y + 5, 2, 1); };
const labbench: Paint = (g, W, D) => {
  benchTop(g, W, D);
  scope(g, 3, 0); flask(g, 12, 2, '#5ac0e8'); flask(g, 16, 1, '#e8b04a'); flask(g, 20, 2, '#c85a8a');
  R(g, '#8a6a42', 26, 2, 9, 3); for (let x = 27; x < 35; x += 2) R(g, x % 4 === 3 ? '#c83a3a' : '#e8f0f4', x, 1, 1, 4);
  scope(g, W - 9, 0);
};
/** The fume cupboard: a lit glass front, a flask on its burner inside. */
const fumehood: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#b8c0c8', 0, 0, W, D - 1); R(g, '#e8eef2', 0, 0, W, 1);
  R(g, '#28424c', 2, 2, W - 4, 6); R(g, '#d8f4ff', 2, 2, W - 4, 1); flask(g, 6, 3, '#7ae0a0'); flask(g, 14, 3, '#e8b04a'); R(g, '#ff8a3a', 14, 8, 3, 1);
  R(g, '#7a828c', 2, 9, W - 4, 1); R(g, GREEN, W - 4, 9, 1, 1);
};
/** A drying cabinet: a glass door, a stained shirt on its hanger inside. */
const drycab: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#c4ccd2', 0, 0, W, D - 1); R(g, '#2a3a44', 2, 1, W - 4, D - 4);
  R(g, STEEL_HI, 3, 2, W - 6, 1); R(g, '#d8dce6', 3, 3, 6, 5); R(g, '#a02a24', 5, 5, 2, 2); R(g, INK, W - 1, 4, 1, 3);
};
/** The examination table under its lamp: a coat laid out flat on paper, numbered markers. */
const examtable: Paint = (g, W, D) => {
  R(g, SH, 2, 3, W - 2, D - 3); R(g, STEEL_LO, 0, 1, W, D - 3); R(g, STEEL_HI, 1, 2, W - 2, D - 6); R(g, '#f4f2ea', 2, 3, W - 4, D - 8);
  R(g, '#4a3a5e', 7, 5, 10, 11); R(g, '#4a3a5e', 4, 6, 16, 4); R(g, '#6a5682', 11, 5, 1, 11); R(g, '#8a1e1e', 13, 9, 3, 3);
  R(g, '#f0c820', 18, 12, 3, 3); R(g, INK, 19, 13, 1, 1); R(g, '#f0c820', 3, 14, 3, 3); R(g, INK, 4, 15, 1, 1);
};
/** The analyser and its computer: a rack of tubes, peaks on the screen. */
const labpc: Paint = (g, W, D) => {
  benchTop(g, W, D);
  R(g, INK, 2, 1, 10, 6); R(g, '#103424', 3, 2, 8, 4); for (const [x, h] of [[4, 2], [6, 4], [8, 1], [9, 3]]) R(g, '#5af08a', x, 6 - h, 1, h);
  R(g, '#eceff2', 14, 1, 8, 7); R(g, '#4a90c8', 15, 2, 6, 2); R(g, INK, 15, 5, 6, 2); R(g, RED, 16, 5, 1, 1); R(g, GREEN, 19, 5, 1, 1);
};
/** The recovery tank: a long steel trough of water a test bullet is fired into. */
const watertank: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, STEEL_LO, 0, 0, W, D - 1); R(g, STEEL_HI, 0, 0, W, 1);
  R(g, '#1e5a7e', 2, 2, W - 4, D - 5); R(g, '#3a8ab4', 3, 3, W - 8, 1); R(g, '#7ac4e0', 6, 5, 5, 1); R(g, '#7ac4e0', 14, 4, 4, 1);
  R(g, INK, W - 4, 3, 4, 3); R(g, BRASS, 9, 6, 2, 1);
};
/** The comparison microscope: two stages under one bridge, the two bullets side by side on its screen. */
const compmicro: Paint = (g, W, D) => {
  benchTop(g, W, D);
  R(g, INK, 2, 6, 4, 2); R(g, INK, 9, 6, 4, 2); R(g, '#2e3038', 3, 1, 2, 5); R(g, '#2e3038', 10, 1, 2, 5); R(g, '#e8ecf0', 3, 1, 9, 2); R(g, '#8fd0ff', 3, 5, 2, 1); R(g, '#8fd0ff', 10, 5, 2, 1); R(g, INK, 6, 3, 3, 2);
  R(g, INK, 15, 0, 8, 7); R(g, '#c88a4a', 16, 1, 3, 5); R(g, '#a86a34', 19, 1, 3, 5); for (let y = 1; y < 6; y += 2) R(g, '#6a3e1c', 16, y, 6, 1);
};
/** The firearms bench: a revolver, a pistol, casings in a row on a white strip. */
const gunbench: Paint = (g, W, D) => {
  benchTop(g, W, D);
  R(g, '#2a4a3a', 2, 1, 21, 7);
  R(g, INK, 4, 2, 6, 2); R(g, '#7a4a28', 8, 4, 2, 3); R(g, INK, 13, 2, 7, 2); R(g, INK, 18, 4, 2, 3); R(g, STEEL_HI, 13, 2, 7, 1);
  R(g, '#f4f2ea', 25, 2, 9, 5); for (let x = 26; x < 34; x += 2) R(g, BRASS, x, 3, 1, 3);
};

/** Temporary lockers: steel doors of three sizes, one open and empty. */
const evlockers: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#3a4048', 0, 0, W, D - 1);
  for (let x = 1, i = 0; x + 5 <= W; x += 6, i++) for (const [y, h] of (i % 2 ? [[1, 9]] : [[1, 4], [6, 4]]) as [number, number][]) {
    R(g, '#8a94a0', x, y, 5, h); R(g, '#b0bac4', x, y, 5, 1); R(g, RED, x + 1, y + 2, 2, 1); R(g, INK, x + 4, y + 2, 1, 1);
  }
};
const counterTop = (g: Ctx, W: number, D: number) => {
  R(g, SH, 0, 0, W, 1); R(g, '#3a3e46', 0, 1, W, D - 2); R(g, '#7a6a50', 0, 3, W, D - 5); R(g, '#94826a', 0, 3, W, 1);
  // The mesh above it, on the public's side.
  R(g, STEEL_LO, 0, D - 3, W, 2); for (let x = 0; x < W; x += 2) R(g, STEEL_HI, x, D - 3, 1, 1);
};
/** The property counter: sealed bags with red tape, the register, scales. */
const evcounter: Paint = (g, W, D) => { counterTop(g, W, D); R(g, '#d8c8a0', 2, 4, 5, 4); R(g, RED, 2, 5, 5, 1); R(g, INK, 13, 3, 8, 2); R(g, LIT, 14, 3, 6, 1); R(g, '#d0d4da', 14, 6, 6, 1); };
const evcounter2: Paint = (g, W, D) => { counterTop(g, W, D); R(g, PAPER, 2, 4, 4, 4); R(g, PAPER, 7, 4, 4, 4); R(g, '#8a8478', 3, 5, 2, 1); R(g, '#8a8478', 8, 6, 2, 1); R(g, '#c8ccd4', 15, 4, 6, 3); R(g, '#e8f0f4', 16, 4, 4, 1); };
const rack = (seed: number): Paint => (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, STEEL_LO, 0, 0, W, D - 1); R(g, '#22262c', 1, 1, W - 2, D - 3);
  for (let x = 1, i = seed; x + 7 <= W; x += 8, i++) {
    const k = (i * 5 + seed) % 4;
    if (k === 3) { R(g, '#a8b8c0', x + 1, 2, 5, 6); R(g, INK, x + 2, 4, 3, 1); R(g, '#7a4a28', x + 4, 5, 1, 2); R(g, RED, x + 1, 2, 5, 1); } // a bagged weapon
    else { R(g, k === 1 ? '#b08a58' : '#c49c68', x, 1, 7, 7); R(g, '#dcb880', x, 1, 7, 1); R(g, RED, x + (k === 2 ? 0 : 3), 1, k === 2 ? 7 : 1, k === 2 ? 1 : 7); R(g, PAPER, x + 4, 4, 2, 2); }
  }
  R(g, STEEL_HI, 0, D - 2, W, 1);
};

// ---- the garage ----
const tyre = (g: Ctx, x: number, y: number) => { R(g, '#0e0e10', x + 1, y, 6, 8); R(g, '#0e0e10', x, y + 1, 8, 6); R(g, '#34343a', x + 1, y + 1, 6, 1); R(g, '#8a8e96', x + 2, y + 2, 4, 4); R(g, '#1c1c20', x + 3, y + 3, 2, 2); };
const tyrerack: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#c0661e', 0, 0, W, D - 1); R(g, '#e88a3a', 0, 0, W, 1); R(g, '#2a2c32', 1, 1, W - 2, D - 3);
  for (let x = 1; x + 8 <= W; x += 9) tyre(g, x, 1);
};
const tyres: Paint = (g) => { tyre(g, 1, 1); tyre(g, 4, 3); };
/** A red tool chest on wheels: drawers with steel pulls, spanners left on its lid. */
const toolchest: Paint = (g, W, D) => {
  R(g, SH, 1, D - 1, W - 1, 1); R(g, '#7a1a16', 0, 1, W, D - 2); R(g, '#c8302a', 0, 1, W, 5); R(g, '#e85a4a', 0, 1, W, 1);
  R(g, STEEL_HI, 2, 3, 5, 1); R(g, STEEL_HI, 8, 2, 1, 3); for (const y of [7, 9]) R(g, STEEL_HI, 3, y, W - 6, 1);
};
/** The compressor: a blue tank with its motor, a gauge, a coil of red hose. */
const compressor: Paint = (g, W, D) => {
  R(g, SH, 1, D - 2, W - 1, 2); R(g, '#1e4a80', 0, 3, W, 7); R(g, '#3a78c0', 0, 3, W, 2); R(g, INK, 2, 0, 5, 4); R(g, STEEL, 3, 1, 3, 1);
  R(g, '#f0f0ea', 9, 1, 2, 2); R(g, RED, 6, 7, 5, 1); R(g, RED, 6, 9, 5, 1); R(g, RED, 6, 8, 1, 1); R(g, RED, 10, 8, 1, 1);
};
const oildrums: Paint = (g) => { for (const [x, y, c, hi] of [[0, 0, '#2a5a8a', '#4a86c0'], [5, 4, '#b8862a', '#e0b04a']] as const) { R(g, SH, x + 1, y + 2, 7, 6); R(g, c, x + 1, y, 5, 7); R(g, c, x, y + 1, 7, 5); R(g, hi, x + 1, y + 1, 5, 1); R(g, INK, x + 4, y + 3, 1, 1); } };
/** An engine hoist: its forked feet, the jib with a chain and an engine block hanging from it. */
const hoist: Paint = (g, W, D) => {
  R(g, SH, 2, 4, W - 2, D - 4); R(g, '#c8302a', 1, 0, 2, D); R(g, '#c8302a', W - 3, 0, 2, D); R(g, '#e85a4a', 1, 0, W - 2, 2); R(g, '#e85a4a', W / 2 - 1, 0, 2, 7);
  R(g, INK, W / 2 - 3, 6, 6, 5); R(g, STEEL, W / 2 - 2, 7, 4, 2); R(g, STEEL_HI, W / 2 - 1, 5, 1, 2);
};

export const STATION_THINGS: Record<string, Paint> = {
  cubicle: cubicle({ left: 'files', right: 'mug' }), cubicle2: cubicle({ left: 'photo', right: 'tray' }), cubicle3: cubicle({ left: 'lamp', right: 'plant' }),
  mydesk: cubicle({ left: 'lamp', right: 'mug', mine: true }), cubside, caseboard, chiefdesk, glasswall, mirrorglass, obsdesk, folders, citymap, wanted, heightwall,
  gunrack, ammobox, guncounter, vests, lockbench, labbench, fumehood, drycab, examtable, labpc, watertank, compmicro, gunbench,
  evlockers, evcounter, evcounter2, evrack: rack(1), evrack2: rack(2),
  tyrerack, tyres, toolchest, compressor, oildrums, hoist,
};

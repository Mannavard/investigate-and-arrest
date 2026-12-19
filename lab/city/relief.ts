/**
 * Lab (dev only): the district with a little relief, GTA-style. The camera stays straight above, but every
 * building is a box: its roof is scaled away from the middle of the screen and the walls that face the
 * middle are stretched between the foot and the roof. Walls are painted as flat facades (windows come from
 * the floor plans) and drawn in thin horizontal slices, one per pixel of height.
 */
import { pixelText } from './font';
import { FT, T, type Building } from './gen';
import { canvas, shade } from './paint';

export type Face = 'N' | 'S' | 'E' | 'W';
export type Lit = false | 'warm' | 'tv';

/** Ground floor is taller (door, shop glass, sign); the rest are 10 px; a parapet on top. */
export const FH0 = 19;
export const FH = 10;
export const PARAPET = 3;
export const heightOf = (floors: number) => FH0 + (floors - 1) * FH + PARAPET;
const floorZ = (f: number) => (f === 0 ? 0 : FH0 + (f - 1) * FH);

/** A box on the map, world px. `b` is null for the plain blocks around the district. */
/** `style`: a plain box that is not a building — the jail's wall (one storey, blank) or a watchtower (a lit cab on top). */
export interface Slab { id: number; x: number; y: number; w: number; h: number; floors: number; roof: string; b: Building | null; style?: 'wall' | 'tower' }
export interface LitCell { f: number; i: number; kind: 'win' | 'sign'; rgb: string; z: number }
export interface Facade { img: HTMLCanvasElement; lit: LitCell[]; sig: string }
/** A light to add to the light map, in scene px. */
export interface Spot { x: number; y: number; r: number; a: number; rgb: string }
export interface View { cx: number; cy: number; vx: number; vy: number; sw: number; sh: number; k: number }
/**
 * What was drawn, in order, for the light map: walls get a little sky light (more at the top), a roof
 * puts the plain night back over whatever wall of a farther box it covers. Scene px.
 */
export type Shape =
  | { k: 'wall'; p: number[]; bx: number; by: number; tx: number; ty: number }
  | { k: 'roof'; x: number; y: number; w: number; h: number };

const hash = (x: number, y: number, s = 0) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);
const hexRgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

// ---- facades --------------------------------------------------------------------------------------

export interface FacadeSpec {
  n: number;
  floors: number;
  seed: number;
  base: string;
  face: Face;
  cell: (f: number, i: number) => 'wall' | 'win' | 'door' | 'gdoor';
  lit: (f: number, i: number) => Lit;
  open: boolean;
  cool: boolean;
  sign: { text: string; color: string; i: number } | null;
  /** brick, stucco or stone (the town), siding (a house: clapboards, a home's windows downstairs too), concrete (the jail and its wall). */
  look?: Look;
  /** How the windows are cut, whether the flats have balconies, what runs under the parapet: each building its own. */
  win?: WinCut;
  balconies?: boolean;
  cornice?: 0 | 1 | 2;
}
type Look = 'brick' | 'stucco' | 'stone' | 'siding' | 'concrete';
type WinCut = 'std' | 'tall' | 'wide' | 'arch';
const TOWN_LOOKS: Look[] = ['brick', 'brick', 'stucco', 'stone'];
const WIN_CUTS: WinCut[] = ['std', 'tall', 'wide', 'arch'];
/** Plaster and stone take paler, quieter colours than brick. */
const STUCCO = ['#7a7488', '#86786a', '#6c7a80', '#8a7a7e', '#78806e'];
const STONE = ['#6e6a66', '#76705e', '#646a70'];

export interface Env {
  lit: (b: Building, face: Face) => (f: number, i: number) => Lit;
  open: (b: Building) => boolean;
}

const WALLS = ['#5b5580', '#6b5169', '#4d5d7a', '#615a4c', '#6e4b55', '#4a6068'];
/** Painted clapboard: pale blue, cream, sage, white, dove grey, butter — dimmed for the night. */
const SIDING = ['#7c8ca0', '#a09a84', '#7e907c', '#a4a4a4', '#8a8a92', '#a89a70', '#94807a'];
const SIDE_SHADE: Record<Face, number> = { N: -0.04, E: 0.12, S: -0.16, W: 0.03 };

export function specFor(sl: Slab, face: Face, env: Env): FacadeSpec {
  const horiz = face === 'N' || face === 'S';
  const b = sl.b;
  const base = WALLS[hash(sl.id, 1, 2) % WALLS.length];
  if (!b && sl.style) {
    // The wall is blank; the tower's cab has a window all round, lit.
    const tower = sl.style === 'tower';
    return {
      n: (horiz ? sl.w : sl.h) / T, floors: sl.floors, seed: sl.id, base: '#6a686c', face, look: 'concrete',
      cell: (f) => (tower && f === sl.floors - 1 ? 'win' : 'wall'), lit: () => (tower ? 'warm' : false), open: false, cool: false, sign: null,
    };
  }
  if (!b) {
    const fs = face.charCodeAt(0);
    return {
      n: (horiz ? sl.w : sl.h) / T, floors: sl.floors, seed: sl.id, base, face,
      cell: (_f, i) => (i % 2 === 1 ? 'win' : 'wall'),
      lit: (f, i) => (hash(f * 31 + i, sl.id, fs) % 7 === 0 ? 'warm' : false),
      open: false, cool: false, sign: null,
    };
  }
  const at = (i: number) => (face === 'N' ? i : face === 'S' ? (b.h - 1) * b.w + i : face === 'W' ? i * b.w : i * b.w + b.w - 1);
  const look: Look = b.kind === 'house' ? 'siding' : b.kind === 'prison' ? 'concrete' : TOWN_LOOKS[hash(b.id, 7, 3) % TOWN_LOOKS.length];
  return {
    n: horiz ? b.w : b.h, floors: b.floors.length, seed: b.id, face, look,
    win: b.kind === 'house' || b.kind === 'prison' ? 'std' : WIN_CUTS[hash(b.id, 9, 4) % WIN_CUTS.length],
    balconies: b.kind === 'flat' && face === b.front && hash(b.id, 11, 5) % 5 < 2,
    cornice: b.kind === 'house' || b.kind === 'prison' ? 0 : (hash(b.id, 13, 6) % 3) as 0 | 1 | 2,
    base: look === 'siding' ? SIDING[hash(sl.id, 5, 1) % SIDING.length] : look === 'concrete' ? '#6e6a66'
      : look === 'stucco' ? STUCCO[hash(b.id, 15, 7) % STUCCO.length] : look === 'stone' ? STONE[hash(b.id, 17, 8) % STONE.length] : base,
    cell: (f, i) => {
      if (f === 0 && b.garage && face === b.front && i >= b.garage.x0 && i <= b.garage.x1) return 'gdoor';
      const v = b.floors[f].t[at(i)]; return v === FT.WIN ? 'win' : v === FT.DOOR && f === 0 ? 'door' : 'wall';
    },
    lit: env.lit(b, face),
    open: env.open(b),
    cool: b.kind === 'shop',
    sign: b.sign && b.front === face ? { text: b.sign.text, color: b.sign.color, i: b.door.x - b.x } : null,
  };
}

/** What the lit windows look like right now: a change here means the facade must be painted again. */
export function facadeSig(o: FacadeSpec): string {
  let s = o.open ? 'o' : 'c';
  for (let f = 0; f < o.floors; f++)
    for (let i = 0; i < o.n; i++) if (o.cell(f, i) === 'win') { const l = o.lit(f, i); s += l ? (l === 'tv' ? 't' : 'w') : '.'; }
  return s;
}

export function paintFacade(o: FacadeSpec): Facade {
  const L = o.n * T;
  const H = heightOf(o.floors);
  const [c, g] = canvas(L, H);
  /** Rectangle by height: z up from the pavement. */
  const R = (col: string, x: number, z: number, w: number, hz: number) => { g.fillStyle = col; g.fillRect(x, H - z - hz, w, hz); };
  const wall = shade(o.base, SIDE_SHADE[o.face]);
  R(wall, 0, 0, L, H);
  const look = o.look ?? 'brick';
  if (look === 'siding') {
    // Clapboards: a shadow line under each board, the corner boards white.
    for (let z = 1; z < H - PARAPET; z += 2) R(shade(wall, -0.14), 0, z, L, 1);
    R(shade(wall, 0.35), 0, 0, 2, H - PARAPET); R(shade(wall, 0.35), L - 2, 0, 2, H - PARAPET);
  } else if (look === 'concrete') {
    // Poured panels: a joint every two tiles and between the floors, tie holes in rows.
    for (let x = 0; x < L; x += 2 * T) R(shade(wall, -0.16), x, 0, 1, H);
    for (let z = 6; z < H - PARAPET; z += 8) for (let x = 6; x < L; x += 12) R(shade(wall, -0.22), x, z, 1, 1);
  } else if (look === 'stucco') {
    // Smooth plaster: a plinth at the foot, a band along each floor, quoins up the corners.
    R(shade(wall, -0.2), 0, 0, L, 4);
    for (let z = 0; z < H - PARAPET - 3; z += 6) { const q = (z / 6) % 2 ? 3 : 5; R(shade(wall, 0.12), 0, z, q, 4); R(shade(wall, 0.12), L - q, z, q, 4); }
  } else if (look === 'stone') {
    // Big dressed blocks: wide courses, joints staggered.
    for (let z = 0; z < H - PARAPET; z += 5) {
      R(shade(wall, -0.16), 0, z, L, 1);
      const off = (z / 5) % 2 ? 5 : 0;
      for (let x = off; x < L; x += 10) R(shade(wall, -0.12), x, z + 1, 1, 4);
    }
  } else {
    // Brick courses and joints.
    for (let z = 0; z < H - PARAPET; z += 3) {
      R(shade(wall, -0.1), 0, z, L, 1);
      const off = (z / 3) % 2 ? 3 : 0;
      for (let x = off; x < L; x += 6) R(shade(wall, -0.06), x, z + 1, 1, 2);
    }
  }
  for (let k = 0; k < (L * H) / 26; k++) {
    const hh = hash(k, o.seed, o.face.charCodeAt(0));
    R(hh % 2 ? shade(wall, 0.07) : shade(wall, -0.08), hh % L, (hh >>> 8) % (H - PARAPET), 1, 1);
  }
  R('rgba(0,0,0,0.25)', 0, 0, L, 2);
  // Floor slabs (plaster has a broader band).
  for (let f = 1; f < o.floors; f++) {
    R(shade(wall, -0.32), 0, floorZ(f) - 1, L, 1); R(shade(wall, 0.14), 0, floorZ(f), L, 1);
    if (look === 'stucco') R(shade(wall, 0.08), 0, floorZ(f) + 1, L, 1);
  }
  // Under the parapet: a row of dentils, or a heavy cornice.
  if (o.cornice === 1) for (let x = 1; x < L; x += 3) R(shade(wall, -0.3), x, H - PARAPET - 3, 1, 2);
  if (o.cornice === 2) { R(shade(wall, 0.22), 0, H - PARAPET - 3, L, 2); R(shade(wall, -0.45), 0, H - PARAPET - 4, L, 1); }
  // Parapet.
  R(shade(wall, 0.18), 0, H - PARAPET, L, PARAPET);
  R(shade(wall, -0.4), 0, H - PARAPET - 1, L, 1);
  R(shade(wall, 0.32), 0, H - 1, L, 1);

  const lit: LitCell[] = [];
  const frame = shade(wall, 0.28);
  for (let f = 0; f < o.floors; f++)
    for (let i = 0; i < o.n; i++) {
      const kind = o.cell(f, i);
      if (kind === 'win') {
        // The ground floor is shop glass in town; a house or the jail has the same windows all the way up.
        const shop = f === 0 && look !== 'siding' && look !== 'concrete';
        const cut = o.win ?? 'std';
        const x = shop ? i * T + 1 : i * T + (cut === 'tall' ? 3 : cut === 'wide' ? 1 : 2);
        const w = shop ? T - 2 : cut === 'tall' ? T - 6 : cut === 'wide' ? T - 2 : T - 4;
        const z = shop ? 4 : floorZ(f) + (cut === 'tall' ? 2 : 3);
        const hz = shop ? 9 : cut === 'tall' ? 7 : cut === 'wide' ? 5 : 6;
        const l = o.lit(f, i);
        R(frame, x - 1, z - 1, w + 2, hz + 2);
        const rgbHex = l === 'tv' ? '#7890d8' : shop && o.open ? (o.cool ? '#d8f0ff' : '#ffc890') : '#e8b870';
        R(l ? rgbHex : '#16202e', x, z, w, hz);
        if (l) R(shade(rgbHex, -0.25), x + (w >> 1), z, 1, hz);
        else { R('#2c4056', x, z + hz - 1, w, 1); R(frame, x + (w >> 1), z, 1, hz); }
        if (!shop) {
          // An arched head: the top corners filled in; a stone sill under every window.
          if (cut === 'arch') { R(frame, x, z + hz - 1, 1, 1); R(frame, x + w - 1, z + hz - 1, 1, 1); R(shade(wall, 0.3), x + 1, z + hz + 1, w - 2, 1); }
          R(shade(wall, 0.3), x - 1, z - 2, w + 2, 1);
          // A balcony: its slab under the window, a railing across the lower part.
          if (o.balconies && f > 0) {
            R(shade(wall, -0.5), x - 2, z - 3, w + 4, 2);
            R('#26262e', x - 2, z + 1, w + 4, 1);
            for (let px = x - 2; px < x + w + 2; px += 2) R('#26262e', px, z - 1, 1, 2);
          }
        }
        if (l) lit.push({ f, i, kind: 'win', rgb: hexRgb(rgbHex), z: z + hz / 2 });
      } else if (kind === 'gdoor') {
        // The overhead door: white panels in rows, the trim over it, a little row of windows near the top.
        R(shade(wall, -0.4), i * T, 0, T, 15);
        R('#b8b4a8', i * T, 0, T, 14);
        for (let z = 3; z < 14; z += 3) R('#948f84', i * T, z, T, 1);
        R('#6a7a8a', i * T + 2, 10, T - 4, 2);
        R(shade(wall, 0.3), i * T, 14, T, 1);
      } else if (kind === 'door') {
        R(shade(wall, -0.45), i * T, 0, T, 11);
        const leaf = look === 'siding' ? '#d8d2c0' : look === 'concrete' ? '#4a5058' : '#6a3e22';
        R(leaf, i * T + 1, 0, T - 2, 10);
        R(shade(leaf, 0.12), i * T + 2, 1, T - 4, 8);
        R('#5a3219', i * T + 2, 5, T - 4, 1);
        R('#d9b24a', i * T + T - 4, 4, 1, 1);
      }
    }

  let sig = o.open ? 'o' : 'c';
  if (o.sign) {
    const tw = o.sign.text.length * 4 - 1;
    const pw = tw + 4;
    const x0 = Math.max(0, Math.round(o.sign.i * T + T / 2 - pw / 2));
    const rgb = hexRgb(o.sign.color);
    if (o.open) { g.fillStyle = `rgba(${rgb},0.22)`; g.fillRect(x0 - 1, H - 19, pw + 2, 9); }
    R('#121216', x0, 11, pw, 7);
    R('#26262c', x0, 17, pw, 1);
    pixelText(g, o.sign.text, x0 + 2, H - 17, o.open ? o.sign.color : shade(o.sign.color, -0.72));
    if (o.open) lit.push({ f: 0, i: o.sign.i, kind: 'sign', rgb, z: 14 });
  }
  for (let f = 0; f < o.floors; f++) for (let i = 0; i < o.n; i++) if (o.cell(f, i) === 'win') { const l = o.lit(f, i); sig += l ? (l === 'tv' ? 't' : 'w') : '.'; }

  // E and W faces are cut in columns (one per height), so turn the picture on its side:
  // column z = height, row = distance along the wall.
  if (o.face === 'E' || o.face === 'W') {
    const [r, rg] = canvas(H, L);
    rg.setTransform(0, 1, -1, 0, H, 0);
    rg.drawImage(c, 0, 0);
    return { img: r, lit, sig };
  }
  return { img: c, lit, sig };
}

// ---- the box on screen ----------------------------------------------------------------------------

/**
 * Draws one box into the scene (scene px: world minus the view corner). The camera hangs over (cx, cy);
 * a point at height z is pushed away from it by 1 + z·k. Walls facing the camera are drawn first, roof last.
 */
export function drawSlab(S: CanvasRenderingContext2D, sl: Slab, v: View, facadeOf: (f: Face) => Facade, roof: HTMLCanvasElement, spots: Spot[], shapes: Shape[]) {
  const H = heightOf(sl.floors);
  const x0 = sl.x - v.vx;
  const y0 = sl.y - v.vy;
  const x1 = x0 + sl.w;
  const y1 = y0 + sl.h;
  const sT = 1 + H * v.k;
  const rx0 = Math.round(v.cx + (x0 - v.cx) * sT);
  const ry0 = Math.round(v.cy + (y0 - v.cy) * sT);
  const rx1 = Math.round(v.cx + (x1 - v.cx) * sT);
  const ry1 = Math.round(v.cy + (y1 - v.cy) * sT);
  if (Math.max(x1, rx1) < -4 || Math.min(x0, rx0) > v.sw + 4 || Math.max(y1, ry1) < -4 || Math.min(y0, ry0) > v.sh + 4) return;

  const faces: Face[] = [];
  if (v.cy < y0) faces.push('N');
  if (v.cy > y1) faces.push('S');
  if (v.cx < x0) faces.push('W');
  if (v.cx > x1) faces.push('E');
  const P = (x: number, y: number, s: number) => [v.cx + (x - v.cx) * s, v.cy + (y - v.cy) * s];
  for (const face of faces) {
    const fc = facadeOf(face);
    {
      const [ax, ay, bx, by] = face === 'N' ? [x0, y0, x1, y0] : face === 'S' ? [x0, y1, x1, y1] : face === 'W' ? [x0, y0, x0, y1] : [x1, y0, x1, y1];
      const p = [...P(ax, ay, 1), ...P(bx, by, 1), ...P(bx, by, sT), ...P(ax, ay, sT)];
      const [mbx, mby] = P((ax + bx) / 2, (ay + by) / 2, 1);
      const [mtx, mty] = P((ax + bx) / 2, (ay + by) / 2, sT);
      shapes.push({ k: 'wall', p, bx: mbx, by: mby, tx: mtx, ty: mty });
    }
    if (face === 'N' || face === 'S') {
      const edge = face === 'N' ? y0 : y1;
      for (let z = 0; z < H; z++) {
        const sa = 1 + z * v.k;
        const sb = 1 + (z + 1) * v.k;
        const ya = Math.round(v.cy + (edge - v.cy) * sa);
        const yb = Math.round(v.cy + (edge - v.cy) * sb);
        const xl = Math.round(v.cx + (x0 - v.cx) * sa);
        const xr = Math.round(v.cx + (x1 - v.cx) * sa);
        S.drawImage(fc.img, 0, H - 1 - z, sl.w, 1, xl, Math.min(ya, yb), xr - xl, Math.max(1, Math.abs(yb - ya)));
      }
    } else {
      const edge = face === 'W' ? x0 : x1;
      for (let z = 0; z < H; z++) {
        const sa = 1 + z * v.k;
        const sb = 1 + (z + 1) * v.k;
        const xa = Math.round(v.cx + (edge - v.cx) * sa);
        const xb = Math.round(v.cx + (edge - v.cx) * sb);
        const yt = Math.round(v.cy + (y0 - v.cy) * sa);
        const yb = Math.round(v.cy + (y1 - v.cy) * sa);
        S.drawImage(fc.img, z, 0, 1, sl.h, Math.min(xa, xb), yt, Math.max(1, Math.abs(xb - xa)), yb - yt);
      }
    }
    for (const c of fc.lit) {
      const s = 1 + c.z * v.k;
      const along = (c.i + 0.5) * T;
      const px = face === 'N' || face === 'S' ? x0 + along : face === 'W' ? x0 : x1;
      const py = face === 'N' ? y0 : face === 'S' ? y1 : y0 + along;
      const sx = v.cx + (px - v.cx) * s;
      const sy = v.cy + (py - v.cy) * s;
      if (sx < -20 || sy < -20 || sx > v.sw + 20 || sy > v.sh + 20) continue;
      spots.push({ x: sx, y: sy, r: c.kind === 'sign' ? 18 : 10, a: c.kind === 'sign' ? 0.6 : 0.85, rgb: c.rgb });
    }
  }
  S.drawImage(roof, sl.x, sl.y, sl.w, sl.h, rx0, ry0, rx1 - rx0, ry1 - ry0);
  shapes.push({ k: 'roof', x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 });
}

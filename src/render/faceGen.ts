/**
 * Procedural pixel portraits (32×32): a seed → a genome (sex, age, skin, head shape, eyes, nose, mouth,
 * hair, beard, glasses, marks, clothes) → pixels by fixed rules. The face is drawn as a left half and
 * mirrored, so it is always symmetric; light, gaze, parting, scars and moles then break the symmetry
 * on purpose. Every gene also has a plain description, so the same genome gives what a witness says.
 *
 * What the game shows is the 128 px bust drawn by hand and coloured by the same genome (./portrait); the
 * faces painted here are its stand-in when that art can't be loaded.
 */
import { Rng } from '../core/rng';
import { bust, BUST, layersReady, type Headwear } from './portrait/bust';
import { faceOf } from './portrait/faces';

export const FACE_PX = 32;
const N = FACE_PX;
const CX = 16; // face centre: the left half is cols 0..15, mirrored to 16..31

export type Sex = 'm' | 'f';
export type Age = 0 | 1 | 2; // young / middle / old
type Jaw = 'round' | 'square' | 'narrow' | 'long';
type EyeType = 'dot' | 'normal' | 'wide' | 'narrow' | 'heavy';
type Brow = 'thin' | 'thick' | 'angry' | 'sad'; // no arched brows: at this size the hump reads as a cartoon
type Nose = 'small' | 'long' | 'wide' | 'hook';
type Mouth = 'thin' | 'full' | 'wide';
type Mood = 'flat' | 'smile' | 'down';
type Hair =
  | 'buzz' | 'short' | 'part' | 'slick' | 'curly' | 'receding' | 'bald' | 'longM' | 'quiff'
  | 'long' | 'bob' | 'bun' | 'pixie' | 'curlyF' | 'wavy';
type Facial = 'none' | 'stubble' | 'moustache' | 'beard' | 'goatee';
type Glasses = 'none' | 'round' | 'square' | 'dark';
/** The second line is worn in the street over the rest and given by the city (city/wear.ts), never rolled here. */
type Clothes = 'shirt' | 'tie' | 'tee' | 'turtle' | 'coat' | 'blouse'
  | 'hoodie' | 'zip' | 'bomber' | 'denim' | 'parka' | 'puffer' | 'flannel' | 'cardigan';
/** Work clothes: given by the job, never rolled by the seed. */
export type Uniform = 'police' | 'guard' | 'doctor' | 'lab' | 'nurse' | 'chef' | 'waiter' | 'worker' | 'hivis' | 'judge' | 'apron' | 'inmate';

export interface Genome {
  seed: string;
  sex: Sex;
  age: Age;
  skin: number;
  hw: number; // half width of the face
  fh: number; // face height in rows
  jaw: Jaw;
  chin: number; // half width of the chin
  ear: number; // 0 small … 2 big
  /** Ears that stand out from the head (seen front-on: wider, the inside shows). Old genomes lack it. */
  earOut?: boolean;
  /** The drawn face worn (portrait/faces.ts); its features are written into the genes above. */
  face?: string;
  eyeGap: number; // pixels from the centre to the inner corner
  eye: EyeType;
  iris: number;
  gaze: -1 | 1;
  brow: Brow;
  nose: Nose;
  mouth: Mouth;
  mood: Mood;
  hair: Hair;
  hairColor: number;
  facial: Facial;
  glasses: Glasses;
  mole: [number, number] | null;
  scar: boolean;
  freckles: boolean;
  clothes: Clothes;
  cloth: number;
  earring: boolean;
  lipstick: boolean;
  /** Work clothes over `clothes` (set from the job, see uniformFor). */
  uniform?: Uniform;
  /** The uniform's own hat: a patrolman's cap, a chef's toque. */
  cap?: boolean;
}

// ---- palettes: [shadow, base, light] -------------------------------------------------------------

const SKIN: [string, string, string][] = [
  ['#c99a86', '#f0cdb4', '#fbe4d2'],
  ['#b9805f', '#e3b08c', '#f2cba8'],
  ['#94603f', '#c98f62', '#dcab7f'],
  ['#6b4026', '#9a6440', '#b78058'],
  ['#3e2416', '#62402a', '#7d5638'],
];
const HAIR: { c: [string, string, string]; m: string; f: string }[] = [
  { c: ['#141018', '#26202a', '#3d3540'], m: 'чёрные', f: 'чёрные' },
  { c: ['#2a1a10', '#45301e', '#5f4530'], m: 'тёмные', f: 'тёмные' },
  { c: ['#4a2e18', '#6e4a2a', '#8e6a44'], m: 'русые', f: 'русые' },
  { c: ['#5a2414', '#8a3a20', '#ae5a34'], m: 'каштановые', f: 'каштановые' },
  { c: ['#8a4418', '#c06a2a', '#e0904a'], m: 'рыжие', f: 'рыжие' },
  { c: ['#9a7a3a', '#cfae62', '#ead08a'], m: 'светлые', f: 'светлые' },
  { c: ['#6a6870', '#9a98a0', '#bebcc4'], m: 'седые', f: 'седые' },
  { c: ['#a8a6ae', '#d6d4da', '#efeef2'], m: 'белые', f: 'белые' },
  { c: ['#2e2a30', '#5a565e', '#8e8c94'], m: 'с проседью', f: 'с проседью' },
];
const IRIS = ['#1c1418', '#4a2a1a', '#3a5a8a', '#3e6a40', '#5a6470'];
const CLOTH = ['#3a4a6a', '#6a2430', '#3e5a48', '#6a6252', '#2c2a33', '#6a5a7a', '#7a6040', '#4a4a52', '#7a3a4a'];
const INK = '#15121c';
const WHITE = '#ece6dc';
const SHIRT = '#e2ddd0';
const GOLD = '#e8b23a';

/**
 * Work clothes. `body` — the colour of the chest and arms (none: the person's own shirt shows, as under
 * an apron); `sleeve` — arms in another colour (a waiter's shirt under the vest). Each is told apart by
 * one thing a witness would name: a badge and a tie, a stethoscope, a bow tie, reflective stripes.
 */
const UNIFORMS: Record<Uniform, { body?: string; sleeve?: string; word: string; noun: string }> = {
  police: { body: '#2c3a58', word: 'в полицейской форме', noun: 'полицейская форма' },
  guard: { body: '#28272e', word: 'в чёрной форме охранника', noun: 'чёрная форма охраны' },
  doctor: { body: '#e4e0d6', word: 'в белом халате', noun: 'белый халат' },
  lab: { body: '#e4e0d6', word: 'в белом халате', noun: 'белый халат' }, // no stethoscope: the dead and the test tubes need none
  nurse: { body: '#3f7f7a', word: 'в медицинской форме', noun: 'медицинская форма' },
  chef: { body: '#e8e4da', word: 'в белом поварском кителе', noun: 'белый поварской китель' },
  waiter: { body: '#211f27', sleeve: SHIRT, word: 'в жилете и бабочке', noun: 'чёрный жилет, бабочка' },
  worker: { body: '#46597a', word: 'в рабочей куртке', noun: 'рабочая куртка' },
  hivis: { body: '#e06a24', sleeve: '#3a3f4a', word: 'в оранжевом жилете', noun: 'оранжевый жилет' },
  judge: { body: '#1c1a22', word: 'в судейской мантии', noun: 'судейская мантия' },
  apron: { word: 'в фартуке', noun: 'фартук' },
  inmate: { body: '#d2601c', word: 'в оранжевой тюремной робе', noun: 'оранжевая тюремная роба' },
};
const APRONS = ['#b89c72', '#2e4a3a', '#7a2e3a', '#3e5a7e', '#1e1c22', '#c8c2b4'];
/** Rough lightness 0..1. */
const lum = (c: string) => (0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16)) / 255;

// ---- genome ---------------------------------------------------------------------------------------

function weighted<T>(rng: Rng, items: [T, number][]): T {
  let sum = 0;
  for (const [, w] of items) sum += w;
  let r = rng.next() * sum;
  for (const [v, w] of items) if ((r -= w) < 0) return v;
  return items[items.length - 1][0];
}

export function makeGenome(seed: string, want?: { sex?: Sex; age?: Age }): Genome {
  const rng = new Rng(`face:${seed}`);
  const sex: Sex = want?.sex ?? (rng.chance(0.5) ? 'm' : 'f');
  const age: Age = want?.age ?? weighted<Age>(rng, [[0, 3], [1, 4], [2, 3]]);
  const m = sex === 'm';
  // The old are always grey or white: at 32 px wrinkles hardly show, the hair has to tell the age.
  // Middle age is sometimes going grey; the young never are.
  const hairColor = age === 2 ? rng.pick([6, 6, 7])
    : age === 1 && rng.chance(0.3) ? 8 : weighted(rng, [[0, 3], [1, 4], [2, 3], [3, 2], [4, 1], [5, 2]]);
  const hair: Hair = m
    ? weighted<Hair>(rng, [['buzz', 2], ['short', 4], ['part', 3], ['slick', 2], ['curly', 2], ['quiff', 2], ['longM', 1],
      ['receding', age === 0 ? 0 : age === 1 ? 2 : 4], ['bald', age === 0 ? 0.3 : age === 1 ? 1 : 3]])
    : age === 2
      ? weighted<Hair>(rng, [['long', 0.5], ['bob', 4], ['bun', 4], ['pixie', 1], ['curlyF', 3], ['wavy', 1]])
      : weighted<Hair>(rng, [['long', 4], ['bob', 3], ['bun', 2], ['pixie', 0.5], ['curlyF', 2], ['wavy', 3]]);
  const jaw: Jaw = m ? weighted<Jaw>(rng, [['square', 4], ['round', 3], ['narrow', 2], ['long', 2]])
    : weighted<Jaw>(rng, [['round', 4], ['narrow', 4], ['long', 2], ['square', 1]]);
  return {
    seed,
    sex,
    age,
    skin: weighted(rng, [[0, 3], [1, 4], [2, 3], [3, 2], [4, 2]]),
    hw: m ? rng.int(6, 8) : rng.int(6, 7),
    fh: jaw === 'long' ? rng.int(19, 20) : rng.int(17, 19),
    jaw,
    chin: jaw === 'long' || jaw === 'narrow' ? (m ? rng.int(3, 4) : 3) : m ? rng.int(2, 4) : rng.int(2, 3), // a long face on a sharp chin looks like a bulb
    ear: rng.int(0, 2),
    eyeGap: rng.int(1, 3),
    // no 'dot' eyes: a dot with lashes at the corners reads as black smudges
    eye: weighted<EyeType>(rng, [['normal', 5], ['dot', 0], ['wide', 2], ['narrow', 2], ['heavy', age === 0 ? 1 : 3]]),
    iris: weighted(rng, [[0, 2], [1, 4], [2, 2], [3, 1], [4, 1]]),
    gaze: rng.chance(0.5) ? -1 : 1,
    brow: weighted<Brow>(rng, m ? [['thick', 4], ['thin', 3], ['angry', 2], ['sad', 1]]
      : [['thin', 6], ['thick', 2], ['sad', 1], ['angry', 1]]),
    nose: weighted<Nose>(rng, [['small', m ? 2 : 5], ['long', 3], ['wide', m ? 3 : 1], ['hook', m ? 2 : 1]]),
    mouth: weighted<Mouth>(rng, [['thin', 3], ['full', m ? 2 : 4], ['wide', 2]]),
    mood: weighted<Mood>(rng, [['flat', 5], ['smile', 2], ['down', 2]]),
    hair,
    hairColor,
    facial: m && age > 0 || m && rng.chance(0.4)
      ? weighted<Facial>(rng, [['none', 5], ['stubble', 2], ['moustache', age === 2 ? 3 : 2], ['beard', 2], ['goatee', 1]])
      : 'none',
    glasses: weighted<Glasses>(rng, [['none', age === 2 ? 4 : 8], ['round', 1], ['square', 2], ['dark', 0.5]]),
    mole: rng.chance(0.2) ? [rng.int(-4, 4), rng.int(1, 5)] : null,
    scar: rng.chance(m ? 0.1 : 0.04),
    freckles: hairColor === 4 ? rng.chance(0.7) : rng.chance(0.08),
    clothes: m ? weighted<Clothes>(rng, [['shirt', 3], ['tie', 2], ['tee', 2], ['turtle', 1], ['coat', 3]])
      : weighted<Clothes>(rng, [['blouse', 4], ['turtle', 2], ['coat', 3], ['tee', 1], ['shirt', 1]]),
    cloth: rng.int(0, CLOTH.length - 1),
    earring: !m && (hair === 'pixie' || rng.chance(0.4)), // short-haired women would read as men without it
    lipstick: !m && rng.chance(0.45),
    earOut: rng.chance(0.3), // drawn last so older genes keep their values
  };
}

/**
 * The same person with `k` genes changed: for line-ups and "a man who looked like him". Sex and age
 * stay unless asked; the rest is picked from a fresh genome.
 */
export function mutate(g: Genome, k: number, salt: string): Genome {
  const rng = new Rng(`mut:${g.seed}:${salt}`);
  const other = makeGenome(`${g.seed}~${salt}`, { sex: g.sex, age: g.age });
  const genes: (keyof Genome)[] = ['skin', 'hw', 'fh', 'jaw', 'chin', 'ear', 'earOut', 'eyeGap', 'eye', 'iris', 'brow', 'nose',
    'mouth', 'mood', 'hair', 'hairColor', 'facial', 'glasses', 'clothes', 'cloth'];
  const out: Genome = { ...g, seed: `${g.seed}~${salt}` };
  for (const gene of rng.shuffle(genes).slice(0, k)) (out as unknown as Record<string, unknown>)[gene] = other[gene];
  if (out.jaw === 'long' && out.fh < 19) out.fh = 19;
  return out;
}

// ---- ears -----------------------------------------------------------------------------------------

/**
 * Ears are drawn from templates, not formulas: a formula made boxes and hooks. Left ear, the last column
 * touches the head. Front-on an ear is a narrow upright shape from the brow to the bottom of the nose:
 * a round top (the rim), widest in its upper third, narrowing to a lobe; a dark fold inside.
 * o — rim (lit side), m — skin, s — shadow where it meets the head, d — the fold. Rows top to bottom.
 * [size][out ? 1 : 0]: size 0 small, 1 medium, 2 large; `out` — standing away from the head.
 */
const EARS_32: string[][][] = [
  [['o', 'o', 'o', 's'], ['.o', 'os', 'os', '.s']],
  [['.s', 'os', 'o', 'o', 's'], ['.s', 'os', 'ds', 'os', '.o']],
  [['.s', 'os', 'os', 'o', 'o', 's'], ['.s', 'oms', 'ods', 'ods', '.os', '..s']],
];
/** Rows above the eye row where the ear starts (32 px): about the brow. */
const EAR_TOP_32 = [1, 2, 3]; // every size ends at the bottom of the nose; a big ear reaches higher, not lower
const EARS_64: string[][][] = [
  [
    ['.s', 'os', 'os', 'od', 'od', 'od', 'os', '.o', '.o', '.s'],
    ['..s', '.os', 'oms', 'ods', 'ods', 'ods', '.os', '.os', '.os', '..s'],
  ],
  [
    ['..s', '.os', 'oms', 'oms', 'ods', 'ods', 'ods', '.ds', '.os', '.os', '.os', '..s'],
    ['..os', '.omm', 'omms', 'omds', 'omds', 'omds', '.mds', '.ods', '..os', '..os', '..os', '...s'],
  ],
  [
    ['..s', '.os', 'oms', 'oms', 'ods', 'ods', 'ods', 'ods', 'ods', '.ds', '.os', '.os', '.os', '..s'],
    ['...os', '..omm', '.omms', 'ommds', 'omdds', 'omdds', 'omdds', 'omdds', '.omds', '..ods', '..oms', '..oms', '...os', '....s'],
  ],
];
/** Rows above the eye's top row where the ear starts (64 px). */
const EAR_TOP_64 = [3, 5, 7];

function earColour(ch: string, side: number, ks: string, kb: string): string | null {
  if (ch === 'o') return side ? mix(kb, ks, 0.55) : kb;
  if (ch === 'm') return side ? mix(kb, ks, 0.3) : kb;
  if (ch === 's') return ks;
  if (ch === 'd') return mix(ks, INK, 0.3);
  return null;
}

// ---- drawing --------------------------------------------------------------------------------------

class Px {
  c: (string | null)[] = new Array(N * N).fill(null);
  skin = new Uint8Array(N * N); // 1 where the pixel is bare skin of the face

  in(x: number, y: number) { return x >= 0 && y >= 0 && x < N && y < N; }
  get(x: number, y: number) { return this.in(x, y) ? this.c[y * N + x] : null; }
  set(x: number, y: number, col: string | null) { if (this.in(x, y)) this.c[y * N + x] = col; }
  /** Left-half x and its mirror. */
  sym(x: number, y: number, col: string) { this.set(x, y, col); this.set(N - 1 - x, y, col); }
  isSkin(x: number, y: number) { return this.in(x, y) && this.skin[y * N + x] === 1; }
  /** Recolour only where it's still bare skin. */
  onSkin(x: number, y: number, col: string) { if (this.isSkin(x, y)) this.set(x, y, col); }
  cover(x: number, y: number, col: string) { if (this.in(x, y)) { this.c[y * N + x] = col; this.skin[y * N + x] = 0; } }
}

function mix(a: string, b: string, t: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

interface Geo {
  y0: number; // top row of the head
  chin: number; // last row of the face
  ey: number; // eye row
  ex: number; // left eye's first col
  ew: number; // eye width
  ny: number; // nose tip row
  my: number; // mouth row
  mw: number; // mouth half width
  sy: number; // moustache row
  w: number[]; // half width per absolute row (0 = no face)
}

function geometry(g: Genome): Geo {
  const y0 = 6;
  const w = new Array(N).fill(0);
  const js = { square: 0.7, round: 0.58, narrow: 0.5, long: 0.66 }[g.jaw];
  for (let r = 0; r < g.fh; r++) {
    const t = r / (g.fh - 1);
    let v: number;
    if (t < 0.28) {
      const k = (0.28 - t) / 0.28;
      v = g.hw * Math.sqrt(1 - k * k * 0.82);
    } else if (t < js) v = g.hw;
    else {
      const u = (t - js) / (1 - js);
      const c = g.chin;
      v = g.jaw === 'square' ? g.hw - (g.hw - c) * u ** 2.4
        : g.jaw === 'narrow' ? g.hw - (g.hw - c) * u ** 0.9
          : c + (g.hw - c) * Math.cos(u * Math.PI / 2);
    }
    w[y0 + r] = Math.max(1, Math.round(v));
  }
  const chin = y0 + g.fh - 1;
  const ey = y0 + Math.round(g.fh * 0.46);
  const ew = g.eye === 'wide' || g.eye === 'narrow' ? 3 : 2;
  // Eye set: close-set eyes 1 px further apart, wide-set ones 1 px closer on a narrow face — the extremes
  // (eyes touching the nose bridge, eyes at the face edge) looked wrong.
  const gap = g.eyeGap === 1 ? 2 : g.eyeGap === 3 && g.hw <= 6 ? 2 : g.eyeGap;
  const ex = CX - gap - ew;
  let nl = g.nose === 'long' || g.nose === 'hook' ? 3 : 2;
  // The mouth stays put whatever grows round it: nose, a row of skin, the upper lip (where a moustache lies), the mouth.
  // A beard or a moustache changes its own shape only, never moves the lips.
  let my = ey + nl + 3;
  while (my + 2 > chin && nl > 1) { nl--; my--; }
  if (my + 2 > chin) my = chin - 2;
  const mw = g.mouth === 'wide' ? 3 : g.mouth === 'thin' ? 2 : 2;
  return { y0, chin, ey, ex, ew, ny: ey + nl, my, mw, sy: my - 1, w };
}

/** Pixels of one portrait, row by row (null = background). */
export function paintFace(g: Genome): (string | null)[] {
  return outline(paint(g, false).p.c, N);
}

/**
 * The face before its outline. `large`: the base of the 64 px portrait — leaves out what the large one
 * draws finer itself (eyes, lashes, glasses, wrinkles, bags, freckles).
 */
function paint(g: Genome, large: boolean): { p: Px; geo: Geo } {
  const p = new Px();
  const geo = geometry(g);
  const { y0, chin, ey, ex, ew, ny, my, mw, sy, w } = geo;
  const [ks, kb, kl] = SKIN[g.skin];
  const kd = mix(ks, INK, 0.35);
  const [hs, hb, hl] = HAIR[g.hairColor].c;
  const U = g.uniform ? UNIFORMS[g.uniform] : null;
  const cloth = U?.body ?? CLOTH[g.cloth];
  const clothS = mix(cloth, INK, 0.4);
  const clothL = mix(cloth, '#ffffff', 0.18);
  const sleeve = U?.sleeve;
  const m = g.sex === 'm';

  // 2. neck and shoulders
  const nw = m ? 3 + (g.hw > 7 ? 1 : 0) : 2 + (g.hw > 6 ? 1 : 0);
  // Shoulders as in a front-on bust: the trapezius leaves the neck about halfway down it and falls in a concave
  // curve — steep at the neck, flatter towards the shoulder — then the deltoid rounds off (corner pixels cut)
  // and the arm goes straight down. A man's run to the frame edge; a woman's are narrower, lower and softer.
  // No light line along the top: a stepped two-colour edge turns into waves at 64 px.
  const base = m ? 25 : 26; // where the trapezius leaves the neck
  const tip = m ? 15 : 12; // half width of the arm under the shoulder
  const drop = m ? 3 : 3; // rows the trapezius falls before the deltoid
  const topAt = (d: number) => {
    if (d <= nw) return base;
    const run = Math.max(1, tip - 2 - nw);
    const t = Math.min(1, (d - nw) / run);
    const y = base + Math.round(drop * Math.sqrt(t));
    return d === tip - 1 ? y + 1 : d >= tip ? y + 2 : y; // the round of the deltoid
  };
  for (let y = base; y < N; y++) {
    let left = -1;
    for (let d = tip; d >= 0; d--) {
      if (y < topAt(d)) continue;
      p.sym(CX - 1 - d, y, sleeve && d >= tip - 2 ? sleeve : cloth);
      if (left < 0) left = CX - 1 - d;
    }
    if (left < 0) continue;
    if (y >= topAt(tip)) { // the arm: lit left, shaded right
      const arm = sleeve ?? cloth;
      p.set(left, y, mix(arm, '#ffffff', 0.18)); p.set(N - 1 - left, y, mix(arm, INK, 0.4));
    }
  }
  // Long hair behind the head and neck. It follows the skull on top (a box of hair reads as a wig), keeps
  // to the face width down the cheeks, then lies on the shoulders a little wider, with tips of uneven length.
  // Below the chin it stays beside the neck, not over the chest — the outline that reads as a woman's at 32 px.
  const below = { longM: 3, long: 8, bob: 0, curlyF: 6, wavy: 7 }[g.hair as string];
  if (below !== undefined) {
    const extra = g.hair === 'curlyF' ? 3 : 2;
    const crown = y0 + Math.round(g.fh * 0.28);
    const end = Math.min(chin + 1 + below, N - 3); // the tips must show, not run off the edge
    for (let y = y0; y <= Math.min(N - 1, end + 1); y++) {
      let half = (y < crown ? w[y] : g.hw) + extra;
      if (y > chin) half += Math.min(2, (y - chin + 1) >> 1);
      if (g.hair === 'bob' && y === end) half++; // the ends turn out
      if (g.hair === 'wavy' && y > ey && ((y >> 1) & 1)) half++;
      const inner = y > chin ? CX - nw - (y > 27 ? 1 : 0) : CX;
      for (let x = CX - half; x < inner; x++) {
        const tip = below ? (x * 5) % 3 + (x < CX - half + 2 ? 1 : 0) : 0; // uneven ends, the outer strands shorter
        if (y > end - tip) continue;
        const edge = x === CX - half || (y > chin && x === inner - 1);
        const strand = y > chin && x % 3 === 0;
        const sheen = x === CX - half + 1 && y >= ey - 2 && y <= ey + 2;
        p.set(x, y, edge ? hs : sheen ? hl : strand ? mix(hb, hs, 0.5) : hb);
        p.set(N - 1 - x, y, edge || strand ? hs : hb); // the right side is in shadow
      }
    }
  }

  for (let y = chin - 1; y <= 27; y++) for (let x = CX - nw; x < CX; x++) p.sym(x, y, y <= chin + 1 ? ks : kb);
  if (g.uniform) dressUniform(p, g, nw, topAt, { cloth, clothS, clothL, kb, ks });
  else dressNeck(p, g, nw, chin, { cloth, clothS, clothL, kb, ks });

  // 3. ears
  const earT = EARS_32[g.ear][g.earOut ? 1 : 0];
  const earTop = ey - EAR_TOP_32[g.ear]; // from the brow down to the bottom of the nose
  // hangs straight from the widest point; the side of the head fills in where the jaw narrows under it
  let earW = 0;
  for (let r = 0; r < earT.length; r++) earW = Math.max(earW, w[earTop + r]);
  if (!large) for (let r = 0; r < earT.length; r++) {
    const y = earTop + r;
    const row = earT[r];
    const near = earW - w[y] <= 1;
    if (near) for (let x = CX - earW; x < CX - w[y]; x++) p.sym(x, y, ks);
    for (let k = 0; k < row.length; k++) {
      const x = CX - (near ? earW : w[y]) - row.length + k;
      for (const side of [0, 1]) {
        const col = earColour(row[k], side, ks, kb);
        if (col) p.set(side ? N - 1 - x : x, y, col);
      }
    }
  }
  const lobe = { x: CX - earW - 1, y: earTop + earT.length - 1 };

  // 4. face
  for (let y = y0; y <= chin; y++) for (let x = CX - w[y]; x < CX; x++) {
    p.sym(x, y, kb);
    p.skin[y * N + x] = 1;
    p.skin[y * N + N - 1 - x] = 1;
  }
  // light from the upper left: right edge and jaw in shadow, a lit left cheek
  for (let y = y0; y <= chin; y++) {
    p.onSkin(CX + w[y] - 1, y, ks);
    if (y > ey + 2) p.onSkin(CX + w[y] - 2, y, mix(kb, ks, 0.5));
  }
  for (let x = CX - w[chin]; x < CX + w[chin]; x++) p.onSkin(x, chin, ks);
  p.onSkin(CX - w[ey + 2] + 1, ey + 2, kl);
  p.onSkin(CX - w[ey + 3] + 1, ey + 3, kl);
  p.onSkin(CX - w[y0 + 2] + 2, y0 + 2, kl);

  // 5. age, marks
  if (!large && g.age === 2) {
    p.onSkin(CX - mw - 1, my - 1, ks);
    p.onSkin(CX + mw, my - 1, ks);
    p.onSkin(CX - mw - 1, my - 2, mix(kb, ks, 0.5));
    p.onSkin(CX + mw, my - 2, mix(kb, ks, 0.5));
  }
  if (!large && (g.age >= 1 || g.eye === 'heavy')) for (let x = ex; x < ex + ew; x++) { p.onSkin(x, ey + 1, mix(kb, ks, 0.6)); p.onSkin(N - 1 - x, ey + 1, mix(kb, ks, 0.6)); }
  // freckles: three dots on each cheek under the eye — a few clear dots read, a sprinkle reads as dirt
  if (!large && g.freckles) for (const [dx, dy] of [[-1, 2], [1, 2], [0, 3]]) {
    p.onSkin(ex + dx, ey + dy, mix(kb, '#6a3418', 0.55));
    p.onSkin(N - 1 - (ex + dx), ey + dy, mix(kb, '#6a3418', 0.55));
  }

  // 6. eyes
  for (const side of large ? [] : [0, 1]) {
    const xs = Array.from({ length: ew }, (_, i) => side ? N - 1 - (ex + i) : ex + i).sort((a, b) => a - b);
    const iris = IRIS[g.iris];
    if (g.eye === 'dot') { // a dark pupil and a shadow, not a 2 px black slit
      const pupil = xs[g.gaze < 0 ? 0 : xs.length - 1]; // both look the same way, or they cross
      xs.forEach((x) => p.cover(x, ey, x === pupil ? INK : ks));
    }
    else if (g.eye === 'narrow') { p.cover(xs[0], ey, ks); p.cover(xs[1], ey, INK); p.cover(xs[2], ey, ks); xs.forEach((x) => p.cover(x, ey - 1, kd)); }
    else if (g.eye === 'wide') { p.cover(xs[0], ey, WHITE); p.cover(xs[1], ey, iris); p.cover(xs[2], ey, WHITE); xs.forEach((x) => p.cover(x, ey - 1, INK)); }
    else {
      const look = g.gaze < 0 ? 0 : 1;
      p.cover(xs[look], ey, iris === IRIS[0] ? INK : iris);
      p.cover(xs[1 - look], ey, WHITE);
      xs.forEach((x) => p.onSkin(x, ey - 1, g.eye === 'heavy' ? mix(ks, kd, 0.4) : ks));
    }
    if (!m) p.cover(side ? xs[xs.length - 1] + 1 : xs[0] - 1, ey - 1, INK); // lashes at the outer corner
  }

  // 7. nose
  for (let y = ey + 1; y < ny; y++) p.onSkin(CX, y, ks);
  if (g.nose === 'hook') { p.onSkin(CX - 1, ey + 1, kl); p.onSkin(CX, ey + 2, ks); p.onSkin(CX + 1, ny, ks); }
  p.onSkin(CX - 1, ny, kl);
  p.onSkin(CX, ny, ks);
  if (g.nose === 'wide') { p.onSkin(CX - 2, ny, kd); p.onSkin(CX + 1, ny, kd); }
  else p.onSkin(CX + 1, ny, mix(kb, ks, 0.5));

  // 8. facial hair
  if (g.facial === 'stubble') {
    // Stubble is a tone, not hairs: at this size single dots read as moles or dirt. One even, slightly grey shade
    // from the moustache row down, the whole width of the face — one straight top edge, no step, no scatter
    // (a ragged edge doubles into waves at 64 px). The shading already there stays under the tint.
    const tint = mix(hs, '#4a5466', 0.5);
    for (let y = my - 1; y <= chin; y++) for (let x = CX - w[y]; x < CX + w[y]; x++) {
      if (!p.isSkin(x, y)) continue;
      p.set(x, y, mix(p.get(x, y) ?? kb, tint, 0.2));
    }
  } else if (g.facial === 'beard' || g.facial === 'goatee') {
    const full = g.facial === 'beard';
    for (let y = full ? ey + 2 : my - 1; y <= chin + (full ? 1 : 0); y++) {
      const half = full ? (y > chin ? w[chin] - 1 : w[y]) : mw + 1;
      for (let x = CX - half; x < CX + half; x++) {
        const edge = full && y < my - 1 && Math.abs(x - CX + 0.5) < w[y] - 2; // cheeks stay bare above the mouth
        if (edge) continue;
        p.cover(x, y, x >= CX + half - 1 || y === chin + 1 ? hs : hb);
      }
    }
  }
  if (g.facial === 'moustache' || g.facial === 'beard' || g.facial === 'goatee') {
    for (let x = CX - mw - 1; x < CX + mw + 1; x++) p.cover(x, sy, hb);
    p.cover(CX + mw, sy, hs);
    if (g.facial === 'moustache' && g.age === 2) { p.cover(CX - mw - 1, sy + 1, hb); p.cover(CX + mw, sy + 1, hs); }
  }

  // 9. mouth
  const lip = g.lipstick ? '#a8303a' : mix(ks, '#8a2a30', 0.25);
  const lipL = g.lipstick ? '#c8505a' : mix(kb, '#b05050', 0.3);
  // The lips stay a straight line; a smile or a sulk is one soft shadow pixel past each corner.
  // Lifting the corner pixels themselves turns a 4–6 px mouth into a triangle.
  for (let x = CX - mw; x < CX + mw; x++) p.cover(x, my, lip);
  if (g.mood !== 'flat') {
    const dy = g.mood === 'smile' ? -1 : 1;
    const soft = mix(kb, ks, 0.75); // skin shadow, never lip colour — a red pixel reads as the lip running up or down
    p.onSkin(CX - mw - 1, my + dy, soft);
    p.onSkin(CX + mw, my + dy, soft);
  }
  if (g.mouth === 'full' || g.lipstick) for (let x = CX - mw + 1; x < CX + mw - 1; x++) p.cover(x, my + 1, lipL);
  else p.onSkin(CX - 1, my + 1, ks), p.onSkin(CX, my + 1, ks);

  // 10. brows
  const brow = g.hairColor >= 5 && g.hairColor <= 7 ? mix(hb, INK, 0.25) : hs;
  for (const side of [0, 1]) {
    for (let i = -1; i < ew; i++) {
      const inner = i === ew - 1; // closest to the nose
      const outer = i === -1;
      // A brow bends by one row at one end at most, and never drops onto the lid: steeper angles
      // read as a cartoon scowl and glue the brow to the eye.
      let y = ey - 2;
      if (g.brow === 'angry' && outer) y = ey - 3;
      if (g.brow === 'sad' && inner) y = ey - 3;
      const x = side ? N - 1 - (ex + i) : ex + i;
      p.cover(x, y, brow);
      if (g.brow === 'thick' && !outer) p.cover(x, y - 1, brow);
    }
  }
  // A scar through the left brow: it cuts a gap in the brow and runs a row above and below it.
  // Reddish on light skin, pale on dark — a colour near the skin's own vanishes.
  if (g.scar) {
    const sx = ex + (ew >> 1);
    const scar = g.skin <= 2 ? mix(kb, '#a83838', 0.55) : mix(kb, '#f2d6c0', 0.6);
    for (let y = ey - 4; y <= ey - 2; y++) p.cover(sx, y, scar);
  }
  // A mole: a clear dark dot on bare cheek — never under a beard, the nose or the glasses.
  if (g.mole) {
    const spots: [number, number][] = [[ex - 1, ey + 3], [N - 1 - ex + 1, ey + 3], [CX - mw - 2, my - 1], [CX + mw + 1, my], [ex, ey + 4]];
    const start = Math.abs(g.mole[0] + g.mole[1]) % spots.length;
    for (let i = 0; i < spots.length; i++) {
      const [x, y] = spots[(start + i) % spots.length];
      if (p.isSkin(x, y)) { p.set(x, y, mix(kd, '#24120a', 0.6)); break; }
    }
  }

  // 11. hair in front
  frontHair(p, g, geo, [hs, hb, hl]);
  if (g.cap && (g.uniform === 'police' || g.uniform === 'chef')) uniformHat(p, g, geo, cloth);

  // earrings hang under a visible ear lobe only — never on hair
  if (g.earring && !large) for (const x of [lobe.x, N - 1 - lobe.x]) {
    const ear = p.get(x, lobe.y);
    if (ear === ks || ear === kb) p.set(x, lobe.y + 1, GOLD);
  }

  // 12. glasses
  if (!large && g.glasses !== 'none') {
    const frame = g.glasses === 'round' ? GOLD : INK;
    for (const side of [0, 1]) {
      const x0 = ex - 1;
      const x1 = ex + ew;
      for (let x = x0; x <= x1; x++) for (let y = ey - 1; y <= ey + 1; y++) {
        const border = x === x0 || x === x1 || y === ey - 1 || y === ey + 1;
        const corner = (x === x0 || x === x1) && (y === ey - 1 || y === ey + 1);
        if (g.glasses === 'round' && corner) continue;
        const X = side ? N - 1 - x : x;
        if (border) p.cover(X, y, frame);
        else if (g.glasses === 'dark') p.cover(X, y, '#1e1a2a');
      }
      for (let x = x1 + 1; x < CX; x++) p.cover(side ? N - 1 - x : x, ey - 1, frame); // bridge
      for (let x = CX - w[ey]; x < x0; x++) p.cover(side ? N - 1 - x : x, ey - 1, frame); // the arm, up to the face edge: front-on it goes back, not out
    }
    if (g.glasses === 'dark') p.cover(ex, ey - 1 + 1, '#4a4660');
  }

  return { p, geo };
}

/** A 1 px ink line round everything drawn. */
function outline(c: (string | null)[], n: number): (string | null)[] {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? null : c[y * n + x]);
  const out = c.slice();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (at(x, y)) continue;
    if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) out[y * n + x] = INK;
  }
  return out;
}

// ---- the large portrait (64 px) ----------------------------------------------------------------

export const FACE_PX_LARGE = 64;
const L = 64;

/** Scale2x (EPX): doubles pixel art and rounds its stairs instead of making 2×2 blocks. */
function scale2x(c: (string | null)[], n: number): (string | null)[] {
  const at = (x: number, y: number) => c[Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))];
  const out: (string | null)[] = new Array(4 * n * n).fill(null);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    const o = (dx: number, dy: number, v: string | null) => { out[(2 * y + dy) * 2 * n + 2 * x + dx] = v; };
    o(0, 0, C === A && C !== D && A !== B ? A : P);
    o(1, 0, A === B && A !== C && B !== D ? B : P);
    o(0, 1, D === C && D !== B && C !== A ? C : P);
    o(1, 1, B === D && B !== A && D !== C ? D : P);
  }
  return out;
}

/**
 * The same person at 64 px, for the places that show one face up close (the case file, the suspect's file):
 * the 32 px face doubled, then drawn over finer — eyes with a catch-light, nostrils, the line of the lips,
 * thin glasses, and the age that 32 px can't hold: lines on the forehead, crow's feet, bags, folds by the mouth.
 */
export function paintFaceLarge(g: Genome): (string | null)[] {
  const { p: small, geo } = paint(g, true);
  const c = scale2x(small.c, N);
  const skin = new Uint8Array(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) skin[y * L + x] = small.skin[(y >> 1) * N + (x >> 1)];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= L || y >= L ? null : c[y * L + x]);
  const set = (x: number, y: number, col: string) => { if (x >= 0 && y >= 0 && x < L && y < L) { c[y * L + x] = col; skin[y * L + x] = 0; } };
  const onSkin = (x: number, y: number, col: string) => { if (x >= 0 && y >= 0 && x < L && y < L && skin[y * L + x]) c[y * L + x] = col; };
  const both = (x: number, y: number, col: string, f: (x: number, y: number, col: string) => void = set) => { f(x, y, col); f(L - 1 - x, y, col); };
  const line = (x0: number, y0: number, x1: number, y1: number, col: string) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) both(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), col, onSkin);
  };

  const { ey, ex, ew, ny, my, mw, w, y0 } = geo;
  const [ks, kb, kl] = SKIN[g.skin];
  const fold = mix(kb, ks, 0.75);
  const faint = mix(kb, ks, 0.45);
  const m = g.sex === 'm';
  // at 64 px the eye set gets the half step 32 px can't: close and wide sets come half a pixel (of 32) inward
  const X0 = 2 * ex + (g.eyeGap !== 2 ? 1 : 0); // left eye's first column
  const EW = 2 * ew;
  const EY = 2 * ey; // top row of the eye

  // age: thin lines instead of 32 px dots
  if (g.age >= 1) {
    for (let x = X0 + 1; x < X0 + EW - 1; x++) both(x, EY + 3, faint, onSkin); // bags
    line(31 - 3, 2 * ny + 1, 32 - 2 * mw - 2, 2 * my + 1, g.age === 2 ? fold : faint); // nose to mouth
  }
  if (g.age === 2) {
    for (const fy of [EY - 9, EY - 12]) for (let x = 32 - 7; x < 32 + 7; x++) if ((x * 7 + fy) % 5 !== 0) onSkin(x, fy, faint);
    for (let x = X0 + 1; x < X0 + EW - 1; x++) both(x, EY + 4, faint, onSkin);
    both(X0 - 2, EY - 1, fold, onSkin); both(X0 - 3, EY - 2, faint, onSkin); // crow's feet
    both(X0 - 2, EY + 2, fold, onSkin); both(X0 - 3, EY + 3, faint, onSkin);
    line(32 - 2 * mw - 1, 2 * my + 3, 32 - 2 * mw, 2 * my + 6, faint); // jowls
  }
  if (g.freckles) for (const [dx, dy] of [[-1, 4], [2, 4], [0, 6], [3, 6]]) { // four dots on each cheek
    both(X0 + dx, EY + dy, mix(kb, '#6a3418', 0.55), onSkin);
  }


  // ears from the 64 px templates; each row hangs on the face's edge as drawn, and only on empty pixels,
  // so hair over the ear hides it
  {
    const tpl = EARS_64[g.ear][g.earOut ? 1 : 0];
    const top = EY - EAR_TOP_64[g.ear];
    const isSkin = (v: string | null) => v === ks || v === kb || v === kl || v === mix(kb, ks, 0.5);
    for (const side of [0, 1]) {
      const X = (x: number) => (side ? L - 1 - x : x);
      let lobe: [number, number] | null = null;
      const edgeAt = (y: number) => { let e = 0; while (e < 32 && at(X(e), y) === null) e++; return e; };
      // The ear hangs straight: it sits behind the jaw, so where the face narrows under it the side of
      // the head (in shadow) fills the gap instead of the ear following the jawline inward.
      let anchor = 32;
      for (let r = 0; r < tpl.length; r++) anchor = Math.min(anchor, edgeAt(top + r));
      for (let r = 0; r < tpl.length; r++) {
        const y = top + r;
        const edge = edgeAt(y);
        if (edge >= 32 || !isSkin(at(X(edge), y))) continue; // the face edge here is under hair
        if (edge - anchor <= 2) for (let x = anchor; x < edge; x++) c[y * L + X(x)] = ks; // more would be a flap of cheek
        const row = tpl[r];
        for (let k = 0; k < row.length; k++) {
          const x = (edge - anchor <= 2 ? anchor : edge) - row.length + k;
          const col = earColour(row[k], side, ks, kb);
          if (col && at(X(x), y) === null) { c[y * L + X(x)] = col; if (r === tpl.length - 1 && row[k] !== '.') lobe = [x, y]; }
        }
      }
      if (g.earring && lobe) { c[(lobe[1] + 1) * L + X(lobe[0])] = GOLD; c[(lobe[1] + 2) * L + X(lobe[0])] = GOLD; }
    }
  }

  // eyes
  const iris = IRIS[g.iris];
  for (const side of [0, 1]) {
    const X = (x: number) => (side ? L - 1 - x : x);
    const outer = X0; // in left-half terms; X() mirrors
    if (g.eye === 'dot') {
      for (let x = X0 + 1; x < X0 + EW - 1; x++) { set(X(x), EY, INK); set(X(x), EY + 1, INK); }
      set(X(X0 + 1), EY, mix(INK, '#ffffff', 0.35));
    } else if (g.eye === 'narrow') {
      for (let x = X0; x < X0 + EW; x++) { set(X(x), EY, INK); set(X(x), EY + 1, x > X0 && x < X0 + EW - 1 ? WHITE : ks); }
      const ic = X0 + (EW >> 1) - 1;
      set(X(ic), EY + 1, iris === IRIS[0] ? INK : iris); set(X(ic + 1), EY + 1, INK);
    } else {
      // almond: the lid on top, white with an iris, corners in skin shadow
      for (let x = X0; x < X0 + EW; x++) set(X(x), EY - 1, g.eye === 'heavy' ? mix(INK, ks, 0.3) : INK);
      if (g.eye === 'heavy') for (let x = X0; x < X0 + EW; x++) set(X(x), EY - 2, mix(kb, ks, 0.7));
      for (let x = X0; x < X0 + EW; x++) {
        const corner = x === X0 || x === X0 + EW - 1;
        set(X(x), EY, corner && g.eye !== 'wide' ? mix(WHITE, ks, 0.5) : WHITE);
        set(X(x), EY + 1, corner ? ks : WHITE);
      }
      const ix = X0 + (EW >> 1) - 1 + (g.eye === 'wide' ? 0 : side ? -g.gaze * 0 : 0);
      const ink = iris === IRIS[0] ? INK : iris;
      set(X(ix), EY, ink); set(X(ix + 1), EY, ink); set(X(ix), EY + 1, ink); set(X(ix + 1), EY + 1, mix(ink, INK, 0.5));
      set(X(side ? ix + 1 : ix), EY, '#f4f0e8'); // catch-light: the same side on both eyes
      if (g.eye === 'wide') for (let x = X0 + 1; x < X0 + EW - 1; x++) onSkin(X(x), EY + 2, faint);
    }
    if (!m) { set(X(outer - 1), EY - 1, INK); set(X(outer - 2), EY - 2, INK); } // lashes
  }

  // nose: nostrils and a lit tip
  const NY = 2 * ny + 1;
  onSkin(31 - (g.nose === 'wide' ? 3 : 2), NY, mix(ks, INK, 0.3));
  onSkin(32 + (g.nose === 'wide' ? 3 : 2), NY, mix(ks, INK, 0.3));
  onSkin(30, NY - 1, kl);

  // lips: a dark line between them
  for (let x = 32 - 2 * mw; x < 32 + 2 * mw; x++) {
    const y = 2 * my + 1;
    const yy = y; // the lips stay level; the mood is the 32 px shadow past the corner, doubled
    if (at(x, yy) !== null) c[yy * L + x] = mix(g.lipstick ? '#a8303a' : ks, INK, 0.45);
  }
  if (g.mouth === 'full' || g.lipstick) for (let x = 32 - 2 * mw + 3; x < 32 + 2 * mw - 3; x++) if (x < 32) c[(2 * my + 2) * L + x] = mix(c[(2 * my + 2) * L + x] ?? kb, '#ffffff', 0.25);

  // glasses: 1 px frames
  if (g.glasses !== 'none') {
    const frame = g.glasses === 'round' ? GOLD : INK;
    for (const side of [0, 1]) {
      const X = (x: number) => (side ? L - 1 - x : x);
      const x0 = X0 - 2, x1 = X0 + EW + 1, yA = EY - 2, yB = EY + 3;
      for (let x = x0; x <= x1; x++) for (let y = yA; y <= yB; y++) {
        const border = x === x0 || x === x1 || y === yA || y === yB;
        const corner = (x === x0 || x === x1) && (y === yA || y === yB);
        if (g.glasses === 'round' && corner) continue;
        if (border) set(X(x), y, frame);
        else if (g.glasses === 'dark') set(X(x), y, y === yA + 1 && x < x0 + 3 ? '#4a4660' : '#1e1a2a');
      }
      for (let x = x1 + 1; x < 32; x++) set(X(x), yA + 1, frame);
      for (let x = 32 - 2 * w[ey]; x < x0; x++) set(X(x), yA + 1, frame);
    }
  }

  // hair: a few strands so a big area of one colour doesn't read as a helmet
  const [hs, hb, hl] = HAIR[g.hairColor].c;
  if (g.hair !== 'curly' && g.hair !== 'curlyF' && g.hair !== 'buzz') for (let y = 2 * (y0 - 4); y < L; y++) for (let x = 0; x < L; x++) {
    if (c[y * L + x] !== hb) continue;
    const k = (x * 7 + (y >> 2) * 3) % 11;
    if (k === 0) c[y * L + x] = mix(hb, hs, 0.6);
    else if (k === 5 && x < 32) c[y * L + x] = mix(hb, hl, 0.5);
  }
  return outline(c, L);
}

function dressNeck(p: Px, g: Genome, nw: number, chin: number, c: { cloth: string; clothS: string; clothL: string; kb: string; ks: string }) {
  const { cloth, clothS, clothL, kb, ks } = c;
  switch (g.clothes) {
    case 'turtle':
      for (let y = chin + 2; y <= 28; y++) for (let x = CX - nw - 1; x < CX; x++) p.sym(x, y, y === chin + 2 || y === 28 ? clothS : cloth);
      p.set(CX + nw, chin + 3, clothS);
      break;
    case 'hoodie': case 'zip': case 'bomber': case 'denim': case 'parka': case 'puffer': case 'flannel': case 'cardigan': // a plain neck, until the drawn layers are in
    case 'tee':
      for (let x = CX - nw + 1; x < CX; x++) p.sym(x, 27, kb);
      for (let x = CX - nw; x < CX; x++) p.sym(x, 28, x === CX - nw ? clothS : cloth);
      break;
    case 'blouse':
      for (let y = 27; y <= 29; y++) for (let x = CX - nw - 3 + (y - 27) * 2; x < CX; x++) p.sym(x, y, kb);
      for (let x = CX - nw - 4; x < CX - nw - 2; x++) p.sym(x, 27, clothL);
      break;
    case 'shirt':
    case 'tie':
    case 'coat': {
      const collar = SHIRT;
      // V of the open collar
      for (let y = 27; y <= 29; y++) {
        const half = Math.max(0, nw - 1 - (y - 27));
        for (let x = CX - half; x < CX; x++) p.sym(x, y, g.clothes === 'tie' ? SHIRT : kb);
      }
      // solid wedge of a collar on each side of the V
      for (let y = 26; y <= 28; y++) {
        const a = CX - nw - 1 + (y - 26);
        for (let x = a - (y > 26 ? 1 : 0); x <= a; x++) { p.set(x, y, collar); p.set(N - 1 - x, y, mix(collar, INK, 0.15)); }
      }
      if (g.clothes === 'tie') {
        const tie = CLOTH[(g.cloth + 4) % CLOTH.length];
        p.set(CX - 1, 28, tie); p.set(CX, 28, tie);
        for (let y = 29; y < N; y++) { p.set(CX - 1, y, tie); p.set(CX, y, mix(tie, INK, 0.3)); }
      }
      // the lapel: one dark straight line — a light and a dark line side by side step into waves when doubled
      if (g.clothes === 'coat') for (let y = 29; y < N; y++) p.sym(CX - nw - 3 + (y - 29), y, clothS);
      p.sym(CX - 1, 26, ks);
      break;
    }
  }
}

/**
 * Work clothes at the neck and on the chest, over a body already painted in the uniform's colour. A badge
 * or a patch sits on the wearer's left breast (the viewer's right). Drawn after long hair, so it shows.
 */
function dressUniform(p: Px, g: Genome, nw: number, top: (d: number) => number, c: { cloth: string; clothS: string; clothL: string; kb: string; ks: string }) {
  const { cloth, clothS, clothL, kb } = c;
  const R = (dx: number) => CX + dx;
  // the points of a shirt collar either side of the neck, rows 26–28
  const collar = (col: string) => {
    for (let y = 26; y <= 28; y++) {
      const a = CX - nw - 1 + (y - 26);
      for (let x = a - (y > 26 ? 1 : 0); x <= a; x++) { p.set(x, y, col); p.set(N - 1 - x, y, mix(col, INK, 0.15)); }
    }
  };
  // a V of `fill` from row `y0`, one pixel narrower every `step` rows; `edge` — a line along its sides
  const vee = (y0: number, half0: number, step: number, fill: string, edge?: string) => {
    for (let y = y0; y < N; y++) {
      const half = half0 - Math.floor((y - y0) / step);
      if (half <= 0) break;
      for (let x = CX - half; x < CX; x++) p.sym(x, y, fill);
      if (edge) { p.set(CX - half - 1, y, edge); p.set(CX + half, y, edge); }
    }
  };
  const tie = (col: string, from: number) => {
    for (let y = from; y < N; y++) { p.set(CX - 1, y, col); p.set(CX, y, y === from ? col : mix(col, INK, 0.3)); }
  };
  const closeThroat = (col: string, from: number) => { for (let y = from; y <= 28; y++) for (let x = CX - nw; x < CX; x++) p.sym(x, y, col); };

  switch (g.uniform) {
    case 'police': {
      // a shirt buttoned to the throat, collar points, a dark tie; a metal badge; light straps on the shoulders
      closeThroat(cloth, 26);
      collar(mix(cloth, '#ffffff', 0.16));
      tie('#15151d', 27);
      const gs = mix(GOLD, INK, 0.35);
      for (const [dx, y, col] of [[4, 28, GOLD], [5, 28, GOLD], [6, 28, GOLD], [4, 29, GOLD], [5, 29, gs], [6, 29, gs], [5, 30, gs]] as [number, number, string][]) p.set(R(dx), y, col);
      const strap = mix(cloth, '#ffffff', 0.28);
      for (let d = nw + 3; d <= (g.sex === 'm' ? 12 : 9); d++) p.sym(CX - 1 - d, top(d), d === nw + 3 ? '#c9ced8' : strap);
      break;
    }
    case 'guard': {
      // a black work shirt, the top button open; a light patch with lettering on the left breast
      collar(mix(cloth, '#ffffff', 0.18));
      vee(27, nw - 1, 1, kb);
      for (let dx = 3; dx <= 6; dx++) { p.set(R(dx), 29, '#d6d0be'); p.set(R(dx), 30, dx % 2 ? '#9a9486' : '#d6d0be'); }
      break;
    }
    case 'lab':
    case 'doctor': {
      // an open white coat over a pale blue shirt and a tie; a stethoscope hangs round the neck
      vee(26, nw + 1, 2, '#93aac4', clothS);
      tie(CLOTH[(g.cloth + 4) % CLOTH.length], 27);
      if (g.uniform === 'lab') break;
      // the tube comes from behind the neck and hangs down the coat with white between it and the lapel,
      // or it reads as the lapel's own edge; the chest piece ends the longer side
      const tube = '#34343e';
      for (let y = 26; y <= 30; y++) {
        const x = y === 26 ? CX - nw - 3 : CX - nw - 4;
        p.set(x, y, tube);
        if (y <= 29) p.set(N - 1 - x, y, tube);
      }
      p.set(CX - nw - 5, 31, '#8a90a0'); p.set(CX - nw - 4, 31, '#d8dce4'); p.set(CX - nw - 3, 31, '#8a90a0');
      break;
    }
    case 'nurse': {
      // scrubs: a deep V-neck with a darker edge; a pen in the breast pocket
      vee(26, nw, 1, kb, clothS);
      for (let dx = 3; dx <= 6; dx++) p.set(R(dx), 29, clothS);
      p.set(R(4), 28, '#e8ecf4');
      break;
    }
    case 'chef': {
      // a double-breasted white jacket: a band collar round the neck, two rows of buttons
      for (let y = 26; y <= 27; y++) for (let x = CX - nw - 1; x < CX; x++) { p.set(x, y, cloth); p.set(N - 1 - x, y, x === CX - nw - 1 ? clothS : cloth); }
      for (let x = CX - nw - 1; x < CX; x++) p.sym(x, 28, mix(cloth, INK, 0.18));
      for (let y = 28; y < N; y++) p.set(R(1 + ((y - 28) >> 1)), y, mix(cloth, INK, 0.25)); // where the fronts cross
      for (const y of [29, 31]) { p.set(CX - 4, y, '#7a7468'); p.set(R(4), y, '#7a7468'); }
      break;
    }
    case 'waiter': {
      // a black vest over a white shirt; a black bow tie at the collar
      vee(26, nw + 1, 2, SHIRT);
      collar(SHIRT);
      const b = '#18161e';
      p.set(CX - 3, 26, b); p.set(R(2), 26, b);
      for (let x = CX - 3; x <= R(2); x++) p.set(x, 27, b);
      p.set(CX - 3, 28, b); p.set(R(2), 28, b);
      p.set(CX - 1, 27, '#2e2b36');
      break;
    }
    case 'worker': {
      // a work jacket: collar points, the throat open, a zip down the middle, a pocket flap
      closeThroat(cloth, 27);
      collar(clothL);
      vee(27, 1, 1, kb);
      for (let y = 28; y < N; y++) p.set(CX - 1, y, clothS);
      for (let dx = 3; dx <= 5; dx++) p.set(R(dx), 29, clothS);
      break;
    }
    case 'hivis': {
      // an orange vest over a dark shirt; reflective stripes across the chest
      vee(26, nw, 1, UNIFORMS.hivis.sleeve!);
      for (const y of [29, 31]) for (let x = 0; x < N; x++) if (p.get(x, y) === cloth) p.set(x, y, x < CX ? '#e2e6e2' : '#b8bcb8');
      break;
    }
    case 'inmate': {
      // a jail jumpsuit: a shallow vee with the white undershirt in it, a breast pocket, a darker seam down the front
      vee(26, nw, 1, '#dcd8cc');
      for (let y = 30; y < N; y++) p.set(CX - 1, y, clothS);
      for (let x = R(3); x <= R(5); x++) p.set(x, 30, clothS);
      for (const y of [31, 32]) { p.set(R(3), y, clothS); p.set(R(5), y, clothS); }
      break;
    }
    case 'judge': {
      // a black robe closed at the neck; two white bands under the chin; soft folds
      closeThroat(cloth, 26);
      for (let y = 27; y <= 29; y++) { p.set(CX - 2, y, WHITE); p.set(CX - 1, y, WHITE); p.set(CX, y, mix(WHITE, INK, 0.15)); p.set(R(1), y, mix(WHITE, INK, 0.15)); }
      for (let y = 28; y < N; y++) p.sym(CX - 5, y, '#34323e');
      break;
    }
    case 'apron': {
      // the person's own shirt with a round neck, a bib apron on straps over it
      for (let x = CX - nw + 1; x < CX; x++) p.sym(x, 27, kb);
      // an apron close to the shirt's tone vanishes: only colours clearly lighter or darker than the shirt
      const far = APRONS.filter((a) => Math.abs(lum(a) - lum(cloth)) > 0.14);
      const ap = (far.length ? far : APRONS)[g.cloth % (far.length || APRONS.length)];
      for (let y = 26; y <= 27; y++) { p.set(CX - nw - 1, y, ap); p.set(CX + nw, y, mix(ap, INK, 0.2)); }
      for (let y = 28; y < N; y++) for (let x = CX - 5; x <= R(4); x++) p.set(x, y, y === 28 ? mix(ap, '#ffffff', 0.15) : x >= R(3) ? mix(ap, INK, 0.2) : ap);
      break;
    }
  }
}

/** A uniform's hat over the hair: the peaked police cap or a chef's toque. Hair that would stand above it is cut. */
function uniformHat(p: Px, g: Genome, geo: Geo, cloth: string) {
  const { y0 } = geo;
  const hw = g.hw;
  const row = (y: number, half: number, col: (x: number) => string) => { for (let x = CX - half; x < CX + half; x++) p.cover(x, y, col(x)); };
  // A hat sits down on the head, not on top of it: the band lies across the upper forehead, so the crown
  // starts low and the hair shows only below the band at the sides.
  const clearAbove = (top: number) => { for (let y = 0; y < top; y++) for (let x = 0; x < N; x++) p.set(x, y, null); }; // a bun or curls can't stand over a hat
  if (g.uniform === 'police') {
    const t = y0 - 1;
    clearAbove(t);
    const crownS = mix(cloth, INK, 0.35);
    const crownL = mix(cloth, '#ffffff', 0.15);
    row(t, hw, (x) => (x >= CX + hw - 2 ? crownS : cloth));
    row(t + 1, hw + 1, (x) => (x < CX - 2 ? crownL : x >= CX + hw - 1 ? crownS : cloth));
    row(t + 2, hw + 1, (x) => (x >= CX + hw - 1 ? crownS : cloth));
    row(t + 3, hw, (x) => (x === CX - 1 || x === CX ? GOLD : '#15151d'));
    row(t + 4, hw - 1, (x) => (x > CX - hw + 1 && x < CX - 1 ? '#3a3a48' : '#101016')); // the peak, lit on the left
  } else {
    const t = y0 - 3;
    clearAbove(t);
    const white = '#ece8de';
    const ws = '#bdb8ac';
    row(t, hw - 1, (x) => (x >= CX + hw - 2 ? ws : white));
    for (let y = t + 1; y <= t + 4; y++) row(y, hw + 1, (x) => (x >= CX + hw || (x - CX) % 3 === 0 ? ws : white)); // the puff, pleated
    row(t + 5, hw, (x) => (x >= CX + hw - 1 ? ws : white));
    row(t + 6, hw, (x) => (x >= CX + hw - 1 ? ws : mix(white, INK, 0.08))); // the band on the forehead
  }
}

function frontHair(p: Px, g: Genome, geo: Geo, [hs, hb, hl]: [string, string, string]) {
  const { y0, ey, w } = geo;
  const h = g.hair;
  if (h === 'bald') {
    // an old bald man keeps a fringe round the back: outside the face, above and behind the ear, never on the cheek
    if (g.age === 2) for (let y = ey - 5; y <= ey - 1; y++) for (const x of [CX - w[y] - 1, CX - w[y] - 2]) {
      if (y >= ey - 2 && x === CX - w[y] - 2) continue; // thins out down towards the ear
      for (const X of [x, N - 1 - x]) if (!p.get(X, y)) p.set(X, y, X > CX ? hs : (y & 1) ? hs : hb);
    }
    p.onSkin(CX - w[y0 + 1] + 2, y0 + 1, mix(SKIN[g.skin][2], '#ffffff', 0.3)); // shine: lit skin, not a grey dot
    return;
  }
  const vol = { buzz: 0, short: 1, part: 1, slick: 1, curly: 2, receding: 0, longM: 1, quiff: 1, long: 1, bob: 1, bun: 1, pixie: 1, curlyF: 2, wavy: 1 }[h];
  const line = h === 'receding' ? 3 : h === 'buzz' || h === 'slick' || h === 'bun' ? 2 : 2; // rows of hair from the top
  const side = { curly: 1, curlyF: 2, longM: 1, long: 1, bob: 1, wavy: 1 }[h as string] ?? 0;
  const down = { short: 3, part: 3, slick: 2, quiff: 3, curly: 4, buzz: 2, receding: 3, pixie: 4, longM: 9, long: 12, bob: 9, curlyF: 11, wavy: 12, bun: 3 }[h];
  const col = (x: number, y: number) => {
    if (h === 'buzz') return (x + y) % 2 ? hs : hb;
    if (h === 'curly' || h === 'curlyF') return (x * 3 + y * 5) % 4 === 0 ? hl : (x + y) % 3 === 0 ? hs : hb;
    if (h === 'slick') return y % 2 === 0 && x < CX ? hl : hb;
    return x >= CX + 2 ? hs : hb;
  };

  // crown: rows above the head and the top `line` rows of the head
  for (let v = vol; v >= 1; v--) {
    const y = y0 - v;
    const half = Math.max(2, w[y0] + side - v + (h === 'curly' || h === 'curlyF' ? 1 : 0));
    for (let x = CX - half; x < CX + half; x++) p.cover(x, y, col(x, y));
  }
  for (let y = y0; y < y0 + line; y++) for (let x = CX - w[y] - side; x < CX + w[y] + side; x++) {
    if (h === 'receding' && y === y0 + line - 1 && Math.abs(x - CX + 0.5) > 2 && Math.abs(x - CX + 0.5) < w[y] - 1) continue;
    p.cover(x, y, col(x, y));
  }
  // sides: down the face edge (sideburns / locks framing the face)
  for (let y = y0 + line; y < Math.min(y0 + line + down, N); y++) {
    const fw = w[y] || w[geo.chin];
    const framing = h === 'long' || h === 'wavy' || h === 'curlyF' || h === 'bob' || h === 'longM';
    // long hair parted in the middle covers the temples and curves away, leaving the cheeks open
    const k = y - (y0 + line);
    // short hair covers the face edge only at the temple; a longer strip down the cheek reads as sideburns
    const inside = framing ? (k === 0 ? 2 : k < 3 ? 1 : 0) : k === 0 ? 1 : 0;
    for (let x = CX - fw - side; x < CX - fw + inside; x++) {
      if (y > geo.chin && x >= CX - fw) continue;
      p.cover(x, y, col(x, y));
      p.cover(N - 1 - x, y, col(N - 1 - x, y) === hl ? hl : hs);
    }
  }
  // fringes and partings
  const fr = { bob: 2, pixie: 2, curlyF: 1, quiff: 0, short: 1, curly: 1, longM: 1 }[h as string] ?? 0;
  for (let y = y0 + line; y < y0 + line + fr; y++) {
    for (let x = CX - w[y]; x < CX + w[y]; x++) {
      if (h === 'pixie' && x > CX + 1 && y > y0 + line) continue; // swept to one side
      if (h === 'short' && (x + y) % 3 === 0) continue; // ragged edge
      if (h === 'curly' && x % 2 === 0) continue;
      p.cover(x, y, col(x, y));
    }
  }
  if (h === 'part') {
    const px = CX - 3;
    p.cover(px, y0, hs);
    p.cover(px, y0 - 1, hs);
    for (let x = CX - w[y0 + line]; x < px; x++) p.cover(x, y0 + line, hb);
    p.cover(px - 2, y0 - 1, hl);
  }
  if (h === 'quiff') {
    // swept up and to the left over the forehead; built on the forehead's width, not the narrow crown
    const fw = w[y0 + 2];
    for (let x = CX - fw; x < CX + fw - 2; x++) p.cover(x, y0 - 1, x < CX - 2 ? hl : x > CX + 1 ? hs : hb);
    for (let x = CX - fw + 1; x < CX + 1; x++) p.cover(x, y0 - 2, x < CX - 3 ? hb : hs);
  }

  if (h === 'long' || h === 'wavy' || h === 'longM') { p.cover(CX, y0, hs); p.cover(CX, y0 - 1, hs); } // centre parting
  if (h === 'bun') {
    // a round knot of hair sitting on the crown, wider than tall — a narrow one reads as a mohawk
    const by = y0 - vol - 3;
    for (let y = by; y < by + 4; y++) for (let x = CX - 4; x < CX + 4; x++) {
      const corner = (y === by || y === by + 3) && (x < CX - 2 || x > CX + 1);
      const edge = (y === by + 1 || y === by + 2) && (x === CX - 4 || x === CX + 3) && y === by + 1;
      if (corner || edge) continue;
      p.cover(x, y, x >= CX + 1 || y === by + 3 ? hs : hb);
    }
    p.cover(CX - 2, by + 1, hl);
    p.cover(CX - 1, by + 1, hl);
  }
  if (h !== 'buzz' && h !== 'curly' && h !== 'curlyF') p.cover(CX - w[y0] + 2, y0 - (vol ? 1 : 0), hl);
}

// ---- canvas ---------------------------------------------------------------------------------------

/** A person's portrait, 128×128. `large` only matters to the stand-in: 64 px instead of 32. `worn`: what is on his head outside. */
export function faceCanvas(g: Genome, bg?: string, large = false, worn?: Headwear): HTMLCanvasElement {
  if (!layersReady()) return paintedFace(g, bg, large);
  const c = document.createElement('canvas');
  c.width = c.height = BUST;
  const x = c.getContext('2d')!;
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, BUST, BUST); }
  x.drawImage(bust(g, faceOf(g), worn), 0, 0);
  return c;
}

export function paintedFace(g: Genome, bg?: string, large = false): HTMLCanvasElement {
  const n = large ? L : N;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const x = c.getContext('2d')!;
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, n, n); }
  const px = large ? paintFaceLarge(g) : paintFace(g);
  for (let i = 0; i < px.length; i++) {
    const col = px[i];
    if (!col) continue;
    x.fillStyle = col;
    x.fillRect(i % n, Math.floor(i / n), 1, 1);
  }
  return c;
}

// ---- what a witness would say -------------------------------------------------------------------

const HAIR_WORDS: Record<Hair, string> = {
  buzz: 'стриженые под машинку', short: 'короткие', part: 'с пробором', slick: 'зачёсанные назад', curly: 'кудрявые',
  receding: 'с залысинами', bald: '', longM: 'длинные', quiff: 'с чёлкой вверх',
  long: 'длинные', bob: 'каре', bun: 'собраны в пучок', pixie: 'короткая стрижка', curlyF: 'кудрявые', wavy: 'волнистые',
};

export const EYE_WORDS = ['тёмные', 'карие', 'голубые', 'зелёные', 'серые'];

export function describe(g: Genome): string[] {
  const m = g.sex === 'm';
  const out: string[] = [];
  out.push(`${m ? 'мужчина' : 'женщина'}, ${['молод' + (m ? 'ой' : 'ая'), 'средних лет', 'пожил' + (m ? 'ой' : 'ая')][g.age]}`);
  if (g.hair === 'bald') out.push(g.age === 2 ? 'лысый, седина по бокам' : 'бритая голова');
  else out.push(`волосы ${HAIR[g.hairColor].m}, ${HAIR_WORDS[g.hair]}`);
  if (g.glasses !== 'dark') out.push(`${EYE_WORDS[g.iris]} глаза`);
  const face = g.jaw === 'square' && g.hw >= 7 ? 'широкое лицо, тяжёлый подбородок' : g.jaw === 'narrow' && g.hw <= 6 ? 'худое узкое лицо'
    : g.jaw === 'long' ? 'вытянутое лицо' : g.jaw === 'round' && g.hw >= 7 ? 'круглое лицо' : '';
  if (face) out.push(face);
  const facial = { none: '', stubble: 'небритый', moustache: 'усы', beard: 'борода', goatee: 'бородка' }[g.facial];
  if (facial) out.push(facial);
  if (g.glasses !== 'none') out.push({ round: 'круглые очки', square: 'очки', dark: 'тёмные очки', none: '' }[g.glasses]);
  if (g.nose === 'hook') out.push('нос с горбинкой');
  if (g.nose === 'wide') out.push('широкий нос');
  if (g.brow === 'thick') out.push('густые брови');
  const ears = [g.ear === 2 ? 'большие' : g.ear === 0 && g.earOut ? 'маленькие' : '', g.earOut ? 'оттопыренные' : ''].filter(Boolean).join(' ');
  if (g.ear === 2 || g.earOut) out.push(`${ears} уши`);
  if (g.scar) out.push('шрам у брови');
  if (g.mole) out.push('родинка на щеке');
  if (g.freckles) out.push('веснушки');
  if (g.uniform) out.push(UNIFORMS[g.uniform].word + (g.cap ? (g.uniform === 'police' ? ', в фуражке' : ', в колпаке') : ''));
  return out;
}

// ---- work clothes by job ------------------------------------------------------------------------

/** Job title (either gender) → the uniform worn at work; `cap` — with the uniform's hat. First match wins. */
const JOB_UNIFORMS: [RegExp, Uniform, boolean?][] = [
  [/полицейск|патрульн/, 'police', true],
  [/^дежурн(ый|ая)$/, 'police'], // the desk officer, indoors: no cap
  [/врач|судмед|хирург|фельдшер/, 'doctor'],
  [/медбрат|медсестр|санитар/, 'nurse'],
  [/охран/, 'guard'],
  [/повар/, 'chef', true],
  [/пекар/, 'chef'],
  [/официант|бармен/, 'waiter'],
  [/докер|дорожн/, 'hivis'],
  [/механик|уборщи|прачечн|грузчик/, 'worker'],
  [/судья/, 'judge'],
  [/продав|бариста|торгов/, 'apron'],
];

/** The main colour of a uniform, for the same person drawn small elsewhere (under an apron: their own shirt). */
export function uniformColour(u: Uniform, cloth: number): string {
  return UNIFORMS[u].body ?? CLOTH[cloth];
}

/** What a witness calls it: «полицейская форма», «белый халат». */
export function uniformNoun(u: Uniform): string {
  return UNIFORMS[u].noun;
}

export function uniformFor(title: string): { uniform: Uniform; cap: boolean } | null {
  for (const [re, uniform, cap] of JOB_UNIFORMS) if (re.test(title)) return { uniform, cap: !!cap };
  return null;
}

// ---- people of a case ---------------------------------------------------------------------------

const urls = new Map<string, string>();

/**
 * Portrait of a person of the case: the seed is who they are (name and the old tint), so the face
 * never changes between screens or saves. A victim's age picks the age bracket.
 */
export function personFace(p: { name: string; tint: string; she?: boolean; age?: number }, large = false): string {
  const age: Age | undefined = p.age === undefined ? undefined : p.age < 35 ? 0 : p.age < 58 ? 1 : 2;
  const key = `${p.name}|${p.tint}|${p.she ? 'f' : 'm'}|${age ?? ''}|${large ? 'L' : ''}`;
  let url = urls.get(key);
  if (!url) {
    url = faceCanvas(makeGenome(`${p.name}|${p.tint}`, { sex: p.she ? 'f' : 'm', age }), undefined, large).toDataURL();
    urls.set(key, url);
  }
  return url;
}

/** The palettes, for drawing the same person elsewhere (a figure in the street wears the portrait's clothes). */
export const FACE_PALETTES = { SKIN, HAIR, CLOTH } as const;

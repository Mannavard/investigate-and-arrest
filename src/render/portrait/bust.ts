/** Puts a 128×128 bust together from the layers cut by lab/portraits/build.py and colours it by the genome. */
import { FACE_PALETTES, uniformColour, type Genome } from '../faceGen';
import type { Card } from './faces';
import manifest from './manifest.json';
import atlasUrl from './atlas.png';
import headwearUrl from './headwear.png';

/** What is on his head out of doors, and its colour; not a gene: it comes off at the door. */
export interface Headwear { kind: 'hat' | 'beanie' | 'hood'; colour: string }
/** Pixellab's too, coded like the atlas, laid on a head with its eyes on row 52. */
const HEADWEAR: Headwear['kind'][] = ['hat', 'beanie', 'hood'], WORN_EYE = 52;
export const BUST = 128;
const N = BUST;
type RGB = [number, number, number];
type Layer = Uint8ClampedArray;
interface Marks { top: number; eye: number; mouth: number; chin: number; ear: number; skull: number; jaw: number }
const HEADS = manifest.heads as Record<string, Marks>;
const HATS = manifest.hats as Record<string, number>; // the row where a hat's band ends at the temple
const BASES = manifest.bases as Record<'m' | 'f' | 's', string>;

let layers: Record<string, Layer> | null = null;
let loading: Promise<boolean> | null = null;
/** Reads the atlas once. False: it could not be had (no picture, no browser), and faces are painted the old way. */
export function loadLayers(): Promise<boolean> {
  return (loading ??= (async () => {
    if (typeof Image === 'undefined') return false;
    try {
      const im = new Image();
      im.src = atlasUrl;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = im.width;
      c.height = im.height;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(im, 0, 0);
      layers = Object.fromEntries(manifest.layers.map((name, i) =>
        [name, x.getImageData((i % manifest.cols) * N, Math.floor(i / manifest.cols) * N, N, N).data]));
      const w = new Image();
      w.src = headwearUrl;
      await w.decode();
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(w, 0, 0);
      HEADWEAR.forEach((k, i) => { layers![`worn_${k}`] = x.getImageData(i * N, 0, N, N).data; });
      return true;
    } catch (e) {
      console.warn('portraits: no atlas', e);
      return false;
    }
  })());
}
export const layersReady = () => layers !== null;

const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const INK: RGB = [13, 12, 22];
const NIGHT: RGB = [42, 24, 48]; // shadows lean to a cold plum, not to black
/** The game's five eye colours in its own order, clear enough to be named: dark, brown, blue, green, grey. */
const IRIS = ['#38231c', '#8a5228', '#4f8ac8', '#559a4c', '#8b979e'];
const WHITE: RGB = [255, 255, 255];

function skinRamp(i: number): RGB[] {
  const [s, b, l] = FACE_PALETTES.SKIN[i].map(hex);
  const base = mix(b, s, 0.22); // the small portraits are lit flat; here the light is a lamp overhead
  return [mix(s, NIGHT, 0.72), mix(s, NIGHT, 0.55), mix(s, NIGHT, 0.34), mix(s, NIGHT, 0.14), mix(s, base, 0.35), mix(s, base, 0.72), base, mix(base, l, 0.6)];
}
function hairRamp(i: number): RGB[] {
  const [s, b, l] = FACE_PALETTES.HAIR[i].c.map(hex);
  return [mix(s, INK, 0.45), s, mix(s, b, 0.6), b, mix(b, l, 0.75)];
}
const lum = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
function clothRamp(colour: string): RGB[] {
  const b = mix(hex(colour), [110, 106, 112], 0.12);
  if (lum(b) < 58) return [mix(b, INK, 0.6), mix(b, INK, 0.2), mix(b, WHITE, 0.04), mix(b, WHITE, 0.09), mix(b, WHITE, 0.18)]; // black cloth lives by its highlights
  if (lum(b) > 170) return [mix(b, NIGHT, 0.52), mix(b, NIGHT, 0.32), mix(b, NIGHT, 0.14), b, mix(b, WHITE, 0.3)];
  return [mix(b, NIGHT, 0.62), mix(b, NIGHT, 0.38), mix(b, NIGHT, 0.16), b, mix(b, WHITE, 0.13)];
}
/** As in faceGen: only apron colours that stand apart from the shirt under them. */
const APRONS = ['#b89c72', '#2e4a3a', '#7a2e3a', '#3e5a7e', '#1e1c22', '#c8c2b4'];
function apronColour(cloth: number): string {
  const own = lum(hex(FACE_PALETTES.CLOTH[cloth]));
  const far = APRONS.filter((c) => Math.abs(lum(hex(c)) - own) > 36);
  return (far.length ? far : APRONS)[cloth % (far.length || APRONS.length)];
}

export function bust(g: Genome, face: Card, worn?: Headwear): HTMLCanvasElement {
  if (!layers) throw new Error('portrait layers are not loaded');
  const art = layers;
  const px = new Uint8ClampedArray(N * N * 4);
  const kind = new Uint8Array(N * N); // 1 skin of the head, 2 hair, 3 clothes
  const head = HEADS[face.id];
  const skin = skinRamp(g.skin);
  const hair = hairRamp(g.hairColor);
  const cloth = clothRamp(g.uniform ? uniformColour(g.uniform, g.cloth) : FACE_PALETTES.CLOTH[g.cloth]);
  const tie = clothRamp(g.uniform === 'apron' ? apronColour(g.cloth) : FACE_PALETTES.CLOTH[(g.cloth + 4) % FACE_PALETTES.CLOTH.length]);
  const hat = g.cap && (g.uniform === 'police' || g.uniform === 'chef') ? `${g.sex}_${g.uniform}` : null;
  const [hs] = FACE_PALETTES.HAIR[g.hairColor].c.map(hex);
  const greyBrows = g.age === 2 || g.hairColor >= 6;
  const brow = greyBrows ? [mix(hair[1], INK, 0.35), mix(hair[1], INK, 0.15), hair[1], hair[2]] : [mix(hs, INK, 0.5), mix(hs, INK, 0.25), hs, hair[2]];
  const iris = hex(IRIS[g.iris]);
  const eyeball: RGB[] = [mix(iris, INK, 0.22), iris, iris, hex('#a7a29d'), hex('#d3cec5'), INK, hex('#e9e5dc')];
  const lipBase = g.lipstick ? hex('#a8303a') : mix(skin[3], hex('#8a3038'), 0.4);
  const lips = [mix(lipBase, NIGHT, 0.55), mix(lipBase, NIGHT, 0.2), lipBase];

  // Long faces sit a little higher, so a bun has room, and the shoulders follow the chin.
  if (hat) worn = undefined;
  const topRoom = worn && worn.kind !== 'hood' ? 20 : hat ? 14 : g.hair === 'bun' ? 17 : g.hair === 'quiff' ? 13 : 9;
  const lift = Math.min(8, Math.max(head.chin > 95 ? 4 : 0, 0)) - Math.max(0, topRoom - head.top);

  const set = (x: number, y: number, c: RGB, k: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const i = y * N + x;
    px.set(c, i * 4);
    px[i * 4 + 3] = 255;
    kind[i] = k;
  };
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : kind[y * N + x]);
  /** Copies a layer; `from` says which layer pixel lands on (x, y), so scaling never blurs. */
  const put = (name: string, from: (x: number, y: number) => [number, number], k: number, green: RGB[], over?: (x: number, y: number, tone: number, c: RGB) => RGB | null) => {
    const src = art[name];
    if (!src) throw new Error(`no layer ${name}`);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [sx, sy] = from(x, y);
      if (sx < 0 || sy < 0 || sx >= N || sy >= N) continue;
      const i = (sy * N + sx) * 4;
      if (!src[i + 3]) continue;
      const [r, gr, b] = [src[i], src[i + 1], src[i + 2]];
      let c: RGB = [r, gr, b];
      let tone = -1;
      if (r === 255 && gr === 0) c = skin[b >> 4];
      else if (gr === 255 && b === 255) c = lips[r >> 4]; // before the greens: the darkest lip tone is (0, 255, 255)
      else if (r === 0 && gr === 255) c = green[tone = b >> 4];
      else if (r === 1 && gr === 2) c = eyeball[b - 100];
      else if (gr === 0 && b === 255) c = tie[[1, 3, 4][r >> 4]];
      else if (r === 255 && gr === 255) c = brow[b >> 4];
      const out = over ? over(x, y, tone, c) : c;
      if (out) set(x, y, out, k);
    }
  };
  const near = (v: number) => Math.round(v);
  const scaled = (base: Marks, ratio: number) => (x: number) => near((x - 63.5) / ratio + 63.5);

  // 1. clothes and neck
  const bodyMarks = HEADS[BASES[face.body]];
  const drop = head.chin - lift - bodyMarks.chin;
  const outfit = g.uniform ?? (art[`cloth_${face.body}_${g.clothes}`] ? g.clothes : 'shirt');
  // The neck goes with the jaw: a narrow face draws both of its sides in, a wide one lets them out. Whole pixels only,
  // so the outline stays whole; the further down, the less, and the shoulders don't move.
  const NECK = { m: 46, f: 32, s: 28 }[face.body];
  const slim = Math.max(-3, Math.min(3, Math.round((NECK - head.jaw * (face.body === 'm' ? 0.96 : 0.86)) / 2)));
  const pull = (y: number) => Math.sign(slim) * Math.max(0, Math.abs(slim) - Math.max(0, Math.ceil((y - (head.chin - lift) - 3) / 3)));
  put(`cloth_${face.body}_${outfit}`, (x, y) => {
    const s = pull(y);
    return [x < 64 ? Math.min(63, x - s) : Math.max(64, x + s), Math.min(N - 1, y - drop)];
  }, 3, cloth);

  // 2. the head
  put(`head_${face.id}`, (x, y) => [x, y + lift], 1, hair);
  const eye = head.eye - lift;
  const mouth = head.mouth - lift;
  const chin = head.chin - lift;
  const top = head.top - lift;

  // 3. marks a witness would name
  const darker = (x: number, y: number, c: RGB, t: number) => {
    if (at(x, y) !== 1) return;
    const i = (y * N + x) * 4;
    set(x, y, mix([px[i], px[i + 1], px[i + 2]], c, t), 1);
  };
  if (g.freckles) for (const [dx, dy] of [[8, 7], [11, 6], [14, 7], [9, 10], [12, 9], [15, 10], [11, 12], [6, 9]]) {
    darker(63 - dx, eye + dy, hex('#6a3418'), 0.5);
    darker(64 + dx, eye + dy + (dx % 2), hex('#6a3418'), 0.5);
  }
  if (g.mole) {
    const left = (g.mole[0] + g.mole[1]) % 2 === 0;
    const x = left ? 50 : 76;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (at(x + dx, mouth - 5 + dy)) set(x + dx, mouth - 5 + dy, mix(skin[0], hex('#24120a'), 0.6), 1);
  }

  // 4. beard and moustache, drawn for this very head; stubble is the full beard's shape as a shade on the skin
  if (g.facial !== 'none') {
    // hair close to the skin's own tone would vanish on it: such a beard is drawn darker
    const beard = Math.abs(lum(hair[2]) - lum(skin[5])) < 28 ? hair.map((c) => mix(c, hex('#2a150e'), 0.5)) : hair;
    const stubble = g.facial === 'stubble';
    put(`facial_${stubble ? 'beard' : g.facial}_${face.id}`, (x, y) => [x, y + lift], 1, beard, (x, y, tone, c) => {
      if (!stubble) return c;
      if (tone < 0 || at(x, y) !== 1) return null;
      const i = (y * N + x) * 4;
      return mix([px[i], px[i + 1], px[i + 2]], mix(hs, hex('#4a5466'), 0.45), tone < 2 ? 0.42 : 0.3);
    });
  }

  // 5. a scar cuts the left brow
  if (g.scar) {
    const c = g.skin <= 2 ? mix(skin[6], hex('#9a3434'), 0.6) : mix(skin[6], hex('#f2d6c0'), 0.55);
    for (let i = 0; i < 13; i++) {
      const x = 49 + Math.floor(i / 4);
      set(x, eye - 15 + i, c, 1);
      if (i > 2 && i < 10) set(x + 1, eye - 15 + i, mix(c, skin[2], 0.5), 1);
    }
  }

  // 6. glasses
  if (g.glasses === 'round') {
    const gold = hex('#b8944a');
    for (const cx of [52, 75]) for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
      const d = Math.hypot(x, y);
      if (d > 6.6 && d <= 7.6) set(cx + x, eye + y, y < -3 ? mix(gold, WHITE, 0.25) : y > 3 ? mix(gold, INK, 0.35) : gold, 1);
    }
    for (let x = 60; x <= 67; x++) set(x, eye - 2, gold, 1);
    for (let x = 0; x < 44; x++) for (const X of [x, 127 - x]) if (at(X, eye - 1) === 1 && x > 63 - head.skull / 2) set(X, eye - 1, mix(gold, INK, 0.45), 1);
  } else if (g.glasses !== 'none') {
    const frame: RGB[] = [[14, 13, 20], [20, 18, 27], [30, 27, 38], [44, 40, 54], [70, 66, 84]];
    const M = HEADS[BASES.m];
    const sx = scaled(M, head.skull / M.skull);
    put(`glasses_${g.glasses}`, (x, y) => [sx(x), y - eye + M.eye], 1, frame, (x, y, _t, c) => (at(x, y) === 1 ? c : null));
  }

  // 7. hair: stretched to the skull, following the eyes and then the chin down
  if (g.hair !== 'bald') {
    const B = HEADS[BASES[g.sex]];
    const sx = scaled(B, head.skull / B.skull);
    const up = (B.eye - B.top) / (eye - top);
    const down = (B.chin - B.eye) / (chin - eye);
    const hatEnd = hat ? near(top + (HATS[hat] - B.top) / up) - 1 : worn ? eye - 17 : -1; // nothing sticks out over a hat's band
    put(`hair_${g.hair}`, (x, y) => [sx(x), near(y < eye ? B.top + (y - top) * (y < top ? 1 : up) : y < chin ? B.eye + (y - eye) * down : B.chin + y - chin)], 2, hair, (_x, y, _t, c) => (y < hatEnd ? null : c));
    // the skull's own outline where hair goes past it, and the shade hair casts on the forehead
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      if (at(x, y) !== 1 || y > eye - 4) continue;
      const i = (y * N + x) * 4;
      const dark = px[i] + px[i + 1] + px[i + 2] < 60;
      if (dark && at(x, y - 1) === 2 && (at(x - 1, y) === 2 || at(x + 1, y) === 2)) set(x, y, hair[1], 2);
      else if (!dark && at(x, y - 1) === 2) darker(x, y, NIGHT, 0.3);
    }
  } else if (g.age === 2) {
    // an old bald man keeps a fringe above the ears
    for (let y = eye - 14; y < eye - 2; y++) for (let x = 0; x < 64; x++) for (const X of [x, 127 - x]) {
      if (at(X, y) !== 1) continue;
      let edge = 0;
      while (edge < 6 && at(x === X ? X - edge - 1 : X + edge + 1, y)) edge++;
      if (edge > 0 && edge < 5 - (y % 3 === 0 ? 1 : 0) && y > eye - 15 + edge) set(X, y, hair[(x + y * 2) % 3 + 1], 1);
    }
  }

  // 8. the uniform's hat sits on the skull the way hair does
  if (hat) {
    const B = HEADS[BASES[g.sex]];
    const sx = scaled(B, head.skull / B.skull);
    const up = (B.eye - B.top) / (eye - top);
    put(`hat_${hat}`, (x, y) => [sx(x), near(B.top + (y - top) * (y < top ? 1 : up))], 4, cloth);
    for (let y = top; y < eye; y++) for (let x = 0; x < N; x++) if (at(x, y) === 1 && at(x, y - 1) === 4) darker(x, y, NIGHT, 0.4);
  }

  // 9. his own: a hat, a knitted cap, a hood up
  if (worn) {
    const sx = scaled(HEADS[BASES.m], Math.max(0.94, head.skull / HEADS[BASES.m].skull));
    put(`worn_${worn.kind}`, (x, y) => [sx(x), y - eye + WORN_EYE], 4, clothRamp(worn.colour));
    for (let y = top; y < eye + 30; y++) for (let x = 0; x < N; x++) if (at(x, y) === 1 && at(x, y - 1) === 4) { darker(x, y, NIGHT, 0.45); darker(x, y + 1, NIGHT, 0.25); }
  }

  const c = document.createElement('canvas');
  c.width = c.height = N;
  c.getContext('2d')!.putImageData(new ImageData(px, N, N), 0, 0);
  return c;
}

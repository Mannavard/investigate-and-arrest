/** What the board is worked with: markers, the sponge, stickers, the ready-made marks. Pictures from Pixellab (./board/tools). */
import { P, pixels } from './frame';

export type Ink = 'red' | 'black' | 'white' | 'yellow';
export const INK: Record<Ink, { name: string; c: string; hi: string; lo: string }> = {
  red: { name: 'Красный маркер', c: '#c4182c', hi: '#ea4a50', lo: '#86101f' },
  black: { name: 'Чёрный маркер', c: '#15121f', hi: '#4a4768', lo: '#0a0810' },
  white: { name: 'Белый маркер', c: '#f6eeda', hi: '#ffffff', lo: '#c4b99f' },
  yellow: { name: 'Жёлтый маркер', c: '#f7c548', hi: '#ffe79a', lo: '#b9801f' },
};
export type Pad = 'yellow' | 'pink' | 'blue';
export const PADS: Record<Pad, { name: string; c: string; lo: string }> = {
  yellow: { name: 'Жёлтый стикер', c: '#f3d773', lo: '#b8923c' },
  pink: { name: 'Розовый стикер', c: '#eda3a0', lo: '#a85c64' },
  blue: { name: 'Голубой стикер', c: '#a3cbd6', lo: '#5a8698' },
};

const mix = (a: string, b: string, k: number) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
/** Room for the shadow under a sticker, art px: its lower corners stand off the board, its middle less. */
const LIFT = 4;
/** A sheet off the pad, w×h art px of `u` screen px each, in whole smooth lines: held by its glued upper edge, the lower right corner curling up. */
export function stickySvg(k: Pad, w: number, h: number, u: number) {
  const q = PADS[k], n = 12, x = w - n, y = h - n, id = `st-${k}-${w}-${h}`;
  const pale = mix(q.c, '#ffffff', 0.72), dim = mix(q.c, q.lo, 0.3), dark = mix(q.c, q.lo, 0.75);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="face" width="${w * u}" height="${(h + LIFT) * u}" viewBox="0 0 ${w} ${h + LIFT}">
<defs><linearGradient id="${id}-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(q.c, '#ffffff', 0.12)}"/><stop offset=".7" stop-color="${q.c}"/><stop offset=".92" stop-color="${mix(q.c, '#ffffff', 0.2)}"/><stop offset="1" stop-color="${dim}"/></linearGradient>
<linearGradient id="${id}-c" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x + n / 2}" y2="${y + n / 2}"><stop offset="0" stop-color="${pale}"/><stop offset=".55" stop-color="${mix(pale, q.c, 0.25)}"/><stop offset="1" stop-color="${mix(q.c, q.lo, 0.35)}"/></linearGradient></defs>
<path d="M.8 ${h - 1}V${h + 2.4}Q${w * 0.42} ${h + 0.2} ${x + 1} ${h + 2.6}L${w - 0.4} ${y + 2.6}L${x} ${y}Z" fill="#140a08" fill-opacity=".45"/>
<path d="M0 0H${w}V${y}L${x} ${h}H0Z" fill="url(#${id}-s)"/>
<path d="M${w} ${y}Q${x + 4} ${y - 0.8} ${x - 1} ${y - 1}Q${x - 0.8} ${y + 4} ${x} ${h}Z" fill="${dark}" fill-opacity=".2"/>
<path d="M${w} ${y}Q${x + 6} ${y + 1.6} ${x + 0.8} ${y + 0.8}Q${x + 1.6} ${y + 6} ${x} ${h}Z" fill="url(#${id}-c)"/>
</svg>`;
}

/** The small arrows that fold a panel away, and the corners for the whole screen. */
export const chevron = (to: 'left' | 'right' | 'up' | 'down', c: string) => {
  const flat = to === 'up' || to === 'down';
  return pixels(flat ? 9 : 5, flat ? 5 : 9, (p) => { for (let i = 0; i < 5; i++) { const n = 9 - 2 * i; if (to === 'left') p(4 - i, i, 1, n, c); if (to === 'right') p(i, i, 1, n, c); if (to === 'up') p(i, 4 - i, n, 1, c); if (to === 'down') p(i, i, n, 1, c); } });
};
export const corners = (c: string) => pixels(11, 11, (p) => { for (const x of [0, 7]) for (const y of [0, 10]) p(x, y, 4, 1, c); for (const x of [0, 10]) for (const y of [0, 7]) p(x, y, 1, 4, c); });

// ---- the things drawn in Pixellab (./board/tools) ----
const FILES = import.meta.glob('./board/tools/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const arts = new Map<string, HTMLCanvasElement>();
async function loadArt() {
  await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    arts.set(path.slice(14, -4), c);
  }));
}
/** Every picture is in. */
export const toolsReady = loadArt();
const copy = (c: HTMLCanvasElement, pad = 0) => {
  const o = document.createElement('canvas');
  o.width = c.width + pad * 2; o.height = c.height + pad * 2;
  o.getContext('2d')!.drawImage(c, pad, pad);
  return o;
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Paints anew the px `mine` picks, dark to light over the ramp. */
function dye(c: HTMLCanvasElement, mine: (r: number, g: number, b: number) => boolean, ramp: string[]) {
  const o = copy(c), g = o.getContext('2d')!, d = g.getImageData(0, 0, o.width, o.height), v = d.data, all: number[] = [];
  const lum = (i: number) => v[i] * 0.3 + v[i + 1] * 0.59 + v[i + 2] * 0.11;
  for (let i = 0; i < v.length; i += 4) if (v[i + 3] && mine(v[i], v[i + 1], v[i + 2])) all.push(i);
  const ls = all.map(lum), lo = Math.min(...ls), hi = Math.max(...ls);
  all.forEach((i, n) => { [v[i], v[i + 1], v[i + 2]] = rgb(ramp[Math.min(ramp.length - 1, Math.floor(((ls[n] - lo) / (hi - lo + 1)) * ramp.length))]); });
  g.putImageData(d, 0, 0);
  return o;
}
/** A tool's picture; the marker and the sticker in the colour now taken. */
export function toolArt(n: 'hand' | 'marker' | 'sponge' | 'sticker' | 'stamp' | 'undo' | 'clear', ink: Ink = 'red', pad: Pad = 'yellow') {
  const c = arts.get(n)!;
  if (n === 'marker') return dye(c, (r, g, b) => r > 90 && r > g * 1.9 && r > b * 1.9, [INK[ink].lo, INK[ink].c, INK[ink].c, INK[ink].hi]);
  if (n === 'sticker') {
    // The sheet, its shades and the paler back of the curl, each by how yellow it is.
    const q = PADS[pad], o = copy(c), g = o.getContext('2d')!, d = g.getImageData(0, 0, o.width, o.height), v = d.data;
    for (let i = 0; i < v.length; i += 4) {
      if (!v[i + 3] || v[i] < 90) continue;
      const l = v[i] * 0.3 + v[i + 1] * 0.59 + v[i + 2] * 0.11;
      [v[i], v[i + 1], v[i + 2]] = rgb(v[i + 2] > v[i] * 0.55 ? mix(q.c, '#ffffff', 0.6) : l > 190 ? q.c : l > 150 ? mix(q.c, q.lo, 0.4) : q.lo);
    }
    g.putImageData(d, 0, 0);
    return o;
  }
  return copy(c);
}

/** The hand holding: the same one with five rows out of its fingers. */
export function gripArt() {
  const src = arts.get('hand')!, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = src.width; c.height = src.height - 5;
  g.drawImage(src, 0, 0, src.width, 3, 0, 0, src.width, 3);
  g.drawImage(src, 0, 8, src.width, src.height - 8, 0, 3, src.width, src.height - 8);
  g.fillStyle = '#0a080e';
  g.fillRect(15, 2, 2, 1);
  g.clearRect(18, 3, 1, 1);
  return c;
}

/** What can be stuck on the board ready-made: a picture, or a word as a stamp says it. */
export interface Mark { name: string; art?: string; digit?: number; word?: string; c?: string }
export const MARKS: Record<string, Mark> = {
  ask: { name: 'Под вопросом', art: 'ask' }, bang: { name: 'Важно', art: 'bang' }, yes: { name: 'Сходится', art: 'yes' }, no: { name: 'Не сходится', art: 'no' },
  lies: { name: 'Врёт', word: 'ВРЁТ', c: '#a01020' }, motive: { name: 'Мотив', word: 'МОТИВ', c: '#a01020' }, killer: { name: 'Убийца?', word: 'УБИЙЦА?', c: '#a01020' },
  alibi: { name: 'Алиби', word: 'АЛИБИ', c: '#2f5f3a' }, clean: { name: 'Чисто', word: 'ЧИСТО', c: '#2f5f3a' }, check: { name: 'Проверить', word: 'ПРОВЕРИТЬ', c: '#2b3f78' },
  n1: { name: 'Улика 1', art: 'tent', digit: 1 }, n2: { name: 'Улика 2', art: 'tent', digit: 2 }, n3: { name: 'Улика 3', art: 'tent', digit: 3 },
  knife: { name: 'Оружие', art: 'knife' }, blood: { name: 'Кровь', art: 'blood' }, skull: { name: 'Смерть', art: 'skull' },
  key: { name: 'Ключ', art: 'key' }, money: { name: 'Деньги', art: 'money' }, heart: { name: 'Разлад', art: 'heart' },
  clock: { name: 'Время', art: 'clock' }, eye: { name: 'Свидетель', art: 'eye' }, print: { name: 'След', art: 'print' },
};
/** The colours of the word stamps, and a word of the player's own: its id says both. */
export const STAMP_INKS: Record<string, { name: string; c: string }> = { r: { name: 'Красная', c: '#a01020' }, g: { name: 'Зелёная', c: '#2f5f3a' }, b: { name: 'Синяя', c: '#2b3f78' } };
export const OWN_MAX = 18;
export const ownId = (ink: string, text: string) => `own:${ink}:${text.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, OWN_MAX)}`;
export const markOf = (id: string): Mark => {
  if (!id.startsWith('own:')) return MARKS[id];
  const word = id.slice(6);
  return { name: word, word, c: (STAMP_INKS[id[4]] ?? STAMP_INKS.r).c };
};
/** The tray's two pages: pictures, four in a row, and words. */
export const TRAY = {
  pics: ['ask', 'bang', 'yes', 'no', 'n1', 'n2', 'n3', 'print', 'knife', 'blood', 'skull', 'heart', 'key', 'money', 'clock', 'eye'],
  words: ['lies', 'alibi', 'motive', 'clean', 'killer', 'check'],
};
const DIGITS = [['..kk.', '.kkk.', 'kkkk.', '..kk.', '..kk.', '..kk.', '..kk.', 'kkkkkk'], ['.kkkk.', 'kk..kk', '....kk', '...kk.', '..kk..', '.kk...', 'kk....', 'kkkkkk'], ['.kkkk.', 'kk..kk', '....kk', '..kkk.', '....kk', '....kk', 'kk..kk', '.kkkk.']];
/** A mark's picture, cut out of cream paper: it reads on the dark cork and on a photo alike. `bare`: without the paper, for the tray. */
export function markArt(m: Mark, bare = false) {
  const c = copy(arts.get(m.art!)!, 1), g = c.getContext('2d')!;
  if (m.digit) {
    g.fillStyle = P.ink;
    DIGITS[m.digit - 1].forEach((row, y) => [...row].forEach((q, x) => { if (q === 'k') g.fillRect(7 + x, 8 + y, 1, 1); }));
  }
  if (bare) return c;
  const d = g.getImageData(0, 0, c.width, c.height).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 0;
  g.fillStyle = P.bone;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}

/** What the marker will leave, w×h: a line of that thickness on what shows its colour best. */
export const sample = (w: number, h: number, t: number, ink: Ink) => pixels(w, h, (p) => {
  const y = Math.floor((h - t) / 2), c = INK[ink].c;
  p(0, 0, w, h, ink === 'red' || ink === 'black' ? '#efe6d2' : '#6b4d31');
  p(2, y, w - 4, t, c);
  if (t > 2) { p(1, y + 1, 1, t - 2, c); p(w - 2, y + 1, 1, t - 2, c); }
});
/** How wide the sponge wipes: the sponge itself, small, middling and large (`i` 0–2). */
export const spongeSize = (i: number) => pixels(17, 14, (p) => {
  const w = [7, 11, 15][i], h = [6, 9, 12][i], x = (17 - w) / 2, y = Math.floor((14 - h) / 2), pad = [1, 2, 3][i];
  p(0, 0, 17, 14, '#4a4470');
  p(x, y, w, h, P.ink);
  p(x + 1, y + 1, w - 2, h - 2, '#ebc155');
  p(x + 1, y + h - 1 - pad, w - 2, pad, '#3f7a45');
  p(x + 1, y + 1, w - 2, 1, '#f8dc8a');
  for (const [a, b] of [[[3, 3]], [[2, 3], [6, 4], [8, 2]], [[2, 3], [7, 2], [11, 4], [5, 6], [12, 7]]][i]) p(x + a, y + b, i ? 2 : 1, 1, '#a8701c');
});

/** The tools in the drawer, in the plates' own pixels: markers, the sponge, the pads of stickers. */
import { P, pixels, sprite, type Px } from '../../src/city/frame';

export type Ink = 'red' | 'black' | 'white' | 'yellow';
export const INK: Record<Ink, { name: string; c: string; hi: string; lo: string }> = {
  red: { name: 'Красный маркер', c: '#c4182c', hi: '#ea4a50', lo: '#86101f' },
  black: { name: 'Чёрный маркер', c: '#15121f', hi: '#4a4768', lo: '#0a0810' },
  white: { name: 'Белый маркер', c: '#f6eeda', hi: '#ffffff', lo: '#c4b99f' },
  yellow: { name: 'Жёлтый маркер', c: '#f7c548', hi: '#ffe79a', lo: '#b9801f' },
};
export type Pad = 'yellow' | 'pink' | 'blue';
export const PADS: Record<Pad, { name: string; c: string; top: string; lo: string }> = {
  yellow: { name: 'Жёлтый стикер', c: '#f3d773', top: '#e6c65c', lo: '#b8923c' },
  pink: { name: 'Розовый стикер', c: '#eda3a0', top: '#df8f8f', lo: '#a85c64' },
  blue: { name: 'Голубой стикер', c: '#a3cbd6', top: '#8dbac8', lo: '#5a8698' },
};

/** A marker standing in the drawer, its cap on. */
export const markerUp = (k: Ink) => pixels(9, 32, (p) => {
  const q = INK[k];
  p(1, 0, 7, 32, P.ink); p(0, 1, 9, 30, P.ink);
  p(1, 1, 7, 12, q.c); p(1, 1, 2, 12, q.hi); p(7, 1, 1, 12, q.lo); p(5, 3, 1, 8, q.lo);
  p(1, 13, 7, 1, P.ink);
  p(1, 14, 7, 17, P.ash); p(1, 14, 2, 17, '#d9d0c4'); p(7, 14, 1, 17, P.steel);
  p(1, 18, 7, 6, q.c); p(1, 18, 2, 6, q.hi); p(1, 30, 7, 1, P.steel);
});

/** A thing in the hand: a shape told px by px, outlined. */
const held = (w: number, h: number, at: (x: number, y: number) => string | null) => pixels(w, h, (p) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y) ?? (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? P.ink : null);
    if (c) p(x, y, 1, 1, c);
  }
});
/** The marker held to write, its nib at the bottom left. */
export const markerHeld = (k: Ink) => held(23, 23, (x, y) => {
  const a = (x - 1 + (21 - y)) * 0.707, b = (x - 1 - (21 - y)) * 0.707, q = INK[k];
  if (a < 0 || a > 26) return null;
  if (a < 3) return Math.abs(b) < 1.1 ? q.c : null;
  if (a < 6) return Math.abs(b) < 1.9 ? P.steel : null;
  if (Math.abs(b) > 2.9) return null;
  if (a > 14 && a < 20) return b < -1.2 ? q.hi : q.c;
  return b < -1.2 ? '#d9d0c4' : b > 1.6 ? P.steel : P.ash;
});

const foam = (p: Px, x: number, y: number) => {
  p(x + 1, y, 24, 15, P.ink); p(x, y + 1, 26, 13, P.ink);
  p(x + 1, y + 1, 24, 9, P.amber); p(x + 1, y + 1, 24, 1, P.glow);
  for (const [i, j] of [[4, 3], [9, 5], [14, 3], [19, 6], [22, 3], [6, 7], [12, 8], [17, 8]]) p(x + i, y + j, 2, 1, P.copper);
  p(x + 1, y + 10, 24, 4, '#5f7a4e'); p(x + 1, y + 10, 24, 1, '#83a06a');
};
export const sponge = () => pixels(26, 15, (p) => foam(p, 0, 0));

/** A pad of stickers, the lower ones' edges showing. */
export const padArt = (k: Pad) => pixels(24, 25, (p) => {
  const q = PADS[k];
  p(0, 0, 24, 25, P.ink); p(1, 1, 22, 23, q.lo); p(1, 21, 22, 1, q.c); p(1, 23, 22, 1, q.c);
  p(1, 1, 22, 19, q.c); p(1, 1, 22, 4, q.top);
  p(4, 8, 14, 1, q.lo); p(4, 11, 11, 1, q.lo); p(4, 14, 13, 1, q.lo);
});
/** One sticker, w×h art px, its corner turned up. */
export const stickerArt = (k: Pad, w: number, h: number) => pixels(w, h, (p) => {
  const q = PADS[k], n = 7;
  p(0, 0, w, h, q.c); p(0, 0, w, 6, q.top); p(0, 0, w, 1, q.lo); p(0, 0, 1, h, q.lo); p(0, h - 1, w, 1, q.lo); p(w - 1, 0, 1, h, q.lo);
  const g = p;
  for (let i = 0; i < n; i++) { g(w - n + i, h - 1 - i, 1, 1, q.lo); }
});
/** The corner is cut away here, so the cork is seen under it. */
export const cutCorner = (c: HTMLCanvasElement) => {
  const g = c.getContext('2d')!, n = 7;
  for (let i = 0; i < n; i++) g.clearRect(c.width - n + i + 1, c.height - 1 - i, n, 1);
  return c;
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

/** The marker lying on the ledge, its cap to the left. */
export const markerLying = (k: Ink) => {
  const up = markerUp(k), c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = up.height; c.height = up.width;
  g.setTransform(0, 1, 1, 0, 0, 0);
  g.drawImage(up, 0, 0);
  return c;
};
const ICONS = {
  hand: ['.....kk......', '...kkhhkk....', '..khkhhkhkk..', '..khkhhkhkhk.', '..khkhhkhkhk.', '.kkhhhhhhkhk.', 'khkhhhhhhhhk.', 'khhhhhhhhhhk.', '.khhhhhhhhhk.', '..khhhhhhhk..', '...khhhhhhk..', '...khhhhhk...', '...kkkkkkk...'],
  marker: ['.........kk..', '........khhk.', '.......khhhhk', '......kchhhk.', '.....kccchk..', '....khccck...', '...khhhck....', '..khhhhk.....', '..kshhk......', '..kssk.......', '.kcck........', '.kck.........', '..k..........'],
  sponge: ['.............', '.............', '.kkkkkkkkkkk.', 'kyyyyyyyyyyyk', 'kyoyyyoyyyyyk', 'kyyyyyyyyoyyk', 'kyyoyyyyyyyyk', 'kyyyyyoyyyoyk', 'kgggggggggggk', 'kgggggggggggk', '.kkkkkkkkkkk.', '.............', '.............'],
  sticker: ['kkkkkkkkkkkkk', 'ktttttttttttk', 'kpppppppppppk', 'kpllllllllppk', 'kpppppppppppk', 'kplllllllpppk', 'kpppppppppppk', 'kpllllllppppk', 'kpppppppppppk', 'kpppppppplllk', 'kpppppppplkk.', 'kppppppppkk..', 'kkkkkkkkkk...'],
  papers: ['..kkkkkkkk...', '..khhhhhhkk..', '..khhhhhhhhk.', '..khsssssshk.', '..khhhhhhhhk.', 'kkkkkkkhhhhk.', 'kyyyyykkkkkkk', 'kyyyyyyyyyyyk', 'kyyyyyyyyyyyk', 'kyyyyyyyyyyyk', 'kyyyyyyyyyyyk', 'koooooooooook', 'kkkkkkkkkkkkk'],
};
/** A tool's small picture for a button with its word; the marker and the sticker in the colour now taken. */
export const icon = (n: keyof typeof ICONS, ink: Ink = 'red', pad: Pad = 'yellow') => pixels(13, 13, (p) => sprite(p, 0, 0, ICONS[n], {
  k: P.ink, h: '#f4e6c8', s: P.steel, c: INK[ink].c, y: P.amber, o: P.copper, g: '#83a06a', p: PADS[pad].c, t: PADS[pad].top, l: PADS[pad].lo,
}));

// ---- the things drawn in Pixellab (./art) ----
const FILES = import.meta.glob('./art/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const arts = new Map<string, HTMLCanvasElement>();
export async function loadArt() {
  await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    arts.set(path.slice(6, -4), c);
  }));
}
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
export const TRAY: [string, string[]][] = [
  ['Знаки', ['ask', 'bang', 'yes', 'no']],
  ['Надписи', ['lies', 'motive', 'killer', 'alibi', 'clean', 'check']],
  ['Предметы', ['n1', 'n2', 'n3', 'knife', 'blood', 'skull', 'key', 'money', 'heart', 'clock', 'eye', 'print']],
];
const DIGITS = [['..kk.', '.kkk.', 'kkkk.', '..kk.', '..kk.', '..kk.', '..kk.', 'kkkkkk'], ['.kkkk.', 'kk..kk', '....kk', '...kk.', '..kk..', '.kk...', 'kk....', 'kkkkkk'], ['.kkkk.', 'kk..kk', '....kk', '..kkk.', '....kk', '....kk', 'kk..kk', '.kkkk.']];
/** A mark's picture, cut out of cream paper: it reads on the dark cork and on a photo alike. */
export function markArt(m: Mark) {
  const c = copy(arts.get(m.art!)!, 1), g = c.getContext('2d')!;
  if (m.digit) {
    g.fillStyle = P.ink;
    DIGITS[m.digit - 1].forEach((row, y) => [...row].forEach((q, x) => { if (q === 'k') g.fillRect(7 + x, 8 + y, 1, 1); }));
  }
  const d = g.getImageData(0, 0, c.width, c.height).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 0;
  g.fillStyle = P.bone;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
  return c;
}

/** What the tool will leave, w×h: a line of that thickness on what shows its colour best, or a scribble wiped that wide. */
export const sample = (w: number, h: number, t: number, ink: Ink | null) => pixels(w, h, (p) => {
  const y = Math.floor((h - t) / 2);
  p(0, 0, w, h, ink === 'red' || ink === 'black' ? '#efe6d2' : '#6b4d31');
  if (ink) { p(2, y, w - 4, t, INK[ink].c); if (t > 2) { p(1, y + 1, 1, t - 2, INK[ink].c); p(w - 2, y + 1, 1, t - 2, INK[ink].c); } return; }
  for (let i = 0; i < h; i++) for (let x = i % 4; x < w; x += 4) p(x, i, 2, 1, INK.white.c);
  p(0, y, w, t, '#6b4d31');
});

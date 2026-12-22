/**
 * The radio and the bubble, four ways, in warm neo-noir: indigo and wine for shadow, honey for light (the still is
 * graded the same way by grade.py). Each way paints itself on a layer behind the words and keeps moving a little while someone
 * speaks: a torn signal, lights behind a misted window, a swinging lamp, a thread that trembles.
 */
export type Px = (x: number, y: number, w: number, h: number, c: string) => void;
export type Way = '1' | '2' | '3' | '4';
export type Where = 'radio' | 'face' | 'eye';

export const U = 4;
/** Indigo to cream; then wine to honey; then the one red. */
export const P = {
  ink: '#15121f', night: '#201c33', dusk: '#2b2743', slate: '#4a4768', steel: '#837f9c', ash: '#aaa5b4', bone: '#f4e6c8',
  soot: '#35222e', rust: '#55303a', brown: '#8a4a3a', copper: '#bf6f48', amber: '#e0a050', glow: '#f7cb7c', red: '#a8383a', alarm: '#d9574a',
};
const noise = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const box = (p: Px, x: number, y: number, w: number, h: number, c: string) => { p(x + 1, y, w - 2, h, c); p(x, y + 1, w, h - 2, c); };

/** A canvas behind `n`, reaching `pad` art px past each of its edges; returns its repaint. */
export function layer(n: HTMLElement, pad: number, f: (p: Px, w: number, h: number, k: number, loud: boolean) => void) {
  const w = Math.round(n.offsetWidth / U), h = Math.ceil(n.offsetHeight / U);
  n.style.height = `${h * U}px`;
  const c = document.createElement('canvas');
  c.className = 'lay';
  c.width = w + 2 * pad; c.height = h + 2 * pad;
  c.style.cssText = `left:${-pad * U}px;top:${-pad * U}px;width:${c.width * U}px;height:${c.height * U}px`;
  n.prepend(c);
  const g = c.getContext('2d')!;
  g.translate(pad, pad);
  const p: Px = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  return (k: number, loud: boolean) => { g.clearRect(-pad, -pad, c.width, c.height); f(p, w, h, k, loud); };
}

/** The bubble's tail, to the radio at its left or down to the one who speaks. */
function tail(p: Px, w: Where, h: number, fill: string, ink: string) {
  if (w === 'radio') for (let i = 0; i < 6; i++) { p(-6 + i, 17 + i, 7 - i, 1, fill); p(-7 + i, 17 + i, 1, 1, ink); p(-6 + i, 16, 1, 1, ink); }
  if (w === 'face') for (let i = 0; i < 7; i++) { p(146, h - 1 + i, 7 - i, 1, fill); p(145, h - 1 + i, 1, 1, ink); p(153 - i, h - 1 + i, 1, 1, ink); }
}

/** 1: the signal breaks up — rows of the bubble slip sideways, more while the voice is on. */
const signal = (at: Where) => (p: Px, w: number, h: number, k: number, loud: boolean) => {
  tail(p, at, h, P.night, P.steel);
  for (let y = 0; y < h; y++) {
    const band = y >> 1, slip = noise(band, k) > (loud ? 0.86 : 0.975) ? Math.round((noise(band, k + 7) - 0.5) * 9) : 0;
    const a = Math.floor(noise(band, 3) * 2) + slip, b = Math.floor(noise(band, 4) * 3) - slip;
    p(a, y, w - a - b, 1, y % 3 === 2 ? '#1d192e' : P.night);
    p(a, y, slip ? 5 : 1, 1, slip ? P.ash : P.steel); p(w - b - (slip ? 7 : 1), y, slip ? 7 : 1, 1, slip ? P.ash : P.steel);
  }
  for (const y of [0, h - 1]) for (let x = 2; x < w - 3; x++) if (noise(x >> 2, y + 1) > 0.14) p(x, y, 1, 1, P.steel);
  if (loud) for (let i = 0; i < 9; i++) p(Math.floor(noise(i, k) * w), Math.floor(noise(k, i) * h), 2, 1, P.slate);
};

/** 2: a cafe window at the plate's far end — the street's lights soft behind the mist, drops running down it. */
const glass = (at: Where) => (p: Px, w: number, h: number, k: number) => {
  box(p, -1, -1, w + 2, h + 2, P.ink); box(p, 0, 0, w, h, P.night);
  tail(p, at, h, P.night, P.ink);
  const L = Math.min(58, w >> 1), x0 = w - L;
  const put = (x: number, y: number, c: string) => { if (x > x0 && x < w - 1 && y > 0 && y < h - 1 && noise(x, y) * 22 < x - x0) p(x, y, 1, 1, c); };
  for (let y = 1; y < h - 1; y++) for (let x = x0; x < w - 1; x++) put(x, y, y > h * 0.66 ? P.soot : P.dusk);
  const lights: [number, number, number, string, string][] = [[14, 0.3, 5, P.rust, P.brown], [27, 0.62, 7, P.brown, P.copper], [38, 0.24, 6, P.copper, P.amber], [50, 0.55, 5, '#2c4a50', '#3f706c'], [47, 0.86, 4, P.brown, P.copper], [21, 0.9, 4, P.rust, P.brown]];
  // A car goes by out there now and then.
  const car = (k * 1.2) % 220;
  lights.push([car, 0.72, 5, P.copper, P.amber], [car - 13, 0.72, 5, P.copper, P.amber]);
  for (const [lx, ly, r, edge, mid] of lights) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y;
    if (d <= r * r + 1 && lx + x > 13) put(Math.round(x0 + lx + x), Math.round(ly * h + y), d > (r - 1.6) ** 2 ? edge : mid);
  }
  for (let i = 0; i < 7; i++) {
    const x = x0 + 12 + Math.floor(noise(i, 1) * (L - 16)), y = (noise(i, 2) * h + k * (0.12 + noise(i, 3) * 0.25)) % (h + 8);
    for (let n = 0; n < 6; n++) put(x, Math.floor(y) - n, n ? P.slate : P.bone);
  }
};

/** 3: one lamp over the table; it swings, and everything past its cone is dark. */
const lamp = (at: Where, cord: number) => (p: Px, w: number, h: number, k: number) => {
  box(p, -1, -1, w + 2, h + 2, P.slate); box(p, 0, 0, w, h, P.ink);
  tail(p, at, h, P.ink, P.slate);
  const cx = Math.round(w / 2), sway = Math.sin(k * 0.09) * 7, dim = noise(k, 8) > 0.985;
  for (let y = 1; y < h - 1; y++) {
    for (const [s, c] of [[0.94, '#1c1626'], [0.8, '#281c2a'], [0.62, dim ? '#281c2a' : P.soot]] as [number, string][]) {
      const half = Math.min(w / 2 - 2, (w * 0.2 + y * w * 0.0062) * s), m = cx + sway * (0.4 + y / h);
      const a = Math.max(1, Math.round(m - half)), b = Math.min(w - 1, Math.round(m + half));
      if (b > a) p(a, y, b - a, 1, c);
    }
  }
  const lx = cx + Math.round(sway * 0.35);
  for (let y = -cord; y < -8; y++) { const x = Math.round(cx + (lx - cx) * ((y + cord) / cord)); p(x - 1, y, 3, 1, P.ink); p(x, y, 1, 1, P.steel); }
  p(lx - 2, -9, 5, 2, P.steel); p(lx - 6, -7, 13, 2, P.slate); p(lx - 10, -5, 21, 3, P.slate); p(lx - 10, -5, 21, 1, P.steel);
  p(lx - 6, -2, 13, 2, dim ? P.copper : P.glow); p(lx - 11, 0, 23, 1, dim ? P.brown : P.amber);
};

/** 4: a small dark plate; the thread does the pointing. */
const plate = (p: Px, w: number, h: number) => { box(p, -1, -1, w + 2, h + 2, P.ink); box(p, 0, 0, w, h, P.night); p(1, 0, w - 2, 1, P.slate); p(0, 1, 1, h - 2, P.red); };
export function pin(p: Px, x: number, y: number) { p(x - 1, y - 2, 4, 5, P.ink); p(x - 2, y - 1, 6, 3, P.ink); p(x - 1, y - 1, 4, 3, P.alarm); p(x, y - 1, 1, 1, P.bone); p(x, y + 2, 2, 1, P.red); }
/** The thread from (x0,y0) to (x1,y1), sagging, never quite still. */
export function thread(p: Px, x0: number, y0: number, x1: number, y1: number, k: number, loud: boolean) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), sag = Math.min(16, n * 0.12);
  for (let i = 0; i <= n; i++) {
    const t = i / n, hum = Math.sin(t * 9 + k * 1.3) * Math.sin(Math.PI * t) * (loud ? 1.3 : 0.45);
    const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag + hum);
    p(x, y + 1, 1, 1, P.ink); p(x, y, 1, 1, i % 5 ? P.alarm : P.red);
  }
}

export const talkSkin = (way: Way, at: Where) => way === '1' ? signal(at) : way === '2' ? glass(at) : way === '3' ? lamp(at, 14) : plate;

/** The case, 1: a steel mug by the address, still hot. */
export const mug = (p: Px, _w: number, _h: number, k: number) => {
  const x = 70, y = 13;
  for (let i = 0; i < 16; i++) {
    const s = (i * 1.2 + k * 0.22) % 19, dx = Math.sin(s * 0.45 + i) * (0.8 + s * 0.1);
    if (noise(i, 5) > s / 22) p(Math.round(x + 7 + dx), Math.round(y - 3 - s), s > 9 ? 2 : 1, 1, s > 11 ? P.slate : P.ash);
  }
  box(p, x - 1, y - 3, 17, 6, P.ink); box(p, x, y - 2, 15, 4, P.slate); p(x + 1, y - 2, 13, 1, P.steel);
  p(x, y + 2, 15, 19, P.ink); p(x + 1, y + 2, 13, 17, P.copper); p(x + 1, y + 2, 3, 17, P.amber); p(x + 11, y + 2, 3, 17, P.brown);
  p(x + 1, y + 8, 13, 5, P.dusk); p(x + 1, y + 8, 3, 5, P.slate); p(x + 6, y + 9, 3, 3, P.glow); p(x + 2, y + 19, 11, 1, P.brown);
};
export const caseSkin = (way: Way) => way === '1' ? mug : way === '2' ? glass('eye') : way === '3' ? lamp('eye', 40)
  : (p: Px, _w: number, h: number, k: number) => {
    // Three knots on one thread: what, where, and the one not tied yet.
    thread(p, 3, -14, 3, h - 14, k, false);
    pin(p, 3, 5); pin(p, 3, 16);
    const y = h - 9;
    p(0, y - 3, 8, 8, P.ink); p(2, y - 2, 4, 1, P.alarm); p(2, y + 3, 4, 1, P.alarm); p(1, y - 1, 1, 4, P.alarm); p(6, y - 1, 1, 4, P.alarm);
  };

/**
 * The radio: a worn black set with an amber screen. The face on it is redrawn in the lamp's six tones, so any
 * portrait belongs to the picture; rows of it slip as the signal does. Returns the canvas and its repaint.
 */
export function radioSet(face: HTMLCanvasElement) {
  const W = 78, H = 122, ramp = [P.night, P.rust, P.brown, P.copper, P.amber, P.glow];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.style.width = `${W * U}px`; c.style.height = `${H * U}px`;
  const g = c.getContext('2d')!;
  const p: Px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const src = face.getContext('2d')!.getImageData(0, 0, 64, 64).data;
  const tone = new Int8Array(64 * 64).fill(-1);
  for (let i = 0; i < tone.length; i++) {
    if (!src[i * 4 + 3]) continue;
    const l = (src[i * 4] * 0.35 + src[i * 4 + 1] * 0.5 + src[i * 4 + 2] * 0.15) / 255;
    // A hard light from above and the left: the far cheek and the neck go down a tone.
    const x = i % 64, y = i >> 6;
    tone[i] = Math.max(0, Math.min(5, Math.floor(l * 7.2) - (x > 37 ? 1 : 0) - (y > 50 ? 1 : 0)));
  }
  const paint = (k: number, loud: boolean) => {
    g.clearRect(0, 0, W, H);
    p(9, 0, 8, 26, P.ink); p(10, 1, 6, 25, P.dusk); p(11, 1, 1, 25, P.slate); p(10, 7, 6, 1, P.ink); p(10, 14, 6, 1, P.ink);
    p(43, 16, 18, 10, P.ink); for (let x = 44; x < 60; x += 2) p(x, 17, 1, 8, P.slate);
    p(65, 20, 7, 6, P.ink); p(66, 21, 5, 4, loud && k % 4 < 2 ? P.alarm : P.red);
    p(2, 25, W - 4, H, P.ink); p(0, 28, W, H, P.ink); p(3, 26, W - 6, H, P.dusk); p(1, 29, W - 2, H, P.dusk);
    p(4, 26, W - 8, 1, P.steel); p(1, 30, 1, 60, P.slate); p(W - 3, 30, 2, H, P.night);
    for (const [x, y, n] of [[4, 28, 5], [68, 101, 4], [3, 107, 3], [60, 27, 7]]) p(x, y, n, 1, P.steel);
    p(5, 31, 68, 68, P.ink); p(7, 33, 64, 64, P.soot);
    for (let y = 0; y < 64; y++) {
      const slip = noise(y >> 2, k) > (loud ? (k % 14 < 3 ? 0.72 : 0.95) : 0.99) ? Math.round((noise(y >> 2, k + 3) - 0.5) * 8) : 0;
      const line = y % 3 === 2 ? 1 : 0;
      for (let x = 0; x < 64; x++) {
        const t = tone[y * 64 + ((x + slip + 64) % 64)];
        if (t >= 0) p(7 + x, 33 + y, 1, 1, ramp[Math.max(0, t - line)]);
        else if (line) p(7 + x, 33 + y, 1, 1, P.night);
      }
    }
    if (loud) for (let i = 0; i < 16; i++) p(7 + Math.floor(noise(i, k) * 62), 33 + Math.floor(noise(k, i) * 64), 2, 1, i % 3 ? P.brown : P.amber);
    for (let y = 103; y < H; y += 4) p(12, y, 54, 2, P.ink);
  };
  return { c, paint };
}

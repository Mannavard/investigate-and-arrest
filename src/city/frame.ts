/**
 * The town's own plate, one for everything that lies over the picture: the map with the clock, the case, what is
 * said. A dark indigo set with a worn steel edge — the line breaks here and there and is brighter at the corners —
 * and, where it is about the case, the red thread down its left side. Still: nothing on it moves or flickers.
 */
export const P = {
  ink: '#15121f', night: '#201c33', dusk: '#2b2743', slate: '#4a4768', steel: '#837f9c', ash: '#aaa5b4', bone: '#f4e6c8',
  soot: '#35222e', rust: '#55303a', brown: '#8a4a3a', copper: '#bf6f48', amber: '#e0a050', glow: '#f7cb7c', red: '#a8383a', alarm: '#d9574a',
};
export type Px = (x: number, y: number, w: number, h: number, c: string) => void;
const noise = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/** One pixel of the plates' art, in screen px: 2 to 4 by the window's height. */
export const unit = () => Math.max(2, Math.min(4, Math.round(innerHeight / 270)));
const setUnit = () => document.documentElement.style.setProperty('--u', `${unit()}px`);
setUnit();
addEventListener('resize', setUnit);

export function pixels(w: number, h: number, f: (p: Px) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  f((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); });
  return c;
}

function plate(p: Px, w: number, h: number, thread: boolean) {
  p(1, 0, w - 2, h, P.ink); p(0, 1, w, h - 2, P.ink);
  p(2, 1, w - 4, h - 2, P.night); p(1, 2, w - 2, h - 4, P.night);
  // The edge: whole near the corners, worn through along the way.
  const worn = (i: number, n: number, side: number) => i > 9 && i < n - 10 && noise(i >> 2, side) > 0.86;
  for (let x = 2; x < w - 2; x++) {
    const c = x < 7 || x > w - 8 ? P.ash : P.steel;
    if (!worn(x, w, 1)) p(x, 1, 1, 1, c);
    if (!worn(x, w, 2)) p(x, h - 2, 1, 1, c === P.ash ? P.steel : P.slate);
  }
  for (let y = 2; y < h - 2; y++) {
    const c = y < 5 || y > h - 6 ? P.ash : P.steel;
    if (!worn(y, h, 4)) p(w - 2, y, 1, 1, c === P.ash ? P.steel : P.slate);
    if (!thread && !worn(y, h, 3)) p(1, y, 1, 1, c);
  }
  // The thread, twisted: a darker turn every few pixels, a knot where it is tied on.
  if (thread) {
    for (let y = 1; y < h - 1; y++) p(1, y, 1, 1, y % 5 ? P.alarm : P.red);
    p(0, 4, 3, 3, P.alarm); p(1, 4, 1, 1, P.bone); p(0, 6, 3, 1, P.red);
  }
}

const made = new Map<string, string>();
/** Paints the plate behind `el` and keeps it to the element's size. */
export function frame(el: HTMLElement, thread = false) {
  const paint = () => {
    const u = unit(), w = Math.round(el.offsetWidth / u), h = Math.round(el.offsetHeight / u);
    if (w < 12 || h < 12) return;
    const key = `${w}:${h}:${thread}`;
    let url = made.get(key);
    if (!url) {
      if (made.size > 60) made.clear();
      made.set(key, (url = pixels(w, h, (p) => plate(p, w, h, thread)).toDataURL()));
    }
    if (el.dataset.plate === key) return;
    el.dataset.plate = key;
    el.style.background = `url(${url}) 0 0 / 100% 100% no-repeat`;
  };
  el.style.imageRendering = 'pixelated';
  new ResizeObserver(paint).observe(el);
  paint();
  return paint;
}

/** The plate's tail, to the one who speaks at its left. */
export const tail = () => pixels(9, 13, (p) => {
  for (let i = 0; i < 7; i++) { p(1 + i, 6 - i, 8 - i, 1, P.night); p(1 + i, 6 + i, 8 - i, 1, P.night); p(i, 6 - i, 1, 1, P.steel); p(i, 6 + i, 1, 1, P.slate); }
});

/**
 * The radio: a worn set with an amber screen. The face on it goes into the lamp's six tones, so any portrait
 * belongs to the picture. Its red light is on while the voice is.
 */
export function radioSet(face: HTMLCanvasElement): HTMLCanvasElement {
  const N = 64, W = 78, H = 122, ramp = [P.night, P.rust, P.brown, P.copper, P.amber, P.glow];
  const small = document.createElement('canvas');
  small.width = small.height = N;
  const sg = small.getContext('2d')!;
  sg.imageSmoothingEnabled = face.width > N; // the 128 px bust, halved
  sg.drawImage(face, 0, 0, N, N);
  const src = sg.getImageData(0, 0, N, N).data;
  // The portrait's flat ground is not part of him.
  const isBg = (i: number) => !src[i + 3] || (src[i] === src[0] && src[i + 1] === src[1] && src[i + 2] === src[2]);
  const c = pixels(W, H, (p) => {
    p(9, 0, 8, 26, P.ink); p(10, 1, 6, 25, P.dusk); p(11, 1, 1, 25, P.slate); p(10, 7, 6, 1, P.ink); p(10, 14, 6, 1, P.ink);
    p(43, 16, 18, 10, P.ink); for (let x = 44; x < 60; x += 2) p(x, 17, 1, 8, P.slate);
    p(65, 20, 7, 6, P.ink); p(66, 21, 5, 4, P.alarm); p(67, 21, 2, 1, P.glow);
    p(2, 25, W - 4, H, P.ink); p(0, 28, W, H, P.ink); p(3, 26, W - 6, H, P.dusk); p(1, 29, W - 2, H, P.dusk);
    p(4, 26, W - 8, 1, P.steel); p(1, 30, 1, 60, P.slate); p(W - 3, 30, 2, H, P.night);
    for (const [x, y, n] of [[4, 28, 5], [68, 101, 4], [3, 107, 3], [60, 27, 7]]) p(x, y, n, 1, P.steel);
    p(5, 31, 68, 68, P.ink); p(7, 33, N, N, P.soot);
    for (let y = 0; y < N; y++) {
      const line = y % 3 === 2 ? 1 : 0;
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        if (isBg(i)) { if (line) p(7 + x, 33 + y, 1, 1, P.night); continue; }
        const l = (src[i] * 0.35 + src[i + 1] * 0.5 + src[i + 2] * 0.15) / 255;
        const t = Math.max(0, Math.min(5, Math.floor(l * 7.2) - (x > 37 ? 1 : 0) - (y > 50 ? 1 : 0)));
        p(7 + x, 33 + y, 1, 1, ramp[Math.max(0, t - line)]);
      }
    }
    for (let y = 103; y < H; y += 4) p(12, y, 54, 2, P.ink);
  });
  c.className = 'set';
  return c;
}

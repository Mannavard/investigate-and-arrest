/**
 * What lies over the town's picture — the clock and the map, the case, what is said — on one plate: a plain dark
 * indigo rectangle, a dark outline, one thin light line along its top.
 */
export const P = {
  ink: '#15121f', night: '#201c33', dusk: '#2b2743', slate: '#4a4768', steel: '#837f9c', ash: '#aaa5b4', bone: '#f4e6c8',
  soot: '#35222e', rust: '#55303a', brown: '#8a4a3a', copper: '#bf6f48', amber: '#e0a050', glow: '#f7cb7c', red: '#a8383a', alarm: '#d9574a',
};
export type Px = (x: number, y: number, w: number, h: number, c: string) => void;

/** One pixel of the plates' art, in screen px: 2 to 4 by the window's height. */
export const unit = () => Math.max(2, Math.min(4, Math.round(innerHeight / 270)));
/** `--keys`: the strip of keys under a window, whole art px high, with room for a key that is 44 screen px at any window. */
const setUnit = () => {
  const u = unit(), s = document.documentElement.style;
  s.setProperty('--u', `${u}px`);
  s.setProperty('--keys', `${Math.ceil(54 / u) * u}px`);
};
setUnit();
addEventListener('resize', setUnit);

export function pixels(w: number, h: number, f: (p: Px) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  f((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); });
  return c;
}

const redo: (() => void)[] = [];
const tell = () => { for (const f of redo) f(); };
addEventListener('resize', tell);
// The words take their real width once the font is in.
void document.fonts?.ready.then(tell);
/** Called when the size of a pixel changes, or the words' width. */
export const onSize = (f: () => void) => { redo.push(f); };

/** A canvas behind the words of `el`, reaching `pad` art px past its edges, painted by `f`. */
export function behind(el: HTMLElement, pad: number, f: (p: Px, w: number, h: number) => void) {
  el.querySelector(':scope > .art')?.remove();
  const u = unit(), w = Math.round(el.offsetWidth / u), h = Math.round(el.offsetHeight / u);
  if (w < 4 || h < 4) return;
  const c = pixels(w + 2 * pad, h + 2 * pad, (p) => f((x, y, ww, hh, col) => p(x + pad, y + pad, ww, hh, col), w, h));
  c.className = 'art';
  c.style.cssText = `position:absolute;z-index:-1;pointer-events:none;image-rendering:pixelated;left:${-pad * u}px;top:${-pad * u}px;width:${c.width * u}px;height:${c.height * u}px`;
  el.prepend(c);
}

const box = (p: Px, x: number, y: number, w: number, h: number, c: string) => { p(x + 1, y, w - 2, h, c); p(x, y + 1, w, h - 2, c); };
/** The plate; its outline lies one px outside. `tail`: where along the bottom it points down, at the man below. */
export function plate(p: Px, w: number, h: number, tail: number | null = null, { fill, edge } = { fill: P.night, edge: P.slate }) {
  box(p, -1, -1, w + 2, h + 2, P.ink);
  box(p, 0, 0, w, h, fill);
  p(1, 0, w - 2, 1, edge);
  if (tail !== null) for (let i = -6; i <= 6; i++) {
    const n = 6 - Math.abs(i);
    p(tail + i, h, 1, n + 1, P.ink);
    if (n) p(tail + i, h, 1, n, fill);
  }
}
/** A small raised piece with its own outline: a question's bar, a name. */
export const chip = (p: Px, w: number, h: number, c: string) => {
  p(0, -1, w, h + 2, P.ink); p(-1, 0, w + 2, h, P.ink);
  p(1, 0, w - 2, h, c); p(0, 1, w, h - 2, c);
};
/** The amber tab with the speaker's name, behind the words of `el`. */
export const nameTab = (el: HTMLElement) => behind(el, 2, (p, w, h) => { chip(p, w, h, P.amber); p(1, 0, w - 2, 1, P.glow); });
/** How tall the amber head of a main window is, art px. */
export const HEAD = 22;
/**
 * The game's own windows, the pause menu and the controls: the same plate, but with a whole amber head, as no
 * window of the town has. Put in the middle of the screen on whole px, or the outline comes out uneven.
 */
export function mainPlate(el: HTMLElement) {
  if (!el.offsetWidth) return;
  const u = unit();
  el.style.width = el.style.height = '';
  el.style.width = `${Math.ceil(el.offsetWidth / u) * u}px`;
  el.style.height = `${Math.ceil(el.offsetHeight / u) * u}px`;
  el.style.left = `${Math.round((innerWidth - el.offsetWidth) / 2)}px`;
  el.style.top = `${Math.round((innerHeight - el.offsetHeight) / 2)}px`;
  behind(el, 2, (p, w, h) => {
    p(-1, -2, w + 2, h + 4, P.ink); p(-2, -1, w + 4, h + 2, P.ink);
    box(p, 0, 0, w, h, P.night);
    box(p, 0, 0, w, HEAD, P.amber); p(0, HEAD - 2, w, 2, P.amber);
    p(1, 0, w - 2, 1, P.glow); p(0, HEAD - 2, w, 1, P.copper); p(0, HEAD - 1, w, 1, P.ink);
  });
}
/** How many of the screen's own px a face `w` art px wide takes: Windows' scaling (125%, 150%) counts too. */
export const facePx = (w = 64) => Math.round(w * unit() * (window.devicePixelRatio || 1));
/**
 * A face at the very size the screen shows it, every one of its own px kept: whole ones stay hard, the rest are
 * softened evenly (three times over with hard edges, then down with soft ones). Never halved first: the features go.
 */
export function faceToScreen(face: HTMLCanvasElement, w = 64): HTMLCanvasElement {
  const W = face.width, H = face.height, n = facePx(w), m = Math.round((n * H) / W);
  const out = document.createElement('canvas'), g = out.getContext('2d')!;
  out.width = n; out.height = m;
  out.style.cssText = `width:calc(var(--u) * ${w});height:calc(var(--u) * ${(w * H) / W})`;
  if (n % W === 0) { g.imageSmoothingEnabled = false; g.drawImage(face, 0, 0, n, m); return out; }
  const big = document.createElement('canvas'), k = Math.max(3, Math.ceil(n / W));
  big.width = W * k; big.height = H * k;
  const b = big.getContext('2d')!;
  b.imageSmoothingEnabled = false;
  b.drawImage(face, 0, 0, big.width, big.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(big, 0, 0, n, m);
  return out;
}

/** Rows of a drawing: each letter a colour, a dot nothing. */
export function sprite(p: Px, x: number, y: number, rows: string[], c: Record<string, string>) {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') p(x + i, y + j, 1, 1, c[r[i]]); });
}
const WAY = [
  '........rrr..',
  '.......rrrrr.',
  '.......rrbrr.',
  '.......rrrrr.',
  '........rrr..',
  '.kk......r...',
  '.kk..........',
  '...k.....k...',
  '....k.k.k....',
];
/** The key that lays the way: a raised amber button, a pin at the end of a dotted track. `on`: pushed in, lit. */
export function wayButton(on: boolean): HTMLCanvasElement {
  const W = 21, H = 18, d = on ? 2 : 0;
  return pixels(W, H, (p) => {
    p(1, d, W - 2, H - d, P.ink); p(0, d + 1, W, H - 2 - d, P.ink);
    p(1, d + 1, W - 2, H - 2 - d, on ? P.copper : P.brown);
    p(1, d + 1, W - 2, 13, on ? P.bone : P.amber);
    p(1, d + 1, W - 2, 1, on ? '#fff8e6' : P.glow); p(1, d + 1, 1, 13, on ? '#fff8e6' : P.glow);
    sprite(p, 4, d + 3, WAY, { r: P.red, b: P.bone, k: P.ink });
  });
}

/** Keeps a plate behind `el`. */
export function onPlate(el: HTMLElement) {
  const draw = () => behind(el, 1, (p, w, h) => plate(p, w, h));
  onSize(draw);
  new ResizeObserver(draw).observe(el);
  draw();
  return draw;
}

/**
 * The radio: a worn set with an amber screen. The face on it goes into the lamp's six tones, so any portrait
 * belongs to the picture. Its red light is on while the voice is.
 * No face: nobody is on the line yet, the screen is empty and the light is out.
 */
export function radioSet(face: HTMLCanvasElement | null): HTMLCanvasElement {
  const N = 64, W = 78, H = 122, ramp = [P.night, P.rust, P.brown, P.copper, P.amber, P.glow];
  const small = document.createElement('canvas');
  small.width = small.height = N;
  const sg = small.getContext('2d')!;
  sg.imageSmoothingEnabled = !!face && face.width > N; // the 128 px bust, halved
  if (face) sg.drawImage(face, 0, 0, N, N);
  const src = sg.getImageData(0, 0, N, N).data;
  // The portrait's flat ground is not part of him.
  const isBg = (i: number) => !src[i + 3] || (src[i] === src[0] && src[i + 1] === src[1] && src[i + 2] === src[2]);
  const lumAt = (i: number) => (src[i] * 0.35 + src[i + 1] * 0.5 + src[i + 2] * 0.15) / 255;
  // Exposed for the face, as a camera would: dark skin is lifted off the lamp's two lowest tones, where the
  // features sink into the ground. A face already light enough is left as it is.
  const skin: number[] = [];
  for (let y = 22; y < 42; y++) for (let x = 25; x < 39; x++) { const i = (y * N + x) * 4; if (!isBg(i)) skin.push(lumAt(i)); }
  const mid = skin.sort((a, b) => a - b)[skin.length >> 1] ?? 1;
  const lift = Math.min(1, Math.log(0.52) / Math.log(Math.min(0.99, Math.max(0.05, mid))));
  // Lifted, the features lie closer together than the tones do: spread them about the skin (the head only, not the coat).
  const gain = 1 + (1 - lift) * 2.6;
  const c = pixels(W, H, (p) => {
    p(9, 0, 8, 26, P.ink); p(10, 1, 6, 25, P.dusk); p(11, 1, 1, 25, P.slate); p(10, 7, 6, 1, P.ink); p(10, 14, 6, 1, P.ink);
    p(43, 16, 18, 10, P.ink); for (let x = 44; x < 60; x += 2) p(x, 17, 1, 8, P.slate);
    p(65, 20, 7, 6, P.ink); p(66, 21, 5, 4, face ? P.alarm : P.rust); if (face) p(67, 21, 2, 1, P.glow);
    p(2, 25, W - 4, H, P.ink); p(0, 28, W, H, P.ink); p(3, 26, W - 6, H, P.dusk); p(1, 29, W - 2, H, P.dusk);
    p(4, 26, W - 8, 1, P.steel); p(1, 30, 1, 60, P.slate); p(W - 3, 30, 2, H, P.night);
    for (const [x, y, n] of [[4, 28, 5], [68, 101, 4], [3, 107, 3], [60, 27, 7]]) p(x, y, n, 1, P.steel);
    p(5, 31, 68, 68, P.ink); p(7, 33, N, N, P.soot);
    for (let y = 0; y < N; y++) {
      const line = y % 3 === 2 ? 1 : 0;
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        if (isBg(i)) { if (line) p(7 + x, 33 + y, 1, 1, P.night); continue; }
        const l = lift < 1 && y < 47 ? 0.52 + (lumAt(i) ** lift - 0.52) * gain : lumAt(i);
        const t = Math.max(0, Math.min(5, Math.floor(l * 7.2) - (x > 37 ? 1 : 0) - (y > 50 ? 1 : 0)));
        p(7 + x, 33 + y, 1, 1, ramp[Math.max(0, t - line)]);
      }
    }
    for (let y = 103; y < H; y += 4) p(12, y, 54, 2, P.ink);
  });
  c.className = 'set';
  return c;
}

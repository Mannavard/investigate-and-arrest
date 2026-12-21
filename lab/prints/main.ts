/**
 * Lab: ten ways to draw a latent fingerprint under the scanner's lens, each on a dark metal handle and on
 * a light ceramic rim, at the close-up's own scale — to choose one by eye.
 */
import doorUrl from '../../src/city/closeup/door.png';
import basinUrl from '../../src/city/closeup/basin.png';

type Pattern = 'loop' | 'whorl' | 'arch';
interface Opt {
  pattern: Pattern;
  /** Cells per art px: 1 — the picture's own pixels; 2 — half pixels; 0 — smooth, screen px. */
  res: number;
  /** Half-size of the contact oval, art px. */
  rx: number; ry: number;
  tilt: number;
  /** Ridge period, art px, and the share of it that is ridge. */
  period: number; duty: number;
  color: string;
  /** Noise bending the ridges: breaks, forks, endings. */
  warp?: number;
  /** Powder: ridges as loose grains, this dense. */
  grain?: number;
  /** Dark ridges on a glowing patch. */
  negative?: boolean;
  /** Dragged sideways: smeared along u. */
  drag?: number;
  /** Only part of the finger touched: cut at this v (art px) and below. */
  cut?: number;
  /** Ragged rim of the contact. */
  rim?: number;
  glow?: number;
}

const V: { name: string; note: string; z: number; prints: (Opt & { x: number; y: number })[] }[] = [];
const base = (o: Partial<Opt>): Opt => ({ pattern: 'loop', res: 1, rx: 5, ry: 6.5, tilt: 0.3, period: 3, duty: 0.5, color: '#efeaff', warp: 0, rim: 0.25, glow: 0.35, ...o });
const one = (o: Partial<Opt>) => [{ ...base(o), x: 0, y: 0 }];

V.push({ name: '1 · Без лупы, пиксели картинки', note: 'Палец ~11×13 px: три-четыре линии, скорее значок отпечатка.', z: 1, prints: one({ pattern: 'loop' }) });
V.push({ name: '2 · Без лупы, полупиксели', note: 'Линии вдвое тоньше пикселей картинки: узор есть, но мелкий.', z: 1, prints: one({ pattern: 'whorl', res: 2, warp: 0.5 }) });
V.push({ name: '3 · Лупа ×2, петля', note: 'Линза увеличивает вдвое; линии пальца — пикселями обычного размера.', z: 2, prints: one({ pattern: 'loop', warp: 0.4 }) });
V.push({ name: '4 · Лупа ×3, петля с разрывами', note: 'Линии обрываются и расходятся, как у настоящего пальца.', z: 3, prints: one({ pattern: 'loop', warp: 0.8 }) });
V.push({ name: '5 · Лупа ×3, завиток, зерно порошка', note: 'Линии из крупинок, плотность неровная — как кисточкой.', z: 3, prints: one({ pattern: 'whorl', grain: 0.85, warp: 0.5 }) });
V.push({ name: '6 · Лупа ×3, дуга, неполный', note: 'Ручка круглая: касание срезано краем, видна часть пальца.', z: 3, prints: one({ pattern: 'arch', cut: 1.5, warp: 0.5, rim: 0.4 }) });
V.push({ name: '7 · Лупа ×3, хватка', note: 'Ручку берут рукой: ряд кончиков пальцев, каждый неполный.', z: 3, prints: [-7.5, 0, 7.5].map((dx, i) => ({ ...base({ pattern: i === 1 ? 'whorl' : 'loop', rx: 3.6, ry: 4.8, tilt: 0.25, cut: 2 - (i % 2), rim: 0.4, warp: 0.5 }), x: dx, y: -dx * 0.18 })) });
V.push({ name: '8 · Лупа ×3, смазан', note: 'Палец скользнул: начало читается, хвост размазан.', z: 3, prints: one({ pattern: 'loop', drag: 6, tilt: 0.1, warp: 0.4 }) });
V.push({ name: '9 · Лупа ×3, тёмный узор на светящемся пятне', note: 'Флуоресцентный порошок светится, линии тёмные.', z: 3, prints: one({ pattern: 'loop', negative: true, warp: 0.5, glow: 0.2 }) });
V.push({ name: '10 · Лупа ×3, гладкий, как фото', note: 'Мягкие линии экранного разрешения. Реалистичнее всех, но уже не пиксель-арт.', z: 3, prints: one({ pattern: 'loop', res: 0, period: 7, warp: 0.5 }) });

// ---- noise -------------------------------------------------------------------------------------------

const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const sm = (t: number) => t * t * (3 - 2 * t);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return (a + (b - a) * sm(xf)) + ((c + (d - c) * sm(xf)) - (a + (b - a) * sm(xf))) * sm(yf);
}
const smooth = (a: number, b: number, t: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/** The ridge "height" at (u, v) of the finger's own frame (art px, core near 0,0): lines are its level sets. */
function phase(p: Pattern, u: number, v: number) {
  if (p === 'arch') return -v + 2.6 * Math.exp(-(u * u) / 16);
  if (p === 'whorl') return Math.hypot(u, (v - 0.3) * 1.15);
  // A loop: nested hairpins round the core, their legs running down and bending off to one side.
  if (v < 0) return Math.hypot(u, v * 1.15);
  return Math.abs(u - 0.35 * v - 0.06 * v * v);
}

/**
 * One print onto `g` with its middle at screen (cx, cy). U — screen px per art px of the finger's shape
 * (the lens's magnification in it); px — the size of one drawn pixel. Ridges are drawn as pixel artists
 * draw contours: a 1-px line where the ridge height crosses a step, `o.period` pixels apart — continuous
 * curves, no checkerboard. Smooth (res 0): soft lines at screen resolution.
 */
function drawPrint(g: CanvasRenderingContext2D, cx: number, cy: number, U: number, o: Opt, seed: number, px = U) {
  const cell = o.res === 0 ? 1 : px / o.res;
  const P = (o.period * cell) / U; // the step, in the finger's art px
  const R = Math.max(o.rx, o.ry) + 1 + (o.drag ?? 0);
  const n = Math.ceil((R * U) / cell);
  const ct = Math.cos(o.tilt), st = Math.sin(o.tilt);
  if (o.glow) {
    const r = (o.ry + 3) * U;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, `rgba(170,150,255,${o.glow})`); gr.addColorStop(1, 'rgba(170,150,255,0)');
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  const N = n * 2 + 2;
  const ph = new Float32Array(N * N), m = new Float32Array(N * N);
  if (o.negative) {
    // The powder lit the whole contact; the ridges cross it dark.
    g.fillStyle = 'rgba(205,240,150,0.7)';
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const du = ((i - n) * cell) / U, dv = ((j - n) * cell) / U;
      const u = du * ct + dv * st, v = -du * st + dv * ct;
      const e = (u / o.rx) ** 2 + (v / o.ry) ** 2;
      if (e > 1 + (noise(u, v, seed) - 0.5) * 0.4) continue;
      g.globalAlpha = 0.85 - e * 0.4;
      g.fillRect(Math.round(cx + (i - n) * cell), Math.round(cy + (j - n) * cell), Math.ceil(cell), Math.ceil(cell));
    }
    g.globalAlpha = 1;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const du = ((i - n) * cell) / U, dv = ((j - n) * cell) / U;
    let u = du * ct + dv * st;
    const v = -du * st + dv * ct;
    let fade = 1;
    if (o.drag && u > 0) { const k = Math.min(1, u / o.drag); fade = 1 - k * 0.8; u = u * (1 - k * 0.8); }
    const e = (u / o.rx) ** 2 + (v / o.ry) ** 2;
    const edge = 1 + (noise(u * 0.9, v * 0.9, seed + 3) - 0.5) * 2 * (o.rim ?? 0);
    let inside = e <= edge ? 1 - Math.min(1, e) * 0.45 : 0;
    if (o.cut !== undefined && v > o.cut + (noise(u, 0, seed) - 0.5) * 2) inside = 0;
    let h = phase(o.pattern, u, v) + (o.warp ?? 0) * (noise(u * 0.7, v * 0.7, seed + 7) - 0.5) * 2;
    if (o.drag && u > 0) h += noise(u * 2, v * 0.3, seed) * 0.4;
    ph[j * N + i] = h / P;
    m[j * N + i] = inside * fade;
  }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const k = j * N + i;
    const a0 = m[k];
    if (!a0) continue;
    const u = ((i - n) * cell) / U, v = ((j - n) * cell) / U;
    let a: number;
    if (o.res === 0) {
      // Soft: how near the nearest line.
      const f = ph[k] - Math.floor(ph[k]);
      a = Math.max(0, 1 - Math.abs(f - 0.5) * 2 / 0.45);
    } else {
      const f = Math.floor(ph[k]);
      a = f !== Math.floor(ph[k + 1]) || f !== Math.floor(ph[k + N]) ? 1 : 0;
    }
    if (!a) continue;
    // Breaks: whole stretches of a ridge missing, more toward the rim — ridge endings, not speckle.
    if (noise(u * 1.6, v * 1.6, seed + 11) < 0.09 + (1 - a0) * 0.35) continue;
    if (o.grain !== undefined && h2(i, j, seed) > o.grain * (0.55 + noise(u * 0.6, v * 0.6, seed + 9) * 0.9)) continue;
    g.globalAlpha = a * a0;
    g.fillStyle = o.negative ? '#160c28' : o.color;
    g.fillRect(Math.round(cx + (i - n) * cell), Math.round(cy + (j - n) * cell), Math.ceil(cell), Math.ceil(cell));
  }
  g.globalAlpha = 1;
}

// ---- the panels --------------------------------------------------------------------------------------

const load = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
const S = 4;
const BIG = new URLSearchParams(location.search).has('big');
/** All ten on one screen: the lenses only, at their own size, numbered. */
const SHEET = new URLSearchParams(location.search).has('sheet');
/** Crop of each picture (art px) and where the print sits on it. */
const SCENES = [
  { url: doorUrl, crop: [44, 92, 120, 74], at: [96, 127], name: 'ручка двери' },
  { url: basinUrl, crop: [56, 76, 120, 74], at: [116, 120], name: 'край раковины' },
];

async function main() {
  const imgs = await Promise.all(SCENES.map((s) => load(s.url)));
  const grid = document.getElementById('grid')!;
  V.forEach((variant, vi) => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.innerHTML = SHEET ? `<h2>${variant.name.split(' · ')[0]}</h2>` : `<h2>${variant.name}</h2><p>${variant.note}</p>`;
    const row = document.createElement('div');
    row.style.display = 'flex'; row.style.gap = '10px'; if (SHEET) row.style.flexDirection = 'column';
    SCENES.forEach((sc, si) => {
      const [x0, y0, w, h] = sc.crop;
      const cv = document.createElement('canvas');
      cv.width = w * S; cv.height = h * S;
      const g = cv.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(imgs[si], x0, y0, w, h, 0, 0, w * S, h * S);
      // The scanner's lens over the print, the picture dark round it, as in the game; z > 1: it magnifies.
      const lx = (sc.at[0] - x0) * S, ly = (sc.at[1] - y0) * S, LR = 30 * S;
      g.fillStyle = 'rgba(6,3,20,0.72)';
      g.beginPath(); g.rect(0, 0, cv.width, cv.height); g.arc(lx, ly, LR, 0, Math.PI * 2, true); g.fill('evenodd');
      g.save();
      g.beginPath(); g.arc(lx, ly, LR, 0, Math.PI * 2); g.clip();
      if (variant.z > 1) {
        g.save(); g.translate(lx, ly); g.scale(S * variant.z, S * variant.z); g.translate(-sc.at[0], -sc.at[1]); g.drawImage(imgs[si], 0, 0); g.restore();
      }
      const gr = g.createRadialGradient(lx, ly, 0, lx, ly, LR);
      gr.addColorStop(0, 'rgba(70,40,190,0.30)'); gr.addColorStop(0.8, 'rgba(50,25,150,0.42)'); gr.addColorStop(1, 'rgba(20,10,60,0.6)');
      g.fillStyle = gr; g.fillRect(lx - LR, ly - LR, LR * 2, LR * 2);
      const U = S * variant.z;
      variant.prints.forEach((p, pi) => drawPrint(g, lx + p.x * U, ly + p.y * U, U, p, vi * 31 + pi * 7 + si * 3 + 1, S));
      g.restore();
      g.strokeStyle = 'rgba(190,170,255,0.8)'; g.lineWidth = S / 2; g.beginPath(); g.arc(lx, ly, LR, 0, Math.PI * 2); g.stroke();
      if (SHEET) {
        const side = LR * 2 + 8;
        const c2 = document.createElement('canvas');
        c2.width = side; c2.height = side;
        c2.getContext('2d')!.drawImage(cv, lx - side / 2, ly - side / 2, side, side, 0, 0, side, side);
        row.append(c2);
      } else if (BIG) {
        // Only the lens, twice as large on screen: to judge the ridges, not the room.
        const c2 = document.createElement('canvas');
        const side = LR * 2 + 8;
        c2.width = side; c2.height = side;
        c2.getContext('2d')!.drawImage(cv, lx - side / 2, ly - side / 2, side, side, 0, 0, side, side);
        c2.style.width = `${side * 2}px`; c2.style.imageRendering = 'pixelated';
        row.append(c2);
      } else row.append(cv);
    });
    cell.append(row);
    grid.append(cell);
  });
}
main();

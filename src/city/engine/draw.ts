/** Engine: what every painter of the town starts from — a canvas, a rectangle on whole px, a fixed scatter, colours. */

export type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** The same number for the same place every time. */
export const hash = (x: number, y: number, s = 0) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);

export const rect = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

/** «#rrggbb» as «r,g,b», for rgba(). */
export const hexRgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

/** Between two colours. */
export const mix = (a: string, b: string, k: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

/** A soft round light. */
export type Glow = (g: Ctx, x: number, y: number, r: number, rgb: string, a: number) => void;
export const glow: Glow = (g, x, y, r, rgb, a) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

/** One headlight's beam: a sector from the lamp along `a`, `r` long, half as wide as `half`. */
export function beam(g: Ctx, x: number, y: number, a: number, r: number, half: number, k: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,240,200,${k})`);
  gr.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, r, a - half, a + half);
  g.closePath();
  g.fill();
}
/** A car's two, `nose` px ahead of its middle. */
export function headlights(g: Ctx, c: { x: number; y: number; a: number }, nose: number, r: number, half: number, k: number) {
  const ux = Math.cos(c.a), uy = Math.sin(c.a);
  for (const side of [-7, 7]) beam(g, c.x + ux * nose - uy * side, c.y + uy * nose + ux * side, c.a, r, half, k);
}

/** A canvas made to the size wanted, the same one kept while it fits; cleared. */
export function sized(had: [HTMLCanvasElement, Ctx] | null, w: number, h: number): [HTMLCanvasElement, Ctx] {
  if (!had) return canvas(w, h);
  had[0].width = w;
  had[0].height = h;
  had[1].imageSmoothingEnabled = false;
  return had;
}

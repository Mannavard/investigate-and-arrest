/**
 * The marker's ink. The cork and every paper on it have a layer of their own, so a line drawn across a photo
 * and the cork is parted between them: what is on the photo goes with it when it is moved or put away.
 */
export interface Surface {
  key: string;
  canvas: HTMLCanvasElement;
  /** What it lies on, its tilt in radians, and one px of ink in screen px. */
  el: HTMLElement; tilt: number; cell: number;
}
/** What a layer was like where it was touched. */
export type Snap = Map<Surface, { x: number; y: number; d: ImageData }>;

/** The middle, the size and the turn of a surface, in the board's own px (however near it is looked at). */
function frameOf(s: Surface) {
  const w = s.el.offsetWidth, h = s.el.offsetHeight, top = s.key === 'cork';
  return { s, cx: (top ? 0 : s.el.offsetLeft) + w / 2, cy: (top ? 0 : s.el.offsetTop) + h / 2, w, h, c: Math.cos(s.tilt), n: Math.sin(s.tilt) };
}
type Frame = ReturnType<typeof frameOf>;
const inside = (f: Frame, x: number, y: number) => {
  const dx = x - f.cx, dy = y - f.cy;
  return Math.abs(dx * f.c + dy * f.n) <= f.w / 2 && Math.abs(dy * f.c - dx * f.n) <= f.h / 2;
};

/** Gives a layer the size of what it lies on; what is drawn stays. */
export function fitLayer(s: Surface) {
  const w = Math.max(1, Math.ceil(s.el.offsetWidth / s.cell)), h = Math.max(1, Math.ceil(s.el.offsetHeight / s.cell));
  const c = s.canvas;
  if (c.width < w || c.height < h) {
    const old = document.createElement('canvas');
    old.width = c.width; old.height = c.height;
    old.getContext('2d')!.drawImage(c, 0, 0);
    c.width = Math.max(w, old.width); c.height = Math.max(h, old.height);
    c.getContext('2d')!.drawImage(old, 0, 0);
  }
  c.style.width = `${c.width * s.cell}px`;
  c.style.height = `${c.height * s.cell}px`;
}

/**
 * One stroke, from the press to the release. `surfaces`: from the lowest up. `colour` null: the sponge.
 * Points are in the board's px. `end` gives every layer it touched as it was, for the way back.
 */
export class Stroke {
  private old = new Map<Surface, { c: HTMLCanvasElement; x0: number; y0: number; x1: number; y1: number }>();
  private frames: Frame[];
  private last: { x: number; y: number } | null = null;
  constructor(surfaces: Surface[], private colour: string | null, private r: number) { this.frames = surfaces.map(frameOf); }

  to(x: number, y: number) {
    const a = this.last ?? { x, y }, d = Math.hypot(x - a.x, y - a.y), n = Math.max(1, Math.ceil(d / Math.max(1, this.r / 2)));
    for (let i = this.last ? 1 : n; i <= n; i++) this.dab(a.x + ((x - a.x) * i) / n, a.y + ((y - a.y) * i) / n);
    this.last = { x, y };
  }

  end(): Snap {
    return new Map([...this.old].map(([s, o]) => [s, { x: o.x0, y: o.y0, d: o.c.getContext('2d')!.getImageData(o.x0, o.y0, o.x1 - o.x0 + 1, o.y1 - o.y0 + 1) }]));
  }

  private dab(x: number, y: number) {
    this.frames.forEach((f, i) => {
      const { s } = f, reach = Math.hypot(f.w, f.h) / 2 + this.r;
      if (Math.hypot(x - f.cx, y - f.cy) > reach) return;
      const above = this.frames.slice(i + 1).filter((o) => Math.hypot(x - o.cx, y - o.cy) <= Math.hypot(o.w, o.h) / 2 + this.r);
      const dx = x - f.cx, dy = y - f.cy;
      const lx = (dx * f.c + dy * f.n + f.w / 2) / s.cell, ly = (dy * f.c - dx * f.n + f.h / 2) / s.cell, r = this.r / s.cell;
      const g = s.canvas.getContext('2d')!;
      const W = Math.min(s.canvas.width, Math.ceil(f.w / s.cell)), H = Math.min(s.canvas.height, Math.ceil(f.h / s.cell));
      for (let py = Math.max(0, Math.floor(ly - r)); py <= Math.min(H - 1, ly + r); py++) {
        for (let px = Math.max(0, Math.floor(lx - r)); px <= Math.min(W - 1, lx + r); px++) {
          if ((px + 0.5 - lx) ** 2 + (py + 0.5 - ly) ** 2 > r * r) continue;
          if (above.length) {
            const ux = (px + 0.5) * s.cell - f.w / 2, uy = (py + 0.5) * s.cell - f.h / 2;
            const sx = f.cx + ux * f.c - uy * f.n, sy = f.cy + ux * f.n + uy * f.c;
            if (above.some((o) => inside(o, sx, sy))) continue;
          }
          let o = this.old.get(s);
          if (!o) {
            const c = document.createElement('canvas');
            c.width = s.canvas.width; c.height = s.canvas.height;
            c.getContext('2d')!.drawImage(s.canvas, 0, 0);
            this.old.set(s, o = { c, x0: px, y0: py, x1: px, y1: py });
          }
          o.x0 = Math.min(o.x0, px); o.y0 = Math.min(o.y0, py); o.x1 = Math.max(o.x1, px); o.y1 = Math.max(o.y1, py);
          if (this.colour) { g.fillStyle = this.colour; g.fillRect(px, py, 1, 1); } else g.clearRect(px, py, 1, 1);
        }
      }
    });
  }
}
/** Puts the layers back as they were. */
export function restore(snap: Snap) {
  for (const [s, { x, y, d }] of snap) s.canvas.getContext('2d')!.putImageData(d, x, y);
}

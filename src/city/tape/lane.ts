/** The line of those who passed: a wave while they are many, their faces one by one once they are few. */
import { P } from '../frame';
import type { Pass } from './passes';

/** One on the line that can be pointed at: where he stands and how wide he is. */
export interface Mark { x: number; w: number; r: Pass }
export interface Lane {
  /** The line's own size, and the game's unit in px. */
  w: number; h: number; n: number;
  from: number; till: number;
  /** Those of the piece who are still to be thought about, in time's order. */
  rows: Pass[];
  /** Taken on this camera (or followed): his picture. */
  face(r: Pass): HTMLCanvasElement | null;
  /** The frame round him, if there is one. */
  frame(r: Pass): string | null;
  dark: HTMLCanvasElement;
}

export function drawLane(l: CanvasRenderingContext2D, o: Lane): Mark[] {
  const { w, h, n } = o, X = (t: number) => ((t - o.from) / (o.till - o.from)) * w;
  /** Few enough to be shown one by one. */
  const one = o.rows.length <= w / (10 * n), marks: Mark[] = [];
  if (!one) wave(l, o, o.rows.filter((r) => !o.face(r)), X);
  // Side by side where there is room, half over one another where there is not: each can still be pointed at.
  const shown = one ? o.rows : o.rows.filter((r) => o.face(r)), f = 12 * n, gap = Math.min(5 * n, (w - f) / Math.max(1, shown.length - 1));
  const at = shown.map((r) => X(r.t));
  at.forEach((x, i) => { at[i] = Math.max(x, i ? at[i - 1] + gap : f / 2); });
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], i < at.length - 1 ? at[i + 1] - gap : w - f / 2);
  const put = (r: Pass, x: number) => {
    const L = Math.round(x - f / 2), T = Math.round((h - f) / 2), c = o.frame(r);
    l.fillStyle = P.ink; l.fillRect(L - 1, T, f + 2, f);
    l.imageSmoothingEnabled = true; l.imageSmoothingQuality = 'high';
    l.drawImage(o.face(r) ?? o.dark, L, T, f, f);
    if (c) { l.strokeStyle = c; l.lineWidth = n; l.strokeRect(L + n / 2, T + n / 2, f - n, f - n); }
  };
  shown.forEach((r, i) => { put(r, at[i]); marks.push({ x: at[i], w: f, r }); });
  shown.forEach((r, i) => { if (o.frame(r)) put(r, at[i]); });
  return marks;
}

/** How busy the street was: a hill where many went by. */
function wave(l: CanvasRenderingContext2D, o: Lane, rows: Pass[], X: (t: number) => number) {
  const { w, h, n } = o, S = 5 * n, xs = rows.map((r) => X(r.t)), hill: number[] = [];
  for (let x = 0; x < w; x += n) hill.push(xs.reduce((a, q) => a + Math.exp(-(((q - x) / S) ** 2)), 0));
  const top = Math.max(3, ...hill);
  hill.forEach((v, i) => {
    const y = h - n - Math.round((v / top) * (h - 3 * n) / n) * n;
    l.fillStyle = P.dusk; l.fillRect(i * n, y, n, h - y);
    l.fillStyle = P.steel; l.fillRect(i * n, y, n, n);
  });
}

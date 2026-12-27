/** Lab: takes on the line of those who passed. The first one (numbers) is drawn in main.ts; here are the quieter ones. */
import { P } from '../../src/city/frame';
import { hhmm } from '../../src/city/words';
import type { Pass } from './passes';

export const LOOKS = ['Числа', 'Толпа', 'Волна', 'Только лица', 'Одна линия'] as const;
export const CROWD = 1, WAVE = 2, FACES = 3, SINGLE = 4;

/** One on the line that can be pointed at: where he stands and how wide he is. */
export interface Mark { x: number; w: number; r: Pass }
export interface Lane {
  /** The line's own size, and the game's unit in px. */
  w: number; h: number; n: number;
  from: number; till: number;
  /** Those of the piece who are still to be thought about, in time's order. */
  rows: Pass[];
  /** Taken on this camera (or searched for): his picture. */
  face(r: Pass): HTMLCanvasElement | null;
  /** The frame round him, if there is one. */
  frame(r: Pass): string | null;
  dark: HTMLCanvasElement;
}

/** Few enough to be shown one by one. */
export const few = (o: Lane) => o.rows.length <= o.w / (10 * o.n);

export function drawLane(look: number, l: CanvasRenderingContext2D, o: Lane): Mark[] {
  const { w, h, n } = o, X = (t: number) => ((t - o.from) / (o.till - o.from)) * w, one = few(o);
  const faces = o.rows.filter((r) => o.face(r)), rest = o.rows.filter((r) => !o.face(r)), marks: Mark[] = [];
  if (look === CROWD) marks.push(...crowd(l, o, rest, X));
  if (look === WAVE && !one) wave(l, o, rest, X);
  if (look >= FACES && !one && !faces.length) {
    l.fillStyle = P.steel; l.font = `${3.3 * n}px Head`; l.textAlign = 'center'; l.textBaseline = 'middle';
    l.fillText(`Прошло ${o.rows.length} чел. Выдели время или задай приметы`, w / 2, h / 2 + n / 2);
  }
  // Side by side where there is room, half over one another where there is not: each can still be pointed at.
  const shown = one && look !== CROWD ? o.rows : faces, f = 12 * n, gap = Math.min(5 * n, (w - f) / Math.max(1, shown.length - 1));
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

/** Everyone is a little figure; those who passed at the same time stand behind one another. */
function crowd(l: CanvasRenderingContext2D, o: Lane, rows: Pass[], X: (t: number) => number): Mark[] {
  const { w, h, n } = o, C = 4 * n, cols = Math.floor(w / C), at: Pass[][] = Array.from({ length: cols }, () => []), out: Mark[] = [];
  for (const r of rows) at[Math.max(0, Math.min(cols - 1, Math.floor(X(r.t) / C)))].push(r);
  const tone = [P.steel, '#565078', P.slate, '#3a3558', P.dusk];
  for (let row = 4; row >= 0; row--) at.forEach((list, i) => {
    if (list.length <= row) return;
    const x = Math.round(i * C + n / 2 + (row % 2 ? C / 2 : 0)), y = h - 6 * n - row * 1.75 * n;
    if (x + 3 * n > w) return;
    l.fillStyle = P.ink; l.fillRect(x - 1, y - 1, 3 * n + 2, 6 * n + 1);
    l.fillStyle = o.frame(list[row]) ?? tone[row];
    l.fillRect(x + n / 2, y, 2 * n, 2 * n); l.fillRect(x, y + 2.5 * n, 3 * n, 3.5 * n);
    if (!row && list.length === 1) out.push({ x: x + 1.5 * n, w: C, r: list[0] });
  });
  return out;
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

/** The hours under the line that is a ruler too: as many as there is room for. */
export function hours(l: CanvasRenderingContext2D, o: Lane) {
  const { w, h, n } = o, span = o.till - o.from, step = [60, 120, 300, 600, 1800].find((s) => (s / span) * w >= 28 * n) ?? 1800;
  l.font = `${3.1 * n}px Head`; l.textBaseline = 'alphabetic';
  for (let t = Math.ceil(o.from / step) * step; t <= o.till; t += step) {
    const x = ((t - o.from) / span) * w;
    l.fillStyle = P.steel; l.fillRect(Math.min(w - 1, Math.round(x)), h, 1, 2 * n);
    l.fillStyle = P.ash; l.textAlign = x < 8 * n ? 'left' : x > w - 8 * n ? 'right' : 'center'; l.fillText(hhmm(t), x, h + 6.5 * n);
  }
}

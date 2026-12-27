/** Lab: the net laid over a face while it is made out: its outline by corners, the features inside, struts between. */
import { P } from '../../src/city/frame';

/** Where the features of a head are on the portrait, px of 128; `skull` and `jaw` are widths (the sprites' manifest). */
export interface Marks { top: number; eye: number; mouth: number; chin: number; ear: number; skull: number; jaw: number }

/** What of it is between `lo` and `hi` (rows of the portrait): it comes and goes with the scanning line. */
export function drawMesh(x: CanvasRenderingContext2D, m: Marks, lo: number, hi: number) {
  if (hi <= lo) return;
  const C = 64, s = m.skull / 2, j = m.jaw / 2, brow = m.top + 14, nose = (m.eye + m.mouth) / 2;
  // Round the face from the crown, down his left and up his right.
  const left: [number, number][] = [[C - s * 0.55, m.top + 7], [C - s * 0.92, (m.top + m.eye) / 2 + 3], [C - s, m.eye + 2], [C - (s + j) / 2 + 1, m.ear], [C - j * 0.86, m.mouth + 2], [C - j * 0.45, m.chin - 3]];
  const rim: [number, number][] = [[C, m.top + 3], ...left, [C, m.chin + 1], ...left.map(([a, b]): [number, number] => [2 * C - a, b]).reverse()];
  const inner: [number, number][] = [[C, brow], [C - 14, m.eye], [C + 14, m.eye], [C, nose], [C - 9, m.mouth], [C + 9, m.mouth]];
  const at = ([a, b]: [number, number]) => [Math.round(a) + 0.5, Math.round(b) + 0.5] as const;
  const line = (p: [number, number], q: [number, number]) => { x.moveTo(...at(p)); x.lineTo(...at(q)); };
  x.save();
  x.beginPath(); x.rect(0, lo, 128, hi - lo); x.clip();
  x.lineWidth = 1;
  // From the outline inwards.
  x.strokeStyle = 'rgba(255,246,220,.22)'; x.beginPath();
  for (const [r, i] of [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1], [4, 3], [5, 4], [6, 4], [7, 4], [13, 0], [12, 0], [12, 2], [11, 2], [10, 2], [10, 3], [9, 5], [8, 5], [7, 5]]) line(rim[r], inner[i]);
  x.stroke();
  x.strokeStyle = 'rgba(255,246,220,.5)'; x.beginPath();
  for (const [a, b] of [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 5]]) line(inner[a], inner[b]);
  x.stroke();
  x.strokeStyle = P.glow; x.beginPath();
  rim.forEach((p, i) => line(p, rim[(i + 1) % rim.length]));
  x.stroke();
  for (const [a, b] of rim) { x.fillStyle = P.ink; x.fillRect(Math.round(a) - 1, Math.round(b) - 1, 3, 3); x.fillStyle = '#fff6dc'; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
  for (const [a, b] of inner) { x.fillStyle = P.ink; x.fillRect(Math.round(a) - 2, Math.round(b) - 2, 5, 5); x.fillStyle = P.glow; x.fillRect(Math.round(a) - 1, Math.round(b) - 1, 3, 3); }
  x.restore();
}

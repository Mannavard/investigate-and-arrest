/** The ground behind a face: a lamp's light on a grainy wall. Drawn on the bust's own grid, two of its px a cell. */
import { BUST } from './bust';

const RAMP = ['#211d36', '#2b2645', '#3a3558', '#4a446c', '#5d5682'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Fixed for a cell, so the grain does not crawl between redraws. */
const noise = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

let wall: HTMLCanvasElement | null = null;
/** The one picture every face stands against: draw it, do not paint on it. */
export function backdrop(): HTMLCanvasElement {
  if (wall) return wall;
  wall = document.createElement('canvas');
  wall.width = wall.height = BUST;
  const g = wall.getContext('2d')!;
  for (let y = 0; y < BUST / 2; y++) for (let x = 0; x < BUST / 2; x++) {
    const light = 0.95 - Math.hypot(x - 32, y - 24) / 52 + (noise(x, y) - 0.5) * 0.22;
    const t = Math.max(0, Math.min(0.999, light)) * (RAMP.length - 1);
    g.fillStyle = RAMP[Math.floor(t) + (t % 1 > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)];
    g.fillRect(x * 2, y * 2, 2, 2);
  }
  return wall;
}

/** Puts the wall behind a face that has none; the same canvas comes back. */
export function onWall(face: HTMLCanvasElement): HTMLCanvasElement {
  const g = face.getContext('2d')!;
  g.globalCompositeOperation = 'destination-over';
  g.imageSmoothingEnabled = false;
  g.drawImage(backdrop(), 0, 0, face.width, face.height);
  g.globalCompositeOperation = 'source-over';
  return face;
}

/** The one not seen yet, from the dark up to the lamp's last light on him. */
const SHADE = ['#0d0b16', '#141120', '#1c182c', '#27213c', '#352e50'];
/** Half as wide as he is at a row of the 64-cell grid: a head, a neck and shoulders of nobody in particular. */
function halfWidth(y: number): number {
  const oval = (cy: number, rx: number, ry: number) => (Math.abs(y - cy) < ry ? rx * Math.sqrt(1 - ((y - cy) / ry) ** 2) : 0);
  const skull = oval(22, 11.5, 12.5), jaw = y > 21 && y < 40 ? 11.4 - ((y - 21) / 19) ** 2.4 * 6.4 : 0, ear = y > 22 && y < 29 ? 12.4 : 0;
  const neck = y > 34 ? 6.4 + Math.max(0, y - 40) * 0.5 : 0;
  const shoulders = y > 43 ? 9 + 18.5 * Math.sqrt(Math.min(1, (y - 43) / 15)) : 0;
  return Math.max(skull, jaw, ear, neck, shoulders);
}
let nobody: HTMLCanvasElement | null = null;
/** In place of a face not seen yet: the same wall and a dark figure before it, of the same grain. Draw it, do not paint on it. */
export function unknownFace(): HTMLCanvasElement {
  if (nobody) return nobody;
  nobody = document.createElement('canvas');
  nobody.width = nobody.height = BUST;
  const g = nobody.getContext('2d')!;
  g.drawImage(backdrop(), 0, 0);
  const on = (x: number, y: number) => Math.abs(x + 0.5 - 32) < halfWidth(y);
  for (let y = 0; y < BUST / 2; y++) for (let x = 0; x < BUST / 2; x++) {
    if (!on(x, y)) continue;
    // The lamp hangs over him: it catches the top of the head and the shoulders, and the face is lost.
    const depth = [1, 2, 3, 4].find((d) => !on(x, y - d)) ?? 5, side = !on(x - 1, y) || !on(x + 1, y);
    const light = 0.2 + (5 - depth) * 0.13 + (side ? 0.12 : 0) + (noise(x + 91, y + 37) - 0.5) * 0.3;
    const t = Math.max(0, Math.min(0.999, light)) * (SHADE.length - 1);
    g.fillStyle = SHADE[Math.floor(t) + (t % 1 > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)];
    g.fillRect(x * 2, y * 2, 2, 2);
  }
  return nobody;
}

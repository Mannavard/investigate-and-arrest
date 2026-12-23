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

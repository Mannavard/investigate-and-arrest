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

const MARK = [
  '..#####..',
  '.#######.',
  '###...###',
  '##.....##',
  '.......##',
  '......###',
  '....####.',
  '...###...',
  '...##....',
  '...##....',
  '.........',
  '...##....',
  '...##....',
];
/** From the lamp's side down: orange into red. */
const HEAT = ['#f7a85c', '#f09048', '#e8783e', '#de6038', '#d04c36', '#bc3e36', '#a8383a'];
let nobody: HTMLCanvasElement | null = null;
/** In place of a face not seen yet: the same wall and a question mark on it. Draw it, do not paint on it. */
export function unknownFace(): HTMLCanvasElement {
  if (nobody) return nobody;
  nobody = document.createElement('canvas');
  nobody.width = nobody.height = BUST;
  const g = nobody.getContext('2d')!, C = 6;
  g.drawImage(backdrop(), 0, 0);
  const on = (x: number, y: number) => MARK[y]?.[x] === '#';
  const x0 = (BUST - MARK[0].length * C) / 2 - 1, y0 = 26;
  const each = (f: (x: number, y: number, px: number, py: number) => void) => MARK.forEach((r, y) => [...r].forEach((_, x) => { if (on(x, y)) f(x, y, x0 + x * C, y0 + y * C); }));
  // Its shadow on the wall, the outline, then the mark, lit along its upper edges.
  g.fillStyle = 'rgba(21,18,31,.45)';
  each((_x, _y, px, py) => g.fillRect(px + 4, py + 6, C, C));
  g.fillStyle = '#15121f';
  each((_x, _y, px, py) => { g.fillRect(px - 2, py, C + 4, C); g.fillRect(px, py - 2, C, C + 4); });
  each((x, y, px, py) => {
    g.fillStyle = HEAT[Math.floor((y * HEAT.length) / MARK.length)];
    g.fillRect(px, py, C, C);
    if (!on(x, y - 1)) { g.fillStyle = '#ffd08a'; g.fillRect(px, py, C, 2); }
    if (!on(x, y + 1)) { g.fillStyle = '#8a2c36'; g.fillRect(px, py + C - 2, C, 2); }
  });
  return nobody;
}

/** The officers who did not come back from an arrest: a photograph each on the station's wall, by the entrance, for good. */
import { faceCanvas, makeGenome } from '../render/faceGen';
import type { Page } from './dialogue';
import { FT, T, WEEKDAYS, weekday, type Building } from './gen';
import type { Fallen } from './world';

const NAMES = ['Дэн Уоллес', 'Томми Рид', 'Крис Олден', 'Ник Барроу', 'Пол Хендри', 'Джо Маккарти', 'Энди Фокс', 'Рой Келлер', 'Сэм Донахью', 'Лео Бриггс'];
/** The next name not on the wall yet. */
export const nextName = (had: Fallen[], n: number) => { const free = NAMES.filter((x) => !had.some((f) => f.name === x)); return free.length ? free[n % free.length] : NAMES[n % NAMES.length]; };

/** The wall tile the photographs hang on: the one nearest to the entrance with open floor before it. The building's own tiles. */
export function wallSpot(b: Building): { x: number; y: number } | null {
  const fl = b.floors[0], dx = b.door.x - b.x, dy = b.door.y - b.y;
  let best: { x: number; y: number } | null = null, least = Infinity;
  for (let y = 0; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) {
    const i = y * b.w + x, below = i + b.w, ri = fl.room[below];
    if (fl.t[i] !== FT.WALL || fl.t[below] !== FT.FLOOR || fl.solid[below] || ri < 0 || fl.rooms[ri].type !== 'precinct') continue;
    if (fl.furn.some((p) => x >= p.x && x < p.x + p.w && y + 1 >= p.y && y + 1 < p.y + p.h)) continue;
    const d = Math.hypot(x - dx, y - dy);
    if (d < least) { least = d; best = { x, y }; }
  }
  return best;
}

/** Small dark frames, a black ribbon over the corner; (x, y): the wall tile's corner on the screen. */
export function drawFallen(g: CanvasRenderingContext2D, x: number, y: number, n: number) {
  const r = (c: string, a: number, b: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x) + a, Math.round(y) + b, w, h); };
  for (let i = 0; i < Math.min(n, 3); i++) {
    const a = Math.round(T / 2 - Math.min(n, 3) * 3) + i * 6;
    r('#2a1a10', a, 2, 6, 8); r('#d8d2c0', a + 1, 3, 4, 6); r('#1e2a4a', a + 1, 6, 4, 3); r('#d8a888', a + 2, 4, 2, 2); r('#0c0c10', a + 4, 2, 2, 2);
  }
}

export function fallenPages(list: Fallen[]): Page[] {
  return list.map((f) => ({
    who: { name: f.name, sub: 'офицер полиции', face: faceCanvas({ ...makeGenome(`fallen${f.name}`, { sex: 'm', age: 1 }), uniform: 'police', cap: true }, '#2a2440', true) },
    text: `Офицер ${f.name}. Погиб при задержании, ${WEEKDAYS[weekday(f.day)]}, дело № ${f.n}.`,
  }));
}

/** Tries grounds behind the portraits, on the art's own 128 px grid. ?sheet=1|2 */
import { faceCanvas, makeGenome, type Genome } from '../src/render/faceGen';
import { loadLayers } from '../src/render/portrait/bust';

const N = 128;
type Paint = (g: CanvasRenderingContext2D) => void;
/** Colours every cell of `s` art pixels by what `at` says of it. */
const cells = (g: CanvasRenderingContext2D, s: number, at: (x: number, y: number) => string) => {
  for (let y = 0; y < N / s; y++) for (let x = 0; x < N / s; x++) { g.fillStyle = at(x, y); g.fillRect(x * s, y * s, s, s); }
};
const noise = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** A step of the ramp for `v` in 0..1, dithered between neighbours. */
const dither = (ramp: string[], v: number, x: number, y: number) => {
  const t = Math.max(0, Math.min(0.999, v)) * (ramp.length - 1);
  return ramp[Math.floor(t) + (t % 1 > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)];
};
const RAMP = ['#211d36', '#2b2645', '#3a3558', '#4a446c', '#5d5682'];

const GROUNDS: [string, Paint][] = [
  ['0 · как сейчас', (g) => cells(g, 2, () => '#3a3558')],
  ['1 · зерно', (g) => cells(g, 2, (x, y) => { const n = noise(x, y); return n < 0.16 ? '#322e4d' : n > 0.86 ? '#454066' : '#3a3558'; })],
  ['2 · строчки', (g) => cells(g, 2, (_x, y) => (y % 3 === 2 ? '#302b4a' : '#3d385c'))],
  ['3 · косая штриховка', (g) => cells(g, 2, (x, y) => ((x + y) % 6 < 2 ? '#433d65' : '#37324f'))],
  ['4 · ростомер', (g) => cells(g, 2, (x, y) => {
    const major = y % 12 === 6, minor = y % 4 === 2 && (x < 5 || x > 58);
    return major ? '#6a648c' : minor ? '#5d5780' : '#3a3558';
  })],
  ['5 · свет лампы', (g) => cells(g, 2, (x, y) => dither(RAMP, 1 - Math.hypot(x - 32, (y - 20) * 0.9) / 44, x, y))],
  ['6 · жалюзи', (g) => cells(g, 2, (x, y) => {
    const band = ((y + Math.floor(x * 0.4)) % 11 + 11) % 11;
    const lit = band < 5;
    return lit ? (band === 0 || band === 4 ? '#514a70' : '#635a7e') : '#2b2645';
  })],
  ['7 · типографская точка', (g) => {
    cells(g, 2, () => '#332e50');
    g.fillStyle = '#524b78';
    for (let y = 0; y * 8 <= N; y++) for (let x = 0; x * 8 <= N; x++) {
      const cx = x * 8 + (y % 2) * 4, cy = y * 8, r = 1 + (cy / N) * 2.4;
      for (let dy = -4; dy < 4; dy += 1) for (let dx = -4; dx < 4; dx += 1) if (Math.hypot(dx + 0.5, dy + 0.5) <= r) g.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }],
  ['8 · дождь за спиной', (g) => {
    cells(g, 2, (x, y) => dither(RAMP.slice(0, 3), 0.25 + (y / 64) * 0.75, x, y));
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(noise(i, 1) * 80), y = Math.floor(noise(i, 2) * 64), len = 3 + Math.floor(noise(i, 3) * 4);
      g.fillStyle = noise(i, 4) > 0.75 ? '#8b86b4' : '#5d5682';
      for (let k = 0; k < len; k++) g.fillRect((x - Math.floor(k / 2)) * 2, (y + k) * 2, 2, 2);
    }
  }],
  ['9 · ночной город', (g) => {
    cells(g, 2, (x, y) => dither(['#2b2645', '#3a3558', '#4a446c'], y / 64, x, y));
    let x = 0;
    for (let i = 0; x < 64; i++) {
      const w = 9 + Math.floor(noise(i, 7) * 8), top = 8 + Math.floor(noise(i, 8) * 30);
      g.fillStyle = i % 2 ? '#1e1a31' : '#252039';
      g.fillRect(x * 2, top * 2, w * 2, N);
      for (let wy = top + 3; wy < 62; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) {
        const n = noise(wx, wy);
        if (n < 0.3) { g.fillStyle = n < 0.22 ? '#8a5c50' : '#c9925a'; g.fillRect(wx * 2, wy * 2, 4, 4); }
      }
      x += w;
    }
  }],
  ['10 · кирпич', (g) => cells(g, 2, (x, y) => {
    const row = Math.floor(y / 6), bx = x + (row % 2) * 6, col = Math.floor(bx / 12);
    if (y % 6 === 5 || bx % 12 === 11) return '#2a2542';
    return noise(col, row) < 0.3 ? '#3f3960' : noise(col, row) > 0.8 ? '#35304f' : '#3a3558';
  })],
  ['11 · свет + зерно', (g) => cells(g, 2, (x, y) => {
    const v = 0.95 - Math.hypot(x - 32, y - 24) / 52 + (noise(x, y) - 0.5) * 0.22;
    return dither(RAMP, v, x, y);
  })],
];

await loadLayers();
const woman: Genome = { ...makeGenome('tessa', { sex: 'f', age: 0 }), hair: 'bob', hairColor: 3, skin: 1, uniform: 'police', cap: false, glasses: 'none' };
const man: Genome = { ...makeGenome('bruno', { sex: 'm', age: 1 }), hair: 'short', hairColor: 0, glasses: 'none', uniform: undefined, facial: 'stubble' };

const sheet = Number(new URLSearchParams(location.search).get('sheet') ?? 1);
const main = document.querySelector('main')!;
for (const [name, paint] of GROUNDS.slice((sheet - 1) * 6, sheet * 6)) {
  const box = document.createElement('section');
  box.innerHTML = `<h2>${name}</h2><div class="pair"></div>`;
  for (const [who, genome] of [['Тесса Мартен', woman], ['Свидетель', man]] as const) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    paint(g);
    g.drawImage(faceCanvas(genome), 0, 0);
    const fig = document.createElement('figure');
    fig.innerHTML = `<figcaption>${who}</figcaption>`;
    fig.prepend(c);
    box.querySelector('.pair')!.append(fig);
  }
  main.append(box);
}

/**
 * Every piece of furniture the player can look at close up: its picture, the zone things may lie in
 * (cyan) and the parts kept clear (red), with a phone, wallet, note and receipt laid as the game lays them.
 */
import { SURFACES, SIZE } from '../city/devices';
import type { Surface } from '../city/case';

const ART = import.meta.glob('../city/closeup/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const IMG: Record<string, HTMLImageElement> = {};
for (const [p, url] of Object.entries(ART)) { const i = new Image(); i.src = url; IMG[p.split('/').pop()!.slice(0, -4)] = i; }

const SAMPLE = ['phonelie', 'wallet', 'note', 'receipt'] as const;
const grid = document.getElementById('grid')!;
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;

function lay(s: Surface) {
  const { area: [x0, y0, x1, y1], keep = [] } = SURFACES[s];
  const out: { art: string; x: number; y: number }[] = [];
  for (const art of SAMPLE) {
    const [w, h] = SIZE[art];
    if (x1 - x0 < w || y1 - y0 < h) continue;
    for (let t = 0; t < 80; t++) {
      const x = x0 + Math.floor(Math.random() * (x1 - x0 - w + 1)), y = y0 + Math.floor(Math.random() * (y1 - y0 - h + 1));
      const hit = (b: number[]) => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1];
      if (keep.some(hit) || out.some((o) => hit([o.x, o.y, o.x + SIZE[o.art as 'note'][0], o.y + SIZE[o.art as 'note'][1]]))) continue;
      out.push({ art, x, y });
      break;
    }
  }
  return out;
}

function draw() {
  grid.innerHTML = '';
  for (const s of Object.keys(SURFACES) as Surface[]) {
    if (s === 'shelf' || !IMG[s]) continue;
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.innerHTML = `<h2>${SURFACES[s].name} · ${s}</h2>`;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 192;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(IMG[s], 0, 0);
    if ($('things').checked) for (const d of lay(s)) {
      g.globalAlpha = 0.35; g.filter = 'brightness(0)'; g.drawImage(IMG[d.art], d.x + 2, d.y + 2);
      g.globalAlpha = 1; g.filter = 'none'; g.drawImage(IMG[d.art], d.x, d.y);
    }
    if ($('zones').checked) {
      const { area: [x0, y0, x1, y1], keep = [] } = SURFACES[s];
      g.strokeStyle = '#3ee0ff'; g.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
      g.strokeStyle = '#ff4060'; for (const k of keep) g.strokeRect(k[0] + 0.5, k[1] + 0.5, k[2] - k[0] - 1, k[3] - k[1] - 1);
    }
    cell.append(cv);
    grid.append(cell);
  }
}
Promise.all(Object.values(IMG).map((i) => i.decode().catch(() => {}))).then(draw);
for (const id of ['zones', 'things']) $(id).addEventListener('change', draw);
document.getElementById('again')!.addEventListener('click', draw);

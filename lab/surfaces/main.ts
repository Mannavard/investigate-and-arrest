/**
 * Every piece of furniture the player can look at close up: its picture, the zone things may lie in
 * (cyan), the parts kept clear (red) and a lid to lift (yellow), with only what the game may really lay
 * there — at the picture's own scale and turned as the game turns them.
 */
import { SURFACES, footprint, type Item, type ItemArt } from '../../src/city/devices';
import { skin } from '../../src/city/closeup';
import type { Surface } from '../../src/city/case';

const ART = import.meta.glob('../../src/city/closeup/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const IMG: Record<string, HTMLImageElement> = {};
for (const [p, url] of Object.entries(ART)) { const i = new Image(); i.src = url; IMG[p.split('/').pop()!.slice(0, -4)] = i; }

/** What really may lie on each piece (devices.ts): nothing goes where it would not be. */
const WHAT: Partial<Record<Surface, ItemArt[]>> = {
  desk: ['phonelie', 'wallet', 'note', 'receipt', 'envelope', 'envelope2'], coffee: ['phonelie', 'wallet', 'note', 'receipt', 'envelope', 'envelope2'], kitchen: ['phonelie', 'wallet', 'note', 'receipt', 'envelope', 'envelope2'],
  sideboard: ['phonelie', 'wallet', 'note', 'receipt', 'envelope', 'envelope2'], night: ['phonelie', 'wallet', 'note'], floor: ['phonelie', 'wallet', 'note'],
  bed: ['phonelie'], sofa: ['phonelie'], armchair: ['phonelie'], coats: ['wallet'], bin: ['torn'],
};
const RC = { shop: 'Продукты 24', address: 'ул. Липовая, 4', reg: '4821-559201', till: 2, no: 4410, cashier: 'Анна', date: '19.12', time: '21:40',
  rows: [{ n: 'Молоко 1 л', q: 1, p: 1.29 }, { n: 'Хлеб ржаной', q: 1, p: 0.99 }, { n: 'Сыр', q: 1, p: 4.35 }, { n: 'Яблоки 1 кг', q: 2, p: 2.1 }], card: '4471', auth: '552190', club: null };
const grid = document.getElementById('grid')!;
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;

function lay(s: Surface): Item[] {
  const { area: [x0, y0, x1, y1], keep = [], k = 1 } = SURFACES[s];
  const out: Item[] = [];
  for (const art of WHAT[s] ?? []) {
    const rot = Math.round((Math.random() - 0.5) * 44);
    const [w, h] = footprint(art, k, rot);
    if (x1 - x0 < w || y1 - y0 < h) continue;
    for (let t = 0; t < 80; t++) {
      const x = x0 + Math.floor(Math.random() * (x1 - x0 - w + 1)), y = y0 + Math.floor(Math.random() * (y1 - y0 - h + 1));
      const hit = (b: number[]) => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1];
      if (keep.some(hit) || out.some((o) => { const [ow, oh] = footprint(o.art, o.k, o.rot); return hit([o.x, o.y, o.x + ow, o.y + oh]); })) continue;
      out.push({ art, name: art, x, y, k, rot, doc: art === 'receipt' ? { paper: 'receipt', body: '', rc: RC } : undefined });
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
    const lid = SURFACES[s].lid, hid = SURFACES[s].hidden;
    g.drawImage(IMG[lid && $('things').checked ? `${s}-open` : s], 0, 0);
    if ($('things').checked && hid) g.drawImage(IMG.stash, hid[0], hid[1]);
    if ($('things').checked) for (const d of lay(s)) {
      const im = skin(d);
      g.globalAlpha = 0.35; g.filter = 'brightness(0)'; g.drawImage(im, d.x + 2, d.y + 2);
      g.globalAlpha = 1; g.filter = 'none'; g.drawImage(im, d.x, d.y);
    }
    if ($('zones').checked) {
      const { area: [x0, y0, x1, y1], keep = [] } = SURFACES[s];
      g.strokeStyle = '#3ee0ff'; g.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
      if (lid) { g.strokeStyle = '#ffd040'; g.strokeRect(lid[0] + 0.5, lid[1] + 0.5, lid[2] - lid[0] - 1, lid[3] - lid[1] - 1); }
      g.strokeStyle = '#ff4060'; for (const k of keep) g.strokeRect(k[0] + 0.5, k[1] + 0.5, k[2] - k[0] - 1, k[3] - k[1] - 1);
    }
    cell.append(cv);
    grid.append(cell);
  }
}
Promise.all(Object.values(IMG).map((i) => i.decode().catch(() => {}))).then(draw);
for (const id of ['zones', 'things']) $(id).addEventListener('change', draw);
document.getElementById('again')!.addEventListener('click', draw);

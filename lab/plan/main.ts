/**
 * Lab (dev only): one floor of one building, whole and big, for checking a layout by eye.
 * /lab/plan.html?seed=7&kind=police&f=0&scale=4
 */
import { generateCity } from '../city/gen';
import { paintFloor } from '../city/paint';

const q = new URLSearchParams(location.search);
const city = generateCity(Number(q.get('seed') ?? 7));
const b = city.buildings.find((x) => x.kind === (q.get('kind') ?? 'police'))!;
const fi = Number(q.get('f') ?? 0);
const s = Number(q.get('scale') ?? 4);
const img = paintFloor(b, fi);
const c = document.getElementById('plan') as HTMLCanvasElement;
c.width = img.width * s; c.height = img.height * s;
const g = c.getContext('2d')!;
g.imageSmoothingEnabled = false;
g.drawImage(img, 0, 0, c.width, c.height);
document.getElementById('info')!.textContent = `${b.name} · этаж ${fi + 1} из ${b.floors.length} · ${b.w}×${b.h}`;

/**
 * Lab (dev only): doorways of the city as the game draws them. Close-ups of each kind of door (in a wall
 * that runs across or along, swinging either way) shut, open with someone walking through, and broken;
 * then whole floors with every door open and every door shut; then a check that every doorway can be
 * walked and every leaf has room to swing. `?seed=` the city (7), `?z=` close-up zoom (6).
 */
import '@fontsource/ibm-plex-mono/400.css';
import { FT, T, generateCity, type Building } from '../../src/city/gen';
import { canvas, drawPerson, paintFloor, type Look } from '../../src/city/paint';
import { drawDoorLeaf, drawFloorDoors, makeDoors, type Door } from '../../src/city/doors';

const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed') ?? 7);
const Z = Number(q.get('z') ?? 6);
const city = generateCity(seed);
const { doors, doorsOf } = makeDoors(city, seed);
const root = document.getElementById('root')!;
const DET: Look = { coat: '#7a6648', hair: '#2a1c14', skin: '#e3b08c', hat: 'hat', hatColor: '#3a2e26', umbrella: null };

const floors = new Map<string, HTMLCanvasElement>();
const floorOf = (b: Building, f: number) => {
  const k = `${b.id}:${f}`;
  if (!floors.has(k)) floors.set(k, paintFloor(b, f));
  return floors.get(k)!;
};

function section(title: string): HTMLElement {
  const h = document.createElement('h2');
  h.textContent = title;
  const grid = document.createElement('div');
  grid.className = 'grid';
  root.append(h, grid);
  return grid;
}
function cell(grid: HTMLElement, c: HTMLCanvasElement, label: string, k: number) {
  const box = document.createElement('div');
  box.className = 'cell';
  c.style.width = `${c.width * k}px`;
  c.style.height = `${c.height * k}px`;
  const s = document.createElement('span');
  s.textContent = label;
  box.append(c, s);
  grid.append(box);
}

type State = 'shut' | 'ajar' | 'half' | 'open' | 'walk' | 'broken';
/** A window of R tiles each way round the door, the door in the given state. */
function closeUp(d: Door, st: State, R = 2): HTMLCanvasElement {
  const b = city.buildings[d.b];
  const n = 2 * R + 1;
  const [c, g] = canvas(n * T, n * T);
  g.fillStyle = '#07061a';
  g.fillRect(0, 0, c.width, c.height);
  const ox = (R - d.x) * T;
  const oy = (R - d.y) * T;
  g.drawImage(floorOf(b, d.f), ox, oy);
  // The other doors round it as they are; this one in the state shown.
  drawFloorDoors(g, (doorsOf.get(`${b.id}:${d.f}`) ?? []).filter((o) => o !== d), b, ox, oy);
  const dd = { ...d, open: st !== 'shut', broken: st === 'broken', ang: st === 'shut' ? 0 : st === 'ajar' ? 0.2 : st === 'half' ? 0.45 : 1 };
  drawDoorLeaf(g, dd, R * T, R * T);
  if (st === 'walk') {
    // Someone halfway through, walking from the side the leaf is not on into the room it opens to.
    const [dx, dy] = d.horiz ? [0, d.swing] : [d.swing, 0];
    drawPerson(g, R * T + T / 2, R * T + T / 2, DET, dx, dy, 1.2, true);
  }
  return c;
}

// ---- close-ups ------------------------------------------------------------------------------------

const samples = new Map<string, Door>();
for (const d of doors.values()) {
  const k = `${d.horiz ? 'поперёк' : 'вдоль'} ${d.swing > 0 ? (d.horiz ? 'вниз' : 'вправо') : d.horiz ? 'вверх' : 'влево'} · ${d.kind}`;
  if (!samples.has(k)) samples.set(k, d);
}
for (const [k, d] of [...samples].sort(([a], [b]) => a.localeCompare(b))) {
  const grid = section(`${k} — ${city.buildings[d.b].kind} #${d.b}, этаж ${d.f}, (${d.x}, ${d.y})`);
  for (const st of ['shut', 'ajar', 'half', 'open', 'walk', 'broken'] as State[]) cell(grid, closeUp(d, st), { shut: 'закрыта', ajar: 'открывается', half: 'на полпути', open: 'открыта', walk: 'проходит', broken: 'выбита' }[st], Z);
}

// ---- passability ------------------------------------------------------------------------------------

const walk = (v: number) => v === FT.FLOOR || v === FT.DOOR || v === FT.STAIRS;
interface Fault { d: Door; what: string }
const faults: Fault[] = [];
for (const d of doors.values()) {
  const b = city.buildings[d.b];
  const fl = b.floors[d.f];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? -1 : y * b.w + x);
  const tileOk = (x: number, y: number) => { const i = at(x, y); return i < 0 ? 'street' : walk(fl.t[i]) && !fl.solid[i] ? 'ok' : walk(fl.t[i]) ? 'solid' : 'wall'; };
  const [ax, ay, bx, by] = d.horiz ? [d.x, d.y - 1, d.x, d.y + 1] : [d.x - 1, d.y, d.x + 1, d.y];
  const sa = tileOk(ax, ay);
  const sb = tileOk(bx, by);
  if (sa !== 'ok' && sa !== 'street') faults.push({ d, what: `проход перекрыт (${sa}) с одной стороны` });
  if (sb !== 'ok' && sb !== 'street') faults.push({ d, what: `проход перекрыт (${sb}) с другой стороны` });
  if (fl.solid[at(d.x, d.y)]) faults.push({ d, what: 'вещь стоит в самом проёме' });
}
const sweepFaults: Fault[] = [];
const checkSweep = (fn: (d: Door) => { x: number; y: number }[]) => {
  sweepFaults.length = 0;
  for (const d of doors.values()) {
    const b = city.buildings[d.b];
    const fl = b.floors[d.f];
    for (const t of fn(d)) {
      if (t.x < 0 || t.y < 0 || t.x >= b.w || t.y >= b.h) continue;
      const i = t.y * b.w + t.x;
      if (fl.solid[i]) { sweepFaults.push({ d, what: 'створке некуда открыться: вещь' }); break; }
      if (!walk(fl.t[i])) { sweepFaults.push({ d, what: 'створке некуда открыться: стена' }); break; }
    }
  }
};
// The tile the leaf lies on when open: beside the doorway on the side it swings to.
checkSweep((d) => [d.horiz ? { x: d.x, y: d.y + d.swing } : { x: d.x + d.swing, y: d.y }]);
{
  const h = document.createElement('h2');
  h.textContent = `Проходимость: ${doors.size} дверей, ${faults.length} перекрытых проходов, ${sweepFaults.length} створок без места`;
  const pre = document.createElement('pre');
  pre.textContent = [...faults, ...sweepFaults].slice(0, 40).map((f) => `${city.buildings[f.d.b].kind} #${f.d.b} эт.${f.d.f} (${f.d.x},${f.d.y}) ${f.d.kind}: ${f.what}`).join('\n') || 'всё проходимо';
  root.append(h, pre);
}
const bad = new Set([...faults, ...sweepFaults].map((f) => f.d.id));

// ---- whole floors -----------------------------------------------------------------------------------

const pick: Building[] = [];
for (const kind of (q.get('kinds') ?? 'flat,office,bar,police,mall,restaurant').split(',')) {
  const b = city.buildings.find((x) => x.kind === kind);
  if (b) pick.push(b);
}
for (const b of pick) {
  const grid = section(`${b.kind} #${b.id} — ${b.name}`);
  b.floors.slice(0, 2).forEach((_, f) => {
    for (const open of [false, true]) {
      const [c, g] = canvas(b.w * T, b.h * T);
      g.drawImage(floorOf(b, f), 0, 0);
      const list = (doorsOf.get(`${b.id}:${f}`) ?? []).map((d) => ({ ...d, open, ang: open ? 1 : 0 }));
      drawFloorDoors(g, list, b, 0, 0);
      g.strokeStyle = '#ff3355';
      for (const d of list) if (bad.has(d.id)) g.strokeRect(d.x * T + 0.5, d.y * T + 0.5, T - 1, T - 1);
      cell(grid, c, `этаж ${f}, все ${open ? 'открыты' : 'закрыты'}`, 3);
    }
  });
}
Object.assign(window, { city, doors, faults, sweepFaults });

/**
 * Lab (dev only): the real plans adapted to our grid (docs/plans-ref/adapted.js), each furnished by the
 * city's own furnish() and painted by its floor painter, with a killing laid out by the case's rule: the
 * body a step or three in from the front door, room for it on both sides. Three seeds a plan, so the
 * furnishing and the spot vary. `?z=` zoom (default 3).
 */
import { Rng } from '../../src/core/rng';
import { FT, T, furnish, furnishGarage, generateCity, type Building, type Floor, type RoomType } from '../../src/city/gen';
import { drawCorpse, fitCorpse, paintFloor, type CorpsePose } from '../../src/city/paint';
import { drawFloorDoors, makeDoors } from '../../src/city/doors';
import type { City } from '../../src/city/gen';
// @ts-expect-error plain JS data shared with the comparison sheet
import { ADAPTED, ROOM } from '../../docs/plans-ref/adapted.js';

interface Plan { id: string; title: string; lines: string[] }
const Z = Number(new URLSearchParams(location.search).get('z') ?? 3);
const ROOMS = ROOM as Record<string, string>;

/** A floor from plan lines, `units[y][x]` the flat each tile belongs to (one flat: all 0). */
function build(lines: string[], units: number[][] | null, house: boolean, seed: number): { b: Building; doors: { x: number; y: number; unit: number }[] } {
  const h = lines.length;
  const w = Math.max(...lines.map((l) => l.length));
  const at = (x: number, y: number) => lines[y]?.[x] ?? ' ';
  const t = new Uint8Array(w * h);
  const room = new Int16Array(w * h).fill(-1);
  const f: Floor = { t, room, rooms: [], furn: [], solid: new Uint8Array(w * h) };
  const seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      t[y * w + x] = ch === '#' || ch === 'D' ? FT.WALL : ch === '=' ? FT.WIN : ch === '+' ? FT.DOOR : ch === '^' ? FT.STAIRS : ROOMS[ch] || ch === 'G' ? FT.FLOOR : FT.VOID;
    }
  // Rooms: each run of one letter (the common landing too), as its bounding box.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      if (seen[y * w + x] || !(ROOMS[ch] || ch === 'G') || ch === '^') continue;
      const q = [[x, y]];
      const tiles: number[][] = [];
      seen[y * w + x] = 1;
      while (q.length) {
        const [a, c] = q.pop()!;
        tiles.push([a, c]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = a + dx, ny = c + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx] || at(nx, ny) !== ch) continue;
          seen[ny * w + nx] = 1;
          q.push([nx, ny]);
        }
      }
      const xs = tiles.map((p) => p[0]), ys = tiles.map((p) => p[1]);
      const r = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
      const id = f.rooms.length;
      f.rooms.push({ ...r, type: (ch === 'G' ? 'hall' : ROOMS[ch]) as RoomType, unit: ch === 'G' ? -1 : units ? units[y][x] : 0 });
      for (const [a, c] of tiles) room[c * w + a] = id;
    }
  // Front doors: a door with a flat's hall on one side and the landing or the street on the other.
  const doors: { x: number; y: number; unit: number }[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (t[y * w + x] !== FT.DOOR) continue;
      const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      const outside = nb.some(([a, c]) => at(a, c) === 'G' || at(a, c) === ' ' || c >= h || c < 0);
      const inner = nb.find(([a, c]) => at(a, c) === 'H');
      if (outside && inner) doors.push({ x, y, unit: f.rooms[room[inner[1] * w + inner[0]]].unit });
    }
  const rng = new Rng(seed);
  furnish(rng, f, w, h);
  let garage: { x0: number; x1: number } | null = null;
  if (house) {
    const xs = [...lines[h - 1]].map((c, i) => (c === 'D' ? i : -1)).filter((i) => i >= 0);
    if (xs.length) garage = { x0: xs[0], x1: xs[xs.length - 1] };
    furnishGarage(rng, f, w, 'S');
  }
  const b: Building = {
    id: 1, x: 0, y: 0, w, h, front: 'S', kind: house ? 'house' : 'flat', floors: [f], door: { x: 0, y: 0 }, stairs: [], stair: null,
    name: '', address: '', sign: null, roof: '#333', open: null, units: [], garage,
  };
  return { b, doors };
}

const COATS = ['#6a3a3a', '#3a4a6a', '#4a5a3a', '#6a5a3a', '#5a3a5a', '#2e4e52', '#7a6a5a'];
const HAIR = ['#2a1e18', '#5a3a20', '#8a6a3a', '#1a1a1a', '#9a9a9a'];
const SKIN = ['#e0b898', '#c89a7a', '#8a5a3a', '#f0c8a8'];

/** The case's rule (case.ts build): a tile 1.5–5 from the inside of the door where some pose fits. */
function killing(b: Building, door: { x: number; y: number; unit: number }, rng: Rng) {
  const f = b.floors[0];
  const { w, h } = b;
  const tiles: { x: number; y: number }[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ri = f.room[y * w + x];
      if (ri >= 0 && f.rooms[ri].unit === door.unit && f.t[y * w + x] === FT.FLOOR && !f.solid[y * w + x]) tiles.push({ x, y });
    }
  const inner = [[door.x - 1, door.y], [door.x + 1, door.y], [door.x, door.y - 1], [door.x, door.y + 1]].find(([a, c]) => tiles.some((q) => q.x === a && q.y === c)) ?? [door.x, door.y];
  const dist = (q: { x: number; y: number }) => Math.hypot(q.x - inner[0], q.y - inner[1]);
  const has = (x: number, y: number) => tiles.some((q) => q.x === x && q.y === y);
  const fit = (q: { x: number; y: number }, pick: <T>(xs: readonly T[]) => T) => fitCorpse((dx, dy) => has(q.x + dx, q.y + dy), pick);
  const near = tiles.filter((q) => dist(q) >= 1.5 && dist(q) <= 5 && fit(q, (xs) => xs[0]));
  const body = near.length ? rng.pick(near) : tiles.slice().sort((a, c) => dist(a) - dist(c))[Math.min(2, tiles.length - 1)];
  const { side, pose } = fit(body, (xs) => rng.pick(xs)) ?? { side: 'W' as const, pose: 'curled' as const };
  const free = (dx: number, dy: number) => has(body.x + dx, body.y + dy);
  return { body, side, pose, free, room: f.rooms[f.room[body.y * w + body.x]].type, fallback: !near.length };
}

/** What each piece is, said plainly: shown under the pointer. */
const WHAT: Record<string, string> = {
  sofa: 'диван', armchair: 'кресло', coffee: 'журнальный столик', tv: 'телевизор на тумбе', bookshelf: 'книжный шкаф', rug: 'ковёр',
  plant: 'растение в горшке', lamp: 'торшер', fireplace: 'камин', piano: 'пианино', aquarium: 'аквариум', radiator: 'батарея',
  sideboard: 'сервант', stereo: 'проигрыватель', phonetable: 'столик с телефоном', dining: 'обеденный стол', clock: 'напольные часы',
  cat: 'лежанка с котом', bed: 'кровать', single: 'односпальная кровать', nightstand: 'тумбочка', wardrobe: 'платяной шкаф',
  dresser: 'комод', mirror: 'зеркало', closet: 'гардероб', chest: 'сундук', laundry: 'куча белья', toys: 'игрушки', crib: 'детская кроватка',
  ironing: 'гладильная доска', vanitytable: 'туалетный столик', hamper: 'корзина для белья', fridge: 'холодильник', counter: 'столешница',
  sink: 'мойка', stove: 'плита', table: 'стол', chair: 'стул', bin: 'мусорное ведро', jars: 'полка с банками', dishwasher: 'посудомойка',
  micro: 'микроволновка', kettle: 'чайник', toilet: 'унитаз', basin: 'раковина', shower: 'душ', bathtub: 'ванна', washer: 'стиральная машина',
  bucket: 'ведро со шваброй', towels: 'полотенцесушитель', cabinet: 'шкафчик', coats: 'вешалка с пальто', shoes: 'обувь на коврике',
  umbrella: 'зонты', hallbench: 'скамья в прихожей', bike: 'велосипед', desk: 'письменный стол', pcdesk: 'стол с компьютером', runner: 'ковровая дорожка',
  rug22: 'ковёр', rugbig: 'большой ковёр', roundrug: 'круглый ковёр', gcar: 'машина', oilstain: 'масляное пятно', workbench: 'верстак',
  toolwall: 'инструменты на стене', gshelf: 'стеллаж', freezer: 'морозильный ларь', wheater: 'водонагреватель', mower: 'газонокосилка',
  gbins: 'мусорные баки', bikes: 'велосипеды',
};
const ROOM_RU: Record<string, string> = { hall: 'прихожая', living: 'гостиная', dining: 'столовая', kitchen: 'кухня', bedroom: 'спальня', bathroom: 'ванная', studio: 'комната', garage: 'гараж', study: 'кабинет' };
const POSE: Record<CorpsePose, string> = { sprawl: 'раскинувшись', back: 'на спине', face: 'ничком', curled: 'скрючившись', slumped: 'сидя у стены' };
const NAMES: Record<string, string> = { hall: 'прихожей', living: 'гостиной', dining: 'столовой', kitchen: 'кухне', bedroom: 'спальне', bathroom: 'ванной', studio: 'комнате', garage: 'гараже', study: 'кабинете' };

function show(parent: HTMLElement, lines: string[], units: number[][] | null, house: boolean, seed: number, victims: number) {
  const { b, doors } = build(lines, units, house, seed);
  const src = paintFloor(b, 0);
  const g = src.getContext('2d')!;
  // The doors as the game has them: leaves on hinges, rooms' doors mostly ajar, the flat's own shut.
  const { doorsOf } = makeDoors({ buildings: [b], units: [] } as unknown as City, seed);
  drawFloorDoors(g, doorsOf.get(`${b.id}:0`) ?? [], b, 0, 0);
  const rng = new Rng(seed * 31 + 7);
  const notes: string[] = [];
  for (const d of rng.shuffle(doors).slice(0, victims)) {
    const k = killing(b, d, rng);
    drawCorpse(g, (k.body.x + 0.5) * T, (k.body.y + 0.5) * T, k.side, { coat: rng.pick(COATS), hair: rng.pick(HAIR), skin: rng.pick(SKIN), bald: rng.chance(0.15) }, k.pose, { seed: seed * 977 + d.x * 31 + d.y, free: k.free });
    notes.push(`тело в ${NAMES[k.room] ?? k.room}, ${POSE[k.pose]}${k.fallback ? ' (по запасному правилу: места поперёк нет)' : ''}`);
  }
  // Every bathroom must have its shower or bath, its toilet; every bedroom its bed.
  const f0 = b.floors[0];
  const inRoom = (r: { x: number; y: number; w: number; h: number }, k: RegExp) => f0.furn.some((q) => k.test(q.kind) && q.x >= r.x && q.y >= r.y && q.x < r.x + r.w && q.y < r.y + r.h);
  for (const r of f0.rooms) {
    if (r.type === 'bathroom' && !inRoom(r, /^(shower|bathtub)$/)) notes.push('НЕТ ДУША/ВАННЫ');
    if (r.type === 'bathroom' && !inRoom(r, /^toilet$/)) notes.push('НЕТ УНИТАЗА');
    if (r.type === 'bedroom' && !inRoom(r, /^(bed|single)$/)) notes.push('НЕТ КРОВАТИ');
  }
  const c = document.createElement('canvas');
  const tip = document.getElementById('tip')!;
  c.onmousemove = (e) => {
    const r = c.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / (T * Z)), y = Math.floor((e.clientY - r.top) / (T * Z));
    const f = b.floors[0];
    const p = [...f.furn].reverse().find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
    const ri = f.room[y * b.w + x];
    const room = ri >= 0 ? f.rooms[ri].type : '';
    tip.textContent = p ? WHAT[p.look ?? p.kind] ?? WHAT[p.kind] ?? p.kind : room ? `пол: ${ROOM_RU[room] ?? room}` : '';
    tip.style.display = tip.textContent ? 'block' : 'none';
    tip.style.left = `${e.clientX + 14}px`;
    tip.style.top = `${e.clientY + 10}px`;
  };
  c.onmouseleave = () => { tip.style.display = 'none'; };
  c.width = src.width * Z;
  c.height = src.height * Z;
  const cg = c.getContext('2d')!;
  cg.imageSmoothingEnabled = false;
  cg.drawImage(src, 0, 0, c.width, c.height);
  const cell = document.createElement('div');
  cell.className = 'cell';
  const s = document.createElement('span');
  s.textContent = `вариант ${seed}: ${notes.join('; ')}`;
  cell.append(c, s);
  parent.append(cell);
}

const root = document.getElementById('root')!;
const section = (title: string) => {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  root.append(h, row);
  return row;
};

for (const p of ADAPTED as Plan[]) {
  const row = section(p.title);
  for (const seed of [1, 2, 3]) show(row, p.lines, null, p.id === 'ranch', seed, 1);
}

// Blocks of flats as the city builds them: the stairwell (подъезд) up the middle or at one end, its own
// stone floor and the game's dog-leg stair; the flats from the same plans either side of it.
{
  const city = generateCity(Number(new URLSearchParams(location.search).get('city') ?? 1));
  const { doorsOf } = makeDoors(city, 1);
  const flats = city.buildings.filter((b) => b.kind === 'flat' && b.floors.length > 1);
  const perFloor = (b: Building) => new Set(b.floors[0].rooms.filter((r) => r.unit >= 0).map((r) => r.unit)).size;
  const houses = city.buildings.filter((b) => b.kind === 'house');
  const pick = [...flats.filter((b) => perFloor(b) > 1).slice(0, 2), ...flats.filter((b) => perFloor(b) === 1).slice(0, 1),
    ...houses.filter((b) => b.floors.length > 1).slice(0, 2), ...houses.filter((b) => b.floors.length === 1).slice(0, 2)];
  const row = section('Дома из города: подъезд с лестницей и квартиры по обе стороны, частные дома (этаж 1 и 2)');
  for (const b of pick)
    for (const fi of [0, 1].filter((i) => i < b.floors.length)) {
      const src = paintFloor(b, fi);
      drawFloorDoors(src.getContext('2d')!, doorsOf.get(`${b.id}:${fi}`) ?? [], b, 0, 0);
      const c = document.createElement('canvas');
      c.width = src.width * Z; c.height = src.height * Z;
      const cg = c.getContext('2d')!;
      cg.imageSmoothingEnabled = false;
      cg.drawImage(src, 0, 0, c.width, c.height);
      const cell = document.createElement('div');
      cell.className = 'cell';
      const sp = document.createElement('span');
      const plans = new Set(b.floors[fi].rooms.filter((r) => r.unit >= 0).map((r) => r.unit)).size;
      sp.textContent = `${b.address}, ${b.w}×${b.h}, этаж ${fi + 1}: ${b.kind === 'house' ? 'частный дом' : `квартир на этаже ${plans}`}`;
      cell.append(c, sp);
      row.append(cell);
    }
}

// Forty more seeds a plan, not drawn: how often a bathroom misses its shower or toilet, a bedroom its bed.
{
  const bad: string[] = [];
  for (const p of ADAPTED as Plan[])
    for (let seed = 1; seed <= 40; seed++) {
      const f = build(p.lines, null, p.id === 'ranch', seed).b.floors[0];
      const has = (r: { x: number; y: number; w: number; h: number }, k: RegExp) => f.furn.some((q) => k.test(q.kind) && q.x >= r.x && q.y >= r.y && q.x < r.x + r.w && q.y < r.y + r.h);
      // A coffee table touches its sofa's front.
      const touch = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
        (a.x < b.x + b.w && b.x < a.x + a.w && (a.y + a.h === b.y || b.y + b.h === a.y)) || (a.y < b.y + b.h && b.y < a.y + a.h && (a.x + a.w === b.x || b.x + b.w === a.x));
      for (const q of f.furn) if (q.kind === 'coffee' && !f.furn.some((o) => o.kind === 'sofa' && touch(o, q))) bad.push(`${p.id} #${seed}: журнальный столик не у дивана`);
      for (const r of f.rooms) {
        const miss = r.type === 'bathroom' ? [!has(r, /^(shower|bathtub)$/) && 'душ/ванна', !has(r, /^toilet$/) && 'унитаз', !has(r, /^basin$/) && 'раковина'] : r.type === 'bedroom' ? [!has(r, /^(bed|single)$/) && 'кровать'] : [];
        for (const m of miss) if (m) bad.push(`${p.id} #${seed}: ${r.type} ${r.w}×${r.h} без «${m}»`);
      }
    }
  const s = document.createElement('p');
  s.id = 'check';
  s.textContent = bad.length ? `Проверка 40 вариантов на план: ${bad.length} промахов — ${bad.slice(0, 12).join('; ')}` : 'Проверка 40 вариантов на план: в каждой ванной душ или ванна, унитаз и раковина, в каждой спальне кровать, журнальный столик всегда вплотную к дивану.';
  root.prepend(s);
}

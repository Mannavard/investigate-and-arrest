/**
 * Lab (dev only): sleepers on every kind of bed, turned to each wall, in all five poses (on the back, on
 * either side, curled up either way). For judging whether one reads as a person asleep. `?z=` zoom (3, the city's).
 */
import { FT, T, restOn, type Building, type Floor, type Furn, type Kind, type RoomType } from '../../src/city/gen';
import { drawLying, paintFloor, type Look } from '../../src/city/paint';

type Side = 'N' | 'S' | 'W' | 'E';
/** `l`: along the wall, `d`: out from it. */
const BEDS: { name: string; kind: string; look?: string; l: number; d: number; room: RoomType; bk: Kind; wear: string; over?: string }[] = [
  { name: 'нары в камере', kind: 'cot', l: 2, d: 1, room: 'cells', bk: 'police', wear: '#d8742a' },
  { name: 'односпальная', kind: 'bed', look: 'single', l: 1, d: 2, room: 'bedroom', bk: 'flat', wear: '#7f92b4' },
  { name: 'больничная', kind: 'hbed', l: 1, d: 2, room: 'ward', bk: 'hospital', wear: '#a9c6c4' },
  { name: 'двуспальная', kind: 'bed', l: 2, d: 3, room: 'bedroom', bk: 'flat', wear: '#b9c0d0' },
  { name: 'диван', kind: 'sofa', l: 3, d: 1, room: 'living', bk: 'flat', wear: '#b08e92', over: '#3f5a62' },
];
const FOLK: [string, string][] = [['#2a1c14', '#e3b08c'], ['#a8a8b0', '#e0b898'], ['#7a4a22', '#d8a888'], ['#14100e', '#8a5a3c'], ['#c8a050', '#f0c8a4']];
const Z = Number(new URLSearchParams(location.search).get('z') ?? 3);

const root = document.getElementById('root')!;
for (const bed of BEDS) {
  const h = document.createElement('h2');
  h.textContent = bed.name;
  const grid = document.createElement('div');
  grid.className = 'grid';
  root.append(h, grid);
  for (const side of ['N', 'S', 'W', 'E'] as Side[]) for (let k = 0; k < (side === 'N' ? 5 : 2); k++) {
    const flat = side === 'N' || side === 'S';
    const [w, d] = flat ? [bed.l, bed.d] : [bed.d, bed.l];
    const W = w + 2, H = d + 2;
    const t = new Uint8Array(W * H).fill(FT.WALL);
    const room = new Int16Array(W * H).fill(-1);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { t[y * W + x] = FT.FLOOR; room[y * W + x] = 0; }
    const furn: Furn[] = [{ kind: bed.kind, look: bed.look, x: 1, y: 1, w, h: d, side, blocks: true }];
    const f: Floor = { t, room, rooms: [{ x: 1, y: 1, w, h: d, type: bed.room, unit: 0 }], furn, solid: new Uint8Array(W * H) };
    const b: Building = {
      id: 1, x: 0, y: 0, w: W, h: H, front: 'S', kind: bed.bk, floors: [f], door: { x: 0, y: 0 }, stairs: [], stair: null,
      name: '', address: '', sign: null, roof: '#333', open: null, units: [],
    };
    const src = paintFloor(b, 0);
    const g0 = src.getContext('2d')!;
    // Two to a double bed, each on his own half; a sofa's sleeper has his head at one arm.
    const at = { k: 'in', b: 1, f: 0, unit: 0, what: '', pose: 'lie' } as const;
    const places = bed.kind === 'sofa' ? [{ ...at, x: 1 + w / 2 - 0.5, y: 1 + d / 2 - 0.5, side: (flat ? 'W' : 'N') as Side, span: 3 }]
      : bed.l === 2 && bed.d === 3 ? [0, 1].map((i) => ({ ...at, x: flat ? 1 + i : 1 + w / 2 - 0.5, y: flat ? 1 + d / 2 - 0.5 : 1 + i, side, span: 3 }))
        : [{ ...at, x: 1, y: 1 }];
    places.forEach((pl, i) => {
      const r = restOn(b, pl)!;
      const [hair, skin] = FOLK[(k + i * 2) % FOLK.length];
      const look: Look = { coat: bed.wear, hair, skin, hat: null, hatColor: '#000', umbrella: null };
      drawLying(g0, (r.x + 0.5) * T, (r.y + 0.5) * T, look, r.side, ((k + i * 3) % 5) * 30 + 1, 0, r.span, bed.over ?? null);
    });
    const c = document.createElement('canvas');
    c.width = src.width * Z; c.height = src.height * Z;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.append(c);
    grid.append(cell);
  }
}

/**
 * Light switches: one by every door of a home's room, on the wall inside, at hand for whoever has just stepped in.
 * The detective puts the light on and off with them; where somebody lives and is awake the light is theirs.
 */
import { FT, type Building } from './gen';

/** `x`, `y`: on the wall's face, in the town's tiles; `nx`, `ny`: from the wall into the room. */
export interface LightSwitch { id: string; b: number; f: number; x: number; y: number; nx: number; ny: number }

export const roomKey = (b: number, f: number, ri: number) => `${b}:${f}:${ri}`;
const SIDES: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const made = new Map<Building, LightSwitch[][]>();

/** All of a floor's; the same list every time. `id`: its room's key (two doors, two switches, one light). */
export function switchesOf(b: Building, f: number): LightSwitch[] {
  let floors = made.get(b);
  if (!floors) made.set(b, (floors = []));
  return (floors[f] ??= find(b, f));
}
function find(b: Building, f: number): LightSwitch[] {
  const out: (LightSwitch & { entry: boolean })[] = [], fl = b.floors[f];
  // The station and the shops have lights of their own.
  if (b.kind === 'police' || (b.open && f === 0)) return [];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? FT.VOID : fl.t[y * b.w + x]);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (at(x, y) !== FT.DOOR) continue;
    for (const [nx, ny] of SIDES) {
      const ix = x + nx, iy = y + ny, ri = at(ix, iy) === FT.FLOOR ? fl.room[iy * b.w + ix] : -1;
      if (ri < 0 || fl.rooms[ri].unit < 0) continue;
      // Beside the doorway on this side of the wall; sooner where nothing stands before it.
      const spots = [1, -1].map((s) => ({ wx: x + ny * s, wy: y + nx * s, rx: ix + ny * s, ry: iy + nx * s }))
        .filter((s) => at(s.wx, s.wy) === FT.WALL && at(s.rx, s.ry) === FT.FLOOR && fl.room[s.ry * b.w + s.rx] === ri)
        .sort((p, q) => Number(fl.solid[p.ry * b.w + p.rx]) - Number(fl.solid[q.ry * b.w + q.rx]));
      const [s] = spots;
      // The near edge of that wall tile, towards the door: an arm's reach from the threshold.
      if (s) out.push({ entry: fl.room[(y - ny) * b.w + x - nx] === undefined || fl.room[(y - ny) * b.w + x - nx] < 0 || fl.rooms[fl.room[(y - ny) * b.w + x - nx]].unit !== fl.rooms[ri].unit, id: roomKey(b.id, f, ri), b: b.id, f, nx, ny, x: b.x + s.wx + 0.5 + nx * 0.42 + Math.sign(x - s.wx) * 0.25, y: b.y + s.wy + 0.5 + ny * 0.42 + Math.sign(y - s.wy) * 0.25 });
    }
  }
  // A hall with a door on every side has two at most: where one comes into the home, and one more.
  const had = new Map<string, number>();
  return out.sort((p, q) => Number(q.entry) - Number(p.entry)).filter((s) => { const n = (had.get(s.id) ?? 0) + 1; had.set(s.id, n); return n <= 2; });
}

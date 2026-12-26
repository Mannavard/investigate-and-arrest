/**
 * The street cameras: what one of them sees, what is on its recording, and the live log of who comes into
 * view (the lab's, without a case). The town and the case ask the same questions of a camera: they are answered here.
 */
import { dressed, headName, lookAt, MH, MW, blocksSight, type Cam, type City, type Person } from './gen';
import { realize } from './move';
import { hhmm, way } from './words';

export interface CamRow { t: number; pid: number; text: string }

export function inCone(city: City, cam: Cam, x: number, y: number): boolean {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const d = Math.hypot(dx, dy);
  if (d > cam.range || d < 0.3) return false;
  let a = Math.atan2(dy, dx) - cam.dir;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  if (Math.abs(a) > cam.fov / 2) return false;
  for (let s = 0.4; s < d; s += 0.25) if (blocksSight(city, cam.x + (dx / d) * s, cam.y + (dy / d) * s)) return false;
  return true;
}

/** The camera nearest to a house's street door. */
export const camBy = (city: City, b: { door: { x: number; y: number } }): Cam | null => city.cams.reduce<Cam | null>((m, c) => (!m || Math.hypot(c.x - b.door.x, c.y - b.door.y) < Math.hypot(m.x - b.door.x, m.y - b.door.y) ? c : m), null);

/** How a figure reads on a grainy night camera; `p` as he is dressed, `head` what is on it. */
const figure = (p: Person, cam: Cam, head: string) => {
  const est = Math.round((p.height + (((p.id * 31 + cam.id * 17) % 9) - 4)) / 5) * 5;
  return `фигура ~${est} см, ${p.coatName}, ${head || 'без головного убора'}${p.dog ? ', с собакой' : ''}`;
};
export const camLook = (p: Person, cam: Cam) => figure(p, cam, headName(dressed(p)));

/** Which cameras could see each tile: a grid of short lists, so a long walk is not measured against every camera. */
function reachOf(cams: Cam[]): (tile: number) => number[] {
  const all = cams.map((_, i) => i);
  if (cams.length < 3) return () => all;
  const lists: number[][] = [[]], grid = new Int32Array(MW * MH);
  cams.forEach((c, i) => {
    const r = Math.ceil(c.range) + 2;
    for (let y = Math.max(0, Math.floor(c.y) - r); y <= Math.min(MH - 1, Math.floor(c.y) + r); y++)
      for (let x = Math.max(0, Math.floor(c.x) - r); x <= Math.min(MW - 1, Math.floor(c.x) + r); x++) {
        const k = y * MW + x;
        if (!grid[k]) grid[k] = lists.push([]) - 1;
        lists[grid[k]].push(i);
      }
  });
  return (tile) => lists[grid[tile]];
}

/**
 * Everyone who passed through each camera's view between t0 and t1, from the recordings (one list a camera).
 * A few people at a time: whoever runs it may stop between them and go on next frame (engine/chores.ts).
 */
export function* recordings(city: City, cams: Cam[], t0: number, t1: number, who: Person[] = city.people): Generator<void, CamRow[][], unknown> {
  const rows: CamRow[][] = cams.map(() => []);
  const reach = reachOf(cams);
  /** The step at which each camera last had him in view: in view on the step before, he has not just come into it. */
  const last = new Int32Array(cams.length).fill(-2);
  let step = 0, n = 0;
  for (const p of who) {
    if (p.appears > t1) continue;
    // Whose day is still to be worked out costs a hundred of the others.
    if (++n % 16 === 0 || !p.segs) yield;
    for (const s of realize(city, p)) {
      if (s.t1 < t0 || s.t0 > t1) continue;
      if (s.k === 'stay') {
        const pl = s.place;
        if (pl.k === 'out') cams.forEach((cam, c) => { if (inCone(city, cam, pl.x, pl.y)) rows[c].push({ t: Math.floor(Math.max(s.t0, t0)), pid: p.id, text: `${camLook(p, cam)}, стоит` }); });
        continue;
      }
      // Cameras look at the street only.
      if (s.k === 'iwalk' || s.k === 'ride') continue;
      step++; // another walk: nobody is in view from the one before
      for (let i = 0; i < s.path.length; i++) {
        step++;
        const t = s.at[i];
        if (t < t0 || t > t1) continue;
        const here = s.path[i];
        for (const c of reach(here)) {
          const cam = cams[c];
          const x = (here % MW) + 0.5 + p.ox;
          const y = Math.floor(here / MW) + 0.5 + p.oy;
          if (Math.abs(x - cam.x) > cam.range + 1 || Math.abs(y - cam.y) > cam.range + 1 || !inCone(city, cam, x, y)) continue;
          if (last[c] !== step - 1) {
            const nx = s.path[Math.min(i + 1, s.path.length - 1)];
            rows[c].push({ t: Math.floor(t), pid: p.id, text: `${camLook(p, cam)}, ${way((nx % MW) - (here % MW), Math.floor(nx / MW) - Math.floor(here / MW))}` });
          }
          last[c] = step;
        }
      }
    }
  }
  for (const r of rows) r.sort((a, c) => a.t - c.t);
  return rows;
}

/** One camera's recording, at once. */
export function footage(city: City, cam: Cam, t0: number, t1: number, who: Person[] = city.people): CamRow[] {
  const job = recordings(city, [cam], t0, t1, who);
  for (;;) { const r = job.next(); if (r.done) return r.value[0]; }
}

// ---- saves ----

/**
 * A recording in a save: what each did there (`ways`), and the rows as [seconds since the row before, who, which way, …].
 * How he looked is his clothes and the camera again: camLook says it.
 */
export interface TapeSave { cam: number; t1: number; ways: string[]; rows: number[] }
export function packTape(city: City, cam: Cam, t1: number, rows: CamRow[]): TapeSave {
  const ways: string[] = [], out: number[] = [];
  let at = 0;
  for (const r of rows) {
    const w = r.text.slice(camLook(city.people[r.pid], cam).length + 2);
    let i = ways.indexOf(w);
    if (i < 0) i = ways.push(w) - 1;
    out.push(r.t - at, r.pid, i);
    at = r.t;
  }
  return { cam: city.cams.indexOf(cam), t1, ways, rows: out };
}
export function unpackTape(city: City, s: TapeSave): { cam: Cam; t1: number; rows: CamRow[] } {
  const cam = city.cams[s.cam], looks = new Map<number, string>(), rows: CamRow[] = [];
  let t = 0;
  for (let i = 0; i < s.rows.length; i += 3) {
    const pid = s.rows[i + 1];
    let look = looks.get(pid);
    if (look === undefined) looks.set(pid, (look = camLook(city.people[pid], cam)));
    rows.push({ t: (t += s.rows[i]), pid, text: `${look}, ${s.ways[s.rows[i + 2]]}` });
  }
  return { cam, t1: s.t1, rows };
}

/** Someone out on the street this moment. */
export interface Passer { p: Person | null; x: number; y: number; dx: number; dy: number; moving: boolean }

/** The live log on the side: a line as someone comes into a camera's view. */
export class CamLog {
  private seen: { cam: Cam; set: Set<number> }[];
  constructor(private city: City, private list: HTMLElement, private last: number) {
    this.seen = city.cams.map((cam) => ({ cam, set: new Set() }));
  }

  /** `out`: the people on the street; `det`: the detective, if he is there too. */
  scan(now: number, out: Passer[], det: Passer | null) {
    if (now === this.last) return;
    this.last = now;
    const all = det ? [...out, det] : out;
    for (const s of this.seen) {
      const set = new Set<number>();
      for (const a of all) {
        if (!inCone(this.city, s.cam, a.x, a.y)) continue;
        const id = a.p?.id ?? -1;
        set.add(id);
        if (!s.set.has(id)) this.line(now, s.cam, a);
      }
      s.set = set;
    }
  }

  private line(now: number, cam: Cam, a: Passer) {
    let look = 'фигура ~185 см, светлый плащ, шляпа';
    if (a.p) { const p = lookAt(a.p, now); look = figure(p, cam, headName(p)); } // in uniform on shift
    const row = document.createElement('div');
    row.className = 'entry';
    row.innerHTML = `<span class="t">${hhmm(now)}</span> <span class="c">${cam.name}</span><br>${look}, ${a.moving ? way(a.dx, a.dy) : 'стоит'}`;
    this.list.prepend(row);
    while (this.list.childElementCount > 80) this.list.lastElementChild!.remove();
  }
}

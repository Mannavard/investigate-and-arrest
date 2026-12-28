/**
 * The recordings of the evening: the cameras whose tapes can be had, and who passed each of them. One hangs over
 * every crossing and looks all round (the city's own); one is by every street door but the scene's. A pass: from
 * coming into view to leaving it, and the moment the face shows best.
 */
import { inCone, recordings, type CamRow } from '../cams';
import { dressed, headName, NX, NY, roadWX, roadWY, roadX, roadY, sightPoly, type Cam, type City, type Person } from '../gen';
import { locate, locateThen } from '../move';
import { COLOUR_WORDS, colourWord } from '../wear';

const WIDE = (156 * Math.PI) / 180;

/** `b`: whose door it is by; −1 — the city's own, over a crossing. */
export interface Eye extends Cam {
  cross: boolean;
  /** The middle of what it sees, tiles; half of its width and height. */
  mid: { x: number; y: number }; half: { x: number; y: number };
  short: string;
  /** Where the camera itself is seen hanging. */
  post: { x: number; y: number };
}
/** `scene`: the house of the murder. Its own camera is broken, or the night would be told by one look. */
export function eyes(city: City, scene: number): Eye[] {
  // The same for the whole of a case, and a case being made asks for them over and over.
  const had = hung.get(city);
  if (had?.scene === scene) return had.eyes;
  const out = hang(city, scene);
  hung.set(city, { scene, eyes: out });
  return out;
}
const hung = new WeakMap<City, { scene: number; eyes: Eye[] }>();
function hang(city: City, scene: number): Eye[] {
  const out: Eye[] = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
    const x = roadX(i) + roadWX(i) / 2, y = roadY(j) + roadWY(j) / 2, range = 10.5, name = `${city.streetsV[i]} — ${city.streetsH[j]}`;
    out.push({ id: out.length + 1, b: -1, x, y, dir: 0, fov: 7, range, name: `перекрёсток ${name}`, short: name, poly: sightPoly(city, x, y, 0, Math.PI * 2, range).slice(1), cross: true, mid: { x, y }, half: { x: range, y: range }, post: { x: roadX(i) + roadWX(i) + 0.4, y: roadY(j) - 0.4 } });
  }
  const own = new Map(city.cams.map((c) => [c.b, c]));
  for (const b of city.buildings) {
    if (b.id === scene) continue;
    const c = own.get(b.id), s = b.front === 'S' ? 1 : -1, dir = (s * Math.PI) / 2, range = 13, name = c?.name ?? b.address;
    const x = c?.x ?? b.door.x + 2, y = c?.y ?? (s > 0 ? b.y + b.h + 0.15 : b.y - 0.15);
    out.push({ id: out.length + 1, b: b.id, x, y, dir, fov: WIDE, range, name, short: name, poly: sightPoly(city, x, y, dir, WIDE, range), cross: false, mid: { x, y: y + s * 6.5 }, half: { x: 12.9, y: 6.7 }, post: { x, y } });
  }
  return out;
}

export interface Pass { p: Person; a: number; b: number; /** When he is taken: the face at its best, or, never shown, halfway. */ t: number; face: boolean; /** The house he went into, and came out of. */ into: number | null; from: number | null }
/** Towards the camera, not away from it. */
export const facing = (cam: Cam, w: { x: number; y: number; dx: number; dy: number }) => {
  const x = cam.x - w.x, y = cam.y - w.y;
  return (w.dx * x + w.dy * y) / ((Math.hypot(w.dx, w.dy) || 1) * (Math.hypot(x, y) || 1));
};
export const TOWARDS = 0.3;

/** Everyone before each camera between t0 and t1: worked out a little at a time, then each camera's when first asked for. */
export function* passes(city: City, cams: Eye[], t0: number, t1: number): Generator<void, (i: number) => Pass[], unknown> {
  const rows: CamRow[][] = yield* recordings(city, cams, t0, t1);
  const done: Pass[][] = [];
  return (i) => (done[i] ??= passesOf(city, cams[i], rows[i], t1));
}
/** One man on these cameras, at once. */
export function onTape(city: City, cams: Eye[], p: Person, t0: number, t1: number): (Pass & { eye: Eye })[] {
  const job = recordings(city, cams, t0, t1, [p]);
  let r = job.next();
  while (!r.done) r = job.next();
  return r.value.flatMap((rows, i) => passesOf(city, cams[i], rows, t1).map((q) => ({ ...q, eye: cams[i] }))).sort((a, b) => a.t - b.t);
}
function passesOf(city: City, cam: Eye, rows: CamRow[], t1: number): Pass[] {
  const out: Pass[] = [], last = new Map<number, Pass>();
  for (const r of rows) {
    const p = city.people[r.pid], old = last.get(r.pid);
    if (old && r.t <= old.b + 6) continue; // a tree in the way, the same walk
    let b = r.t, t = -1, best = 0, lost = 0, into: number | null = null;
    for (let s = r.t; s <= t1 && lost < 6; s++) {
      const w = locateThen(city, p, s);
      if (w.car) break;
      if (w.b >= 0) { into = w.b; break; }
      if (!inCone(city, cam, w.x, w.y)) { lost++; continue; }
      if (s - r.t > 600) break;
      lost = 0; b = s;
      const f = facing(cam, w), score = f - Math.hypot(w.x - cam.x, w.y - cam.y) / cam.range / 2;
      if (f > TOWARDS + 0.05 && (t < 0 || score > best)) { best = score; t = s; }
    }
    if (b - r.t < 1) continue;
    const q: Pass = { p, a: r.t, b, t: t < 0 ? (r.t + b) / 2 : t, face: t >= 0, into: lost < 5 ? into : null, from: null };
    for (let s = 1; s < 5 && q.from === null; s++) { const w = locateThen(city, p, r.t - s); if (w.b >= 0) q.from = w.b; }
    out.push(q); last.set(r.pid, q);
  }
  return out.sort((x, y) => x.t - y.t);
}

// ---- signs ----

export type Field = 'sex' | 'tall' | 'cloth' | 'head';
export interface Option { id: string; label: string; colour?: string; fits: (p: Person, face: boolean) => boolean }
const HEAD: [string, string][] = [['', 'без шапки'], ['hood', 'капюшон'], ['beanie', 'шапка'], ['hat', 'шляпа'], ['cap', 'кепка']];
/**
 * Only what surely does not fit is put aside: from behind nobody is a man or a woman for certain, and height off a
 * camera is good to some four centimetres. `palette`: the colours the cloth words are painted in.
 */
export const fieldsOf = (palette: string[]): { id: Field; name: string; any: string; options: Option[] }[] => [
  { id: 'sex', name: 'Кто', any: 'любой', options: [{ id: 'm', label: 'мужчина', fits: (p, f) => !f || p.sex === 'm' }, { id: 'f', label: 'женщина', fits: (p, f) => !f || p.sex === 'f' }] },
  { id: 'tall', name: 'Рост', any: 'любой', options: [{ id: 'low', label: 'низкий', fits: (p) => p.height <= 172 }, { id: 'mid', label: 'средний', fits: (p) => p.height > 164 && p.height < 187 }, { id: 'high', label: 'высокий', fits: (p) => p.height >= 179 }] },
  { id: 'cloth', name: 'Одежда', any: 'любая', options: COLOUR_WORDS.map(([, one], i) => ({ id: String(i), label: one, colour: palette[i], fits: (p) => colourWord(p) === one })) },
  { id: 'head', name: 'Голова', any: 'любая', options: HEAD.map(([id, label]) => ({ id, label, fits: (p) => (dressed(p).hat ?? '') === id })) },
];
export const headOf = (p: Person) => headName(dressed(p)) || 'без шапки';

/** Doors on his way (`k` 1: on from the pass, −1: before it) whose recordings are not had yet, the likeliest first: places in `net`. */
export function doorsOn(city: City, net: Eye[], r: { p: Person; a: number; b: number }, k: number, had: (i: number) => boolean): number[] {
  const w = locate(city, r.p, k > 0 ? r.b : r.a), n = Math.hypot(w.dx, w.dy) || 1, out: { i: number; d: number }[] = [];
  net.forEach((c, i) => {
    if (c.cross || had(i)) return;
    const x = c.x - w.x, y = c.y - w.y, d = Math.hypot(x, y), cos = ((x * w.dx + y * w.dy) * k) / ((d || 1) * n);
    // A house across the pavement is as likely as one further on.
    if (d < 48 && (cos > 0 || d < 12)) out.push({ i, d: d * (2 - cos) });
  });
  return out.sort((a, b) => a.d - b.d).slice(0, 3).map((q) => q.i);
}

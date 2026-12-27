/**
 * Lab: the cameras of the tape and who passed each of them. The game's own cameras see wider here, and one more hangs
 * over every crossing (all round) and by every street door that has none. A pass: from coming into view to leaving it, and the moment the face shows best.
 */
import { inCone, recordings, type CamRow } from '../../src/city/cams';
import { dressed, headName, NX, NY, roadWX, roadWY, roadX, roadY, sightPoly, type Cam, type City, type Person } from '../../src/city/gen';
import { tallWord } from '../../src/city/case';
import { locate, realize } from '../../src/city/move';
import { COLOUR_WORDS, colourWord } from '../../src/city/wear';

export const T0 = 20 * 3600, T1 = 22 * 3600 + 600;
const WIDE = (156 * Math.PI) / 180;

export interface Eye extends Cam { cross: boolean; /** The middle of what it sees, tiles; half of its width and height. */ mid: { x: number; y: number }; half: { x: number; y: number }; short: string }
export function eyes(city: City): Eye[] {
  const has = new Set(city.cams.map((c) => c.b));
  const doors: Cam[] = city.buildings.filter((b) => !has.has(b.id)).map((b) => ({ id: 0, b: b.id, x: b.door.x + 2, y: b.front === 'S' ? b.y + b.h + 0.15 : b.y - 0.15, dir: 0, fov: 1, range: 1, name: b.address, poly: [] }));
  const out: Eye[] = [...city.cams, ...doors].map((c) => {
    const s = city.buildings[c.b].front === 'S' ? 1 : -1, dir = (s * Math.PI) / 2, range = 13;
    return { ...c, dir, fov: WIDE, range, poly: sightPoly(city, c.x, c.y, dir, WIDE, range), cross: false, mid: { x: c.x, y: c.y + s * 6.5 }, half: { x: 12.9, y: 6.7 }, short: c.name };
  });
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
    const x = roadX(i) + roadWX(i) / 2, y = roadY(j) + roadWY(j) / 2, range = 10.5, name = `${city.streetsV[i]} — ${city.streetsH[j]}`;
    out.push({ id: out.length + 1, b: -1, x, y, dir: 0, fov: 7, range, name: `перекрёсток ${name}`, short: name, poly: sightPoly(city, x, y, 0, Math.PI * 2, range).slice(1), cross: true, mid: { x, y }, half: { x: range, y: range } });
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

/** Everyone before each camera; one camera's are worked out when it is first asked for. */
export function passes(city: City, cams: Eye[]): (i: number) => Pass[] {
  const job = recordings(city, cams, T0, T1);
  let rows: CamRow[][] | undefined;
  for (;;) { const r = job.next(); if (r.done) { rows = r.value; break; } }
  const done: Pass[][] = [];
  return (i) => {
    if (done[i]) return done[i];
    const cam = cams[i], out: Pass[] = [], last = new Map<number, Pass>();
    for (const r of rows![i]) {
      const p = city.people[r.pid], old = last.get(r.pid);
      if (old && r.t <= old.b + 6) continue; // a tree in the way, the same walk
      realize(city, p);
      let b = r.t, t = -1, best = 0, lost = 0, into: number | null = null;
      for (let s = r.t; s <= T1 && lost < 6; s++) {
        const w = locate(city, p, s);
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
      for (let s = 1; s < 5 && q.from === null; s++) { const w = locate(city, p, r.t - s); if (w.b >= 0) q.from = w.b; }
      out.push(q); last.set(r.pid, q);
    }
    return (done[i] = out.sort((x, y) => x.t - y.t));
  };
}

// ---- signs ----

export type Field = 'sex' | 'tall' | 'cloth' | 'head';
export interface Option { id: string; label: string; colour?: string; fits: (p: Person, face: boolean) => boolean }
const HEAD: [string, string][] = [['', 'без шапки'], ['hood', 'капюшон'], ['beanie', 'шапка'], ['hat', 'шляпа'], ['cap', 'кепка']];
/**
 * Only what surely does not fit is put aside: from behind nobody is a man or a woman for certain, and height off a
 * camera is good to some four centimetres.
 */
export const FIELDS: { id: Field; name: string; any: string; options: Option[] }[] = [
  { id: 'sex', name: 'Кто', any: 'любой', options: [{ id: 'm', label: 'мужчина', fits: (p, f) => !f || p.sex === 'm' }, { id: 'f', label: 'женщина', fits: (p, f) => !f || p.sex === 'f' }] },
  { id: 'tall', name: 'Рост', any: 'любой', options: [{ id: 'low', label: 'низкий', fits: (p) => p.height <= 172 }, { id: 'mid', label: 'средний', fits: (p) => p.height > 164 && p.height < 187 }, { id: 'high', label: 'высокий', fits: (p) => p.height >= 179 }] },
  { id: 'cloth', name: 'Одежда', any: 'любая', options: [] },
  { id: 'head', name: 'Голова', any: 'любая', options: HEAD.map(([id, label]) => ({ id, label, fits: (p) => (dressed(p).hat ?? '') === id })) },
];
export function clothOptions(palette: string[]) {
  FIELDS[2].options = COLOUR_WORDS.map(([, one], i) => ({ id: String(i), label: one, colour: palette[i], fits: (p) => colourWord(p) === one }));
}
/** What the case has on him by the time the tapes are looked through: which sign, and who says so. */
export function fromCase(K: Person): Record<Field, { id: string; src: string }> {
  const w = tallWord(K.height, K.sex === 'f'), cloth = COLOUR_WORDS.findIndex(([, one]) => one === colourWord(K));
  return {
    sex: { id: K.sex, src: 'след подошвы' }, tall: { id: /^выс/.test(w) ? 'high' : /^нев/.test(w) ? 'low' : 'mid', src: 'сосед' },
    cloth: { id: String(cloth), src: 'волокна на ноже' }, head: { id: dressed(K).hat ?? '', src: 'сосед' },
  };
}
export const headOf = (p: Person) => headName(dressed(p)) || 'без шапки';

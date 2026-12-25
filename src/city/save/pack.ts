/**
 * Saves: live things as plain JSON and back. People's timelines (paths a tile at a time, times a step at a
 * time) and the snow (a level a tile) are the only bulky ones: a path is mostly straight runs, a walk's times
 * are one pace with a few waits in it, the snow lies in long even stretches — so each is kept as its runs.
 */
import type { Car, Place, Seg } from '../gen';

// ---- numbers ----

/** JSON has no Infinity («till further notice»): null stands for it. */
export const packT = (t: number): number | null => (t === Infinity ? null : t);
export const unpackT = (t: number | null): number => t ?? Infinity;

/** A list whose steps repeat: its first value, then each step and how many times over. */
export function packRuns(xs: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < xs.length; i++) {
    if (!i) { out.push(xs[0]); continue; }
    const d = xs[i] - xs[i - 1];
    if (out.length > 1 && out[out.length - 2] === d) out[out.length - 1]++;
    else out.push(d, 1);
  }
  return out;
}
export function unpackRuns(runs: number[]): Int32Array {
  const out: number[] = [];
  if (runs.length) out.push(runs[0]);
  for (let i = 1; i < runs.length; i += 2) for (let n = runs[i + 1]; n > 0; n--) out.push(out[out.length - 1] + runs[i]);
  return Int32Array.from(out);
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const CODE = new Map([...ABC].map((c, i) => [c, i]));
/** Levels 0..63 as text: each run is its level and its length (five bits a character, 32 — there is more). */
export function packLevels(xs: ArrayLike<number>): string {
  let out = '';
  for (let i = 0; i < xs.length;) {
    let n = 1;
    while (i + n < xs.length && xs[i + n] === xs[i]) n++;
    out += ABC[xs[i]];
    i += n;
    for (; n > 31; n >>>= 5) out += ABC[32 | (n & 31)];
    out += ABC[n];
  }
  return out;
}
/** Into `out`; false (and nothing promised of `out`) if the text is not `out.length` levels long. */
export function unpackLevels(s: string, out: Uint8Array): boolean {
  let at = 0;
  for (let i = 0; i < s.length;) {
    const v = CODE.get(s[i++]);
    let n = 0, more = true;
    for (let k = 0; more; k += 5) { const q = CODE.get(s[i++] ?? ''); if (q === undefined) return false; n |= (q & 31) << k; more = q > 31; }
    if (v === undefined || at + n > out.length) return false;
    out.fill(v, at, at += n);
  }
  return at === out.length;
}

// ---- timelines ----

/** A walk's times: when he is at the first tile, seconds a tile, and his waits as [tile, seconds, …]. */
type Pace = { at: number; step: number; waits: number[] } | { ats: number[]; gos: number[] };
export type SegSave =
  | { k: 's'; p: Place; a: number; z: number | null }
  | { k: 'w'; w: number[]; a: number; z: number | null; t: Pace }
  | { k: 'i'; b: number; w: number[]; a: number; z: number | null; t: Pace }
  | { k: 'r'; c: number | [string, number, number, number]; a: number; z: number | null };

const EPS = 1e-6;
function packPace(at: ArrayLike<number>, go: ArrayLike<number>): Pace {
  const n = at.length, step = n > 1 ? at[1] - go[0] : 1, waits: number[] = [];
  let even = true;
  for (let i = 0; i < n && even; i++) {
    if (i && Math.abs(at[i] - go[i - 1] - step) > EPS) even = false;
    if (go[i] - at[i] > EPS) waits.push(i, go[i] - at[i]);
    else if (at[i] - go[i] > EPS) even = false;
  }
  return even && n ? { at: at[0], step, waits } : { ats: Array.from(at), gos: Array.from(go) };
}
function unpackPace(p: Pace, n: number): { at: Float64Array; go: Float64Array } {
  if ('ats' in p) return { at: Float64Array.from(p.ats), go: Float64Array.from(p.gos) };
  const at = new Float64Array(n), go = new Float64Array(n);
  // Counted from the last wait, not added up a tile at a time: the times come out as they were made.
  let from = p.at, i0 = 0;
  for (let i = 0, w = 0; i < n; i++) {
    at[i] = go[i] = from + (i - i0) * p.step;
    if (p.waits[w] === i) { go[i] += p.waits[w + 1]; from = go[i]; i0 = i; w += 2; }
  }
  return { at, go };
}

/** `carId`: the number of a car still in the game; -1 — it has gone, and only where it was is kept. */
export function packSegs(segs: Seg[], carId: (c: Car) => number): SegSave[] {
  return segs.map((s): SegSave => {
    const a = s.t0, z = packT(s.t1);
    if (s.k === 'stay') return { k: 's', p: s.place, a, z };
    if (s.k === 'walk') return { k: 'w', w: packRuns(s.path), a, z, t: packPace(s.at, s.go) };
    if (s.k === 'iwalk') return { k: 'i', b: s.b, w: packRuns(s.path), a, z, t: packPace(s.at, s.at) };
    const id = carId(s.car);
    return { k: 'r', c: id >= 0 ? id : [s.car.color, s.car.x, s.car.y, s.car.a], a, z };
  });
}
export function unpackSegs(segs: SegSave[], carOf: (id: number) => Car | undefined): Seg[] {
  return segs.map((s): Seg => {
    const t0 = s.a, t1 = unpackT(s.z);
    if (s.k === 's') return { k: 'stay', place: s.p, t0, t1 };
    if (s.k === 'r') {
      if (typeof s.c !== 'number') { const [color, x, y, a] = s.c; return { k: 'ride', car: { color, x, y, a }, t0, t1 }; }
      const car = carOf(s.c);
      if (!car) throw new Error(`save: no car ${s.c}`);
      return { k: 'ride', car, t0, t1 };
    }
    const path = unpackRuns(s.w), { at, go } = unpackPace(s.t, path.length);
    return s.k === 'w' ? { k: 'walk', path, t0, t1, at, go } : { k: 'iwalk', b: s.b, path, t0, t1, at };
  });
}

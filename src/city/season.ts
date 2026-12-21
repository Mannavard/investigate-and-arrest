/**
 * The season the town is drawn in, and its weather. Winter (the default for the holidays): snow instead of
 * rain, snow on the lawns and roofs, the pavements and roads under snow that the plows clear, the New Year
 * lights. Autumn: the rain. ?season=autumn|winter picks one (?winter=0 is autumn). The people are made the
 * same in any season: what they own stays theirs, the weather decides what they put on (gen.ts dressed).
 * No imports from the painters: they import this.
 */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type Weather = 'snow' | 'rain' | 'clear';
const q = new URLSearchParams(location.search);
export const SEASON: Season = (['winter', 'spring', 'summer', 'autumn'] as Season[]).find((s) => s === q.get('season')) ?? (q.get('winter') === '0' ? 'autumn' : 'winter');
/** What falls from the sky this season (spring and summer have no look of their own yet: clear sky, rain's town). */
export const WEATHER: Weather = SEASON === 'winter' ? 'snow' : SEASON === 'autumn' ? 'rain' : 'clear';
export const WINTER = SEASON === 'winter';

/** Snow in the shade of the night (the light map tints it further): fresh, its shadowed side, deep shade, the glint. */
export const SNOW = '#dde2ec';
export const SNOW_LO = '#c2c8d6';
export const SNOW_SH = '#a3aac0';
export const SNOW_HI = '#f2f4f8';

type Ctx = CanvasRenderingContext2D;
const hash = (x: number, y: number, s = 0) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);

/** Fresh snow over a rectangle: the even white, a few soft dimples and glints, fixed per place. */
export function snowRect(g: Ctx, x: number, y: number, w: number, h: number, seed = 0) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  g.fillStyle = SNOW;
  g.fillRect(x, y, w, h);
  const n = Math.max(1, Math.round((w * h) / 22));
  for (let k = 0; k < n; k++) {
    const hh = hash(k, seed, x * 31 + y);
    g.fillStyle = hh % 5 === 0 ? SNOW_HI : SNOW_LO;
    g.fillRect(x + (hh % w), y + ((hh >>> 9) % h), hh % 3 === 0 ? 2 : 1, 1);
  }
}

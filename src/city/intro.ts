/**
 * The opening, once per new city: one street under the snow (or the season's rain), and the words under it. Each
 * line is played out in the picture: the windows light up, the camera catches those who go by, one of them kills
 * and walks home, the detective comes. The last is the call itself; then the night begins.
 *
 * Drawn from nothing but the line's number and the seconds since it came, so any moment can be shown by itself.
 * The other takes (the wall of cameras, the detective's window) are on the branch lab/intro.
 */
import { addCss } from './ui/dom';
import { P, onSize, unit } from './frame';
import { hintCap, hintMouse } from './keyhints';
import { WEATHER, WINTER } from './season';

type G = CanvasRenderingContext2D;
/** What lies along the top of roofs and sills: snow in winter, else the bare edge. */
const ROOF = WINTER ? '#d5cedb' : '#5a5573', LEDGE = WINTER ? P.ash : P.slate;
const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const noise = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** A round pool of light in three steps, on the art's own pixels. */
function glow(g: G, x: number, y: number, rx: number, ry: number, rgb: string, a: number, floor = 1e9) {
  g.fillStyle = `rgba(${rgb},${a})`;
  for (const k of [1, .72, .45]) for (let j = -Math.round(ry * k); j <= ry * k; j++) { if (y + j >= floor) break; const r = Math.round(rx * k * Math.sqrt(1 - (j / (ry * k)) ** 2)); if (r > 0) g.fillRect(Math.round(x) - r, Math.round(y) + j, r * 2, 1); }
}

// ---- people ---------------------------------------------------------------------------------------
const BODY = ['..hhhh..', '..hhhh..', '..hhff..', '...fff..', '..ssss..', '.cccccc.', '.cccccc.', '.ccdccc.', '.ccdccc.', '.ccdccc.', '.ccdfcc.', '.cccccc.', '.cccccc.', '.cccccc.'];
const HAT = ['..kkkk..', '..kkkk..', '.kkkkkkk'];
interface Look { h: string; f: string; c: string; d: string; s: string; hat?: boolean }
const LOOKS: Look[] = [
  { h: '#35222e', f: '#bf8a68', c: '#6a4a52', d: '#4d343f', s: '#a8383a' },
  { h: '#8a4a3a', f: '#d9a27c', c: '#4c5680', d: '#374066', s: '#e0a050' },
  { h: '#201c33', f: '#a8704f', c: '#5d6650', d: '#444c3d', s: '#aaa5b4' },
  { h: '#aaa5b4', f: '#d9a27c', c: '#59506f', d: '#413a56', s: '#837f9c' },
];
const DET: Look = { h: '#35222e', f: '#d9a27c', c: '#a06a48', d: '#7a4c38', s: '#f4e6c8', hat: true };
const KILLER: Look = { h: '#0d0b15', f: '#35222e', c: '#0d0b15', d: '#0d0b15', s: '#0d0b15' };
/** Feet at y; `walk` in seconds, or null when he stands. */
function man(g: G, x: number, y: number, dir: number, walk: number | null, L: Look) {
  x = Math.round(x);
  const k = walk === null ? -1 : Math.floor(walk * 6) % 4, up = k === 1 || k === 3 ? 1 : 0;
  const top = y - 20 - up;
  const row = (r: string, j: number) => { for (let i = 0; i < 8; i++) { const c = r[dir > 0 ? i : 7 - i]; if (c !== '.') rect(g, x - 4 + i, top + j, 1, 1, c === 'k' ? '#35222e' : (L as unknown as Record<string, string>)[c]); } };
  BODY.forEach((r, j) => row(r, j));
  if (L.hat) HAT.forEach((r, j) => row(r, j - 1));
  const leg = L === KILLER ? '#0d0b15' : '#201c33';
  const [a, b] = k < 0 ? [-2, 1] : k === 0 ? [-3, 2] : k === 2 ? [-3, 2] : [-1, 0];
  for (const [lx, back] of [[a, 1], [b, 0]] as const) { rect(g, x + lx, y - 6 - up, 2, 6 + (k < 0 ? 0 : up), leg); rect(g, x + lx + (dir > 0 ? 0 : -1), y - 1 - (up && back ? 1 : 0), 3, 1, leg); }
}

// ---- rooms behind the windows ---------------------------------------------------------------------
const SIL = '#55303a', SIL2 = '#7a4438';
const head = (g: G, x: number, y: number, c = SIL) => { rect(g, x, y, 5, 6, c); rect(g, x + 1, y - 1, 3, 1, c); rect(g, x + 1, y + 6, 3, 1, c); };
function room(g: G, kind: string, x: number, y: number, t: number) {
  const w = 24, h = 24;
  rect(g, x - 2, y - 2, w + 4, h + 4, P.ink);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind === 'dark') {
    rect(g, x, y, w, h, '#1d1930'); for (let i = 0; i < 9; i++) rect(g, x + 14 - i, y + 3 + i, 3, 1, '#2b2743');
  } else if (kind === 'tv') {
    const f = noise(Math.floor(t * 5), 3) > 0.5;
    rect(g, x, y, w, h, f ? '#4a5a86' : '#3d4a74'); rect(g, x, y + 15, 14, 9, '#201c33'); head(g, x + 5, y + 8, '#201c33'); rect(g, x + 19, y + 9, 2, 9, '#c9d6f0'); rect(g, x + 18, y + 18, 6, 6, '#201c33');
  } else {
    rect(g, x, y, w, h, P.amber); rect(g, x, y, w, 8, '#eab566'); rect(g, x, y + 19, w, 5, P.copper);
    if (kind === 'dinner') { // two plates, one chair empty
      rect(g, x + 11, y, 1, 4, SIL); rect(g, x + 8, y + 4, 7, 2, SIL); rect(g, x + 9, y + 6, 5, 1, '#fff3d6');
      rect(g, x + 5, y + 17, 14, 2, SIL); rect(g, x + 7, y + 19, 1, 5, SIL); rect(g, x + 16, y + 19, 1, 5, SIL); rect(g, x + 7, y + 16, 3, 1, P.bone); rect(g, x + 14, y + 16, 3, 1, P.bone);
      head(g, x + 1, y + 9); rect(g, x, y + 8, 2, 8, SIL); rect(g, x, y + 16, 5, 8, SIL); rect(g, x + 21, y + 12, 1, 12, SIL2); rect(g, x + 19, y + 19, 3, 1, SIL2);
    } else if (kind === 'cook') {
      const s = Math.floor(t * 2) % 2; rect(g, x + 14, y + 2, 8, 5, SIL2); head(g, x + 6, y + 6); rect(g, x + 4, y + 13, 9, 11, SIL); rect(g, x + 12, y + 14 + s, 5, 2, SIL); rect(g, x + 15, y + 17, 9, 7, SIL2); rect(g, x + 17, y + 14, 5, 3, SIL);
      rect(g, x + 18 + s, y + 10, 1, 3, P.bone);
    } else if (kind === 'read') {
      rect(g, x + 2, y + 5, 5, 3, P.bone); rect(g, x + 4, y + 8, 1, 16, SIL); head(g, x + 11, y + 9); rect(g, x + 9, y + 16, 10, 8, SIL); rect(g, x + 7, y + 17, 4, 3, P.bone); rect(g, x + 18, y + 10, 4, 14, SIL2);
    } else if (kind === 'pair' || kind === 'blow') {
      const b = kind === 'blow'; head(g, x + 3, y + 7); rect(g, x + 2, y + 14, 7, 10, SIL);
      if (b) rect(g, x + 8, y + 8, 3, 7, SIL), rect(g, x + 10, y + 5, 2, 5, SIL); else rect(g, x + 8, y + 15, 2, 6, SIL);
      const d = b ? 5 : 0; head(g, x + 15 + (b ? 2 : 0), y + 7 + d); rect(g, x + 14 + (b ? 1 : 0), y + 14 + d, 7, 12, SIL);
    } else if (kind === 'watch') { // a neighbour close to the glass
      head(g, x + 9, y + 8); rect(g, x + 7, y + 15, 10, 9, SIL); rect(g, x, y, 4, h, '#bf6f48'); rect(g, x + 20, y, 4, h, '#bf6f48');
    } else if (kind === 'scene') {
      rect(g, x + 14, y + 4, 5, 2, '#35222e'); rect(g, x + 15, y + 6, 4, 4, SIL); rect(g, x + 13, y + 10, 8, 14, '#35222e'); rect(g, x, y + 18, 24, 1, P.bone); for (let i = 0; i < 24; i += 6) rect(g, x + i, y + 18, 3, 1, P.alarm);
    }
  }
  rect(g, x + 11, y, 2, h, P.ink); if (kind === 'dark') rect(g, x, y + 9, w, 1, P.ink);
  g.restore();
  rect(g, x - 3, y + h + 2, w + 6, 2, LEDGE);
}

// ---- the street -----------------------------------------------------------------------------------
const GLY: Record<string, string[]> = { Б: ['#####', '#....', '####.', '#...#', '####.'], А: ['.###.', '#...#', '#####', '#...#', '#...#'], Р: ['####.', '#...#', '####.', '#....', '#....'] };
function word(g: G, s: string, x: number, y: number, c: string) { [...s].forEach((ch, n) => GLY[ch].forEach((r, j) => [...r].forEach((b, i) => { if (b === '#') rect(g, x + n * 7 + i, y + j, 1, 1, c); }))); }
function sky(g: G, w: number, base: number) { ['#15121f', '#1a1629', '#201c33', '#2b2743', '#3a2b40'].forEach((c, i) => rect(g, 0, base * i / 5, w, base, c)); }
function farTown(g: G, w: number, base: number, tall: number) {
  for (let x = -8, i = 0; x < w; i++) {
    const bw = 24 + Math.floor(noise(i, 1) * 22), h = Math.round(tall * (0.5 + noise(i, 2) * 0.5)), y = base - h;
    rect(g, x, y, bw, h, '#2f2a48'); rect(g, x, y, bw, 1, '#4a4768');
    for (let a = y + 6; a < base; a += 9) for (let b = x + 4; b < x + bw - 5; b += 7) rect(g, b, a, 3, 4, noise(a - base, b - x + i * 50) < 0.09 ? '#a8713f' : '#201c33');
    x += bw + 2;
  }
}
function snow(g: G, w: number, h: number, t: number, n = 90) { for (let i = 0; i < n; i++) { const far = i % 3 === 0, v = far ? 9 : 17; const y = (noise(i, 8) * h + t * v) % h, x = (noise(i, 9) * w + Math.sin(t * 0.7 + i) * 3 + w) % w; rect(g, x, y, 1, 1, far ? '#837f9c' : P.bone); } }
function rain(g: G, w: number, h: number, t: number) {
  for (let i = 0; i < 150; i++) {
    const y = (noise(i, 8) * h + t * (230 + (i % 5) * 25)) % h, x = (((noise(i, 9) * w - t * 50) % w) + w) % w, l = 3 + (i % 3);
    for (let k = 0; k < l; k++) rect(g, x + k * .22, y - k, 1, 1, i % 3 ? 'rgba(165,185,225,.22)' : 'rgba(165,185,225,.42)');
  }
}
function car(g: G, x: number, y: number, dir: number, body: string, police: boolean, t: number, lights: boolean) {
  const X = (dx: number, w: number) => dir > 0 ? x + dx : x - dx - w;
  const r = (dx: number, dy: number, w: number, h: number, c: string) => rect(g, X(dx, w), y + dy, w, h, c);
  if (lights) { g.globalAlpha = .13; for (let i = 0; i < 34; i++) r(22 + i, -8 - i * .1, 1, 7 + i * .25, P.glow); g.globalAlpha = 1; }
  r(-23, -10, 46, 8, P.ink); r(-14, -17, 27, 8, P.ink); r(-22, -9, 44, 6, body); r(-13, -16, 25, 7, body); r(-13, -17, 25, 1, P.bone);
  r(-11, -14, 10, 5, '#2b2743'); r(1, -14, 9, 5, '#2b2743'); r(-22, -9, 44, 1, 'rgba(244,230,200,.25)');
  if (police) { r(-22, -6, 44, 2, '#374066'); const on = Math.floor(t * 3) % 2; r(-4, -19, 4, 2, on ? P.alarm : '#55303a'); r(0, -19, 4, 2, on ? '#2f3f73' : '#6f9bf0'); }
  r(20, -8, 2, 3, lights ? '#fff3d6' : P.ash); r(-22, -8, 2, 3, P.red);
  for (const wx of [-15, 9]) { r(wx, -5, 7, 6, P.ink); r(wx + 2, -3, 3, 2, P.steel); }
}
/** Where the core of the picture is: house in the middle, the office to its left, the bar on the corner. */
function street(g: G, w: number, h: number, b: number, t: number, T: number) {
  const base = h - 26, cx = Math.round(w / 2) - 6;
  sky(g, w, base); farTown(g, w, base, 128);
  // Neighbouring fronts, out to the edges of any screen.
  for (const [s, from] of [[-1, cx - 168], [1, cx + 168]] as const) for (let k = 0, x = from; x > -80 && x < w + 80; k++, x += s * 72) {
    const hh = 74 + Math.floor(noise(k, s + 5) * 40), l = s < 0 ? x - 70 : x; rect(g, l, base - hh, 70, hh, '#1d1930'); rect(g, l - 1, base - hh, 72, 2, LEDGE);
    for (let a = base - hh + 10; a < base - 14; a += 17) for (let c = 0; c < 4; c++) rect(g, l + 8 + c * 15, a, 8, 10, noise(a, c + k * 9 + s) < 0.16 ? '#a8713f' : '#15121f');
  }
  // Dusk to night: how many are still up.
  const lit = (i: number) => b === 0 ? t > 0.5 + i * 0.45 : true;
  // The office.
  const ox = cx - 166; rect(g, ox, base - 138, 84, 138, '#252039'); rect(g, ox - 2, base - 140, 88, 3, LEDGE); rect(g, ox - 2, base - 137, 88, 1, P.ink);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { const x = ox + 7 + c * 15, y = base - 128 + r * 19, desk = r === 2 && c === 3, on = desk ? b < 2 : (b < 2 && noise(r, c + 40) < 0.22 && lit(r + c)); rect(g, x, y, 10, 12, on ? '#b7b48c' : '#1a1629'); if (desk && on) { rect(g, x + 1, y + 5, 3, 3, SIL); rect(g, x, y + 8, 5, 4, SIL); rect(g, x + 6, y + 6, 3, 3, '#4a5a86'); } }
  rect(g, ox + 34, base - 17, 16, 17, P.ink);
  // The bar.
  const bx = cx + 80; rect(g, bx, base - 58, 82, 58, '#35222e'); rect(g, bx - 1, base - 60, 84, 3, LEDGE); rect(g, bx, base - 57, 82, 1, P.ink);
  const open = b < 3, sign = open && lit(3) && !(b === 0 && t < 2.4 && Math.floor(t * 12) % 2);
  rect(g, bx + 28, base - 54, 27, 11, P.ink); word(g, 'БАР', bx + 32, base - 51, sign ? P.alarm : '#55303a');
  rect(g, bx + 8, base - 36, 44, 24, P.ink); rect(g, bx + 10, base - 34, 40, 20, open && lit(3) ? P.copper : '#1d1930');
  if (open && lit(3)) { rect(g, bx + 10, base - 34, 40, 6, '#d98a50'); for (let i = 0; i < 8; i++) rect(g, bx + 13 + i * 4, base - 31, 2, 4, i % 3 ? SIL : '#5d6650'); for (const i of [4, 14, 29]) { head(g, bx + 10 + i, base - 27); rect(g, bx + 9 + i, base - 20, 7, 6, SIL); } }
  rect(g, bx + 60, base - 28, 14, 28, P.ink); rect(g, bx + 62, base - 26, 10, 26, '#55303a'); rect(g, bx + 64, base - 23, 6, 9, open ? P.amber : '#201c33');
  // The house: three floors, the door in the middle.
  const hx = cx - 74, top = base - 134; rect(g, hx, top, 148, 134, '#3b2e47'); for (let y = top + 5; y < base; y += 5) for (let x = hx + (y % 2) * 6; x < hx + 146; x += 12) if (noise(x - hx, y - base) < 0.4) rect(g, x, y, 6, 1, '#463752');
  rect(g, hx - 3, top - 3, 154, 5, '#2b2743'); rect(g, hx - 3, top - 5, 154, 3, ROOF); rect(g, hx + 20, top - 16, 11, 11, '#2b2743'); rect(g, hx + 19, top - 18, 13, 2, ROOF);
  for (let k = 0; k < 7; k++) { const s = (T * 5 + k * 6) % 40; g.globalAlpha = .35 * (1 - s / 40); rect(g, hx + 23 + s * .4 + Math.sin(k + T) * 1.5, top - 20 - s * .6, 4, 3, P.ash); } g.globalAlpha = 1;
  rect(g, hx, base - 46, 148, 2, '#2b2743'); rect(g, hx, base - 90, 148, 1, '#2b2743');
  const plan = [['cook', 'dark', 'tv', 'read'], ['dinner', 'dark', 'pair', 'dark']];
  const late = b >= 3;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    let k = plan[r][c]; if (!lit(r * 4 + c)) k = 'dark';
    if (k === 'pair') k = b < 2 ? (lit(6) ? 'read' : 'dark') : b === 2 ? (t < 1.8 ? 'pair' : t < 2.5 ? 'blow' : 'dark') : b === 3 ? 'dark' : 'scene';
    else if (late) { if (b === 3) k = 'dark'; else if ((r === 0 && c === 2) || (r === 1 && c === 1) || (r === 1 && c === 3)) k = t > c * .5 || b > 4 ? 'watch' : 'dark'; else k = 'dark'; }
    room(g, k, hx + 9 + c * 35, base - 126 + r * 44, T);
  }
  const doorOpen = (b === 2 && t > 3.4 && t < 4.6) || b === 5;
  rect(g, cx - 12, base - 34, 24, 34, P.ink); rect(g, cx - 10, base - 32, 20, 32, doorOpen ? (b === 5 ? P.amber : '#0d0b15') : '#55303a'); if (!doorOpen) { rect(g, cx - 7, base - 28, 14, 10, '#35222e'); rect(g, cx + 5, base - 13, 2, 2, P.amber); }
  rect(g, cx - 16, base - 37, 32, 3, '#2b2743'); rect(g, cx - 16, base - 38, 32, 1, ROOF);
  for (const x of [hx + 14, hx + 106]) { rect(g, x, base - 32, 28, 20, P.ink); rect(g, x + 2, base - 30, 24, 16, '#1d1930'); for (let i = 0; i < 4; i++) rect(g, x + 2, base - 28 + i * 4, 24, 1, '#2b2743'); }
  // The pavement and the road.
  rect(g, 0, base, w, 12, WINTER ? '#837f9c' : '#5a5573'); rect(g, 0, base, w, 2, LEDGE); rect(g, 0, base + 10, w, 2, '#4a4768'); rect(g, 0, base + 12, w, 14, '#252039');
  for (let i = 0; i < w; i += 9) { if (noise(i, 4) < .6) rect(g, i, base + 3 + noise(i, 5) * 6, 3, 1, WINTER ? '#aaa5b4' : '#6d6885'); if (noise(i, 6) < .5) rect(g, i, base + 14 + noise(i, 7) * 10, 5, 1, '#3a3558'); }
  // The night comes down on all but what the line is about.
  const dark = b === 2 ? clamp(t / 1.5) * .42 : b === 3 ? .34 : b === 4 ? .24 : b === 5 ? .2 : 0;
  if (dark) { g.fillStyle = `rgba(13,11,21,${dark})`; g.fillRect(0, 0, w, h); if (b === 2 && t < 2.5) room(g, t < 1.8 ? 'pair' : 'blow', hx + 79, base - 82, T); if (b > 3) room(g, 'scene', hx + 79, base - 82, T); }
  const feet = base + 7;
  // The lamp.
  const lx = cx - 88; g.fillStyle = 'rgba(247,203,124,.13)'; for (let y = 0; y < 62; y++) { const r = 4 + Math.round(y * .5); g.fillRect(lx + 10 - r, base - 57 + y, r * 2, 1); }
  g.fillStyle = 'rgba(247,203,124,.5)'; g.fillRect(lx - 22, base + 4, 64, 3); g.fillRect(lx - 14, base + 7, 48, 2);
  rect(g, lx - 1, base - 62, 2, 68, P.ink); rect(g, lx, base - 62, 12, 2, P.ink); rect(g, lx + 7, base - 60, 7, 2, P.glow); rect(g, lx - 2, base + 3, 4, 3, P.ink); rect(g, lx, base - 63, 14, 1, P.bone);
  // The camera on the corner of the house: its eye goes to and fro.
  const mx = cx + 76, my = base - 50, sw = Math.sin(T * .7) * 14, aim = cx + 40 + sw;
  if (b === 1) { g.fillStyle = 'rgba(160,190,240,.17)'; for (let y = 0; y < 57; y++) { const c = mx - 4 + (aim - mx) * y / 57, r = 1 + y * .36; g.fillRect(Math.round(c - r), my + 4 + y, Math.round(r * 2), 1); } }
  rect(g, mx - 3, my - 3, 5, 2, P.ink); rect(g, mx - 9, my - 1, 11, 6, P.ink); rect(g, mx - 8, my, 9, 4, P.ash); rect(g, mx - 9, my + 1, 2, 3, P.ink); if (Math.floor(T * 2) % 2) rect(g, mx - 1, my + 1, 1, 1, P.alarm);
  // Those who go by, each always the same way.
  const crowd = b < 2 ? 4 : b === 2 && t < 2 ? 4 : 0;
  for (let i = 0; i < crowd; i++) {
    const d = i % 2 ? -1 : 1, v = 15 + i * 2, span = w + 40, x = ((noise(i, 21) * span + d * T * v) % span + span) % span - 20, y = feet - (i % 2) * 3;
    man(g, x, y, d, T + i, LOOKS[i]);
    if (b === 1 && Math.abs(x - aim) < 22) { const c = '#c9d6f0', X = Math.round(x) - 8, Y = y - 25; for (const [a, e] of [[0, 0], [12, 0], [0, 26], [12, 26]]) { rect(g, X + a, Y + e, 5, 1, c); rect(g, X + (a ? 16 : 0), Y + (e ? 22 : 0), 1, 5, c); } }
  }
  // He goes home, and his steps stay behind him.
  if (b >= 2) {
    const go = b === 2 ? Math.max(0, t - 3.9) : 99, x = cx - go * 21;
    if (b > 2 || t > 3.9) for (let s = cx - 6; s > Math.max(0, x); s -= 7) rect(g, s, feet - 1 + (Math.round(s / 7) % 2), 3, 1, '#2b2743');
    if (b === 2 && t > 3.4) man(g, x, feet, -1, t > 3.9 ? t : null, KILLER);
  }
  if (b >= 3) {
    const f = Math.floor(T * 3) % 2; glow(g, cx - 52 + (f ? -5 : 5), base - 4, 78, 58, f ? '217,87,74' : '90,130,240', .085, base + 12);
    car(g, cx - 52, base + 17, 1, '#aaa5b4', true, T, false);
    const a = b === 3 ? ease(t / 2.6) : 1; car(g, cx + 62 + (1 - a) * (w / 2 + 40), base + 19, -1, '#55303a', false, T, b === 3 && t < 3.4);
    if (b > 3 || t > 3.1) { const s = b === 3 ? 0 : b === 4 ? clamp(t / 1.8) : 1; const x = cx + 30 - s * 24; man(g, x, feet, -1, b === 4 && t < 1.8 ? t : null, DET); }
  }
  if (WEATHER === 'snow') snow(g, w, h, T); else if (WEATHER === 'rain') rain(g, w, h, T);
}

// ---- the words ------------------------------------------------------------------------------------
/** How tall the band of words is, art px. */
const BAND = 56;
/** Each line and how long it stays, s: the picture under it needs its time. */
const LINES: [string, number][] = [
  ['В этом городе у каждого свой распорядок: работа, дом, бар на углу, тот, кого ждут к ужину.', 6.5],
  ['Люди ходят одними и теми же улицами. Камеры видят часть из них.', 6],
  ['Иногда один из них убивает — и идёт домой той же дорогой.', 8],
  ['Ты — детектив отдела убийств. Когда звонят ночью, едешь ты.', 6],
  ['Место преступления, соседи, камеры, лаборатория. Найти, арестовать, довести до суда.', 6],
];
const CALL = LINES.length, CALL_HOLD = 6;

const CSS = `
#intro { position: fixed; inset: 0; z-index: 50; overflow: hidden; background: #0d0b15; color: #f4e6c8; font-family: 'Head', monospace; cursor: pointer; user-select: none; transition: opacity 1.6s; }
#intro.gone { opacity: 0; pointer-events: none; }
#intro > canvas { position: absolute; left: 0; top: 0; image-rendering: pixelated; }
#intro .band { position: absolute; left: 0; right: 0; bottom: 0; height: calc(var(--u) * ${BAND}); background: #15121f; box-shadow: 0 calc(var(--u) * -1) 0 #4a4768; }
#intro .line { position: absolute; left: 50%; top: calc(var(--u) * 8); transform: translateX(-50%); width: min(calc(var(--u) * 330), calc(100vw - var(--u) * 16)); text-align: center; text-wrap: balance; font-size: calc(var(--u) * 6.5); line-height: calc(var(--u) * 11); letter-spacing: .5px; }
#intro .line span { opacity: 0; animation: intro-word .25s forwards; }
@keyframes intro-word { to { opacity: 1; } }
#intro .line.call { top: calc(var(--u) * 5); color: #f7cb7c; font-size: calc(var(--u) * 8.5); line-height: calc(var(--u) * 13); }
#intro .line.call small { display: block; color: #d9574a; font-size: calc(var(--u) * 5); line-height: calc(var(--u) * 9); letter-spacing: 1px; }
#intro .dots { position: absolute; left: 50%; bottom: calc(var(--u) * 7); transform: translateX(-50%); display: flex; gap: calc(var(--u) * 3); }
#intro .dots b { width: calc(var(--u) * 2); height: calc(var(--u) * 2); background: #4a4768; }
#intro .dots b.on { background: #e0a050; }
#intro .keys { position: absolute; right: calc(var(--u) * 8); bottom: calc(var(--u) * 4); display: flex; gap: 14px; color: #aaa5b4; font-size: calc(var(--u) * 3.6); }
#intro .keys div { display: flex; gap: 8px; align-items: center; }
#intro .keys div:hover { color: #f7cb7c; }
@media (max-width: 700px) { #intro .line { top: calc(var(--u) * 3); font-size: calc(var(--u) * 5.5); line-height: calc(var(--u) * 9); } #intro .dots { display: none; } }
`;

/**
 * Plays it over the page. A click or a key goes on to the next line, Esc to the game; left alone it goes on by
 * itself. `call`: when and where, or null on a night without a case. `done` runs as it begins to fade.
 */
export function playIntro(call: { at: string; address: string } | null, done: () => void) {
  addCss(CSS);
  const el = document.createElement('div');
  el.id = 'intro';
  el.innerHTML = '<canvas></canvas><div class="band"><div class="line"></div><div class="dots"></div><div class="keys"></div></div>';
  const canvas = el.querySelector('canvas')!, g = canvas.getContext('2d')!;
  const line = el.querySelector<HTMLElement>('.line')!, dots = el.querySelector('.dots')!, keys = el.querySelector('.keys')!;
  const last = call ? CALL : CALL - 1;
  let beat = 0, since = 0, over = false, away = false;
  const begun = performance.now();

  const show = (b: number) => {
    beat = b;
    since = performance.now();
    line.replaceChildren();
    line.classList.toggle('call', b === CALL);
    if (b === CALL) {
      const small = document.createElement('small');
      small.textContent = `ВЫЗОВ · ${call!.at}`;
      line.append(small, call!.address);
    } else LINES[b][0].split(' ').forEach((word, i) => {
      const s = document.createElement('span');
      s.textContent = word;
      s.style.animationDelay = `${150 + i * 130}ms`;
      line.append(s, ' ');
    });
    dots.replaceChildren(...Array.from({ length: last + 1 }, (_, i) => { const d = document.createElement('b'); d.classList.toggle('on', i <= b); return d; }));
  };
  const finish = () => {
    if (over) return;
    over = true;
    removeEventListener('keydown', onKey, true);
    el.classList.add('gone');
    done();
    setTimeout(() => { away = true; el.remove(); }, 1800);
  };
  const next = () => { if (over) return; if (beat < last) show(beat + 1); else finish(); };
  const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === 'Escape') finish(); else next(); };

  const size = () => {
    const u = unit();
    canvas.width = Math.ceil(innerWidth / u);
    canvas.height = Math.max(1, Math.ceil(innerHeight / u) - BAND);
    canvas.style.width = `${canvas.width * u}px`;
    canvas.style.height = `${canvas.height * u}px`;
  };
  const draw = () => {
    if (away) return;
    const now = performance.now();
    if (!over && now - since > (beat === CALL ? CALL_HOLD : LINES[beat][1]) * 1000) next();
    // Those who go by are already on their way when it opens.
    street(g, canvas.width, canvas.height, beat, (now - since) / 1000, 20 + (now - begun) / 1000);
    requestAnimationFrame(draw);
  };

  const key = (cap: HTMLElement, text: string, run: () => void) => {
    const d = document.createElement('div');
    d.append(cap, text);
    d.addEventListener('click', (e) => { e.stopPropagation(); run(); });
    keys.append(d);
  };
  key(hintMouse(), 'Дальше', next);
  key(hintCap('ESC'), 'Пропустить', finish);
  el.addEventListener('click', next);
  addEventListener('keydown', onKey, true);
  document.body.append(el);
  size();
  onSize(size);
  show(0);
  draw();
}

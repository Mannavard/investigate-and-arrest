/** The morning paper before the next call: whom the court has put away, his face behind bars, and what else the city did. */
import '../styles/fonts.css';
import { P, onSize, pixels, unit } from './frame';
import { hintCap } from './keyhints';
import { addCss, el, esc } from './ui/dom';

export interface News { day: string; head: string; lead: string[]; face: HTMLCanvasElement; under: string; brief: string[]; ad: string }

const W = 300, H = 204, U = (n: number) => `calc(var(--n) * ${n})`;
const INK = '#2a2620';
addCss(`
#paper { position: fixed; inset: 0; z-index: 46; background: rgba(7,6,26,.8); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${U(5)}; }
#paper[hidden] { display: none; }
#paper .sheet { position: relative; box-sizing: border-box; width: ${U(W)}; height: ${U(H)}; padding: ${U(8)} ${U(12)}; color: ${INK}; font: ${U(5.4)}/${U(9)} 'Head', monospace; animation: np-in .35s steps(7); }
@keyframes np-in { from { transform: translateY(${U(40)}); opacity: 0; } }
#paper .bg { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; z-index: -1; }
#paper .sheet { isolation: isolate; }
#paper .name { text-align: center; font-size: ${U(13)}; line-height: ${U(21)}; letter-spacing: ${U(1)}; }
#paper .sub { display: flex; justify-content: space-between; border-block: var(--n) solid ${INK}; padding: 0 ${U(2)}; color: #5a5346; font-size: ${U(4)}; }
#paper h2 { margin: ${U(5)} 0 ${U(6)}; font: ${U(11)}/${U(15)} 'Head', monospace; text-align: center; text-wrap: balance; }
#paper .cols { display: grid; grid-template-columns: ${U(76)} 1fr ${U(82)}; gap: ${U(8)}; }
#paper .ph canvas { display: block; width: ${U(74)}; height: ${U(74)}; box-shadow: 0 0 0 var(--n) ${INK}; margin: var(--n); }
#paper .cap { margin-top: ${U(4)}; font-size: ${U(4.6)}; line-height: ${U(8)}; color: #5a5346; }
#paper p { margin: 0 0 ${U(4)}; text-wrap: pretty; }
#paper .side { border-left: var(--n) solid #a39b88; padding-left: ${U(6)}; font-size: ${U(4.8)}; line-height: ${U(8)}; }
#paper .side b { display: block; font-weight: 400; font-size: ${U(6.4)}; line-height: ${U(12)}; }
#paper .ad { margin-top: ${U(5)}; padding: ${U(3)}; box-shadow: inset 0 0 0 var(--n) ${INK}; }
#paper .ft { display: flex; gap: ${U(9)}; color: #aaa5b4; font: ${U(4.2)}/${U(14)} 'Head', monospace; }
#paper .ft > div { display: flex; align-items: center; gap: ${U(3)}; cursor: pointer; } #paper .ft > div:hover { color: #f7cb7c; }
@media (prefers-reduced-motion: reduce) { #paper .sheet { animation: none; } }
`);

/** The threshold a tone has to pass at a dot of the print, -0.5 to 0.5: the grain of newsprint. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

/**
 * A face as newsprint has it, down to the shoulders, behind the bars of his cell and before its lit wall. Nothing of the
 * portrait is shrunk or sharpened: the one loses the eyes, the other makes a mask of him; the grain is the wall's alone. `face`: with nothing behind it.
 */
export function print(face: HTMLCanvasElement): HTMLCanvasElement {
  const N = 148, B = 128, X = 10, Y = 20, UP = 4, tones = ['#2a2620', '#474136', '#6a6253', '#8c8473', '#aba28d', '#c6bda7', '#ddd5c0'], K = tones.length;
  const s = document.createElement('canvas');
  s.width = s.height = B;
  const g = s.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  g.drawImage(face, 0, 0, B, B);
  const d = g.getImageData(0, 0, B, B).data, within = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const there = (x: number, y: number) => x >= 0 && y >= 0 && x < B && y < B && d[(y * B + x) * 4 + 3] > 127;
  // Old film hardly sees red: lips come out dark, not lit.
  const light = (x: number, y: number) => { const i = (y * B + x) * 4; return (d[i] * 0.15 + d[i + 1] * 0.6 + d[i + 2] * 0.25) / 255; };
  const own: number[] = [];
  for (let y = 36; y < 78; y++) for (let x = 48; x < 80; x++) if (there(x, y)) own.push(light(x, y));
  const skin = within(own.sort((a, b) => a - b)[own.length >> 1] ?? 0.5, 0.08, 0.9), mid = Math.max(skin, 0.31 + skin * 0.5);
  // The flash: his skin is brought up to where its shadows can be seen, and everything else goes with it.
  const tone = (l: number) => (l < skin ? (l / skin) * mid : mid + (0.95 - mid) * ((l - skin) / (1 - skin)));
  const c = pixels(N, N, (p) => {
    const dot = (v: number, x: number, y: number, k: number) => tones[Math.floor(within(v * K + BAYER[(y % 4) * 4 + (x % 4)] * k, 0, K - 0.01))];
    // The wall, in the page's own pixels: lit behind him, dark in the corners.
    for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) {
      const r = Math.hypot(x - 74, y - 62) / 104, n = Math.sin(x * 12.9 + y * 78.2) * 43758.5;
      p(x, y, 2, 2, dot(0.74 - r * r * 0.28 + (n - Math.floor(n) - 0.5) * 0.12, x / 2, y / 2, 1.4));
    }
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (there(x, y)) p(X + x, Y + y, 1, 1, dot(tone(light(x, y)), X + x, Y + y, 0));
    // Bars like any bars: evenly set, before him and beside him.
    for (const x of [17, 53, 89, 125]) { p(x, 0, 6, N, tones[0]); p(x + 1, 0, 4, N, tones[3]); p(x + 1, 0, 1, N, tones[5]); p(x + 4, 0, 1, N, tones[2]); }
    p(0, 132, N, 8, tones[0]); p(0, 133, N, 6, tones[3]); p(0, 133, N, 1, tones[5]); p(0, 138, N, 1, tones[2]);
  });
  // Blown up beforehand: where a pixel of the page is an odd number of the screen's, half of it still comes out even.
  const big = document.createElement('canvas');
  big.width = big.height = N * UP;
  const q = big.getContext('2d')!;
  q.imageSmoothingEnabled = false;
  q.drawImage(c, 0, 0, N * UP, N * UP);
  return big;
}

export class Newspaper {
  private el = el('div');
  private way: (() => void) | null = null;
  constructor(private sfx: () => void) {
    this.el.id = 'paper';
    this.el.hidden = true;
    document.body.append(this.el);
    onSize(() => this.fit());
  }
  get open() { return !this.el.hidden; }
  private fit() { this.el.style.setProperty('--n', `${Math.max(1, Math.min(unit() + 1, Math.floor(Math.min((innerWidth - 16) / W, (innerHeight - 90) / (H + 18)))))}px`); }
  /** `way`: lay the way to his cell, if he has one. */
  show(n: News, way: (() => void) | null) {
    this.way = way;
    const sheet = el('div', 'sheet'), cols = el('div', 'cols'), ph = el('div', 'ph'), ft = el('div', 'ft');
    const bg = pixels(W, H, (p) => {
      p(0, 0, W, H, P.ink); p(1, 1, W - 2, H - 2, '#ddd5c0'); p(1, 1, W - 2, 1, '#f0ead8'); p(1, H - 3, W - 2, 2, '#b8af9a');
      for (let i = 0; i < 900; i++) { const a = Math.sin(i * 12.9) * 43758.5, b = Math.sin(i * 78.2) * 24634.6; p(2 + Math.floor((a - Math.floor(a)) * (W - 4)), 2 + Math.floor((b - Math.floor(b)) * (H - 5)), 1, 1, i % 2 ? '#d3cab3' : '#e6dfcc'); }
      // The fold across the middle.
      p(1, H / 2, W - 2, 1, '#cdc4ad'); p(1, H / 2 + 1, W - 2, 1, '#e8e1cf');
    });
    bg.className = 'bg';
    ph.append(print(n.face), el('div', 'cap', esc(n.under)));
    cols.append(ph, el('div', '', n.lead.map((t) => `<p>${esc(t)}</p>`).join('')), el('div', 'side', `<b>Коротко</b>${n.brief.map((t) => `<p>${esc(t)}</p>`).join('')}<div class="ad">${esc(n.ad)}</div>`));
    sheet.append(bg, el('div', 'name', 'Городской вестник'), el('div', 'sub', `<span>${esc(n.day)}</span><span>Утренний выпуск</span>`), el('h2', '', esc(n.head)), cols);
    const cap = (key: string, text: string, run: () => void) => { const c = el('div'); c.append(hintCap(key), text); c.addEventListener('click', run); ft.append(c); };
    cap('E', 'Закрыть', () => this.close());
    if (way) cap('F', 'Проложить путь к камере', () => { this.close(); way(); });
    this.el.replaceChildren(sheet, ft);
    this.el.hidden = false;
    this.fit();
    this.sfx();
  }
  close() { this.el.hidden = true; this.sfx(); }
  key(code: string) { if (/^(Escape|KeyE|Enter|Space)$/.test(code)) this.close(); else if (code === 'KeyF' && this.way) { this.close(); this.way(); } }
}

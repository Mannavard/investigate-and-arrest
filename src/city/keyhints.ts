/**
 * The soft tutorial: pixel keycaps on the left, shown the moment a key is of use and gone once the
 * player has used it. Nothing is said twice — what he has learned is kept in localStorage.
 * The full list of controls opens from the pause menu (Esc).
 */
import { addCss } from './ui/dom';
import { mainPlate, onSize } from './frame';

// ---- the keycap, drawn in pixels ------------------------------------------------------------------

/** 4×5 glyphs, the reference's own (its 7, 5 and 8 are copied pixel for pixel); a few letters need 5. */
const GL: Record<string, string[]> = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  C: ['.###', '#...', '#...', '#...', '.###'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
  E: ['####', '#...', '###.', '#...', '####'],
  F: ['####', '#...', '###.', '#...', '#...'],
  G: ['.###', '#...', '#.##', '#..#', '.###'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  Q: ['.##.', '#..#', '#..#', '#.##', '.###'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  V: ['#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '4': ['#..#', '#..#', '####', '...#', '...#'],
  '5': ['####', '#...', '###.', '...#', '###.'],
  '7': ['####', '...#', '..#.', '.#..', '.#..'],
  '8': ['.##.', '#..#', '.##.', '#..#', '.##.'],
  L: ['#...', '#...', '#...', '#...', '####'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  X: ['#..#', '#..#', '.##.', '#..#', '#..#'],
  ' ': ['..', '..', '..', '..', '..'],
};

/** The reference's five colours and its ink, warmed to the town's cream. */
const K = { ink: '#0c0a14', top: '#f6eeda', side: '#aca28e', rim: '#dad1bc', face: '#dfd7c4', bottom: '#877d6a' };

/**
 * One keycap, a pixel copy of the reference: 21×22 for a letter key (a wide one 43, as two keys and the
 * gap; a longer label widens it), one-pixel outline stepped at the corners, white bevel on top, grey
 * sides, a pale rim round the face, a darker bevel below, the label in the face's top-left corner.
 * Pressed: the reference has none, so it is built from its own pixels — the cap sinks two pixels (outline,
 * white bevel and face move down; the canvas keeps its size), the grey front bevel shrinks from three rows
 * to one, as a key pushed into its well shows less of its front.
 */
export function capCanvas(label: string, w = 1, pressed = false, scale = 3): HTMLCanvasElement {
  const chars = [...label];
  const tw = chars.reduce((s, ch) => s + (GL[ch] ?? GL[' '])[0].length + 1, -1);
  const W = Math.max(w === 1 ? 21 : 21 * w + w - 1, tw + 12), H = 22;
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const px = (x: number, y: number, ww: number, col: string) => { if (ww > 0) { g.fillStyle = col; g.fillRect(x, y, ww, 1); } };
  const R = W - 1;
  /** Top row of the cap; rows of the front bevel below the face. */
  const t = pressed ? 2 : 0, front = pressed ? 1 : 3;
  /** The face's bottom rim row. */
  const fb = H - 2 - front;
  // Outline, stepped at the corners: top row from col 2, the corner pixels, the sides, the bottom row.
  px(2, t, W - 4, K.ink); px(2, H - 1, W - 4, K.ink);
  px(1, t + 1, 1, K.ink); px(R - 1, t + 1, 1, K.ink); px(1, H - 2, 1, K.ink); px(R - 1, H - 2, 1, K.ink);
  for (let y = t + 2; y < H - 2; y++) { px(0, y, 1, K.ink); px(R, y, 1, K.ink); }
  // The bevels' outer rows.
  px(2, t + 1, W - 4, K.top);
  px(2, H - 2, W - 4, K.bottom);
  // The bevels narrowing to the face, a rim pixel on the diagonal (the front one only when it shows).
  const diag: [number, number, string][] = [[t + 2, 1, K.top], [t + 3, 2, K.top]];
  if (!pressed) diag.push([H - 3, 1, K.bottom], [H - 4, 2, K.bottom]);
  for (const [y, n, fill] of diag) {
    px(1, y, n, K.side); px(1 + n, y, 1, K.rim); px(2 + n, y, W - 4 - 2 * n, fill); px(R - 1 - n, y, 1, K.rim); px(R - n, y, n, K.side);
  }
  // Sides three wide, the face's rim, the face.
  for (let y = t + 4; y <= fb; y++) {
    px(1, y, 3, K.side); px(R - 3, y, 3, K.side);
    if (y === t + 4 || y === fb) px(4, y, W - 8, K.rim);
    else { px(4, y, 1, K.rim); px(5, y, W - 10, K.face); px(R - 4, y, 1, K.rim); }
  }
  // The label: one pixel in from the face's corner.
  let x = 6;
  g.fillStyle = K.ink;
  for (const ch of chars) {
    const rows = GL[ch] ?? GL[' '];
    rows.forEach((r, ry) => [...r].forEach((b, rx) => { if (b === '#') g.fillRect(x + rx, t + 6 + ry, 1, 1); }));
    x += rows[0].length + 1;
  }
  return c;
}

/**
 * A mouse in the keycaps' own pixels and colours, seen from above: 15×22, outline stepped at the corners,
 * the two buttons split by a line, white bevel on top, grey on the right and below, a short cord. `part`:
 * what is lit amber — the left button (the default), the wheel between the buttons, or nothing; pressed,
 * it goes a shade darker.
 */
export function mouseCanvas(pressed = false, scale = 3, part: 'left' | 'wheel' | 'none' = 'left'): HTMLCanvasElement {
  const W = 15, H = 25, top = 3;
  const c = document.createElement('canvas');
  c.width = W * scale; c.height = H * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const lit = pressed ? { hi: '#e8a030', face: '#c87818', lo: '#9a5a10' } : { hi: '#fff0b0', face: '#ffc848', lo: '#d89020' };
  // The body's half-widths row by row: round at the top and the bottom.
  const half = (y: number) => {
    const t = y - top, n = H - top;
    if (t < 0 || t >= n) return -1;
    const r = 6;
    if (t < r) return Math.round(7 - (r - Math.sqrt(r * r - (r - t - 0.5) ** 2)));
    if (t >= n - r) { const u = t - (n - r) + 0.5; return Math.round(7 - (r - Math.sqrt(r * r - u * u))); }
    return 7;
  };
  const inside = (x: number, y: number) => { const h = half(y); return h >= 0 && Math.abs(x - 7) <= h; };
  const BTN = top + 9;
  /** The wheel: three wide on the split, its rim ink, its tread lit when it is the part shown. */
  const wheel = (x: number, y: number) => Math.abs(x - 7) <= 1 && y >= top + 2 && y <= top + 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let col: string | null = null;
    if (!inside(x, y)) { if (x === 7 && y < top) col = K.ink; }
    else if (wheel(x, y)) col = x !== 7 || y === top + 2 || y === top + 7 ? K.ink : part === 'wheel' ? (y === top + 3 ? lit.hi : y === top + 6 ? lit.lo : lit.face) : (y === top + 3 ? K.face : K.side);
    else if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) col = K.ink;
    else if (y === BTN || (x === 7 && y < BTN)) col = K.ink;
    else if (y < BTN && x < 7 && part === 'left') col = !inside(x, y - 2) ? lit.hi : y === BTN - 1 || !inside(x - 2, y) ? lit.lo : lit.face;
    else if (y < BTN) col = !inside(x, y - 2) ? K.top : !inside(x + 2, y) ? K.side : K.face;
    else col = !inside(x, y + 2) ? K.bottom : !inside(x + 2, y) ? K.side : !inside(x - 2, y) ? K.rim : K.face;
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return c;
}

/** The key in the strip under a window: the tutorial's own, two screen px to one of the art. */
export const hintCap = (label: string) => crisp(capCanvas(label, 1, false, 2));
export const hintMouse = () => crisp(mouseCanvas(false, 2));
const crisp = (c: HTMLCanvasElement) => { c.style.cssText = 'display:block;flex:none;image-rendering:pixelated'; return c; };

/** A word in the keycaps' pixel letters (HOLD), white with a one-pixel dark shadow so it reads on anything. */
export function wordCanvas(text: string, scale = 3, color = '#ffffff'): HTMLCanvasElement {
  const chars = [...text];
  const w = chars.reduce((s, ch) => s + (GL[ch] ?? GL[' '])[0].length + 1, -1) + 1, h = 6;
  const c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  for (const [dx, dy, col] of [[1, 1, '#000000'], [0, 0, color]] as [number, number, string][]) {
    let x = dx;
    g.fillStyle = col;
    for (const ch of chars) {
      const rows = GL[ch] ?? GL[' '];
      rows.forEach((r, ry) => [...r].forEach((b, rx) => { if (b === '#') g.fillRect(x + rx, dy + ry, 1, 1); }));
      x += rows[0].length + 1;
    }
  }
  c.className = 'word';
  return c;
}

/** A key as the player sees it: an image the size of the cap. */
function capEl(label: string, w = 1, scale = 3): HTMLCanvasElement {
  const c = capCanvas(label, w, false, scale);
  c.className = 'cap';
  c.dataset.label = label;
  c.dataset.w = String(w);
  c.dataset.scale = String(scale);
  return c;
}
function press(c: HTMLCanvasElement, on: boolean) {
  const fresh = capCanvas(c.dataset.label!, Number(c.dataset.w), on, Number(c.dataset.scale));
  // The cap's own context still carries the scale it was drawn at: drawn 1:1, or it comes out huge.
  const g = c.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(fresh, 0, 0);
}

// ---- styles ---------------------------------------------------------------------------------------

const CSS = `
/* Half-way up the left edge, where the close-ups' mouse hint is too (closeup.ts). */
#hint { position: fixed; left: 18px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 14px;
  pointer-events: none; opacity: 0; transition: opacity .45s ease; z-index: 35; }
#hint.on { opacity: 1; }
#hint.aside { visibility: hidden; }
#hint .caps { display: grid; gap: 3px; justify-items: center; }
#hint .row { display: flex; gap: 3px; }
#hint .cap { image-rendering: pixelated; display: block; transition: opacity .3s, filter .3s; }
#hint .cap.used { opacity: .45; }
#hint .say { color: #fff1cf; font: 600 18px/1.2 'IBM Plex Mono', monospace; letter-spacing: 1px; white-space: nowrap; background: rgba(10,9,22,.78); padding: 5px 12px 5px 10px; border-left: 3px solid #ffc848; text-shadow: 0 1px 0 #000; }
/* The controls: a main window like the pause menu, its head and foot styled there (pause.ts). */
#help { position: fixed; inset: 0; z-index: 30; background: rgba(7,6,26,.72); font: calc(var(--u) * 3.875)/1.2 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#help[hidden] { display: none; }
#help .panel { position: absolute; isolation: isolate; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); display: flex; flex-direction: column; }
#help .grid { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; scrollbar-color: #4a4768 transparent; padding: calc(var(--u) * 4) calc(var(--u) * 10) calc(var(--u) * 6); display: grid; grid-template-columns: repeat(2, auto 1fr); gap: calc(var(--u) * 1.5) calc(var(--u) * 5); align-items: center; }
@media (min-width: 1240px) { #help .grid { grid-template-columns: repeat(3, auto 1fr); } }
#help .keys { display: flex; gap: 3px; justify-content: flex-end; align-items: center; }
#help .cap { image-rendering: pixelated; display: block; }
#help .or { color: #837f9c; }
#help .what { color: #d9d0c4; }
#help .sub { grid-column: 1 / -1; color: #f7cb7c; margin-top: calc(var(--u) * 3); border-bottom: var(--u) solid #37324f; padding-bottom: calc(var(--u) * 2); }
`;

// ---- what is taught, and when ---------------------------------------------------------------------

/** What the world tells the hints each frame. */
export interface HintState {
  /** Something blocks play (dialogue, board, close-up, map): hints step aside. */
  blocked: boolean;
  moving: boolean;
  running: boolean;
  /** What E would do now, or null. */
  e: string | null;
  /** F has a menu to show here. */
  f: boolean;
  /** What F has here that the case needs now, each taught once. */
  more: { id: string; text: string } | null;
  /** Anything is on the board yet. */
  board: boolean;
  /** There is someone to call over the radio, and a reason to. */
  radio: boolean;
  /** A close-up with prints to scan is up, the scanner put away. */
  scanner: boolean;
  /** Really dark round him for a while, the torch off. */
  dark: boolean;
  outside: boolean;
}

type Id = `more:${string}` | 'move' | 'run' | 'e' | 'f' | 'b' | 'r' | 'q' | 't' | 'tab' | 'f1' | 'esc';
const STORE = 'city.learned';

export class KeyHints {
  private learned = new Set<Id>(JSON.parse(localStorage.getItem(STORE) ?? '[]'));
  private el: HTMLDivElement;
  private shown: Id | null = null;
  private caps = new Map<string, HTMLCanvasElement>();
  private sayEl!: HTMLDivElement;
  private wasd = new Set<string>();
  private eUses = 0;
  private walked = 0;
  private ran = 0;
  private played = 0;
  /** A taught key lingers a moment, used, before it fades. */
  private doneT = 0;
  private help: HTMLDivElement;

  constructor() {
    addCss(CSS);
    this.el = document.createElement('div');
    this.el.id = 'hint';
    document.body.append(this.el);
    this.help = document.createElement('div');
    this.help.id = 'help';
    this.help.hidden = true;
    this.help.addEventListener('click', (e) => { if (e.target === this.help) this.help.hidden = true; });
    document.body.append(this.help);
    this.buildHelp();
    // ?hints=reset: teach again from the start (lab only).
    if (new URLSearchParams(location.search).get('hints') === 'reset') { this.learned.clear(); this.save(); }
  }

  /** Taught already: nothing more to watch for. */
  knows(id: Id) { return this.learned.has(id); }
  get helpOpen() { return !this.help.hidden; }

  /** The controls list up: every key is its own, Esc puts it away. True if the key was taken. */
  key(code: string): boolean {
    if (!this.help.hidden) { if (code === 'Escape') this.help.hidden = true; return true; }
    return false;
  }
  /** From the pause menu: the full list of controls. */
  openHelp() { this.help.hidden = false; mainPlate(this.help.firstElementChild as HTMLElement); }
  /** Esc found the menu: its keycap is taught. */
  escUsed() { this.learn('esc'); }

  /** Every key the player presses: what he has tried. */
  pressed(code: string) {
    const m: Record<string, string> = { KeyW: 'W', ArrowUp: 'W', KeyA: 'A', ArrowLeft: 'A', KeyS: 'S', ArrowDown: 'S', KeyD: 'D', ArrowRight: 'D' };
    // Over a window the keys are the window's: nothing of the world is learned by them.
    if (this.aside) return;
    if (m[code]) {
      this.wasd.add(m[code]);
      if (this.shown === 'move') { const c = this.caps.get(m[code]); if (c) c.classList.add('used'); }
    }
    const cap = this.capFor(code);
    if (cap) press(cap, true);
  }
  released(code: string) { const cap = this.capFor(code); if (cap) press(cap, false); }
  private capFor(code: string) {
    const m: Record<string, string> = { KeyW: 'W', ArrowUp: 'W', KeyA: 'A', ArrowLeft: 'A', KeyS: 'S', ArrowDown: 'S', KeyD: 'D', ArrowRight: 'D',
      ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', KeyE: 'E', KeyF: 'F', KeyB: 'B', KeyR: 'R', KeyQ: 'Q', KeyT: 'T', Tab: 'TAB', F1: 'F1', Escape: 'ESC' };
    return m[code] ? this.caps.get(m[code]) : undefined;
  }

  /** A key used for what it is for: E acted, F's menu opened, the board, the scanner, the torch, the map, the notebook. */
  used(id: 'e' | 'f' | 'b' | 'r' | 'q' | 't' | 'tab' | 'f1') {
    if (id === 'e') { if (++this.eUses >= 2) this.learn('e'); return; }
    // F's menu opened over it: he has seen what it has.
    if (id === 'f' && this.more) this.learn(`more:${this.more.id}`);
    this.learn(id);
  }
  private more: HintState['more'] = null;

  /** A window is over the world (the board, the map, a menu, a talk): what is taught of the world waits, gone at once. */
  private aside = false;
  private setAside(on: boolean) {
    if (on) { this.doneT = 0; this.show(null); }
    if (on === this.aside) return;
    this.aside = on;
    this.el.classList.toggle('aside', on);
  }
  /** In place of `tick` while the world stands still behind a window. */
  wait() { this.setAside(true); }

  tick(dt: number, s: HintState) {
    // The scanner's key belongs to the close-up itself: used, it fades there as any other.
    this.setAside(s.blocked && !(this.shown === 'q' && this.doneT > 0));
    this.played += dt;
    if (!s.blocked) this.more = s.more;
    if (s.moving) this.walked += dt;
    if (s.running) this.ran += dt;
    if (!this.learned.has('move') && this.wasd.size >= 4 && this.walked > 1.2) this.learn('move');
    if (!this.learned.has('run') && this.ran > 1.5) this.learn('run');

    if (this.doneT > 0) { this.doneT -= dt; if (this.doneT <= 0) this.show(null); return; }
    this.show(s.blocked ? null : this.pick(s), s);
  }

  /** The one key worth showing now, the first not yet learned whose moment has come. */
  private pick(s: HintState): Id | null {
    const L = this.learned;
    // A close-up with prints: only the scanner is of use there.
    if (s.scanner) return L.has('q') ? null : 'q';
    if (!L.has('move')) return 'move';
    if (!L.has('run') && this.walked > 3) return 'run';
    if (!L.has('e') && s.e) return 'e';
    if (s.more && L.has('e') && !L.has(`more:${s.more.id}`)) return `more:${s.more.id}`;
    if (!L.has('f') && s.f && L.has('e')) return 'f';
    if (!L.has('r') && s.radio) return 'r';
    if (!L.has('b') && s.board) return 'b';
    if (!L.has('f1') && this.played > 12 && L.has('run')) return 'f1';
    if (!L.has('t') && s.dark) return 't';
    if (!L.has('tab') && s.outside && this.played > 45 && L.has('run')) return 'tab';
    if (!L.has('esc') && this.played > 25 && L.has('run')) return 'esc';
    return null;
  }

  private learn(id: Id) {
    if (this.learned.has(id)) return;
    this.learned.add(id);
    this.save();
    if (this.shown === id) {
      for (const c of this.caps.values()) c.classList.add('used');
      this.doneT = 0.7;
    }
  }
  private save() { localStorage.setItem(STORE, JSON.stringify([...this.learned])); }

  private eText = '';
  private show(id: Id | null, s?: HintState) {
    if (id === 'e' && s?.e && s.e !== this.eText && this.shown === 'e') { this.eText = s.e; this.sayEl.textContent = s.e; }
    if (id === this.shown) return;
    this.shown = id;
    if (!id) { this.el.classList.remove('on'); return; }
    this.caps.clear();
    this.el.replaceChildren();
    const caps = document.createElement('div');
    caps.className = 'caps';
    const row = (...labels: [string, number?][]) => {
      const r = document.createElement('div');
      r.className = 'row';
      for (const [l, w] of labels) { const c = capEl(l, w ?? 1); this.caps.set(l, c); r.append(c); }
      caps.append(r);
    };
    let text = '';
    switch (id) {
      case 'move': row(['W']); row(['A'], ['S'], ['D']); text = 'Идти'; break;
      case 'run': row(['SHIFT', 2]); text = 'Бежать'; break;
      case 'e': row(['E']); text = this.eText = s?.e ?? 'Действие'; break;
      default: row(['F']); text = s?.more?.text ?? ''; break;
      case 'f': row(['F']); text = 'Все действия'; break;
      case 'b': row(['B']); text = 'Доска расследования'; break;
      case 'r': row(['R']); text = 'Рация'; break;
      case 'q': row(['Q']); text = 'Сканер отпечатков'; break;
      case 't': row(['T']); text = 'Фонарь'; break;
      case 'tab': row(['TAB', 2]); text = 'Карта'; break;
      case 'f1': row(['F1']); text = 'Памятка детектива'; break;
      case 'esc': row(['ESC']); text = 'Управление'; break;
    }
    this.sayEl = document.createElement('div');
    this.sayEl.className = 'say';
    this.sayEl.textContent = text;
    this.el.append(caps, this.sayEl);
    if (id === 'move') for (const k of this.wasd) this.caps.get(k)?.classList.add('used');
    requestAnimationFrame(() => this.el.classList.add('on'));
  }

  // ---- Esc: the controls ----

  private buildHelp() {
    const p = document.createElement('div');
    p.className = 'panel';
    const h = document.createElement('h2');
    h.textContent = 'УПРАВЛЕНИЕ';
    const grid = document.createElement('div');
    grid.className = 'grid';
    const sub = (t: string) => { const d = document.createElement('div'); d.className = 'sub'; d.textContent = t; grid.append(d); };
    type Item = [string, number?] | string | { mouse: 'left' | 'wheel' } | { word: string };
    const line = (keys: Item[], what: string) => {
      const k = document.createElement('div');
      k.className = 'keys';
      for (const x of keys) {
        if (typeof x === 'string') { const o = document.createElement('span'); o.className = 'or'; o.textContent = x; k.append(o); }
        else if ('word' in x) { const wd = wordCanvas(x.word, 3); wd.style.imageRendering = 'pixelated'; wd.style.marginRight = '4px'; k.append(wd); }
        else if ('mouse' in x) { const m = mouseCanvas(false, 2, x.mouse); m.className = 'cap'; k.append(m); }
        else k.append(capEl(x[0], x[1] ?? 1, 2));
      }
      const w = document.createElement('div');
      w.className = 'what';
      w.textContent = what;
      grid.append(k, w);
    };
    sub('ПЕШКОМ');
    line([['W'], ['A'], ['S'], ['D']], 'Идти');
    line([['SHIFT', 2]], 'Бежать');
    line([['E']], 'Действие');
    line([['F']], 'Все действия');
    line([['T']], 'Фонарь');
    line([['Q']], 'Сканер отпечатков');
    sub('РАССЛЕДОВАНИЕ');
    line([['B']], 'Доска расследования');
    line([['R']], 'Рация: криминалисты, группа, совет');
    line([['F1']], 'Памятка детектива');
    line([['TAB', 2]], 'Карта');
    line([['M']], 'Звук');
    sub('ЗА РУЛЁМ');
    line([['W'], ['S']], 'Газ / тормоз');
    line([['A'], ['D']], 'Руль');
    line([['', 3]], 'Ручник');
    sub('МЫШЬ');
    line([{ mouse: 'left' }], 'Карточка человека');
    line([{ word: 'HOLD' }, { mouse: 'left' }], 'Снять отпечаток сканером');
    line([{ mouse: 'wheel' }], 'Масштаб');
    sub('ЛАБОРАТОРИЯ');
    line([['C']], 'Конусы камер');
    line([['X']], 'Планы домов');
    line([['V']], 'Плоско / объём');
    line([['G']], 'Цвет города');
    line([['1'], '–', ['4']], 'Скорость времени');
    const ft = document.createElement('div'), back = document.createElement('div');
    ft.className = 'ft';
    back.append(capCanvas('ESC', 1, false, 1), 'Вернуться в игру');
    back.addEventListener('click', () => { this.help.hidden = true; });
    ft.append(back);
    p.append(h, grid, ft);
    onSize(() => mainPlate(p));
    this.help.append(p);
  }
}

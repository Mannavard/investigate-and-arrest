/**
 * ДОСКА: the detective's own wall. The papers he chose to pin up, red thread between them, and whatever he makes
 * of it himself: a marker that draws anywhere, a sponge, stickers written by hand, ready-made marks and words of
 * his own. Looked at nearer and farther with the wheel, moved by the bare cork; over the whole screen at Tab.
 *
 * One wall per case, kept while the page lives: the board's window takes it in when its tab is up. Papers are
 * made anew each time (what is known of a person changes), what is drawn on them stays (ink.ts, desk.ts).
 * Every deed goes on the undo's pile.
 */
import '@fontsource/caveat/cyrillic-700.css';
import '@fontsource/caveat/latin-700.css';
import type { CaseUI } from './caseui';
import { chevron, corners, gripArt, INK, markArt, markOf, OWN_MAX, ownId, PADS, sample, spongeSize, STAMP_INKS, stickySvg, toolArt, toolsReady, TRAY, type Ink, type Pad } from './boardtools';
import { START, WORLD, WU, type Desk, type Pt } from './desk';
import { behind, pixels, plate, unit } from './frame';
import { fitLayer, restore, Stroke, type Snap, type Surface } from './ink';
import { hintCap, hintMouse, mouseCanvas } from './keyhints';
import { artUrl } from './paper';
import { el } from './ui/dom';

const U = (n: number) => `calc(var(--u) * ${n})`;
/** The frame's edge to the screen's, art px, when it is not over the whole of it (board.ts). */
const EDGE = 5;

export const WALL_CSS = `
#board .mid { position: relative; flex: 1; min-height: 0; display: flex; }
#board .mid .wallc { min-width: 0; margin-left: 0; }
#board .wallc { overflow: hidden; background: #2e1f12; }
#board .wallc::after { content: ''; position: absolute; inset: 0; z-index: 5; pointer-events: none; background: radial-gradient(ellipse 75% 85% at 50% 40%, transparent 45%, rgba(18,10,26,.42)); box-shadow: inset 0 2px 10px rgba(0,0,0,.35); }
/* The cork and what goes on it have px of their own, whatever the window's. */
#board .wall, #board .strip .th > *, #board > .ghost, #board > .shade { --u: ${WU}px; }
#board .wall { position: absolute; left: 0; top: 0; min-width: 0; min-height: 0; width: ${WORLD.w}px; height: ${WORLD.h}px; transform-origin: 0 0; cursor: var(--palm, grab); background: #61442c 0 0 / 256px 256px; image-rendering: pixelated; }
/* On the move the whole board is one picture the video card carries; at rest it is drawn sharp again. */
#board .wall.moving { will-change: transform; }
/* His own hand: open over what can be taken, its fingers drawn in while it holds. */
#board .wall > [data-key]:not(.pin), #board .strip .th { cursor: var(--palm, grab); }
#board .wallc.pan, #board .wallc.pan *, #board.held, #board.held * { cursor: var(--grip, grabbing) !important; }
#board .wall.busy, #board .wall.busy * { cursor: inherit !important; }
#board .wall.busy .un { display: none !important; }
#board .wall.busy .fx { pointer-events: none; }
/* A pin lies with its paper: what covers the paper covers it too. */
#board .wall > .pin { z-index: auto; }
#board .wall > .pin.under { pointer-events: none; }
#board .ink { position: absolute; left: 0; top: 0; pointer-events: none; image-rendering: pixelated; }
#board .stk { width: ${U(58)}; transform: rotate(var(--tilt, 0deg)); filter: drop-shadow(1px 2px 0 rgba(20,12,8,.35)); box-shadow: none !important; }
#board .stk > .face { position: absolute; left: 0; top: 0; }
#board .stk .say { position: relative; box-sizing: border-box; min-height: ${U(54)}; padding: ${U(6)} ${U(5)} ${U(11)}; font: 700 ${U(8.6)}/${U(8)} 'Caveat', cursive; letter-spacing: 0; color: #28264a; outline: none; overflow-wrap: anywhere; white-space: pre-wrap; }
#board .stk .say:focus { cursor: text; user-select: text; }
#board .stk .say:empty:focus::before { content: attr(data-empty); color: rgba(40,38,74,.45); }
#board .mk { width: max-content; transform: rotate(var(--tilt, 0deg)); filter: drop-shadow(2px 3px 0 rgba(0,0,0,.45)); box-shadow: none !important; }
#board .mk canvas, #board .tray canvas { display: block; image-rendering: pixelated; }
#board .word { display: block; padding: 0 ${U(3)}; border: var(--u) solid currentColor; background: #efe6d2; font: ${U(4)}/${U(9)} 'Head', monospace; letter-spacing: 1px; white-space: nowrap; }
#board .shade { position: fixed; left: 0; top: 0; z-index: 50; pointer-events: none; transform-origin: 0 0; opacity: .85; }
#board .ft .k { white-space: nowrap; flex: none; }
#board .ft .tips { flex: 1; min-width: 0; overflow: hidden; gap: ${U(8)}; }
#board .ft .tips .m { display: flex; align-items: center; gap: ${U(3)}; flex: none; }

/* The panel at the side: every tool a button with the word for what it does. --bh: as tall whatever is taken. */
#board .tools { position: relative; z-index: 6; flex: none; display: flex; flex-direction: column; align-items: stretch; gap: ${U(2)}; width: ${U(66)}; box-sizing: border-box; margin: ${U(4)} ${U(4)} ${U(4)} ${U(1)}; padding: ${U(3)} 0; background: #2b2743; box-shadow: 0 0 0 var(--u) #15121f; color: #f4e6c8; font-size: ${U(3.6)}; line-height: ${U(8)}; }
#board .tools button { display: grid; place-items: center; padding: 0; border: 0; background: none; cursor: pointer; }
#board .tools button:focus-visible { outline: var(--u) solid #f7cb7c; outline-offset: var(--u); }
#board .tools canvas { display: block; image-rendering: pixelated; pointer-events: none; }
#board .tools .tb { flex: none; display: flex; align-items: center; gap: ${U(4)}; height: calc(var(--u) * var(--bh, 18)); margin: 0 ${U(4)}; padding: 0 ${U(4)}; font: inherit; letter-spacing: inherit; white-space: nowrap; background: #655d92; color: #fff3d6; box-shadow: 0 0 0 var(--u) #15121f, 0 var(--u) 0 var(--u) #0b0912; }
#board .tools .tb > .pic { flex: none; display: grid; place-items: center; width: ${U(18)}; }
#board .tools .tb:hover { background: #776eab; }
#board .tools .tb.on { background: #e0a050; color: #201c33; }
#board .tools .tb.deed { height: ${U(17)}; background: #37324f; }
#board .tools .tb.deed.first { margin-top: auto; }
#board .tools .tb.deed:not(:disabled):hover { background: #4a4470; }
#board .tools .tb:disabled { opacity: .45; cursor: default; }
#board .tools .opts { flex: none; display: flex; flex-direction: column; gap: ${U(2)}; padding: 0 ${U(5)} ${U(1)}; }
#board .tools .opts > div { display: flex; justify-content: space-between; gap: ${U(4)}; }
#board .tools .opts > div + .cap { margin-top: ${U(1)}; }
#board .tools .cap { line-height: ${U(7)}; font-size: ${U(3.2)}; color: #b9b3bd; }
#board .tools .sw { flex: 1; height: ${U(10)}; box-shadow: inset 0 0 0 var(--u) #837f9c; }
#board .tools .sw.on { box-shadow: inset 0 0 0 var(--u) #15121f, 0 0 0 var(--u) #f7cb7c; }
#board .tools .try { flex: none; width: ${U(17)}; box-shadow: 0 0 0 var(--u) #15121f; }
#board .tools .try:hover { box-shadow: 0 0 0 var(--u) #837f9c; }
#board .tools .try.on { box-shadow: 0 0 0 var(--u) #15121f, 0 0 0 ${U(2)} #f7cb7c; }
/* Folded: pictures only, the words come out under the cursor. */
#board .tools.slim { width: ${U(27)}; }
#board .tools.slim .tb { position: relative; justify-content: center; margin: 0 ${U(2)}; padding: 0; }
#board .tools.slim .tb.deed.first { margin-top: auto; }
#board .tools.slim .tb > span:not(.pic) { display: none; }
#board .tools.slim .tb:not(.on):hover > span:not(.pic) { display: block; position: absolute; left: calc(100% + ${U(2)}); top: 50%; transform: translateY(-50%); z-index: 2; padding: 0 ${U(4)}; line-height: ${U(12)}; background: #15121f; color: #fff3d6; pointer-events: none; }
/* The tool's colours come out beside it: no button moves for them. */
#board .tools .anchor { position: relative; height: 0; flex: none; margin-top: ${U(-2)}; }
#board .tools .anchor .opts { position: absolute; left: calc(100% + ${U(9)}); top: ${U(-20)}; width: ${U(66)}; box-sizing: border-box; padding: ${U(4)} ${U(5)}; background: #2b2743; box-shadow: 0 0 0 var(--u) #15121f, ${U(3)} ${U(3)} 0 var(--u) rgba(12,8,16,.45); }
#board .tools .fold { position: absolute; left: calc(100% + var(--u)); top: 50%; transform: translateY(-50%); width: ${U(8)}; height: ${U(26)}; background: #37324f; box-shadow: 0 0 0 var(--u) #15121f; }
#board .tools .fold:hover, #board .full-b:hover { background: #655d92; }
#board .full-b canvas, #board .dh .hide canvas { display: block; image-rendering: pixelated; }
#board .dh .hide { margin-left: auto; display: flex; align-items: center; gap: ${U(3)}; }
#board .drawer.folded .strip { display: none; }
/* The board over the whole screen: the frame's head and foot are gone, the panels folded. */
#board .full-b { position: absolute; z-index: 6; right: ${U(3)}; top: ${U(3)}; display: flex; align-items: center; gap: ${U(3)}; min-height: ${U(17)}; padding: 0 ${U(3)}; border: 0; background: #2b2743; box-shadow: 0 0 0 var(--u) #15121f; color: #f4e6c8; font: ${U(3.4)}/${U(9)} 'Head', monospace; letter-spacing: .5px; cursor: pointer; }
#board .win.full { left: 0; top: 0; }
#board .win.full .bh, #board .win.full .ft { display: none; }

/* The ready-made marks: a tray that opens beside the panel. */
#board .tray { position: absolute; z-index: 6; top: ${U(4)}; bottom: ${U(4)}; height: fit-content; max-height: calc(100% - ${U(16)}); overflow: hidden auto; scrollbar-width: thin; scrollbar-color: #4a4768 transparent; box-sizing: content-box; width: ${U(114)}; padding: ${U(3)} ${U(5)} ${U(5)}; background: #2b2743; color: #f4e6c8; box-shadow: 0 0 0 var(--u) #15121f, inset 0 var(--u) 0 #4a4768, ${U(3)} ${U(3)} 0 var(--u) rgba(12,8,16,.45); font: ${U(3.4)}/${U(9)} 'Head', monospace; letter-spacing: .5px; }
#board .tray .pages { display: flex; margin: 0 0 ${U(4)}; box-shadow: inset 0 calc(var(--u) * -1) 0 #4a4768; }
#board .tray .pages button { flex: 1; height: ${U(14)}; color: #aaa5b4; font: inherit; letter-spacing: inherit; }
#board .tray .pages button:hover, #board .tray .pages button:focus-visible { background: none; color: #fff3d6; }
#board .tray .pages .on { color: #f7cb7c; box-shadow: inset 0 ${U(-2)} 0 #e0a050; }
#board .tray .set { display: grid; grid-template-columns: repeat(4, ${U(27)}); gap: ${U(2)}; }
#board .tray .set.words { grid-template-columns: 1fr 1fr; }
#board .tray button { display: grid; place-items: center; height: ${U(25)}; padding: 0; border: 0; background: none; cursor: pointer; }
#board .tray .set button { background: #37324f; }
#board .tray .set button:hover, #board .tray .set button:focus-visible { background: #4a4470; outline: none; }
#board .tray .words button { height: ${U(15)}; }
#board .tray .words .word { padding: 0; border: 0; background: none; font-size: ${U(3.6)}; line-height: ${U(9)}; }
/* His own word: apart from the ready ones, the stamp itself to write on, then its ink. */
#board .tray .own { margin-top: ${U(5)}; padding-top: ${U(4)}; border-top: var(--u) solid #4a4768; }
#board .tray .own .cap { margin-right: auto; color: #aaa5b4; }
#board .tray .own input { flex: 1; width: 0; min-width: 0; height: ${U(15)}; box-sizing: border-box; padding: 0 ${U(4)}; border: var(--u) solid currentColor; background: #efe6d2; outline: none; text-transform: uppercase; border-radius: 0; color-scheme: light; font: ${U(3.6)}/${U(9)} 'Head', monospace; }
#board .tray .own input::placeholder { color: #8d8475; }
#board .tray .own input:focus { box-shadow: 0 0 0 var(--u) #e0a050; }
#board .tray .own .row { display: flex; align-items: center; gap: ${U(4)}; }
#board .tray .own .row + .row { margin-top: ${U(3)}; }
#board .tray .own .sw { width: ${U(12)}; height: ${U(12)}; box-shadow: inset 0 0 0 var(--u) #15121f; }
#board .tray .own .sw.on { box-shadow: inset 0 0 0 var(--u) #15121f, 0 0 0 var(--u) #f7cb7c; }
#board .tray .own .get { height: ${U(15)}; padding: 0 ${U(6)}; background: #e0a050; color: #201c33; font: inherit; letter-spacing: inherit; }
#board .tray .own .get:hover:not(:disabled) { background: #f7cb7c; }
#board .tray .own .get:disabled { background: #37324f; color: #837f9c; cursor: default; }
#board .tray .own .set { margin-top: ${U(4)}; }
/* In a low window: the same, closer together. */
#board .low-win .tools { padding: ${U(1)} 0; gap: ${U(1)}; }
#board .low-win .tools .tb.deed { height: ${U(14)}; }
#board .low-win .tools .anchor { margin-top: ${U(-1)}; }
#board .low-win .tray { padding-top: 0; padding-bottom: ${U(3)}; }
#board .low-win .tray .set button { height: ${U(24)}; }
#board .low-win .tray .words button { height: ${U(11)}; }
#board .low-win .tray .own { margin-top: ${U(3)}; padding-top: ${U(2)}; }
#board .low-win .tray .own .set { margin-top: ${U(3)}; }
/* The first look at the board: the drawing button calls to itself till anything is taken. */
@keyframes board-call { 50% { filter: brightness(1.45); } }
#board .tools .tb.call { animation: board-call .9s steps(4) 4; }
@media (prefers-reduced-motion: reduce) { #board .tools .tb.call { animation: none; } }

/* Asked before the board is cleared. */
#board .asks { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; background: rgba(7,6,26,.6); }
#board .asks > div { width: ${U(150)}; max-width: calc(100% - ${U(16)}); box-sizing: border-box; padding: ${U(7)} ${U(9)} ${U(8)}; background: #201c33; box-shadow: inset 0 var(--u) 0 #4a4768, 0 0 0 var(--u) #15121f, ${U(3)} ${U(3)} 0 var(--u) rgba(12,8,16,.45); color: #d9d0c4; }
#board .asks .ti { margin-bottom: ${U(3)}; color: #f7cb7c; font-size: ${U(5)}; line-height: ${U(10)}; }
#board .asks p { margin: 0 0 ${U(7)}; text-wrap: pretty; }
#board .asks .two { display: flex; gap: ${U(6)}; margin: 0; }
#board .asks button { flex: 1; display: flex; align-items: center; justify-content: center; gap: ${U(4)}; height: ${U(20)}; padding: 0; border: 0; background: #37324f; color: #f4e6c8; font: inherit; letter-spacing: inherit; box-shadow: 0 0 0 var(--u) #15121f; cursor: pointer; }
#board .asks button:hover, #board .asks button:focus-visible { background: #4a4470; outline: none; }
#board .asks .yes { background: #a8383a; color: #fff3d6; }
#board .asks .yes:hover, #board .asks .yes:focus-visible { background: #c4484a; }
`;

/** A cross in red marker, two strokes a little past each other; brighter under the cursor. */
const crossArt = (red: string) => pixels(14, 14, (p) => {
  for (const [d, c] of [[1, '#15121f'], [0, red]] as [number, string][]) for (const [x0, y0, x1, y1] of [[0, 1, 9, 9], [9, 0, 1, 10]]) for (let i = 0; i <= 20; i++) {
    const t = i / 20, x = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI)) + d, y = Math.round(y0 + (y1 - y0) * t) + d;
    p(x + 1, y, 1, 3, c); p(x, y + 1, 3, 1, c);
  }
});
/** What takes a thing off the wall: the cross on its corner, seen while the cursor is over the thing. */
export function crossOff(title: string): HTMLElement {
  const un = el('span', 'un'), lit = crossArt('#f0344a');
  lit.className = 'lit';
  un.title = title;
  un.append(crossArt('#c4182c'), lit);
  return un;
}

/** What the wall asks of the board it hangs in (board.ts). */
export interface Around {
  /** Everything there is to pin, by the wall's key. */
  papers: (ui: CaseUI) => Map<string, () => HTMLElement>;
  /** Gives a paper its size, once it is in the page. */
  settle: (n: HTMLElement) => void;
  /** The drawer's kinds, and which one a paper is of. */
  sorts: [string, string][];
  kindOf: (ui: CaseUI, k: string) => string;
  step: (ui: CaseUI, d: 1 | -1) => void;
}
type Tool = { kind: 'marker'; ink: Ink } | { kind: 'sponge' } | { kind: 'sticker'; pad: Pad } | { kind: 'mark'; id: string };
/** `x`, `y`: where the board's corner stands in the frame, screen px; `z`: screen px to one of the board's. */
interface Cam { x: number; y: number; z: number }
type Btn3 = 'left' | 'right' | 'wheel';

const SVGNS = 'http://www.w3.org/2000/svg';
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** How far under its top edge a thing out of the drawer is held. */
const GRIP = 16;
const ZMAX = 2.5;
/** The marker's and the sponge's radius, in the board's px. */
const PEN = [2, 4, 8], FOAM = [12, 24, 44];
const FOLDS = 'board-folds';

let armed = false;
void toolsReady.then(() => { armed = true; });
let written = false;
void document.fonts?.load("700 20px 'Caveat'", 'Кто? abc').then(() => { written = true; });

/** The cork toned once into a picture of its own: toned by the page it would be mixed anew at every step nearer. */
let toned: Promise<string> | null = null;
const corkUrl = () => toned ??= (async () => {
  const img = new Image();
  img.src = artUrl('cork');
  await img.decode();
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#b4b096';
  g.fillRect(0, 0, c.width, c.height);
  return c.toDataURL();
})();

/** The mouse with the part to use lit; the wheel lit as wide as it is, to be seen at this size. */
function mouseHint(b: Btn3) {
  if (b === 'left') return hintMouse();
  const c = mouseCanvas(false, 2, b === 'wheel' ? 'wheel' : 'left'), g = c.getContext('2d')!;
  c.style.cssText = 'display:block;flex:none;image-rendering:pixelated';
  if (b === 'right') c.style.transform = 'scaleX(-1)';
  else for (const [y, h, col] of [[6, 1, '#fff0b0'], [7, 2, '#ffc848'], [9, 1, '#d89020']] as const) { g.fillStyle = col; g.fillRect(6, y, 3, h); }
  return c;
}
const art = (c: HTMLCanvasElement) => { c.style.width = U(c.width); c.style.height = U(c.height); return c; };
/** A tool's picture on its button: its px a little finer than the plates', whole ones all the same. */
const pic = (c: HTMLCanvasElement) => { const k = Math.max(1, Math.floor(unit() * 0.75)), b = el('span', 'pic'); c.style.width = `${c.width * k}px`; c.style.height = `${c.height * k}px`; b.append(c); return b; };
function btn(cls: string, name: string, c: Node[], f: () => void) {
  const b = el('button', cls);
  b.title = name; b.setAttribute('aria-label', name);
  b.append(...c); b.addEventListener('click', f);
  return b;
}
function markNode(id: string) {
  const m = markOf(id), n = el('div', 'mk');
  if (m.word) { const w = el('span', 'word'); w.textContent = m.word; w.style.color = m.c!; n.append(w); } else n.append(art(markArt(m)));
  return n;
}
const letGo = () => (document.activeElement as HTMLElement | null)?.blur();

/** A picture of the save's: where on its surface it stands (in the ink's px), and itself. */
const inkOf = (v: string) => { const [at, src] = v.split('|'), [x, y] = at.split(',').map(Number); return { x, y, src }; };

type Wall = ReturnType<typeof makeWall>;
const walls = new WeakMap<CaseUI, Wall>();
/** The one whose mouse it is: the wall last shown. */
let live: Wall | null = null;

function makeWall(ui: CaseUI, root: HTMLElement, around: Around) {
  const desk = (): Desk => ui.desk;
  const mid = el('div', 'mid'), tools = el('div', 'tools'), cork = el('div', 'cork wallc'), wall = el('div', 'wall');
  const drawer = el('div', 'drawer'), dh = el('div', 'dh'), strip = el('div', 'strip');
  let win: HTMLElement = el('div'), ft: HTMLElement = el('div');
  cork.append(wall); mid.append(tools, cork); drawer.append(dh, strip);
  void corkUrl().then((u) => { wall.style.backgroundImage = `url(${u})`; });
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.classList.add('threads');

  /** What is folded away to give the cork room; `full`: the board over the whole screen, `before` — how it was folded till then. */
  let folds = { side: false, drawer: false }, full = false, before = folds;
  try { folds = { ...folds, ...JSON.parse(localStorage.getItem(FOLDS) ?? '{}') }; } catch { /* unfolded */ }

  let papers = new Map<string, () => HTMLElement>();
  const nodes = new Map<string, HTMLElement>(), pins = new Map<string, HTMLImageElement>(), layers = new Map<string, Surface>();
  /** Layers drawn on since their picture was last made; and those whose picture is still being read. */
  const dirty = new Set<Surface>(), pouring = new Set<Surface>();

  let tool: Tool | null = null, size = 1, lastInk: Ink = 'red', lastPad: Pad = 'yellow';
  /** The tool's colours: gone once he draws, back at a click on the tool. */
  let optsShut = false;
  let trayOpen = false, pressed: Pt | null = null, shade: HTMLElement | null = null, asks: HTMLElement | null = null;
  let ownText = '', ownInk = 'r', page: 'pics' | 'words' = 'pics';
  /** Something was drawn or put up here already: the panel need not call. */
  let called = desk().slips.size + desk().stamps.size + desk().ink.size > 0;
  let sort: string | null = null, leaf = 0;
  let drag:
    | { kind: 'card'; key: string; sx: number; sy: number; ox: number; oy: number; gx: number; gy: number; moved?: boolean }
    | { kind: 'thread'; from: string; x: number; y: number }
    | { kind: 'new'; key: string; sx: number; sy: number; ghost: HTMLElement; gx: number }
    | null = null;
  let stroke: Stroke | null = null;
  let pan: { x: number; y: number; cx: number; cy: number } | null = null;
  const mouse = { x: 0, y: 0 };

  /** What takes the last deed back, the newest at the end. */
  const undo: (() => void)[] = [];
  const did = (f: () => void) => { undo.push(f); if (undo.length > 60) undo.shift(); drawTools(); };
  function goBack() { undo.pop()?.(); drawDrawer(); links(); drawTools(); stale(); }

  // ---- drawn anew: not while something is in the hand or being written ----
  let waiting = false;
  const writing = () => !!document.activeElement?.matches('#board .say, #board .own input');
  const busy = () => !!(drag || stroke || pan || pressed || asks) || writing();
  const later = () => { setTimeout(() => { if (waiting && !busy() && ui.boardOpen) { waiting = false; ui.renderBoard(); } }); };
  /** The papers may say another thing now (a name lit for being up here): the board is drawn anew when it can be. */
  function stale() { waiting = true; later(); }

  // ---- the ink ----
  const cleared = (s: Surface) => s.canvas.getContext('2d')!.clearRect(0, 0, s.canvas.width, s.canvas.height);
  const whole = (s: Surface) => ({ x: 0, y: 0, d: s.canvas.getContext('2d')!.getImageData(0, 0, s.canvas.width, s.canvas.height) });
  function layerOf(key: string, e: HTMLElement, tilt: number): Surface {
    const old = layers.get(key);
    if (old) { old.el = e; old.tilt = tilt; return old; }
    const canvas = el('canvas', 'ink');
    canvas.width = canvas.height = 1;
    const s: Surface = { key, canvas, el: e, tilt, cell: WU / 2 }, kept = desk().ink.get(key);
    layers.set(key, s);
    if (kept) {
      const at = inkOf(kept);
      pouring.add(s);
      const img = new Image();
      img.onload = () => {
        const over = document.createElement('canvas');
        over.width = canvas.width; over.height = canvas.height;
        over.getContext('2d')!.drawImage(canvas, 0, 0);
        canvas.width = Math.max(over.width, at.x + img.naturalWidth); canvas.height = Math.max(over.height, at.y + img.naturalHeight);
        const g = canvas.getContext('2d')!;
        g.drawImage(img, at.x, at.y); g.drawImage(over, 0, 0);
        fitLayer(s);
        pouring.delete(s);
      };
      img.onerror = () => pouring.delete(s);
      img.src = at.src;
    }
    return s;
  }
  /** What was drawn since, made into pictures for the save. */
  function keep() {
    const ink = desk().ink;
    for (const s of [...dirty]) {
      if (pouring.has(s)) continue;
      dirty.delete(s);
      const pic = cropped(s);
      if (pic) ink.set(s.key, pic); else ink.delete(s.key);
    }
  }
  /** Only the part drawn on, and where it stands: `x,y|picture`. (The whole cork, all but empty, takes up a hundred times more.) */
  function cropped(s: Surface): string | null {
    const w = s.canvas.width, h = s.canvas.height, px = new Uint32Array(whole(s).d.data.buffer);
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (px[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
    if (x1 < 0) return null;
    const c = document.createElement('canvas');
    c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
    c.getContext('2d')!.drawImage(s.canvas, -x0, -y0);
    return `${x0},${y0}|${c.toDataURL()}`;
  }
  const ground = layerOf('cork', wall, 0);

  // ---- the eye: how near the board is looked at, and where ----
  /** Screen px to one of the board's when it is read as any other window is. */
  const plain = () => unit() / WU;
  let cam: Cam = { x: 0, y: 0, z: 1 }, seen = false, saw = { w: 0, h: 0 };
  /** On its way: nearer or farther about a point that stays under the cursor, or in one flight to a place. */
  let going: { kind: 'zoom'; z: number; at: Pt; w: Pt } | { kind: 'fly'; from: Cam; to: Cam; t0: number } | null = null;
  /** Where he looked from before he stepped back to see it all. */
  let near: Cam | null = null;
  /** The farthest there is: the cork still fills the frame. */
  const zMin = () => Math.max(cork.clientWidth / WORLD.w, cork.clientHeight / WORLD.h);
  /** The point of the board under a point of the screen. */
  const onBoard = (x: number, y: number): Pt => { const r = wall.getBoundingClientRect(); return { x: (x - r.left) / cam.z, y: (y - r.top) / cam.z }; };
  const held = (c: Cam): Cam => {
    const z = Math.max(zMin(), Math.min(ZMAX, c.z)), one = (v: number, all: number, see: number) => Math.max(see - all, Math.min(0, v));
    return { z, x: one(c.x, WORLD.w * z, cork.clientWidth), y: one(c.y, WORLD.h * z, cork.clientHeight) };
  };
  let resting = 0;
  function look(c: Cam) {
    if (!cork.clientWidth) return;
    cam = held(c);
    saw = { w: cork.clientWidth, h: cork.clientHeight };
    wall.classList.add('moving');
    clearTimeout(resting);
    resting = window.setTimeout(() => { if (pan || going) { look(cam); return; } wall.classList.remove('moving'); if (tool?.kind === 'sponge') cursor(); }, 220);
    wall.style.transform = `translate(${Math.round(cam.x)}px, ${Math.round(cam.y)}px) scale(${cam.z})`;
    carry(); follow();
  }
  let ticking = false;
  function tick(t: number) {
    ticking = false;
    if (!going) return;
    if (!cork.clientWidth) { going = null; return; }
    if (going.kind === 'zoom') {
      const { at, w } = going, left = Math.log(going.z / cam.z), z = Math.abs(left) < 0.004 ? going.z : cam.z * Math.exp(left * 0.28);
      if (z === going.z) going = null;
      look({ z, x: at.x - w.x * z, y: at.y - w.y * z });
    } else {
      const { from, to } = going, k = Math.min(1, Math.max(0, (t - going.t0) / 320)), e = 1 - (1 - k) ** 3, z = from.z * (to.z / from.z) ** e;
      // The middle of the picture goes straight from one place to the other.
      const a = middle(from), b = middle(to);
      if (k === 1) going = null;
      look(k === 1 ? to : facing({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }, z));
    }
    if (going) go();
  }
  const go = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
  const fly = (to: Cam) => { going = { kind: 'fly', from: { ...cam }, to: held(to), t0: performance.now() }; go(); };
  const middle = (c: Cam, s = { w: cork.clientWidth, h: cork.clientHeight }): Pt => ({ x: (s.w / 2 - c.x) / c.z, y: (s.h / 2 - c.y) / c.z });
  /** So that a point of the board stands in the middle. */
  const facing = (p: Pt, z: number): Cam => ({ z, x: cork.clientWidth / 2 - p.x * z, y: cork.clientHeight / 2 - p.y * z });
  /** All that hangs on the board, as near as it goes into the frame. */
  function all(): Cam {
    let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
    for (const [k, n] of nodes) { const q = ui.wall.get(k)!; x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y - 20); x1 = Math.max(x1, q.x + n.offsetWidth); y1 = Math.max(y1, q.y + n.offsetHeight); }
    const m = 14 * WU;
    return facing({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, Math.min(plain(), cork.clientWidth / (x1 - x0 + 2 * m), cork.clientHeight / (y1 - y0 + 2 * m)));
  }
  /** Steps back to see the whole board; once more — to where he was. */
  function stepBack() {
    const z = zMin();
    if (cam.z > z * 1.02) { near = { ...cam }; fly(facing(middle(all()), z)); }
    else fly(near ?? all());
  }
  cork.addEventListener('wheel', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (stroke || pan) return;
    const r = cork.getBoundingClientRect(), at = { x: e.clientX - r.left - cork.clientLeft, y: e.clientY - r.top - cork.clientTop };
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, z = Math.max(zMin(), Math.min(ZMAX, (going?.kind === 'zoom' ? going.z : cam.z) * Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0016))));
    going = { kind: 'zoom', z, at, w: { x: (at.x - cam.x) / cam.z, y: (at.y - cam.y) / cam.z } };
    go();
  }, { passive: false });
  // (The caret in a sticker would have the frame scrolled to it.)
  cork.addEventListener('scroll', () => { cork.scrollLeft = cork.scrollTop = 0; });
  cork.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- what hangs there ----
  /** A sticker takes the height of its words. */
  function fitSlip(k: string) {
    const n = nodes.get(k), d = desk().slips.get(k);
    if (!n || !d) return;
    n.querySelector('.face')?.remove();
    n.insertAdjacentHTML('afterbegin', stickySvg(d.pad, Math.round(n.offsetWidth / WU), Math.ceil(n.offsetHeight / WU), WU));
    fitLayer(layers.get(k)!);
  }
  function slipNode(k: string) {
    const d = desk().slips.get(k)!, n = el('div', 'stk'), say = el('div', 'say');
    say.contentEditable = 'plaintext-only';
    say.spellcheck = false;
    say.dataset.empty = 'Пиши…';
    say.textContent = d.text;
    let was = d.text;
    say.addEventListener('focus', () => { was = d.text; drawFoot(); });
    say.addEventListener('input', () => { if (say.textContent === '') say.innerHTML = ''; d.text = say.innerText; fitSlip(k); links(); });
    say.addEventListener('blur', () => {
      if (d.text !== was) { const old = was; did(() => { d.text = old; const t = nodes.get(k)?.querySelector('.say'); if (t) t.textContent = old; fitSlip(k); }); }
      drawFoot(); later();
    });
    // (Written words are no keys of the town's; only the notebook opens from here.)
    say.addEventListener('keydown', (e) => { if (e.code === 'F1') return; e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); say.blur(); } });
    n.append(say);
    return n;
  }
  const write = (k: string) => {
    const n = nodes.get(k), say = n?.querySelector<HTMLElement>('.say');
    if (!n || !say) return;
    say.focus({ preventScroll: true });
    // Too far off to read what is written: nearer to it.
    if (cam.z < 0.75 * plain()) fly(facing({ x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight / 2 }, plain()));
    getSelection()?.selectAllChildren(say);
    getSelection()?.collapseToEnd();
  };
  /** Over everything else; what is stuck on it goes up with it. */
  function raise(k: string) {
    // (The wall's own order is the order they lie in, so the save has it too.)
    const up = (key: string, n: Node | undefined) => { const q = ui.wall.get(key); if (!q || !n) return; ui.wall.delete(key); ui.wall.set(key, q); wall.insertBefore(n, svg); };
    up(k, nodes.get(k));
    const pn = pins.get(k);
    if (pn) wall.insertBefore(pn, svg);
    for (const [m, d] of desk().stamps) if (d.on === k) up(m, nodes.get(m));
  }
  /** Moves a thing with all that is stuck on it. */
  function moveTo(k: string, q: Pt) {
    if (!nodes.has(k)) return;
    const set = (key: string, p: Pt) => { ui.wall.set(key, p); const n = nodes.get(key)!; n.style.left = `${p.x}px`; n.style.top = `${p.y}px`; };
    set(k, q);
    for (const [m, d] of desk().stamps) if (d.on === k && nodes.has(m)) set(m, { x: q.x + d.dx, y: q.y + d.dy });
  }
  /** The papers and stickers on the wall, from the lowest up. */
  const lying = () => [...wall.children].flatMap((c) => { const k = (c as HTMLElement).dataset.key; return k && nodes.get(k) === c && !desk().stamps.has(k) ? [[k, c as HTMLElement] as const] : []; });
  /** A mark holds to the topmost thing under its middle, else to the cork. */
  function stick(k: string) {
    const d = desk().stamps.get(k)!, q = ui.wall.get(k)!, n = nodes.get(k)!, x = q.x + n.offsetWidth / 2, y = q.y + n.offsetHeight / 2;
    d.on = null;
    for (const [h, e] of lying()) {
      const p = ui.wall.get(h)!;
      if (x >= p.x && x <= p.x + e.offsetWidth && y >= p.y && y <= p.y + e.offsetHeight) { d.on = h; d.dx = q.x - p.x; d.dy = q.y - p.y; }
    }
  }
  const within = (q: Pt, n: HTMLElement): Pt => ({ x: Math.max(0, Math.min(WORLD.w - n.offsetWidth, q.x)), y: Math.max(20, Math.min(WORLD.h - n.offsetHeight, q.y)) });
  function stamp(id: string, x: number, y: number) {
    const k = `m${desk().nid++}`, p = onBoard(x, y);
    desk().stamps.set(k, { id, on: null, dx: 0, dy: 0 });
    put(k, p);
    const n = nodes.get(k)!;
    moveTo(k, within({ x: Math.round(p.x - n.offsetWidth / 2), y: Math.round(p.y - n.offsetHeight / 2) }, n));
    stick(k); links();
    did(() => { remove(k); desk().stamps.delete(k); });
  }
  /** Puts a thing up at `q`, or where the wall has it. */
  function put(k: string, q: Pt = ui.wall.get(k)!) {
    const { slips, stamps } = desk(), slip = slips.has(k), mark = stamps.has(k);
    if (nodes.has(k)) { moveTo(k, q); return; }
    if (!slip && !mark && !papers.has(k)) { ui.wall.delete(k); return; }
    ui.wall.set(k, q);
    const n = mark ? markNode(stamps.get(k)!.id) : slip ? slipNode(k) : papers.get(k)!();
    n.dataset.key = k;
    const deg = (((hash(k) * 7919) % 9) - 4) * 0.35;
    n.style.setProperty('--tilt', `${deg}deg`);
    n.style.left = `${q.x}px`; n.style.top = `${q.y}px`;
    wall.insertBefore(n, svg);
    nodes.set(k, n);
    if (!mark) {
      if (!slip) around.settle(n);
      const s = layerOf(k, n, (deg * Math.PI) / 180);
      n.append(s.canvas);
      fitLayer(s);
      if (slip) fitSlip(k);
    }
    if (k !== 'v') {
      const un = crossOff(slip || mark ? 'выбросить' : 'снять');
      un.addEventListener('mousedown', (e) => e.stopPropagation());
      un.addEventListener('click', (e) => { e.stopPropagation(); off(k); });
      n.append(un);
    }
    // A sticker holds by its own glue, and so does a mark.
    if (!slip && !mark) {
      const pn = el('img', 'pin');
      pn.src = artUrl(k === 'v' ? 'pin-brass' : 'pin-red');
      pn.draggable = false;
      pn.dataset.key = k;
      pn.style.setProperty('--pt', `${(hash(k) % 25) - 12}deg`);
      wall.insertBefore(pn, svg);
      pins.set(k, pn);
    }
    for (const [m, d] of stamps) if (d.on === k && !nodes.has(m)) put(m, { x: q.x + d.dx, y: q.y + d.dy });
  }
  /** Takes it out of sight. (What is stuck on it goes with it, and comes back with it.) */
  function remove(k: string) {
    for (const [m, d] of desk().stamps) if (d.on === k && nodes.has(m)) remove(m);
    nodes.get(k)?.remove(); pins.get(k)?.remove(); nodes.delete(k); pins.delete(k); ui.wall.delete(k);
  }
  /** Takes it down: a paper back into the drawer with what is drawn on it, a sticker away. */
  function off(k: string, from = { ...ui.wall.get(k)! }) {
    const mine = ui.threads.filter((t) => t.a === k || t.b === k), slip = desk().slips.get(k), mark = desk().stamps.get(k);
    ui.threads = ui.threads.filter((t) => !mine.includes(t));
    remove(k);
    desk().slips.delete(k); desk().stamps.delete(k);
    did(() => {
      if (slip) desk().slips.set(k, slip);
      if (mark) desk().stamps.set(k, mark);
      const s = layers.get(k);
      if (s) dirty.add(s);
      put(k, from);
      ui.threads.push(...mine.filter((t) => !ui.threads.includes(t)));
    });
    drawDrawer(); links(); stale();
  }

  // ---- the threads ----
  /** Where a thread ends: at the pin; at a sticker it goes under the glued edge. */
  const pinAt = (k: string): Pt => { const q = ui.wall.get(k)!; return { x: q.x + nodes.get(k)!.offsetWidth / 2, y: pins.has(k) ? q.y - 6 : q.y + 1 }; };
  const sag = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.1) });
  const path = (a: Pt, b: Pt) => { const m = sag(a, b); return `M${a.x},${a.y} Q${m.x},${m.y} ${b.x},${b.y}`; };
  type Box = { x: number; y: number; w: number; h: number };
  const inBox = (r: Box, x: number, y: number) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  /** The thread from one to the other; where a paper lies over its end, it goes under that paper. */
  function strung(a: Pt, b: Pt, over: Box[]) {
    if (!over.length) return path(a, b);
    const m = sag(a, b), n = Math.max(20, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5));
    let d = '', on = false;
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = 1 - t, x = s * s * a.x + 2 * s * t * m.x + t * t * b.x, y = s * s * a.y + 2 * s * t * m.y + t * t * b.y;
      const free = !over.some((r) => inBox(r, x, y));
      if (free) d += `${on ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
      on = free;
    }
    return d;
  }
  function links() {
    // The papers that lie over each thing's pin: measured once for them all.
    const boxes = lying().map(([k, e]) => { const q = ui.wall.get(k)!; return { k, x: q.x, y: q.y, w: e.offsetWidth, h: e.offsetHeight }; });
    const at = new Map<string, Pt>(), over = new Map<string, Box[]>();
    boxes.forEach((b, i) => { const p = pinAt(b.k); at.set(b.k, p); over.set(b.k, boxes.slice(i + 1).filter((r) => inBox(r, p.x, p.y))); });
    for (const [k, pn] of pins) { const p = at.get(k)!; pn.classList.toggle('under', over.get(k)!.length > 0); pn.style.left = `${p.x - 14}px`; pn.style.top = `${p.y - 12}px`; }
    svg.replaceChildren();
    const mk = (d: string, cls: string) => { const e = document.createElementNS(SVGNS, 'path'); e.setAttribute('d', d); e.setAttribute('class', cls); svg.append(e); return e; };
    ui.threads = ui.threads.filter((t) => at.has(t.a) && at.has(t.b));
    for (const t of ui.threads) {
      const d = strung(at.get(t.a)!, at.get(t.b)!, [...over.get(t.a)!, ...over.get(t.b)!]);
      if (!d) continue;
      mk(d, 'sh'); mk(d, 'th');
      // A thread lies over the pins it ends at: pressed over a pin it pulls a new thread from it, pressed elsewhere it comes off.
      mk(d, 'hit').addEventListener('mousedown', (e) => {
        if (tool || e.button || cardUnder(e.clientX, e.clientY, true)) return;
        e.preventDefault(); e.stopPropagation(); letGo();
        ui.threads = ui.threads.filter((x) => x !== t);
        links(); did(() => { ui.threads.push(t); });
      });
    }
    if (drag?.kind === 'thread') mk(path(at.get(drag.from)!, drag), 'th pull');
  }
  /** The thing under a point, looking through the threads; with onPin, only if the point is on its pin. */
  function cardUnder(x: number, y: number, onPin: boolean) {
    for (const e of document.elementsFromPoint(x, y)) {
      if (e instanceof SVGElement) continue;
      if (onPin && !e.classList.contains('pin')) return undefined;
      const k = e.closest<HTMLElement>('[data-key]')?.dataset.key;
      if (k) return k;
    }
    return undefined;
  }

  // ---- the hand: dragging, threads, drawing ----
  const surfaces = () => [ground, ...lying().flatMap(([k]) => layers.get(k) ?? [])];
  const radius = () => (tool?.kind === 'sponge' ? FOAM : PEN)[size];
  /** A press on a tool or the drawer ends what is being written, and leaves no button waiting for a key. */
  for (const e of [tools, drawer]) e.addEventListener('mousedown', (ev) => { letGo(); ev.preventDefault(); });
  cork.addEventListener('mousedown', (e) => {
    if (trayOpen) { trayOpen = false; drawTools(); drawFoot(); }
    // The right button or the wheel pressed moves the board whatever is in the hand; the left one by the bare cork.
    if (stroke || drag || (e.button === 0 && (tool || (e.target as HTMLElement).closest('[data-key], .hit')))) return;
    e.preventDefault(); letGo();
    going = null;
    pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
    cork.classList.add('pan');
  });
  wall.addEventListener('mousedown', (e) => {
    if (e.button || pan) return;
    const t = e.target as HTMLElement;
    if (tool) {
      e.preventDefault(); letGo();
      if (tool.kind === 'sticker') {
        // (The tool is put down here: the same press is not to take hold of the board as well.)
        e.stopPropagation();
        const p = onBoard(e.clientX, e.clientY), k = `s${desk().nid++}`;
        desk().slips.set(k, { pad: tool.pad, text: '' });
        put(k, { x: Math.round(p.x - 29 * WU), y: Math.round(p.y - GRIP) });
        moveTo(k, within(ui.wall.get(k)!, nodes.get(k)!)); links(); hold(null);
        did(() => { remove(k); desk().slips.delete(k); });
        write(k);
        return;
      }
      if (tool.kind === 'mark') { e.stopPropagation(); stamp(tool.id, e.clientX, e.clientY); return; }
      if (!optsShut) { optsShut = true; tools.querySelector('.anchor')?.remove(); }
      stroke = new Stroke(surfaces(), tool.kind === 'marker' ? INK[tool.ink].c : null, radius());
      const p = onBoard(e.clientX, e.clientY);
      stroke.to(p.x, p.y);
      return;
    }
    const onPin = cardUnder(e.clientX, e.clientY, true), key = onPin ?? t.closest<HTMLElement>('[data-key]')?.dataset.key;
    // A lit fact on a note is for the click that takes it.
    if (!key || t.closest('.fx') || (t.closest('.say') && t.closest('.say') === document.activeElement)) return;
    e.preventDefault(); letGo();
    const at = onBoard(e.clientX, e.clientY);
    if (onPin) { drag = { kind: 'thread', from: key, ...at }; return; }
    const q = ui.wall.get(key)!;
    drag = { kind: 'card', key, sx: e.clientX, sy: e.clientY, ox: q.x, oy: q.y, gx: at.x - q.x, gy: at.y - q.y };
    raise(key);
    nodes.get(key)!.classList.add('lift'); root.classList.add('held');
  });
  /** What is in the hand goes with the mouse, and stays in it when the board moves under it. */
  function carry() {
    if (!drag) return;
    const { x, y } = mouse, p = onBoard(x, y);
    if (drag.kind === 'new') {
      const g = drag.ghost.style;
      g.left = `${x - drag.gx * cam.z}px`; g.top = `${y - GRIP * cam.z}px`; g.transform = `scale(${cam.z})`;
      return;
    }
    if (drag.kind === 'card') {
      if (Math.hypot(x - drag.sx, y - drag.sy) < 4 && !drag.moved) return;
      drag.moved = true;
      moveTo(drag.key, within({ x: p.x - drag.gx, y: p.y - drag.gy }, nodes.get(drag.key)!));
      drawer.classList.toggle('off', drag.key !== 'v' && y > cork.getBoundingClientRect().bottom);
    } else { drag.x = p.x; drag.y = p.y; }
    links();
  }
  function move(e: PointerEvent) {
    mouse.x = e.clientX; mouse.y = e.clientY;
    follow();
    if (pan) { look({ z: cam.z, x: pan.cx + e.clientX - pan.x, y: pan.cy + e.clientY - pan.y }); return; }
    if (stroke) { for (const m of [...(e.getCoalescedEvents?.() ?? []), e]) { const p = onBoard(m.clientX, m.clientY); stroke.to(p.x, p.y); } return; }
    carry();
  }
  function up(e: MouseEvent) {
    release(e);
    later();
  }
  function release(e: MouseEvent) {
    // A mark can be pulled right off the tray too.
    if (pressed) {
      const far = Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 8;
      pressed = null;
      if (far && tool?.kind === 'mark' && wall.contains(document.elementFromPoint(e.clientX, e.clientY))) { stamp(tool.id, e.clientX, e.clientY); hold(null); }
      return;
    }
    if (pan) { pan = null; cork.classList.remove('pan'); return; }
    if (stroke) {
      const was = stroke.end();
      stroke = null;
      if (was.size) inked(was);
      return;
    }
    if (!drag) return;
    const d = drag;
    drag = null;
    drawer.classList.remove('off');
    if (d.kind === 'new') {
      d.ghost.remove(); root.classList.remove('held');
      // Dropped on the cork: there. Only clicked: a free place in sight. Dropped elsewhere: nothing.
      const c = cork.getBoundingClientRect(), p = onBoard(e.clientX, e.clientY), clicked = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5;
      const on = e.clientX > c.left && e.clientX < c.right && e.clientY > c.top && e.clientY < c.bottom;
      if (!on && !clicked) return;
      put(d.key, on ? { x: Math.round(p.x - d.gx), y: Math.round(p.y - GRIP) } : freeSpot());
      moveTo(d.key, within(ui.wall.get(d.key)!, nodes.get(d.key)!));
      drawDrawer(); links(); drawFoot();
      did(() => remove(d.key));
      stale();
    } else if (d.kind === 'card') {
      nodes.get(d.key)?.classList.remove('lift'); root.classList.remove('held');
      const back = { x: d.ox, y: d.oy }, mark = desk().stamps.get(d.key), was = mark && { ...mark };
      const home = () => { if (was) desk().stamps.set(d.key, { ...was }); moveTo(d.key, { ...back }); };
      if (!d.moved) {
        home(); links(); write(d.key);
        // Not moved at all: a paper is taken up and read.
        const n = d.key[0] === 'n' && ui.notes.find((x) => `n${x.id}` === d.key);
        if (n) ui.readAgain(n);
      } else if (e.clientY > cork.getBoundingClientRect().bottom) { if (d.key === 'v') { home(); links(); } else off(d.key, back); }
      else { if (mark) stick(d.key); links(); did(home); }
    } else {
      // (A mark on a paper is part of it.)
      const hit = cardUnder(e.clientX, e.clientY, false), to = (hit && desk().stamps.get(hit)?.on) || hit;
      if (to && to !== d.from && !desk().stamps.has(to) && !ui.threads.some((t) => (t.a === d.from && t.b === to) || (t.a === to && t.b === d.from))) {
        const t = { a: d.from, b: to };
        ui.threads.push(t); drawFoot();
        did(() => { ui.threads = ui.threads.filter((x) => x !== t); });
      }
      links();
    }
  }
  /** Layers were drawn on; `was`: what they were like. */
  function inked(was: Snap) {
    for (const s of was.keys()) dirty.add(s);
    did(() => { restore(was); for (const s of was.keys()) dirty.add(s); });
  }
  /** A place on the part of the cork in sight that nothing lies on. */
  function freeSpot(): Pt {
    const w = 90 * WU, h = 66 * WU, a = { x: -cam.x / cam.z, y: -cam.y / cam.z }, W = cork.clientWidth / cam.z, H = cork.clientHeight / cam.z;
    const mid0 = { x: a.x + W / 2 - w / 2, y: a.y + H / 2 - h / 2 };
    for (const more of [0, 1]) {
      let best: Pt | null = null, far = Infinity;
      for (let y = Math.max(26, a.y + 26 - more * H); y + h < Math.min(WORLD.h, a.y + H + more * H); y += 30) for (let x = Math.max(20, a.x + 20 - more * W); x + w < Math.min(WORLD.w, a.x + W + more * W); x += 40) {
        const d = Math.hypot(x - mid0.x, y - mid0.y);
        if (d < far && [...nodes].every(([k, n]) => { const q = ui.wall.get(k)!; return x + w < q.x || x > q.x + n.offsetWidth + 18 || y + h < q.y || y > q.y + n.offsetHeight + 22; })) { best = { x: Math.round(x), y: Math.round(y) }; far = d; }
      }
      if (best) return best;
    }
    return { x: Math.round(mid0.x), y: Math.round(mid0.y) };
  }

  // ---- the drawer: what is not up yet, the newest first ----
  function drawDrawer() {
    const loose = [...papers.keys()].filter((k) => !ui.wall.has(k)).reverse();
    if (sort && !loose.some((k) => around.kindOf(ui, k) === sort)) sort = null;
    dh.innerHTML = strip.innerHTML = '';
    for (const [id, name] of [[null, 'Всё'], ...around.sorts] as [string | null, string][]) {
      const n = id ? loose.filter((k) => around.kindOf(ui, k) === id).length : loose.length;
      if (!n && id) continue;
      const b = el('span', sort === id ? 'on' : '', `${name}<i>${n}</i>`);
      b.addEventListener('click', () => { sort = id; leaf = 0; if (folds.drawer) fold('drawer'); else drawDrawer(); });
      dh.append(b);
    }
    const h = el('span', 'hide', folds.drawer ? 'Развернуть' : 'Свернуть');
    h.append(art(chevron(folds.drawer ? 'up' : 'down', '#f7cb7c')));
    h.addEventListener('click', () => fold('drawer'));
    dh.append(h);
    drawer.classList.toggle('folded', folds.drawer);
    if (folds.drawer) return;
    if (!loose.length) strip.append(el('div', 'none', papers.size > 1 ? 'Ящик пуст: всё уже на доске' : 'Пока пусто: сюда ляжет всё, что узнаешь'));
    for (const k of loose) {
      if (sort && around.kindOf(ui, k) !== sort) continue;
      const t = el('div', 'th'), n = papers.get(k)!();
      t.append(n); strip.append(t);
      around.settle(n);
      const s0 = layers.get(k), data = desk().ink.get(k);
      if (s0) { const c = el('canvas', 'ink'); c.width = s0.canvas.width; c.height = s0.canvas.height; c.getContext('2d')!.drawImage(s0.canvas, 0, 0); c.style.cssText = s0.canvas.style.cssText; n.append(c); }
      else if (data) { const i = el('img', 'ink'), at = inkOf(data); i.onload = () => { i.style.width = `${(i.naturalWidth * WU) / 2}px`; }; i.style.left = `${(at.x * WU) / 2}px`; i.style.top = `${(at.y * WU) / 2}px`; i.src = at.src; n.append(i); }
      for (const d of desk().stamps.values()) if (d.on === k) { const m = markNode(d.id); m.style.cssText = `position:absolute;left:${d.dx}px;top:${d.dy}px`; n.append(m); }
      // A photo goes in whole, with its name; a paper is known by its top.
      const s = n.classList.contains('pol') ? (37 * unit()) / n.offsetHeight : 0.8 * plain();
      t.style.width = `${Math.round(n.offsetWidth * s)}px`;
      n.style.transform = `scale(${s})`;
      t.addEventListener('mousedown', (e) => pull(e, k));
    }
    strip.scrollLeft = leaf;
  }
  strip.addEventListener('scroll', () => { leaf = strip.scrollLeft; });
  strip.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); strip.scrollLeft += e.deltaY || e.deltaX; }, { passive: false });
  function pull(e: MouseEvent, key: string) {
    if (e.button) return;
    e.preventDefault(); letGo();
    hold(null);
    const ghost = papers.get(key)!();
    ghost.classList.add('ghost');
    root.append(ghost); root.classList.add('held');
    around.settle(ghost);
    ghost.style.transformOrigin = '0 0';
    mouse.x = e.clientX; mouse.y = e.clientY;
    drag = { kind: 'new', key, sx: e.clientX, sy: e.clientY, ghost, gx: Math.round(ghost.offsetWidth / 2) };
    carry();
  }

  // ---- the panel ----
  const DEEDS: { k: Tool['kind'] | null; name: string; how: string; art: () => HTMLCanvasElement; take: () => void }[] = [
    { k: null, name: 'Двигать', how: 'Двигать бумаги и саму доску', art: () => toolArt('hand'), take: () => hold(null) },
    { k: 'marker', name: 'Рисовать', how: 'Рисовать маркером где угодно', art: () => toolArt('marker', lastInk), take: () => hold({ kind: 'marker', ink: lastInk }) },
    { k: 'sponge', name: 'Стирать', how: 'Стереть маркер', art: () => toolArt('sponge'), take: () => hold({ kind: 'sponge' }) },
    { k: 'sticker', name: 'Записать', how: 'Записать мысль на стикер', art: () => toolArt('sticker', 'red', lastPad), take: () => hold({ kind: 'sticker', pad: lastPad }) },
    { k: 'mark', name: 'Отметить', how: 'Готовые знаки, надписи и предметы', art: () => toolArt('stamp'), take: () => { const open = !trayOpen; hold(null); trayOpen = open; drawTools(); drawFoot(); } },
  ];
  function drawTools() {
    tools.innerHTML = '';
    tools.classList.toggle('slim', folds.side);
    if (!armed) return;
    const now = trayOpen ? 'mark' : tool?.kind ?? null;
    for (const d of DEEDS) {
      tools.append(btn(`tb${now === d.k ? ' on' : ''}${d.k === 'marker' && !called ? ' call' : ''}`, d.how, [pic(d.art()), el('span', '', d.name)], d.take));
      if (now === d.k && tool && tool.kind !== 'mark' && !optsShut) {
        const a = el('div', 'anchor');
        a.append(options()); tools.append(a);
      }
    }
    const back = btn('tb deed first', 'Вернуть как было (Ctrl+Z)', [pic(toolArt('undo')), el('span', '', 'Отменить')], goBack);
    back.disabled = !undo.length;
    const clear = btn('tb deed', 'Снять всё с доски и стереть маркер', [pic(toolArt('clear')), el('span', '', 'Очистить')], askClear);
    clear.disabled = ui.wall.size < 2 && !desk().ink.size && !dirty.size;
    tools.append(back, clear, btn('fold', folds.side ? 'Развернуть панель' : 'Свернуть панель', [art(chevron(folds.side ? 'right' : 'left', '#f7cb7c'))], () => fold('side')));
    drawTray();
  }
  /** What the tool in hand can be: its colours, and how thick — as it will look on the cork. */
  function options() {
    const o = el('div', 'opts'), colours = el('div'), t = tool!;
    const sw = (on: boolean, name: string, c: string, f: () => void) => { const b = btn(`sw${on ? ' on' : ''}`, name, [], f); b.style.background = c; colours.append(b); };
    if (t.kind === 'marker') for (const k of Object.keys(INK) as Ink[]) sw(t.ink === k, INK[k].name, INK[k].c, () => hold({ kind: 'marker', ink: k }));
    if (t.kind === 'sticker') for (const k of Object.keys(PADS) as Pad[]) sw(t.pad === k, PADS[k].name, PADS[k].c, () => hold({ kind: 'sticker', pad: k }));
    if (colours.childElementCount) o.append(colours);
    if (t.kind === 'marker' || t.kind === 'sponge') {
      const row = el('div'), pen = t.kind === 'marker';
      PEN.forEach((_, i) => row.append(btn(`try${i === size ? ' on' : ''}`, (pen ? ['Тонкая линия', 'Средняя линия', 'Толстая линия'] : ['Маленькая губка', 'Средняя губка', 'Большая губка'])[i], [art(t.kind === 'marker' ? sample(17, 14, [1, 3, 7][i], t.ink) : spongeSize(i))], () => { size = i; hold(tool); })));
      o.append(el('div', 'cap', pen ? 'Толщина линии' : 'Размер губки'), row);
    }
    return o;
  }
  /** A word of his own: written on the stamp itself, in one of its inks, and it is in his hand. The last three stay in the tray. */
  function ownRow() {
    const box = el('div', 'own'), head = el('div', 'row'), row = el('div', 'row'), field = el('input', 'word'), take = el('button', 'get', 'Взять');
    field.maxLength = OWN_MAX; field.placeholder = 'НАПИШИ СВОЁ'; field.value = ownText; field.spellcheck = false;
    field.setAttribute('aria-label', 'Своя надпись');
    const inks = Object.entries(STAMP_INKS).map(([k, q]) => {
      const b = btn('sw', q.name, [], () => { ownInk = k; dip(); field.focus(); });
      b.style.background = q.c;
      b.addEventListener('mousedown', (e) => e.preventDefault());
      return [k, b] as const;
    });
    const dip = () => { field.style.color = STAMP_INKS[ownInk].c; for (const [k, b] of inks) b.classList.toggle('on', k === ownInk); take.disabled = !ownText.trim(); };
    const done = () => {
      if (!ownText.trim()) { field.focus(); return; }
      const id = ownId(ownInk, ownText), d = desk();
      d.own = [id, ...d.own.filter((x) => x !== id)].slice(0, 3);
      ownText = ''; trayOpen = false;
      field.blur(); hold({ kind: 'mark', id });
    };
    field.addEventListener('input', () => { ownText = field.value; dip(); });
    field.addEventListener('blur', later);
    field.addEventListener('keydown', (e) => {
      if (e.code === 'F1') return;
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); done(); }
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); field.blur(); }
    });
    take.addEventListener('click', done);
    dip();
    head.append(el('div', 'cap', 'Своя надпись'), ...inks.map(([, b]) => b));
    row.append(field, take);
    box.append(head, row);
    if (desk().own.length) box.append(tiles(desk().own));
    return box;
  }
  /** Marks to take, a tile for each: a click puts one in the hand, or it is pulled right off. */
  function tiles(ids: string[]) {
    const set = el('div', `set${markOf(ids[0]).word ? ' words' : ''}`);
    for (const id of ids) {
      const m = markOf(id), take = () => { trayOpen = false; hold({ kind: 'mark', id }); };
      const b = btn('', m.name, [m.word ? markNode(id).firstChild! : pic(markArt(m, true))], () => {});
      if (m.word) b.style.background = '#efe6d2';
      if (m.word && m.word.length > 11) b.style.gridColumn = 'span 2';
      b.addEventListener('mousedown', (e) => { if (e.button) return; e.preventDefault(); letGo(); mouse.x = e.clientX; mouse.y = e.clientY; pressed = { x: e.clientX, y: e.clientY }; take(); });
      b.addEventListener('click', (e) => { if (!e.detail) take(); });
      set.append(b);
    }
    return set;
  }
  /** The tray of marks beside the panel: pictures on one page, words on the other. */
  function drawTray() {
    mid.querySelector('.tray')?.remove();
    if (!trayOpen) return;
    const t = el('div', 'tray'), pages = el('div', 'pages');
    t.style.left = `${tools.offsetLeft + tools.offsetWidth + 3 * unit()}px`;
    for (const [id, name] of [['pics', 'Значки'], ['words', 'Надписи']] as const) pages.append(btn(page === id ? 'on' : '', name, [document.createTextNode(name)], () => { page = id; drawTray(); }));
    t.append(pages, tiles(TRAY[page]));
    if (page === 'words') t.append(ownRow());
    mid.append(t);
  }
  /** The mark in the hand goes with the mouse, as large as it will stand on the board. */
  function follow() {
    if (!shade) return;
    const over = document.elementFromPoint(mouse.x, mouse.y);
    shade.style.visibility = pressed || (over && wall.contains(over)) ? '' : 'hidden';
    shade.style.transform = `translate(${mouse.x - (shade.offsetWidth * cam.z) / 2}px, ${mouse.y - (shade.offsetHeight * cam.z) / 2}px) scale(${cam.z})`;
  }
  /** Takes a tool in hand (null — puts it back): the cursor is the thing itself. */
  function hold(t: Tool | null) {
    tool = t;
    optsShut = false;
    if (t) { trayOpen = false; called = true; }
    if (t?.kind === 'marker') lastInk = t.ink;
    if (t?.kind === 'sticker') lastPad = t.pad;
    wall.classList.toggle('busy', !!t);
    drawShade(); cursor();
    drawTools(); drawFoot(); follow();
  }
  function drawShade() {
    shade?.remove(); shade = null;
    if (tool?.kind === 'mark') { shade = markNode(tool.id); shade.classList.add('shade'); root.append(shade); }
  }
  const scaled = (src: HTMLCanvasElement, k: number) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  /** The hand as the cursor over the board and the drawer, open and holding; the same as on the panel. */
  let palmed = 0;
  function palms() {
    const k = Math.min(3, unit());
    if (k === palmed || !armed) return;
    palmed = k;
    root.style.setProperty('--palm', `url(${scaled(toolArt('hand'), k).toDataURL()}) ${9 * k} ${11 * k}, grab`);
    root.style.setProperty('--grip', `url(${scaled(gripArt(), k).toDataURL()}) ${9 * k} ${6 * k}, grabbing`);
  }
  /** The sponge in the hand is as large as what it wipes. */
  function cursor() {
    const u = Math.min(3, unit());
    if (!tool) cork.style.cursor = '';
    else if (tool.kind === 'sticker') cork.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(stickySvg(tool.pad, 58, 54, u / 2))}") ${(29 * u) / 2} ${4 * u}, crosshair`;
    else if (tool.kind === 'mark') cork.style.cursor = 'none';
    else {
      const pen = tool.kind === 'marker', c = tool.kind === 'marker' ? scaled(toolArt('marker', tool.ink), u) : scaled(toolArt('sponge'), Math.max(0.8, Math.min(4.6, (radius() * 2 * cam.z) / 17)));
      cork.style.cursor = `url(${c.toDataURL()}) ${pen ? `${u} ${c.height - 2 * u}` : `${c.width >> 1} ${c.height >> 1}`}, crosshair`;
    }
  }

  // ---- all of it away ----
  /** Asked in a window of its own: E clears, Esc leaves it be. */
  function askClear() {
    if (asks) return;
    letGo(); hold(null);
    asks = el('div', 'asks');
    const box = el('div', '', '<div class="ti">Очистить доску?</div><p>Бумаги вернутся в ящик. Стикеры, метки, нити и рисунки исчезнут. Передумаешь — нажми «Отменить».</p>'), two = el('div', 'two');
    const yes = btn('yes', 'Очистить', [hintCap('E'), document.createTextNode('Очистить')], () => answer(true));
    two.append(yes, btn('', 'Отмена', [hintCap('ESC'), document.createTextNode('Отмена')], () => answer(false)));
    box.append(two); asks.append(box);
    asks.addEventListener('mousedown', (e) => { if (e.target === asks) answer(false); });
    win.append(asks);
  }
  function answer(yes: boolean) {
    asks?.remove(); asks = null;
    if (yes) clearBoard();
    later();
  }
  /** The board as it was at first: the papers back in the drawer and clean, his stickers, marks and threads away; one step back returns it all. */
  function clearBoard() {
    keep();
    const d = desk(), was = { wall: [...ui.wall].map(([k, q]) => [k, { ...q }] as const), threads: ui.threads, slips: [...d.slips], stamps: [...d.stamps].map(([k, m]) => [k, { ...m }] as const), ink: [...d.ink] };
    const snap: Snap = new Map([...layers.values()].filter((s) => d.ink.has(s.key)).map((s) => [s, whole(s)]));
    for (const s of snap.keys()) cleared(s);
    for (const k of [...nodes.keys()]) if (k !== 'v') remove(k);
    ui.threads = []; d.slips.clear(); d.stamps.clear(); d.ink.clear();
    // (His marks were on the victim's photo too.)
    drawDrawer(); links(); stale();
    did(() => {
      for (const [k, v] of was.slips) d.slips.set(k, v);
      for (const [k, m] of was.stamps) d.stamps.set(k, { ...m });
      for (const [k, v] of was.ink) d.ink.set(k, v);
      restore(snap);
      ui.wall = new Map(was.wall.map(([k, q]) => [k, { ...q }]));
      ui.threads = [...was.threads];
      hang();
    });
  }
  function wipeAll() {
    const was: Snap = new Map(surfaces().map((s) => [s, whole(s)]));
    for (const s of was.keys()) cleared(s);
    inked(was);
  }

  // ---- the window ----
  function drawFoot() {
    ft.innerHTML = '';
    const tip = el('div', 'tip tips'), zoom: [Btn3, string] = ['wheel', 'Увеличить / уменьшить'], pull0: [Btn3, string] = ['right', 'Двигать доску'];
    const says: [Btn3, string][] = document.activeElement?.classList.contains('say') ? [['left', 'Щёлкни мимо — готово']]
      : trayOpen ? [['left', 'Выбери метку']]
      : tool ? [['left', { marker: 'Рисовать', sponge: 'Стирать', sticker: 'Приклеить', mark: 'Приклеить' }[tool.kind]], pull0, zoom]
      // What he has not tried yet comes first: a paper out of the drawer, then a thread.
      : ui.wall.size < 3 ? [['left', 'Тяни записи из ящика на доску'], zoom] : ui.threads.length ? [zoom, ['left', 'Нить между булавками']] : [['left', 'Тяни нить от булавки к булавке'], zoom];
    for (const [b, word] of says) { const m = el('span', 'm'); m.append(mouseHint(b), word); tip.append(m); }
    ft.append(tip);
    const key = (caps: string[], word: string, f: () => void) => { const k = el('div', 'k'); k.append(...caps.map(hintCap), word); k.addEventListener('mousedown', (e) => e.preventDefault()); k.addEventListener('click', f); ft.append(k); };
    if (tool?.kind === 'sponge') key([], 'Стереть весь маркер', wipeAll);
    if (document.activeElement?.classList.contains('say')) key(['ESC'], 'Готово', letGo);
    else {
      key(['F'], 'Вся доска', stepBack);
      if (tool) key(['ESC'], 'Положить', () => hold(null));
      else { key(['TAB'], 'Весь экран', () => fullScreen(true)); key(['Q', 'E'], 'Вкладки', () => around.step(ui, 1)); key(['ESC'], 'Закрыть', () => ui.toggleBoard(false)); }
    }
    // In a narrow window the last hints give way.
    while (tip.children.length > 1 && tip.scrollWidth > tip.clientWidth) tip.lastElementChild!.remove();
  }
  /** The window on whole art px, and the panel's buttons as tall as there is room for. */
  function layout() {
    const u = unit();
    win.classList.toggle('full', full);
    win.style.width = `${full ? Math.ceil(innerWidth / u) * u : (Math.floor(innerWidth / u) - 2 * EDGE) * u}px`;
    win.style.height = full ? `${innerHeight}px` : `${(Math.floor(innerHeight / u) - 2 * EDGE) * u}px`;
    behind(win, 1, (p, w, h) => plate(p, w, h));
  }
  const low = () => mid.clientHeight / unit() < 160;
  function fit() {
    mid.classList.toggle('low-win', low());
    mid.style.setProperty('--bh', String(Math.max(13, Math.min(22, Math.floor((mid.clientHeight / unit() - (low() ? 52 : 66)) / 5)))));
  }
  /** Lays the window out; what he looks at stays in the middle. */
  function arrange() {
    const back = stay();
    layout(); drawDrawer(); drawFoot(); fit(); drawTools(); drawFull();
    going = null;
    look(back());
  }
  /** Where he looks now, to be found again when the frame is of another size: the whole board stays the whole board. */
  function stay(): () => Cam {
    const at = middle(cam, saw), z = cam.z, far = saw.w > 0 && z <= Math.max(saw.w / WORLD.w, saw.h / WORLD.h) * 1.02;
    return () => (far ? facing(middle(all()), zMin()) : facing(at, z));
  }
  function fold(what: 'side' | 'drawer') {
    folds = { ...folds, [what]: !folds[what] };
    if (!full) try { localStorage.setItem(FOLDS, JSON.stringify(folds)); } catch { /* not kept */ }
    trayOpen = false;
    arrange();
  }
  /** The board over the whole screen and back; the panels are folded there and stand as they were after. */
  function setFull(on: boolean) {
    if (on === full) return false;
    if (on) { before = folds; folds = { side: true, drawer: true }; } else folds = before;
    full = on; trayOpen = false;
    return true;
  }
  const fullScreen = (on: boolean) => { if (setFull(on)) arrange(); };
  const fullB = el('button', 'full-b');
  fullB.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); letGo(); });
  fullB.addEventListener('click', () => fullScreen(!full));
  cork.append(fullB);
  function drawFull() {
    fullB.title = full ? 'Выйти из полного экрана (Esc)' : 'На весь экран (Tab)';
    fullB.setAttribute('aria-label', fullB.title);
    if (full) fullB.replaceChildren(hintCap('ESC'), 'Выйти'); else fullB.replaceChildren(art(corners('#f7cb7c')));
  }

  /** Everything on the wall hung anew, from the lowest up. */
  function hang() {
    const { slips, stamps } = desk();
    // A mark is where its paper is; one whose paper is no more is gone too.
    for (const [m, d] of [...stamps]) if (d.on && !ui.wall.has(d.on)) { ui.wall.delete(m); if (!papers.has(d.on) && !slips.has(d.on)) stamps.delete(m); }
    for (const k of [...ui.wall.keys()]) if (!papers.has(k) && !slips.has(k) && !stamps.has(k)) unpin(ui, k);
    if (!ui.wall.has('v')) ui.wall.set('v', { ...START });
    nodes.clear(); pins.clear();
    wall.replaceChildren(ground.canvas, svg);
    fitLayer(ground);
    for (const k of [...ui.wall.keys()]) if (!nodes.has(k) && !stamps.get(k)?.on) put(k);
  }
  /** Takes its place in the board's window. */
  function show(w: HTMLElement, foot: HTMLElement) {
    win = w; ft = foot; live = me; waiting = false;
    if (!armed) void toolsReady.then(stale);
    if (!written) void document.fonts.load("700 20px 'Caveat'", 'Кто? abc').then(stale, () => {});
    papers = around.papers(ui);
    win.append(mid, drawer, ft);
    layout(); palms(); hang(); drawShade();
    arrange(); links();
    if (!seen) { seen = true; look(all()); }
  }
  /** Another tab, or the board shut: the tool is put down, the window is as large as it was. */
  function leave() {
    letGo();
    asks?.remove(); asks = null; going = null; pressed = null;
    if (drag?.kind === 'new') drag.ghost.remove();
    drag = null; stroke = null; pan = null;
    root.classList.remove('held'); cork.classList.remove('pan');
    trayOpen = false; tool = null; wall.classList.remove('busy'); cork.style.cursor = '';
    drawShade(); setFull(false);
  }
  /** A key while the wall is up; true if it was used. */
  function key(e: KeyboardEvent): boolean {
    if (asks) { if (!e.repeat) { if (e.code === 'Escape') answer(false); else if (e.code === 'KeyE' || e.code === 'Enter') answer(true); } return true; }
    if (drag || stroke || pan) return true;
    if (e.code === 'Escape') { if (tool || trayOpen) { trayOpen = false; hold(null); return true; } if (full) { fullScreen(false); return true; } return false; }
    if (e.code === 'Tab') { if (!e.repeat) fullScreen(!full); return true; }
    if (e.ctrlKey || e.metaKey) { if (e.code === 'KeyZ') { goBack(); return true; } return false; }
    if (e.code === 'KeyF') { if (!e.repeat) stepBack(); return true; }
    return false;
  }
  /** What is under one name now is under another (caseui.ts): the ink on it too, and nothing before can be taken back. */
  function rekey(from: string, to: string) {
    keep();
    const s = layers.get(from);
    layers.delete(from);
    if (s && !layers.has(to)) { s.key = to; layers.set(to, s); }
    undo.length = 0;
  }
  const me = { root, show, leave, key, keep, busy, rekey, move, up, hold: () => { waiting = true; } };
  return me;
}

let installed = false;
/** Shows the case's wall in the board's window `win`, over its foot `ft`. */
export function showWall(ui: CaseUI, root: HTMLElement, win: HTMLElement, ft: HTMLElement, around: Around) {
  if (!installed) {
    installed = true;
    addEventListener('pointermove', (e) => live?.move(e));
    addEventListener('mouseup', (e) => live?.up(e));
  }
  let w = walls.get(ui);
  if (!w) walls.set(ui, w = makeWall(ui, root, around));
  w.show(win, ft);
}
/** Something is in the hand, or being written: the board is not to be drawn now; it will be, when it can. */
export function wallBusy(ui: CaseUI) {
  const w = walls.get(ui);
  if (!w || w !== live || !w.busy()) return false;
  w.hold();
  return true;
}
export function leaveWall(ui: CaseUI) { const w = walls.get(ui); if (w && w === live) { live = null; w.leave(); } }
export const wallKey = (ui: CaseUI, e: KeyboardEvent) => { const w = walls.get(ui); return !!w && w === live && w.key(e); };
/** What is drawn on the wall, into the case's own record: before it is saved. */
export const keepInk = (ui: CaseUI) => walls.get(ui)?.keep();
export const rekey = (ui: CaseUI, from: string, to: string) => walls.get(ui)?.rekey(from, to);
/** Another case's record is laid over this one: its wall is made anew. */
export const dropWall = (ui: CaseUI) => { leaveWall(ui); walls.delete(ui); };

// ---- pinned from elsewhere: a talk, the notes, a person's file ----

const sizeOf = (k: string) => (k[0] === 'n' ? { w: 352, h: 200 } : k[0] === 'f' ? { w: 264, h: 170 } : k[0] === 's' ? { w: 232, h: 230 } : { w: 256, h: 328 });
/** A free place under the victim, near the middle, for something pinned without being placed. */
function autoSpot(ui: CaseUI, key: string): Pt {
  const s = sizeOf(key), v = ui.wall.get('v') ?? START, mid = v.x + 128, jit = ((hash(key) % 1000) / 500 - 1) * 6;
  const boxes = [...ui.wall].filter(([k]) => k[0] !== 'm').map(([k, q]) => { const z = sizeOf(k); return { x: q.x, y: q.y, r: q.x + z.w, b: q.y + z.h }; });
  if (!ui.wall.has('v')) boxes.push({ x: START.x, y: START.y, r: START.x + 256, b: START.y + 328 });
  for (const top of [v.y + 358, 60]) for (let y = top; y + s.h < WORLD.h; y += 30) for (let i = 0; i < 60; i++) {
    const x = Math.round(mid - s.w / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 50 + jit);
    if (x < 12 || x + s.w > WORLD.w - 12) continue;
    if (boxes.every((b) => x + s.w + 18 < b.x || x > b.r + 18 || y + s.h + 22 < b.y || y > b.b + 22)) return { x, y: Math.round(y) };
  }
  return { x: 20, y: 40 };
}
export function pinTo(ui: CaseUI, key: string) { ui.wall.set(key, autoSpot(ui, key)); }
export function unpin(ui: CaseUI, key: string) {
  ui.wall.delete(key);
  for (const [m, d] of ui.desk.stamps) if (d.on === key) ui.wall.delete(m);
  ui.threads = ui.threads.filter((t) => t.a !== key && t.b !== key);
}

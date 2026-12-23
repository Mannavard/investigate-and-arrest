/**
 * Lab (dev only): the board's paper — cards, notebook pages, legal sheets, polaroids, pins and cork — from
 * Pixellab (lab/city/board/*.png, the close-up style: docs/closeup-art.md). A sheet grows to fit its words:
 * its edges stay as drawn, the middle is stretched across and repeated down, a whole number of ruled
 * lines at a time, so a long note is a longer sheet of the same paper, not a smeared one.
 */
const ART = import.meta.glob('./board/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const url = (n: string) => ART[`./board/${n}.png`];

/** Art px to screen px: the same on every piece of the board. */
export const PX = 3;

export type Paper = 'card' | 'notebook' | 'legal';
/** Where each sheet is cut: l/r — the edges kept, top/bottom — the same; rows a..b repeat down the middle. */
const CUT: Record<Paper, { l: number; r: number; top: number; a: number; b: number; bottom: number }> = {
  card: { l: 6, r: 6, top: 7, a: 7, b: 29, bottom: 5 },
  notebook: { l: 7, r: 4, top: 10, a: 10, b: 20, bottom: 10 },
  legal: { l: 6, r: 3, top: 13, a: 13, b: 21, bottom: 9 },
};
/** The inside a text may fill, in art px from each edge. */
export const PAD: Record<Paper, [number, number, number, number]> = {
  card: [8, 5, 4, 5],
  notebook: [4, 4, 4, 8],
  legal: [10, 3, 4, 7],
};

const imgs = new Map<string, HTMLImageElement>();
let waiting: (() => void)[] = [];
for (const n of ['card', 'notebook', 'legal', 'polaroid', 'pin-red', 'pin-brass', 'cork']) {
  const i = new Image();
  i.src = url(n);
  i.onload = () => { if ([...imgs.values()].every((x) => x.complete)) { const w = waiting; waiting = []; w.forEach((f) => f()); } };
  imgs.set(n, i);
}
/** Runs f once every picture is in. */
export function whenReady(f: () => void) {
  if ([...imgs.values()].every((x) => x.complete && x.naturalWidth)) f();
  else waiting.push(f);
}
export const artUrl = url;

const made = new Map<string, string>();
/** A sheet of this paper w×h art px, as a data URL (made once per size). */
function sheet(kind: Paper, w: number, h: number): string {
  const key = `${kind}:${w}x${h}`;
  const got = made.get(key);
  if (got) return got;
  const src = imgs.get(kind)!;
  const c = CUT[kind];
  const SW = src.naturalWidth, SH = src.naturalHeight;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  // One band of the source (rows sy..sy+sh) laid across the width: edges as they are, the middle stretched.
  const band = (sy: number, sh: number, dy: number) => {
    g.drawImage(src, 0, sy, c.l, sh, 0, dy, c.l, sh);
    g.drawImage(src, c.l, sy, SW - c.l - c.r, sh, c.l, dy, w - c.l - c.r, sh);
    g.drawImage(src, SW - c.r, sy, c.r, sh, w - c.r, dy, c.r, sh);
  };
  band(0, c.top, 0);
  const end = h - c.bottom;
  for (let y = c.top; y < end; y += c.b - c.a) band(c.a, Math.min(c.b - c.a, end - y), y);
  band(SH - c.bottom, c.bottom, end);
  const out = cv.toDataURL();
  made.set(key, out);
  return out;
}

/**
 * Dresses `node` (already in the page, its width set) as a sheet of `kind`: padding to the paper's inside,
 * then the sheet made to its height.
 */
export function dress(node: HTMLElement, kind: Paper) {
  const [t, r, b, l] = PAD[kind];
  node.style.padding = `${t * PX}px ${r * PX}px ${b * PX}px ${l * PX}px`;
  node.classList.add('paper');
  const fit = () => {
    const w = Math.round(node.offsetWidth / PX), h = Math.max(CUT[kind].top + CUT[kind].bottom + 2, Math.ceil(node.offsetHeight / PX));
    node.style.width = `${w * PX}px`;
    node.style.minHeight = `${h * PX}px`;
    node.style.backgroundImage = `url(${sheet(kind, w, h)})`;
    node.style.backgroundSize = `${w * PX}px ${h * PX}px`;
  };
  whenReady(fit);
}

/** The polaroid's window for the photo, in art px: x, y, w, h. */
export const PHOTO = { x: 3, y: 3, w: 25, h: 26 };
export const POLAROID = { w: 32, h: 41 };
/** One px of the polaroid's art, in px of the plates' art. */
export const POL = 2;

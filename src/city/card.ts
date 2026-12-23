/**
 * The card of whoever, or whatever, he clicked on, in the bottom left corner: laid out as a talk is — the picture
 * in its frame with the name on the amber tab under it, what is known on the right, the keys at the foot.
 */
import { capCanvas } from './keyhints';
import { behind, nameTab, onSize, plate, unit } from './frame';

const CSS = `
#card { position: fixed; isolation: isolate; box-sizing: border-box; left: calc(var(--u) * 5); bottom: calc(var(--u) * 5); width: min(calc(var(--u) * 256), calc(100vw - var(--u) * 10)); max-height: min(calc(var(--u) * 170), calc(100vh - var(--u) * 10)); display: grid; grid-template: minmax(0, 1fr) calc(var(--u) * 13) / calc(var(--u) * 80) minmax(0, 1fr); font: calc(var(--u) * 3.6)/calc(var(--u) * 8) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#card[hidden] { display: none; }
body.dlg-open #card, body.board-open #card { visibility: hidden; }
body:has(#card:not([hidden])) #hint { opacity: 0 !important; transition: none; }
#card canvas { display: block; image-rendering: pixelated; }
#card .left { display: flex; flex-direction: column; align-items: center; min-width: 0; padding: calc(var(--u) * 9) 0 calc(var(--u) * 6); }
#card .photo { flex: none; background: #3a3558; box-shadow: 0 0 0 var(--u) #837f9c, 0 0 0 calc(var(--u) * 2) #15121f; }
#card .tab { flex: none; position: relative; isolation: isolate; box-sizing: border-box; margin-top: calc(var(--u) * 5); height: calc(var(--u) * 11); line-height: calc(var(--u) * 11); padding: 0 calc(var(--u) * 5); color: #201c33; white-space: nowrap; }
#card .tab.no { color: #aaa5b4; }
#card .sub { margin-top: calc(var(--u) * 2); padding: 0 calc(var(--u) * 4); color: #aaa5b4; font-size: calc(var(--u) * 3); line-height: calc(var(--u) * 6.5); text-align: center; text-wrap: balance; }
#card .info { min-width: 0; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #4a4768 transparent; margin-top: var(--u); padding: calc(var(--u) * 7) calc(var(--u) * 9) calc(var(--u) * 6); border-left: var(--u) solid #37324f; }
#card .row { display: grid; grid-template-columns: calc(var(--u) * 34) minmax(0, 1fr); }
#card .row > :first-child { color: #aaa5b4; }
#card .dim { color: #8f899f; }
#card h4 { margin: calc(var(--u) * 5) 0 calc(var(--u) * 2); padding-top: calc(var(--u) * 4); border-top: var(--u) solid #37324f; font: inherit; color: #f7cb7c; }
#card h4:first-child { margin-top: 0; padding-top: 0; border: 0; }
#card ul { margin: 0; padding: 0; list-style: none; }
#card li { color: #d9d0c4; text-wrap: pretty; }
#card li + li { margin-top: calc(var(--u) * 2); }
#card li.now { color: #f4e6c8; }
#card .t { color: #f7cb7c; }
#card .link { color: #86cfc4; cursor: pointer; }
#card .link:hover { text-decoration: underline; }
#card .ft { grid-column: 1 / 3; display: flex; justify-content: flex-end; margin: 0 var(--u) var(--u); padding: 0 calc(var(--u) * 9); background: #17142a; color: #aaa5b4; font-size: calc(var(--u) * 3.4); line-height: calc(var(--u) * 12); }
#card .ft > div { display: flex; align-items: center; gap: calc(var(--u) * 3); cursor: pointer; }
#card .ft > div:hover { color: #f7cb7c; }
#card .ft canvas { height: calc(var(--u) * 9); }
`;

/** `known`: he has a name (or it is a thing); else the tab is not lit. `html`: rows, headed lists. */
export interface CardOf { photo: HTMLCanvasElement; name: string; known: boolean; sub?: string; html: string }
/** One known thing: what it is, and what is known. */
export const row = (label: string, html: string) => `<div class="row"><span>${label}</span><span>${html}</span></div>`;

export class Card {
  private tab: HTMLElement | null = null;
  constructor(private el: HTMLElement) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    // Its own scroll: the town's zoom is not meant.
    el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    onSize(() => this.draw());
    document.fonts.addEventListener('loadingdone', () => this.draw());
  }
  get open() { return !this.el.hidden; }
  close() { this.el.hidden = true; }

  /** Shows it; returns the part on the right, for whoever has links in it. */
  show(c: CardOf): HTMLElement {
    const div = (cls: string) => { const d = document.createElement('div'); d.className = cls; return d; };
    const left = div('left'), photo = div('photo'), tab = div(`tab${c.known ? '' : ' no'}`), info = div('info'), ft = div('ft'), esc = div('');
    const pic = whole(c.photo);
    photo.append(pic);
    tab.textContent = c.name;
    left.append(photo, tab);
    if (c.sub) { const s = div('sub'); s.textContent = c.sub; left.append(s); }
    info.innerHTML = c.html;
    esc.append(capCanvas('ESC', 1, false, 1), 'Закрыть');
    esc.addEventListener('click', () => this.close());
    ft.append(esc);
    this.el.replaceChildren(left, info, ft);
    this.tab = c.known ? tab : null;
    this.el.hidden = false;
    this.draw();
    return info;
  }

  /** Whole art px, or the outline comes out uneven. */
  private draw() {
    if (this.el.hidden) return;
    const u = unit(), up = (n: number) => `${Math.ceil(n / u) * u}px`;
    this.el.style.height = '';
    this.el.style.height = up(this.el.offsetHeight);
    behind(this.el, 1, (p, w, h) => plate(p, w, h));
    if (this.tab) { this.tab.style.width = ''; this.tab.style.width = up(this.tab.getBoundingClientRect().width); nameTab(this.tab); }
  }
}

/** A face is 64 art px wide; its own 128 px are halved first where they would not fall on whole screen px. */
function whole(c: HTMLCanvasElement): HTMLCanvasElement {
  let out = c;
  if (c.width === 128 && unit() % 2) {
    out = document.createElement('canvas');
    out.width = out.height = 64;
    const g = out.getContext('2d')!;
    g.imageSmoothingEnabled = true;
    g.drawImage(c, 0, 0, 64, 64);
  }
  const w = Math.min(64, c.width);
  out.style.cssText = `width:calc(var(--u) * ${w});height:calc(var(--u) * ${(w * c.height) / c.width})`;
  return out;
}

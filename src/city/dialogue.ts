/**
 * The dialogue box at the bottom of the screen, as in games: a portrait, a name, the line typed out;
 * E, Space, Enter or a click goes on (the first press finishes the line). A choice shows numbered
 * options (digits pick). Esc leaves. Nothing about the case lives here: callers give it pages and
 * choices.
 */

import { capCanvas } from './keyhints';
import { behind, onSize, plate, radioSet, unit } from './frame';

/** `radio`: he is not here, his voice comes over the set. `at`: where he stands on the screen now: the bubble hangs over him. */
export interface Speaker { name: string; sub?: string; face?: HTMLCanvasElement | null; radio?: boolean; at?: () => { x: number; y: number } | null }
/** One page: who speaks (null — the detective's own eye: no portrait), what, and what was asked. */
export interface Page { who: Speaker | null; text: string; asked?: string }
export interface Choice { text: string; done?: boolean; run: () => void }

const CPS = 70;

const CSS = `
#dlg { position: fixed; z-index: 5; inset: 0; pointer-events: none; font: calc(var(--u) * 3.875)/calc(var(--u) * 11) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#dlg[hidden] { display: none; }
#dlg canvas { image-rendering: pixelated; display: block; }
#dlg .bub { pointer-events: auto; position: absolute; isolation: isolate; box-sizing: border-box; bottom: calc(var(--u) * 15); padding: calc(var(--u) * 7) calc(var(--u) * 23) calc(var(--u) * 8) calc(var(--u) * 11); cursor: pointer; }
#dlg .bub.pick { cursor: default; padding-right: calc(var(--u) * 9); }
#dlg .bub.radio { left: calc(var(--u) * 98); width: min(calc(var(--u) * 250), calc(100vw - var(--u) * 164)); }
#dlg .bub.face { width: calc(var(--u) * 195); }
#dlg .bub.eye { left: 0; right: 0; margin: 0 auto; width: min(calc(var(--u) * 220), calc(100vw - var(--u) * 128)); }
/* Whoever stands here, seen: the portrait on the left in the map's own frame, the words beside it. */
#dlg .bub.seen { padding-left: calc(var(--u) * 82); min-height: calc(var(--u) * 82); }
#dlg .bub.seen.face, #dlg .bub.seen.eye { width: min(calc(var(--u) * 232), calc(100vw - var(--u) * 128)); }
#dlg .por { position: absolute; left: calc(var(--u) * 9); top: calc(var(--u) * 9); width: calc(var(--u) * 64); height: calc(var(--u) * 64); box-shadow: 0 0 0 var(--u) #837f9c, 0 0 0 calc(var(--u) * 2) #15121f; }
#dlg .set { position: absolute; left: calc(var(--u) * 12); bottom: min(0px, calc(100vh - var(--u) * 248)); width: calc(var(--u) * 78); }
#dlg .nm { color: #f7cb7c; }
#dlg .sub { color: #aaa5b4; font-size: calc(var(--u) * 3); }
#dlg .asked { color: #aaa5b4; }
#dlg .txt { white-space: pre-wrap; text-wrap: pretty; }
#dlg .hid { visibility: hidden; }
#dlg .fact { color: #f7cb7c; }
#dlg .more { position: absolute; right: calc(var(--u) * 6); bottom: calc(var(--u) * 6); }
#dlg .more[hidden] { display: none; }
#dlg .ch { display: grid; line-height: calc(var(--u) * 9.5); }
#dlg .ch.two { grid-template-columns: 1fr 1fr; column-gap: calc(var(--u) * 6); }
#dlg .ci { display: flex; cursor: pointer; }
#dlg .ci:hover { background: #55303a; }
#dlg .ci .k { color: #e0a050; flex: none; min-width: 3.2em; }
#dlg .ci.done { color: #9a94a8; }
body.dlg-open #toast { bottom: auto; top: 24px; }
body.dlg-open #keys { display: none; }
body.dlg-open #hint { opacity: 0; transition: none; }
`;

export class Dialogue {
  private el = document.createElement('div');
  private pages: Page[] = [];
  private page: Page | null = null;
  private shown = 0;
  private then: (() => void) | null = null;
  private choices: Choice[] | null = null;
  private onEsc: (() => void) | null = null;
  private escText = 'Уйти';
  private txt: HTMLElement | null = null;
  private more: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  /** The set with each caller's face on it, made once. */
  private sets = new Map<HTMLCanvasElement, HTMLCanvasElement>();

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el.id = 'dlg';
    this.el.hidden = true;
    this.el.addEventListener('click', (e) => { if (!this.choices && !(e.target as HTMLElement).closest('.ci')) this.next(); });
    document.body.append(this.el);
    onSize(() => { if (this.open) this.place(true); });
  }

  get open() { return !this.el.hidden; }

  /** Pages one after another; then `then` (another choice, say). Esc: `esc`, or just closes. */
  show(pages: Page[], then: (() => void) | null = null, esc: (() => void) | null = null) {
    this.pages = pages.slice();
    this.then = then;
    this.onEsc = esc;
    this.choices = null;
    this.turn();
  }

  /** Options to pick, under a line of the speaker's (or none). */
  choose(who: Speaker | null, line: string | null, choices: Choice[], esc: () => void, escText = 'Уйти') {
    this.escText = escText;
    this.pages = [];
    this.then = null;
    this.choices = choices;
    this.onEsc = esc;
    this.page = { who, text: line ?? '' };
    this.shown = this.page.text.length;
    this.render();
    this.setOpen(true);
  }

  close() {
    this.pages = [];
    this.page = null;
    this.choices = null;
    this.then = null;
    this.onEsc = null;
    cancelAnimationFrame(this.raf);
    this.setOpen(false);
  }

  /** Keys while open. True: taken. */
  key(code: string): boolean {
    if (!this.open) return false;
    if (code === 'Escape') { const f = this.onEsc; this.close(); f?.(); return true; }
    if (this.choices) {
      if (code.startsWith('Digit')) { const i = Number(code.slice(5)) - 1; this.choices[i]?.run(); }
      return true;
    }
    if (code === 'KeyE' || code === 'Space' || code === 'Enter') this.next();
    return true;
  }

  private setOpen(v: boolean) {
    this.el.hidden = !v;
    document.body.classList.toggle('dlg-open', v);
    cancelAnimationFrame(this.hang);
    if (!v) return;
    this.place(true);
    const follow = () => { this.place(); this.hang = requestAnimationFrame(follow); };
    this.hang = requestAnimationFrame(follow);
  }

  private hang = 0;
  /** This line's bubble hangs over the speaker. */
  private over = false;
  private was = '';
  /**
   * Puts the bubble over the one who speaks and keeps it there while the view moves; no room for it over his
   * head (or he is out of the picture) — at the bottom, as the detective's own thoughts.
   */
  private place(fresh = false) {
    const b = this.el.querySelector<HTMLElement>('.bub'), who = this.page?.who;
    if (!b) return;
    const u = unit(), W = innerWidth, H = innerHeight;
    let kind = who?.radio ? 'radio' : 'eye', at = who?.radio ? null : who?.at?.() ?? null, tx = 0;
    if (at && (at.x < 0 || at.y < 0 || at.x > W || at.y > H)) at = null;
    if (at) {
      b.classList.remove('eye'); b.classList.add('face');
      const w = b.offsetWidth, gap = 14 * u, top = at.y - gap - b.offsetHeight;
      // Clear of the case in the top right corner.
      const c = document.getElementById('banner')?.getBoundingClientRect();
      const end = c && c.width && top < c.bottom + 4 * u ? c.left - 6 * u : W - 6 * u;
      const x = Math.round(Math.max(6 * u, Math.min(end - w, at.x - 146 * u)) / u) * u;
      tx = Math.round((at.x - x) / u);
      // Where it opens it stays till the next line: a step of the view must not throw it to the bottom.
      const fits = fresh ? top >= 4 * u && tx > 13 && tx < w / u - 13 : this.over;
      tx = Math.max(14, Math.min(Math.round(w / u) - 14, tx));
      if (fits) {
        kind = 'face';
        b.style.left = `${x}px`; b.style.top = `${Math.max(2, Math.round(top / u)) * u}px`; b.style.bottom = 'auto';
      } else at = null;
    }
    if (fresh) this.over = kind === 'face';
    if (kind !== 'face') b.style.left = b.style.top = b.style.bottom = '';
    for (const k of ['radio', 'face', 'eye']) b.classList.toggle(k, k === kind);
    const key = `${kind}:${kind === 'face' ? tx : 0}:${b.offsetWidth}:${b.offsetHeight}`;
    if (!fresh && key === this.was) return;
    this.was = key;
    behind(b, 10, (p, w, h) => plate(p, w, h, kind === 'face' ? tx : null));
  }

  /** A press: finish the line, or on to the next page, or done. */
  private next() {
    if (!this.page) return;
    if (this.shown < this.page.text.length) { this.shown = this.page.text.length; this.paint(); return; }
    this.turn();
  }

  private turn() {
    const p = this.pages.shift();
    if (!p) {
      const f = this.then;
      this.close();
      f?.();
      return;
    }
    this.page = p;
    this.shown = 0;
    this.render();
    this.setOpen(true);
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const step = (now: number) => {
      if (!this.page || this.shown >= this.page.text.length) return;
      this.shown = Math.min(this.page.text.length, this.shown + Math.max(1, Math.round(((now - this.last) / 1000) * CPS)));
      this.last = now;
      this.paint();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /** The portrait at 64 px of the art. Where its own 128 px would not fall on whole screen px, halved first. */
  private portrait(face: HTMLCanvasElement): HTMLCanvasElement {
    const n = unit() % 2 ? 64 : 128, c = document.createElement('canvas');
    c.width = c.height = n;
    c.className = 'por';
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = face.width > n;
    g.drawImage(face, 0, 0, n, n);
    return c;
  }

  private render() {
    const p = this.page!;
    this.el.innerHTML = '';
    const face = p.who?.face;
    if (face && p.who!.radio) {
      let set = this.sets.get(face);
      if (!set) this.sets.set(face, (set = radioSet(face)));
      this.el.append(set);
    }
    const col = div(`bub ${p.who?.radio ? 'radio' : 'eye'}${this.choices ? ' pick' : ''}`);
    if (face && !p.who!.radio) { col.classList.add('seen'); col.append(this.portrait(face)); }
    if (p.who) col.append(div('', `<span class="nm">${esc(p.who.name)}</span>${p.who.sub ? ` <span class="sub">· ${esc(p.who.sub)}</span>` : ''}`));
    if (p.asked) col.append(div('asked', `— ${esc(p.asked)}`));
    this.txt = div('txt');
    if (p.text) col.append(this.txt);
    if (this.choices) {
      const ch = div(`ch${this.choices.length > 7 ? ' two' : ''}`);
      this.choices.forEach((c, i) => {
        const row = div(`ci${c.done ? ' done' : ''}`, `<span class="k">${i + 1}</span><span>${esc(c.text)}</span>`);
        row.addEventListener('click', () => c.run());
        ch.append(row);
      });
      const bye = div('ci', `<span class="k">Esc</span><span>${esc(this.escText)}</span>`);
      bye.addEventListener('click', () => this.key('Escape'));
      ch.append(bye);
      col.append(ch);
    }
    this.el.append(col);
    this.more = div('more');
    this.more.append(capCanvas('E', 1, false, 2));
    col.append(this.more);
    this.paint();
  }

  private paint() {
    const p = this.page;
    if (!p || !this.txt) return;
    // The whole line is laid out from the start (the rest unseen), so words never jump to the next row as they
    // are typed. The hours are lit: they are what a case is put together from.
    let at = 0;
    this.txt.innerHTML = p.text.split(/(\d{1,2}:\d{2})/).map((x, i) => {
      const n = Math.max(0, Math.min(x.length, this.shown - at));
      at += x.length;
      return `<span${i % 2 ? ' class="fact"' : ''}>${esc(x.slice(0, n))}<span class="hid">${esc(x.slice(n))}</span></span>`;
    }).join('');
    if (this.more) this.more.hidden = !!this.choices || this.shown < p.text.length;
  }
}

function div(cls: string, html = '') { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; return d; }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

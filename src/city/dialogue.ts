/**
 * The dialogue box at the bottom of the screen, as in games: a portrait, a name, the line typed out;
 * E, Space, Enter or a click goes on (the first press finishes the line). A choice shows numbered
 * options (digits pick). Esc leaves. Nothing about the case lives here: callers give it pages and
 * choices.
 */

import { capCanvas } from './keyhints';
import { frame, radioSet, tail } from './frame';

/** `radio`: he is not here, his voice comes over the set. */
export interface Speaker { name: string; sub?: string; face?: HTMLCanvasElement | null; radio?: boolean }
/** One page: who speaks (null — the detective's own eye: no portrait), what, and what was asked. */
export interface Page { who: Speaker | null; text: string; asked?: string }
export interface Choice { text: string; done?: boolean; run: () => void }

const CPS = 70;

const CSS = `
#dlg { position: fixed; z-index: 5; left: calc(var(--u) * 4); right: calc(var(--u) * 4); bottom: calc(var(--u) * 6); max-width: calc(var(--u) * 340); display: flex; align-items: flex-end; gap: calc(var(--u) * 3); pointer-events: none; font: calc(var(--u) * 3.75)/2.8 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#dlg[hidden] { display: none; }
#dlg canvas { image-rendering: pixelated; display: block; }
#dlg .bub { pointer-events: auto; position: relative; flex: 0 1 calc(var(--u) * 250); min-width: 0; min-height: calc(var(--u) * 34); box-sizing: border-box; padding: calc(var(--u) * 6) calc(var(--u) * 24) calc(var(--u) * 7) calc(var(--u) * 10); cursor: pointer; }
#dlg .bub.pick { cursor: default; padding-right: calc(var(--u) * 8); }
#dlg .bub > .tail { position: absolute; left: calc(var(--u) * -7); bottom: calc(var(--u) * 13); width: calc(var(--u) * 9); }
#dlg .pic { flex: none; padding: calc(var(--u) * 3); }
#dlg .pic .face { width: calc(var(--u) * 48); height: calc(var(--u) * 48); }
#dlg .set { flex: none; width: calc(var(--u) * 78); margin-bottom: calc(var(--u) * -30); }
#dlg .nm { color: #f7cb7c; }
#dlg .sub { color: #aaa5b4; font-size: calc(var(--u) * 3); }
#dlg .asked { color: #aaa5b4; }
#dlg .txt { white-space: pre-wrap; text-wrap: pretty; }
#dlg .hid { visibility: hidden; }
#dlg .fact { color: #f7cb7c; }
#dlg .more { position: absolute; right: calc(var(--u) * 6); bottom: calc(var(--u) * 6); filter: sepia(.55) brightness(.82); }
#dlg .more[hidden] { display: none; }
#dlg .ch { display: grid; line-height: 2.5; margin-top: calc(var(--u) * 1); }
#dlg .ch.two { grid-template-columns: 1fr 1fr; column-gap: calc(var(--u) * 6); }
#dlg .ci { display: flex; cursor: pointer; }
#dlg .ci:hover { background: #55303a; }
#dlg .ci .k { color: #e0a050; flex: none; min-width: 3.2em; }
#dlg .ci.done { color: #9a94a8; }
body.dlg-open #toast { bottom: auto; top: 24px; }
body.dlg-open #keys { display: none; }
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
    // The plates want a size: only once it is up.
    if (v) for (const [q, thread] of [['.bub', true], ['.pic', false]] as const) { const n = this.el.querySelector<HTMLElement>(q); if (n) frame(n, thread); }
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

  private render() {
    const p = this.page!;
    this.el.innerHTML = '';
    const face = p.who?.face;
    let pic: HTMLElement | null = null;
    if (face && p.who!.radio) {
      let set = this.sets.get(face);
      if (!set) this.sets.set(face, (set = radioSet(face)));
      this.el.append(set);
    } else if (face) {
      face.className = 'face';
      pic = div('pic');
      pic.append(face);
      this.el.append(pic);
    }
    const col = div(`bub${this.choices ? ' pick' : ''}`);
    if (face) { const t = tail(); t.className = 'tail'; col.append(t); }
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

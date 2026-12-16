/**
 * The dialogue box at the bottom of the screen, as in games: a portrait, a name, the line typed out;
 * E, Space, Enter or a click goes on (the first press finishes the line). A choice shows numbered
 * options (digits pick). Esc leaves. Nothing about the case lives here: callers give it pages and
 * choices.
 */

export interface Speaker { name: string; sub?: string; face?: HTMLCanvasElement | null }
/** One page: who speaks (null — the detective's own eye: no portrait), what, and what was asked. */
export interface Page { who: Speaker | null; text: string; asked?: string }
export interface Choice { text: string; done?: boolean; run: () => void }

const CPS = 70;

const CSS = `
#dlg { position: fixed; left: 14px; right: 344px; bottom: 14px; min-height: 124px; background: rgba(10,9,22,0.96); border: 1px solid #4a4260; box-shadow: 0 0 0 1px #14122a, 0 6px 24px rgba(0,0,0,0.5); display: flex; gap: 14px; padding: 12px 14px; box-sizing: border-box; font-size: 14px; line-height: 1.5; }
#dlg[hidden] { display: none; }
#dlg.wide { right: 14px; }
#dlg .face { width: 96px; height: 96px; image-rendering: pixelated; flex: none; border: 1px solid #2f2b48; }
#dlg .col { flex: 1; min-width: 0; display: flex; flex-direction: column; }
#dlg .nm { color: #ffe2a8; }
#dlg .sub { color: #8a86a0; }
#dlg .asked { color: #8fb8ff; margin-top: 4px; }
#dlg .txt { color: #ebe6f6; margin-top: 4px; white-space: pre-wrap; }
#dlg .more { position: absolute; right: 12px; bottom: 6px; color: #ffe2a8; animation: dlgblink 1s steps(2) infinite; }
@keyframes dlgblink { 50% { opacity: 0; } }
#dlg .ch { display: flex; flex-direction: column; margin-top: 4px; }
#dlg .ci { cursor: pointer; color: #cfcae0; }
#dlg .ci:hover { color: #ffe2a8; }
#dlg .ci .k { color: #ffe2a8; display: inline-block; min-width: 2.2em; }
#dlg .ci.done { color: #6a6684; }
body.dlg-open #toast { bottom: 156px; }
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

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el.id = 'dlg';
    this.el.hidden = true;
    this.el.style.position = 'fixed';
    this.el.addEventListener('click', (e) => { if (!this.choices && !(e.target as HTMLElement).closest('.ci')) this.next(); });
    document.body.append(this.el);
  }

  get open() { return !this.el.hidden; }
  /** The box spans the screen when nothing sits at its right. */
  set wide(v: boolean) { this.el.classList.toggle('wide', v); }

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
    if (p.who?.face) { p.who.face.className = 'face'; this.el.append(p.who.face); }
    const col = div('col');
    if (p.who) col.append(div('', `<span class="nm">${esc(p.who.name)}</span>${p.who.sub ? ` <span class="sub">· ${esc(p.who.sub)}</span>` : ''}`));
    if (p.asked) col.append(div('asked', `— ${esc(p.asked)}`));
    this.txt = div('txt');
    if (p.text) col.append(this.txt);
    if (this.choices) {
      const ch = div('ch');
      this.choices.forEach((c, i) => {
        const row = div(`ci${c.done ? ' done' : ''}`, `<span class="k">${i + 1}</span>${esc(c.text)}`);
        row.addEventListener('click', () => c.run());
        ch.append(row);
      });
      const bye = div('ci', `<span class="k">Esc</span>${esc(this.escText)}`);
      bye.addEventListener('click', () => this.key('Escape'));
      ch.append(bye);
      col.append(ch);
    }
    this.el.append(col);
    this.more = div('more', '▼');
    this.el.append(this.more);
    this.paint();
  }

  private paint() {
    const p = this.page;
    if (!p || !this.txt) return;
    const t = p.text.slice(0, this.shown);
    // Someone speaking (a face): the line starts with a dash. A paper, the detective's eye: plain.
    this.txt.textContent = p.who?.face ? `— ${t}` : t;
    if (this.more) this.more.hidden = !!this.choices || this.shown < p.text.length;
  }
}

function div(cls: string, html = '') { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; return d; }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

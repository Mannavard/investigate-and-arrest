/**
 * The dialogue, always at the bottom in the middle, where the eye already is. One window. On the left who it is:
 * his photo in a thin frame, his name under it once he has given it, and what he does once that is
 * known. On the right what he says, and under a line what can be asked, never more than four rows, however much
 * there is to ask. The keys, the way out among them, have a strip of their own at the foot. In a talk the window
 * never moves and never changes its size. A voice over the radio: the set, and a window like it beside, of one
 * size too; while he chooses whom to call, the set's screen is empty. The detective's own
 * thoughts: a strip without a face. The line is typed out; E, Space or Enter goes on (the first press finishes the
 * line; a click does only that, so a line is never lost to a stray one). What to ask: the arrows (W, S) and E, a
 * click, or a digit. Esc leaves. Nothing about the case lives here: callers give it pages and choices.
 */
import { addCss, div, esc, setText } from './ui/dom';

import { onWall } from '../render/portrait/backdrop';
import { hintCap } from './keyhints';
import { litHtml, type Fact, type Span } from './facts';
import { behind, facePx, faceToScreen, nameTab, onSize, pixels, plate, radioSet, unit } from './frame';

/** `radio`: he is not here, his voice comes over the set. `at`: where he stands on the screen now: a mark hangs over him. */
export interface Speaker { name: string; /** He has not given his name: `name` only says so. */ nameless?: boolean; sub?: string; face?: HTMLCanvasElement | null; radio?: boolean; at?: () => { x: number; y: number } | null; /** In place of `sub`: what is left of him in an interrogation. */ meters?: Meter[] }
/** `hit`: how much of it has just gone. */
export interface Meter { name: string; n: number; max: number; hit: number; c: string }
/** One page: who speaks (null — the detective's own eye: no portrait), what, and what was asked. */
export interface Page { who: Speaker | null; text: string; asked?: string; /** Whose words they are on the board, if not under the speaker's name. */ src?: string; /** The people the line names, where a name alone would not tell (ids). */ ids?: number[]; }
/** What can be taken from a line to the board: the caller finds the facts, keeps them, and says which it has. */
export interface Facts { of(p: Page): Span[]; has(f: Fact): boolean; take(f: Fact): void }
/** `mark`: a word at the right end of the row; `more`: the whole of it, shown over the rows while the light is on it. */
export interface Choice { text: string; done?: boolean; mark?: { text: string; cls: 'ok' | 'warn' | 'bad' | 'dim' }; more?: string; run: () => void }

const CPS = 70;
/** Under a talk, art px. */
const MARGIN = 7;
/** Bars at once: with more to choose from, the last of them brings the next ones. */
const BARS = 4;
/** A press just after the line came up whole was meant for the line, not for a question. */
const HASTE = 350;

const CSS = `
#dlg { position: fixed; z-index: 5; inset: 0; pointer-events: none; font: calc(var(--u) * 3.875)/calc(var(--u) * 11) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#dlg[hidden] { display: none; }
#dlg canvas { image-rendering: pixelated; display: block; }
#dlg .bub { pointer-events: auto; position: absolute; isolation: isolate; box-sizing: border-box; bottom: calc(var(--u) * 15); padding: calc(var(--u) * 7) calc(var(--u) * 23) calc(var(--u) * 8) calc(var(--u) * 11); }
/* The set and its words are one group, 336 wide, in the middle. */
#dlg { --rw: min(calc(var(--u) * 250), calc(100vw - var(--u) * 98)); --rx: calc((100vw - var(--rw) - var(--u) * 86) / 2); }
#dlg .bub.radio { left: calc(var(--rx) + var(--u) * 86); width: var(--rw); bottom: calc(var(--u) * 7); height: calc(var(--u) * 88 + var(--keys)); padding: 0; display: grid; grid-template: minmax(0, 1fr) calc(var(--keys) + var(--u)) / minmax(0, 1fr) 0; }
#dlg .radio .talk { display: flex; flex-direction: column; min-height: 0; margin: 0; padding: calc(var(--u) * 6) calc(var(--u) * 7) 0; border: 0; }
/* Whole notes are read here, three lines of them over the rows. */
#dlg .bub.radio.long { height: calc(var(--u) * 110 + var(--keys)); }
/* As high for a short one, so that the rows stay where they are. */
#dlg .long .extra { height: calc(var(--u) * 22.5); overflow-y: auto; scrollbar-width: none; }
#dlg .radio .from { flex: none; padding: 0 calc(var(--u) * 4); }
#dlg .radio .say { flex: 0 1 auto; height: auto; min-height: 0; }
#dlg .radio .bars { flex: none; margin-top: calc(var(--u) * 3); padding-top: calc(var(--u) * 3); }
#dlg .radio .from + .bars { border: 0; padding-top: 0; }
#dlg .bub.eye { left: 0; right: 0; margin: 0 auto; width: min(calc(var(--u) * 220), calc(100vw - var(--u) * 128)); }
/* Whoever stands here: he on the left, the talk on the right, the keys at the foot. */
#dlg .bub.side { left: 0; right: 0; margin: 0 auto; bottom: calc(var(--u) * 7); width: min(calc(var(--u) * 320), calc(100vw - var(--u) * 12)); padding: 0; line-height: calc(var(--u) * 10); display: grid; grid-template: minmax(calc(var(--u) * 86), 1fr) calc(var(--keys) + var(--u)) / calc(var(--u) * 86) minmax(0, 1fr); }
/* One height, with questions under the line or without. */
#dlg .bub.side { height: calc(var(--u) * 116 + var(--keys)); }
#dlg .he { display: flex; flex-direction: column; align-items: center; min-width: 0; margin-top: calc(var(--u) * 9); padding-bottom: calc(var(--u) * 4); }
#dlg .photo { flex: none; background: #3a3558; box-shadow: 0 0 0 var(--u) #837f9c, 0 0 0 calc(var(--u) * 2) #15121f; }
#dlg .por { width: calc(var(--u) * 64); height: calc(var(--u) * 64); }
#dlg .tab { flex: none; position: relative; isolation: isolate; margin-top: calc(var(--u) * 5); height: calc(var(--u) * 11); line-height: calc(var(--u) * 11); padding: 0 calc(var(--u) * 5); color: #201c33; white-space: nowrap; }
#dlg .tab.no { color: #aaa5b4; }
#dlg .he .sub { margin-top: calc(var(--u) * 3); padding: 0 calc(var(--u) * 4); line-height: calc(var(--u) * 6.5); text-align: center; text-wrap: balance; }
#dlg .talk { min-width: 0; margin-top: var(--u); padding: calc(var(--u) * 7) calc(var(--u) * 8) 0; border-left: var(--u) solid #37324f; }
#dlg .say { height: calc(var(--u) * 50); padding: 0 calc(var(--u) * 4); overflow-y: auto; scrollbar-width: thin; scrollbar-color: #4a4768 transparent; }
#dlg .tight .say { line-height: calc(var(--u) * 8.4); }
#dlg .bars { margin-top: calc(var(--u) * 4); padding-top: calc(var(--u) * 4); border-top: var(--u) solid #37324f; }
#dlg .bars.wait { opacity: .4; pointer-events: none; }
#dlg .ci { box-sizing: border-box; height: calc(var(--u) * 11); line-height: calc(var(--u) * 11); padding: 0 calc(var(--u) * 4); white-space: nowrap; color: #d9d0c4; cursor: pointer; }
#dlg .ci { display: flex; gap: calc(var(--u) * 6); }
#dlg .ci > :first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
#dlg .ci .ok { color: #b3cf83; } #dlg .ci .warn { color: #f7cb7c; } #dlg .ci .bad { color: #e8776a; } #dlg .ci .dim { color: #aaa5b4; }
#dlg .ci.done { color: #8f899f; }
#dlg .extra { margin-top: calc(var(--u) * 2); color: #b9b3bd; font-size: calc(var(--u) * 3.4); line-height: calc(var(--u) * 7.5); text-wrap: pretty; }
#dlg .meter { display: flex; align-items: center; justify-content: space-between; width: calc(var(--u) * 74); margin-top: calc(var(--u) * 2); color: #aaa5b4; font-size: calc(var(--u) * 2.75); line-height: calc(var(--u) * 6); }
#dlg .meter div { display: flex; gap: var(--u); }
#dlg .meter i { width: calc(var(--u) * 4); height: calc(var(--u) * 3); background: #15121f; }
#dlg .meter i.on { background: var(--c); }
#dlg .meter i.hit { animation: dlg-hit .7s steps(5); }
@keyframes dlg-hit { 0%, 40% { background: #fff8e6; } 20%, 70% { background: #d9574a; } }
#dlg .ci.on { background: #4a4470; box-shadow: inset var(--u) 0 0 #f7cb7c; color: #fff3d6; }
#dlg .ft { grid-column: 1 / 3; display: flex; justify-content: flex-end; gap: calc(var(--u) * 9); margin: 0 var(--u) var(--u); padding: 0 calc(var(--u) * 11); background: #17142a; color: #aaa5b4; font-size: calc(var(--u) * 3.4); line-height: var(--keys); }
#dlg .ft > div { display: flex; align-items: center; gap: calc(var(--u) * 3); cursor: pointer; }
#dlg .ft > div:hover { color: #f7cb7c; }
#dlg .mark { position: absolute; left: 0; top: 0; }
#dlg .set { position: absolute; left: var(--rx); bottom: min(0px, calc(100vh - var(--u) * 248)); width: calc(var(--u) * 78); }
#dlg .nm { color: #f7cb7c; }
#dlg .sub { color: #aaa5b4; font-size: calc(var(--u) * 3); }
#dlg .txt { white-space: pre-wrap; text-wrap: pretty; }
#dlg .hid { visibility: hidden; }
#dlg .more { position: absolute; right: calc(var(--u) * 6); bottom: calc(var(--u) * 6); cursor: pointer; }
#dlg .more[hidden] { display: none; }
body.dlg-talk #hud, body.dlg-talk #mini, body.dlg-open #doorplate { visibility: hidden; }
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
  private escText = '';
  /** The first of the bars shown, when there are more than fit. */
  private from = 0;
  private txt: HTMLElement | null = null;
  private more: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  /** What the lit bar is, in full. */
  private extra: HTMLElement | null = null;
  /** The bars on the screen now. */
  private shownBars: Choice[] = [];
  private mark: HTMLElement | null = null;
  /** The bar the light is on. */
  private at = 0;
  private spans: Span[] = [];
  /** When a press last finished a line: the same hurried press again must not turn it. */
  private rushed = 0;
  /** Set by the case: facts are lit and taken only with it. */
  facts: Facts | null = null;
  private raf = 0;
  private last = 0;
  /** The set with each caller's face on it, made once. */
  private sets = new Map<HTMLCanvasElement | null, HTMLCanvasElement>();

  constructor() {
    addCss(CSS);
    this.el.id = 'dlg';
    this.el.hidden = true;
    this.el.addEventListener('click', (e) => {
      const fx = (e.target as HTMLElement).closest<HTMLElement>('.fx');
      if (fx && this.done) { this.facts?.take(this.spans[Number(fx.dataset.i)].fact); this.paint(); return; }
      if (!this.done) this.next();
      else if (!this.choices && (e.target as HTMLElement).closest('.more, .ft')) this.turn();
    });
    document.body.append(this.el);
    onSize(() => { if (this.open) this.place(true); });
  }

  get open() { return !this.el.hidden; }
  /** Who has the word. */
  get speaker() { return this.open ? this.page?.who ?? null : null; }
  /** Screen px the plate of a talk takes at the bottom: the view moves up from under it. */
  get low() {
    const b = this.open ? this.el.querySelector<HTMLElement>('.side') : null;
    return b ? b.offsetHeight + MARGIN * unit() : 0;
  }

  /** Pages one after another; then `then` (another choice, say). Esc: `esc`, or just closes. */
  show(pages: Page[], then: (() => void) | null = null, esc: (() => void) | null = null) {
    this.pages = pages.slice();
    this.then = then;
    this.onEsc = esc;
    this.choices = null;
    this.turn();
  }

  /** Options to pick, under a line of the speaker's (or none). */
  choose(who: Speaker | null, line: string | null, choices: Choice[], esc: () => void, escText = 'Закончить разговор', said: Partial<Page> | null = null) {
    this.escText = escText;
    this.pages = [];
    this.then = null;
    this.choices = choices;
    this.at = this.from = 0;
    this.onEsc = esc;
    const was = this.page;
    this.page = { ...said, who, text: line ?? '' };
    // An answer just given is typed out first; it stays, whole, while he goes through the questions.
    this.shown = said && !(was?.text === line && was?.who === who) ? 0 : this.page.text.length;
    this.render();
    this.setOpen(true);
    this.type();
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
    // From a choice the caller decides: he leaves, or goes back to the questions with the line still up.
    if (code === 'Escape') { const f = this.onEsc; if (!this.choices) this.close(); f?.(); return true; }
    if (this.choices && this.done) {
      if (code.startsWith('Digit')) this.shownBars[Number(code.slice(5)) - 1]?.run();
      else if (code === 'ArrowDown' || code === 'KeyS') this.point(this.at + 1);
      else if (code === 'ArrowUp' || code === 'KeyW') this.point(this.at - 1);
      else if ((code === 'KeyE' || code === 'Space' || code === 'Enter') && performance.now() - this.rushed > HASTE) this.shownBars[this.at]?.run();
      return true;
    }
    if (code === 'KeyE' || code === 'Space' || code === 'Enter') this.next();
    return true;
  }

  private setOf(face: HTMLCanvasElement | null) {
    let s = this.sets.get(face);
    if (!s) this.sets.set(face, (s = radioSet(face)));
    return s;
  }

  /** Puts the light on a bar, round from the last to the first. */
  private point(i: number) {
    const n = this.shownBars.length;
    if (!n) return;
    this.at = (i + n) % n;
    this.list?.querySelectorAll<HTMLElement>('.ci').forEach((r, j) => { r.classList.toggle('on', j === this.at); });
    if (this.extra) setText(this.extra, this.shownBars[this.at]?.more ?? '');
  }

  /** The bars from `from` on; when not all fit, the last one turns to the next of them, and round again. */
  private fill() {
    const all = this.choices!, list = this.list!;
    const part = all.length <= BARS ? all : all.slice(this.from, this.from + BARS - 1);
    const next = this.from + BARS - 1 < all.length ? this.from + BARS - 1 : 0;
    this.shownBars = all.length <= BARS ? all : [...part, { text: next ? 'Ещё…' : 'К началу списка', run: () => { this.from = next; this.at = 0; this.fill(); this.point(0); } }];
    list.innerHTML = '';
    this.shownBars.forEach((c, i) => {
      const row = div(`ci${c.done ? ' done' : ''}`, `<span>${esc(c.text)}</span>${c.mark ? `<span class="${c.mark.cls}">${esc(c.mark.text)}</span>` : ''}`);
      row.addEventListener('click', (e) => { e.stopPropagation(); c.run(); });
      row.addEventListener('mousemove', () => { if (this.at !== i) this.point(i); });
      list.append(row);
    });
  }

  private setOpen(v: boolean) {
    this.el.hidden = !v;
    document.body.classList.toggle('dlg-open', v);
    document.body.classList.toggle('dlg-talk', v && !!this.page?.who);
    cancelAnimationFrame(this.hang);
    if (!v) return;
    this.place(true);
    const follow = () => { this.place(); this.hang = requestAnimationFrame(follow); };
    this.hang = requestAnimationFrame(follow);
  }

  private hang = 0;
  private was = '';
  /**
   * The mark follows the speaker; the plate is painted anew whenever the words take another size: the font
   * comes in after the first line is up, and its rows break elsewhere.
   */
  private place(fresh = false) {
    const b = this.el.querySelector<HTMLElement>('.bub');
    if (!b) return;
    if (this.mark) {
      const at = this.page?.who?.at?.(), u = unit();
      const seen = !!at && at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight - this.low;
      this.mark.hidden = !seen;
      if (seen) this.mark.style.transform = `translate(${Math.round(at.x / u - 4) * u}px, ${Math.round(at.y / u - 9) * u}px)`;
    }
    const say = b.querySelector<HTMLElement>('.say'), tab = b.querySelector<HTMLElement>('.tab:not(.no)');
    const size = () => `${unit()}:${b.offsetWidth}:${b.offsetHeight}:${say?.scrollHeight}:${tab?.offsetWidth}`;
    if (!fresh && size() === this.was) return;
    // A small screen and a long answer: the rows closer together; if that is not enough, his words scroll.
    b.classList.remove('tight');
    if (say && say.scrollHeight > say.clientHeight + 1) b.classList.add('tight');
    const por = b.querySelector<HTMLCanvasElement>('.por');
    if (por && por.width !== facePx()) por.replaceWith(this.portrait(this.page!.who!.face!));
    behind(b, 10, (p, w, h) => plate(p, w, h));
    if (tab) nameTab(tab);
    if (this.list) this.point(this.at);
    this.was = size();
  }

  /** The line is typed out whole. */
  private get done() { return !!this.page && this.shown >= this.page.text.length; }

  /** A press: finish the line, or on to the next page, or done. */
  private next() {
    if (!this.page) return;
    if (this.shown < this.page.text.length) { this.shown = this.page.text.length; this.rushed = performance.now(); this.paint(); return; }
    if (performance.now() - this.rushed > HASTE) this.turn();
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
    this.type();
  }

  private type() {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const step = (now: number) => {
      if (!this.page || this.shown >= this.page.text.length) return;
      this.shown = Math.min(this.page.text.length, this.shown + Math.max(1, Math.round(((now - this.last) / 1000) * CPS)));
      this.last = now;
      if (this.done) this.rushed = now;
      this.paint();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /**
   * The speaker, the flat ground he came with changed for the wall, 64 px of the art wide, with every one of his own 128 px kept: where
   * they do not fall on whole screen px, their edges are softened instead of half of them being lost.
   */
  private portrait(face: HTMLCanvasElement): HTMLCanvasElement {
    const cut = document.createElement('canvas'), W = (cut.width = face.width), H = (cut.height = face.height);
    const cg = cut.getContext('2d')!;
    cg.drawImage(face, 0, 0);
    const im = cg.getImageData(0, 0, W, H), px = new Uint32Array(im.data.buffer), ground = px[0];
    // In from the edges only: the same colour inside him is his.
    const todo: number[] = [];
    for (let i = 0; i < W; i++) todo.push(i);
    for (let y = 0; y < H; y++) todo.push(y * W, y * W + W - 1);
    while (ground && todo.length) {
      const i = todo.pop()!;
      if (i < 0 || i >= px.length || px[i] !== ground) continue;
      px[i] = 0;
      if (i % W) todo.push(i - 1);
      if (i % W < W - 1) todo.push(i + 1);
      todo.push(i - W, i + W);
    }
    cg.putImageData(im, 0, 0);
    onWall(cut);
    const c = faceToScreen(cut);
    c.className = 'por';
    return c;
  }
  /** A key under the window, and what it does. */
  private cap(key: string, text: string, run: (() => void) | null = null) {
    const d = div('');
    d.append(hintCap(key), text);
    if (run) d.addEventListener('click', (e) => { e.stopPropagation(); if (this.done) run(); else this.next(); });
    return d;
  }

  private render() {
    const p = this.page!;
    this.el.innerHTML = '';
    const face = p.who?.face;
    const radio = !!p.who?.radio;
    if (radio) this.el.append(this.setOf(face ?? null));
    const side = !!face && !radio;
    const col = div(`bub ${side ? 'side' : radio ? 'radio' : 'eye'}`);
    this.mark = null;
    let say = col, right = col;
    if (side) {
      const he = div('he'), photo = div('photo');
      photo.append(this.portrait(face!));
      he.append(photo, div(`tab${p.who!.nameless ? ' no' : ''}`, esc(p.who!.name)));
      if (p.who!.meters) for (const m of p.who!.meters) {
        const pips = Array.from({ length: m.max }, (_, i) => `<i class="${i < m.n ? 'on' : i < m.n + m.hit ? 'hit' : ''}"></i>`).join('');
        const row = div('meter', `<span>${esc(m.name)}</span><div>${pips}</div>`);
        row.style.setProperty('--c', m.c);
        he.append(row);
      } else if (p.who!.sub) he.append(div('sub', esc(p.who!.sub)));
      right = div('talk');
      say = div('say');
      right.append(say);
      col.append(he, right);
      this.mark = div('mark');
      this.mark.append(pixels(9, 6, (q) => { for (let i = 0; i < 5; i++) { q(i, i, 9 - 2 * i, 1, '#15121f'); if (i < 4) q(i + 1, i, 7 - 2 * i, 1, '#f7cb7c'); } }));
      const c = this.mark.firstChild as HTMLCanvasElement;
      c.style.width = `${c.width * unit()}px`;
      this.el.append(this.mark);
    } else if (p.who) {
      const nm = div('from', `<span class="nm">${esc(p.who.name)}</span>${p.who.sub ? ` <span class="sub">· ${esc(p.who.sub)}</span>` : ''}`);
      if (radio) {
        right = div('talk');
        say = div('say');
        right.append(nm);
        if (p.text) right.append(say);
        col.append(right);
      } else col.append(nm);
    }
    this.spans = this.facts?.of(p) ?? [];
    this.list = null;
    this.txt = div('txt');
    if (p.text) say.append(this.txt);
    this.more = this.extra = null;
    if (this.choices) {
      if (this.choices.some((c) => c.more)) { say.append((this.extra = div('extra'))); col.classList.add('long'); }
      this.list = div('bars');
      right.append(this.list);
      this.fill();
    }
    if (side || radio) {
      const ft = div('ft');
      if (this.choices) ft.append(this.cap('E', 'Выбрать', () => this.shownBars[this.at]?.run()), this.cap('ESC', this.escText, () => this.key('Escape')));
      else ft.append(this.cap('E', 'Дальше'));
      col.append(ft);
    } else {
      this.more = div('more');
      this.more.append(hintCap('E'));
      col.append(this.more);
    }
    this.el.append(col);
    this.paint();
  }

  private paint() {
    const p = this.page;
    if (!p || !this.txt) return;
    // The whole line is laid out from the start (the rest unseen), so words never jump to the next row as they
    // are typed. The facts in it are lit: they are what a case is put together from.
    this.txt.innerHTML = litHtml(p.text, this.spans, (f) => !!this.facts?.has(f), this.shown);
    if (this.list) this.list.classList.toggle('wait', !this.done);
    if (this.more) this.more.hidden = this.shown < p.text.length;
  }
}


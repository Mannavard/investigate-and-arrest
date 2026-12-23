/**
 * The game's own menu (Esc with nothing else open): the town stops behind it.
 * Продолжить · Новая игра (a new city, a new seed) · Сохранить · Загрузить · Управление.
 *
 * A save is the city as world.ts keeps it — its seed, the nights lived, the log of what happened, the
 * department's score — with the garage (money, car). The case of the night in play is not in it: loading
 * opens that night's case from its start. Three slots; a slot is a copy of those localStorage entries,
 * loading writes them back and opens the page again.
 *
 * Also the opening (intro): a few lines over the dark, once per new city, then the night begins.
 */
import { newGame, saveWorld, world } from './world';
import { capCanvas } from './keyhints';
import { mainPlate, onSize } from './frame';

const SLOTS = 3;
const slotKey = (n: number) => `city.slot.${n}`;
/** What a save carries besides the world itself. */
const EXTRA = ['city.case.meta', 'city.garage'];
/** Set by «Новая игра»: the next page opens on the intro. */
const INTRO_KEY = 'city.intro';

interface Slot { at: number; seed: number; day: number; solved: number; lost: number; keys: Record<string, string> }

const readSlot = (n: number): Slot | null => {
  try { return JSON.parse(localStorage.getItem(slotKey(n)) ?? 'null'); } catch { return null; }
};

const CSS = `
#pause { position: fixed; inset: 0; z-index: 40; background: rgba(7,6,26,.72); font: calc(var(--u) * 5.25)/calc(var(--u) * 15) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#pause[hidden] { display: none; }
body:has(#pause:not([hidden])) #hint, body:has(#help:not([hidden])) #hint { opacity: 0 !important; transition: none; }
/* One size for every page of it: going in and out, nothing jumps. */
#pause .panel { position: absolute; isolation: isolate; box-sizing: border-box; width: min(calc(var(--u) * 190), calc(100vw - var(--u) * 12)); min-height: calc(var(--u) * 148); display: flex; flex-direction: column; }
#pause h2, #help h2 { flex: none; margin: 0; height: calc(var(--u) * 22); font: calc(var(--u) * 7)/calc(var(--u) * 20) 'Head', monospace; letter-spacing: calc(var(--u) * 1.5); color: #201c33; text-align: center; }
#pause .list { flex: 1; padding: calc(var(--u) * 7) calc(var(--u) * 7) calc(var(--u) * 6); }
#pause .it { display: flex; align-items: baseline; justify-content: space-between; gap: calc(var(--u) * 6); box-sizing: border-box; width: 100%; height: calc(var(--u) * 16); text-align: left; background: none; border: 0; color: #d9d0c4; font: inherit; line-height: calc(var(--u) * 16); letter-spacing: inherit; padding: 0 calc(var(--u) * 8); white-space: nowrap; cursor: pointer; }
#pause .it.on { color: #fff3d6; background: #4a4470; box-shadow: inset calc(var(--u) * 2) 0 0 #f7cb7c; }
#pause .it.off { color: #6d6885; cursor: default; }
#pause .it .n { color: #aaa5b4; font-size: calc(var(--u) * 3.4); }
#pause .it.off .n { color: inherit; }
#pause .ask { color: #aaa5b4; margin: 0 0 calc(var(--u) * 5); padding: 0 calc(var(--u) * 8); font-size: calc(var(--u) * 3.875); line-height: calc(var(--u) * 9); text-wrap: pretty; }
/* The keys, in their own strip at the foot. */
#pause .ft, #help .ft { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: calc(var(--u) * 9); margin: 0 var(--u) var(--u); padding: 0 calc(var(--u) * 8); background: #17142a; color: #aaa5b4; font: calc(var(--u) * 3.6)/calc(var(--u) * 14) 'Head', monospace; letter-spacing: .5px; }
#pause .ft > div, #help .ft > div { display: flex; align-items: center; gap: calc(var(--u) * 3); cursor: pointer; }
#pause .ft > div:hover, #help .ft > div:hover { color: #f7cb7c; }
#pause .ft canvas, #help .ft canvas { height: calc(var(--u) * 10); image-rendering: pixelated; display: block; }
#pause .ft .seed { margin-right: auto; color: #6d6885; }

#intro { position: fixed; inset: 0; z-index: 50; background: #050410; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: opacity 1.6s; font: 18px/1.9 'IBM Plex Mono', monospace; }
#intro.gone { opacity: 0; pointer-events: none; }
#intro .txt { max-width: 640px; padding: 0 32px; }
#intro p { margin: 0 0 14px; color: #cfcae0; opacity: 0; transform: translateY(6px); transition: opacity 1.2s, transform 1.2s; }
#intro p.on { opacity: 1; transform: none; }
#intro p.last { color: #ffe2a8; margin-top: 28px; }
#intro .title { position: fixed; left: 0; right: 0; top: 34px; text-align: center; color: #4a4664; letter-spacing: 6px; font-size: 12px; }
`;

type Item = { text: string; note?: string; off?: boolean; run: () => void };

export class PauseMenu {
  private el: HTMLDivElement;
  private panel: HTMLDivElement;
  private items: Item[] = [];
  private sel = 0;
  private back: (() => void) | null = null;

  constructor(private h: { controls: () => void; seed: number; label: () => string }) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    this.el = document.createElement('div');
    this.el.id = 'pause';
    this.el.hidden = true;
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.close(); });
    this.panel = document.createElement('div');
    this.panel.className = 'panel';
    this.el.append(this.panel);
    document.body.append(this.el);
    onSize(() => mainPlate(this.panel));
    document.fonts.addEventListener('loadingdone', () => mainPlate(this.panel));
  }

  get open() { return !this.el.hidden; }

  show() { this.el.hidden = false; this.main(); }
  close() { this.el.hidden = true; }

  /** Keys while it is up: all of them are its own. */
  key(code: string) {
    if (code === 'Escape') { if (this.back) this.back(); else this.close(); return; }
    const on = this.items.map((it, i) => (it.off ? -1 : i)).filter((i) => i >= 0);
    if (!on.length) return;
    const at = Math.max(0, on.indexOf(this.sel));
    if (code === 'ArrowDown' || code === 'KeyS') this.sel = on[(at + 1) % on.length];
    else if (code === 'ArrowUp' || code === 'KeyW') this.sel = on[(at - 1 + on.length) % on.length];
    else if (code === 'Enter' || code === 'Space' || code === 'KeyE') { this.items[this.sel]?.run(); return; }
    else return;
    this.draw();
  }

  // ---- pages ----

  private page(title: string, items: Item[], back: (() => void) | null, ask?: string) {
    this.items = items;
    this.back = back;
    this.sel = Math.max(0, items.findIndex((it) => !it.off));
    this.title = title;
    this.ask = ask ?? null;
    this.draw();
  }
  private title = '';
  private ask: string | null = null;

  private main() {
    this.page('ПАУЗА', [
      { text: 'Продолжить', run: () => this.close() },
      { text: 'Новая игра', note: 'Другой город', run: () => this.confirmNew() },
      { text: 'Сохранить', run: () => this.slots('save') },
      { text: 'Загрузить', off: !Array.from({ length: SLOTS }, (_, i) => readSlot(i + 1)).some(Boolean), run: () => this.slots('load') },
      { text: 'Управление', run: () => { this.close(); this.h.controls(); } },
    ], null);
  }

  private confirmNew() {
    this.page('НОВАЯ ИГРА', [
      { text: 'Начать', run: () => startNew() },
      { text: 'Отмена', run: () => this.main() },
    ], () => this.main(), 'Новый город, новые люди. Несохранённое в этом городе пропадёт.');
  }

  private slots(mode: 'save' | 'load') {
    const items: Item[] = [];
    for (let n = 1; n <= SLOTS; n++) {
      const s = readSlot(n);
      items.push({
        text: `Ячейка ${n}`,
        note: s ? describe(s) : 'пусто',
        off: mode === 'load' && !s,
        run: () => (mode === 'save' ? this.save(n) : load(n)),
      });
    }
    this.page(mode === 'save' ? 'СОХРАНИТЬ' : 'ЗАГРУЗИТЬ', items, () => this.main(),
      mode === 'load' ? 'Ночь откроется с начала дела.' : undefined);
  }

  private save(n: number) {
    const w = world();
    saveWorld(w);
    const keys: Record<string, string> = {};
    for (const k of [`city.world.${w.seed}`, ...EXTRA]) { const v = localStorage.getItem(k); if (v !== null) keys[k] = v; }
    const meta = JSON.parse(keys['city.case.meta'] ?? '{}') as { solved?: number; lost?: number };
    const slot: Slot = { at: Date.now(), seed: w.seed, day: w.day, solved: meta.solved ?? 0, lost: meta.lost ?? 0, keys };
    localStorage.setItem(slotKey(n), JSON.stringify(slot));
    this.slots('save');
    this.sel = n - 1;
    this.draw();
  }

  private draw() {
    this.panel.textContent = '';
    const h = document.createElement('h2');
    h.textContent = this.title;
    this.panel.append(h);
    const list = document.createElement('div');
    list.className = 'list';
    this.panel.append(list);
    if (this.ask) { const p = document.createElement('p'); p.className = 'ask'; p.textContent = this.ask; list.append(p); }
    this.items.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = `it${it.off ? ' off' : ''}${i === this.sel && !it.off ? ' on' : ''}`;
      b.textContent = it.text;
      if (it.note) { const n = document.createElement('span'); n.className = 'n'; n.textContent = it.note; b.append(n); }
      if (!it.off) {
        b.addEventListener('mouseenter', () => { if (this.sel !== i) { this.sel = i; this.draw(); } });
        b.addEventListener('click', () => it.run());
      }
      list.append(b);
    });
    const ft = document.createElement('div'), sd = document.createElement('div');
    ft.className = 'ft';
    sd.className = 'seed';
    sd.textContent = this.h.label();
    const cap = (key: string, text: string, run: () => void) => { const d = document.createElement('div'); d.append(capCanvas(key, 1, false, 1), text); d.addEventListener('click', run); ft.append(d); };
    ft.append(sd);
    cap('E', 'Выбрать', () => this.key('KeyE'));
    cap('ESC', this.back ? 'Назад' : 'Вернуться в игру', () => this.key('Escape'));
    this.panel.append(ft);
    mainPlate(this.panel);
  }
}

function describe(s: Slot) {
  const d = new Date(s.at);
  const when = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const cases = s.solved + s.lost;
  return `Город ${s.seed} · дел: ${cases}${cases ? ` (раскрыто ${s.solved})` : ''} · ${when}`;
}

/** The page again, without lab parameters: the game opens on what storage now holds. */
const reopen = () => { location.href = location.pathname; };

function startNew() {
  newGame();
  // Money and car belong to the old city.
  localStorage.removeItem('city.garage');
  localStorage.setItem(INTRO_KEY, '1');
  reopen();
}

function load(n: number) {
  const s = readSlot(n);
  if (!s) return;
  for (const k of EXTRA) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(s.keys)) localStorage.setItem(k, v);
  localStorage.setItem('city.game', String(s.seed));
  reopen();
}

/** A city never played yet (or one just started from the menu) opens on the intro. */
export function wantsIntro(fresh: boolean): boolean {
  const asked = localStorage.getItem(INTRO_KEY) === '1';
  localStorage.removeItem(INTRO_KEY);
  return asked || fresh;
}

/**
 * The opening: line after line over the dark, then the night fades in. A click or a key shows the next
 * line at once; once all are up, the next one goes on. `done` runs as the fade begins.
 */
export function playIntro(lines: string[], done: () => void) {
  const el = document.createElement('div');
  el.id = 'intro';
  const title = document.createElement('div');
  title.className = 'title';
  title.textContent = 'РАССЛЕДУЙ И АРЕСТУЙ';
  const txt = document.createElement('div');
  txt.className = 'txt';
  const ps = lines.map((l, i) => { const p = document.createElement('p'); p.textContent = l; if (i === lines.length - 1) p.className = 'last'; txt.append(p); return p; });
  el.append(title, txt);
  document.body.append(el);
  let shown = 0, timer = 0, over = false;
  const next = () => {
    clearTimeout(timer);
    if (over) return;
    if (shown >= ps.length) { finish(); return; }
    ps[shown++].classList.add('on');
    timer = window.setTimeout(next, shown >= ps.length ? 3600 : 2300);
  };
  const finish = () => {
    if (over) return;
    over = true;
    removeEventListener('keydown', onKey, true);
    el.classList.add('gone');
    done();
    setTimeout(() => el.remove(), 1800);
  };
  const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === 'Escape') finish(); else next(); };
  el.addEventListener('click', next);
  addEventListener('keydown', onKey, true);
  timer = window.setTimeout(next, 700);
}

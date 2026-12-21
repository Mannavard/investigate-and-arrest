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
import { pixelArrow } from './closeup';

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
#pause { position: fixed; inset: 0; z-index: 40; background: rgba(7,6,26,.8); display: flex; align-items: center; justify-content: center; font: 14px/1.7 'IBM Plex Mono', monospace; }
#pause[hidden] { display: none; }
body:has(#pause:not([hidden])) #hint, body:has(#help:not([hidden])) #hint { opacity: 0 !important; transition: none; }
#pause .panel { position: relative; background: rgba(14,12,30,.97); border: 1px solid #4a4260; box-shadow: 0 10px 40px rgba(0,0,0,.6); padding: 26px 34px 24px; min-width: 380px; box-sizing: border-box; }
#pause h2 { margin: 0 0 16px; font-weight: normal; color: #ffe2a8; letter-spacing: 4px; font-size: 15px; text-align: center; }
#pause .it { display: block; width: 100%; text-align: left; background: none; border: 0; border-left: 3px solid transparent; color: #cfcae0; font: inherit; padding: 6px 14px; cursor: pointer; }
#pause .it.on { color: #fff1cf; background: rgba(255,200,72,.08); border-left-color: #ffc848; }
#pause .it.off { color: #5a5674; cursor: default; }
#pause .it .n { display: block; color: #8a86a0; font-size: 12px; line-height: 1.5; }
#pause .it.on .n { color: #b9b4d0; }
#pause .ask { color: #cfcae0; margin: 0 0 12px; max-width: 340px; }
#pause .tl { position: absolute; left: -30px; top: -30px; width: 60px; height: 60px; padding: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer;
  background: radial-gradient(circle at 40% 35%, #3a3048, #1a1424 70%); border: 3px solid #c8a060; box-shadow: 0 0 0 3px #0a0812, inset 0 0 0 2px #5e4a26, 0 8px 22px rgba(0,0,0,0.7); }
#pause .tl:hover { box-shadow: 0 0 0 3px #0a0812, inset 0 0 0 2px #5e4a26, 0 0 22px rgba(236,200,136,0.5), 0 8px 22px rgba(0,0,0,0.7); }
#pause .tl svg { display: block; shape-rendering: crispEdges; }
#pause .seed { position: absolute; right: 12px; bottom: 6px; color: #4a4664; font-size: 10px; letter-spacing: 1px; }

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
    if (this.back) {
      const tl = document.createElement('button');
      tl.className = 'tl';
      tl.innerHTML = pixelArrow(3);
      tl.setAttribute('aria-label', 'Назад');
      tl.addEventListener('click', () => this.back?.());
      this.panel.append(tl);
    }
    const h = document.createElement('h2');
    h.textContent = this.title;
    this.panel.append(h);
    if (this.ask) { const p = document.createElement('p'); p.className = 'ask'; p.textContent = this.ask; this.panel.append(p); }
    this.items.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = `it${it.off ? ' off' : ''}${i === this.sel && !it.off ? ' on' : ''}`;
      b.textContent = it.text;
      if (it.note) { const n = document.createElement('span'); n.className = 'n'; n.textContent = it.note; b.append(n); }
      if (!it.off) {
        b.addEventListener('mouseenter', () => { if (this.sel !== i) { this.sel = i; this.draw(); } });
        b.addEventListener('click', () => it.run());
      }
      this.panel.append(b);
    });
    const sd = document.createElement('div');
    sd.className = 'seed';
    sd.textContent = this.h.label();
    this.panel.append(sd);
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

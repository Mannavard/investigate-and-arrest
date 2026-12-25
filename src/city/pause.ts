/**
 * The game's own menu (Esc with nothing else open): the town stops behind it.
 * Продолжить · Новая игра (a new city, a new seed) · Сохранить · Загрузить · Управление.
 *
 * A save is the city and the night in play as they stand (save/file.ts). Three slots; loading one makes it
 * the game in play and opens the page again.
 */
import { addCss } from './ui/dom';
import { newGame } from './world';
import { SLOTS, dropNow, loadSlot, saveSlot, slotInfo, type SaveFile, type SlotInfo } from './save/file';
import { hhmm } from './words';
import { hintCap } from './keyhints';
import { mainPlate, onSize } from './frame';

/** Set by «Новая игра»: the next page opens on the intro. */
const INTRO_KEY = 'city.intro';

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
#pause .ft, #help .ft { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: calc(var(--u) * 9); margin: 0 var(--u) var(--u); padding: 0 calc(var(--u) * 8); background: #17142a; color: #aaa5b4; font: calc(var(--u) * 3.6)/var(--keys) 'Head', monospace; letter-spacing: .5px; }
#pause .ft > div, #help .ft > div { display: flex; align-items: center; gap: calc(var(--u) * 3); cursor: pointer; }
#pause .ft > div:hover, #help .ft > div:hover { color: #f7cb7c; }
#pause .ft .seed { margin-right: auto; color: #6d6885; }
`;

type Item = { text: string; note?: string; off?: boolean; run: () => void };

export class PauseMenu {
  private el: HTMLDivElement;
  private panel: HTMLDivElement;
  private items: Item[] = [];
  private sel = 0;
  private back: (() => void) | null = null;

  constructor(private h: { controls: () => void; label: () => string; /** The game as it stands. */ file: () => SaveFile; /** On to the next call, once this case has been to court. */ next: () => (() => void) | null }) {
    addCss(CSS);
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
    const next = this.h.next();
    this.page('ПАУЗА', [
      { text: 'Продолжить', run: () => this.close() },
      ...(next ? [{ text: 'Следующее дело', run: next }] : []),
      { text: 'Новая игра', note: 'Другой город', run: () => this.confirmNew() },
      { text: 'Сохранить', run: () => this.slots('save') },
      { text: 'Загрузить', off: !Array.from({ length: SLOTS }, (_, i) => slotInfo(i + 1)).some(Boolean), run: () => this.slots('load') },
      { text: 'Управление', run: () => { this.close(); this.h.controls(); } },
    ], null);
  }

  private confirmNew() {
    this.page('НОВАЯ ИГРА', [
      { text: 'Начать', run: () => startNew() },
      { text: 'Отмена', run: () => this.main() },
    ], () => this.main(), 'Новый город, новые люди. Несохранённое в этом городе пропадёт.');
  }

  private slots(mode: 'save' | 'load', ask?: string) {
    const items: Item[] = [];
    for (let n = 1; n <= SLOTS; n++) {
      const s = slotInfo(n);
      items.push({
        text: `Ячейка ${n}`,
        note: s ? describe(s) : 'пусто',
        off: mode === 'load' && !s,
        run: () => (mode === 'save' ? this.save(n) : this.load(n)),
      });
    }
    this.page(mode === 'save' ? 'СОХРАНИТЬ' : 'ЗАГРУЗИТЬ', items, () => this.main(), ask);
  }

  private save(n: number) {
    const ok = saveSlot(n, this.h.file());
    this.slots('save', ok ? undefined : 'Не сохранено: в браузере нет места.');
    this.sel = n - 1;
    this.draw();
  }
  private load(n: number) {
    if (loadSlot(n)) reopen(); else this.slots('load', 'Не загружено: в браузере нет места.');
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
    const cap = (key: string, text: string, run: () => void) => { const d = document.createElement('div'); d.append(hintCap(key), text); d.addEventListener('click', run); ft.append(d); };
    ft.append(sd);
    cap('E', 'Выбрать', () => this.key('KeyE'));
    cap('ESC', this.back ? 'Назад' : 'Вернуться в игру', () => this.key('Escape'));
    this.panel.append(ft);
    mainPlate(this.panel);
  }
}

function describe(s: SlotInfo) {
  const d = new Date(s.at);
  const when = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${s.night ? `Дело ${s.night.n}, ${hhmm(s.night.t)}` : `Город ${s.seed}, с начала дела`} · ${when}`;
}

/** The page again, without lab parameters: the game opens on what storage now holds. */
const reopen = () => { location.href = location.pathname; };

function startNew() {
  dropNow();
  newGame();
  localStorage.setItem(INTRO_KEY, '1');
  reopen();
}

/** A city never played yet (or one just started from the menu) opens on the intro. */
export function wantsIntro(fresh: boolean): boolean {
  const asked = localStorage.getItem(INTRO_KEY) === '1';
  localStorage.removeItem(INTRO_KEY);
  return asked || fresh;
}

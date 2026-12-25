/** F's menu: the numbered list of what can be done with a thing, kept beside it on the screen. */
import { onPlate, unit } from './frame';

export interface MenuItem { text: string; ok: boolean; note?: string; run: () => void }

export class Menu {
  private items: MenuItem[] = [];
  private plate: () => void;
  /** Puts it away with whatever it was opened on. */
  closed: () => void = () => this.close();
  constructor(private el: HTMLElement, private hud: HTMLElement) { this.plate = onPlate(el); }

  get open() { return !this.el.hidden; }
  show(items: MenuItem[]) {
    this.items = items;
    this.el.innerHTML = '';
    items.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = it.ok ? 'mi' : 'mi off';
      row.innerHTML = `<span class="k">${i + 1}</span><span>${it.text}</span>${it.note ? `<span class="n">${it.note}</span>` : ''}`;
      row.addEventListener('click', (e) => { e.stopPropagation(); this.pick(i); });
      this.el.append(row);
    });
    this.el.hidden = false;
    this.plate();
  }
  close() { this.el.hidden = true; }
  pick(i: number) {
    const it = this.items[i];
    if (!it || !it.ok) return;
    this.closed();
    it.run();
  }

  /** Beside the thing (screen px), all of it on the screen and off the map's plate. */
  put(x: number, y: number) {
    const m = 5 * unit(), w = this.el.offsetWidth, h = this.el.offsetHeight, hud = this.hud.getBoundingClientRect();
    let left = Math.min(x, innerWidth - m - w);
    const top = Math.max(m, Math.min(y, innerHeight - m - h));
    if (hud.width && top + h > hud.top - m) left = Math.min(left, hud.left - m - w);
    this.el.style.left = `${Math.round(Math.max(m, left))}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }
}

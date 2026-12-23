/**
 * Whose door this is: one plate over the door he comes up to — its number from a few steps off, and at the
 * door itself who lives there, if he knows, or what E does. Nothing hangs on the other doors. And the police
 * tape over the scene's.
 */
import { T } from './gen';
import type { Door } from './doors';
import { onPlate, unit as px } from './frame';

type Ctx = CanvasRenderingContext2D;
export const numberOf = (label: string) => /\d+/.exec(label)?.[0] ?? '';
/** «5–6», «7», «» for the flats of a floor. */
export function spanOf(labels: string[]): string {
  const n = labels.map(numberOf).filter(Boolean).map(Number).sort((a, b) => a - b);
  return !n.length ? '' : n.length === 1 ? String(n[0]) : `${n[0]}–${n[n.length - 1]}`;
}

/** Police tape across the doorway, on the side one comes from; (sx, sy) — the door tile's corner on S. */
export function drawTape(S: Ctx, d: Door, sx: number, sy: number) {
  const v = d.swing > 0 ? 1 : T - 3;
  for (let i = -2; i < T + 2; i++) {
    const n = Math.floor((i + 2) / 3) % 2;
    S.fillStyle = n ? '#1c1a22' : '#f0c838';
    // It sags a pixel in the middle.
    const s = i > 3 && i < T - 4 ? 1 : 0;
    if (d.horiz) S.fillRect(sx + i, sy + v + s, 1, 2); else S.fillRect(sx + v + s, sy + i, 2, 1);
  }
}

const CSS = `
#doorplate { position: fixed; z-index: 4; left: 0; top: 0; isolation: isolate; pointer-events: none; padding: calc(var(--u) * 1) calc(var(--u) * 5) calc(var(--u) * 2); font: calc(var(--u) * 3.4)/calc(var(--u) * 9) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; white-space: nowrap; }
#doorplate[hidden] { display: none; }
#doorplate b { font-weight: normal; color: #f7cb7c; }
#doorplate.want b { color: #86cfc4; }
#doorplate i { font-style: normal; color: #aaa5b4; }
`;
/** The plate over a door. `act` empty: not at it yet, only the number and the name he knows. */
export class DoorPlate {
  private el = document.createElement('div');
  private was = '';
  constructor() {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    this.el.id = 'doorplate';
    this.el.hidden = true;
    document.body.append(this.el);
    onPlate(this.el);
  }
  /** (x, y): the point on the screen it stands over. */
  show(s: { x: number; y: number; name: string; who: string; act: string; want: boolean } | null) {
    if (this.el.hidden !== !s) this.el.hidden = !s;
    if (!s) return;
    const key = `${s.name}|${s.who}|${s.act}|${s.want}`;
    if (key !== this.was) {
      this.was = key;
      const name = document.createElement('b'), rest = document.createElement(s.who ? 'span' : 'i');
      name.textContent = s.name;
      rest.textContent = s.who || s.act ? ` · ${s.who || s.act}` : '';
      this.el.querySelectorAll('b, span, i').forEach((n) => n.remove());
      this.el.append(name, rest);
      this.el.classList.toggle('want', s.want);
    }
    const m = 5 * px(), w = this.el.offsetWidth, h = this.el.offsetHeight;
    this.el.style.transform = `translate(${Math.round(Math.max(m, Math.min(innerWidth - m - w, s.x - w / 2)))}px, ${Math.round(Math.max(m, s.y - h))}px)`;
  }
}

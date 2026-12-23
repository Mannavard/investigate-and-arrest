/**
 * A word in passing, at the bottom in the middle, gone in a moment: what happened («Заперто.») on the plain plate;
 * what somebody said («Таксист: «…»») like a line of a talk, the speaker's name on the amber tab. What matters is loud: a refusal is red
 * and shakes its head, a find or a way opened is amber.
 */
import { behind, nameTab, P, onSize, plate, unit } from './frame';

/** `no`: it did not work, he is stopped. `news`: he has got something. Neither: just so he knows. */
export type Tone = 'no' | 'news';
const PAINT = { no: { fill: P.red, edge: P.alarm }, news: { fill: P.amber, edge: P.glow } };

/** How long it stays, s: time to notice it and read it through. */
export const secondsFor = (text: string) => Math.min(8, Math.max(2.4, 1.6 + text.length * 0.055));
/** «Таксист: «Куда едем?»» and whatever follows the quote. A name has no full stop in it. */
const SPOKEN = /^([^:«».]{1,40}): «([^»]*)»\.?\s*(.*)$/s;
/** Who said it (null — nobody, it happened), his words, and what is added after them. */
export function spoken(text: string): { who: string | null; text: string; note: string } {
  const m = SPOKEN.exec(text);
  if (!m) return { who: null, text, note: '' };
  return { who: m[1], text: /[.!?…]$/.test(m[2]) ? m[2] : `${m[2]}.`, note: m[3] };
}

const CSS = `
#toast { position: fixed; z-index: 6; isolation: isolate; box-sizing: border-box; left: 0; bottom: calc(var(--u) * 24); width: max-content; max-width: min(calc(var(--u) * 230), calc(100vw - var(--u) * 124)); padding: calc(var(--u) * 3) calc(var(--u) * 9) calc(var(--u) * 4); font: calc(var(--u) * 3.875)/calc(var(--u) * 10) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; pointer-events: none; text-wrap: balance; }
#toast[hidden] { display: none; }
#toast.said { min-width: calc(var(--u) * 70); padding-top: calc(var(--u) * 8); }
#toast .who { position: absolute; isolation: isolate; left: calc(var(--u) * 8); top: calc(var(--u) * -6); height: calc(var(--u) * 12); line-height: calc(var(--u) * 12); padding: 0 calc(var(--u) * 6); color: #201c33; white-space: nowrap; }
#toast.no, #toast.news { font-size: calc(var(--u) * 4.75); line-height: calc(var(--u) * 12); padding-left: calc(var(--u) * 12); padding-right: calc(var(--u) * 12); }
#toast.no { color: #fff3d6; }
#toast.news { color: #201c33; }
#toast .note { color: #aaa5b4; }
body.dlg-open #toast { bottom: auto; top: calc(var(--u) * 12); }
`;

export class Toast {
  private left = 0;
  private tone: Tone | null = null;
  constructor(private el: HTMLElement) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    onSize(() => this.draw());
    // The first words may be up before their letters are in: these are of another width.
    document.fonts.addEventListener('loadingdone', () => this.draw());
  }

  say(text: string, tone: Tone | null = null) {
    const s = spoken(text);
    this.el.replaceChildren();
    const add = (cls: string, t: string) => { const d = document.createElement('div'); d.className = cls; d.textContent = t; this.el.append(d); };
    if (s.who) add('who', s.who);
    add('txt', s.text);
    if (s.note) add('note', s.note);
    this.tone = tone;
    this.el.classList.toggle('said', !!s.who);
    this.el.classList.toggle('no', tone === 'no');
    this.el.classList.toggle('news', tone === 'news');
    this.el.hidden = false;
    this.left = secondsFor(text);
    this.draw();
    // Tried again, it shakes again: the same words would otherwise look as if nothing had happened.
    for (const a of this.el.getAnimations()) a.cancel();
    if (tone === 'no' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const u = unit();
      this.el.animate([0, -3, 3, -2, 2, 0].map((x) => ({ transform: `translateX(${x * u}px)`, easing: 'step-end' })), 260);
    }
  }

  /** `asked`: it is a question, and he has not answered it yet: it waits. */
  tick(dt: number, asked = false) {
    if (asked) return;
    if (this.left > 0 && (this.left -= dt) <= 0) this.el.hidden = true;
  }

  /** Whole art px wide and on a whole px, or the outline comes out uneven. */
  private draw() {
    if (this.el.hidden) return;
    const u = unit(), whole = (e: HTMLElement) => { e.style.width = ''; e.style.width = `${Math.ceil(e.getBoundingClientRect().width / u) * u}px`; };
    const who = this.el.querySelector<HTMLElement>('.who');
    whole(this.el);
    this.el.style.left = `${Math.round((innerWidth - this.el.offsetWidth) / 2)}px`;
    behind(this.el, 1, (p, w, h) => plate(p, w, h, null, this.tone ? PAINT[this.tone] : undefined));
    if (who) { who.style.boxSizing = 'border-box'; whole(who); nameTab(who); }
  }
}

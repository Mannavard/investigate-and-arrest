/**
 * The quests under the case's plate: gold words straight over the town, set against its right edge, on a shadow that
 * comes out from under the plate. The one he is on is lit, the rest are a tone down. Which of them are here he
 * says himself, by the eye at each on the board's «Дело» (board.ts).
 *
 * One that is done waits till he is back in the town — no talk, no window over it. Then a pencil's tick is heard, a
 * thin line goes through the words, the light goes off them, and the list closes up.
 */
import { addCss, el, esc, setText } from './ui/dom';
import { P, pixels, sprite, unit } from './frame';

const u = (n: number) => `calc(var(--u) * ${n})`;
const CSS = `
#quests { position: relative; isolation: isolate; box-sizing: border-box; margin: ${u(5)} ${u(3)} 0 auto; width: ${u(129)}; max-width: 100%; display: flex; flex-direction: column; align-items: flex-end; font: ${u(3.1)}/${u(9)} 'Head', monospace; letter-spacing: .5px; text-align: right; --ink: #15121f; --h: calc(var(--u) * .5); text-shadow: var(--h) 0 var(--ink), calc(-1 * var(--h)) 0 var(--ink), 0 var(--h) var(--ink), 0 calc(-1 * var(--h)) var(--ink), var(--h) var(--h) var(--ink), calc(-1 * var(--h)) var(--h) var(--ink), var(--h) calc(-1 * var(--h)) var(--ink), calc(-1 * var(--h)) calc(-1 * var(--h)) var(--ink), 0 0 ${u(2)} var(--ink); }
#quests:empty { display: none; }
#quests::before { content: ''; position: absolute; z-index: -1; inset: ${u(-10)} ${u(-6)} ${u(-7)} ${u(-4)}; background: rgba(12,10,20,.56); --side: linear-gradient(to left, transparent, #000 ${u(9)}, #000 ${u(50)}, rgba(0,0,0,.45) ${u(92)}, transparent); --down: linear-gradient(transparent, #000 ${u(9)}, #000 calc(100% - var(--u) * 14), rgba(0,0,0,.5) calc(100% - var(--u) * 7), transparent); -webkit-mask: var(--side), var(--down); -webkit-mask-composite: source-in; mask: var(--side), var(--down); mask-composite: intersect; }
#quests .q { display: flex; gap: ${u(2)}; width: max-content; max-width: 100%; color: #c4a574; cursor: pointer; pointer-events: auto; }
#quests .q.now { color: #f7cb7c; }
#quests .q:hover { color: #fff3d6; }
#quests .q.done { color: #837f9c; cursor: default; pointer-events: none; transition: color .5s steps(6); }
#quests .w { min-width: 0; text-wrap: pretty; }
#quests .t { position: relative; display: block; line-height: ${u(8)}; padding-top: var(--u); }
#quests .at { display: block; margin-bottom: ${u(2)}; color: #b9b3bd; font-size: ${u(2.75)}; line-height: ${u(6.5)}; }
#quests .dot { flex: none; width: ${u(2)}; height: ${u(2)}; margin: ${u(4)} ${u(3)} 0; background: #a58a60; }
#quests .q.now .dot { background: #f7cb7c; }
#quests .q.done .dot { background: #837f9c; }
#quests .line { position: absolute; height: var(--u); background: #d9d0c4; }
`;

/** `at`: where it is done, if it is not the scene. */
export interface Quest { id: string; title: string; at?: string; now: boolean }

const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A thin straight line through the words, row after row. */
async function strike(t: HTMLElement) {
  const n = unit(), box = t.getBoundingClientRect(), text = document.createRange();
  text.selectNodeContents(t);
  const rows = [...text.getClientRects()].filter((r) => r.width > 1);
  for (const r of rows) {
    const l = el('i', 'line');
    const x = Math.round((r.left - box.left) / n) - 2, w = Math.round(r.width / n) + 4;
    l.style.cssText = `left:${x * n}px;top:${Math.round((r.top + r.height / 2 - box.top) / n) * n}px;width:${w * n}px`;
    t.append(l);
    if (!still.matches) await l.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 220 / rows.length, easing: 'steps(14)' }).finished;
  }
}

export class QuestList {
  readonly el = el('div');
  private rows = new Map<string, HTMLElement>();
  /** What the list is to show; what is up may lag behind it, till he has seen a quest go. */
  private want: Quest[] = [];
  private gone = new Set<string>();
  private busy = false;
  private first = true;
  /** `pick`: a quest is clicked; `ring`: one is crossed out. */
  constructor(private pick: (id: string) => void, private ring: () => void) {
    addCss(CSS);
    this.el.id = 'quests';
  }

  /** `done`: which of the case's quests are answered. */
  set(want: Quest[], done: Set<string>) {
    this.want = want;
    // Answered and open again (a sign unmarked): it is not crossed out.
    this.gone = new Set([...this.rows.keys()].filter((id) => done.has(id)));
    if (!this.busy && !this.gone.size) this.lay();
  }

  /** Another night is opened over this one: its list comes up as it was, nothing in it crossed out anew. */
  reset() { this.el.textContent = ''; this.rows.clear(); this.gone.clear(); this.want = []; this.first = true; }

  /** Every frame; `clear`: nothing lies over the town. */
  tick(clear: boolean) { if (clear && !this.busy && this.gone.size) void this.cross(); }

  private async cross() {
    this.busy = true;
    const rows = [...this.gone].map((id) => this.rows.get(id)!);
    this.ring();
    try {
      await Promise.all(rows.map(async (q) => {
        await strike(q.querySelector('.t')!);
        q.classList.add('done');
        await wait(750);
        if (still.matches) return;
        await q.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'steps(10)', fill: 'forwards' }).finished;
        const h = Math.round(q.offsetHeight / unit());
        q.style.overflow = 'hidden';
        await q.animate([{ height: `${h * unit()}px` }, { height: 0 }], { duration: 260, easing: `steps(${Math.max(1, h)})`, fill: 'forwards' }).finished;
      }));
    } finally {
      for (const q of rows) { this.rows.delete(q.dataset.id!); q.remove(); }
      this.gone = new Set([...this.gone].filter((id) => this.rows.has(id)));
      this.busy = false;
      if (!this.gone.size) this.lay();
    }
  }

  private lay() {
    const ids = new Set(this.want.map((q) => q.id));
    for (const [id, q] of this.rows) if (!ids.has(id)) { q.remove(); this.rows.delete(id); }
    this.want.forEach((w, i) => {
      let q = this.rows.get(w.id);
      if (!q) {
        q = el('div', 'q', '<span class="w"><span class="t"></span></span><i class="dot"></i>');
        q.dataset.id = w.id;
        q.addEventListener('mousedown', (e) => e.preventDefault());
        q.addEventListener('click', () => { if (!this.busy) this.pick(w.id); });
        this.rows.set(w.id, q);
        if (!this.first && !still.matches) q.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'steps(8)' });
      }
      if (this.el.children[i] !== q) this.el.insertBefore(q, this.el.children[i] ?? null);
      q.classList.toggle('now', w.now);
      setText(q.querySelector('.t')!, w.title);
      const at = q.querySelector('.at'), text = w.now ? w.at : undefined;
      if (at && !text) at.remove();
      else if (at) setText(at as HTMLElement, text!);
      else if (text) q.querySelector('.w')!.append(el('span', 'at', esc(text)));
    });
    if (this.want.length) this.first = false;
  }
}

const EYE = ['....kkkkk....', '..kk.....kk..', '.k...kkk...k.', 'k....kkk....k', '.k...kkk...k.', '..kk.....kk..', '....kkkkk....'];
const SHUT = ['.............', '.............', 'k...........k', '.k.........k.', '..kk.....kk..', '.k..kkkkk..k.', '...k..k..k...'];
/** The eye at a quest on the board: open — it is under the plate in the town. */
export const eyeCanvas = (on: boolean) => pixels(13, 7, (p) => sprite(p, 0, 0, on ? EYE : SHUT, { k: on ? P.glow : P.steel }));

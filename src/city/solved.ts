/**
 * The case is solved: what the detective is told when the prosecutor has taken it. One thing after another comes up —
 * the case, the numbers, a stamp, the points one by one and how near they bring the next thing for the department,
 * Harris's word, the day of the hearing. A press shows the rest at once; the next one goes back to the town.
 */
import doneUrl from './sfx/quest-done.mp3';
import paperUrl from './sfx/paper-1.mp3';
import clickUrl from './sfx/ui-click.mp3';
import thudUrl from './sfx/door-close.mp3';
import { P, behind, onSize, plate, unit } from './frame';
import { hintCap } from './keyhints';
import { addCss, el, esc } from './ui/dom';

const U = (n: number) => `calc(var(--u) * ${n})`;
const CSS = `
#solved { position: fixed; inset: 0; z-index: 40; background: rgba(7,6,26,.78); font: ${U(3.6)}/${U(8)} 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#solved[hidden] { display: none; }
body.solved-open #hud, body.solved-open #bannerWrap, body.solved-open #keys, body.solved-open #mini, body.solved-open #doorplate { visibility: hidden; }
#solved .win { position: absolute; isolation: isolate; display: grid; grid-template: minmax(0, 1fr) auto / ${U(84)} minmax(0, 1fr) ${U(128)}; gap: 0 ${U(12)}; }
#solved .win > .col { min-width: 0; padding: ${U(13)} 0 ${U(8)}; overflow-y: auto; scrollbar-width: none; }
#solved .win > .col:first-of-type { padding-left: ${U(13)}; }
#solved .win > .col.last { padding-right: ${U(13)}; }
#solved .photo { width: max-content; background: #3a3558; box-shadow: 0 0 0 var(--u) #837f9c, 0 0 0 ${U(2)} #15121f; margin: ${U(2)}; }
#solved .photo img { display: block; }
#solved .plq { margin: ${U(5)} 0 0 ${U(2)}; color: #f7cb7c; }
#solved .dim { color: #aaa5b4; }
#solved .plq + .dim { margin-left: ${U(2)}; }
#solved .late { opacity: 0; }
#solved .late.in { opacity: 1; animation: sv-rise .25s steps(5); }
@keyframes sv-rise { from { opacity: 0; transform: translateY(${U(6)}); } }
#solved .head { font-size: ${U(8)}; line-height: ${U(15)}; color: #fff3d6; text-wrap: balance; margin-bottom: ${U(3)}; }
#solved h3 { margin: 0 0 ${U(3)}; font: inherit; color: #f7cb7c; }
#solved .stampit { width: max-content; margin: ${U(8)} 0 0 ${U(2)}; padding: 0 ${U(5)}; border: ${U(2)} solid #d9574a; color: #d9574a; font-size: ${U(7.5)}; line-height: ${U(15)}; transform: rotate(-5deg); visibility: hidden; }
#solved .stampit.in { visibility: visible; animation: sv-slam .22s steps(5); }
@keyframes sv-slam { from { transform: rotate(-5deg) scale(3.2); opacity: 0; } }
#solved .shake { animation: sv-shake .25s steps(5); }
@keyframes sv-shake { 20% { translate: ${U(2)} ${U(1)}; } 40% { translate: ${U(-2)} ${U(-1)}; } 60% { translate: ${U(1)} ${U(-1)}; } 80% { translate: ${U(-1)} 0; } }
#solved .got { display: flex; justify-content: space-between; gap: ${U(6)}; padding: ${U(2)} 0; border-bottom: var(--u) solid #37324f; }
#solved .got b { font-weight: 400; color: #b3cf83; }
#solved .sum { display: flex; justify-content: space-between; align-items: baseline; margin-top: ${U(3)}; color: #f7cb7c; }
#solved .sum b { font-weight: 400; font-size: ${U(12)}; line-height: ${U(20)}; }
#solved .buy { margin-top: ${U(3)}; padding: ${U(4)} ${U(6)}; background: #4a4470; box-shadow: inset 0 var(--u) 0 #837f9c, 0 0 0 var(--u) #15121f; line-height: ${U(7.5)}; }
#solved .bar { height: ${U(4)}; margin: ${U(3)} 0; background: #17142a; box-shadow: 0 0 0 var(--u) #15121f; }
#solved .bar i { display: block; height: 100%; width: 0; background: #e0a050; box-shadow: inset 0 var(--u) 0 #f7cb7c; transition: width .5s steps(8); }
#solved .say { margin-top: ${U(8)}; text-wrap: pretty; }
#solved .when { margin-top: ${U(8)}; }
#solved .ft { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: ${U(9)}; margin: 0 var(--u) var(--u); padding: 0 ${U(11)}; background: #17142a; color: #aaa5b4; font-size: ${U(3.4)}; line-height: var(--keys); }
#solved .ft > div { display: flex; align-items: center; gap: ${U(3)}; cursor: pointer; }
#solved .ft > div:hover { color: #f7cb7c; }
@media (prefers-reduced-motion: reduce) { #solved * { animation: none !important; transition: none !important; } }
`;

export interface Solved {
  face: HTMLElement; name: string; sub: string; title: string;
  /** None: «РАСКРЫТО». */
  stamp?: string;
  facts: [string, string][];
  rows: [string, number][];
  /** The department's points before these; the next thing they can buy. */
  from: number; next: { name: string; what: string; cost: number } | null;
  harris: string; when: string;
  stay: () => void; go: () => void;
}

const still = matchMedia('(prefers-reduced-motion: reduce)');
const play = (url: string, vol: number, rate = 1) => { const a = new Audio(url); a.volume = vol; a.playbackRate = rate; void a.play().catch(() => {}); };

export class SolvedWindow {
  readonly el = el('div');
  private timer = 0;
  private seq: (() => void)[] = [];
  private data: Solved | null = null;
  constructor(private quiet: () => boolean) {
    addCss(CSS);
    this.el.id = 'solved';
    this.el.hidden = true;
    this.el.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('.ft') && this.seq.length) this.rest(); });
    onSize(() => { if (!this.el.hidden) this.place(); });
  }
  get open() { return !this.el.hidden; }

  /** `whole`: all of it at once, for a save opened on it. */
  show(d: Solved, whole = false) {
    this.data = d;
    const late = <T extends HTMLElement>(n: T) => { n.classList.add('late'); return n; };
    const win = el('div', 'win'), left = el('div', 'col'), mid = el('div', 'col'), right = el('div', 'col last'), ft = el('div', 'ft');
    const photo = el('div', 'photo'), stamp = el('div', 'stampit', d.stamp ?? 'РАСКРЫТО');
    photo.append(d.face);
    left.append(photo, el('div', 'plq', esc(d.name)), el('div', 'dim', esc(d.sub)), stamp);
    const head = late(el('div', 'head', esc(d.title)));
    const facts = d.facts.map(([a, b]) => late(el('div', 'got', `<span class="dim">${esc(a)}</span><span>${esc(b)}</span>`)));
    const harris = late(el('div', 'say', `<h3>Полковник Харрис</h3>${esc(d.harris)}`));
    mid.append(head, ...facts, harris);
    const h = late(el('h3', '', 'Награда отделу')), gots = d.rows.map(([t, n]) => late(el('div', 'got', `<span>${esc(t)}</span><b>+${n}</b>`)));
    const sum = late(el('div', 'sum', '<span>Очки отдела</span><b></b>')), num = sum.querySelector('b')!;
    const buy = late(el('div', 'buy')), when = late(el('div', 'when', `<h3>Суд</h3>${esc(d.when)}`));
    if (d.next) buy.innerHTML = `<div>${esc(d.next.name)}</div><div class="dim">${esc(d.next.what)}</div><div class="bar"><i></i></div><div class="word"></div>`;
    right.append(h, ...gots, sum, ...(d.next ? [buy] : []), when);
    const cap = (key: string, text: string, run: () => void) => { const c = el('div'); c.append(hintCap(key), text); c.addEventListener('click', run); ft.append(c); };
    cap('E', 'Вернуться в город', () => this.leave(d.stay));
    cap('F', 'Следующее дело', () => this.leave(d.go));
    win.append(left, mid, right, ft);
    this.el.replaceChildren(win);
    this.el.hidden = false;
    document.body.classList.add('solved-open');
    this.place();

    let have = d.from;
    const score = () => {
      num.textContent = String(have);
      if (!d.next) return;
      buy.querySelector<HTMLElement>('.bar i')!.style.width = `${Math.min(100, (have / d.next.cost) * 100)}%`;
      buy.querySelector('.word')!.textContent = have >= d.next.cost ? 'Хватает. Можно взять в отделе' : `${have} из ${d.next.cost}`;
    };
    const steps: [number, () => void, (() => void)?][] = [
      [250, () => head.classList.add('in'), () => play(paperUrl, 0.4)],
      ...facts.map((f): [number, () => void, () => void] => [300, () => f.classList.add('in'), () => play(clickUrl, 0.35)]),
      [750, () => { stamp.classList.add('in'); win.classList.add('shake'); }, () => play(thudUrl, 0.9, 0.7)],
      [450, () => { h.classList.add('in'); sum.classList.add('in'); buy.classList.add('in'); score(); }],
      ...d.rows.map(([, n], i): [number, () => void, () => void] => [520, () => { gots[i].classList.add('in'); have += n; score(); }, () => play(doneUrl, 0.5, 1 + i * 0.12)]),
      [700, () => harris.classList.add('in')],
      [500, () => when.classList.add('in')],
    ];
    this.seq = steps.map(([, f]) => f);
    if (whole || still.matches) { this.rest(); return; }
    let i = 0;
    const next = () => {
      if (!this.seq.length) return;
      this.seq.shift()!();
      if (!this.quiet()) steps[i][2]?.();
      if (steps[++i]) this.timer = window.setTimeout(next, steps[i][0]);
    };
    this.timer = window.setTimeout(next, steps[0][0]);
  }
  /** All that has not come up yet. */
  private rest() { clearTimeout(this.timer); while (this.seq.length) this.seq.shift()!(); }
  private leave(f: () => void) {
    this.rest();
    this.el.hidden = true;
    document.body.classList.remove('solved-open');
    f();
  }
  key(code: string) {
    if (!this.open) return false;
    if (this.seq.length) { if (/^(KeyE|Space|Enter|Escape)$/.test(code)) this.rest(); return true; }
    if (code === 'KeyF') this.leave(this.data!.go);
    else if (/^(KeyE|Space|Enter|Escape)$/.test(code)) this.leave(this.data!.stay);
    return true;
  }
  /** On whole art px, or its outline comes out uneven. */
  private place() {
    const win = this.el.firstElementChild as HTMLElement, u = unit(), W = Math.floor(innerWidth / u), H = Math.floor(innerHeight / u);
    const w = Math.min(W - 10, 420), h = Math.min(H - 10, 214);
    win.style.cssText = `width:${w * u}px;height:${h * u}px;left:${Math.floor((W - w) / 2) * u}px;top:${Math.floor((H - h) / 2) * u}px`;
    behind(win, 1, (p, ww, hh) => plate(p, ww, hh, null, { fill: P.night, edge: P.steel }));
  }
}

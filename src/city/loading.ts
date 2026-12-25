/**
 * The loading screen: the town's skyline by night, a bar along the bottom. It is drawn by index.html itself, so it
 * is there before any of the game's code; here the bar is led through the real stages of the start, then lifted.
 *
 * A stage holds the page still while it works. The bar moves all the same: each stage sets it going to its own
 * end, over about as long as the stage takes, and the browser carries a transform on by itself.
 * A page without the screen (the lab) starts as before.
 */
const el = document.getElementById('loading');
const cover = el?.querySelector<HTMLElement>('.cover');
const label = el?.querySelector<HTMLElement>('.label');
const cells = Number(el?.dataset.cells ?? 30);

// Half built, the game must hear nothing: a key would reach what is not there yet. The browser's own keys still work.
const EVENTS = ['keydown', 'wheel', 'mousedown', 'click'] as const;
const deaf = (e: Event) => e.stopImmediatePropagation();
if (el) for (const n of EVENTS) addEventListener(n, deaf, { capture: true, passive: true });

/** Two frames, so what was set is on the screen; a hidden tab gets none and goes on without them. */
const painted = () => new Promise<void>((done) => {
  if (document.hidden) { done(); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => done()));
  setTimeout(done, 150);
});

/** The cell the last stage ended at. Not read off the page: right after long work the page's own clock is behind. */
let end: number | null = null;

/** The next stage: what it is called, how full the bar is at its end (whole tenths), about how long it takes. */
export async function stage(name: string, upTo: number, ms: number) {
  if (!el || !cover || !label) return;
  label.textContent = name;
  const cell = cover.offsetWidth / cells;
  const at = end ?? Math.round(new DOMMatrix(getComputedStyle(cover).transform).m41 / cell);
  const to = end = Math.round(upTo * cells);
  cover.style.animation = 'none';
  cover.style.transition = 'none';
  cover.style.transform = `translateX(${at * cell}px)`;
  void cover.offsetWidth; // the last stage is over: at its end at once, and on from there
  if (to > at) cover.style.transition = `transform ${ms}ms steps(${to - at})`;
  cover.style.transform = `translateX(${to * cell}px)`;
  await painted();
}

/** All is ready and drawn under it: the bar full, the screen fades away. */
export async function loaded() {
  if (!el) return;
  await stage('Готово', 1, 1);
  for (const n of EVENTS) removeEventListener(n, deaf, { capture: true });
  el.classList.add('gone');
  setTimeout(() => el.remove(), 700);
}

/**
 * Lab: what is left after the first case, on the game itself. ?at=bye Gus says goodbye at the station; ?at=book his notebook
 * at home; ?at=jail the next case begins with the paper, and the convict is where it says. &how=with|alone|missed.
 * It only sets the scene: the goodbye, the notebook, the paper and the jail are the game's own. The player's own game is put back.
 */
import { CaseUI, tableAt } from '../../src/city/caseui';
import { Ending } from '../../src/city/ending';
import { FT } from '../../src/city/gen';
import { world } from '../../src/city/world';

const url = new URL(location.href), q = url.searchParams;
const at = q.get('at') ?? 'bye', how = q.get('how') ?? 'with', next = q.get('next') === '1', SEED = q.get('seed') ?? '11';
q.set('seed', SEED); q.set('intro', '0'); q.set('kind', 'known'); q.set('case', next ? '2' : '1');
q.set('start', next ? 'prison' : 'police');
history.replaceState(null, '', url);

// The points and the city in play belong to the player's own game.
const KEEP = ['city.game', 'city.case.meta', 'city.garage'], kept = KEEP.map((k) => localStorage.getItem(k));
// Another tab of this page may have changed them by now: the save of the game in play knows its city and its points.
try { const f = JSON.parse(localStorage.getItem('city.now') ?? 'null'); if (f?.world) KEEP.forEach((k, i) => { kept[i] = i ? f.keys[k] ?? null : String(f.world.seed); }); } catch { /* a broken save: as they were */ }
const giveBack = () => KEEP.forEach((k, i) => { const v = kept[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
addEventListener('pagehide', giveBack);
if (!next) localStorage.removeItem(`city.world.${SEED}`);

// ---- the strip above ----
const bar = document.getElementById('mock')!;
const go = (o: Record<string, string>) => { const u = new URL(location.pathname, location.origin); for (const [k, v] of Object.entries({ at, how, seed: SEED, ...o })) u.searchParams.set(k, v); location.href = u.href; };
const group = (label: string, key: string, opts: [string, string][], now: string) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(v === now)); b.addEventListener('click', () => go({ [key]: v })); d.append(b); }
  bar.append(d);
};
group('Сцена', 'at', [['bye', 'Прощание'], ['book', 'Блокнот дома'], ['jail', 'Следующее дело']], at);
if (at !== 'jail') group('Гас', 'how', [['with', 'Вёл дело с вами'], ['alone', 'Вы справились без него'], ['missed', 'Вы не зашли проститься']], how);
const again = document.createElement('button');
again.textContent = 'Начать заново';
again.addEventListener('click', () => go({}));
bar.append(again);

// ---- the scene ----
let frames = 0;
const YEARS = 14, was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  if (++frames === 10) setUp((this as unknown as { ui: CaseUI }).ui);
};
await import('../../src/city/main');

function setUp(ui: CaseUI) {
  const { h } = ui, { det } = h;
  Object.assign(window, { lab: { ui, det } });
  if (next) { if (at !== 'jail') beside(ui, tableAt(ui.home!.b, h.city.units[ui.home!.unit])!); return; }
  // The call that began the case is long past.
  const w = ui as unknown as { calls: unknown[]; dlg: { close(): void } };
  w.calls.length = 0;
  w.dlg.close();
  // The case is closed by the game's own hand, and goes into the city's log.
  if (how === 'with') ui.mentor!.stage = 'with';
  ui.arrested = ui.k.killer;
  ui.meet(ui.k.killer);
  ui.accepted(0, YEARS);
  giveBack();
  if (at === 'jail' || how === 'missed') { go({ next: '1' }); return; }
  if (at === 'book') world().book = true;
  // By Gus, or by the notebook at home.
  const u = h.city.units[ui.home!.unit], to = at === 'book' ? tableAt(ui.home!.b, u)! : null;
  if (to) { beside(ui, to); return; }
  const wait = window.setInterval(() => { if (!ui.farewell) return; clearInterval(wait); beside(ui, { ...ui.farewell.at, b: ui.police.id }); }, 100);
}

/** The detective is put on the free tile nearest to `p`, a step away from it. */
function beside(ui: CaseUI, p: { x: number; y: number; b: number; f: number }) {
  const b = ui.h.city.buildings[p.b], fl = b.floors[p.f], x0 = Math.floor(p.x) - b.x, y0 = Math.floor(p.y) - b.y;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const i = (y0 + dy) * b.w + x0 + dx;
    if (fl.t[i] === FT.FLOOR && !fl.solid[i]) { Object.assign(ui.h.det, { b: b.id, f: p.f, x: b.x + x0 + dx + 0.5, y: b.y + y0 + dy + 0.5, half: false }); return; }
  }
}

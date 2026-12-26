/**
 * Lab: straight to the interrogation. The town, the room and the talk are the game's own (src/city/ending.ts, grill.ts);
 * here only the man is brought to his chair, with some evidence in hand, and no save is opened.
 * ?man=1..5 who he is by temper, &guilty=0 an innocent, &gus=0 without Gus.
 */
import { Ending } from '../../src/city/ending';
import type { CaseUI, Host } from '../../src/city/caseui';
import type { Person } from '../../src/city/gen';
import type { Kind } from '../../src/city/grill';

const url = new URL(location.href), q = url.searchParams;
if (!q.has('seed')) q.set('seed', '11');
for (const [k, v] of [['case', '1'], ['intro', '0'], ['kind', 'known'], ['start', 'police']]) q.set(k, v);
history.replaceState(null, '', url);
const KINDS: Kind[] = ['soft', 'hot', 'sly', 'cold', 'gang'];
const man = Math.max(1, Math.min(5, Number(q.get('man') ?? 1))), kind = KINDS[man - 1], guilty = q.get('guilty') !== '0', withGus = q.get('gus') !== '0';

// ---- the strip above: other people, from the start ----
const bar = document.getElementById('mock')!;
const group = (label: string, key: string, opts: [string, string][], now: string) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) {
    const b = document.createElement('button');
    b.textContent = text;
    b.setAttribute('aria-pressed', String(v === now));
    b.addEventListener('click', () => { q.set(key, v); location.href = url.href; });
    d.append(b);
  }
  bar.append(d);
};
group('Характер', 'man', KINDS.map((_, i) => [String(i + 1), String(i + 1)]), String(man));
group('На стуле', 'guilty', [['1', 'Убийца'], ['0', 'Невиновный']], guilty ? '1' : '0');
group('Гас', 'gus', [['1', 'Рядом'], ['0', 'Его нет']], withGus ? '1' : '0');
const again = document.createElement('button');
again.textContent = 'Начать заново';
again.addEventListener('click', () => location.reload());
bar.append(again);

type Inner = { ui: CaseUI; h: Host; seats(): { suspect: Seat; mine: Seat } | null };
interface Seat { b: number; f: number; x: number; y: number; side: 'N' | 'S' | 'W' | 'E' }
let begun = false, frames = 0;
Ending.prototype.tick = function () { if (!begun && ++frames > 10) { begun = true; setUp(this as unknown as Inner); } };
await import('../../src/city/main');

/** His temper made to order, as grill.ts reads it. */
function temper(ui: CaseUI, p: Person) {
  const tie = ui.k.suspects.find((s) => s.p === p);
  p.gang = kind === 'gang' ? 0 : undefined;
  Object.assign(p.traits, { soft: { temper: 0.3, nerve: 0.2 }, hot: { temper: 0.9, nerve: 0.5 }, sly: { temper: 0.3, nerve: 0.5, greed: 0.9 }, cold: { temper: 0.3, nerve: 0.95 }, gang: {} }[kind]);
  if (kind === 'sly' && tie) tie.motive = 'debt';
}

function setUp({ ui, h }: Inner) {
  const { k } = ui, p: Person = guilty ? k.killer : k.suspects.find((s) => s.p !== k.killer)!.p;
  const room = (ui.ending as unknown as Inner).seats()!, B = ui.police, m = ui.mentor!;
  ui.route = null;
  ui.arrested = p;
  ui.meet(p);
  temper(ui, p);
  p.held = undefined;
  p.segs = [{ k: 'stay', place: { k: 'in', b: B.id, f: room.suspect.f, x: room.suspect.x, y: room.suspect.y, unit: -1, what: 'на допросе', pose: 'sit', side: room.suspect.side }, t0: -Infinity, t1: Infinity }];
  Object.assign(h.det, { b: B.id, f: room.mine.f, x: B.x + room.mine.x + 0.5, y: B.y + room.mine.y + 0.5, half: false });
  m.stage = withGus ? 'with' : 'gone';
  if (!withGus) m.at = null;

  // What a careful detective would have by now, and two papers that prove nothing against him.
  const about = p.id, tie = k.suspects.find((s) => s.p === p);
  ui.note('cam', 'Камера у подъезда', `Человек, ${p.coatName}. Вошёл незадолго до смерти, вышел через десять минут.`, guilty ? [{ cat: 'opp', about }] : [], 'cam:lab1');
  if (tie) ui.note('paper', 'Письмо из стола', `${p.name}: «Мы ещё не закончили. Ты пожалеешь».`, [{ cat: 'motive', about }], 'paper:lab', [p]);
  if (guilty) {
    ui.note('lab', 'Лаборатория', 'ДНК на чашке совпадает с образцом.', [{ cat: 'phys', about }], `lab:sample:${p.id}`, [p]);
    ui.note('lab', 'Лаборатория', 'Волокна на орудии идентичны ткани одежды.', [{ cat: 'phys', about }], `lab:coat:${p.id}`, [p]);
  } else ui.note('lab', 'Лаборатория', 'ДНК на чашке не совпадает с образцом.', [], `lab:sample:${p.id}`, [p]);
  ui.note('cam', 'Камера на углу', 'Прохожий под зонтом. Идёт в другую сторону.', [], 'cam:lab2');

  ui.ending.takes(p, () => {});
}

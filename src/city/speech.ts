/**
 * How people put things. Names and places in the right case, and an evening told twice: first the way anyone tells
 * it, in order and without a clock; then, asked for the hours, with them. Nothing here is made up: both tellings
 * are of the same stays, and the first only leaves out what the second gives.
 */
import type { Person } from './gen';

type Case = 'gen' | 'dat' | 'acc' | 'ins';
const he = (p: { sex: 'm' | 'f' }, m: string, f: string) => (p.sex === 'm' ? m : f);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const hhmm = (t: number) => { const m = Math.round(t / 900) * 15; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// ---- names ---------------------------------------------------------------------------------------------

function word(w: string, sex: 'm' | 'f', c: Case, last: boolean): string {
  const i = { gen: 0, dat: 1, acc: 2, ins: 3 }[c], stem = w.slice(0, -1);
  const hard = /[гкхжшчщ]$/.test(stem);
  if (/[аоуиеэ]а$/.test(w)) return w; // Делакруа
  if (/а$/.test(w)) return stem + [hard ? 'и' : 'ы', 'е', 'у', 'ой'][i];
  if (/ия$/.test(w)) return stem + ['и', 'и', 'ю', 'ей'][i];
  if (/я$/.test(w)) return stem + ['и', 'е', 'ю', 'ей'][i];
  if (sex === 'f' || /[оуиеэюы]$/.test(w)) return w;
  if (/ь$/.test(w)) return stem + ['я', 'ю', 'я', 'ем'][i];
  return w + ['а', 'у', 'а', last && /[жшчщц]$/.test(w) ? 'ем' : 'ом'][i];
}
/** «Кристиан Росси» → у Кристиана Росси, к Кристиану Росси, спросите Кристиана Росси. */
export function nameIn(p: { name: string; sex: 'm' | 'f' }, c: Case): string {
  const [first, ...rest] = p.name.split(' ');
  return [word(first, p.sex, c, false), ...rest.map((w) => word(w, p.sex, c, true))].join(' ');
}
/** Every way a name is written. */
export const nameForms = (p: { name: string; sex: 'm' | 'f' }) => [...new Set([p.name, ...(['gen', 'dat', 'acc', 'ins'] as const).map((c) => nameIn(p, c))])];

// ---- places --------------------------------------------------------------------------------------------

const STAYS = /^(кафе|бюро|такси)$/;
/** «городская больница» → в городской больнице (where), в городскую больницу (to). Only the head is declined. */
export function placeIn(name: string, c: 'where' | 'to'): string {
  if (name === 'порт') return c === 'where' ? 'в порту' : 'в порт';
  const words = name.split(' '), out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^[«\d№]/.test(w)) { out.push(...words.slice(i)); break; }
    if (/(ая|ое|ый|ий)$/.test(w)) { out.push(c === 'where' ? w.replace(/ая$/, 'ой').replace(/(ое|ый|ий)$/, 'ом') : w.replace(/ая$/, 'ую')); continue; }
    out.push(STAYS.test(w) ? w
      : c === 'to' ? w.replace(/а$/, 'у').replace(/я$/, 'ю')
      : /(ия|ие)$/.test(w) ? w.slice(0, -1) + 'и'
      : /[аяо]$/.test(w) ? w.slice(0, -1) + 'е' : w + 'е');
    out.push(...words.slice(i + 1));
    break;
  }
  return `${/(^| )(склад|рынок|автостанция|шиномонтаж)( |$)/.test(name) ? 'на' : 'в'} ${out.join(' ').replace('рыноке', 'рынке').replace('участоке', 'участке')}`;
}

// ---- the evening ---------------------------------------------------------------------------------------

/** One stay as he tells it: `at` — where he was, `went` — how he got into it («зашёл к Ольге Харт»). */
export interface Told { t0: number; t1: number; key: string; text: string; went: string; /** The same at an hour: «около 22:00 вышел с собакой». */ began?: string; acts: string[] }

/** What he did at home: done and over with. */
const DID: Record<string, [string, string]> = {
  tv: ['посмотрел телевизор', 'посмотрела телевизор'], pc: ['посидел за компьютером', 'посидела за компьютером'], read: ['почитал', 'почитала'],
  cook: ['приготовил ужин', 'приготовила ужин'], eat: ['поужинал', 'поужинала'], bath: ['принял душ', 'приняла душ'], sleep: ['лёг спать', 'легла спать'],
  phone: ['поговорил по телефону', 'поговорила по телефону'], music: ['послушал музыку', 'послушала музыку'], chores: ['повозился по хозяйству', 'повозилась по хозяйству'],
};
/** What of it he bothers to tell: `most` things, none he has told already, and that he went to bed, if he stayed there. */
function did(p: Person, acts: string[], most: number, last: boolean, told = new Set<string>()): string[] {
  let list = [...new Set(acts)].filter((x) => x !== 'sleep' && DID[x] && !told.has(x));
  if (list.length > most) list = list.filter((x) => x !== 'bath');
  list = list.slice(0, most);
  for (const x of list) told.add(x);
  return [...list, ...(last && acts[acts.length - 1] === 'sleep' ? ['sleep'] : [])].map((x) => DID[x][p.sex === 'm' ? 0 : 1]);
}
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} и ${l[l.length - 1]}` : l[0] ?? '');
const pick = <T>(p: Person, salt: number, l: T[]) => l[(Math.imul(p.id + 1, 2654435761) + salt * 7919 >>> 8) % l.length];

/** The first telling. `narrow`: he was asked about an hour or two, not the whole evening. */
export function loosely(p: Person, ev: Told[], narrow: boolean): string {
  const g = (m: string, f: string) => he(p, m, f);
  if (!ev.length) return `Не помню толком. ${g('Был', 'Была')} в городе.`;
  const was = g('был', 'была'), all = narrow ? 'всё это время' : 'весь вечер';
  const first = ev[0];
  if (ev.length === 1) {
    if (first.key !== 'home') return `${cap(first.text)}. ${cap(all)}.`;
    const l = did(p, first.acts, 2, true);
    if (first.acts.length && first.acts.every((x) => x === 'sleep')) return pick(p, 1, [`${g('Спал', 'Спала')}. Дома, где же ещё.`, `Дома ${was}, ${g('спал', 'спала')}.`]);
    return `${pick(p, 1, [`Дома ${was}, ${all}.`, `Дома. ${cap(all)} никуда не ${g('выходил', 'выходила')}.`, `Да дома я ${was}, ${all}.`])}${l.length ? ` ${cap(and(l))}.` : ''}`;
  }
  const told = new Set<string>();
  return ev.map((e, i) => {
    const last = i === ev.length - 1, l = did(p, e.acts, i ? 1 : 2, last, told);
    if (i === 0) return e.key === 'home' ? `${pick(p, 2, ['Сначала дома', 'Дома', 'Вечером дома'])} ${was}${l.length ? `: ${and(l)}` : ''}.` : `${pick(p, 2, ['Сначала', 'Сперва'])} ${was} ${e.text}.`;
    if (e.key !== 'home') return `${i === 1 || e.key === 'work' ? 'Потом' : pick(p, i, ['После этого', 'Потом ещё'])} ${e.went}.`;
    const late = last && e.t0 >= 22.5 * 3600 ? ' поздно' : '';
    const back = ev[0].key === 'home' ? g('Вернулся', 'Вернулась') : g('Пришёл', 'Пришла');
    if (l.length === 1 && e.acts.every((x) => x === 'sleep')) return `${back} домой${late}, сразу ${g('лёг', 'легла')}.`;
    return `${back} домой${late}${l.length ? `, ${and(l)}` : ''}.`;
  }).join(' ');
}

/** The second: the same stays with the hours, a quarter of an hour give or take. */
export function exactly(p: Person, ev: Told[], a: number, end: number): string {
  const g = (m: string, f: string) => he(p, m, f);
  if (!ev.length) return 'Не помню. Правда не помню.';
  const lines = ev.map((e, i) => {
    const next = ev[i + 1], from = hhmm(e.t0), to = hhmm(e.t1), open = e.t1 >= end;
    // When he left is said once: by the next stay, if that began at the same time.
    const until = !open && from !== to && (!next || hhmm(next.t0) !== to) ? to : null;
    if (i === 0) {
      if (e.t0 > a + 60) return `С ${from}${open ? '' : ` до ${to}`} ${g('был', 'была')} ${e.text}.`;
      return open ? `Всё время ${g('был', 'была')} ${e.text}.` : `До ${to} ${g('был', 'была')} ${e.text}.`;
    }
    // Out and back within the quarter: one breath.
    const quick = (x: Told, y?: Told) => !!y && x.key !== 'home' && y.key === 'home' && hhmm(x.t0) === hhmm(y.t0);
    if (quick(ev[i - 1], e) && i > 1) return '';
    if (quick(e, next)) return `Около ${from} ненадолго ${e.began ?? e.went} — и сразу домой.`;
    const went = e.key !== 'home' ? e.began ?? e.went : i % 2 ? `${g('был', 'была')} уже дома` : g('вернулся домой', 'вернулась домой');
    return `Около ${from} ${went}${until && e.key !== 'home' ? `, до ${until}` : !open && from === to ? ', недолго' : ''}.`;
  }).filter(Boolean);
  const lead = pick(p, 3, ['Сейчас вспомню…', 'Точно не скажу, но примерно так:', 'На часы я не смотрю, но примерно так:']), all = lines.join(' ');
  return `${lead} ${lead.endsWith(':') ? all[0].toLowerCase() + all.slice(1) : all}`;
}

/** Who can bear him out: those at home with him, whoever served him, the rest. */
export function vouch(p: Person, home: Person[], staff: Person[], rest: Person[]): string {
  const were = (l: Person[], m: string, f: string, n: string) => (l.length > 1 ? n : he(l[0], m, f));
  const out: string[] = [];
  if (home.length) out.push(`Дома со мной ${were(home, 'был', 'была', 'были')} ${and(home.map((q) => q.name))}.`);
  if (staff.length) out.push(`Меня ${were(staff, 'видел', 'видела', 'видели')} ${and(staff.map((q) => `${q.job!.title} ${q.name}`))}.`);
  if (rest.length) out.push(`${out.length ? 'И спросите' : 'Спросите'} ${and([...new Set(rest.map((q) => nameIn(q, 'acc')))])}.`);
  return out.join(' ') || `Никто. Я ${he(p, 'был один', 'была одна')}.`;
}

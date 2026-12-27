/**
 * A reason to kill in the words of the two people's own history: when the money was lent and for what, how long ago
 * they divorced, what the quarrel is about (past.ts, `tieOf`). It replaces the lines of MOTIVES (case.ts) that would
 * say the same of anybody; what the history has no word on is left as it is there. Draft wording.
 */
import type { Motive, MotiveText } from './case';
import { Rng } from '../core/rng';
import { calDate } from './devices';
import type { City, Person } from './gen';
import { pastOf, tieOf, type Why } from './past';
import { ENDED, FELL, LENT, back, span } from './pasttext';
import { he } from './words';

/** Money lent: how much (as written, and the number), when it was given (dd.mm) and by when it was to be back; `over`: that day is past. */
export interface Loan { sum: string; n: number; date: string; due: string; over: boolean }
export interface TieWords extends Partial<MotiveText> { loan?: Loan; ended?: string }

const first = (p: Person) => p.name.split(' ')[0];
/** What such a thing costs, in hundreds of dollars. */
const COST: Partial<Record<Why, [number, number]>> = { cards: [20, 90], rent: [10, 30], doctor: [30, 120], shop: [80, 200], car: [50, 150], repair: [20, 70], drugs: [10, 40] };
const TERMS = [120, 90, 60, 30, 14, 7];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const longDate = (day: number) => { const [d, m, y] = calDate(day, 0, true).split('.').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

/** The loan between two, the same whichever of them is asked and wherever it is written. */
export function loanOf(city: City, s: Person, V: Person, day: number, why: Why): Loan {
  const r = new Rng(`loan ${city.seed} ${Math.min(s.id, V.id)}-${Math.max(s.id, V.id)} ${day}`), gone = city.day - day;
  const n = r.int(...(COST[why] ?? [20, 80])) * 100, term = TERMS.find((x) => x < gone * 0.8) ?? 30;
  return { sum: String(n).replace(/(\d)(\d{3})$/, '$1 $2'), n, date: calDate(day), due: longDate(day + term), over: term < gone };
}

/** `home`: the victim's home in the words of the papers (case.ts). */
export function tieWords(city: City, m: Motive, s0: Person, V0: Person, home: { gen: string; pre: string; loud: string }): TieWords {
  const tie = tieOf(city, s0, V0.id), now = city.day;
  if (!tie) return {};
  const known = span(now - tie.met.day), ago = tie.turn && back(now - tie.turn.day), why = tie.turn?.why;
  if (m === 'debt' && tie.sort === 'debt' && tie.turn) {
    const loan = loanOf(city, s0, V0, tie.turn.day, why!), on = why === 'drugs' ? '' : ` ${LENT[why!]}`;
    return {
      loan,
      paper: (s) => ({ title: 'Расписка', text: `${s.name} ${he(s, 'получил', 'получила')} в долг ${loan.sum} долларов, вернуть до ${loan.due}. Подпись.${loan.over ? ' Срок прошёл.' : ''}` }),
      phone: (s, v) => `Вчера, ${first(v)} → ${s.name}: «${loan.over ? 'Срок прошёл. ' : ''}Не вернёшь до пятницы — иду к юристу».`,
      gossip: (s, v) => `${s.name} ${he(s, 'занял', 'заняла')} у ${he(v, 'него', 'неё')} ${loan.sum} долларов${on}, ${ago}, и не ${he(s, 'отдавал', 'отдавала')}. ${first(v)} ${he(v, 'злился', 'злилась')}, грозил${he(v, '', 'а')} судом.`,
      says: (_s, v) => `${he(v, 'Знакомый', 'Знакомая')}. Знаем друг друга ${known}, иногда виделись.`,
    };
  }
  if (m === 'ex' && tie.sort === 'ex' && tie.turn) {
    const year = calDate(tie.turn.day, 0, true).slice(-4);
    return {
      ended: `развод ${year} года`,
      paper: (s) => ({ title: 'Письмо адвоката', text: `${s.name} оспаривает раздел ${home.gen} после развода (${year} год). Заседание — через две недели.` }),
      gossip: (s) => `${s.name} — ${he(s, 'бывший муж', 'бывшая жена')}. Развелись ${ago}, ${ENDED[why!]}. На прошлой неделе ${he(s, 'приходил', 'приходила')}, кричали ${home.loud} — из-за ${home.gen}.`,
      says: (_s, v) => `${he(v, 'Мой бывший муж', 'Моя бывшая жена')}. Развелись ${ago}.`,
    };
  }
  if (m === 'grudge' && tie.sort === 'quarrel' && tie.turn) {
    const of = why === 'gang' ? '' : `, ${FELL[why!]}`;
    return {
      paper: (s, v) => ({ title: 'Заявление участковому', text: `${v.name}: ${s.name} угрожает, на прошлой неделе ${he(s, 'кричал', 'кричала')} ${home.loud}, ${he(s, 'обещал', 'обещала')} «устроить». Поссорились ${ago}${of}. Прошу принять меры. Ответа нет.` }),
      gossip: (s, v) => `${s.name} с ${he(v, 'ним', 'ней')} в ссоре. Началось ${ago}${of}. На днях опять сцепились — чуть до драки не дошло.`,
      says: () => `Знаем друг друга ${known}. Не ладили, да${of}. Это не преступление.`,
    };
  }
  if (m === 'jealous') {
    // The wronged one: whom he is married to, and how long it had gone on with the dead.
    const w = s0.links.map((l) => city.people[l.to]).find((q) => q && s0.links.some((l) => l.to === q.id && /^(муж|жена)$/.test(l.kind)));
    const a = w && pastOf(city, w).affairs.find((x) => x.other === V0.id);
    if (a) return { gossip: (s, v) => `У ${he(v, 'него', 'неё')} был роман: ${w.name}, ${he(w, 'муж', 'жена')} ${s.name}. Начался ${back(now - a.since)}. ${first(s)} узнал${he(s, '', 'а')}. Скандал был на весь дом.` };
  }
  return {};
}

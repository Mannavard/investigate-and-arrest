/** A person's history (past.ts) put into plain lines: for the debug card and for reading it through. Draft wording. */
import { homeAddress, type City, type Person } from './gen';
import { YEAR, owes, pastOf, trystAt, type Met, type NeedWhy, type Old, type Side, type SideKind, type Tie, type Why } from './past';
import { yearsWord } from './prosecutor';
import { cap, he } from './words';

const count = (n: number, one: string, few: string, many: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
/** How long: «3 недели», «5 месяцев», «12 лет». */
export function span(days: number): string {
  if (days < 14) return count(Math.max(1, days), 'день', 'дня', 'дней');
  if (days < 60) return count(Math.round(days / 7), 'неделя', 'недели', 'недель');
  if (days < 1.5 * YEAR) return count(Math.round(days / 30.4), 'месяц', 'месяца', 'месяцев');
  const y = Math.round(days / YEAR);
  return `${y} ${yearsWord(y)}`;
}
/** «3 недели назад»; a single one is «неделю назад». */
export const back = (days: number) => (days <= 0 ? 'сегодня' : `${span(days).replace(/^(\d*1) неделя$/, '$1 неделю').replace(/^1 (?=\D)/, '')} назад`);

const MET: Record<Met, string> = {
  kin: 'родня', love: 'познакомились', school: 'вместе учились в школе', study: 'вместе учатся', work: 'познакомились на работе', house: 'живут в одном доме',
  flat: 'делят квартиру', bar: 'познакомились в баре', dogs: 'познакомились на прогулке с собаками', street: 'познакомились на улице, в компании', business: 'открыли общее дело', people: 'познакомились через знакомых',
};
export const FELL: Partial<Record<Why, string>> = {
  noise: 'из-за шума за стеной', leak: 'из-за протечки', dog: 'из-за собаки', work: 'из-за работы', drunk: 'после пьяного разговора', gang: 'банды враждуют', affair: 'из-за романа',
  talk: 'из-за сплетни', thing: 'из-за вещи, которую взяли и не вернули', unpaid: 'из-за старых денег',
};
export const LENT: Partial<Record<Why, string>> = { cards: 'на карточный долг', rent: 'на аренду', doctor: 'на лечение', shop: 'на мастерскую', car: 'на машину', repair: 'на ремонт', drugs: 'на что, не говорит' };
export const ENDED: Partial<Record<Why, string>> = { affair: 'из-за измены', drink: 'из-за выпивки', cards: 'из-за карт', temper: 'из-за скандалов', apart: 'стали чужими' };
const SIDE: Record<SideKind, string> = { cards: 'играет в карты в задней комнате', loader: 'грузит по ночам', dishes: 'моет посуду по вечерам', cleaner: 'моет полы после закрытия', ironing: 'гладит бельё по вечерам' };
export const OLD: Record<Old['what'], string> = {
  fight: 'драка', theft: 'кража', fraud: 'мошенничество', drugs: 'наркотики', robbery: 'ограбление', murder: 'убийство', mistake: 'задержание по ошибке: искали другого',
};
export const END: Record<Old['end'], string> = { cleared: 'невиновность доказана', dropped: 'до суда не дошло', fine: 'штраф', probation: 'условный срок', term: 'срок' };
export const NEED: Record<NeedWhy, string> = {
  jobless: 'нет работы', cards: 'проигрывает в карты', debt: 'надо отдавать долг', shop: 'мастерская в кредитах', divorce: 'недавний развод', creditors: 'приходят кредиторы', habit: 'деньги уходят на наркотики', means: 'живёт не по средствам',
};

export const sideText = (city: City, s: Side) => `${SIDE[s.kind]}: ${city.buildings[s.b].name}`;

function tieText(city: City, p: Person, t: Tie & { to: number; kind: string }): string {
  const q = city.people[t.to], now = city.day, long = span(now - t.met.day), ago = back(now - t.met.day);
  const who = `${cap(t.kind)}: ${q.name}${q.gone === 'dead' ? ` (${he(q, 'умер', 'умерла')})` : ''}`;
  const met = t.met.how === 'kin' ? MET.kin : t.met.how === 'house' ? `живут в одном доме ${long}` : t.met.how === 'flat' ? `делят квартиру ${long}` : t.met.how === 'study' ? `вместе учатся ${long}` : t.met.how === 'school' ? 'вместе учились в школе' : `${MET[t.met.how]} ${ago}`;
  const turn = t.turn && back(now - t.turn.day);
  switch (t.sort) {
    case 'child': return who;
    case 'heir': return `${who}. Другой родни в районе нет`;
    case 'spouse': return `${who}. Поженились ${ago}`;
    case 'ex': return `${who}. Развелись ${turn}, ${ENDED[t.turn!.why]}`;
    case 'quarrel': return `${who}. Поссорились ${turn}, ${FELL[t.turn!.why]}; ${met}`;
    case 'debt': return owes(t.kind) ? `Должен${he(p, '', 'а')} ${LENT[t.turn!.why]}, ${he(q, 'одолжил', 'одолжила')} ${q.name} ${turn}; ${met}` : `Ждёт денег. ${who}, ${he(q, 'взял', 'взяла')} ${LENT[t.turn!.why]} ${turn}; ${met}`;
    default: return `${who}. ${cap(met)}`;
  }
}

/** His life, line by line; what is secret first. */
export function pastLines(city: City, p: Person): string[] {
  const h = pastOf(city, p), now = city.day, P = city.people, out: string[] = [];
  if (h.moved !== null) out.push(`Живёт здесь ${span(now - h.moved)}`);
  for (const a of h.affairs) {
    const at = trystAt(city, a), u = at === null ? null : city.units[at];
    const from = a.hidden.map((id) => P[id].name).join(', ');
    const state = a.until !== undefined ? `, ${a.until === now ? 'сегодня' : back(now - a.until)} всё кончилось` : `. Встречаются: ${u ? homeAddress(city, u) : 'вне района'}${from ? `. Не знает: ${from}` : a.known !== undefined ? '. Дома уже знают' : ''}`;
    out.push(`Роман: ${P[a.other].name}, начался ${back(now - a.since)}, ${MET[a.how]}${state}`);
  }
  for (const s of h.sides) out.push(`Тайком ${sideText(city, s)}. ${s.until !== undefined ? `Бросил${he(p, '', 'а')} ${back(now - s.until)}` : `Уже ${span(now - s.since)}`}`);
  for (const o of h.old) out.push(`Старое дело: ${OLD[o.what]}, ${back(now - o.day)}. ${cap(END[o.end])}`);
  if (h.need.level) out.push(`Нужны деньги (${h.need.level} из 3): ${h.need.why.map((w) => NEED[w]).join(', ')}`);
  return [...out, ...h.ties.map((t) => tieText(city, p, t))];
}

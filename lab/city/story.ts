/**
 * The city's stories: a grudge does not sit still between two people, it grows a step at a time — a debt
 * past due, then a scene at the door, then a threat in front of others. Each step happens on a day, with
 * someone near to see it, and goes into the world's log (life.ts writes it, world.ts lays it over the city).
 *
 * A murder that grows out of such a story has a history the player can rebuild from the people who saw
 * its steps; and every person has a life that can be read back from the log («Жизнь» on his card).
 */
import type { City, Person } from './gen';
import type { Motive } from './case';
import type { CaseRec, Ev } from './world';

/** How far a story can go before it is ripe: after the last step only the murder is left. */
export const ARC_STEPS = 3;

/** One step of a story: `a` is the one with the reason, `b` the one it is against. */
export type Step = Extract<Ev, { k: 'step' }>;

const he = (p: Person, m: string, f: string) => (p.sex === 'm' ? m : f);
const first = (p: Person) => p.name.split(' ')[0];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A pair's key in city.arcs: the same whichever way round. */
export const arcKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

interface ArcText {
  /** The step as the record has it: short, plain, names in full. */
  log: (a: Person, b: Person) => string;
  /** The step as one who saw it tells it: `when` is «вчера», «на днях»…; `w` is the teller. */
  told: (a: Person, b: Person, w: Person, when: string) => string;
}

/** The stories that grow, by the reason behind them. A gang feud has its own (the bulletin's fights). */
const ARCS: Partial<Record<Motive, ArcText[]>> = {
  // a owes b.
  debt: [
    {
      log: (a, b) => `Долг: ${a.name} не ${he(a, 'вернул', 'вернула')} в срок. ${b.name} напоминает.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} жаловал${he(b, 'ся', 'ась')} мне: ${first(a)} ${he(a, 'занял', 'заняла')} денег, а срок давно вышел.`,
    },
    {
      log: (a, b) => `${b.name} ${he(b, 'пришёл', 'пришла')} за деньгами. ${a.name}: денег нет. Ругались громко.`,
      told: (a, b, w, when) => `${cap(when)} ${he(w, 'слышал', 'слышала')}, как ${first(b)} ${he(b, 'требовал', 'требовала')} деньги прямо у двери. ${first(a)} ${he(a, 'кричал', 'кричала')}, что денег нет.`,
    },
    {
      log: (a, b) => `${b.name} ${he(b, 'пригрозил', 'пригрозила')} судом. ${a.name} — последний срок.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} при мне ${he(b, 'сказал', 'сказала')}: не будет денег — будет суд. ${first(a)} ${he(a, 'ушёл', 'ушла')}, хлопнув дверью.`,
    },
  ],
  ex: [
    {
      log: (a, b) => `${a.name} и ${b.name} делят жильё после развода.`,
      told: (a, b, _w, when) => `${cap(when)} опять было слышно: ${first(a)} и ${first(b)} всё делят жильё после развода. Звонки, крик в трубку.`,
    },
    {
      log: (a, b) => `${a.name} ${he(a, 'пришёл', 'пришла')} к ${he(b, 'бывшему мужу', 'бывшей жене')}. Скандал.`,
      told: (a, b, w, when) => `${cap(when)} ${first(a)} ${he(a, 'приходил', 'приходила')} к ${he(b, 'бывшему мужу', 'бывшей жене')}. Кричали так, что ${he(w, 'я вышел', 'я вышла')} посмотреть.`,
    },
    {
      log: (a) => `${a.name}: письмо адвоката, раздел жилья — в суде.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} ${he(a, 'сказал', 'сказала')} при мне: «Своё я заберу. Так или иначе». Это про ${he(b, 'бывшего', 'бывшую')}.`,
    },
  ],
  grudge: [
    {
      log: (a, b) => `${a.name} и ${b.name} сцепились на людях.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} и ${first(b)} сцепились — при мне. Еле разняли.`,
    },
    {
      log: (a, b) => `${b.name} ${he(b, 'подал', 'подала')} заявление участковому: ${a.name} угрожает.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} ${he(b, 'ходил', 'ходила')} к участковому. Сказал${he(b, '', 'а')} мне: ${first(a)} угрожает.`,
    },
    {
      log: (a) => `${a.name} при свидетелях ${he(a, 'обещал', 'обещала')} «разобраться».`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} ${he(a, 'сказал', 'сказала')} при мне: «Я с ${he(b, 'ним', 'ней')} ещё разберусь». Не шутил${he(a, '', 'а')}.`,
    },
  ],
  work: [
    {
      log: (a, b) => `На работе: ${b.name} ${he(b, 'написал', 'написала')} докладную. Отвечать — ${a.name}.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} ${he(b, 'написал', 'написала')} докладную начальству. Отвечать — ${first(a)}.`,
    },
    {
      log: (a, b) => `${a.name} и ${b.name} поругались при всех на работе.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} и ${first(b)} поругались на работе, при всех. ${first(a)} ${he(a, 'был', 'была')} вне себя.`,
    },
    {
      log: (a) => `${a.name}: предупреждение об увольнении.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} ${he(a, 'получил', 'получила')} предупреждение. ${he(a, 'Говорил', 'Говорила')}, что это всё ${first(b)}.`,
    },
  ],
  // a is the wronged spouse, b the lover.
  jealous: [
    {
      log: (a, b) => `${a.name} узнал${he(a, '', 'а')} о романе. ${b.name} — с ${he(a, 'его женой', 'её мужем')}.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} всё узнал${he(a, '', 'а')} — про ${first(b)} и ${he(a, 'свою жену', 'своего мужа')}. Весь дом слышал.`,
    },
    {
      log: (a, b) => `У подъезда: ${a.name} и ${b.name}. Крик, едва не драка.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} ждал${he(a, '', 'а')} ${first(b)} у подъезда. Чуть не подрались.`,
    },
    {
      log: (_a, b) => `${b.name}: записка без подписи — «Держись подальше от моей семьи».`,
      told: (_a, b, _w, when) => `${cap(when)} ${first(b)} показывал${he(b, '', 'а')} мне записку: «Держись подальше от моей семьи». Без подписи.`,
    },
  ],
  // a is the niece or nephew, b the aunt or uncle.
  heir: [
    {
      log: (a, b) => `${a.name} ${he(a, 'просил', 'просила')} денег. ${b.name} ${he(b, 'отказал', 'отказала')}.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} опять ${he(a, 'приходил', 'приходила')} просить денег. ${first(b)} ${he(b, 'отказал', 'отказала')}.`,
    },
    {
      log: (a) => `${a.name}: долги, у двери ${he(a, 'его', 'её')} ждут кредиторы.`,
      told: (a, _b, _w, when) => `${cap(when)} к ${first(a)} приходили двое, про долги. ${cap(he(a, 'он', 'она'))} прятал${he(a, 'ся', 'ась')}.`,
    },
    {
      log: (a, b) => `${b.name} грозится переписать завещание. ${a.name} знает.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} ${he(b, 'сказал', 'сказала')}: перепишу завещание. ${first(a)} это слышал${he(a, '', 'а')}.`,
    },
  ],
  partner: [
    {
      log: (a, b) => `Мастерская в долгах. ${a.name} и ${b.name} ругаются.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(a)} и ${first(b)} ругались в мастерской: банк, долги.`,
    },
    {
      log: (_a, b) => `${b.name} хочет выйти из дела и забрать долю.`,
      told: (a, b, _w, when) => `${cap(when)} ${first(b)} ${he(b, 'сказал', 'сказала')}, что выходит из дела. ${first(a)} ${he(a, 'побелел', 'побелела')}.`,
    },
    {
      log: () => `Мастерская: последнее письмо из банка.`,
      told: (a, _b, _w, when) => `${cap(when)} ${first(a)} ${he(a, 'ходил', 'ходила')} сам${he(a, '', 'а')} не ${he(a, 'свой', 'своя')}: банк прислал последнее письмо.`,
    },
  ],
};

export const arcGrows = (m: Motive) => !!ARCS[m];
export const stepLog = (city: City, s: Step) => ARCS[s.m]![s.i].log(city.people[s.a], city.people[s.b]);

/** How far back a step was, in the words people use. */
export function ago(now: number, day: number): string {
  const d = now - day;
  if (d <= 0) return 'сегодня';
  if (d === 1) return 'вчера';
  if (d === 2) return 'позавчера';
  if (d <= 6) return 'на днях';
  if (d <= 13) return 'на прошлой неделе';
  return 'как-то раз';
}

/** What `w`, who saw it, says of a step. */
export const stepTold = (city: City, s: Step, w: Person, now: number) => ARCS[s.m]![s.i].told(city.people[s.a], city.people[s.b], w, ago(now, s.day));

/** The steps of the story between two people, oldest first. */
export const stepsBetween = (city: City, x: number, y: number) => city.steps.filter((s) => (s.a === x && s.b === y) || (s.a === y && s.b === x));

// ---- a life, read back -----------------------------------------------------------------------------

export interface LifeLine { day: number; text: string; private: boolean }

const CHARGED = /ссор|долг|должни|любовни|бывш|компаньон/;

/**
 * What happened to p since the city began, oldest first: from the log. `private` marks what only those
 * close to him know (a quarrel, a loan, an affair, a story's steps); the rest is in some record — a job,
 * a move, a hospital, a jail, a divorce, a case.
 */
export function lifeOf(city: City, events: Ev[], cases: CaseRec[], p: Person): LifeLine[] {
  const P = city.people;
  const out: LifeLine[] = [];
  const was = new Map<number, string>();
  const name = (id: number) => P[id]?.name ?? '—';
  for (const e of events) {
    if (e.day >= city.day) continue;
    if (e.k === 'tie' && (e.a === p.id || e.b === p.id)) {
      const other = e.a === p.id ? e.b : e.a;
      const now = e.a === p.id ? e.ab : e.ba;
      const before = was.get(other) ?? '';
      was.set(other, now);
      let text = '';
      let priv = true;
      if (now === 'в ссоре') text = `в ссоре: ${name(other)}`;
      else if (/^дал(а)? в долг$/.test(now)) text = `${he(p, 'занял', 'заняла')} денег: ${name(other)}`;
      else if (/^должни/.test(now)) text = `${he(p, 'дал', 'дала')} в долг: ${name(other)}`;
      else if (/любовни/.test(now)) text = `роман: ${name(other)}`;
      else if (/бывш/.test(now)) { text = `развод: ${name(other)}`; priv = false; }
      else if (/ссор/.test(before)) text = `${he(p, 'помирился', 'помирилась')}: ${name(other)}`;
      else if (/долг|должни/.test(before)) text = `долг закрыт: ${name(other)}`;
      else if (CHARGED.test(before)) text = `${now}: ${name(other)}`;
      if (text) out.push({ day: e.day, text, private: priv });
    } else if (e.k === 'step' && (e.a === p.id || e.b === p.id)) {
      out.push({ day: e.day, text: stepLog(city, e), private: true });
    } else if ('p' in e && e.p === p.id) {
      if (e.k === 'job') out.push({ day: e.day, text: e.job ? `новая работа: ${e.job.title}, ${e.job.where}` : he(p, 'уволен', 'уволена'), private: false });
      else if (e.k === 'move') out.push({ day: e.day, text: `${he(p, 'переехал', 'переехала')}`, private: false });
      else if (e.k === 'hurt') out.push({ day: e.day, text: 'в больнице после драки', private: false });
      else if (e.k === 'jail') out.push({ day: e.day, text: he(p, 'арестован', 'арестована'), private: false });
      else if (e.k === 'free') out.push({ day: e.day, text: `${he(p, 'вышел', 'вышла')} из тюрьмы`, private: false });
      else if (e.k === 'dead') out.push({ day: e.day, text: e.why === 'murder' ? he(p, 'убит', 'убита') : he(p, 'умер', 'умерла'), private: false });
    }
  }
  for (const c of cases) {
    if (c.day >= city.day) continue;
    if (c.killer === p.id && c.verdict === 'guilty') out.push({ day: c.day, text: `${he(p, 'осуждён', 'осуждена')} за убийство: ${name(c.victim)}`, private: false });
  }
  return out.sort((a, b) => a.day - b.day);
}

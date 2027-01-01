/**
 * The interrogation, its rules and words (the room and the talk: ending.ts). Two measures: the guard he keeps up and
 * the patience he has left. He is asked, and his answers are his word on record; a piece of evidence laid against the
 * very words it breaks is a lie caught and takes the guard down; laid down before he has said a thing, it only gives
 * him time for a story. The guard gone — the killer tells it, the innocent does not; the patience gone — a lawyer.
 *
 * Two sit across from him, the detective and Gus, and what is said is either pressure or calm, each with its speaker.
 * After pressure from one a quiet word from the other counts for more; from the same man it is not believed, so alone
 * it is harder. Who he is decides the rest: how much guard he has, and what gets to him at all. No move is marked as
 * the strong one: it is seen by how he behaves (`manner`).
 */
import type { Case, Motive, Note } from './case';
import type { Person } from './gen';
import { WEAPON } from './hand';
import { nameIn } from './speech';
import { sledWord } from './sledge';
import { placeOfIt } from './street';
import { cap, he } from './words';
import type { Hid } from './truth';
import { inWear } from './wear';

/** soft — gives in to a raised voice; hot — flares up and lets it slip; sly — counts; cold — nothing but proof; gang — silent. */
export type Kind = 'soft' | 'hot' | 'sly' | 'cold' | 'gang';
/** `sled`: only where she was taken away on one (sledge.ts). */
export type Topic = 'where' | 'flat' | 'tie' | 'dress' | 'sled';
export type Who = 'me' | 'gus';
export type Side = 'bad' | 'good';
/** `own`: a gangster's own people; `key`: a deal for the sly, the pride of the cold. */
export type Move = 'shout' | 'logic' | 'bluff' | 'own' | 'kind' | 'water' | 'key';
/** `bad`: who presses. `alone`: Gus only sits there, or is not there at all. `heat`: who has pressed just now. */
export interface Duo { bad: Who; alone: boolean; done: Move[]; heat: Who | null; presses: number }
/** confess — the killer's own; false — an innocent broken by shouting; firm — an innocent who stands by his word. */
export type End = 'confess' | 'false' | 'firm' | 'lawyer';
export interface AskState { guard: number; patience: number; said: Topic[]; caught: Topic[]; spoilt: Topic[]; used: number[]; duo: Duo; end: End | null }

export const TOPICS: Topic[] = ['where', 'flat', 'tie', 'dress'];
/** What there is to ask him of in this case. */
export const topicsOf = (c: Ctx): Topic[] => (c.sled ? [TOPICS[0], 'sled', ...TOPICS.slice(1)] : TOPICS);
const HOT: Motive[] = ['ex', 'jealous', 'grudge', 'work'], SLY: Motive[] = ['heir', 'partner', 'debt'];

export function kindOf(p: Person, motive?: string): Kind {
  const t = p.traits;
  if (p.gang !== undefined) return 'gang';
  if (motive === 'stranger' || (t.nerve > 0.9 && t.temper < 0.5)) return 'cold';
  if (t.temper > 0.56) return 'hot';
  if (t.nerve < 0.4) return 'soft';
  if (HOT.includes(motive as Motive) && t.temper > 0.4) return 'hot';
  if (SLY.includes(motive as Motive) && t.greed > 0.48) return 'sly';
  if (t.nerve > 0.75) return 'cold';
  return 'soft';
}
const motiveIn = (k: Case, p: Person) => k.suspects.find((s) => s.p === p)?.motive;
export const kindIn = (k: Case, p: Person): Kind => kindOf(p, p === k.killer && k.stranger ? (k.loot ? 'robbery' : 'stranger') : motiveIn(k, p));

export const FULL: Record<Kind, { guard: number; patience: number }> = {
  soft: { guard: 7, patience: 5 }, hot: { guard: 7, patience: 5 }, sly: { guard: 6, patience: 5 }, cold: { guard: 8, patience: 7 }, gang: { guard: 8, patience: 4 },
};
export const newDuo = (bad: Who, alone = false): Duo => ({ bad, alone, done: [], heat: null, presses: 0 });
/** Alone until it is settled who presses. */
export const newAsk = (kind: Kind): AskState => ({ ...FULL[kind], said: [], caught: [], spoilt: [], used: [], duo: newDuo('me', true), end: null });
/** From a save made when he was questioned by one, in five tones: it goes on the same way. */
export function reopen(s: AskState & { ways?: string[] }, kind: Kind): AskState {
  if (s.duo) return s;
  const { ways = [], ...rest } = s, was: Record<string, Move> = { warm: 'kind', logic: 'logic', hard: 'shout', bluff: 'bluff', key: kind === 'gang' ? 'own' : 'key' };
  const done = ways.map((w) => was[w]);
  // A single shout was enough then to make an innocent sign.
  return { ...rest, duo: { ...newDuo('me', true), done, presses: ways.includes('hard') ? 3 : done.filter((m) => sideOf(m) === 'bad').length } };
}

/** What the detective sees as he sits down across from him: how to go about it, for whoever looks. */
export const LOOKS: Record<Kind, (p: Person) => string> = {
  soft: (p) => `Руки дрожат. ${he(p, 'Он', 'Она')} то и дело смотрит на дверь.`,
  hot: (p) => `${he(p, 'Он', 'Она')} сидит на краю стула и стучит пальцами по столу. Заводится с полуслова.`,
  sly: (p) => `${he(p, 'Он', 'Она')} придвигает стул и ждёт. Взвешивает каждое слово, прежде чем сказать.`,
  cold: (p) => `${he(p, 'Он', 'Она')} сидит прямо, руки на столе. Дышит ровно, как в очереди к врачу.`,
  gang: (p) => `${he(p, 'Он откинулся', 'Она откинулась')} на спинку и смотрит мимо вас. В такой комнате ${he(p, 'он', 'она')} не впервые.`,
};
export const HELLO: Record<Kind, string> = {
  soft: 'Это какая-то ошибка. Можно мне домой?', hot: 'Ну? Долго мне тут сидеть?!', sly: 'Спрашивайте. Помогу, чем смогу. В разумных пределах.',
  cold: 'Здравствуйте. Спрашивайте.', gang: 'Мне сказать нечего.',
};
/** How his kind takes a blow; put before what he says to it. */
const HIT: Record<Kind, string> = { soft: 'Господи…', hot: 'Да что вы прицепились!', sly: 'Хорошо. Давайте точнее.', cold: 'Внимательно работаете.', gang: 'И что с того.' };
const MISS: Record<Kind, string> = {
  soft: 'Я не понимаю… При чём тут это?', hot: 'И как одно мешает другому? Вы сами-то себя слышите?!', sly: 'Одно другому не противоречит, детектив. Перечитайте.',
  cold: 'Нет. Это не о том.', gang: 'Мимо.',
};
const NOTHING: Record<Kind, string> = {
  soft: 'Я ничего об этом не знаю.', hot: 'И что? Я тут при чём?!', sly: 'Интересно. Но ко мне это не относится.', cold: 'Вижу. И какой у вас вопрос?', gang: 'Красивая бумажка.',
};
export const miss = (kind: Kind) => MISS[kind];
export const nothing = (kind: Kind) => NOTHING[kind];
export const LAWYER: Record<Kind, string> = {
  soft: 'Я больше не могу. Позовите адвоката. Пожалуйста.', hot: 'Всё! Хватит! Адвоката сюда!', sly: 'На этом остановимся. Дальше через адвоката.', cold: 'Мне стало скучно. Адвоката, пожалуйста.', gang: 'Адвокат внизу ждёт. Зовите.',
};

// ---- what he is asked ----------------------------------------------------------------------------------

/**
 * `evening`: his evening as he tells it; `home`: all of it at home; `visited`: his prints are in the flat from another day.
 * `hid`: what an innocent keeps back (truth.ts); `excused`: what he has owned to already, in the street.
 */
export interface Ctx { /** Where he left the one he hid (hidden.ts). */ grove?: string; k: Case; p: Person; evening: string; span: string; home: boolean; visited: boolean; hid?: Hid; excused?: { where: boolean; flat: boolean }; /** What he says of having a sled; `owned`: he has had to own to it. */ sled?: { has: string; owned: boolean; kind: Kind; tells: (n: Note) => boolean } }
/** Asked; said; the same as a line of the record; what he says when it is broken, or when he saw the proof in time. */
export interface Word { ask: string; say: string; claim: string; caught: string; early: string }

export function word(c: Ctx, t: Topic): Word {
  const { k, p } = c, V = k.victim, guilty = p === k.killer, a = he(p, '', 'а');
  const Vgen = nameIn(V, 'gen'), Vins = nameIn(V, 'ins'), was = he(p, 'был', 'была');
  if (t === 'sled') return sledWord(c);
  if (t === 'where' && c.hid?.where) return {
    ask: `Где вы были ${c.span}?`, say: c.hid.more ? `${c.evening} ${c.hid.more}` : c.evening, claim: c.hid.more ?? (c.home ? `В тот вечер не выходил${a} из дома` : `Рассказал${a}, где ${was} в тот вечер`),
    caught: c.hid.where, early: c.hid.where,
  };
  if (t === 'where' && c.excused?.where) return { ask: `Где вы были ${c.span}?`, say: c.evening, claim: `Выходил${a} только пройтись`, caught: `Ну, проходил${a} я мимо. И что? Я ни к кому не заходил${a}.`, early: `Я же говорю, выходил${a} пройтись.` };
  if (t === 'where') return {
    ask: `Где вы были ${c.span}?`, say: c.evening, claim: c.home ? `В тот вечер не выходил${a} из дома` : `Рассказал${a}, где ${was} в тот вечер`,
    caught: `Ну, выходил${a}. Ненадолго. Забыл${a} сказать, вот и всё.`, early: `Выходил${a} пройтись. Это теперь запрещено?`,
  };
  if (t === 'dress') return guilty || c.home
    ? { ask: 'В чём вы были в тот вечер?', say: `В домашнем. Я же никуда не ${he(p, 'собирался', 'собиралась')}.`, claim: `Весь вечер ${was} в домашнем`,
      caught: 'Одежда как одежда. Таких в городе сотня.', early: `Да, это моё. Я в этом каждый день хожу.` }
    : { ask: 'В чём вы были в тот вечер?', say: `Как обычно: ${p.coatName}. А что?`, claim: `${cap(was)} как обычно: ${p.coatName}`, caught: '', early: 'Да, это моё. И что?' };
  if (t === 'flat' && k.street) {
    const at = placeOfIt(k), ask = `Вы бываете ${at}?`;
    return guilty
      ? { ask, say: 'Я туда не хожу. Не мой район.', claim: `Не бывает ${at}`, caught: `Ну, проходил${a} я там. Мимо. По улице ходить можно всем.`, early: 'Мимо, может, и ходил' + a + '. Это же улица.' }
      : { ask, say: 'Нет. Это не наш район, там нас не любят.', claim: `Не бывает ${at}`, caught: '', early: 'Я же говорю: не наш район.' };
  }
  if (t === 'flat' && k.lost?.held) {
    const dead = !!k.lost.dead, ask = `Когда вы в последний раз видели ${nameIn(V, 'acc')}?`;
    return { ask, say: `Недели две назад. ${he(V, 'Он мне должен', 'Она мне должна')}, вот и прячется.`, claim: `Две недели не ${he(p, 'видел', 'видела')} ${nameIn(V, 'acc')}`, caught: guilty ? dead ? `Я не хотел${a}… ${he(V, 'Он кричал', 'Она кричала')}. На весь дом ${he(V, 'кричал', 'кричала')}!` : `Я ${he(V, 'его', 'её')} пальцем не тронул${a}! Я еду ${he(p, 'носил', 'носила')}. Горячую!` : '', early: `Я же говорю: недели две назад.` };
  }
  if (t === 'flat' && k.lost) {
    const ask = `Когда ${V.name} ${he(V, 'был', 'была')} у вас в последний раз?`;
    return { ask, say: `${cap(he(V, 'он заходил', 'она заходила'))} позавчера, я же говорил${a}. Поговорили, и ${he(V, 'он ушёл', 'она ушла')}. На своих ногах.`, claim: `${he(V, 'Он ушёл', 'Она ушла')} от меня ${he(V, 'живым', 'живой')}`, caught: guilty ? `Вы… вы пол вскрывали? Там… ${he(V, 'он упал', 'она упала')}. ${he(V, 'Сам', 'Сама')}!` : '', early: `Я же говорю: ${he(V, 'он ушёл', 'она ушла')}.` };
  }
  if (t === 'flat') {
    const ask = `Когда вы в последний раз были дома у ${Vgen}?`;
    if (c.hid?.flat && k.secrets?.some((s) => s.kind === 'visited' && s.p === p)) return { ask, say: he(p, 'Никогда там не был.', 'Никогда там не была.'), claim: `Никогда не ${was} у ${Vgen}`, caught: c.hid.flat, early: c.hid.flat };
    if (c.excused?.flat) return { ask, say: `Заходил${a} на днях, на минуту. Какой был день, не помню.`, claim: `Заходил${a} к ${nameIn(V, 'dat')}, но в другой день`,
      caught: c.hid?.flat ?? `Да, я заходил${a}. Мы поговорили, и я ${he(p, 'ушёл', 'ушла')}. ${he(V, 'Он был жив', 'Она была жива')}!`, early: c.hid?.flat ?? `Я же говорю, заходил${a} на днях.` };
    const mine = !guilty && k.secrets?.find((s) => s.p === p);
    // His secret is out: he says it as it was.
    if (mine && !c.hid && (mine.kind === 'visited' || mine.kind === 'found')) return { ask, say: mine.kind === 'found' ? `В тот самый вечер. Я уже всё рассказал${a}.` : `За несколько дней до этого. Я уже рассказал${a}.`, claim: `Заходил${a} к ${nameIn(V, 'dat')}, но ${he(V, 'его', 'её')} не трогал${a}`, caught: '', early: `Я же всё рассказал${a}.` };
    if (c.visited && !guilty && !c.hid?.flat) return { ask, say: 'На той неделе. Минут на десять.', claim: `Заходил${a} к ${nameIn(V, 'dat')} на той неделе`, caught: '', early: `Я же говорю, заходил${a} на той неделе.` };
    const knew = motiveIn(k, p) || p.links.some((l) => l.to === V.id);
    return {
      ask, say: knew ? 'Давно. Месяца три назад, а то и больше.' : 'Никогда. Я даже не знаю, где это.', claim: knew ? `Три месяца не ${was} у ${Vgen}` : `Никогда не ${was} у ${Vgen}`,
      caught: c.hid?.flat ?? (k.loot ? 'Там никого не должно было быть…' : k.stranger ? `${he(p, 'Ошибся', 'Ошиблась')} дверью. Бывает.` : `Да, я заходил${a}. Мы поговорили, и я ${he(p, 'ушёл', 'ушла')}. ${he(V, 'Он был жив', 'Она была жива')}!`),
      early: c.hid?.flat ?? (knew ? `Так я там бывал${a}. Конечно, что-то осталось.` : `Может, и заходил${a} когда-то. Не помню.`),
    };
  }
  const m = motiveIn(k, p), ask = `Что у вас было с ${Vins}?`;
  if (!m) return p.links.some((l) => l.to === V.id)
    ? { ask, say: 'Ничего плохого. Здоровались, иногда болтали.', claim: `С ${Vins} не ${he(p, 'ссорился', 'ссорилась')}`, caught: '', early: 'И что это доказывает?' }
    : { ask, say: `Ничего. Я ${he(V, 'его', 'её')} не знаю.`, claim: `С ${Vins} не ${he(p, 'знаком', 'знакома')}`, caught: '', early: 'И что это доказывает?' };
  const T: Record<Motive, [say: string, claim: string, caught: string, early: string]> = {
    debt: [`Виделись иногда. Денежных дел у нас не было.`, `Денежных дел с ${Vins} не было`, `Ладно, я брал${a} в долг. Я бы отдал${a}! Мне нужен был месяц.`, `Да, я ${he(p, 'должен', 'должна')}. Полгорода кому-то должно.`],
    work: ['Работали вместе. Всё было нормально.', 'На работе всё было нормально', `Меня из-за ${he(V, 'него', 'неё')} выкидывали на улицу. Вам бы понравилось?`, `Да, была докладная. Я с этим уже ${he(p, 'разобрался', 'разобралась')}.`],
    ex: ['Развелись мирно. Делить нам нечего.', 'Развелись мирно, делить нечего', `Нечего делить… ${he(V, 'Он забирал', 'Она забирала')} у меня последнее!`, 'Да, мы судились. Все судятся.'],
    heir: [`Родня. Денег я не просил${a}.`, `Денег у ${Vgen} не просил${a}`, `Просил${a}. ${he(V, 'Он отказал', 'Она отказала')}. ${he(V, 'Ему', 'Ей')} было всё равно, что со мной будет.`, `Да, я в завещании. Меня туда вписали, а не я сам${a}.`],
    partner: ['Общее дело. Спорить нам не о чем.', 'В общем деле не спорили', `Мастерская тонула, а ${he(V, 'он решил', 'она решила')} выйти. Что мне было делать?`, 'Кредит просрочен. Такое бывает в любом деле.'],
    grudge: ['Не дружили. Но чтобы угрожать, такого не было.', `Никогда не угрожал${a}`, `Сказал${a} сгоряча. Довели меня!`, `Поругались, да. С кем не бывает.`],
    jealous: [`Почти не знакомы. Общих дел нет.`, `С ${Vins} почти не ${he(p, 'знаком', 'знакома')}`, `${he(V, 'Он влез', 'Она влезла')} в мою семью! Вы бы что сделали?`, 'Это моё личное дело. И убийство тут ни при чём.'],
    gang: [`Имя слышал${a}. Лично не встречались.`, `С ${Vins} лично не ${he(p, 'встречался', 'встречалась')}`, `Встречались. Поговорили. Поняли друг друга не до конца.`, 'Район маленький. Все со всеми знакомы.'],
  };
  // Here it was the dead one who owed.
  if (k.lost) Object.assign(T, {
    debt: [`${he(V, 'Он мне должен', 'Она мне должна')}. Я не торопил${a}. Отдаст, когда сможет.`, 'С долгом не торопил' + a, `Я полгода ждал${a}! Полгода! А ${he(V, 'он', 'она')} мне про плохие времена.`, `Да, писал${a} записку. Свои деньги просить не стыдно.`],
    grudge: ['Поругались, да. Давно прошло.', 'Ссора давно прошла', `Ничего не прошло! ${he(V, 'Он', 'Она')} мне жизнь портил${he(V, '', 'а')}!`, `Записку написал${a} сгоряча. С кем не бывает.`],
  });
  const [say, claim, caught, early] = T[m];
  return { ask, say, claim, caught, early };
}
export const caughtLine = (c: Ctx, t: Topic, kind: Kind) => `${HIT[kind]} ${word(c, t).caught}`;

/** Which of his words a note breaks. Those of an innocent are true, all but the quarrel he would rather not speak of, and what he hides (truth.ts). */
export function breaks(n: Note, c: Ctx): Topic[] {
  const { p, k } = c, has = (cat: string) => n.tags.some((t) => t.cat === cat && t.about === p.id), out: Topic[] = [];
  if (has('motive') && motiveIn(k, p)) out.push('tie');
  if (p !== k.killer) return [...out, ...(c.hid?.breaks(n) ?? [])];
  if (c.sled?.tells(n)) out.push('sled');
  // He was at home when it was done, and the other came to him: only what is on the cameras has him out.
  if (k.lost?.held && !k.lost.dead) { if (n.key === `cam:${p.id}` && has('opp')) out.push('where', 'dress'); if (/^lab:wallet/.test(n.key) || /^talk:\d+:held:/.test(n.key)) out.push('flat'); return out; }
  if (k.lost) { if (n.key === `cam:${p.id}` && has('opp')) out.push('where', 'dress'); if (/^lab:(stain|wallet|sledge)/.test(n.key) || has('phys')) out.push('flat'); return out; }
  if (has('opp')) { out.push('where'); if (n.text.includes(p.coatName) || n.text.includes(inWear(p))) out.push('dress'); }
  // A thing out of her flat: he was in it.
  if (k.loot && (n.key.startsWith('lab:loot') || (has('motive') && n.key.includes(':sale')))) { out.push('flat'); if (n.key.includes(':sale')) out.push('where'); return out; }
  if (has('phys')) { out.push('flat'); if (n.key.startsWith('lab:coat')) out.push('dress'); }
  return out;
}

/** His own words are no news to him: not laid on the table. */
const own = (n: Note, p: Person) => n.kind === 'talk' && Number(n.key.split(':')[1]) === p.id;
/** What can be laid before him: all that names him, and all that shows someone unnamed — the player judges if it is he. */
export function table(notes: Note[], p: Person, c?: Ctx): Note[] {
  const named = (n: Note) => !!n.who?.includes(p.id) || n.tags.some((t) => t.cat === 'motive' && t.about === p.id);
  const open = (n: Note) => n.kind === 'cam' || n.tags.some((t) => t.cat === 'opp') || (n.kind === 'lab' && n.key.split(':').length === 2);
  // Whom somebody went to, or whom he covers for: that names another, but it is about his own words.
  const his = (n: Note) => !!c?.hid?.breaks(n).length || !!c?.sled?.tells(n) || (n.key.startsWith('search:') && n.text.includes('кошелёк'));
  return notes.filter((n) => !own(n, p) && ((his(n) && (named(n) || !n.key.startsWith('search:'))) || ((!/^(warrant|search|look|late|list|roll|confess)/.test(n.key) || n.tags.length > 0) && (named(n) || (!n.who?.length && open(n))))))
    .sort((a, b) => Number(named(b)) - Number(named(a)) || b.t - a.t);
}

export function answer(s: AskState, t: Topic) { if (!s.said.includes(t)) s.said.push(t); }
/** Laid against his words: true — a lie caught. */
export function against(s: AskState, n: Note, t: Topic, c: Ctx): boolean {
  if (!breaks(n, c).includes(t) || s.caught.includes(t) || s.spoilt.includes(t)) { lose(s, 2); return false; }
  s.used.push(n.id);
  s.caught.push(t);
  s.guard = Math.max(0, s.guard - 2);
  return true;
}
/** Only shown: what he has not spoken of yet he explains away, and it is no lie any more. */
export function show(s: AskState, n: Note, c: Ctx): Topic | null {
  s.used.push(n.id);
  const t = breaks(n, c).find((x) => !s.said.includes(x)) ?? null;
  if (t) { s.said.push(t); s.spoilt.push(t); }
  return t;
}
function lose(s: AskState, n: number) { s.patience = Math.max(0, s.patience - n); if (!s.patience) s.end = 'lawyer'; }

// ---- what is said to him, and by whom -----------------------------------------------------------------

export const speaker = (d: Duo, side: Side): Who => (d.alone ? 'me' : side === 'bad' ? d.bad : d.bad === 'me' ? 'gus' : 'me');

export const movesOf = (kind: Kind, side: Side): Move[] => side === 'bad'
  ? (kind === 'gang' ? ['shout', 'logic', 'bluff', 'own'] : ['shout', 'logic', 'bluff'])
  : (kind === 'sly' || kind === 'cold' ? ['kind', 'water', 'key'] : ['kind', 'water']);
export const sideOf = (m: Move): Side => (m === 'kind' || m === 'water' || m === 'key' ? 'good' : 'bad');

/** What a move takes off his guard by itself. */
export function force(kind: Kind, m: Move, lies: number): number {
  const easy = kind === 'soft' || kind === 'hot', proven = lies >= 2;
  switch (m) {
    case 'shout': return easy ? 2 : 0;
    case 'logic': return kind === 'soft' ? 1 : kind === 'hot' ? Math.min(1, lies) : kind === 'sly' ? Math.min(2, lies) : proven ? 1 : 0;
    case 'bluff': return kind === 'soft' ? 2 : kind === 'hot' ? 1 : 0;
    case 'own': return proven ? 2 : 0;
    case 'kind': return easy ? 1 : 0;
    case 'water': return 0;
    case 'key': return kind === 'sly' ? (lies ? 2 : 0) : proven ? 2 : 0;
  }
}
/** Does he look for the kinder of the two when the other presses? */
export const sways = (kind: Kind, lies: number) => kind === 'soft' || kind === 'hot' || (kind === 'sly' && lies > 0);

/** `swing`: it told because the other had pressed just before; `doubt`: the one who shouted is now kind, and is not believed. */
export interface Result { hit: number; swing: boolean; doubt: boolean; bad: boolean }
export function make(s: AskState, kind: Kind, m: Move): Result {
  const d = s.duo, side = sideOf(m), who = speaker(d, side), lies = s.caught.length, max = FULL[kind].patience;
  const swing = side === 'good' && !!d.heat && d.heat !== who && sways(kind, lies);
  const doubt = side === 'good' && d.heat === who && m !== 'key';
  let hit = doubt ? 0 : force(kind, m, lies) + (swing ? 1 : 0);
  if (m === 'shout' && hit && who === 'gus') hit++;
  const bad = !hit && !doubt && m !== 'water';
  d.done.push(m);
  if (side === 'bad') d.presses++;
  d.heat = side === 'bad' ? who : null;
  s.guard = Math.max(0, s.guard - hit);
  let p = bad ? -2 : 0;
  if (!bad && m === 'shout') p = who === 'gus' ? -2 : -1;
  if (!bad && !doubt && (m === 'kind' || m === 'water')) p = (m === 'water' ? 2 : 1) + (who === 'gus' ? 1 : 0);
  s.patience = Math.max(0, Math.min(max, s.patience + p));
  if (!s.patience) s.end = 'lawyer';
  return { hit, swing, doubt, bad };
}

/** His hands, his eyes: the only sign of what gets to him. */
export function manner(s: AskState, kind: Kind, p: Person): string {
  const He = he(p, 'Он', 'Она'), lies = s.caught.length, a = he(p, '', 'а'), d = s.duo;
  if (!s.guard) return `${He} больше не спорит. Теперь можно спросить, как всё было.`;
  if (s.patience <= 1) return `${He} косится на телефон. Ещё немного, и попросит адвоката.`;
  // Nobody kinder is by, and he who has just pressed is not believed.
  if (d.heat && d.alone && (kind === 'soft' || kind === 'hot')) return kind === 'soft' ? `${He} ${he(p, 'вжался', 'вжалась')} в стул и молчит. Доброму слову от вас сейчас не поверит.`
    : `${He} красн${he(p, 'ый', 'ая')} от злости. Доброе слово от вас сейчас только разозлит.`;
  if (d.heat) return {
    soft: `${He} ${he(p, 'вжался', 'вжалась')} в стул и ищет глазами того, кто помягче.`, hot: `${He} красн${he(p, 'ый', 'ая')} от злости. Если дать остыть, скажет лишнее.`,
    sly: lies ? `Улыбка пропала. ${He} ${d.alone ? 'прикидывает, стоит ли договариваться' : 'смотрит, с кем из вас можно договориться'}.` : `${He} поправляет рукав. На крик ${he(p, 'ему', 'ей')} всё равно.`,
    cold: `${He} даже не моргнул${a}. Крик проходит мимо.`, gang: `${He} зевает. Кричали на ${he(p, 'него', 'неё')} и громче.`,
  }[kind];
  const low = s.guard <= FULL[kind].guard / 2;
  return {
    soft: low ? 'Глаза мокрые, пальцы вцепились в край стола.' : 'Руки дрожат. Вздрагивает от каждого громкого звука.',
    hot: low ? 'Вскакивает, садится, опять вскакивает.' : 'Стучит пальцами по столу. Заводится с полуслова.',
    sly: lies ? 'Считает что-то в уме. Похоже, прикидывает цену.' : 'Взвешивает каждое слово. Ждёт, что у вас есть на самом деле.',
    cold: lies >= 2 ? 'Впервые поправляет манжету. Ошибки задевают сильнее крика.' : 'Сидит прямо, дышит ровно. Гордится собой и почти не скрывает.',
    gang: lies >= 2 ? 'Поглядывает на дверь: кто видел, как долго тут сидят?' : 'Смотрит мимо вас. Боится точно не вас.',
  }[kind];
}

const NAME: Record<Move, string> = { shout: 'Повысить голос', logic: 'Прижать противоречием', bluff: 'Соврать про свидетеля', own: 'Напомнить о своих', kind: 'Посочувствовать', water: 'Дать передышку', key: '' };
export const nameOf = (m: Move, kind: Kind) => (m === 'key' ? (kind === 'sly' ? 'Предложить сделку' : 'Задеть гордость') : NAME[m]);
export function saying(m: Move, who: Who, kind: Kind, c: Ctx): string {
  const { p, k } = c, V = nameIn(k.victim, 'gen'), seen = he(p, 'им', 'ей');
  const L: Record<Move, [me: string, gus: string]> = {
    shout: ['Хватит врать! Вы сядете, и надолго.', 'Хватит! Я тридцать лет слушаю одно и то же враньё, и у других выходило лучше!'],
    logic: ['Давайте по порядку. Одно с другим у вас не сходится.', 'Я человек старый, считаю на пальцах. И у меня пальцы не сходятся. Давай-ка ещё раз.'],
    bluff: k.street ? ['Вас видели там, на тротуаре. С пистолетом.', `А за дверью свидетель сидит. Стоял в трёх шагах от ${V} и вас узнал. Позвать?`] : [`Вас видели выходящ${seen} от ${V}.`, `А за дверью свидетель сидит. Видел, как ты выходил${he(p, '', 'а')} от ${V}. Позвать?`],
    own: ['Вы здесь давно. Как думаете, что ваши про это скажут?', 'Третий час сидишь. На улице уже спорят, что ты нам рассказал' + he(p, '', 'а') + '. Я бы на твоём месте вспотел.'],
    kind: ['Вижу, что вам тяжело. Расскажите, как было, станет легче.', 'Слушай, я видел сотню людей на этом стуле. Половина просто не знала, с чего начать. Начни с любого места.'],
    water: ['Давайте прервёмся. Воды?', 'Кофе будешь? Он ужасный, зато горячий. Мы никуда не торопимся.'],
    key: kind === 'sly' ? ['Суд запомнит, кто заговорил сам. Завтра будет поздно.', 'Я таких, как ты, уважаю: считать умеешь. Вот и посчитай, сколько дают тем, кто заговорил сам.']
      : ['Чистая работа. Обидно, что вас подвела такая мелочь.', 'Тридцать лет ловлю, а такой чистой работы не видел. И так глупо попасться… Прямо обидно за тебя.'],
  };
  return L[m][who === 'me' ? 0 : 1];
}
export function reply(m: Move, r: Result, kind: Kind, c: Ctx): string {
  const { p, k } = c, V = k.victim, a = he(p, '', 'а'), guilty = p === k.killer;
  if (r.doubt) return 'Минуту назад вы на меня давили. А теперь вам меня жалко?';
  if (m === 'water') return r.swing ? 'Спасибо… Вы хотя бы не кричите. Только пусть он помолчит.' : kind === 'gang' || kind === 'cold' ? 'Можно и воды.' : 'Да. Спасибо.';
  if (r.bad) return {
    shout: { soft: '', hot: '', sly: 'Угрозы? Запишите это в протокол.', cold: 'Вы закончили?', gang: 'На меня и не так кричали.' }[kind],
    logic: `Что не сходится? Я всё сказал${a}.`, bluff: 'Никто меня не видел. Врёте и не краснеете.', own: 'Мои знают, что я молчу.',
    kind: kind === 'gang' ? 'Сейчас заплачу.' : 'Оставьте. Вы мне не друг.', key: kind === 'sly' ? 'Вам пока нечего мне предложить.' : 'Лесть. Не лучший ваш ход.',
  }[m];
  if (m === 'kind') return r.swing ? `Вы… вы хотя бы слушаете. ${guilty ? `Ладно. Только вам. Я не хотел${a} врать.` : 'Я правда стараюсь вспомнить. Правда.'}` : 'Вы первый, кто спросил по-человечески…';
  return {
    shout: kind === 'hot' ? (guilty ? `Да ${he(V, 'он сам напросился', 'она сама напросилась')}! …Я не то хотел${a} сказать.` : `Да, я ${he(V, 'его', 'её')} терпеть не мог${he(p, '', 'ла')}! И что?!`) : 'Не кричите! Пожалуйста, не кричите…',
    logic: 'Я… путаюсь. Дайте подумать.', bluff: guilty ? 'Кто? Кто меня видел?..' : 'Этого не может быть. Меня там не было! Ведь не было же…', own: 'Вы этого не сделаете. Они же решат, что я… Чёрт.',
    key: kind === 'sly' ? `И сколько это в годах, если я сам${a}?` : `Мелочь?.. Никакой мелочи не было. Я всё проверил${a}.`,
  }[m];
}

// ---- how it ends ---------------------------------------------------------------------------------------

/** Why it came to it, where the dead one was the debtor and the guest. */
export const owesSays = (k: Case) => { const V = k.victim; if (k.lost!.held) return `Полгода ${he(k.killer, 'просил', 'просила')} по-хорошему. А мне ${he(k.killer, 'самому', 'самой')} отдавать.`; return k.lost!.why === 'debt' ? `${he(V, 'Он пришёл', 'Она пришла')} и ${he(V, 'сказал', 'сказала')}, что денег не будет. Никогда. И ещё ${he(V, 'улыбнулся', 'улыбнулась')}.` : `${he(V, 'Он пришёл', 'Она пришла')} мириться, а через минуту мы опять орали.`; };
/** The guard is gone, and he is asked how it was. An innocent signs what he did not do only after being pressed three times. */
export function finish(s: AskState, kind: Kind, c: Ctx): string {
  const { p, k } = c, V = k.victim, a = he(p, '', 'а'), Vhe = he(V, 'он', 'она'), Vacc = he(V, 'его', 'её');
  if (p !== k.killer) {
    if ((kind === 'soft' || kind === 'hot') && s.duo.presses >= 3) { s.end = 'false'; return 'Хорошо! Это я, я! Только хватит. Чем?.. Не знаю. Не помню. Напишите сами, я подпишу.'; }
    s.end = 'firm';
    return motiveIn(k, p) ? `Да, я ${he(V, 'его ненавидел', 'её ненавидел')}${a}. Может, и смерти желал${a}. Но я ${Vacc} не трогал${a}. Ищите другого.` : `Я ${Vacc} не трогал${a}. Хоть до утра спрашивайте, другого не скажу.`;
  }
  s.end = 'confess';
  const how = WEAPON[k.hand.weapon].told(p), wiped = k.hand.way === 'house' || k.hand.way === 'cord' ? ` Потом вытер${he(p, '', 'ла')} и ${he(p, 'ушёл', 'ушла')}.` : ` Потом ${he(p, 'ушёл', 'ушла')}.`;
  if (k.loot) return `Там никого не должно было быть. Свет не горел, я ${he(p, 'звонил', 'звонила')} в дверь, тишина. Я уже ${he(p, 'уходил', 'уходила')}, а ${Vhe} ${he(V, 'вошёл', 'вошла')}. ${how} Я ${he(p, 'пришёл', 'пришла')} за вещами. Только за вещами.`;
  if (k.stranger) return `${cap(Vhe)} сам${he(V, '', 'а')} открыл${he(V, '', 'а')} дверь. Люди всегда открывают. ${how}${wiped} Вот и всё.`;
  if (k.staged) return `Мы пили чай. Я ${he(p, 'выстрелил', 'выстрелила')}, положил${a} пистолет и ${he(p, 'сел', 'села')} писать записку. Потом ${he(p, 'закрыл', 'закрыла')} дверь ${he(V, 'его', 'её')} ключами. Я думал${a}, никто не станет смотреть.`;
  if (k.street) return `${he(V, 'Его предупреждали', 'Её предупреждали')}. Два раза. Третьего не бывает. Я ${he(p, 'подошёл', 'подошла')} и ${he(p, 'выстрелил', 'выстрелила')}. Гильзы собирать было некогда. Потом я ${he(p, 'побежал', 'побежала')} домой.`;
  if (k.lost?.held) return k.lost.dead ? `${owesSays(k)} К шести денег не было. ${cap(Vhe)} начал${he(V, '', 'а')} кричать, на весь дом. ${how} Потом санки. ${c.grove}, под деревом. Там и лежит.`
    : `${owesSays(k)} Я ${Vacc} запер${he(p, '', 'ла')} и позвонил${a}. Еду ${he(p, 'носил', 'носила')} каждый вечер. Что было бы утром? Не знаю. Честно, не знаю. Хорошо, что вы пришли раньше.`;
  if (k.lost?.dead) return `${owesSays(k)} ${how} Мыл${a} пол до полуночи. Сумку ${he(p, 'забрал', 'забрала')}, чтобы думали, что ${Vhe} ${he(V, 'уехал', 'уехала')}. Потом ${he(p, 'отвёз', 'отвезла')} ${Vacc} на санках. ${c.grove}, под деревом. Там и лежит.`;
  const m = motiveIn(k, p) ?? 'debt';
  const why: Record<Motive, string> = {
    debt: `Я ${he(p, 'пришёл', 'пришла')} просить месяц. Речь ${he(p, 'приготовил', 'приготовила')}, всю дорогу повторял${a}. А ${Vhe} даже чайник не ${he(V, 'выключил', 'выключила')}: завтра, говорит, к юристу. И я ${he(p, 'понял', 'поняла')}, что месяца у меня нет. И завтра тоже нет.`,
    work: `Я ${he(p, 'пришёл', 'пришла')} просить, чтобы ${Vhe} забрал${he(V, '', 'а')} докладную. Одну бумажку. Для ${he(V, 'него', 'неё')} это был вторник, а для меня вся жизнь. ${cap(Vhe)} не ${he(V, 'дослушал', 'дослушала')}. ${he(V, 'Посмотрел', 'Посмотрела')} на часы. Вот эти часы я и помню.`,
    ex: `Я ${he(p, 'пришёл', 'пришла')} мириться. Честно. Думал${a}, посидим, вспомним, как начинали. А ${Vhe} засмеял${he(V, 'ся', 'ась')}. Тем самым смехом, в который я когда-то ${he(p, 'влюбился', 'влюбилась')}.`,
    heir: `Мне нужны были деньги, и не когда-нибудь. Я всё ${he(p, 'рассказал', 'рассказала')}: про долги, про людей, которые ждут у подъезда. А ${Vhe} ${he(V, 'пошутил', 'пошутила')}: подождёшь, пока умру. И ${he(V, 'отвернулся', 'отвернулась')}. Я ${he(p, 'подождал', 'подождала')}. Минуту.`,
    partner: `${cap(Vhe)} не хотел${he(V, '', 'а')} подписывать. Я ${he(p, 'положил', 'положила')} ручку на стол, ${Vhe} ${he(V, 'отодвинул', 'отодвинула')}. Я опять ${he(p, 'положил', 'положила')}. Десять лет моей жизни, а ${he(V, 'ему', 'ей')} лень было чернил. Я и ${he(p, 'подумал', 'подумала')}: если не ${Vhe}, то мастерская будет жить.`,
    grudge: `Я хотел${a} только поговорить. Один раз, по-человечески. А ${Vhe} опять начал${he(V, '', 'а')}, как всегда, с первого слова. И я ${he(p, 'понял', 'поняла')}, что так будет до конца. До чьего-нибудь.`,
    jealous: `Я просил${a} ${Vacc} держаться от моей семьи подальше. По-хорошему просил${a}. ${cap(Vhe)} ${he(V, 'открыл', 'открыла')} мне дверь и ${he(V, 'поправил', 'поправила')} волосы. Просто так, по привычке. Дома у меня поправляли так же.`,
    gang: `${he(V, 'Его предупреждали', 'Её предупреждали')}. Два раза. Третьего не бывает.`,
  };
  // Moved afterwards (moved.ts): how she came to lie out there.
  return `${why[m]} ${how}${k.moved ? ` Потом${k.moved.sled ? ` ${he(p, 'сходил', 'сходила')} домой за санками. К` : ', к'}огда в доме затихло, я ${he(p, 'отвёз', 'отвезла')} ${Vacc} на санках. Подальше оттуда.` : ''}`;
}
export const TOPIC_NAME: Record<Topic, string> = { where: 'где в тот вечер', flat: 'о квартире', tie: 'о ссоре', dress: 'об одежде', sled: 'о санках' };

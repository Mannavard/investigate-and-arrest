/**
 * The interrogation, its rules and words (the room and the talk: ending.ts). Two measures: the guard he keeps up and
 * the patience he has left. He is asked, and his answers are his word on record; a piece of evidence laid against the
 * very words it breaks is a lie caught and takes the guard down; laid down before he has said a thing, it only gives
 * him time for a story. The guard gone — the killer tells it, the innocent does not; the patience gone — a lawyer.
 *
 * Who he is decides the rest: how much guard he has, and which way of talking gets to him at all.
 */
import type { Case, Motive, Note } from './case';
import type { Person } from './gen';
import { nameIn } from './speech';
import { cap, he } from './words';
import { inWear } from './wear';

/** soft — gives in to a raised voice; hot — flares up and lets it slip; sly — counts; cold — nothing but proof; gang — silent. */
export type Kind = 'soft' | 'hot' | 'sly' | 'cold' | 'gang';
export type Topic = 'where' | 'flat' | 'tie' | 'dress';
export type Way = 'warm' | 'logic' | 'hard' | 'bluff' | 'key';
/** confess — the killer's own; false — an innocent broken by shouting; firm — an innocent who stands by his word. */
export type End = 'confess' | 'false' | 'firm' | 'lawyer';
export interface AskState { guard: number; patience: number; said: Topic[]; caught: Topic[]; spoilt: Topic[]; used: number[]; ways: Way[]; end: End | null }

export const TOPICS: Topic[] = ['where', 'flat', 'tie', 'dress'];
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
export const kindIn = (k: Case, p: Person): Kind => kindOf(p, p === k.killer && k.stranger ? 'stranger' : motiveIn(k, p));

export const FULL: Record<Kind, { guard: number; patience: number }> = {
  soft: { guard: 4, patience: 5 }, hot: { guard: 5, patience: 5 }, sly: { guard: 6, patience: 5 }, cold: { guard: 8, patience: 7 }, gang: { guard: 8, patience: 4 },
};
export const newAsk = (kind: Kind): AskState => ({ ...FULL[kind], said: [], caught: [], spoilt: [], used: [], ways: [], end: null });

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

/** `evening`: his evening as he tells it; `home`: all of it at home; `visited`: his prints are in the flat from another day. */
export interface Ctx { k: Case; p: Person; evening: string; span: string; home: boolean; visited: boolean }
/** Asked; said; the same as a line of the record; what he says when it is broken, or when he saw the proof in time. */
export interface Word { ask: string; say: string; claim: string; caught: string; early: string }

export function word(c: Ctx, t: Topic): Word {
  const { k, p } = c, V = k.victim, guilty = p === k.killer, a = he(p, '', 'а');
  const Vgen = nameIn(V, 'gen'), Vins = nameIn(V, 'ins'), was = he(p, 'был', 'была');
  if (t === 'where') return {
    ask: `Где вы были ${c.span}?`, say: c.evening, claim: c.home ? `В тот вечер не выходил${a} из дома` : `Рассказал${a}, где ${was} в тот вечер`,
    caught: `Ну, выходил${a}. Ненадолго. Забыл${a} сказать, вот и всё.`, early: `Выходил${a} пройтись. Это теперь запрещено?`,
  };
  if (t === 'dress') return guilty || c.home
    ? { ask: 'В чём вы были в тот вечер?', say: `В домашнем. Я же никуда не ${he(p, 'собирался', 'собиралась')}.`, claim: `Весь вечер ${was} в домашнем`,
      caught: 'Одежда как одежда. Таких в городе сотня.', early: `Да, это моё. Я в этом каждый день хожу.` }
    : { ask: 'В чём вы были в тот вечер?', say: `Как обычно: ${p.coatName}. А что?`, claim: `${cap(was)} как обычно: ${p.coatName}`, caught: '', early: 'Да, это моё. И что?' };
  if (t === 'flat') {
    const ask = `Когда вы в последний раз были дома у ${Vgen}?`;
    if (c.visited && !guilty) return { ask, say: 'На той неделе. Минут на десять.', claim: `Заходил${a} к ${nameIn(V, 'dat')} на той неделе`, caught: '', early: `Я же говорю, заходил${a} на той неделе.` };
    const knew = motiveIn(k, p) || p.links.some((l) => l.to === V.id);
    return {
      ask, say: knew ? 'Давно. Месяца три назад, а то и больше.' : 'Никогда. Я даже не знаю, где это.', claim: knew ? `Три месяца не ${was} у ${Vgen}` : `Никогда не ${was} у ${Vgen}`,
      caught: k.stranger ? `${he(p, 'Ошибся', 'Ошиблась')} дверью. Бывает.` : `Да, я заходил${a}. Мы поговорили, и я ${he(p, 'ушёл', 'ушла')}. ${he(V, 'Он был жив', 'Она была жива')}!`,
      early: knew ? `Так я там бывал${a}. Конечно, что-то осталось.` : `Может, и заходил${a} когда-то. Не помню.`,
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
  const [say, claim, caught, early] = T[m];
  return { ask, say, claim, caught, early };
}
export const caughtLine = (c: Ctx, t: Topic, kind: Kind) => `${HIT[kind]} ${word(c, t).caught}`;

/** Which of his words a note breaks. Those of an innocent are true, all but the quarrel he would rather not speak of. */
export function breaks(n: Note, c: Ctx): Topic[] {
  const { p, k } = c, has = (cat: string) => n.tags.some((t) => t.cat === cat && t.about === p.id), out: Topic[] = [];
  if (has('motive') && motiveIn(k, p)) out.push('tie');
  if (p !== k.killer) return out;
  if (has('opp')) { out.push('where'); if (n.text.includes(p.coatName) || n.text.includes(inWear(p))) out.push('dress'); }
  if (has('phys')) { out.push('flat'); if (n.key.startsWith('lab:coat')) out.push('dress'); }
  return out;
}

/** His own words are no news to him: not laid on the table. */
const own = (n: Note, p: Person) => n.kind === 'talk' && Number(n.key.split(':')[1]) === p.id;
/** What can be laid before him: all that names him, and all that shows someone unnamed — the player judges if it is he. */
export function table(notes: Note[], p: Person): Note[] {
  const named = (n: Note) => !!n.who?.includes(p.id) || n.tags.some((t) => t.cat === 'motive' && t.about === p.id);
  const open = (n: Note) => n.kind === 'cam' || n.tags.some((t) => t.cat === 'opp') || (n.kind === 'lab' && n.key.split(':').length === 2);
  return notes.filter((n) => !own(n, p) && !/^(warrant|search|roll|confess)/.test(n.key) && (named(n) || (!n.who?.length && open(n))))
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

// ---- ways to go at him ---------------------------------------------------------------------------------

/** 2 — it gets to him; 1 — a little; 0 — it costs patience. */
export function force(kind: Kind, w: Way, lies: number): 0 | 1 | 2 {
  switch (kind) {
    case 'soft': return w === 'logic' ? 1 : 2;
    case 'hot': return w === 'hard' ? 2 : w === 'logic' ? (lies ? 1 : 0) : 1;
    case 'sly': return w === 'logic' ? (Math.min(2, lies) as 0 | 1 | 2) : w === 'key' && lies ? 2 : 0;
    case 'cold': return w === 'key' && lies >= 2 ? 2 : w === 'logic' && lies >= 2 ? 1 : 0;
    case 'gang': return w === 'key' && lies >= 2 ? 2 : w === 'logic' && lies >= 2 ? 1 : 0;
  }
}
export const waysOf = (kind: Kind): Way[] => (kind === 'soft' || kind === 'hot' ? ['warm', 'logic', 'hard', 'bluff'] : ['key', 'logic', 'warm', 'hard', 'bluff']);
export const WAY_NAME: Record<Way, string> = { warm: 'Сочувствие', logic: 'Логика', hard: 'Давление', bluff: 'Блеф', key: 'Подход' };
type Line = { say: string; why: string; good: string; bad: string };
export function wayLine(kind: Kind, w: Way, c: Ctx): Line {
  const { p, k } = c, V = k.victim, him = he(p, 'его', 'её'), He = he(p, 'Он', 'Она'), a = he(p, '', 'а');
  const L: Record<Way, Line> = {
    warm: { say: 'Вижу, что вам тяжело. Расскажите, как было, станет легче.', good: `Вы первый, кто спросил по-человечески…`, bad: 'Оставьте. Вы мне не друг.',
      why: { soft: `${He} напуган${a}. Доброе слово подействует.`, hot: 'Немного остынет, но главного не скажет.', sly: 'Жалость тут примут за слабость.', cold: 'Сочувствовать некому: на лице ничего.', gang: 'Рассмеётся в лицо.' }[kind] },
    logic: { say: 'Давайте по порядку. Одно с другим у вас не сходится.', good: `Я… путаюсь. Дайте подумать.`, bad: `Что не сходится? Я всё сказал${a}.`,
      why: { soft: 'Запутается, но больше от страха.', hot: 'Подействует, если уже есть на чём ловить.', sly: 'Сильнее с каждой пойманной ложью.', cold: 'Нужны хотя бы две пойманные лжи.', gang: 'Нужны хотя бы две пойманные лжи.' }[kind] },
    hard: { say: 'Хватит врать! Вы сядете, и надолго.', good: kind === 'hot' ? `Да ${he(V, 'он сам напросился', 'она сама напросилась')}! …Я не то хотел${a} сказать.` : 'Не кричите! Пожалуйста, не кричите…', bad: kind === 'cold' ? 'Вы закончили?' : kind === 'gang' ? 'На меня и не так кричали.' : 'Угрозы? Запишите это в протокол.',
      why: { soft: `${He} на пределе. Хватит и громкого голоса.`, hot: 'Вспылит и скажет лишнее.', sly: 'Крик даст повод звать адвоката.', cold: `Крик ${him} не тронет.`, gang: `${He} к этому ${he(p, 'привык', 'привыкла')}.` }[kind] },
    bluff: { say: `Вас видели выходящ${he(p, 'им', 'ей')} от ${nameIn(V, 'gen')}.`, good: 'Кто? Кто меня видел?..', bad: 'Никто меня не видел. Врёте и не краснеете.',
      why: { soft: 'Поверит. Проверять не станет.', hot: 'Может выдать себя.', sly: 'Попросит показать протокол.', cold: 'Заметит ложь сразу.', gang: 'Знает, что свидетели молчат.' }[kind] },
    key: kind === 'sly' ? { say: 'Суд запомнит, кто заговорил сам. Завтра будет поздно.', good: `И сколько это в годах, если я сам${a}?`, bad: 'Вам нечего мне предложить.', why: `Сделка. ${He} умеет считать, но сперва ${he(p, 'должен', 'должна')} увидеть, что проигрывает.` }
      : kind === 'cold' ? { say: 'Чистая работа. Обидно, что вас подвела такая мелочь.', good: `Мелочь?.. Никакой мелочи не было. Я всё проверил${a}.`, bad: 'Лесть. Не лучший ваш ход.', why: `Гордость. ${He} считает себя умнее всех, но сперва покажите, где ${he(p, 'ошибся', 'ошиблась')}.` }
      : { say: 'Вы здесь давно. Как думаете, что ваши про это скажут?', good: `Вы этого не сделаете. Они же решат, что я… Чёрт.`, bad: 'Мои знают, что я молчу.', why: `Свои. Страшнее тюрьмы для ${he(p, 'него', 'неё')} только прослыть болтуном. Но сперва нужны пойманные слова.` },
  };
  return L[w];
}
/** True: it got to him. */
export function press(s: AskState, kind: Kind, w: Way): boolean {
  const f = force(kind, w, s.caught.length);
  s.ways.push(w);
  if (!f) { lose(s, 2); return false; }
  s.guard = Math.max(0, s.guard - f);
  if (w === 'warm') s.patience = Math.min(FULL[kind].patience, s.patience + 1);
  // A shout works, but he will not sit through many.
  if (w === 'hard') lose(s, 1);
  return true;
}

// ---- how it ends ---------------------------------------------------------------------------------------

/** The guard is gone, and he is asked how it was. */
export function finish(s: AskState, kind: Kind, c: Ctx): string {
  const { p, k } = c, V = k.victim, a = he(p, '', 'а'), Vhe = he(V, 'он', 'она'), Vacc = he(V, 'его', 'её');
  if (p !== k.killer) {
    if ((kind === 'soft' || kind === 'hot') && s.ways.includes('hard')) { s.end = 'false'; return 'Хорошо! Это я, я! Только хватит. Чем?.. Не знаю. Не помню. Напишите сами, я подпишу.'; }
    s.end = 'firm';
    return motiveIn(k, p) ? `Да, я ${he(V, 'его ненавидел', 'её ненавидел')}${a}. Может, и смерти желал${a}. Но я ${Vacc} не трогал${a}. Ищите другого.` : `Я ${Vacc} не трогал${a}. Хоть до утра спрашивайте, другого не скажу.`;
  }
  s.end = 'confess';
  const how = k.weapon === 'кухонный нож' ? `Нож взял${a} там же, на кухне.` : `На полке стояла статуэтка, бронзовая. Я ударил${a} ею.`;
  if (k.stranger) return `${cap(Vhe)} сам${he(V, '', 'а')} открыл${he(V, '', 'а')} дверь. Люди всегда открывают. ${how} Потом вытер${he(p, '', 'ла')} и ${he(p, 'ушёл', 'ушла')}. Вот и всё.`;
  const m = motiveIn(k, p) ?? 'debt';
  const why: Record<Motive, string> = {
    debt: `Я просил${a} месяц. Всего месяц. А ${Vhe} сказал${he(V, '', 'а')}: завтра к юристу.`,
    work: `Я ${he(p, 'пришёл', 'пришла')} просить, чтобы ${Vhe} забрал${he(V, '', 'а')} докладную. ${cap(Vhe)} даже не дослушал${he(V, '', 'а')}.`,
    ex: `Я ${he(p, 'пришёл', 'пришла')} мириться, а ${Vhe} засмеял${he(V, 'ся', 'ась')}.`,
    heir: `Мне нужны были деньги сейчас. А ${Vhe} сказал${he(V, '', 'а')}: подождёшь, пока умру.`,
    partner: `${cap(Vhe)} не хотел${he(V, '', 'а')} подписывать. Всё, что я строил${a}, рушилось из-за одной подписи.`,
    grudge: `Я хотел${a} только поговорить. А ${Vhe} опять начал${he(V, '', 'а')}, как всегда.`,
    jealous: `Я просил${a} ${Vacc} держаться от моей семьи подальше. По-хорошему просил${a}.`,
    gang: `${he(V, 'Его предупреждали', 'Её предупреждали')}. Два раза. Третьего не бывает.`,
  };
  return `${why[m]} ${how}`;
}
export const TOPIC_NAME: Record<Topic, string> = { where: 'где в тот вечер', flat: 'о квартире', tie: 'о ссоре', dress: 'об одежде' };

/**
 * The prosecutor's three questions and what he thinks of an answer (the talk at his desk: ending.ts). Each question is
 * answered with one note out of the few that could be meant for it; he says at once whether it will hold in court, so
 * nothing is handed over blind. A case with an empty answer he gives back; nothing is lost by that.
 */
import type { Case, Cat, Note } from './case';
import type { Person } from './gen';
import { nameIn } from './speech';
import { cap, he, hhmm } from './words';

export const CATS: Cat[] = ['motive', 'opp', 'phys'];
/** Where there is no body (hidden.ts), one more: that he is dead at all. */
export const catsOf = (k: Case): Cat[] => (k.lost?.dead && !k.clues.some((c) => c.kind === 'body') ? [...CATS, 'dead'] : CATS);
export const bodiless = (k: Case) => catsOf(k).length > CATS.length;
/** 2 — it holds; 1 — it is something, the defence will go for it; 0 — no answer. */
export type Grade = 0 | 1 | 2;
/** «He had no reason, they were strangers»: put for the motive instead of a note. */
export const NO_MOTIVE = -1;
/** Answers to one question at most. */
const MOST = 6;

export function question(cat: Cat, k: Case, p: Person, killedAt: string): string {
  const V = k.victim;
  if (cat === 'dead') return `Тела нет. Чем докажете, что ${V.name} ${he(V, 'мёртв', 'мертва')}, а не ${he(V, 'уехал', 'уехала')}?`;
  // Got out alive (rescue.ts): he is a witness himself.
  if (k.lost?.held && !k.lost.dead) return cat === 'motive' ? `Зачем ${nameIn(p, 'dat')} держать ${nameIn(V, 'acc')} взаперти?` : cat === 'opp' ? `Чем докажете, что ${he(p, 'это он', 'это она')} ${he(p, 'увёл и запер', 'увела и заперла')} ${he(V, 'его', 'её')}?` : `Что связывает ${he(p, 'его', 'её')} с похищением? Не слова, а вещь или след.`;
  if (cat === 'motive') return `Зачем ${nameIn(p, 'dat')} убивать ${nameIn(V, 'acc')}?`;
  if (cat === 'opp' && k.lost) return `Чем докажете, что ${he(p, 'он', 'она')} в тот вечер ${he(p, 'что-то скрывал', 'что-то скрывала')}, а не ${he(p, 'сидел', 'сидела')} дома?`;
  if (cat === 'opp') return `Чем докажете, что ${killedAt} ${he(p, 'он был', 'она была')} там?`;
  return `Что связывает ${he(p, 'его', 'её')} с самим убийством? Не слова, а след.`;
}
/** `win`: the hours as far as he knows them (CaseUI.win). */
export const killedAt = (win: [number, number]) => `между ${hhmm(win[0])} и ${hhmm(win[1])}`;

const about = (n: Note, cat: Cat, p: Person) => n.tags.some((t) => t.cat === cat && t.about === p.id);
const said = (n: Note) => n.key.split(':')[2] ?? '';
/** What he killed with, his own, and the laboratory has matched it: the blow itself, not a visit. */
const weaponOf = (n: Note) => (/^lab:(gun|blade):/.exec(n.key)?.[1] ?? null) as 'gun' | 'blade' | null;
/** Of a body that was moved: the sled it was taken on. Of a killing laid out as a suicide: her door was locked with these, he wrote the note, he loaded the pistol. Each is the deed itself, not a visit. */
const laidOf = (n: Note) => (n.key.startsWith('lab:keys:') ? 'keys' : n.key.startsWith('lab:script:') ? 'script' : n.key.startsWith('lab:sledge:') ? 'sledge' : n.key.startsWith('lab:stain:') ? 'stain' : n.kind === 'lab' && n.text.includes('Отпечаток на патроне совпадает') ? 'round' : null);
export const confessed = (n: Note) => n.kind === 'talk' && (said(n) === 'confess' || n.key.startsWith('confess:'));

/** What a note looks like it might answer, by what it is, never by whether it does. */
function fits(n: Note, cat: Cat, k: Case, p: Person): boolean {
  if (about(n, cat, p) || confessed(n) && n.who?.includes(p.id) || (said(n) === 'false' && n.who?.includes(p.id))) return true;
  const lab = n.kind === 'lab' && (n.key.split(':').length === 2 || !!n.who?.includes(p.id));
  if (cat === 'dead') return /^(lab:stain|bank:statement|lost:phone|cam:|ruling)/.test(n.key);
  if (cat === 'phys') return lab || (n.key === `roll:${p.id}`);
  if (cat === 'opp') return n.kind === 'cam' || n.tags.some((t) => t.cat === 'opp') || (n.kind === 'talk' && k.heard.has(Number(n.key.split(':')[1])) && said(n) === 'saw');
  if (cat === 'motive' && n.key.startsWith('lab:loot')) return true;
  return (n.kind === 'paper' || n.kind === 'talk') && !!n.who?.includes(p.id) && !/^(warrant|search|look|late|list)/.test(n.key) && Number(n.key.split(':')[1]) !== p.id;
}
/** The few to choose from, in the order they were written down: those that do answer are always among them. */
export function answers(notes: Note[], cat: Cat, k: Case, p: Person): Note[] {
  const all = notes.filter((n) => fits(n, cat, k, p)).map((n) => ({ n, g: grade(n, cat, notes, k, p) }));
  const good = all.filter((x) => x.g).sort((a, b) => b.g - a.g).slice(0, MOST - 2);
  const rest = all.filter((x) => !x.g).slice(0, MOST - good.length);
  return [...good, ...rest].map((x) => x.n).sort((a, b) => a.t - b.t || a.id - b.id);
}

export function grade(n: Note, cat: Cat, notes: Note[], _k: Case, p: Person): Grade {
  if (said(n) === 'false') return 0;
  const own = confessed(n) && !!n.who?.includes(p.id);
  // Only a confession that names the weapon ties him to the blow.
  if (cat === 'dead') return n.key.startsWith('lab:stain') ? 2 : own || n.key === 'ruling' ? 1 : 0;
  if (own) return cat === 'motive' ? 2 : said(n) === 'confess' ? (cat === 'opp' ? 2 : 1) : cat === 'opp' ? 1 : 0;
  if (!about(n, cat, p)) return 0;
  // Hers, and in his home: what he came for, and that he had been there that night.
  if (n.key.startsWith('lab:loot') && cat !== 'phys') return 2;
  if (laidOf(n) && cat !== 'motive') return 2;
  // The one he kept says it himself.
  if (said(n) === 'held') return 2;
  if (n.key.startsWith('lab:wallet:')) return 2;
  const others = notes.some((x) => x !== n && about(x, cat, p) && x.src !== n.src);
  if (cat === 'motive') return n.kind === 'paper' || others ? 2 : 1;
  if (cat === 'opp') return n.kind === 'cam' || said(n).startsWith('lie-') || others ? 2 : 1;
  return /ДНК совпадает|идентичны|девять точек из девяти/.test(n.text) || weaponOf(n) || others ? 2 : 1;
}
/** No motive at all holds only on the strength of the rest. */
export const gradeNone = (opp: Grade, phys: Grade): Grade => (opp === 2 && phys === 2 ? 1 : 0);

/** His word on an answer. */
export function remark(n: Note, cat: Cat, g: Grade, p: Person): string {
  if (said(n) === 'false') return `Признание, в котором ${he(p, 'он не знает', 'она не знает')}, чем ${he(p, 'убил', 'убила')}? Это крик о помощи, а не признание. Уберите.`;
  if (cat === 'dead') return g === 2 ? 'Два литра крови под досками. Живые столько не оставляют. Крепко.' : confessed(n) ? 'Сегодня говорит, завтра откажется. Без тела одних слов мало.' : g ? 'Рассуждение хорошее. Но защита скажет: человек уехал и телефон выбросил. Мне нужна кровь или тело.' : 'Это бывает и с живыми. Пропасть и умереть, разные вещи.';
  if (confessed(n)) return g === 2 ? 'Собственные слова, под запись. Лучше не бывает.' : g === 1 ? 'Слова есть. Но от слов отказываются. Лучше бы след.' : `${he(p, 'Он сознался', 'Она созналась')}, но о самом ударе ни слова. Мне нужен след.`;
  if (n.key.startsWith('lab:loot') && g) return cat === 'motive' ? `${he(p, 'Пришёл', 'Пришла')} за вещами, а не за человеком. Присяжные это поймут.` : 'Вещь сняли в ту ночь, а нашли в чужом доме. Значит, был там. Крепко.';
  if (laidOf(n) && g && cat !== 'motive') return laidOf(n) === 'keys' ? 'Дверь заперли после выстрела, и заперли этими ключами. Крепко.' : laidOf(n) === 'script' ? `Чужую прощальную записку ${he(p, 'написал он', 'написала она')}. Присяжные это запомнят.` : laidOf(n) === 'stain' ? `Кровь у ${he(p, 'него', 'неё')} под полом. Замыли, значит, знали, что замывать. Крепко.` : laidOf(n) === 'sledge' ? `На этих санках ${he(p, 'он вёз', 'она везла')} тело${n.text.includes('полозьями') ? '. Полозья, пыль, кровь: всё сходится' : ', и кровь это подтверждает'}. Крепко.` : `${he(p, 'Он сам зарядил', 'Она сама зарядила')} этот пистолет. С этим не спорят.`
  if (said(n) === 'held' && g) return 'Потерпевший сам всё расскажет присяжным. Живой свидетель! У меня такое раз в три года.';
  if (n.key.startsWith('lab:wallet:') && g) return `Документы в ${he(p, 'его', 'её')} доме и ${he(p, 'его', 'её')} пальцы на карте. Крепко.`;
  if (n.key.includes(':sale') && g && cat === 'motive') return g === 2 ? 'Скупщик и вещи говорят одно и то же. Грабёж, и точка.' : 'Слово скупщика. Защита спросит, чем он лучше вора.';
  if (g === 2) return cat === 'motive' ? (n.kind === 'paper' ? 'На бумаге. С этим не поспоришь.' : 'Два человека говорят одно и то же. Присяжные поверят.')
    : cat === 'opp' ? (n.kind === 'cam' ? 'Время, место, приметы. Хорошо.' : said(n).startsWith('lie-') ? 'Поймали на слове, под запись. Отлично.' : 'Одно подтверждает другое. Годится.')
    : weaponOf(n) === 'gun' ? `Пистолет ${he(p, 'его', 'её')}, гильза с места. С баллистикой не спорят.` : weaponOf(n) === 'blade' ? `Нож ${he(p, 'его', 'её')}, а кровь на нём чужая. Присяжным больше ничего не нужно.` : /ДНК совпадает/.test(n.text) ? 'ДНК. Это уже почти приговор.' : 'След к следу. Крепко.';
  if (g === 1) return cat === 'motive' ? 'Слова одного человека. Защита скажет: сплетни.' : cat === 'opp' ? 'Кто-то видел кого-то. Зацепиться можно, но защита ударит сюда.' : `Это след, но не удар. Защита скажет: просто ${he(p, 'заходил', 'заходила')} в гости.`;
  return cat === 'motive' ? 'И где здесь причина убить? Не вижу.' : cat === 'opp' ? `Это не о том, где ${he(p, 'был', 'была')} ${p.name}.` : n.kind === 'lab' ? `Это чей-то след. Но чей, здесь не сказано. ${/узор|отпечат/i.test(n.text) ? 'Снимите отпечатки у самого подозреваемого и отдайте сличить' : 'Попросите у подозреваемого образец ДНК и отпечатки, а Картер сравнит'}. Совпадёт, тогда приносите.` : 'Это не след. Мне нужен ответ лаборатории.';
}
export const remarkNone = (g: Grade) => (g ? 'Незнакомец. Без причины присяжным трудно, но остальное держит.' : 'Без причины я возьму дело, только если остальное железное. А оно не железное.');

/** Handed over as it stands: how many years, how many points and what for. */
export function outcome(grades: Grade[], owned: boolean, lies: number, saved = false): { years: number; rows: [string, number][] } {
  const strong = grades.every((g) => g === 2);
  const rows: [string, number][] = [['Дело принято прокурором', 2]];
  if (saved) rows.push(['Человек спасён', 3]);
  if (strong) rows.push([grades.length > 3 ? 'Все четыре ответа крепкие, и без тела' : 'Все три ответа крепкие', 1]);
  if (owned) rows.push(['Признание', 1]);
  else if (lies >= 2) rows.push(['Поймано на лжи', 1]);
  return { years: (strong ? 22 : 14) - (owned ? 4 : 0), rows };
}
export const yearsWord = (n: number) => (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'года' : n % 10 === 1 && n % 100 !== 11 ? 'год' : 'лет');
/** A note in a row: where it is from and the gist, without the question it was the answer to. */
export const gist = (n: Note) => { const q = n.kind === 'talk' ? n.text.indexOf('» — ') : -1; return `${n.src}: ${cap(q < 0 ? n.text : n.text.slice(q + 4))}`; };

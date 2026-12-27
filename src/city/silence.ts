/**
 * Those who stood there when a man was shot in the street (street.ts), and say nothing. It is fear, and each has his own:
 * it is read from what he is and how he lives, never made up in a talk. One of the dead one's gang speaks at the station, with
 * none of his own by; one too loyal for that, only once somebody of the other gang is behind bars. A stranger with nerve speaks
 * at home; one without, at home with a patrolman at the door. What they saw is what could be seen from where they stood: his own
 * know the other gang by sight, a stranger saw a figure out of the light, and picks from the three by that.
 *
 * Nobody has to be got to talk: the case is solved without (street.ts). A word counts as much as a face on a camera.
 * Draft wording.
 */
import { headWear, tallWord, type Case } from './case';
import type { Answer, CaseUI } from './caseui';
import { T, onShift, type City, type Person, type Place, type Seg } from './gen';
import { standBy } from './crew';
import { cutAt, indoorPath, locate } from './move';
import { backTo, travel } from './post';
import { packSegs, unpackSegs, type SegSave } from './save/pack';
import { nameIn, placeIn } from './speech';
import { inWear } from './wear';
import { cap, he, way } from './words';

/** Where he speaks: at the station; there or anywhere alone, once one of theirs is held; at home; at home, guarded. */
export type Key = 'station' | 'arrest' | 'home' | 'guard';
/** How it stands with him now. `crowd`: his own can hear; `out`: anywhere else; for one who waits for it: one of theirs is held, who fired or (`wrong`) another. */
export type Now = 'crowd' | 'out' | 'station' | 'home' | 'guard' | 'held' | 'wrong';

const LOYAL = 0.8, NERVE = 0.5;
const first = (p: Person) => p.name.split(' ')[0];
const mate = (k: Case, p: Person) => p.gang !== undefined && p.gang === k.street!.of;
const those = (k: Case, city: City) => k.street!.hush.map((id) => city.people[id]);

/** What it takes; null: he saw nothing, or it is not such a case. */
export function keyOf(k: Case, city: City, p: Person): Key | null {
  if (!k.street?.hush.includes(p.id)) return null;
  if (!mate(k, p)) return p.home === null ? 'station' : p.traits.nerve >= NERVE ? 'home' : 'guard';
  // There is always one of them who can be got to talk before anybody is taken: the least loyal.
  const least = those(k, city).filter((q) => mate(k, q)).sort((a, b) => a.traits.loyal - b.traits.loyal || a.id - b.id)[0];
  return p.traits.loyal > LOYAL && p !== least ? 'arrest' : 'station';
}
/** Does he speak, as it stands now? */
export const speaks = (key: Key, now: Now) => key === 'arrest' ? now === 'held' : key === 'station' ? now === 'station' : key === 'home' ? now === 'station' || now === 'home' || now === 'guard' : now === 'guard';

// ---- what he saw ----

export interface Sight {
  /** Steps from him to the one who fired, and to the dead one. */
  gun: number; body: number;
  /** He was there already when that one came; so long (s) that one stood before he fired, and after. */
  waited: number | null; stayed: number;
  /** Where that one ran: «на юг». */
  ran: string;
  /** The nearest lamp too far from there for a face. */
  dark: boolean;
  /** Who it was, known by sight. */
  knows: boolean;
}
export function sightOf(k: Case, city: City, p: Person): Sight {
  const s = k.street!, g = s.shots[0], w = locate(city, p, k.tk), was = locate(city, p, k.arr), end = s.track[s.track.length - 1];
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    gun: Math.max(2, Math.round(far(w, g))), body: Math.max(1, Math.round(far(w, k.body))),
    waited: was.b < 0 && far(was, g) < 14 ? Math.round(k.tk - k.arr) : null, stayed: Math.round(k.leave - k.tk),
    ran: way(end.x - g.x, end.y - g.y), dark: city.lamps.every((l) => far({ x: l.x / T, y: l.y / T }, g) > 4), knows: mate(k, p),
  };
}
/** Whom of the three a stranger would point at by a figure seen from afar: they look alike to him. */
export const alike = (a: Person, b: Person) => a.sex === b.sex && Math.abs(a.height - b.height) <= 6 && a.coatName === b.coatName;
export const fits = (k: Case) => k.suspects.map((x) => x.p).filter((q) => alike(q, k.killer));

// ---- in words ----

const STEPS = ['', 'одном', 'двух', 'трёх', 'четырёх', 'пяти', 'шести', 'семи', 'восьми', 'девяти', 'десяти', 'одиннадцати', 'двенадцати', 'тринадцати', 'четырнадцати', 'пятнадцати'];
const steps = (n: number) => `шагах в ${STEPS[Math.min(15, n)]}`;
const secs = (n: number) => (n < 8 ? 'Секунд пять' : n < 15 ? 'Секунд десять' : n < 25 ? 'Секунд двадцать' : 'Полминуты');
const figure = (K: Person) => (K.age < 28 ? he(K, 'Парень', 'Девушка') : he(K, 'Мужчина', 'Женщина'));
/** Against his own height: he has that to measure by. */
const beside = (K: Person, p: Person) => { const d = K.height - p.height; return Math.abs(d) <= 2 ? 'ростом с меня' : `${Math.abs(d) < 9 ? 'чуть ' : ''}${d < 0 ? 'ниже' : 'выше'} меня`; };

type Say = Pick<Answer, 'text' | 'tags' | 'who'>;
const just = (text: string): Say => ({ text, tags: [] });

/** The reason nobody else is to hear him: another of them from his house or his work; else their chief. */
function near(k: Case, city: City, p: Person): string {
  const own = those(k, city).filter((q) => q !== p && mate(k, q));
  const at = (q: Person) => (q.home === null ? -1 : city.units[q.home].b), house = own.find((q) => p.home !== null && at(q) === at(p)), work = own.find((q) => p.job?.b != null && q.job?.b === p.job.b);
  if (house) return `У нас ${withName(house)} один дом${work === house ? ', и работа одна' : ''}.`;
  if (work) return `Мы ${withName(work)} работаем вместе.`;
  const G = city.gangs.find((g) => g.id === k.street!.of)!, boss = city.people[G.boss];
  return boss && boss !== p ? `${first(boss)} знает, где я живу. Утром спросит, кто ко мне заходил.` : 'Там каждый сосед знает, с кем я вожусь.';
}
/** «с Габриэлем». */
const withName = (q: Person) => `с ${nameIn(q, 'ins').split(' ')[0]}`;
/** Someone of his own to be afraid for. */
function household(k: Case, city: City, p: Person): string {
  const own = p.home === null ? [] : city.units[p.home].residents.filter((id) => id !== p.id).map((id) => city.people[id]).filter((q) => q && !q.gone);
  // Out at work on such a night: whoever is left at home has nobody to stand by them.
  const off = own.find((q) => onShift(q, k.call)), left = own.filter((q) => q !== off).map(first), kin = off && p.links.find((l) => l.to === off.id)?.kind;
  const home = left.length ? `дома ${left.join(', ')} и я` : `дома я ${he(p, 'один', 'одна')}`;
  return off ? `${cap(kin && /^(муж|жена|сын|дочь|отец|мать|брат|сестра)$/.test(kin) ? kin : first(off))} по ночам работает, ${home}.` : `${cap(home)}.`;
}
/** Why he would rather not where he is heard. */
function known(k: Case, p: Person): string {
  if (/автобус/.test(p.job?.title ?? '')) return 'Я вожу автобус. По расписанию. Угадайте, кто ещё знает моё расписание.';
  if (p.haunt === k.b.id) return `Я бываю ${placeIn(k.b.name, 'where')} каждую неделю. Они тоже.`;
  return p.job ? `Я работаю ${placeIn(p.job.where, 'where')}. Это тут каждый знает. И они знают.` : 'Меня тут каждый в лицо знает. И они тоже.';
}

/** Pressed before his own, he holds to what he has said (`hushed`, street.ts), louder. */
const again = (k: Case, p: Person) => [
  'Ничего. Повторить погромче, чтобы все слышали? Ничего.', 'Спиной, говорю. Вот так. И весь вечер так.', 'Петарды. Тут каждую неделю петарды. Правда же?',
  'В телефон, говорю. Все слышали? В телефон.', 'Темно было, говорю. Все слышали? Темно.'][(p.id + k.n) % 5];
/** He does not speak: what he says instead, and in it what he is afraid of. */
export function refusal(k: Case, city: City, p: Person, now: Now): string {
  const V = k.victim, key = keyOf(k, city, p);
  if (key === 'arrest') return now === 'station' ? 'А мне всё равно, кто здесь слышит. Пока они гуляют по улице, а вы сидите тут, я ничего не знаю. Посадите хоть одного, тогда спросите.'
    : `Сегодня ${first(V)}. Завтра тот, кто болтал с вами. Я не боюсь, я считать умею.`;
  if (key === 'station') return now === 'crowd' ? again(k, p) : `Тише. ${near(k, city, p)} Здесь я ничего не видел${he(p, '', 'а')}.`;
  if (key === 'home') return known(k, p);
  return now === 'home' ? `${household(k, city, p)} Вы спросите и уйдёте. А дверь у нас одна.` : 'Не надо так громко. Вы сейчас уедете, а мне мимо них домой идти.';
}
/** The three things he can be offered; `ok`: he takes it. */
export type Offer = 'station' | 'home' | 'guard';
export const OFFERS: Record<Offer, string> = { station: 'Поговорим в Отделе?', home: 'Поговорим у вас дома?', guard: 'Поставить патрульного у вашей двери?' };
export function offered(k: Case, city: City, p: Person, o: Offer): { text: string; ok: boolean } {
  const key = keyOf(k, city, p);
  if (o === 'station') return key === 'guard' ? { ok: false, text: 'В Отдел? Чтобы все видели, куда я хожу? Нет. А домой я потом как?' }
    : { ok: true, text: key === 'station' ? `Только бумагой. Чтобы все видели, что я не ${he(p, 'сам', 'сама')}.` : key === 'arrest' ? 'Присылайте бумагу. Посижу. Молчать я и там могу.' : 'Можно и в Отделе. Вызывайте, приду.' };
  if (o === 'home') return key === 'home' ? { ok: true, text: 'Приходите. Дома я разговорчивее.' }
    : { ok: false, text: key === 'guard' ? `Дома не лучше. ${household(k, city, p)} Кто нас ночью услышит?` : `Дома? ${near(k, city, p)}` };
  return key === 'guard' ? { ok: true, text: 'До утра? Настоящий, в форме? Тогда приходите, как он встанет. При нём поговорим.' }
    : { ok: false, text: mate(k, p) ? 'Легавого к моей двери? Вы мне приговор подписать хотите?' : 'Не надо. С патрульным у двери вопросов больше, чем без него.' };
}

/** What he saw, once he speaks. */
export function tale(k: Case, city: City, p: Person): Say {
  const K = k.killer, V = k.victim, s = sightOf(k, city, p), she = he(K, 'он', 'она'), a = he(K, '', 'а'), wear = `${inWear(K)}, ${headWear(K)}`;
  if (keyOf(k, city, p) === 'arrest') return just(`Значит, взяли. Хорошо. ${cap(she)} выстрелил${a} и не ${he(K, 'побежал', 'побежала')}. ${secs(s.stayed)} ${he(K, 'стоял', 'стояла')} и ${he(K, 'смотрел', 'смотрела')} на нас. ${first(V)} уже лежит, а ${he(K, 'этот', 'эта')} решает, надо ли ещё.`);
  const wait = s.waited === null ? '' : ` ${secs(s.waited)} ${he(K, 'стоял', 'стояла')}, будто кого-то ${he(K, 'ждал', 'ждала')}.`;
  if (s.knows) return just(`${cap(she)} ${he(K, 'подошёл', 'подошла')} по тротуару, ${wear}. ${he(K, 'Встал', 'Встала')} ${steps(s.gun)} от меня.${wait} Я ещё ${he(p, 'подумал', 'подумала')}: чего ${he(K, 'ему', 'ей')} тут надо? И три хлопка.`);
  return just(`${figure(K)}, ${tallWord(K.height, K.sex === 'f')}, ${beside(K, p)}, ${wear}.${wait} Потом три выстрела, и ${he(K, 'побежал', 'побежала')} ${s.ran}.`);
}
/** One of theirs is held, and not the right one: he does not say so. He says enough. */
export function wrongOne(k: Case, p: Person, held: Person): string {
  const K = k.killer, d = K.height - held.height, who = (q: Person) => figure(q).toLowerCase();
  const hint = K.sex !== held.sex ? `Но ${he(K, 'стрелял', 'стреляла')} ${who(K)}, а не ${who(held)}.`
    : Math.abs(d) >= 8 ? `Но ${he(K, 'тот, кто стрелял', 'та, что стреляла')}, ${Math.abs(d) >= 18 ? 'на голову ' : 'заметно '}${d < 0 ? 'ниже' : 'выше'}.` : `Но и что это ${he(held, 'он', 'она')}, вы от меня не услышите.`;
  return `${first(held)}? Поздравляю, хоть ${he(held, 'один', 'одна')} по улице не ходит. Я не говорил${he(p, '', 'а')}, что вы ошиблись. ${hint} Ищите дальше. А ${he(held, 'этого', 'эту')} подержите, мне так спокойнее.`;
}
/** Who it was: a name from one of his own, from a stranger a reason why there is none. */
export function whoItWas(k: Case, city: City, p: Person): Say {
  const K = k.killer, s = sightOf(k, city, p);
  if (s.knows) return { text: `${K.name}. Мы их всех в лицо знаем, а они нас. В этом-то и беда.`, tags: [{ cat: 'opp', about: K.id }], who: [K] };
  return just(`Нет. ${s.dark ? `Фонарь далеко, а ${he(K, 'он', 'она')} до света не ${he(K, 'дошёл', 'дошла')}.` : 'Воротник поднят, один нос видно.'} По фигуре узна${he(p, 'л', 'ла')} бы, по лицу нет.`);
}
/** Shown the three the laboratory has named: he goes by the figure. */
export function picks(k: Case, p: Person): Say {
  const K = k.killer, a = fits(k).slice().sort((x, y) => x.id - y.id), saw = he(p, 'видел', 'видела');
  if (a.length === 1) return { text: `Вот ${he(K, 'этот', 'эта')}: ${K.name}. И рост, и одежда. Лица не ${saw}, но остальные двое точно не подходят.`, tags: [{ cat: 'opp', about: K.id }], who: [K] };
  if (a.length === 2) { const no = k.suspects.map((x) => x.p).find((q) => !a.includes(q))!; return { text: `Кто-то из этих двоих: ${a.map((q) => q.name).join(' или ')}. Издалека одинаковые. А ${no.name} точно нет.`, tags: [], who: [...a, no] }; }
  return just('Издалека они все одинаковые. Не возьмусь.');
}
/** Whom else he saw standing there: only strangers to the whole business, by name if he knows it. */
export function others(k: Case, city: City, p: Person): Say {
  const w = locate(city, p, k.tk), q = those(k, city).filter((x) => x !== p && !mate(k, x)).map((x) => ({ x, w: locate(city, x, k.tk) })).sort((a, b) => Math.hypot(a.w.x - w.x, a.w.y - w.y) - Math.hypot(b.w.x - w.x, b.w.y - w.y))[0];
  if (!q) return just(mate(k, p) ? 'Только наши. Их спрашивать без толку, вы же видели.' : 'Только их компания. Больше никого.');
  const { x } = q, smoke = q.w.place?.what.startsWith('курит'), doing = smoke ? he(x, 'курил', 'курила') : he(x, 'проходил', 'проходила'), at = smoke ? 'у двери' : 'мимо';
  if (p.links.some((l) => l.to === x.id)) return { text: `${x.name}, ${at} ${doing}. Спросите, только не при всех.`, tags: [], who: [x] };
  return just(`${cap(at)} ${doing} ${he(x, 'мужчина', 'женщина')} ${inWear(x)}. Имени не знаю. Если спросите, то не при всех.`);
}
export const whyMum = (k: Case, p: Person) => (mate(k, p) ? 'При своих? Они бы кивнули. А потом спросили бы, о чём мы с вами так хорошо поговорили.' : 'Потому что я туда ещё вернусь. А они там уже стоят.');


// ---- the talks, and who is on his way to the station ----

/** `call`: the paper is sent; `go`: on his way; `on`: he sits there. `plan`: his own evening, to go back to. */
interface Visit { p: Person; phase: 'call' | 'go' | 'on'; at: number; plan: Seg[]; met: boolean; /** In the interview room; else by the entrance. */ sits?: boolean }
export interface SilenceSave { told: number[]; visits: { p: number; phase: Visit['phase']; at: number; plan: SegSave[]; met: boolean; sits?: boolean }[] }
type Ask = { key: string; text: string; short?: string; ask: () => Answer };

const WAITS = 'ждёт: Отдел';
/** From the paper to his setting out; how long he waits there; how far his own can hear him; game s and tiles. */
const PAPER = 120, PATIENCE = 2 * 3600, EAR = 10;
const LOOSE = ['под конвоем', 'в машине полиции', 'бежит', 'в розыске', 'отстреливается', 'отбивается', 'ждёт патруль'];

export class Silence {
  private told = new Set<number>();
  private visits: Visit[] = [];

  constructor(private ui: CaseUI) {}

  private get city() { return this.ui.h.city; }
  key(p: Person) { return keyOf(this.ui.k, this.city, p); }
  /** He has said what he saw. */
  open(p: Person) { return this.told.has(p.id); }

  /** Who hears him, and where he is. */
  now(p: Person): Now {
    const { ui, city } = this, k = ui.k, t = ui.h.now(), w = locate(city, p, t);
    if (those(k, city).some((q) => { if (q === p || !mate(k, q) || q.gone) return false; const v = locate(city, q, t); return v.b === w.b && (w.b < 0 || v.f === w.f) && Math.hypot(v.x - w.x, v.y - w.y) < EAR; })) return 'crowd';
    const A = ui.arrested;
    if (this.key(p) === 'arrest' && A && A.gang === k.street!.gang && !LOOSE.includes(ui.whereHeld(A))) return A === k.killer ? 'held' : 'wrong';
    if (w.b === ui.police.id) return 'station';
    if (p.home === null || !(ui.h.inDoorway?.(p) || this.isHome(p, w))) return 'out';
    return ui.posts.guards(p.home) ? 'guard' : 'home';
  }
  private isHome(p: Person, w: { b: number; f: number; x: number; y: number }) {
    const u = this.city.units[p.home!], b = this.city.buildings[u.b];
    if (w.b !== b.id) return false;
    const fl = b.floors[w.f], ri = fl.room[Math.floor(w.y - b.y) * b.w + Math.floor(w.x - b.x)];
    return ri >= 0 && fl.rooms[ri].unit === u.id;
  }

  /** His first words where he agreed to talk: he knows who has come, and why. */
  hello(p: Person): string | null {
    if (!this.ui.k.street || this.open(p)) return null;
    const key = this.key(p), now = this.now(p), did = (o: Offer) => this.ui.wasAsked(`${p.id}:offer-${o}`);
    if (now === 'station' && this.visits.some((v) => v.p === p && v.phase === 'on')) return key === 'station' ? 'Дверь закрыта? Точно?' : key === 'arrest' ? `Бумага ваша пришла. Я ${he(p, 'пришёл', 'пришла')}. Что ещё?` : 'Быстро вы. Слушаю.';
    if (key === 'guard' && did('guard')) return now === 'guard' ? 'Он правда будет стоять до утра?' : now === 'home' ? 'Вы один? А патрульный где?' : null;
    return key === 'home' && did('home') && now === 'home' ? 'А, это вы. Только вполголоса.' : null;
  }

  /** What he is asked past «did you see anything»: the same of each of them, whatever he will say. */
  asks(p: Person): Ask[] {
    const { ui, city } = this, k = ui.k, key = this.key(p), id = `${p.id}`;
    if (!key || !ui.wasAsked(`${id}:saw`)) return [];
    const now = this.now(p), out: Ask[] = [], visit = this.visits.find((v) => v.p === p), here = () => { if (visit?.phase === 'on') visit.met = true; };
    if (this.open(p)) {
      if (now === 'crowd') return [];
      out.push({ key: 'who-was', text: 'Вы узнали, кто стрелял?', ask: () => whoItWas(k, city, p) });
      if (!mate(k, p) && ui.notes.some((n) => n.key === 'lab:casing')) out.push({ key: 'who-of', text: 'Вот снимки троих. Кто-то из них?', ask: () => picks(k, p) });
      out.push({ key: 'who-else', text: 'Кто ещё это видел?', ask: () => others(k, city, p) }, ...(key === 'arrest' ? [{ key: 'who-oath', text: 'Повторите это в суде?', ask: () => just(`Повторю. Пока ${he(k.killer, 'он', 'она')} сидит, повторю сколько надо. Это за ${nameIn(k.victim, 'acc').split(' ')[0]}.`) }] : []), { key: 'why-mum', text: 'Почему сразу не сказали?', ask: () => just(whyMum(k, p)) });
      return out;
    }
    const s = sightOf(k, city, p), held = ui.arrested;
    out.push({
      key: `tell:${now}`, text: now === 'crowd' || now === 'out' ? (s.body <= 6 ? `Вы стояли ${steps(s.body)} от ${he(k.victim, 'него', 'неё')}.` : 'Вы были там, когда стреляли.') : now === 'held' || now === 'wrong' ? `${held!.name} в камере.` : 'Нас никто не слышит. Что вы видели?',
      ask: () => {
        here();
        if (speaks(key, now)) { this.told.add(p.id); return tale(k, city, p); }
        return just(now === 'wrong' ? wrongOne(k, p, held!) : refusal(k, city, p, now));
      },
    });
    if (!ui.wasAsked(`${id}:tell`)) return out;
    const offer = (o: Offer) => out.push({ key: `offer-${o}`, text: OFFERS[o], ask: () => { const a = offered(k, city, p, o); if (a.ok) this.take(p, o); return just(a.text); } });
    if (!visit && now !== 'station') offer('station');
    if (p.home !== null) {
      if (now === 'crowd' || now === 'out') offer('home');
      if (!ui.posts.guards(p.home, true) && now !== 'station') offer('guard');
    }
    return out;
  }
  private take(p: Person, o: Offer) {
    const { ui } = this;
    if (o === 'station') { this.vacate(p); this.visits.push({ p, phase: 'call', at: ui.h.now() + PAPER, plan: [], met: false }); }
    if (o === 'guard') ui.posts.guard(p);
    ui.renderBoard();
  }
  /** What he, having spoken, says of the one who fired, asked of that one or shown the picture: he knows him by sight. */
  names(p: Person, q: Person): boolean { return q === this.ui.k.killer && this.open(p) && mate(this.ui.k, p) && this.now(p) !== 'crowd'; }

  // ---- to the station and back ----

  private busy(p: Person) { const { ui } = this; return ui.talking === p || p.held !== undefined || !!p.away || ui.takedown.holds(p); }
  /** No way begins there: on the stairs, in a car, out of the district. */
  private between(p: Person, t: number) {
    const w = locate(this.city, p, t), b = w.b >= 0 && w.moving ? this.city.buildings[w.b] : null;
    return !!w.car || w.place?.k === 'edge' || (!!b && !indoorPath(b, { f: w.f, x: Math.floor(w.x - b.x), y: Math.floor(w.y - b.y) }, 'door'));
  }
  /** The chair in the interview room; taken by the one under arrest, a place by the entrance. */
  private seat(): Place & { k: 'in' } {
    const { ui } = this, B = ui.police, c = ui.arrested && ui.ending.whereIs(ui.arrested) === 'в допросной' ? null : ui.ending.chair;
    if (c) return { k: 'in', b: B.id, f: c.f, x: c.x, y: c.y, unit: -1, what: WAITS, pose: 'sit', side: c.side };
    const s = standBy(B, 0, B.door.x + 0.5, B.door.y + 0.5, 3, () => true)!;
    return { k: 'in', b: B.id, f: s.f, x: s.x, y: s.y, unit: -1, what: WAITS };
  }
  /** The chair is wanted for another: whoever waits there, or is on his way, goes back to his own. */
  vacate(but?: Person) { for (const v of this.visits) if (v.p !== but) { v.met = true; v.at = -Infinity; } }

  tick(t: number) {
    const { ui, city } = this;
    for (const v of [...this.visits]) {
      const { p } = v, off = ui.closed || p.gone, drop = () => { this.visits = this.visits.filter((x) => x !== v); ui.renderBoard(); };
      // Not his own master any more.
      if (ui.arrested === p || ui.jailed?.p === p) { drop(); continue; }
      const done = off || v.at === -Infinity;
      if (v.phase === 'call') {
        if (done) { drop(); continue; }
        if (t < v.at || this.visits.some((x) => x !== v && x.phase !== 'call') || this.busy(p) || this.between(p, t)) continue;
        v.plan = p.segs!;
        const to = this.seat(), w = travel(city, p, t, to);
        v.sits = to.pose === 'sit';
        p.segs = [...cutAt(p.segs!, t), ...w.segs];
        v.phase = 'go'; v.at = w.t;
        continue;
      }
      if (v.phase === 'go' && !done && t >= v.at) {
        v.phase = 'on';
        ui.ring(ui.dispatcher, `Диспетчер. ${p.name} в Отделе. ${he(p, 'Пришёл', 'Пришла')} по вашей бумаге, ждёт ${v.sits ? 'в допросной' : 'у входа'}.`);
        ui.renderBoard();
      }
      const left = v.phase === 'on' && ((v.met && ui.h.det.b !== ui.police.id) || t > v.at + PATIENCE);
      if ((done || left) && !this.busy(p) && !this.between(p, t)) { p.segs = [...cutAt(p.segs!, t), ...backTo(city, p, v.plan, t)]; drop(); }
    }
  }
  /** Whoever the detective is waited for by, for the board: at the station, or at home with a man at the door. */
  get waits(): { p: Person; at: 'way' | 'station' | 'guard' }[] {
    const { ui } = this;
    if (!ui.k.street || ui.closed) return [];
    const v = this.visits.filter((x) => !x.met && !this.open(x.p)).map((x) => ({ p: x.p, at: x.phase === 'on' ? 'station' as const : 'way' as const }));
    return [...v, ...those(ui.k, this.city).filter((p) => p.home !== null && this.key(p) === 'guard' && !this.open(p) && ui.posts.guards(p.home)).map((p) => ({ p, at: 'guard' as const }))];
  }
  /** Who has spoken, in the order they did. */
  get spoke(): Person[] { return [...this.told].map((id) => this.city.people[id]); }

  save(): SilenceSave { return { told: [...this.told], visits: this.visits.map((v) => ({ ...v, p: v.p.id, at: v.at === -Infinity ? 0 : v.at, plan: packSegs(v.plan, () => -1) })) }; }
  load(s: SilenceSave | undefined) {
    this.told = new Set(s?.told);
    this.visits = (s?.visits ?? []).map((v) => ({ ...v, p: this.city.people[v.p], plan: unpackSegs(v.plan, () => undefined) }));
  }
}

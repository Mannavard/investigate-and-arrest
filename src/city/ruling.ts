/**
 * A death called in as a suicide (staged.ts): what it was is for the detective to say. He goes over the place first,
 * the papers, the neighbours, the cameras; nobody else is sent for. Then he calls Harris over the radio. For a
 * murder he has to name two of his notes that cannot both be; from there it is a case like any other. If he says she
 * did it herself, the case is closed, and nothing tells him whether he was right: it stays in the city's record.
 * Where it was a suicide indeed (own.ts), the experts find nobody's hand in it, and he may take his word back.
 *
 * Draft wording.
 */
import type { CaseUI, Host } from './caseui';
import type { Choice, Dialogue } from './dialogue';
import { gist } from './prosecutor';
import { KNOWN, explained, type Odd } from './own';
import { AGREED, unfit } from './staged';
import { cap, he, hhmm } from './words';
import type { Note } from './case';

export interface RulingSave { ruled: 'murder' | 'suicide' | 'held' | null; done?: { at: number; from: number; up: boolean; again?: true } }

/** So many wrong pairs in one call, and he sends the detective back to look. */
const GUESSES = 3;
const NOT = ['И что? Одно другому не мешает.', 'Не вижу, где тут не сходится.', 'Это бывает и просто так. Ещё?'];

/** A source within a sentence: a name keeps its capitals, «Камеры» does not. */
const low = (src: string) => (/^\S+ [А-ЯЁ]/.test(src) ? src : src.toLowerCase());

export class Ruling {
  ruled: RulingSave['ruled'] = null;
  /** Closed as a suicide: when, the points before it, and whether the page about it is still up. */
  done: NonNullable<RulingSave['done']> | null = null;
  private miss = 0;
  /** Of one who is missing: that he is kept somewhere, not that he is dead. */
  private kept = false;
  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  /** Nobody has said yet what it was. */
  get open() { return !!this.ui.k.staged && !this.ruled; }
  /** Not a murder, as far as anybody knows: not said yet, or said to be none. */
  get quiet() { return this.open || this.suicide || this.missing; }
  /** One is gone, and nobody has said that he is dead (hunt.ts). */
  get missing() { return !!this.ui.k.lost && this.ruled !== 'murder' && this.ui.rescue.saved === null; }
  get suicide() { return this.ruled === 'suicide'; }
  /** He has seen enough to have an opinion. */
  get wanted() { return this.missing ? this.ui.hunt.wanted : this.open && !this.ui.closed && this.has('patrol') && this.has('body') && this.has('paper:farewell'); }
  /** Called a murder, and the examiner or the laboratory has found that nobody else was there. */
  get again() { return this.ruled === 'murder' && !!this.ui.k.staged?.own && !this.ui.closed && (this.has('wound') || this.has('lab:weapon')); }
  private has(key: string) { return this.ui.notes.some((n) => n.key === key); }

  ask() {
    const V = this.ui.k.victim, shut = () => this.dlg.close();
    this.miss = 0;
    if (this.ui.k.lost) { this.gone(); return; }
    this.dlg.choose(this.ui.harris, `Харрис. Патрульный говорит, ${he(V, 'сам', 'сама')}. А ты что скажешь?`, [
      { text: 'Это убийство.', run: () => this.first('Тогда назови две записи, которые не сходятся. С чего начнём?') },
      { text: `${he(V, 'Он сам', 'Она сама')}. Дело можно закрывать.`, run: () => this.sure() },
      { text: 'Ещё не знаю.', run: () => this.dlg.show([{ who: this.ui.harris, text: 'Тогда смотри дальше. Звони, когда решишь.' }]) },
    ], shut, 'Убрать рацию');
  }

  /** The same of one who is missing: that he is dead, before anybody has seen him so. */
  private gone() {
    const V = this.ui.k.victim;
    this.dlg.choose(this.ui.harris, `Харрис. Взрослый человек ушёл из дома, это не преступление. Что у тебя?`, [
      { text: `${he(V, 'Его', 'Её')} убили.`, run: () => this.first('Без тела? Тогда назови две записи, которые не сходятся. С чего начнём?', false) },
      { text: `${he(V, 'Его', 'Её')} держат силой.`, run: () => this.first('Похищение? Это серьёзно. Назови две записи, из которых это видно. С чего начнём?', true) },
      { text: 'Пока ничего.', run: () => this.dlg.show([{ who: this.ui.harris, text: 'Тогда ищи дальше. Такие обычно находятся сами, у друзей на диване.' }]) },
    ], () => this.dlg.close(), 'Убрать рацию');
  }

  /** He was wrong, and the experts have said so. */
  reconsider() {
    const { ui } = this, V = ui.k.victim;
    // Nobody is on his way to take a man in, or running from it.
    if (ui.takedown.busy || ui.wild) { this.dlg.show([{ who: ui.harris, text: 'Сначала закончи с задержанием. Потом поговорим.' }]); return; }
    this.dlg.choose(ui.harris, `Харрис. Мне звонили из лаборатории: чужих следов нет. Значит, всё-таки ${he(V, 'сам', 'сама')}?`, [
      { text: `Да, ${he(V, 'сам', 'сама')}. Я ошибся.`, run: () => this.sure(true) },
      { text: 'Нет. Я ещё поработаю.', run: () => this.dlg.show([{ who: ui.harris, text: 'Работай. Но не ищи того, кого нет.' }]) },
    ], () => this.dlg.close(), 'Убрать рацию');
  }

  /** What can be named: what he has seen, read and been told, the latest last. Fingers have a tab of their own. */
  /** Of one who is missing: only what was seen or done that evening. */
  private notes() { if (this.ui.k.lost) return this.ui.notes.filter((n) => /^(cam:|bank:statement|lost:phone|talk:\d+:(lost|msg|seen|here|row|called|call|rang):|held:knock)/.test(n.key)); return this.ui.notes.filter((n) => n.kind !== 'lab' && !/^(fp|roll|ident|bank)/.test(n.key)); }
  private row(n: Note, run: () => void): Choice { const L = this.ui.k.lost, text = L && n.key === 'bank:statement' ? `Банк: в ${hhmm(L.atm)} со счёта сняли ${L.sum}, осталось ${L.rest}.` : cap(gist(n)).replace(/\n/g, ' '); return { text, more: text, run }; }
  private first(line: string, kept = this.kept) { this.kept = kept; this.dlg.choose(this.ui.harris, line, this.notes().map((n) => this.row(n, () => this.second(n))), () => this.ask(), 'Назад', {}); }
  private second(a: Note) { this.dlg.choose(this.ui.harris, this.kept ? 'Так. И что ещё на это указывает?' : 'Так. И с чем это не сходится?', this.notes().filter((n) => n !== a).map((n) => this.row(n, () => this.weigh(a, n))), () => this.first(this.kept ? 'Начнём сначала. Что на это указывает?' : 'Начнём сначала. Что не сходится?'), 'Назад', {}); }

  private weigh(a: Note, b: Note) {
    if (this.ui.k.lost) { this.weighGone(a, b); return; }
    const { ui } = this, V = ui.k.victim, sign = unfit(ui.k, a.key, b.key);
    if (!sign) {
      if (++this.miss < GUESSES) { this.first(NOT[(this.miss - 1) % NOT.length]); return; }
      this.dlg.show([{ who: ui.harris, text: 'Хватит гадать. Вернись, посмотри ещё раз и поговори с соседями. Потом позвонишь.' }]);
      return;
    }
    if (explained(ui.k, sign, ui.notes)) { this.first(KNOWN[sign as Odd]); return; }
    this.ruled = 'murder';
    ui.ruledMurder();
    ui.note('scene', 'Решение', `Это убийство. Не сходится: ${low(a.src)} и ${low(b.src)}. ${AGREED[sign](V)}`, [], 'ruling');
    ui.renderBoard();
    this.dlg.show([
      { who: ui.harris, text: AGREED[sign](V) },
      { who: ui.harris, text: 'Хорошо. С этой минуты это убийство, и оно твоё. Вызывай криминалистов, пусть забирают всё.' },
    ]);
  }

  private weighKept(a: Note, b: Note) {
    const { ui } = this, yes = ui.rescue.weigh(a, b);
    if (!yes) {
      if (++this.miss < GUESSES) { this.first(['Из этого видно, что человек ушёл. А что его держат, не видно.', 'Может быть. А может, и нет. Мне нужно крепче.'][(this.miss - 1) % 2]); return; }
      this.dlg.show([{ who: ui.harris, text: 'Хватит гадать. Если его держат, кто-то об этом знает. Поговори с людьми ещё раз. Потом позвонишь.' }]);
      return;
    }
    this.ruled = 'held';
    ui.note('scene', 'Решение', `Это похищение. ${a.src} и ${low(b.src)}: ${yes}`, [], 'ruling:held');
    ui.focusQ = null;
    ui.renderBoard();
    this.dlg.show([
      { who: ui.harris, text: yes },
      { who: ui.harris, text: `Значит, ${he(ui.k.victim, 'он ещё жив', 'она ещё жива')}. Бегом к Торну, он подпишет вход в квартиру. Потом группа, по рации. ${ui.rescue.called ? 'И смотри на часы: срок в шесть утра.' : 'Сколько у нас времени, никто не знает. Считай, что его нет.'}` },
    ]);
  }

  private weighGone(a: Note, b: Note) {
    if (this.kept) { this.weighKept(a, b); return; }
    const { ui } = this, w = ui.hunt.weigh(a, b);
    if (!w || 'no' in w) {
      if (++this.miss < GUESSES) { this.first(w ? w.no : NOT[(this.miss - 1) % NOT.length]); return; }
      this.dlg.show([{ who: ui.harris, text: `${w ? `${w.no} ` : ''}Хватит гадать. Посмотри ещё раз, что было в тот вечер по часам. Потом позвонишь.` }]);
      return;
    }
    this.ruled = 'murder';
    ui.ruledMurder();
    ui.note('scene', 'Решение', `Это убийство. Не сходится: ${low(a.src)} и ${low(b.src)}. ${w.yes}`, [], 'ruling');
    ui.hunt.begin();
    ui.renderBoard();
    this.dlg.show([
      { who: ui.harris, text: w.yes },
      { who: ui.harris, text: 'Плохо дело. С этой минуты это убийство. Иди к Торну за ордером и ищи тело: без него он спросит вдвое строже.' },
    ]);
  }

  private sure(again = false) {
    const V = this.ui.k.victim;
    if (!this.ui.identified) { this.dlg.show([{ who: this.ui.harris, text: `А как ${he(V, 'его', 'её')} зовут? Без имени не закрою. Узнай и звони.` }]); return; }
    this.dlg.choose(this.ui.harris, `Уверен? Тогда пишу: ${he(V, 'сам', 'сама')}. Дело закроем сегодня же, и назад его не вернуть.`, [
      { text: 'Уверен. Закрывайте.', run: () => this.close(again) },
      { text: 'Подождите. Я ещё посмотрю.', run: () => this.dlg.close() },
    ], () => (again ? this.reconsider() : this.ask()), 'Назад', {});
  }
  private close(again: boolean) {
    const { ui } = this, V = ui.k.victim;
    this.ruled = 'suicide';
    this.done = { at: this.h.now(), from: ui.ruledSuicide(POINTS), up: true, ...(again && { again: true as const }) };
    ui.note('scene', 'Решение', `${again ? 'Решение изменено. ' : ''}${he(V, 'Он сам', 'Она сама')}. Дело закрыто.`, [], again ? 'ruling:again' : 'ruling');
    ui.renderBoard();
    this.dlg.show([{ who: ui.harris, text: again ? 'Бывает. Хуже, когда не звонят. Родным скажу я.' : 'Понял. Родным позвоню я. Поезжай домой, детектив.' }], () => { this.dlg.close(); ui.showRuled(); });
  }

  save(): RulingSave { return { ruled: this.ruled, ...(this.done && { done: this.done }) }; }
  load(s: RulingSave | undefined) { this.ruled = s?.ruled ?? null; this.done = s?.done ?? null; }
}
/** For a case closed without a court. */
export const POINTS = 1;

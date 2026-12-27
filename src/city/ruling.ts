/**
 * A death called in as a suicide (staged.ts): what it was is for the detective to say. He goes over the place first,
 * the papers, the neighbours, the cameras; nobody else is sent for. Then he calls Harris over the radio. For a
 * murder he has to name two of his notes that cannot both be; from there it is a case like any other. If he says she
 * did it herself, the case is closed, and nothing tells him whether he was right: it stays in the city's record.
 *
 * Draft wording.
 */
import type { CaseUI, Host } from './caseui';
import type { Choice, Dialogue } from './dialogue';
import { gist } from './prosecutor';
import { AGREED, unfit } from './staged';
import { cap, he } from './words';
import type { Note } from './case';

export interface RulingSave { ruled: 'murder' | 'suicide' | null; done?: { at: number; from: number; up: boolean } }

/** So many wrong pairs in one call, and he sends the detective back to look. */
const GUESSES = 3;
const NOT = ['И что? Одно другому не мешает.', 'Не вижу, где тут не сходится.', 'Это бывает и просто так. Ещё?'];

export class Ruling {
  ruled: RulingSave['ruled'] = null;
  /** Closed as a suicide: when, the points before it, and whether the page about it is still up. */
  done: NonNullable<RulingSave['done']> | null = null;
  private miss = 0;
  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  /** Nobody has said yet what it was. */
  get open() { return !!this.ui.k.staged && !this.ruled; }
  /** Not a murder, as far as anybody knows: not said yet, or said to be none. */
  get quiet() { return this.open || this.suicide; }
  get suicide() { return this.ruled === 'suicide'; }
  /** He has seen enough to have an opinion. */
  get wanted() { return this.open && !this.ui.closed && this.has('patrol') && this.has('body') && this.has('paper:farewell'); }
  private has(key: string) { return this.ui.notes.some((n) => n.key === key); }

  ask() {
    const V = this.ui.k.victim, shut = () => this.dlg.close();
    this.miss = 0;
    this.dlg.choose(this.ui.harris, `Харрис. Патрульный говорит, ${he(V, 'сам', 'сама')}. А ты что скажешь?`, [
      { text: 'Это убийство.', run: () => this.first('Тогда назови две записи, которые не сходятся. С чего начнём?') },
      { text: `${he(V, 'Он сам', 'Она сама')}. Дело можно закрывать.`, run: () => this.sure() },
      { text: 'Ещё не знаю.', run: () => this.dlg.show([{ who: this.ui.harris, text: 'Тогда смотри дальше. Звони, когда решишь.' }]) },
    ], shut, 'Убрать рацию');
  }

  /** What can be named: what he has seen, read and been told, the latest last. Fingers have a tab of their own. */
  private notes() { return this.ui.notes.filter((n) => n.kind !== 'lab' && !/^(fp|roll|ident|bank)/.test(n.key)); }
  private row(n: Note, run: () => void): Choice { const text = cap(gist(n)).replace(/\n/g, ' '); return { text, more: text, run }; }
  private first(line: string) { this.dlg.choose(this.ui.harris, line, this.notes().map((n) => this.row(n, () => this.second(n))), () => this.ask(), 'Назад', {}); }
  private second(a: Note) { this.dlg.choose(this.ui.harris, 'Так. И с чем это не сходится?', this.notes().filter((n) => n !== a).map((n) => this.row(n, () => this.weigh(a, n))), () => this.first('Начнём сначала. Что не сходится?'), 'Назад', {}); }

  private weigh(a: Note, b: Note) {
    const { ui } = this, V = ui.k.victim, sign = unfit(ui.k, a.key, b.key);
    if (!sign) {
      if (++this.miss < GUESSES) { this.first(NOT[(this.miss - 1) % NOT.length]); return; }
      this.dlg.show([{ who: ui.harris, text: 'Хватит гадать. Вернись, посмотри ещё раз и поговори с соседями. Потом позвонишь.' }]);
      return;
    }
    this.ruled = 'murder';
    ui.ruledMurder();
    ui.note('scene', 'Решение', `Это убийство. Не сходится: ${a.src.toLowerCase()} и ${b.src.toLowerCase()}. ${AGREED[sign](V)}`, [], 'ruling');
    ui.renderBoard();
    this.dlg.show([
      { who: ui.harris, text: AGREED[sign](V) },
      { who: ui.harris, text: 'Хорошо. С этой минуты это убийство, и оно твоё. Вызывай криминалистов, пусть забирают всё.' },
    ]);
  }

  private sure() {
    const V = this.ui.k.victim;
    if (!this.ui.identified) { this.dlg.show([{ who: this.ui.harris, text: `А как ${he(V, 'его', 'её')} зовут? Без имени не закрою. Узнай и звони.` }]); return; }
    this.dlg.choose(this.ui.harris, `Уверен? Тогда пишу: ${he(V, 'сам', 'сама')}. Дело закроем сегодня же, и назад его не вернуть.`, [
      { text: 'Уверен. Закрывайте.', run: () => this.close() },
      { text: 'Подождите. Я ещё посмотрю.', run: () => this.dlg.close() },
    ], () => this.ask(), 'Назад', {});
  }
  private close() {
    const { ui } = this, V = ui.k.victim;
    this.ruled = 'suicide';
    this.done = { at: this.h.now(), from: ui.ruledSuicide(POINTS), up: true };
    ui.note('scene', 'Решение', `${he(V, 'Он сам', 'Она сама')}. Дело закрыто.`, [], 'ruling');
    ui.renderBoard();
    this.dlg.show([{ who: ui.harris, text: 'Понял. Родным позвоню я. Поезжай домой, детектив.' }], () => { this.dlg.close(); ui.showRuled(); });
  }

  save(): RulingSave { return { ruled: this.ruled, ...(this.done && { done: this.done }) }; }
  load(s: RulingSave | undefined) { this.ruled = s?.ruled ?? null; this.done = s?.done ?? null; }
}
/** For a case closed without a court. */
export const POINTS = 1;

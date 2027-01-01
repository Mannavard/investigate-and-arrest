/**
 * How a case ends, all of it in the town and in talk: the man in custody is taken from his cell up to the interview
 * room and questioned there (the rules: grill.ts); the prosecutor asks his three questions at his own desk and says at
 * once what will hold (prosecutor.ts); what the detective has earned he gets there and then (solved.ts); the hearing is
 * next morning in the courtroom, for whoever comes; and the convict can be visited in the county jail afterwards.
 */
import { P } from './frame';
import type { CaseUI, Host } from './caseui';
import type { Cat, Note } from './case';
import type { Choice, Dialogue, Page, Speaker } from './dialogue';
import type { Side } from '../core/types';
import { FT, type Building, type Person, type Place } from './gen';
import {
  topicsOf, FULL, HELLO, LAWYER, LOOKS, against, answer, breaks, caughtLine, finish, kindIn, kindOf, make, manner, miss, movesOf, nameOf, newAsk, newDuo, nothing, reopen, reply, saying, show, speaker, table, word,
  type AskState, type Ctx, type Kind, type Side as Tone, type Topic, type Who,
} from './grill';
import type { Chair } from './mentor';
import { cutAt, indoorPath, iwalk, locate } from './move';
import { catsOf, NO_MOTIVE, answers, confessed, gist, grade, gradeNone, killedAt, outcome, question, remark, remarkNone, yearsWord, type Grade } from './prosecutor';
import { nameIn } from './speech';
import { he, hhmm } from './words';
import { world } from './world';

type Inside = Place & { k: 'in' };
interface Seat { b: number; f: number; x: number; y: number; side: Side }
/** The hearing to come: when, and what it will say. `sat`: he has been brought into the courtroom. */
interface Trial { p: number; at: number; years: number; owned: boolean; lines: string[]; sat: boolean }
/** What the detective was told of his work; `up`: the window is still on the screen. */
export interface Done { p: number; rows: [string, number][]; years: number; at: number; took: number; talked: number; lies: number; owned: boolean; from: number; up: boolean }
export interface EndingSave { asks: [number, AskState][]; left: number[]; trial: Trial | null; done: Done | null; visits: string[] }

const HOUR = 3600;
/** Whoever is not there half an hour after the start hears of it over the radio. */
const LATE = 0.5 * HOUR;
const ASKING = 'на допросе', IN_DOCK = 'в зале суда';

export class Ending {
  private asks = new Map<number, AskState>();
  /** Whose interrogation the detective has ended himself. */
  private left = new Set<number>();
  trial: Trial | null = null;
  done: Done | null = null;
  /** What a convict has been asked, by question. */
  private visits = new Set<string>();
  /** The day of the hearing as it was last written on the board. */
  private told = '';
  /** Told where to go once the hearing is on. */
  private called = false;

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  save(): EndingSave { return { asks: [...this.asks], left: [...this.left], trial: this.trial, done: this.done, visits: [...this.visits] }; }
  load(s: EndingSave | undefined) {
    this.asks = new Map(s?.asks.map(([id, a]) => [id, reopen(a, kindIn(this.ui.k, this.h.city.people[id]))]));
    this.left = new Set(s?.left);
    this.visits = new Set(s?.visits);
    this.trial = s?.trial ?? null;
    this.done = s?.done ?? null;
  }

  // ---- the interview room ----

  private room: { suspect: Seat; mine: Seat; gus: Seat | null } | null | undefined;
  /** The chair across the table from the detectives' two, and one of theirs. */
  private seats() {
    if (this.room !== undefined) return this.room;
    const b = this.ui.police;
    // The one by the cells before the one upstairs.
    for (const [f, fl] of b.floors.entries()) {
      for (const t of fl.furn.filter((q) => q.kind === 'itable')) {
        const ri = fl.room[t.y * b.w + t.x];
        const chairs = fl.furn.filter((q) => q.kind === 'chair' && fl.room[q.y * b.w + q.x] === ri && Math.abs(q.y - t.y) <= 1 && q.x >= t.x - 1 && q.x <= t.x + t.w);
        const up = chairs.filter((q) => q.y < t.y), down = chairs.filter((q) => q.y > t.y);
        const [one, two] = up.length === 1 ? [up, down] : [down, up];
        if (one.length !== 1 || !two.length) continue;
        const seat = (q: { x: number; y: number; side: Side }): Seat => ({ b: b.id, f, x: q.x, y: q.y, side: q.side });
        return (this.room = { suspect: seat(one[0]), mine: seat(two[0]), gus: two[1] ? seat(two[1]) : null });
      }
    }
    return (this.room = null);
  }

  /** The chair across the table: a witness waits in it too (silence.ts). */
  get chair(): Seat | null { return this.seats()?.suspect ?? null; }

  private whatOf(p: Person) { return locate(this.h.city, p, this.h.now()).place?.what ?? ''; }
  /** In the station and in his place there: a cell, or the chair. */
  private kept(p: Person) { const w = locate(this.h.city, p, this.h.now()); return this.ui.arrested === p && w.b === this.ui.police.id && !!w.place && !w.car; }
  /** What the detective has yet to do about it, for the board: null — it has been done. */
  asked(p: Person): string | null {
    const s = this.asks.get(p.id);
    if (!s || (!s.end && !this.left.has(p.id))) return null;
    return s.end === 'confess' ? he(p, 'Сознался.', 'Созналась.') : s.end === 'false' ? 'Оговор: подробностей не знает.' : s.caught.length ? `Поймано на лжи: ${s.caught.length}.` : 'Ничего нового.';
  }
  hint(p: Person) { return this.whatOf(p) === ASKING ? 'ждёт в допросной' : this.kept(p) ? 'в камере, можно вести в допросную' : 'ещё не в участке'; }
  whereIs(p: Person): string | null { const w = this.whatOf(p); return w === ASKING ? 'в допросной' : w === IN_DOCK ? 'в зале суда' : null; }

  /** Across the building on his own feet, and there he stays. */
  private walk(p: Person, to: Inside) {
    const { city } = this.h, now = this.h.now(), b = city.buildings[to.b], w = locate(city, p, now);
    p.held = undefined;
    const path = indoorPath(b, { f: w.f, x: Math.floor(w.x - b.x), y: Math.floor(w.y - b.y) }, to);
    const way = path && path.length > 1 ? iwalk(b, path, now) : null;
    p.segs = [...cutAt(p.segs ?? [], now), ...(way ? [way] : []), { k: 'stay', place: to, t0: way?.t1 ?? now, t1: Infinity }];
  }
  private lead(p: Person) {
    const s = this.seats(), gus = this.gusChair();
    this.ui.closeTalk();
    if (!s) { this.begin(p); return; }
    this.ui.silence.vacate();
    if (gus) this.ui.mentor?.come(gus);
    this.walk(p, { k: 'in', b: s.suspect.b, f: s.suspect.f, x: s.suspect.x, y: s.suspect.y, unit: -1, what: ASKING, pose: 'sit', side: s.suspect.side });
    this.wayUp();
    this.h.say(`${p.name}: ведут в допросную.`);
    this.ui.renderBoard();
  }
  /** The chair next to the detective's. */
  private gusChair(): Chair | null {
    const s = this.seats(), b = this.ui.police;
    return s?.gus ? { b: b.id, f: s.gus.f, x: b.x + s.gus.x + 0.5, y: b.y + s.gus.y + 0.5, dy: Math.sign(s.suspect.y - s.gus.y) || 1 } : null;
  }
  /** The dots to the detective's own chair. */
  wayUp() {
    const s = this.seats(), b = this.ui.police;
    if (s) this.ui.routeTo(b.door.x, b.door.y, 'ask', { b: b.id, f: s.mine.f, x: s.mine.x, y: s.mine.y });
  }
  private back(p: Person) { this.dlg.close(); if (this.whatOf(p) === ASKING) this.walk(p, this.ui.cellPlace() as Inside); this.ui.renderBoard(); }

  /** Spoken to: true — it is a talk of this file, not a witness's. `plain` opens the usual one. */
  takes(p: Person, plain: () => void): boolean {
    if (this.convict(p)) { this.visit(p); return true; }
    if (!this.kept(p) || this.ui.closed) return false;
    if (this.whatOf(p) === ASKING) { this.begin(p); return true; }
    const s = this.asks.get(p.id), over = !!s?.end;
    this.dlg.choose(this.ui.speakerOf(p), over ? (s!.end === 'lawyer' ? 'Только при адвокате.' : `Я уже всё сказал${he(p, '', 'а')}.`) : 'Что вам?', [
      ...(over ? [] : [{ text: s ? 'Продолжим в допросной.' : 'Пойдёмте в допросную.', run: () => this.lead(p) }]),
      ...(over ? [] : [{ text: 'Спросить здесь, через решётку.', run: plain }]),
      { text: 'Ничего. Сидите.', run: () => this.dlg.close() },
    ], () => this.dlg.close());
    return true;
  }

  // ---- the interrogation ----

  private ctx(p: Person): Ctx { return this.ui.askCtx(p); }
  private begin(p: Person) {
    const kind = kindIn(this.ui.k, p), had = this.asks.get(p.id), room = this.seats(), here = !!room && this.whatOf(p) === ASKING, chair = this.gusChair();
    if (here && this.h.det.f === room.mine.f) this.h.sit?.(this.ui.police.x + room.mine.x, this.ui.police.y + room.mine.y, 0, room.suspect.y - room.mine.y > 0 ? 1 : -1, true);
    const gus = here && !!chair && !!this.ui.mentor?.sit(chair);
    if (had) { this.menu(p, had.end ? 'Мне больше нечего сказать.' : 'Опять вы.'); return; }
    const s = newAsk(kind);
    // He has owned up already, when he was taken: only how it was is left.
    if (this.ui.notes.some((n) => n.key === `confess:${p.id}`)) s.guard = 0;
    const go = () => { this.asks.set(p.id, s); this.menu(p, s.guard ? HELLO[kind] : `Я же всё сказал${he(p, '', 'а')}. Чего вы ещё хотите?`); };
    const then = gus && s.guard ? () => this.roles(p, s, go) : go;
    this.dlg.show([{ who: null, text: LOOKS[kind](p) }], then, then);
  }
  /** Gus asks who presses today and who is the kind one. Left without an answer, it has not begun. */
  private roles(p: Person, s: AskState, go: () => void) {
    const gus = this.ui.mentor!.who();
    const pick = (bad: Who, alone: boolean, text: string) => () => { s.duo = newDuo(bad, alone); this.dlg.show([{ who: gus, text }], go, go); };
    this.dlg.choose(gus, `Присмотрись к ${he(p, 'нему', 'ней')}, пока ${he(p, 'он', 'она')} нас не слышит. Ну что, напарник, кто сегодня злой?`, [
      { text: 'Дави ты, Гас. Я успокою.', more: 'Гас кричит сильнее, но и терпение от него кончается быстрее.', run: pick('gus', false, 'Наконец-то. Я с утра не орал, даже врач забеспокоился.') },
      { text: 'Давить буду я. Ты успокаивай.', more: 'С Гасом отдыхают дольше: терпения вернётся больше.', run: pick('me', false, 'Добрый дедушка? Это я могу. Только не смейся, когда предложу кофе.') },
      { text: 'Я сам. Посиди рядом.', more: 'И давить, и успокаивать придётся одному. Сразу после крика доброму слову не поверят.', run: pick('me', true, 'Сижу и страшно молчу, это я умею. Надоест — всё равно буду молчать, но уже с выражением.') },
    ], () => this.dlg.close(), 'Подумать');
  }

  private face(p: Person, s: AskState, was: { guard: number; patience: number } = s): Speaker {
    const f = FULL[kindIn(this.ui.k, p)];
    return { ...this.ui.speakerOf(p), meters: [
      { name: 'Оборона', n: s.guard, max: f.guard, hit: Math.max(0, was.guard - s.guard), c: '#b07ac2' },
      { name: 'Терпение', n: s.patience, max: f.patience, hit: Math.max(0, was.patience - s.patience), c: P.amber },
    ] };
  }
  /** The last thing he said here. */
  private line = '';

  /** His line, and what can be done next. */
  private menu(p: Person, line: string | null, asked?: string, was?: { guard: number; patience: number }) {
    const s = this.asks.get(p.id)!, kind = kindIn(this.ui.k, p), c = this.ctx(p), who = this.face(p, s, was);
    if (line !== null) this.line = line;
    this.ui.renderBoard();
    if (s.end) { this.close(p, s, this.line, was); return; }
    const ch: Choice[] = [], more = manner(s, kind, p);
    if (!s.guard) ch.push({ text: 'Расскажите, как это было.', more, run: () => { const text = finish(s, kind, c); this.menu(p, text, 'Расскажите, как это было.'); } });
    if (topicsOf(c).some((x) => !s.said.includes(x))) ch.push({ text: 'Задать вопрос…', more, run: () => this.topics(p) });
    if (s.guard) {
      if (this.papers(p, s).length) ch.push({ text: 'Положить на стол улику…', more, run: () => this.evidence(p) });
      for (const side of ['bad', 'good'] as const) if (this.unsaid(s, kind, side).length) ch.push({
        text: side === 'bad' ? 'Надавить…' : 'Успокоить…', more, mark: s.duo.alone ? undefined : { text: speaker(s.duo, side) === 'gus' ? 'Гас' : 'вы', cls: 'dim' }, run: () => this.tone(p, side),
      });
    }
    if (!ch.length) ch.push({ text: 'Пока всё.', more, run: () => this.stop(p) });
    this.dlg.choose(who, this.line, ch, () => this.stop(p), 'Прервать допрос', line === null ? null : { asked });
  }
  /** He may rise from the table and come back to it: nothing is lost. */
  private stop(p: Person) {
    const out = (then: () => void) => () => { this.left.add(p.id); then(); this.ui.renderBoard(); };
    this.dlg.choose(null, 'Прервать допрос? Всё сказанное останется в деле.', [
      { text: 'Вернуться за стол.', run: () => this.menu(p, null) },
      { text: `Отвести ${he(p, 'его', 'её')} в камеру.`, run: out(() => this.back(p)) },
      { text: 'Выйти ненадолго. Пусть посидит и подумает.', run: out(() => this.dlg.close()) },
    ], () => this.menu(p, null), 'Вернуться');
  }
  private topics(p: Person) {
    const s = this.asks.get(p.id)!, c = this.ctx(p);
    this.dlg.choose(this.face(p, s), 'О чём спросить?', topicsOf(c).filter((x) => !s.said.includes(x)).map((t) => {
      const w = word(c, t);
      return { text: w.ask, run: () => { answer(s, t); s.duo.heat = null; this.ui.note('talk', p.name, `«${w.ask}» — ${w.say}`, [], `talk:${p.id}:ask-${t}`); this.menu(p, w.say, w.ask); } };
    }), () => this.menu(p, null), 'Назад');
  }
  private papers(p: Person, s: AskState) { return table(this.ui.notes, p, this.ctx(p)).filter((n) => !s.used.includes(n.id)); }

  private evidence(p: Person) {
    const s = this.asks.get(p.id)!;
    this.dlg.choose(this.face(p, s), 'Что показать?', this.papers(p, s).map((n) => ({ text: gist(n), more: gist(n), run: () => this.pickWords(p, n) })), () => this.menu(p, null), 'Назад');
  }
  /** Which of his words does it break? */
  private pickWords(p: Person, n: Note) {
    const s = this.asks.get(p.id)!, c = this.ctx(p), kind = kindIn(this.ui.k, p), src = n.src;
    const open = s.said.filter((t) => !s.caught.includes(t) && !s.spoilt.includes(t));
    const ch: Choice[] = open.map((t) => ({ text: `«${word(c, t).claim}»`, more: gist(n), run: () => {
      const was = { ...s }, w = word(c, t);
      s.duo.heat = null;
      this.h.sfx?.('paper');
      if (!against(s, n, t, c)) { this.menu(p, s.end ? LAWYER[kind] : miss(kind), undefined, was); return; }
      const out = this.ui.truth.caught(p, t);
      const line = this.ui.note('talk', p.name, `Поймано на допросе. Говорил${he(p, '', 'а')}: «${w.claim}». Против этого: ${gist(n)} Ответ: «${w.caught}»${out.check ? ` Проверить: ${out.check}.` : ''}`,
        out.tags ?? (t === 'where' || t === 'flat' || t === 'sled' ? [{ cat: 'opp', about: p.id }] : t === 'tie' ? [{ cat: 'motive', about: p.id }] : []), `talk:${p.id}:lie-${t}`, [p, ...(out.who ?? []).map((id) => this.h.city.people[id])]);
      if (line) Object.assign(line, { ...(out.of && { of: out.of }), ...(out.eve && { eve: true }) });
      this.menu(p, caughtLine(c, t, kind), `${src}. А вы говорили другое.`, was);
    } }));
    ch.push({ text: 'Просто показать и послушать.', more: gist(n), run: () => {
      const t = show(s, n, c) ?? breaks(n, c)[0] ?? null, back = t ? word(c, t).early : nothing(kind);
      s.duo.heat = null;
      // Shown it before he could lie, or after: what he hid is out.
      const out = t ? this.ui.truth.caught(p, t) : {};
      if (out.check) { const line = this.ui.note('talk', p.name, `«${src}. Что скажете?» — ${back} Проверить: ${out.check}.`, out.tags ?? [], `talk:${p.id}:own-${t}`, [p, ...(out.who ?? []).map((id) => this.h.city.people[id])]); if (line) Object.assign(line, { ...(out.of && { of: out.of }), ...(out.eve && { eve: true }) }); }
      this.menu(p, back, src);
    } });
    this.dlg.choose(this.face(p, s), open.length ? `Какие ${he(p, 'его', 'её')} слова это опровергает?` : `${he(p, 'Он', 'Она')} об этом ещё ничего не говорил${he(p, '', 'а')}.`, ch, () => this.evidence(p), 'Назад');
  }
  private unsaid(s: AskState, kind: Kind, side: Tone) { return movesOf(kind, side).filter((m) => !s.duo.done.includes(m)); }
  /** To press him or to calm him: the detective's own words, or what Gus is to do. */
  private tone(p: Person, side: Tone) {
    const s = this.asks.get(p.id)!, c = this.ctx(p), kind = kindIn(this.ui.k, p), who = speaker(s.duo, side), gus = who === 'gus' ? this.ui.mentor?.who() : undefined;
    this.dlg.choose(this.face(p, s), gus ? 'Что шепнуть Гасу?' : 'Что сказать?', this.unsaid(s, kind, side).map((m) => {
      const text = saying(m, who, kind, c), name = `${nameOf(m, kind)}.`;
      return { text: gus ? name : text, more: gus ? `Гас скажет: «${text}»` : name, run: () => {
        const was = { ...s }, r = make(s, kind, m), back = s.end ? LAWYER[kind] : reply(m, r, kind, c);
        if (!gus) { this.menu(p, back, text, was); return; }
        const then = () => this.menu(p, back, undefined, was);
        this.dlg.show([{ who: gus, text }], then, then);
      } };
    }), () => this.menu(p, null), 'Назад');
  }
  /** His last words, what they are worth, and back to the cell. */
  private close(p: Person, s: AskState, text: string, was?: { guard: number; patience: number }) {
    const { ui } = this;
    if (s.end === 'confess') ui.note('talk', p.name, `Признание на допросе: «${text}»`, [{ cat: 'motive', about: p.id }], `talk:${p.id}:confess`, [p]);
    if (s.end === 'false') ui.note('talk', p.name, `Слова на допросе: «${text}»`, [], `talk:${p.id}:false`, [p]);
    const eye: Record<string, string> = {
      confess: ui.rescue.saved !== null ? `${he(p, 'Он назвал', 'Она назвала')} дом и квартиру ${he(p, 'сам', 'сама')}. Признание записано.` : `${he(p, 'Он назвал', 'Она назвала')} орудие ${he(p, 'сам', 'сама')}. Признание записано.`,
      false: `${he(p, 'Он не знает', 'Она не знает')} ни чем, ни как. Так сознаются, когда хотят, чтобы от них отстали.`,
      firm: `${he(p, 'Он', 'Она')} смотрит прямо и не отводит глаз. Похоже на правду.`,
      lawyer: s.caught.length ? `Допрос окончен. Но всё, на чём ${he(p, 'он попался', 'она попалась')}, осталось в протоколе.` : 'Допрос окончен. Теперь скажут только улики.',
    };
    const end = () => this.back(p);
    const gus: Record<string, string> = {
      confess: s.duo.alone ? 'Красиво. Я бы на середине уже орал и пил чужую воду.' : 'Вот так это и делается, напарник. Вдвоём. Один я бы до утра провозился.',
      false: 'Не нравится мне это. Я такое признание однажды подшил. Потом два года извинялся.',
      firm: 'Знаешь, а я верю. Редкое чувство, даже неприятно. Ищем дальше.',
      lawyer: 'Ну и пусть молчит, адвокату тоже надо на что-то жить. У нас и без слов есть что показать.',
    };
    this.dlg.show([{ who: this.face(p, s, was), text }, { who: null, text: eye[s.end!] }, ...(ui.mentor?.aside(gus[s.end!]) ?? [])], end, end);
    ui.renderBoard();
  }

  // ---- at the prosecutor's desk ----

  private say(text: string, then: (() => void) | null = null, esc = then) { this.dlg.show([{ who: this.ui.prosecutor, text }], then, esc); }
  /** «Hand over the case»: his three questions, one after another. */
  hand() {
    const { ui } = this, p = ui.arrested;
    if (ui.closed) {
      if (!this.trial) { this.say('Это дело закрыто. Хорошая работа.'); return; }
      this.dlg.choose(ui.prosecutor, `Дело уже у меня. Заседание ${this.day(this.trial.at)} в ${hhmm(this.trial.at)}, второй этаж.`, [
        ...this.waitItems().map(() => ({ text: 'Я подожду здесь.', run: () => { this.dlg.close(); this.h.advance(this.trial!.at - this.h.now()); } })),
        { text: 'Хорошо.', run: () => this.dlg.close() },
      ], () => this.dlg.close());
      return;
    }
    if (!p) { this.say('Кого обвиняем? Задержанного нет.'); return; }
    // What was shown before and still answers is not asked for again.
    const next = this.cats.find((c) => !this.gradeOf(c));
    if (this.cats.some((c) => ui.charge[c]) && !next) { this.sum(p); return; }
    this.say(`${p.name}. ${this.cats.length > 3 ? 'Тела нет, значит, вопросов будет четыре, и слабых ответов я не приму.' : 'Три вопроса, детектив. Ответите — дело моё.'}`, () => this.ask(p, next ?? 'motive'), () => this.dlg.close());
  }
  private get cats() { return catsOf(this.ui.k); }
  private chosen(c: Cat) { return this.ui.notes.find((n) => n.id === this.ui.charge[c]) ?? null; }
  gradeOf(c: Cat): Grade {
    const { ui } = this, p = ui.arrested, n = this.chosen(c);
    if (!p) return 0;
    if (c === 'motive' && ui.charge.motive === NO_MOTIVE) return gradeNone(this.gradeOf('opp'), this.gradeOf('phys'));
    return n ? grade(n, c, ui.notes, ui.k, p) : 0;
  }
  /** One question. `only`: gone back to, the rest stand. */
  private ask(p: Person, c: Cat, only = false) {
    const { ui } = this, q = question(c, ui.k, p, killedAt(ui.win)), taken = this.cats.filter((x) => x !== c).map((x) => ui.charge[x]);
    const on = () => { const n = this.cats.slice(this.cats.indexOf(c) + 1).find((x) => !this.gradeOf(x)); ui.renderBoard(); if (n && !only) this.ask(p, n); else this.sum(p); };
    const ch: Choice[] = answers(ui.notes, c, ui.k, p).filter((n) => !taken.includes(n.id)).map((n) => ({ text: gist(n), more: gist(n), run: () => {
      ui.charge[c] = n.id;
      this.h.sfx?.('paper');
      this.say(remark(n, c, this.gradeOf(c), p), on);
    } }));
    if (c === 'motive') ch.push({ text: `Причины не было. ${he(p, 'Он', 'Она')} выбрал${he(p, '', 'а')} случайного человека.`, more: 'Если всё остальное железное, дело устоит и без мотива.', run: () => { ui.charge.motive = NO_MOTIVE; this.say('Без причины? Посмотрим, что у вас с остальным.', on); } });
    ch.push({ text: 'Ответа пока нет.', more: 'Дело останется у вас.', run: () => { ui.charge[c] = 0; this.say('Запомню. Дальше.', on); } });
    this.dlg.choose(ui.prosecutor, q, ch, () => { this.dlg.close(); ui.renderBoard(); }, 'Уйти', {});
  }
  /** The three answers weighed: take it, or give it back. */
  private sum(p: Person) {
    const g = this.cats.map((c) => this.gradeOf(c)), least = Math.min(...g), { ui } = this;
    const NAME: Record<Cat, string> = { motive: 'зачем', opp: 'был ли там', phys: 'чем докажете', dead: `что ${he(ui.k.victim, 'он мёртв', 'она мертва')}` };
    // Nobody has seen him dead: nothing weak will stand.
    const strict = g.length > 3 && least === 1;
    const weak = this.cats.filter((_, i) => g[i] < 2).map((c) => NAME[c]);
    const bare = ui.charge.motive === NO_MOTIVE ? `${remarkNone(g[0])} ` : '';
    const line = least === 2 ? 'С этим я иду в суд хоть завтра. Передаёте?'
      : strict ? `${bare}Нет. С телом я бы рискнул, а без тела мне нужны все четыре ответа, и все крепкие. Слабое место: ${weak.join(', ')}. Найдите тело или доказательство получше.`
      : least === 1 ? `${bare}Взять могу. Слабое место: ${weak.join(', ')}. Срок выйдет меньше. Решайте.`
      : `${bare}Нет. С этим ${he(p, 'его', 'её')} отпустят в первый же час. Не хватает ответа: ${this.cats.filter((_, i) => !g[i]).map((c) => NAME[c]).join(', ')}. Дело остаётся у вас, доработайте.`;
    const ch: Choice[] = [];
    if (least && !strict) ch.push({ text: 'Передать дело в суд.', mark: least === 2 ? { text: 'крепкое', cls: 'ok' } : { text: 'есть слабое место', cls: 'warn' }, run: () => this.accept(p, g) });
    this.cats.forEach((c, i) => { if (g[i] < 2) ch.push({ text: `Есть другой ответ: ${NAME[c]}.`, run: () => this.ask(p, c, true) }); });
    ch.push({ text: 'Я ещё поработаю.', run: () => this.say('Правильно. Возвращайтесь, когда будет что показать.') });
    this.dlg.choose(ui.prosecutor, line, ch, () => this.dlg.close(), 'Уйти', {});
  }

  /** The next ten o'clock with time to spare before it. */
  private morning() { const now = this.h.now(); let t = 10 * HOUR; while (t < now + 2 * HOUR) t += 24 * HOUR; return t; }
  day(t: number) { const d = Math.floor(t / 86400) - Math.floor(this.h.now() / 86400); return d <= 0 ? 'сегодня' : d === 1 ? 'завтра' : 'послезавтра'; }

  private accept(p: Person, g: Grade[]) {
    const { ui } = this, { k } = ui, s = this.asks.get(p.id), owned = ui.notes.some((n) => confessed(n) && n.who?.includes(p.id));
    const lies = s?.caught.length ?? 0, { years, rows } = outcome(g, owned, lies, ui.rescue.saved !== null), at = this.morning(), now = this.h.now();
    const lines = this.cats.map((c) => this.chosen(c)).filter((n): n is Note => !!n).map((n) => gist(n));
    this.trial = { p: p.id, at, years, owned, lines, sat: false };
    this.called = false;
    if (this.whatOf(p) === ASKING) this.walk(p, ui.cellPlace() as Inside);
    const from = ui.accepted(rows.reduce((a, r) => a + r[1], 0), years);
    this.done = { p: p.id, rows, years, at, took: now - k.call, talked: new Set(ui.notes.filter((n) => n.key.startsWith('talk:')).map((n) => n.key.split(':')[1])).size, lies, owned, from, up: true };
    const go = () => ui.showSolved();
    this.say(`Беру. Заседание ${this.day(at)} в ${hhmm(at)}, второй этаж. Хотите — приходите, нет — я справлюсь.`, go, go);
    ui.renderBoard();
  }

  // ---- the hearing ----

  private hall: { b: Building; f: number; ri: number; judge: Seat; pros: Seat; dock: Seat } | null | undefined;
  private court() {
    if (this.hall !== undefined) return this.hall;
    const b = this.ui.courthouse;
    for (let f = 0; f < b.floors.length; f++) {
      const fl = b.floors[f], ri = fl.rooms.findIndex((r) => r.type === 'courtroom');
      if (ri < 0) continue;
      const near = (kind: string) => {
        const out: Seat[] = [];
        for (const t of fl.furn.filter((q) => q.kind === kind))
          for (const q of fl.furn) if (q.kind === 'chair' && q.x >= t.x - 1 && q.x <= t.x + t.w && q.y >= t.y - 1 && q.y <= t.y + t.h) out.push({ b: b.id, f, x: q.x, y: q.y, side: q.side });
        return out;
      };
      const [judge] = near('judge'), [pros, dock] = near('ctable');
      if (judge && pros && dock) return (this.hall = { b, f, ri, judge, pros, dock });
    }
    return (this.hall = null);
  }
  /** He is in the courtroom while it sits: at his desk downstairs there is nobody. */
  get prosAway() { const t = this.trial, now = this.h.now(); return !!this.court() && (now < this.rising || (!!t && now >= t.at - 600)); }
  /** The hearing he sat through is over: they gather their papers till then. */
  private rising = 0;
  private inHall() { const c = this.court(), d = this.h.det; return !!c && d.b === c.b.id && d.f === c.f && c.b.floors[c.f].room[(Math.floor(d.y) - c.b.y) * c.b.w + Math.floor(d.x) - c.b.x] === c.ri; }
  toHall() { const c = this.court(), b = this.ui.courthouse; this.ui.routeTo(b.door.x, b.door.y, 'hall', c && { b: b.id, f: c.f, ...this.pew(c) }); }
  /** A free spot in front of the public's rail or behind it, that one can walk to. */
  private pew(c: NonNullable<ReturnType<Ending['court']>>) {
    const fl = c.b.floors[c.f], out: { x: number; y: number; d: number }[] = [];
    for (let y = 0; y < c.b.h; y++) for (let x = 0; x < c.b.w; x++) {
      const i = y * c.b.w + x;
      if (fl.room[i] === c.ri && fl.t[i] === FT.FLOOR && !fl.solid[i]) out.push({ x, y, d: Math.hypot(x - c.judge.x, y - c.judge.y) });
    }
    return out.sort((a, b) => Math.abs(a.d - 8) - Math.abs(b.d - 8)).find((q) => indoorPath(c.b, 'door', { f: c.f, x: q.x, y: q.y })) ?? { x: c.b.door.x - c.b.x, y: c.b.door.y - c.b.y };
  }
  /** Sit it out till the hearing; from home with time enough to get there. */
  waitItems(): { text: string; ok: boolean; run: () => void }[] {
    const t = this.trial;
    if (!t) return [];
    const to = this.h.det.b === this.ui.courthouse.id ? t.at : t.at - HOUR;
    return this.h.now() < to - 60 ? [{ text: `Дождаться суда (${hhmm(t.at)})`, ok: true, run: () => this.h.advance(to - this.h.now()) }] : [];
  }

  /** Each frame. `rushing`: hours are being run through, and nobody speaks. */
  tick() {
    const t = this.trial;
    if (!t || this.h.rushing?.()) return;
    const now = this.h.now(), p = this.h.city.people[t.p], c = this.court(), day = this.day(t.at);
    // Past midnight «tomorrow» is today.
    if (day !== this.told) { this.told = day; this.ui.renderBoard(); }
    if (!t.sat && now >= t.at - 1200 && c) {
      t.sat = true;
      this.ui.dropCar(p);
      p.held = undefined;
      p.segs = [...cutAt(p.segs ?? [], now), { k: 'stay', place: { k: 'in', b: c.b.id, f: c.f, x: c.dock.x, y: c.dock.y, unit: -1, what: IN_DOCK, pose: 'sit', side: c.dock.side }, t0: now, t1: Infinity }];
    }
    if (now < t.at || this.ui.busy) return;
    if (!this.called && c && this.h.det.b === c.b.id && !this.inHall()) { this.called = true; this.toHall(); this.h.say('Заседание начинается. Зал на втором этаже.', 'news'); }
    if (this.inHall()) this.hearing(t, p);
    else if (now > t.at + LATE || !c) {
      this.sentence(t, p);
      this.dlg.show([{ who: { ...this.ui.prosecutor, radio: true, at: undefined }, text: `Торн. Приговор по делу ${nameIn(p, 'gen')}: ${he(p, 'виновен', 'виновна')}, ${t.years} ${yearsWord(t.years)}. Хорошая работа, детектив.` }]);
    }
  }
  private hearing(t: Trial, p: Person) {
    const { ui } = this, c = this.court()!, V = ui.k.victim, seat = (s: Seat) => () => this.h.onScreen?.({ x: c.b.x + s.x + 0.5, y: c.b.y + s.y + 0.5 }) ?? null;
    const judge: Speaker = { ...ui.staff('judge5', 'Судья', 'председательствует', 'm', 2, { clothes: 'tie', cloth: 4 }), at: seat(c.judge) };
    const pros: Speaker = { ...ui.prosecutor, sub: 'обвинение', at: seat(c.pros) }, acc = ui.speakerOf(p), kind = kindIn(ui.k, p);
    const last: Record<Kind, string> = {
      soft: 'Простите меня. Больше мне сказать нечего.', hot: 'Вы не знаете, каково это было! Никто не знает!', sly: `Прошу суд учесть, что раньше я закон не нарушал${he(p, '', 'а')}.`, cold: 'Мне нечего добавить. Всё сказано довольно точно.', gang: 'Без комментариев.',
    };
    const pages: Page[] = [
      { who: judge, text: `Слушается дело ${ui.rescue.saved !== null ? 'о похищении' : 'об убийстве'}: ${V.name}. ${he(p, 'Обвиняемый', 'Обвиняемая')}, встаньте.` },
      ...t.lines.map((text, i) => ({ who: pros, text: `${i === t.lines.length - 1 ? `И ${t.lines.length > 3 ? 'четвёртое' : 'третье'}.` : ['Первое.', 'Второе.', 'Третье.'][i]} ${text}` })),
      { who: pros, text: 'Всё это нашёл детектив, который сидит в этом зале. У меня всё.' },
      { who: acc, text: t.owned ? `Я уже всё рассказал${he(p, '', 'а')}. Добавить нечего.` : last[kind] },
      { who: judge, text: `${he(p, 'Виновен', 'Виновна')}. ${t.years} ${yearsWord(t.years)} окружной тюрьмы.${t.owned ? ' Суд учёл признание.' : ''} Заседание окончено.` },
    ];
    const end = () => { this.rising = this.h.now() + 900; this.sentence(t, p); this.h.say(`Приговор: ${t.years} ${yearsWord(t.years)}.`, 'news'); };
    this.dlg.show(pages, end, end);
  }
  private sentence(t: Trial, p: Person) {
    if (this.trial !== t) return;
    this.trial = null;
    this.ui.sentToJail(p);
    this.ui.renderBoard();
  }

  /** Who stands or sits in the courtroom besides the townspeople, in its own tiles. */
  figures(b: number, f: number): { who: 'pros' | 'judge'; x: number; y: number }[] {
    const c = this.court();
    if (!c || !this.prosAway || b !== c.b.id || f !== c.f) return [];
    return (['pros', 'judge'] as const).map((who) => ({ who, x: c.b.x + c[who].x + 0.5, y: c.b.y + c[who].y + 0.5 }));
  }

  // ---- after ----

  /** One the detective has put away, in this case or an earlier one, met where he serves it. */
  private convict(p: Person) {
    const w = locate(this.h.city, p, this.h.now());
    return !!world() && world().cases.some((e) => e.killer === p.id && e.verdict === 'guilty') && w.b >= 0 && this.h.city.buildings[w.b].kind === 'prison';
  }
  private visit(p: Person, line?: string, asked?: string) {
    const rec = world().cases.find((e) => e.killer === p.id && e.verdict === 'guilty')!, V = this.h.city.people[rec.victim];
    const kind = rec.n === this.ui.k.n ? kindIn(this.ui.k, p) : kindOf(p, rec.motive), a = he(p, '', 'а'), nights = this.h.city.day - rec.day;
    const hello: Record<Kind, string> = { soft: 'Вы?.. Ко мне никто не приходит.', hot: 'Чего надо? Насмотрелись?', sly: 'Детектив. Пришли что-то предложить?', cold: `Я вас ждал${a}. Почти каждый день.`, gang: 'Свидания по записи.' };
    const how: Record<Kind, string> = {
      soft: 'Ночью тут не выключают свет. Я привыкаю. Наверное.', hot: 'Как, как… Стены грызу. Сосед храпит.', sly: 'Работаю в библиотеке. Там тепло, и видно, кто с кем дружит.', cold: 'Тихо. Режим. Мне подходит.', gang: 'Как дома. Половину знаю с детства.',
    };
    const sorry: Record<Kind, string> = {
      soft: 'Каждый день. Если бы можно было вернуть тот вечер…', hot: `Жалею, что не ${he(p, 'ушёл', 'ушла')} на минуту раньше. Одну минуту бы.`, sly: `Жалею, что плохо посчитал${a}.`, cold: 'О чём? Вы были аккуратнее, вот и всё.', gang: 'Не тот вопрос. Следующий.',
    };
    const ask = (id: string, q: string, text: string): Choice => ({ text: q, done: this.visits.has(`${p.id}:${id}`), run: () => { this.visits.add(`${p.id}:${id}`); this.visit(p, text, q); } });
    this.dlg.choose(this.ui.speakerOf(p), line ?? (nights > 0 ? hello[kind] : `Быстро вы. Я ещё матрас не застелил${a}.`), [
      ask('how', 'Как вы здесь?', how[kind]), ask('sorry', `Жалеете о том, что было с ${V ? nameIn(V, 'ins') : 'ним'}?`, sorry[kind]), { text: 'Мне пора.', run: () => this.dlg.close() },
    ], () => this.dlg.close(), undefined, line ? { asked } : null);
  }
}

/**
 * Gus, the detective's partner on his last case: the first one only. He waits at the victim's street door and asks
 * to be the mentor. Told yes, he goes in first, stands in the room with the body and has a word on each tool and each
 * rule as it comes to hand: in person when he is near, else over the radio. Told no, he walks off.
 * Who he is and how he talks: docs/mentor.md. He never says by himself where to look, whom to ask or what a find
 * means: for that he has to be asked (gus.ts). And he never speaks of keys.
 */
import { faceCanvas } from '../render/faceGen';
import { neighbourSaid } from './board';
import { CAST, castLook } from './cast';
import type { CaseUI, Host } from './caseui';
import type { Dialogue, Page, Speaker } from './dialogue';
import type { Ctx } from './engine/draw';
import { T } from './gen';
import { byTheBody, byTheCop, meeting, pavement, wayIn, type Spot } from './meeting';
import { indoorPath, unpack } from './move';
import { drawBusy, drawPerson } from './paint';
import { he, hhmm } from './words';

/** `door`: at the entrance, not answered yet; `with`: leads the case; `gone`: he was told no. */
type Stage = 'door' | 'with' | 'gone';
export interface MentorSave { stage: Stage; met: boolean; queue: string[]; word: string[]; chair?: Chair | null }
/** Where he sits in the interview room, and which way he faces. */
export interface Chair extends Spot { dy: number }

/** What he has a word on by himself, in the order it comes up: a tool, a rule, somebody who waits. */
const WORDS = ['patrol', 'what', 'board', 'prints', 'crew', 'cams', 'proof', 'lab', 'autopsy', 'ask', 'court'] as const;
type Word = (typeof WORDS)[number];

/** Tiles a second. */
const PACE = 2.4;
/** This near he is spoken with face to face: from the doorstep to the room with the body, across a hall. */
const NEAR = 9;
const LOOK = castLook('gus');

export class Mentor {
  stage: Stage = 'door';
  /** Where he is, in the town's tiles (`b` −1: in the street). Null: nowhere to be seen. */
  at: Spot | null;
  private dx = 0;
  private dy = 1;
  private phase = 0;
  /** The points he is walking to (`b`: the house he steps into there), and what comes when he is there. */
  private walk: { x: number; y: number; f?: number; b?: number }[] = [];
  private arrived: (() => void) | null = null;
  /** He has said hello; he has called after him into the house. */
  private met = false;
  private called = false;
  /** What he has yet to say: one of WORDS, `lock`, `home` or `fetch`. */
  private queue: string[] = [];
  /** His last advice: said again when asked. */
  private word: string[] = [];
  private face: HTMLCanvasElement | null = null;
  /** His chair in the interview room, from the first time the man is led there. */
  private chair: Chair | null = null;

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) { this.at = meeting(h.city, ui.k).gus; }

  save(): MentorSave { return { stage: this.stage, met: this.met, queue: this.queue, word: this.word, chair: this.chair }; }
  /** None: a save from before him. That case is under way, so he is in it already, and says nothing of what was said. */
  load(s: MentorSave | undefined) {
    Object.assign(this, s ?? { stage: 'with', met: true, queue: [], word: [] });
    this.walk = [];
    this.arrived = null;
    this.chair = s?.chair ?? null;
    this.at = this.chair ? { ...this.chair } : this.stage === 'door' ? meeting(this.h.city, this.ui.k).gus : this.stage === 'with' ? this.place : null;
  }

  /** A word of his on what has just happened, if the case is his too. */
  aside(text: string) { return this.stage === 'with' ? this.pages([text]) : []; }

  /** His word on a thing said at once, before what it is about comes up. */
  brief(key: string, told: Set<string>): Page[] {
    if (this.stage !== 'with' || told.has(key)) return [];
    told.add(key);
    return this.pages((this.word = this.advice(key) ?? []));
  }

  /** The man is being led to the interview room: Gus comes in from the street and takes the second chair. */
  come(c: Chair) {
    if (this.stage !== 'with' || this.chair) return;
    this.chair = c;
    const b = this.h.city.buildings[c.b], way = indoorPath(b, 'door', { f: c.f, x: Math.floor(c.x - b.x), y: Math.floor(c.y - b.y) });
    if (!way) { this.sit(c); return; }
    this.at = { x: b.door.x + 0.5, y: b.door.y + 0.5, b: b.id, f: 0 };
    this.arrived = null;
    this.walk = [...way].map((n) => { const q = unpack(b, n); return { x: b.x + q.x + 0.5, y: b.y + q.y + 0.5, f: q.f }; });
  }
  /** The talk begins: he is in his chair, wherever he was. False: he is not on the case. */
  sit(c: Chair): boolean {
    if (this.stage !== 'with') return false;
    this.chair = c;
    this.at = { x: c.x, y: c.y, b: c.b, f: c.f };
    this.walk = [];
    this.arrived = null;
    return true;
  }

  // ---- in the town ----

  /** For the doors he goes through. */
  get walkers() { const a = this.at; return a && this.walk.length ? [{ x: a.x, y: a.y, inside: a.b >= 0, moving: true }] : []; }

  private far() { const d = this.h.det, a = this.at; return !a || a.b !== d.b || a.f !== d.f ? Infinity : Math.hypot(a.x - d.x, a.y - d.y); }
  /** Near enough to speak to. */
  get inReach(): { x: number; y: number; d: number } | null {
    const d = this.far();
    return this.at && !this.ui.closed && !this.h.det.half && !(this.walk.length && this.stage !== 'gone') && d < 1.7 ? { x: this.at.x, y: this.at.y, d } : null;
  }
  /** Still to be met: he comes before the door he stands by. */
  get waits() { return this.stage === 'door'; }

  /** `covered`: the map or a menu is over the town. */
  tick(dt: number, covered = false) {
    this.move(dt);
    if (covered || this.ui.busy || this.ui.closed) return;
    const { det } = this.h, { b } = this.ui.k;
    if (this.stage === 'door' && !this.called && det.b === b.id) {
      // Walked past into the house: Gus comes to the doorway after him.
      this.called = true;
      this.arrived = () => this.talk();
      this.walk = this.toDoor();
    } else if (this.stage === 'with' && this.byCop && !this.walk.length && this.ui.notes.some((n) => n.key === 'patrol')) {
      // Heard out: on to the body, the two of them.
      this.goIn();
    } else if ((!this.walk.length || this.going) && this.queue.length) this.say(this.queue.shift()!);
  }

  /** Standing with the patrolman. */
  private get byCop() { const a = this.at, c = this.chair ? null : byTheCop(this.ui.k); return !!a && !!c && a.b === c.b && a.f === c.f && Math.hypot(a.x - c.x, a.y - c.y) < 0.1; }
  /** On his way through the victim's house: he talks as he goes. */
  private get going() { return this.stage === 'with' && !this.chair && this.at?.b === this.ui.k.b.id; }
  /** From the pavement up the path and over the doorstep. */
  private toDoor() {
    const { b } = this.ui.k, x = b.door.x + 0.5;
    return [{ x, y: this.at!.y }, { x, y: b.door.y + 0.5, b: b.id, f: 0 }];
  }
  /** The patrolman has not been heard yet: that is where the detective is sent first, and where Gus waits for him. */
  private get place() { return (this.ui.notes.some((n) => n.key === 'patrol') ? null : byTheCop(this.ui.k)) ?? byTheBody(this.ui.k); }
  /** On foot from where he is to the patrolman, and once he has been heard, to the room with the body: in at the door, down the hall, up the stairs. */
  private goIn() {
    const { b } = this.ui.k, to = this.place, a = this.at;
    const there = () => { this.at = to; this.dx = 0; this.dy = 1; };
    const inside = a?.b === b.id && !(a.f === 0 && Math.hypot(a.x - b.door.x - 0.5, a.y - b.door.y - 0.5) < 0.6);
    const way = to && a && wayIn(this.ui.k, to, inside ? a : undefined);
    if (!way || (a.b >= 0 && a.b !== b.id)) { there(); return; }
    this.arrived = there;
    this.walk = [...(a.b < 0 ? this.toDoor() : []), ...way];
  }

  private move(dt: number) {
    const a = this.at, { det } = this.h;
    if (!a) return;
    const to = this.walk[0];
    if (!to) {
      // Gone, once nobody is there to see it.
      if (this.stage === 'gone' && (det.b >= 0 || this.far() > 18)) { this.at = null; return; }
      if (this.far() < 6) { this.dx = det.x - a.x; this.dy = det.y - a.y; }
      return;
    }
    const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), v = PACE * dt;
    if (d <= v) {
      a.x = to.x; a.y = to.y; a.f = to.f ?? a.f; a.b = to.b ?? a.b;
      this.walk.shift();
      if (!this.walk.length) { const f = this.arrived; this.arrived = null; f?.(); }
      return;
    }
    this.dx = dx; this.dy = dy;
    a.x += (dx / d) * v; a.y += (dy / d) * v;
    this.phase += v * Math.PI;
  }

  /** `b`: the street (−1) or the house being drawn. */
  draw(g: Ctx, vx: number, vy: number, b: number, f = 0) {
    const a = this.at;
    if (!a || this.ui.closed || a.b !== b || a.f !== f) return;
    const c = this.chair;
    if (c && !this.walk.length) drawBusy(g, a.x * T - vx, a.y * T - vy, LOOK, 0, c.dy, undefined, 'sit', 0, 0, undefined, [0, c.dy]);
    else drawPerson(g, a.x * T - vx, a.y * T - vy, LOOK, this.dx, this.dy, this.phase, this.walk.length > 0);
  }

  // ---- what he says ----

  /** Close enough to be spoken with face to face: a doorway between the street and the ground floor is no hindrance. */
  get near() {
    const { det } = this.h, a = this.at;
    return !!a && (a.b === det.b || a.b < 0 || det.b < 0) && a.f === det.f && Math.hypot(a.x - det.x, a.y - det.y) < NEAR;
  }
  who(): Speaker {
    const { near } = this;
    return {
      name: CAST.gus.name, sub: 'напарник', face: (this.face ??= faceCanvas(CAST.gus.genome, '#2a2440', true)),
      radio: !near, at: () => (near && this.at ? this.h.onScreen?.(this.at) ?? null : null),
    };
  }
  private pages(lines: string[]): Page[] { const who = this.who(); return lines.map((text) => ({ who, text })); }

  /** Spoken to. */
  talk() {
    if (this.stage === 'gone') { this.dlg.show(this.pages(['Иди, иди. Меня тут уже нет, тебе показалось.'])); return; }
    if (this.stage === 'with') {
      const lines = this.word.length ? this.word : ['Не смотри на меня, я тут мебель. Старая, дорогая, с характером.'], last = lines[lines.length - 1];
      const ask = () => this.dlg.choose(this.who(), last, [
        { text: 'Гас, я в тупике.', run: () => this.ui.radio.gus.advise() },
        { text: 'Понял.', run: () => this.dlg.close() },
      ], () => this.dlg.close(), 'Закончить разговор', {});
      if (lines.length > 1) this.dlg.show(this.pages(lines.slice(0, -1)), ask); else ask();
      return;
    }
    if (this.met) { this.ask(); return; }
    this.met = true;
    this.dlg.show(this.pages([
      'О, явился. А я уж думал, на старости лет придётся всё раскрывать самому.',
      'Там внутри патрульный и покойник. Нервничает только один из них.',
      'Теперь серьёзно, пока никто не слышит. Это моё последнее дело, напарник. Дальше пенсия, удочка и врач, который запретит мне всё, кроме удочки.',
      'Учить тебя нечему, ты и без меня справишься. Что, между нами, обидно.',
    ]), () => this.ask());
  }

  private ask() {
    const answer = (text: string, then: () => void) => () => { const go = () => { this.dlg.close(); then(); }; this.dlg.show(this.pages([text]), go, go); };
    this.dlg.choose(this.who(), 'Но уважь старика: дай напоследок поворчать у тебя над ухом. Вроде как наставник.', [
      { text: 'Конечно. Веди.', run: answer('Э, нет, ведёшь ты. У тебя карьера, а у меня колени. Пошли. Покойники ждать умеют, а вот свидетели ложатся спать.', () => this.join()) },
      { text: 'Спасибо, но это дело я возьму сам.', run: answer('Ха! Тридцать лет жду, когда мне кто-нибудь это скажет. Всё, исчезаю. Упрёшься в стену — зови, я всё равно плохо сплю.', () => this.leave()) },
    ], () => this.dlg.close(), 'Минуту');
  }

  /** He says where to begin, goes in first and waits by the patrolman. */
  private join() {
    if (this.stage !== 'door') return;
    this.stage = 'with';
    const go = () => this.goIn();
    // The way was laid to him; now it leads on to the body.
    if (this.ui.route?.label !== 'scene') this.ui.toggleWay('scene');
    // Where to begin he says here, to his face, and only then goes in.
    this.ui.renderBoard();
    const first = this.queue.shift();
    if (first) this.say(first, go); else go();
  }

  /** He goes off along the pavement; the way laid to the body goes with him. */
  private leave() {
    if (this.stage !== 'door') return;
    this.stage = 'gone';
    if (this.ui.route?.label === 'scene' || this.ui.route?.label === 'gus') this.ui.route = null;
    const { dir, row, gus } = meeting(this.h.city, this.ui.k), out = this.at?.b !== -1, from = out ? gus : this.at!;
    let n = 0;
    while (n < 24 && pavement(this.h.city, from.x + dir * (n + 1), row)) n++;
    // From the doorway he steps out first.
    this.walk = [...(out ? [{ x: this.ui.k.b.door.x + 0.5, y: gus.y, b: -1, f: 0 }] : []), { x: from.x, y: row }, { x: from.x + dir * n, y: row }];
    this.ui.renderBoard();
  }

  /** The case has moved: is there a tool or a rule he has not had his word on? `told`: those he has. */
  follow(told: Set<string>) {
    if (this.stage !== 'with') return;
    // The first home he is let into, and the first thing marked there.
    for (const id of this.ui.warrants) {
      const u = this.h.city.people[id].home;
      if (u === null || this.ui.searched.has(id)) continue;
      if (!told.has('home') && this.ui.posts.lets(u)) { told.add('home'); this.queue.push('home'); }
      if (!told.has('fetch') && this.ui.markedIn(u).length) { told.add('fetch'); this.queue.push('fetch'); }
    }
    if (!told.has('lock') && this.ui.k.clues.some((c) => c.kind === 'door' && c.seen)) { told.add('lock'); this.queue.push('lock'); }
    // One thing at a time: the next when this one has been said.
    if (this.queue.length) return;
    const key = WORDS.find((w) => !told.has(w) && this.due(w));
    if (!key) return;
    told.add(key);
    // Sent to the experts only from elsewhere: at the station he sees them for himself.
    if ((key === 'lab' || key === 'autopsy') && this.h.det.b === this.ui.police.id) return;
    this.queue.push(key);
  }
  /** Is it time for this word: the tool is of use now, the rule holds from here on? */
  private due(key: Word): boolean {
    const { ui } = this, F = ui.forensics, seen = ui.k.clues.filter((c) => c.seen).length, body = ui.k.clues.some((c) => c.kind === 'body' && c.seen), heard = ui.notes.some((n) => n.key === 'patrol');
    switch (key) {
      case 'patrol': return F.sceneDue && !heard && !body;
      case 'what': return F.sceneDue && heard;
      case 'prints': return F.sceneDue && body && seen >= 2 && !ui.notes.some((n) => n.key.startsWith('fp:'));
      case 'board': return ui.notes.length >= 4;
      case 'crew': return F.sceneDue && body && seen >= 6;
      case 'cams': return !F.sceneDue && ui.tapes.wanted;
      case 'proof': return !F.sceneDue && ui.known.size > 1 && !ui.warrants.size && !!neighbourSaid(ui);
      case 'lab': return ui.expert.waits;
      case 'autopsy': return ui.autopsy.waits;
      case 'ask': return !!ui.arrested;
      case 'court': return !!ui.arrested && ui.ending.asked(ui.arrested) !== null;
    }
  }

  /** `then`: what he does once it is said. */
  private say(key: string, then: () => void = () => {}) {
    if (key === 'lock') { this.lock(); return; }
    // It may have come to nothing while he waited to speak.
    const lines = !(WORDS as readonly string[]).includes(key) || this.due(key as Word) ? this.advice(key) : null;
    if (!lines) { then(); return; }
    this.word = lines;
    this.dlg.show(this.pages(lines), then, then);
  }

  /** After the lock: he asks. The key was in it from the inside, so of a guest with a key of his own he has his say. */
  private lock() {
    const { k } = this.ui, keyed = !k.loot && !k.staged, V = k.victim;
    const reply = (text: string) => () => this.dlg.show(this.pages([text]));
    this.dlg.choose(this.who(), 'Замок целёхонький. Либо гость вежливый, либо его тут ждали. Ты бы на что поставил?', [
      { text: 'Ему открыли сами.', run: reply('Похоже на то. Мне бы ночью открыли двое: сестра и бармен. Вот и прикинь, кого пустили бы здесь.') },
      { text: 'У гостя был ключ.', run: reply(keyed ? `Напарник. Даже я, старая развалина без очков, с порога увидел ключ в двери. Изнутри. Пока он там торчит, снаружи своим не откроешь. Так что ${he(V, 'открыл хозяин', 'открыла хозяйка')}, и ${he(V, 'сам', 'сама')}. Вопрос, кому.` : 'Бывает. Моя бывшая ещё три года ходила со своим, а я всё гадал, куда девается кофе. Подумай, кому тут могли дать ключ.') },
      { text: 'Пока рано говорить.', run: reply('Вот это по-взрослому. Я до этих трёх слов дошёл лет через десять. И через двух невиновных.') },
    ], () => this.dlg.close(), 'Промолчать');
  }

  private advice(key: string): string[] | null {
    switch (key) {
      case 'patrol': return ['Начни с патрульного. Он тут дольше нас, дай человеку выговориться. Тело подождёт, оно сегодня никуда не торопится.'];
      case 'what': return ['Всё, место твоё. Ходи, смотри, трогай. Что тут важно, решаешь ты, я даже кашлять в ту сторону не буду.',
        'Застрянешь — спроси. Сам не полезу: мне тоже однажды подсказали убийцу, до сих пор обидно.'];
      case 'prints': return ['Сканер у тебя с собой, не забыл? Показывает пальцы на любой вещи. Чьи они, он не скажет, это уже к Картеру, было бы с чем сравнить.'];
      case 'crew': return ['Насмотришься — вызывай по рации криминалистов. Они снимут и упакуют и улики, и тело. Без них в лабораторию не попадёт ничего.', 'Таскать улики в карманах мы бросили ещё при моей второй жене.'];
      case 'board': return ['Слушай, у нас же доска есть. Закидывай на неё всё, что нашёл: людей, записи, бумажки. Тяни нитки, рисуй, клей, зачёркивай, хоть усы Харрису.',
        'Не обязаловка. Но когда у тебя пять врунов и каждый называет своё время, в голове это не сложишь. Я пробовал, потом неделю искал машину.'];
      case 'cams': return ['Ещё инструмент: городские камеры. Висят над каждым перекрёстком, записи даёт по рации Дорис, сразу за весь вечер.'];
      case 'faces': return ['Крутишь вечер туда и обратно, нужных снимаешь и кладёшь в заметки. Лицо видно, только когда идут на камеру. Со спины мы все красавцы.',
        'Где город не видит, там бывают камеры у дверей. За теми записями надо идти ногами, хозяева по рации не отвечают.'];
      case 'proof': return ['Правила напомню, и всё, молчу. Образец ДНК и пальцы можно попросить у любого, и любой может отказать. Это ещё не вина.',
        'Обыск подпишет Торн, ему нужны две причины, а не одна и честные глаза.'];
      case 'lab': return ['Картер закончил с уликами. Сходи к нему сам, в Отдел. Он молодой, ему важно, чтобы кто-нибудь восхитился.'];
      case 'autopsy': return ['Крейн закончила. Сходи сам, ножками: по рации она не рассказывает, обижается за покойных.'];
      case 'home': return ['Чужой дом, напарник. Руками ничего не хватай, ты смотришь и отмечаешь.'];
      case 'fetch': return ['Отметил — и хорошо, тащить не надо. Закончишь тут, вызови ребят по рации: упакуют и составят опись.'];
      case 'ask': return ['Сядем вдвоём, как в кино: один орёт, другой носит кофе. Какую карту и когда класть на стол, решаешь ты.'];
      case 'court': return ['Торн спросит три вещи: зачем, мог ли и чем докажешь. Прокуроров, по-моему, делают на одном заводе.', 'Ответь сначала себе. Если сам себе не веришь, он и подавно не поверит.'];
      default: return null;
    }
  }
}

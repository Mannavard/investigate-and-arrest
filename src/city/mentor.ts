/**
 * Gus, the detective's partner on his last case: the first one only. He waits at the victim's street door and asks
 * to be the mentor. Told yes, he goes in first, stands in the room with the body and has a word for each question as
 * it comes up: in person when he is near, else over the radio. Told no, he walks off, and there is no advice.
 * Who he is and how he talks: docs/mentor.md. He asks, never concludes for the player, and never speaks of keys.
 */
import { faceCanvas } from '../render/faceGen';
import { currentQ, neighbourSaid } from './board';
import { CAST, castLook } from './cast';
import type { CaseUI, Host } from './caseui';
import type { Dialogue, Page, Speaker } from './dialogue';
import type { Ctx } from './engine/draw';
import { T } from './gen';
import { byTheBody, meeting, pavement, wayIn, type Spot } from './meeting';
import { indoorPath, unpack } from './move';
import { drawBusy, drawPerson } from './paint';
import { he, hhmm } from './words';

/** `door`: at the entrance, not answered yet; `with`: leads the case; `gone`: he was told no. */
type Stage = 'door' | 'with' | 'gone';
export interface MentorSave { stage: Stage; met: boolean; queue: string[]; word: string[]; chair?: Chair | null }
/** Where he sits in the interview room, and which way he faces. */
export interface Chair extends Spot { dy: number }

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
  /** What he has yet to say: a question's id, `lock` or `board`. */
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
    this.at = this.chair ? { ...this.chair } : this.stage === 'door' ? meeting(this.h.city, this.ui.k).gus : this.stage === 'with' ? byTheBody(this.ui.k) : null;
  }

  /** A word of his on what has just happened, if the case is his too. */
  aside(text: string) { return this.stage === 'with' ? this.pages([text]) : []; }

  /** His word on a question said at once, before what it is about comes up. */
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
    } else if ((!this.walk.length || this.going) && this.queue.length) this.say(this.queue.shift()!);
  }

  /** On his way through the victim's house: he talks as he goes. */
  private get going() { return this.stage === 'with' && !this.chair && this.at?.b === this.ui.k.b.id; }
  /** From the pavement up the path and over the doorstep. */
  private toDoor() {
    const { b } = this.ui.k, x = b.door.x + 0.5;
    return [{ x, y: this.at!.y }, { x, y: b.door.y + 0.5, b: b.id, f: 0 }];
  }
  /** On foot from where he is to the room with the body: in at the door, down the hall, up the stairs. */
  private goIn() {
    const { b } = this.ui.k, to = byTheBody(this.ui.k), a = this.at;
    const there = () => { this.at = to; this.dx = 0; this.dy = 1; };
    const way = to && a && wayIn(this.ui.k, to);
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

  /** He says where to begin, goes in first and waits by the body. */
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

  /** The case has moved: is there a question he has not had his word on? `told`: those he has. */
  follow(told: Set<string>) {
    if (this.stage !== 'with') return;
    // The first home he is let into, and the first thing marked there.
    for (const id of this.ui.warrants) {
      const u = this.h.city.people[id].home;
      if (u === null || this.ui.searched.has(id)) continue;
      if (!told.has('home') && this.ui.posts.lets(u)) { told.add('home'); this.queue.push('home'); }
      if (!told.has('fetch') && this.ui.markedIn(u).length) { told.add('fetch'); this.queue.push('fetch'); }
    }
    const key = this.key();
    if (!key || told.has(key)) return;
    told.add(key);
    if (!told.has('lock') && this.ui.k.clues.some((c) => c.kind === 'door' && c.seen)) { told.add('lock'); this.queue.push('lock'); }
    if (!told.has('board') && neighbourSaid(this.ui)) { told.add('board'); this.queue.push('board'); }
    // Sent to the experts only from elsewhere: at the station he sees them for himself.
    if ((key === 'lab' || key === 'autopsy') && this.h.det.b === this.ui.police.id) return;
    this.queue.push(key);
  }
  /** The question the detective is on. */
  private key(): string | null { return currentQ(this.ui)?.id.split(':')[0] ?? null; }

  /** `then`: what he does once it is said. */
  private say(key: string, then: () => void = () => {}) {
    if (key === 'lock') { this.lock(); return; }
    // The question has been answered while he waited to speak.
    const lines = key === 'board' || key === 'home' || key === 'fetch' || key === this.key() ? this.advice(key) : null;
    if (!lines) { then(); return; }
    this.word = lines;
    this.dlg.show(this.pages(lines), then, then);
  }

  /** After the lock: he asks, and never says whether the answer was right. */
  private lock() {
    const reply = (text: string) => () => this.dlg.show(this.pages([text]));
    this.dlg.choose(this.who(), 'Замок целёхонький. Либо гость вежливый, либо его тут ждали. Ты бы на что поставил?', [
      { text: 'Ему открыли сами.', run: reply('Может, и так. Мне бы ночью открыли двое: сестра и бармен. Вот и прикинь, кого пустили бы здесь.') },
      { text: 'У гостя был ключ.', run: reply('Бывает. Моя бывшая ещё три года ходила со своим, а я всё гадал, куда девается кофе. Подумай, кому тут могли дать ключ.') },
      { text: 'Пока рано говорить.', run: reply('Вот это по-взрослому. Я до этих трёх слов дошёл лет через десять. И через двух невиновных.') },
    ], () => this.dlg.close(), 'Промолчать');
  }

  private advice(key: string): string[] | null {
    const { victim: V, caller: c } = this.ui.k;
    switch (key) {
      case 'patrol': return ['Начни с патрульного. Он тут дольше нас, дай человеку выговориться. Тело подождёт, оно сегодня никуда не торопится.'];
      case 'what': return ['Теперь тело. Смотри как и прикинь, давно ли. Точное время скажет Крейн, наш судмедэксперт, но она у себя в Отделе и на дом не ездит.'];
      case 'name': return [`Теперь познакомимся. Мы стоим у ${he(V, 'него', 'неё')} дома, а имени не знаем, неловко.`, 'Поищи документы: кошелёк, сумка, стол. Нет документов — загляни в компьютер, люди там подписаны.'];
      case 'weapon': return [`Ну, здравствуй, ${V.name.split(' ')[0]}. Теперь чем. Глянь, что лежит рядом с телом.`, 'И подумай: гость это с собой принёс или взял здесь? С собой носят те, кто всё решил заранее.'];
      case 'guest': return ['Теперь ищи, что гость забыл забрать. Посуда на столе, грязь у порога.', 'Если на столе две чашки, значит, пили вдвоём. Я в этой математике силён.'];
      case 'door': return ['А теперь мой любимый вопрос: как гость вошёл? Сходи глянь на замок. Замки врут реже, чем люди.'];
      case 'prints': return ['Теперь пальчики. Доставай сканер и пройдись по всему, за что берутся рукой: дверь, чашки, краны, ручки.', 'Весь дом не облизывай. Двух-трёх мест хватит, остальное снимут криминалисты.'];
      case 'motive': return [`И последнее: как ${he(V, 'он жил', 'она жила')}. Записки, счета, телефон. Да, неприлично. Но покойники не жалуются, а живые сами не расскажут.`, 'Ищи, с кем ругались и кому были должны.'];
      case 'crew': return ['Ну что, осмотрелся? Если закончил, доставай рацию и вызывай криминалистов. Пусть едут, снимают и пакуют: и улики, и тело.', 'Таскать улики в карманах мы бросили ещё при моей второй жене.'];
      // Who called is named only once the patrolman has said it.
      case 'heard': return [`${this.ui.forensics.cleared ? 'Тут без нас управились' : 'Ребята приедут и сами разберутся, стоять над ними незачем'}. А мы к соседям. Лучший сыщик в любом городе — тот, кому не спится за стенкой.`,
        ...(this.ui.notes.some((n) => n.key === 'patrol') ? [`Начни с того, кто звонил: ${c.name}. Спроси, что было слышно и во сколько. И ${he(V, 'каким он был', 'какой она была')}, соседи про это знают больше родни.`] : [])];
      case 'board': return ['Наслушался? Теперь отметь это на доске расследования: кто, что и во сколько. В голове всё не удержишь, я пробовал, там теперь одни анекдоты.'];
      case 'cams': return ['Соседей послушали. А теперь свидетель, который не спит и не привирает: камеры. Над каждым перекрёстком висит, город ставил их от угонщиков.',
        'Достань рацию и попроси у Дорис записи за вечер. Гость шёл сюда по улице, значит, где-то его видно.'];
      case 'faces': return [`Весь вечер у нас в кармане. ${neighbourSaid(this.ui) ? 'Соседи назвали время, вот вокруг него и смотри' : `Смотри часы вокруг ${hhmm(this.ui.win[1])}`}: кто шёл сюда до и кто уходил после. Один и тот же человек туда и обратно — уже интересно.`,
        'Лицо видно, только когда идут на камеру. Со спины мы все красавцы.'];
      case 'way': return ['Лицо есть, а имени нет. Знакомая история, у меня так два раза было с жёнами.',
        this.ui.tapes.leads.length ? `Дальше город не видит, зато видят камеры у дверей. ${this.ui.h.city.buildings[this.ui.tapes.leads[0]].address}: сходи и попроси запись. По рации хозяева не отвечают.`
          : 'Посмотри, куда человек пошёл дальше: с перекрёстка на перекрёсток. Где город уже не видит, там свои камеры у дверей. За теми записями придётся сходить, хозяева по рации не отвечают.'];
      case 'house': return ['Вот и дверь. Сходи познакомься. Только вежливо: пока это просто человек, который поздно гуляет.',
        'Не откроют — покажи снимок соседям. Соседи своих узнают даже со спины.'];
      case 'lab': return ['Картер закончил с уликами. Сходи к нему сам, в Отдел. Он молодой, ему важно, чтобы кто-нибудь восхитился.'];
      case 'autopsy': return ['Крейн закончила. Сходи сам, ножками: по рации она не рассказывает, обижается за покойных.',
        'А как узнаешь точное время, пройдись по алиби ещё раз. Половина обычно держится на честном слове и плохих часах.'];
      case 'look': return ['Один сосед слышал. А видел кто-нибудь? Обойди остальных: вдруг кто выглянул в глазок или в окно. Обычно никто, но иногда везёт.',
        'Рост, одежда, что на голове. Бери только то, в чём уверены. Мне один свидетель как-то в подробностях описал меня самого.'];
      case 'where': return ['Повод есть, поздравляю. У меня на Харриса их штук сорок, а он живёт и здравствует.', 'Спроси, кто где был. Покивай, посочувствуй. А потом проверь каждое слово.'];
      case 'who': return ['Теперь фокус. Перечитай свои записи так, будто их вёл какой-то болван и ты ему не веришь. Кто останется, если вычеркнуть всех, кто не мог?'];
      case 'proof': return ['Чутьё — штука хорошая, но судья с ним не знаком. Попроси образец ДНК у каждого, у кого был повод. Кто-нибудь да откажет.',
        'Отказ — ещё не вина, люди прячут не только трупы. Спроси почему. А обыск Торн подпишет за две причины, а не за одну и честные глаза.'];
      case 'home': return ['Чужой дом, напарник. Обойди всё, за что берутся рукой: вешалка, шкаф, ванная. Руками не хватай, ты смотришь.',
        'Люди прячут по характеру. Один сунет в стирку, другой в бачок, а третий почистит и повесит на место. Подумай, кто тут живёт.'];
      case 'fetch': return ['Вот, уже кое-что. Всё не тащи, твоё дело заметить. Обойди остальное, а потом рация: ребята упакуют и составят опись.'];
      case 'ask': { const p = this.ui.arrested; return [`Сядем вдвоём, как в кино: один орёт, другой носит кофе. Дай ${p ? he(p, 'ему', 'ей') : 'им'} наврать до конца, не перебивай. А карты на стол — потом.`]; }
      case 'court': return ['Торн спросит три вещи: зачем, мог ли и чем докажешь. Прокуроров, по-моему, делают на одном заводе.', 'Ответь сначала себе. Если сам себе не веришь, он и подавно не поверит.'];
      default: return null;
    }
  }
}

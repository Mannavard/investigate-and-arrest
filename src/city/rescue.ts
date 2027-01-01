/**
 * Getting out one who is kept against his will (held.ts). Whoever asks after him has had a call and was told to keep quiet;
 * he owns to it if his telephone is looked at and he is not let off with the first answer. Two notes named to Harris make it
 * a kidnapping: that he went in there, and that he is kept there: the call, the food, the knocking on the wall. Then Torn
 * signs the paper for that one door, and the squad is called for over the radio. Or the detective opens it himself.
 *
 * In time: he is alive and says himself who it was; what is left is to take the other and bring him to the court. Too late:
 * a quarter past six the other goes off with the sled, and from there on it is a killing like any (hunt.ts).
 *
 * Draft wording.
 */
import type { Note } from './case';
import type { CaseUI, Host } from './caseui';
import type { Dialogue, Page } from './dialogue';
import { homeAddress, type Person } from './gen';
import { DEADLINE } from './held';
import { cutAt, locate } from './move';
import { cap, he, hhmm } from './words';

export interface RescueSave { paper: boolean; saved: number | null; late: boolean; sent: boolean; rung: boolean }
/** He waits a quarter of an hour over the time, and goes. */
const GOES = DEADLINE + 900;
/** By now whoever had the call can bear it no longer. */
const SPEAKS = 26 * 3600;

export class Rescue {
  /** Torn has signed for the door. */
  paper = false;
  /** Out of there, since when. */
  saved: number | null = null;
  /** Nobody came. */
  late = false;
  /** A car has been sent to bring him to the station; the dispatcher has passed on that he is waited for. */
  private sent = false;
  private rung = false;
  /** The other is there and will make for the stairs as soon as the talk is over. */
  private bolts = false;
  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  private get L() { return this.ui.k.lost!; }
  private get V() { return this.ui.k.victim; }
  get held() { return this.ui.k.lost?.held ?? null; }
  /** Harris has agreed that he is kept somewhere, and he is there still. */
  get captive() { return !!this.held && this.ui.ruling.ruled === 'held' && this.saved === null && !this.late; }
  /** Whoever had the call has owned to it. */
  get called() { return !!this.ui.k.lost && this.ui.search.has(`talk:${this.L.asker.id}:called:`); }
  get knocked() { return this.ui.search.has('held:knock'); }
  /** Which door it is. */
  get doorKnown() { return this.ui.search.flatKnown || this.knocked; }
  /** The other is not at home yet: he is out with the sled. */
  away(p: Person) { return this.late && p === this.L.host && this.h.now() < this.held!.late.home; }
  /** He can be got out: the paper is there, and nobody is on the way. */
  get due() { return this.captive && this.paper && !this.ui.takedown.busy; }
  private get label() { return `${this.L.unit.label}, ${this.L.unit.floor + 1} этаж`; }

  // ---- finding it out ----

  /** A knock at that door. */
  knock(unit: number): boolean {
    if (!this.held || unit !== this.L.unit.id || this.saved !== null || this.late) return false;
    if (this.ui.search.begun) { this.ui.note('scene', 'Дверь', `${cap(homeAddress(this.h.city, this.L.unit))}. По документам там никто не живёт. На стук ответили изнутри: глухие удары, будто ногой в стену.`, [], 'held:knock'); this.ui.renderBoard(); }
    return true;
  }
  /** What two notes say together; null: nothing of the kind. */
  weigh(a: Note, b: Note): string | null {
    const { V, L, ui } = this;
    if (!this.held) return null;
    const of = (n: Note): string | null => (n.key === `cam:${V.id}` && ui.search.filmed) || L.saw.some((id) => n.key.startsWith(`talk:${id}:seen:`) || n.key.startsWith(`talk:${id}:here:`)) ? 'in'
      : n.key.startsWith(`talk:${L.asker.id}:called:`) ? 'call' : n.key === 'held:knock' ? 'knock' : n.key === `cam:${L.host.id}` && n.text.includes('с пакетом') ? 'food' : null;
    const [x, y] = [of(a), of(b)];
    if (!x || !y || x === y) return null;
    const say: Record<string, string> = {
      in: `Позавчера в ${hhmm(L.there)} ${he(V, 'он вошёл', 'она вошла')} в дом, где у ${he(V, 'него', 'неё')} никого нет, и не ${he(V, 'вышел', 'вышла')}`,
      call: `за ${he(V, 'него', 'неё')} требуют денег`, knock: 'в пустой квартире кто-то бьёт в стену', food: 'в тот же дом носят еду',
    };
    const [p, q] = ['in', 'call', 'knock', 'food'].filter((s) => s === x || s === y);
    return `${cap(say[p])}. А ещё ${say[q]}. Значит, ${he(V, 'его', 'её')} там держат.`;
  }

  // ---- the paper and the squad ----

  petition() {
    const { ui, V } = this, who = ui.prosecutor;
    if (this.paper) { this.dlg.show([{ who, text: 'Бумага у вас. Что вы ещё здесь делаете? Группу зовут по рации.' }]); return; }
    if (!this.doorKnown) { this.dlg.show([{ who, text: 'Дом я вижу. А дверь какая? На весь подъезд ордеров не бывает. Поговорите с жильцами и возвращайтесь.' }]); return; }
    this.paper = true;
    ui.note('paper', 'Прокурор', `Ордер на вход: ${homeAddress(this.h.city, this.L.unit)}. Основание: там силой держат человека, ${V.name}.`, [], 'held:paper');
    ui.renderBoard();
    this.dlg.show([{ who, text: `${cap(this.label)}. Подписываю. Обычно я спрашиваю, на что вы опираетесь. Сегодня спрошу потом.` }, { who, text: `Берите группу и не ходите один${this.called ? '. До шести осталось мало' : ''}.` }]);
  }
  /** Over the radio. */
  send() {
    this.ui.takedown.order(this.V, 'swat', true);
    if (this.saved === null) this.dlg.show([{ who: this.ui.dispatcher, text: `Группа выезжает: ${this.ui.k.lost!.b.address}, ${this.label}. Без вас не войдут. Будьте там.` }]);
  }

  /** The other is in there with him. */
  private get both() { const w = locate(this.h.city, this.L.host, this.h.now()); return w.b === this.L.b.id && w.f === this.L.unit.floor; }
  /** The squad is in, and it is he. Not for this: false. */
  takes(p: Person): boolean {
    if (!this.captive || p !== this.V) return false;
    const { ui, V, L } = this, both = this.both, chief = ui.squadChief, now = this.h.now();
    this.out();
    ui.escort(V, this.held!.seat);
    this.sent = true;
    const pages: Page[] = [
      { who: null, text: 'Дверь слетает с петель. Фонари, крик, топот. Потом тихо.' },
      { who: chief, text: `${he(V, 'Живой! Он', 'Живая! Она')} здесь, в дальнем углу. Руки связаны, но ${he(V, 'цел', 'цела')}.${both ? ' И хозяин тоже тут!' : ''}` },
      ...this.says(),
    ];
    if (!both) { this.settle(); this.dlg.show(pages); return true; }
    ui.pin(L.host, now);
    const on = () => { this.dlg.close(); ui.taken(L.host, 'swat', null); };
    this.dlg.show(pages, on, on);
    return true;
  }
  /** The detective has got in by himself and speaks to him. */
  byHand(): string | null {
    const { V, L, ui } = this;
    if (!this.held || this.late) return null;
    if (this.saved !== null) return `Это вы. ${he(V, 'Я уже думал', 'Я уже думала')}, никто не придёт.`;
    const both = this.both;
    this.out();
    // Nobody is at the door to hold him: he makes for the stairs, once this has been said.
    if (both) { ui.pin(L.host, this.h.now()); this.bolts = true; return `Осторожно! ${he(L.host, 'Он', 'Она')} здесь! Это ${L.host.name}, ${he(L.host, 'он меня запер. Не дайте ему', 'она меня заперла. Не дайте ей')} уйти!`; }
    this.settle();
    return `Не бейте!.. Вы полиция? Правда? Развяжите. Это ${L.host.name}. Два дня, из-за денег.`;
  }
  private says(): Page[] {
    const { V, L } = this, who = this.ui.speakerOf(V);
    return [
      { who, text: `Это ${L.host.name}. Я ${he(V, 'должен', 'должна')} ${he(L.host, 'ему', 'ей')} денег. ${he(L.host, 'Он ждал', 'Она ждала')} меня у подъезда, ${he(L.host, 'довёл', 'довела')} до банкомата, а там почти пусто. Тогда привели сюда.` },
      { who, text: `Каждый вечер ${he(L.host, 'приносил', 'приносила')} поесть. И каждый вечер говорил${he(L.host, '', 'а')}, что в шесть утра всё кончится. ${L.asker.name.split(' ')[0]} знает? Скажите, что я ${he(V, 'живой', 'живая')}.` },
    ];
  }
  /** He is free: what follows from it for the case. */
  private out() {
    const { ui, V, L } = this, H = L.host;
    this.saved = this.h.now();
    ui.search.found = true;
    ui.ruling.ruled = 'held';
    ui.meet(V);
    ui.note('scene', he(V, 'Спасён', 'Спасена'), `${V.name} ${he(V, 'жив', 'жива')}. ${cap(homeAddress(this.h.city, L.unit))}: ${he(V, 'его', 'её')} держали там с позавчерашнего вечера.`, [], 'lost:found');
    ui.note('talk', V.name, `«Кто это был?» — ${H.name}. Из-за долга. ${he(H, 'Встретил', 'Встретила')} у подъезда, ${he(H, 'отвёл', 'отвела')} к банкомату, потом ${he(H, 'запер', 'заперла')} в пустой квартире. Каждый вечер ${he(H, 'приносил', 'приносила')} еду.`, [{ cat: 'motive', about: H.id }, { cat: 'opp', about: H.id }], `talk:${V.id}:held:1`, [H]);
    ui.hunt.retag();
    ui.tapes.settle();
    ui.focusQ = null;
    ui.renderBoard();
  }
  /** The other knows nothing of it yet: he is at home, or goes there. */
  private settle() {
    const { city } = this.h, H = this.L.host, now = this.h.now(), w = locate(city, H, now);
    if (H.home !== null && w.b === city.units[H.home].b && w.place) H.segs = [...cutAt(H.segs ?? [], now), { k: 'stay', place: w.place, t0: now, t1: Infinity }];
    else this.ui.goHome(H);
  }

  // ---- the clock ----

  tick(now: number) {
    const { ui, L } = this;
    if (!this.held || this.late || ui.closed) return;
    if (this.saved !== null) {
      if (this.bolts && !ui.busy && ui.talking !== this.V) { this.bolts = false; if (!ui.arrested) ui.bolt(L.host); return; }
      if (this.sent || ui.talking === this.V || ui.busy) return;
      this.sent = true;
      ui.escort(this.V, this.held.seat);
      ui.ring(ui.dispatcher, 'Диспетчер. Поняла вас. Машина уже едет, отвезут в Отдел. Чаем напоят, одеялом укроют.');
      return;
    }
    if (!this.rung && now >= SPEAKS && now < DEADLINE && ui.search.begun && !this.called) {
      this.rung = true;
      ui.ring(ui.dispatcher, `Диспетчер. ${L.asker.name} ходит по коридору и просит вас вернуться. Говорит, ${he(L.asker, 'сказал', 'сказала')} вам не всё.`);
      ui.renderBoard();
    }
    // The squad on the stairs, or the detective in that flat: it is not too late yet.
    if (now < GOES || (ui.takedown.busy && !ui.takedown.due) || ui.posts.detIn(L.unit.id)) return;
    this.fail();
  }
  /** Whoever had the call has asked for him. */
  get wantsTalk() { return this.rung && !this.called; }

  /** Which way the sled went off, as the neighbours saw it. */
  get way() {
    const { door } = this.L.b, { lie } = this.held!.late, dx = lie.x - door.x, dy = lie.y - door.y;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'на восток' : 'на запад') : dy > 0 ? 'на юг' : 'на север';
  }
  private fail() {
    const { ui, V, L, way } = this, d = this.held!.late, waited = ui.takedown.due === V;
    if (waited) ui.takedown.cancel();
    this.late = true;
    this.apply();
    ui.ruling.ruled = 'murder';
    ui.ruledMurder();
    ui.note('scene', 'Патруль', `${cap(homeAddress(this.h.city, L.unit))}. В начале седьмого соседи слышали крик, потом стало тихо. Дверь открыта, внутри никого. Пол мокрый, пахнет хлоркой. На полу квитанция на имя: ${V.name}. Из подъезда вывезли гружёные санки, ушли ${way}.`, [], 'held:late');
    // The boards there: for the technicians.
    ui.k.clues.push({ kind: 'stain', b: -1, f: 0, x: 0, y: 0, name: 'половицы из пустой квартиры', seen: true, taken: false, takeable: false, sent: false, wait: { b: d.stain.b, f: d.stain.f, x: d.stain.x, y: d.stain.y } });
    ui.hunt.begin();
    ui.tapes.settle();
    ui.ring(ui.dispatcher, `Диспетчер. ${waited ? 'Группа не дождалась вас и вошла сама. ' : ''}${L.b.address}, ${this.label}. В начале седьмого там кричали. Дверь открыта, никого, пол вымыт с хлоркой. Соседи видели гружёные санки, ушли ${way}. На полу квитанция: ${V.name}. Мне жаль, детектив.`);
    ui.ring(ui.harris, `Харрис. Мы опоздали. Теперь это убийство. Криминалистов в ту квартиру, патруль с собакой за санками. И найди мне того, кто это сделал.`);
    ui.renderBoard();
  }
  /** The case as it is once he is dead: said again when a save is opened. */
  private apply() {
    const { k } = this.ui, L = this.L, H = L.host, d = (L.dead = this.held!.late), V = k.victim, e = this.h.city.exits[0];
    const own = H.stays[0].place;
    Object.assign(k, { tk: d.tk, dep: DEADLINE - 300, arr: DEADLINE - 300, leave: d.lie.out, back: d.home, rough: [d.tk - 3600, d.tk + 1800], win: [d.tk - 1200, d.tk + 780], claim: [{ place: own, until: Infinity }] });
    V.stays = [{ place: { k: 'edge', x: e.x, y: e.y, what: 'вне района' }, until: Infinity }];
    V.segs = null; V.appears = Infinity;
  }

  save(): RescueSave { return { paper: this.paper, saved: this.saved, late: this.late, sent: this.sent, rung: this.rung }; }
  load(s: RescueSave | undefined) {
    if (!s || !this.held) return;
    Object.assign(this, { paper: s.paper, saved: s.saved, late: s.late, sent: s.sent, rung: s.rung });
    if (s.late) this.apply();
  }
}

// ---- what is said of the call ----

/** Whoever had it, once he owns to it. */
export const callSays = (V: Person, H: Person, asker: Person, sum: number) => `Тише. Мне велели молчать, а с вами особенно. ${he(H, 'Мужской', 'Женский')} голос: «${he(V, 'Он', 'Она')} у меня. ${sum} к шести утра. Пойдёте в полицию, больше ${he(V, 'его', 'её')} не увидите». Я всё равно ${he(asker, 'пришёл', 'пришла')}, а сказать ${he(asker, 'испугался', 'испугалась')}. У меня нет таких денег. До шести, понимаете?`;
/** Where it was nothing. */
export const silentSays = (V: Person, asker: Person) => `Ладно. Там молчали. Просто дышали в трубку. Я ${he(asker, 'решил', 'решила')}, что это ${V.name}, и говорил${he(asker, '', 'а')}, говорил${he(asker, '', 'а')}… А потом сказали, что ошиблись номером. Мне было стыдно вам рассказывать.`;

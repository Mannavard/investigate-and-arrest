/**
 * What is gone from the flat, and the search for it. The list is the detective's own work: a thing is on it once he has
 * looked at what it left behind. Read out over the radio it goes to the phone company and to the patrols, and each answers
 * when it has something: where her phone was last on, who in the town has been offered such things. That one, once he
 * talks, names the thief. Nothing here is lost by waiting: the buyer sits on what he has bought. Draft wording.
 */
import type { Answer, CaseUI } from './caseui';
import { SOLD, type LootId } from './loot';
import { homeAddress, streetLabel, streetNear, type Person } from './gen';
import { kindOf } from './grill';
import { nameIn } from './speech';
import { cap, he, hhmm } from './words';

/** `how`: what opened him up; `named`: he has named the one who brought it. */
export interface MissingSave { sent: [LootId, number][]; tower: boolean; found: boolean; named: 'number' | 'law' | 'word' | null }
export interface Row { id: LootId; text: string; sent: boolean }

/** From the list to the answers, game s. */
const TOWER = 12 * 60, PATROL = 35 * 60;

export class Missing {
  private sent = new Map<LootId, number>();
  private tower = false;
  private found = false;
  named: MissingSave['named'] = null;
  constructor(private ui: CaseUI) {}

  private get l() { return this.ui.k.loot; }
  private has(key: string) { return this.ui.notes.some((n) => n.key === key); }
  /** The box is found: the thing itself can be told from any other like it. */
  get number() { return this.has('loot:device') || this.has('loot:shelf'); }

  /** What he knows to be missing, as well as he knows it. */
  get list(): Row[] {
    const { l } = this, V = this.ui.k.victim;
    if (!l) return [];
    const row = (id: LootId, text: string | false): Row[] => (text ? [{ id, text, sent: this.sent.has(id) }] : []);
    return [
      ...row('phone', this.has('body') && `телефон ${he(V, 'погибшего', 'погибшей')}`),
      ...row('device', this.has('loot:device') && `${l.device.name}, № ${l.device.no}`),
      ...row('shelf', this.has('loot:shelf') ? `${l.shelf.name}, № ${l.shelf.no}` : this.has('dust') && 'что-то прямоугольное, стояло в комнате'),
      ...row('worn', this.has('loot:worn') && l.worn.name),
    ];
  }
  /** A thing with no more to it than its shape is nothing to look for. */
  private get due() { return this.list.filter((r) => !r.sent && (r.id !== 'shelf' || this.has('loot:shelf'))); }
  /** There is something to read out over the radio. */
  get wanted() { return !this.found && !this.ui.closed && this.due.length > 0; }
  /** Read out, and nobody has answered yet. */
  get waits() { return !this.found && SOLD.some((id) => this.sent.has(id)); }
  /** What has become of a thing on the list, for his papers. */
  fate(r: Row): string {
    if (r.id === 'worn') return this.ui.k.clues.some((c) => c.kind === 'loot') ? 'нашлось при обыске' : this.named ? 'вор оставил себе' : r.sent ? 'в розыске' : 'не передано';
    if (this.named) return 'нашлось у скупщика';
    return r.sent ? 'в розыске' : r.id === 'shelf' && !this.has('loot:shelf') ? 'неясно, что это было' : 'не передано';
  }
  get any() { return this.sent.size > 0; }
  get buyer(): Person | null { return this.found ? this.l!.buyer : null; }

  /** The dispatcher takes it down; her word on it. */
  send(): string {
    const { due } = this, first = !this.any, now = this.ui.h.now();
    for (const r of due) this.sent.set(r.id, now);
    this.ui.renderBoard();
    return `${first ? 'Записываю' : 'Дополняю'}: ${due.map((r) => r.text).join('; ')}. ${due.some((r) => r.id === 'phone') ? 'Телефон отдам оператору, остальное патрулям.' : 'Передам патрулям.'} ${first ? 'Кто-нибудь да видел. Краденое ночью не спит.' : ''}`.trim();
  }

  tick(now: number) {
    const { ui, l } = this;
    if (!l || this.found || !this.sent.size || ui.closed) return;
    const { city } = ui.h, at = (id: LootId) => this.sent.get(id) ?? Infinity, V = ui.k.victim, home = city.buildings[city.units[l.buyer.home!].b];
    if (!this.tower && now >= at('phone') + TOWER) {
      this.tower = true;
      const street = streetLabel(streetNear(city, home.door.x, home.door.y)), text = `Телефон ${he(V, 'погибшего', 'погибшей')} включали в ${hhmm(l.sold + 300)}, ближайшая вышка: ${street}. Через минуту его выключили.`;
      ui.note('paper', 'Оператор связи', text, [], 'tower');
      ui.ring(ui.dispatcher, `Диспетчер. Ответил оператор. ${text} Больше он в сети не появлялся.`);
      ui.renderBoard();
    }
    if (now >= Math.min(...SOLD.map(at)) + PATROL) {
      this.found = true;
      const q = l.buyer, who = `${q.name}, ${q.job!.title}`;
      ui.meet(q, true, 'диспетчер');
      ui.note('paper', 'Диспетчер', `Скупает вещи с рук, вопросов не задаёт: ${who}. Адрес: ${homeAddress(city, city.units[q.home!])}. Ночью туда кто-то приходил с сумкой.`, [], 'buyer', [q]);
      ui.ring(ui.dispatcher, `Диспетчер. Патрульные поспрашивали о ваших вещах. Говорят, такое ночью несут одному человеку: ${who}. ${homeAddress(city, city.units[q.home!])}. Покупает с рук и ${he(q, 'забывчив', 'забывчива')}, когда спрашивают.`);
      ui.renderBoard();
    }
  }

  // ---- the talk with the one who bought it ----

  asks(p: Person): { key: string; text: string; short?: string; ask: () => Answer }[] {
    const { l, ui } = this, k = ui.k;
    if (!l || p !== this.buyer || this.named) return [];
    const a = he(p, '', 'а'), base = `${p.id}:sale`;
    if (!ui.wasAsked(base)) return [{ key: 'sale', text: 'Этой ночью вам приносили вещи. Кто?', ask: () => ({ text: `Мало ли кто что носит. Купил${a} у прохожего. Лица не помню, темно было.`, tags: [] }) }];
    const hard = kindOf(p) === 'cold' || kindOf(p) === 'gang', law = `${base}-law`;
    const out: ReturnType<Missing['asks']> = [];
    if (this.number) out.push({ key: 'sale-number', text: `Номер на коробке из квартиры: ${this.has('loot:device') ? l.device.no : l.shelf.no}. Покажите вещь.`, short: 'Сверим номер с коробкой?', ask: () => this.name(p, 'number', 'Чёрт. Тот самый номер. Ладно, пишите.') });
    if (!ui.wasAsked(law)) out.push({
      key: 'sale-law', text: `${he(k.victim, 'Хозяина', 'Хозяйку')} этих вещей убили. Прокурор спросит, почему они у вас.`, short: 'Прокурор спросит, почему они у вас.',
      ask: () => (hard ? { text: 'Пусть спрашивает. Я купил' + a + ' вещь, а не человека. Больше ничего не скажу.', tags: [] } : this.name(p, 'law', `Убили?.. Мне сказали, вещи свои. Я в такое не лезу!`)),
    });
    out.push({ key: 'sale-word', text: 'Назовите имя, и вас я не трону.', ask: () => this.name(p, 'word', 'Слово? Я запомню, детектив. Вы тоже не забудьте.') });
    return out;
  }
  private name(p: Person, how: 'number' | 'law' | 'word', start: string): Answer {
    const { ui } = this, l = this.l!, K = ui.k.killer, b = he(K, '', 'а'), it = this.goods;
    this.named = how;
    ui.meet(K, true, `со слов: ${p.name}`);
    ui.leaveGoods(p, it);
    return {
      text: `${start} Это ${K.name}. ${he(K, 'Пришёл', 'Пришла')} около ${hhmm(Math.round(l.sold / 300) * 300)}, с сумкой, ${he(K, 'торопился', 'торопилась')}. ${cap(it)}: взял${he(p, '', 'а')} всё сразу. Была ещё одна вещь, ${l.worn.art === 'watch' ? 'часы' : 'кольцо'}, но ${he(K, 'он её оставил', 'она её оставила')} себе. Деньги ${he(K, 'взял', 'взяла')} и не считал${b}.`,
      tags: [{ cat: 'motive', about: K.id }], who: [K], told: [{ about: K, text: `Ночью ${he(K, 'принёс', 'принесла')} на продажу вещи ${nameIn(ui.k.victim, 'gen')}.` }],
    };
  }
  private get goods() { const l = this.l!; return `${l.device.name}, ${l.shelf.name} и телефон`; }

  /** The laboratory on what the buyer gave up. */
  compareSold(): string {
    const l = this.l!, V = this.ui.k.victim;
    return `Вещи от скупщика. ${cap(l.device.name)}: номер ${l.device.no}${this.has('loot:device') ? ', тот же, что на коробке' : ''}. ${cap(l.shelf.name)}: в пазах та же пыль, что на месте. На всех вещах пальцы ${he(V, 'погибшего', 'погибшей')}. Это из ${this.ui.k.house ? 'того дома' : 'той квартиры'}.`;
  }
  /** Known for hers beyond doubt: by the number, or by the laboratory. */
  get proven() { return !!this.named && (this.number || this.ui.notes.some((n) => n.key.startsWith('lab:sold'))); }

  /** Whom he has promised not to touch: kept in the town's history (world.ts). */
  get word(): number | null { return this.named === 'word' ? this.l!.buyer.id : null; }

  save(): MissingSave { return { sent: [...this.sent], tower: this.tower, found: this.found, named: this.named }; }
  load(s: MissingSave | undefined) { if (s) { this.sent = new Map(s.sent); Object.assign(this, { tower: s.tower, found: s.found, named: s.named }); } }
}

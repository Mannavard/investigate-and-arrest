/**
 * Where the dead one lived, when the body was found elsewhere (moved.ts). Two ways lead there, and either will do. Back
 * along the recordings of the one with the sled, to the door he came out of: a house is known at once, in a block of
 * flats somebody has to know the face. Or by her name: the laundry's mark on the collar is looked up in its book, or
 * one who knew her names her; the department's register has the address. Whoever simply walks in has found it as well.
 *
 * Draft wording.
 */
import type { CaseUI, Host } from './caseui';
import { homeAddress, type Person } from './gen';
import { cap, he, hhmm } from './words';

export interface TraceSave { known: boolean; how: How | null; house: boolean; asked: number | null }
/** By her name, by the recordings, by walking in. */
type How = 'name' | 'cams' | 'door';
/** The laundry's owner is got out of bed and finds the book, game s. */
const BOOK = 12 * 60;

export class Trace {
  /** The home is known. */
  known = false;
  how: How | null = null;
  /** A block of flats seen on the recordings: the house, not yet the flat. */
  house = false;
  /** When the dispatcher was asked of the laundry. */
  asked: number | null = null;
  constructor(private ui: CaseUI, private h: Host) {}

  private get on() { return !!this.ui.k.moved && !this.ui.closed; }
  private get tagSeen() { return !!this.ui.k.clues.find((c) => c.kind === 'body')?.seen; }
  /** The mark on the collar is there to be asked about. */
  get tagDue() { return this.on && this.tagSeen && this.asked === null && !this.ui.identified; }
  /** Asked, and no answer yet. */
  get waits() { return this.on && this.asked !== null && !this.ui.identified; }
  get address() { const { k } = this.ui; return homeAddress(this.h.city, k.unit); }

  tick(now: number) {
    if (!this.on) return;
    const { k } = this.ui, d = this.h.det;
    if (!this.known && d.b === k.b.id && d.f === k.unit.floor && !d.half) {
      const b = k.b, ri = b.floors[d.f].room[Math.floor(d.y - b.y) * b.w + Math.floor(d.x - b.x)];
      if (ri >= 0 && b.floors[d.f].rooms[ri].unit === k.unit.id) this.find('door');
    }
    if (this.waits && now >= this.asked! + BOOK && !this.ui.busy) this.fromBook();
  }

  // ---- the ways ----

  /** The one with the sled is seen coming out of her door, and noted. */
  sawDoor() {
    if (!this.on || this.known || this.house) return;
    if (this.ui.k.house) { this.find('cams'); return; }
    this.house = true;
    this.ui.note('scene', 'Дом', `Санки вывезли отсюда: ${this.ui.k.b.address}. Какая квартира, неизвестно. Соседи могут узнать ${he(this.ui.k.victim, 'погибшего', 'погибшую')} по снимку.`, [], 'trace:house');
    this.ui.renderBoard();
  }
  /** She has a name: the address is in the register. */
  named() { if (this.on) this.find('name'); }

  /** Over the radio: whose number it is. */
  ask(): string {
    const { tag } = this.ui.k.moved!, b = this.h.city.buildings[tag.b];
    this.asked = this.h.now();
    this.ui.renderBoard();
    return `Прачечная на ${b.address}, номер ${tag.no}. Закрыто, конечно. Подниму хозяйку, пусть листает журнал. Минут десять.`;
  }
  private fromBook() {
    const { ui } = this, V = ui.k.victim, { tag } = ui.k.moved!;
    ui.identify(false, undefined, 'журнал прачечной');
    ui.ring(ui.dispatcher, `Диспетчер. Нашли в журнале номер ${tag.no}: ${V.name}, ${this.address}. Хозяйка просила передать, что рубашки готовы. Я не стала объяснять.`);
    ui.renderBoard();
  }

  private find(how: How) {
    if (this.known) return;
    this.known = true;
    this.how = how;
    const { ui } = this, { k } = ui;
    if (how !== 'name') ui.note('scene', 'Второе место', how === 'cams' ? `Санки вывезли отсюда: ${this.address}.` : `${cap(this.address)}: дверь была не заперта, внутри кровь.`, [], 'trace:home');
    this.open();
    if (how !== 'door') this.h.say(`Дом ${he(k.victim, 'погибшего', 'погибшей')}: ${this.address}.`, 'news');
    ui.renderBanner();
    ui.renderBoard();
  }
  /** He left the flat unlocked; the patrol sees to the door of the house. */
  private open() { this.h.shutHome?.(this.ui.k.unit.id, false); }

  /** In a few words, for the task: how far he has come. */
  get hint(): string | undefined {
    return this.known ? undefined : this.house ? 'дом известен, квартира нет' : this.waits ? `прачечная ответит к ${hhmm(this.asked! + BOOK)}` : undefined;
  }
  /** Shown the picture, whoever lives in the same house knows her. */
  knows(p: Person) { const { k } = this.ui; return !!k.moved && p.home !== null && this.h.city.units[p.home].b === k.b.id; }

  save(): TraceSave { return { known: this.known, how: this.how, house: this.house, asked: this.asked }; }
  load(s: TraceSave | undefined) { if (s) Object.assign(this, s); }
}

/**
 * A home the detective is let into, looked through as the scene is: its furniture, and what lies there. Nothing is made
 * up for the case: whose things hang where follows from who sleeps in which room, and what is hidden among them is read
 * out of their history (past.ts) — letters of an affair, a loan, an old matter with the police, cards. The guilty and
 * the innocent alike have something to find, and by each thing it can be seen whose it is.
 *
 * The same home is the same at every visit: the dice are its own. Pictures: closeup.ts. Draft wording.
 */
import { Rng } from '../core/rng';
import { shoeSize, type Surface } from './case';
import { calDate, firms, HOME_SIZE, placeOn, SURFACES, type Bill, type Doc, type HomeArt, type Item, type ItemArt, type Spot } from './devices';
import { bedAt, FT, homeAddress, type City, type Person, type Unit } from './gen';
import { owes, pastOf, trystAt, YEAR, type SideKind } from './past';
import { END, OLD } from './pasttext';
import { loanOf } from './tietext';
import { WEAR, type Wear } from './wear';
import { cap, he } from './words';

/** A piece of furniture to look at: where it stands (the town's tiles) and what is on it or in it. */
export interface HomeSpot extends Pick<Spot, 'surf' | 'items' | 'flip'> {
  id: string; name: string; b: number; f: number; x: number; y: number;
  /** Half its width and depth, tiles: a long table is reached from its edge. */
  hw: number; hh: number;
  /** From how far it is looked at: a stand squeezed in behind a bed, over the bed. */
  near: number;
  /** Whose it is; empty: everybody's. */
  of: number[];
  /** Nothing there says anything of them: this is said instead. */
  bare: string;
}

/** The furniture worth a look, and what of the homes' pieces it is. Wardrobes and nightstands: every room's. */
const LOOK: [Surface, string[]][] = [['wardrobe', ['wardrobe', 'closet']], ['coats', ['coats']], ['desk', ['desk']], ['night', ['nightstand']], ['sideboard', ['sideboard', 'dresser']],
  ['kitchen', ['table']], ['coffee', ['coffee']], ['shelf', ['bookshelf']], ['basin', ['basin']], ['bin', ['bin']], ['toilet', ['toilet']], ['washer', ['washer']], ['hamper', ['hamper']], ['bed', ['bed']], ['sofa', ['sofa']]];
/** In a room with no wardrobe and no table things lie here; with nothing on it there is nothing to look at. */
const LAST: Surface[] = ['bed', 'sofa'];
const EACH = new Set<Surface>(['wardrobe', 'night']);
const BARE: Partial<Record<Surface, string>> = {
  bin: 'Чистый пакет. Мусор недавно вынесли.', shelf: 'Только книги. Между страниц ничего.', night: 'Лампа и пыль. Ничего личного.', toilet: 'Чисто. Крышка бачка снимается.', washer: 'Барабан пуст.', hamper: 'Бельё на стирку. Под ним ничего.',
};

/** How far a point is from the piece itself. */
export const farFrom = (s: Pick<HomeSpot, 'x' | 'y' | 'hw' | 'hh'>, x: number, y: number) => Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hw), Math.max(0, Math.abs(y - s.y) - s.hh));
/** Within this he can look at it, and an arm's length more where he can come no closer; what is further is not for him. */
const NEAR = 1.05, FAR = 1.75;

const wedded = (p: Person, q: Person) => p.links.some((l) => l.to === q.id && /^(муж|жена)$/.test(l.kind));
const first = (p: Person) => p.name.split(' ')[0];
const yearOf = (day: number) => calDate(day, 0, true).slice(-4);

export function homeSpots(city: City, unit: number, victim: Person | null = null, old = false): HomeSpot[] {
  const u = city.units[unit], P = city.people, rng = new Rng(`home ${city.seed} ${unit}`);
  const all = u.residents.map((id) => P[id]).filter((p) => !p.gone);
  const spots = furniture(city, u, all);
  const home = new Home(city, u, all, spots, rng, victim, old);
  home.clothes();
  home.lives();
  home.daily();
  const out = spots.filter((s) => s.items.length || !LAST.includes(s.surf));
  for (const s of out) s.items.forEach((it) => sign(it, `look:${unit}:${s.id}`));
  return out;
}

/** What each thing is noted by: its place and itself, so that a save knows it again. */
function sign(it: Item, at: string) {
  if (it.ev) it.ev.key = `${at}:${it.ev.key}`;
  it.box?.items.forEach((q) => sign(q, `${at}:in`));
}

function furniture(city: City, u: Unit, all: Person[]): HomeSpot[] {
  const b = city.buildings[u.b], beds = bedAt(city, u.id), out: HomeSpot[] = [];
  const roomAt = (f: number, x: number, y: number) => b.floors[f].room[y * b.w + x];
  for (const [surf, kinds] of LOOK) {
    const taken = new Set<string>();
    b.floors.forEach((fl, f) => fl.furn.forEach((p) => {
      const ri = roomAt(f, p.x, p.y);
      if (!kinds.includes(p.kind) || ri < 0 || fl.rooms[ri].unit !== u.id) return;
      // One wardrobe to a room; two nightstands by a double bed are his and hers.
      const room = surf === 'night' ? `${f}:${p.x}:${p.y}` : `${f}:${ri}`;
      if (taken.has(room) || (taken.size && !EACH.has(surf))) return;
      const at = { x: b.x + p.x + p.w / 2, y: b.y + p.y + p.h / 2, hw: p.w / 2, hh: p.h / 2 };
      const step = Math.min(...[...fl.room].flatMap((r, i) => (r === ri && fl.t[i] === FT.FLOOR && !fl.solid[i] ? [farFrom(at, b.x + (i % b.w) + 0.5, b.y + Math.floor(i / b.w) + 0.5)] : [])));
      if (step > FAR) return;
      taken.add(room);
      const of = EACH.has(surf) ? all.filter((q) => { const w = beds.get(q.id); return w && w.f === f && roomAt(f, w.x, w.y) === ri; }).map((q) => q.id) : [];
      out.push({ id: `${surf}${out.filter((s) => s.surf === surf).length}`, surf, name: SURFACES[surf].name, items: [], b: b.id, f, ...at, near: Math.max(NEAR, step + 0.1), of, bare: BARE[surf] ?? 'Ничего, что говорило бы о хозяевах.', ...(p.flip && surf === 'night' ? { flip: true } : {}) });
    }));
  }
  // A bed with one on each side: the first stand is the one's, the second the other's.
  const pairs = new Map<string, HomeSpot[]>();
  for (const s of out) if (s.surf === 'night' && s.of.length > 1) { const k = s.of.join(); pairs.set(k, [...(pairs.get(k) ?? []), s]); }
  for (const list of pairs.values()) if (list.length > 1) { const of = list[0].of; list.forEach((s, i) => { s.of = of.filter((_, n) => n % list.length === i); }); }
  // Whoever has no wardrobe in his room keeps his things in one nobody sleeps by, or in the first.
  const wards = out.filter((s) => s.surf === 'wardrobe'), kept = new Set(wards.flatMap((s) => s.of));
  for (const p of all) if (!kept.has(p.id) && wards.length) (wards.find((s) => !s.of.length) ?? wards[0]).of.push(p.id);
  for (const s of [...wards, ...out.filter((q) => q.surf === 'night')]) if (s.of.length) s.name = `${s.surf === 'night' ? 'Тумбочка' : 'Шкаф'}: ${s.of.map((id) => city.people[id].name).join(', ')}`;
  return out;
}

const RAIL = 43, FOOT = 181, SHELF = 35, LEFT = 48, RIGHT = 210;
const HOOKS = [78, 111, 143], HOOK = 15;
const HIS: HomeArt[] = ['h-blue', 'h-white', 'h-olive', 'h-rust', 'h-trousers', 'h-suit'], HERS: HomeArt[] = ['h-dress', 'h-cream', 'h-navy', 'h-white', 'h-trousers'];
const NAME: Partial<Record<HomeArt, string>> = {
  'h-blue': 'Рубашка', 'h-white': 'Светлая рубашка', 'h-olive': 'Пиджак', 'h-rust': 'Куртка', 'h-trousers': 'Брюки', 'h-suit': 'Костюм с галстуком', 'h-overalls': 'Рабочий комбинезон', 'h-dress': 'Платье', 'h-cream': 'Блузка', 'h-navy': 'Плащ',
};
/** What is to be seen on a garment, whoever wears it. */
const WORN: Partial<Record<HomeArt, string>> = {
  'h-blue': 'Воротник потёрт. Любимая, судя по всему.', 'h-white': 'Выглажена.', 'h-olive': 'Локти блестят от стола.', 'h-rust': 'Для прохладной погоды. Карманы пусты.', 'h-trousers': 'Стрелки на месте.', 'h-suit': 'Надевали пару раз.',
  'h-overalls': 'Въевшееся масло. В этом работали, и недавно.', 'h-dress': 'Выходное.', 'h-cream': 'Свежая, после стирки.', 'h-navy': 'Для дождя. Карманы пусты.',
};
const SIDE: Partial<Record<SideKind, string>> = { loader: 'разгрузка, ночь', dishes: 'посуда, вечер', cleaner: 'полы, после закрытия', ironing: 'глажка, вечер' };

class Home {
  /** The rack takes three; whoever has none keeps his coat with his other clothes. */
  private hooked = new Set<number>();
  /** Whose lover's things are laid out already. */
  private hosts = new Set<number>();

  constructor(private city: City, private u: Unit, private all: Person[], private spots: HomeSpot[], private rng: Rng, private victim: Person | null, /** In the words of a case begun before (case.ts). */ private old: boolean) {}

  private of(surf: Surface) { return this.spots.filter((s) => s.surf === surf); }
  private wardrobeOf(p: Person) { return this.of('wardrobe').find((s) => s.of.includes(p.id)); }

  /** Laid on the first of these it fits on; a stand by a bed only if it is his own or nobody's. */
  private put(p: Person | null, art: ItemArt, key: string, name: string, text: string, prefs: Surface[], more: Partial<Item> = {}): boolean {
    const mine = (s: HomeSpot) => !s.of.length || (!!p && s.of.includes(p.id));
    for (const surf of [...prefs, ...LAST]) for (const s of this.of(surf)) {
      if (!mine(s)) continue;
      const it: Item = { ...thing(art, key, name, text), ...more };
      if (surf === 'shelf') {
        // Only a sheet goes in between the books.
        const gap = GAPS.find(([x, y]) => !s.items.some((o) => o.x === x && o.y === y));
        if (!it.doc || !gap || art === 'sticky') continue;
        s.items.push({ ...it, art: 'tuck', x: gap[0], y: gap[1] });
        return true;
      }
      if (placeOn(this.rng, s, it)) return true;
    }
    return false;
  }

  // ---- what they wear ----

  clothes() {
    this.rack();
    for (const s of this.of('wardrobe')) this.wardrobe(s);
    // A studio has neither: what was taken off lies on the bed.
    for (const p of this.all) {
      const g = this.hosts.has(p.id) ? null : this.guest(p);
      if (g) {
        const t = this.guestDress(p, g.o);
        // Off its hanger a shirt lies face up.
        const shirt = t.art === 'h-blue';
        this.put(p, shirt ? 'w-flannel' : t.art, `guest:${p.id}`, t.name, t.text, [], { dye: shirt ? '#6f8197' : t.dye });
      }
      if (this.hooked.has(p.id)) continue;
      const { art, text, box } = this.wearOf(p);
      if (this.put(p, art, `wear:${p.id}`, `${cap(p.coatName)}, ${p.name}`, text, [], { dye: p.coat, ...(box && { box }) })) this.hooked.add(p.id);
    }
    this.brushes();
  }

  private wearOf(p: Person): { art: HomeArt; text: string; box?: Item['box'] } {
    const w = (p.genome.clothes in WEAR ? p.genome.clothes : 'coat') as Wear, cards = this.cards(p);
    return { art: `w-${w}`, text: cards ? 'Во внутреннем кармане что-то твёрдое.' : 'В карманах только мелочь.', ...(cards && { box: { name: 'Из кармана', items: [{ ...thing('cards', `cards:${p.id}`, 'Колода и фишки', `Из кармана: ${p.name}. ${cards}`), x: 96, y: 74 }] } }) };
  }
  /** What the cards tell, if he still plays. */
  private cards(p: Person): string | null {
    const s = pastOf(this.city, p).sides.find((x) => x.kind === 'cards' && x.until === undefined);
    return s ? `Карты затёрты. На фишках клеймо: ${this.city.buildings[s.b].name}.` : null;
  }

  private rack() {
    const s = this.of('coats')[0];
    if (!s) return;
    this.all.slice(0, HOOKS.length).forEach((p, i) => {
      this.hooked.add(p.id);
      const { art, text, box } = this.wearOf(p);
      s.items.push({ ...thing(art, `wear:${p.id}`, `${cap(p.coatName)}, ${p.name}`, text), x: HOOKS[i] - (HOME_SIZE[art][0] >> 1), y: HOOK, dye: p.coat, ...(box && { box }) });
      const foot: HomeArt = p.age < 30 ? 's-sneakers' : p.sex === 'f' ? 's-boots' : 'r-shoes';
      s.items.push({ ...thing(foot, `shoes:${p.id}`, `Обувь, ${p.name}`, `Размер ${shoeSize(p)}. Подошвы сухие.`), x: [70, 104, 138][i], y: 145 - HOME_SIZE[foot][1] });
    });
    if (this.all.length === 1) s.items.push({ ...thing('r-scarf', 'scarf', 'Шарф', 'Тёплый, в крупную вязку.'), x: 134, y: HOOK });
    if (this.rng.chance(0.6)) s.items.push({ ...thing('r-umbrella', 'umbrella', 'Зонт', 'Сухой.'), x: 162, y: 11 });
  }

  private wardrobe(s: HomeSpot) {
    const { city, rng } = this, who = s.of.map((id) => city.people[id]), guest = who.map((p) => this.guest(p)).find((g) => g);
    let x = LEFT;
    const right = guest ? RIGHT - HOME_SIZE['h-dress'][0] - 6 : RIGHT;
    who.forEach((p, i) => {
      const end = Math.round(LEFT + ((right - LEFT) * (i + 1)) / who.length) - 3, shop = pastOf(city, p).need.why.includes('shop');
      // No rack in this home: his coat is here, and it hangs first.
      if (!this.hooked.has(p.id)) {
        const { art, text, box } = this.wearOf(p);
        s.items.push({ ...thing(art, `wear:${p.id}`, `${cap(p.coatName)}, ${p.name}`, text), x, y: RAIL, dye: p.coat, ...(box && { box }) });
        this.hooked.add(p.id);
        x += HOME_SIZE[art][0] + 4;
      }
      const pool = p.sex === 'f' ? [HERS[0], ...rng.shuffle(HERS.slice(1))] : rng.shuffle(HIS.slice());
      for (const art of [...(shop ? ['h-overalls' as const] : []), ...pool.slice(0, rng.int(3, 5))]) {
        const [w] = HOME_SIZE[art];
        if (x + w > end) continue;
        s.items.push({ ...thing(art, `${art}:${p.id}`, `${NAME[art]}, ${p.name}`, WORN[art]!), x, y: RAIL, ...(art === 'h-dress' && { dye: p.coat }) });
        x += w + 4;
      }
      x = end + 4;
      const foot: HomeArt = p.sex === 'f' ? 's-flats' : 's-brogues';
      s.items.push({ ...thing(foot, `foot:${p.id}`, `Обувь, ${p.name}`, `Размер ${shoeSize(p)}. Подошвы сухие.`), x: LEFT + 10 + Math.round(((right - LEFT) * i) / Math.max(1, who.length)), y: FOOT - HOME_SIZE[foot][1] });
    });
    s.items.push({ ...thing('f-blue', 'linen', 'Стопка белья', 'Полотенца и простыни. Между ними ничего.'), x: 54, y: SHELF - 18 });
    if (who.length > 1) s.items.push({ ...thing('f-mix', 'sweaters', 'Стопка свитеров', 'Вперемешку, на всех.'), x: 104, y: SHELF - 19 });
    if (guest) this.guestThings(s, guest.p, guest.o);
  }

  /** His lover, when it is his home they meet at. */
  private guest(p: Person): { p: Person; o: Person } | null {
    const a = this.affair(p);
    return a && trystAt(this.city, a) === p.home ? { p, o: this.city.people[a.other] } : null;
  }
  private affair(p: Person) { return pastOf(this.city, p).affairs.find((a) => a.until === undefined && this.city.people[a.other].home !== p.home) ?? null; }

  private guestDress(p: Person, o: Person) {
    const f = o.sex === 'f', art: HomeArt = f ? 'h-dress' : 'h-blue';
    if (!this.old) {
      const same = this.all.some((q) => shoeSize(q) === shoeSize(o)), rest = same ? 'Бирка другой марки, чем у остальных вещей.' : 'Остальные вещи здесь другого размера.';
      return { art, name: f ? 'Платье' : 'Мужская рубашка', text: `${f ? 'Не новое' : 'Не новая'}. ${rest}`, dye: f ? '#5a7a86' : undefined };
    }
    const lives = this.all.length === 1 ? `${p.name} живёт ${he(p, 'один', 'одна')}` : `Из тех, кто здесь живёт, ${f ? 'такое не носит' : 'такую не носит'} никто`;
    return { art, name: f ? 'Чужое платье' : 'Чужая рубашка', text: `${lives}. ${f ? 'Платье не новое, его здесь надевают' : 'Рубашка не новая, её здесь надевают'} и оставляют до следующего раза.`, dye: f ? '#5a7a86' : undefined };
  }
  private guestThings(s: HomeSpot, p: Person, o: Person) {
    const f = o.sex === 'f', { art, name, text, dye } = this.guestDress(p, o), foot: HomeArt = f ? 's-heels' : 's-brogues', a = shoeSize(o), b = shoeSize(p);
    this.hosts.add(p.id);
    s.items.push({ ...thing(art, `guest:${p.id}`, name, text), x: RIGHT - HOME_SIZE[art][0], y: RAIL, dye });
    s.items.push({ ...thing(foot, `guest-shoes:${p.id}`, f ? 'Женские туфли' : 'Мужские ботинки', `Размер ${a}. ${a === b || !this.old ? 'Стоят отдельно от остальных.' : `У хозя${he(p, 'ина', 'йки')} ${b}.`}`), x: 180, y: FOOT - HOME_SIZE[foot][1] });
  }

  /** As many brushes as there are mouths, and one more for whoever stays the night. */
  private brushes() {
    const s = this.of('basin')[0];
    if (!s) return;
    const guests = this.all.filter((p) => this.guest(p)).length, n = Math.min(3, this.all.length + guests), art = `brush${n}` as HomeArt;
    if (!this.all.length) return;
    const live = this.all.length === 1 ? 'живёт один человек' : this.all.length === 2 ? 'живут двое' : 'живут трое', of = n === 1 ? 'Одна щётка' : n === 2 ? 'Две щётки' : 'Три щётки';
    s.items.push({ ...thing(art, 'brushes', 'Стакан со щётками', this.old ? `${of}. По базе здесь ${live}.` : `${of}.`), x: 30, y: 4, k: 0.72 });
  }

  // ---- what is in their lives ----

  lives() {
    for (const p of this.all) {
      const h = pastOf(this.city, p);
      this.love(p);
      if (!this.hooked.has(p.id) && this.cards(p)) this.put(p, 'cards', `cards:${p.id}`, 'Колода и фишки', `${p.name}. ${this.cards(p)}`, ['night', 'sideboard', 'coffee', 'kitchen', 'desk']);
      for (const t of h.ties) if (t.sort === 'debt' && t.turn) this.debt(p, this.city.people[t.to], owes(t.kind), t);
      for (const o of h.old) this.police(p, o);
      for (const sd of h.sides) if (sd.until === undefined && SIDE[sd.kind]) {
        const at = this.city.buildings[sd.b].name, body = `${cap(at)}\n${SIDE[sd.kind]}\nплатят в руки`;
        this.paper(p, 'note', `side:${p.id}`, 'Листок из блокнота', { paper: 'note', hand: true, body }, `Для себя, рукой: ${p.name}. ${body.replace(/\n/g, ', ')}.`, ['night', 'desk', 'kitchen', 'sideboard', 'coffee', 'shelf']);
      }
      if (h.need.why.includes('shop') || h.need.why.includes('creditors')) this.bank(p, h.need.why.includes('shop'));
      const ex = h.ties.find((t) => t.sort === 'ex' && t.turn);
      if (ex) {
        const q = this.city.people[ex.to], on = calDate(ex.turn!.day, 0, true);
        this.paper(p, 'a4stamp', `ex:${p.id}`, 'Документ с печатью', { paper: 'a4stamp', title: 'Свидетельство о разводе', meta: [on], body: `Брак между ${he(p, 'гражданином', 'гражданкой')} ${p.name} и ${he(q, 'гражданином', 'гражданкой')} ${q.name} расторгнут ${on}.` }, `Свидетельство о разводе: ${p.name} и ${q.name}, ${on}.`, ['desk', 'sideboard', 'shelf', 'night', 'coffee', 'kitchen']);
      }
    }
    // Those who are married have it standing in plain sight.
    for (const p of this.all) {
      const q = this.all.find((x) => x.id > p.id && wedded(p, x));
      if (q) this.put(p, 'keepsake', `frame:${p.id}`, 'Снимок в рамке', `${p.name} и ${q.name}. Держат на видном месте.`, ['sideboard', 'night', 'coffee', 'kitchen', 'desk'], { faces: [p, q] });
    }
  }

  private paper(p: Person, art: ItemArt, key: string, name: string, doc: Doc, text: string, prefs: Surface[]) {
    return this.put(p, art, key, name, text, prefs, { doc });
  }

  /** What there is of an affair: put away in a box from those he lives with, by the bed if he lives alone. */
  private love(p: Person) {
    const a = this.affair(p), { city } = this;
    if (!a?.hidden.length) return;
    const o = city.people[a.other], days = city.day - a.since, years = Math.round(days / YEAR), at = trystAt(city, a);
    const long = days > 1.5 * YEAR ? `Первому больше ${years > 4 ? 'пяти лет' : years > 2 ? 'двух лет' : 'года'}.` : days > 60 ? 'Все за последний год.' : 'Все за последние недели.';
    const body = `Жду в четверг, как всегда.${at !== null && at === o.home ? ' Дверь не запираю.' : at === p.home ? ' Оставь ключ, где обычно.' : ''}\n\n${first(o)}`;
    const beside = o === this.victim ? he(o, 'погибший', 'погибшая') : p.links.some((l) => /^(муж|жена)$/.test(l.kind)) ? he(o, 'не муж', 'не жена') : he(o, 'мужчина', 'женщина');
    const photo = `${p.name}, а рядом ${beside}. На обороте дата и две буквы: «${o.name[0]}. и ${p.name[0]}.»`, letter = `Кому: ${p.name}. «${body.replace(/\s*\n+\s*/g, ' ')}».`;
    const s = this.wardrobeOf(p), doc: Doc = { paper: 'note', hand: true, body };
    if (this.all.length > 1 && s) {
      const n = s.items.filter((q) => q.art === 'f-box').length;
      s.items.push({ ...thing('f-box', `box:${p.id}`, 'Коробка из-под обуви', 'Задвинута к самой стенке. На крышке нет пыли.'), x: 160 - n * 6, y: SHELF - HOME_SIZE['f-box'][1] - n * 8, box: { name: 'Коробка из-под обуви', items: [
        { ...thing('shoebox', `letters:${p.id}`, 'Письма, перевязанные лентой', `Почерк один и тот же. ${long}`), x: 20, y: 44 },
        { ...thing('photo', `photo:${p.id}`, 'Снимок', photo), x: 118, y: 36, faces: [p, o] },
        { ...thing('note', `letter:${p.id}`, 'Письмо', letter), x: 178, y: 62, doc },
      ] } });
      return;
    }
    const near: Surface[] = ['night', 'desk', 'coffee', 'sideboard', 'kitchen'];
    this.put(p, 'photo', `photo:${p.id}`, 'Снимок', photo, near, { faces: [p, o] });
    this.paper(p, 'note', `letter:${p.id}`, 'Письмо', doc, letter, [...near, 'shelf']);
  }

  /** The one who lent keeps the receipt; the one who owes, a note to himself. */
  private debt(p: Person, q: Person, his: boolean, t: { turn?: { day: number; why: Parameters<typeof loanOf>[4] } }) {
    const [who, to] = his ? [p, q] : [q, p], loan = loanOf(this.city, who, to, t.turn!.day, t.turn!.why), late = loan.over ? ' Срок прошёл.' : '';
    const prefs: Surface[] = ['desk', 'sideboard', 'night', 'kitchen', 'coffee', 'shelf'];
    if (his) this.paper(p, 'note', `owes:${q.id}`, 'Листок из блокнота', { paper: 'note', hand: true, title: 'Долг', body: `${q.name}\n${loan.sum} $\nдо ${loan.due}` }, `Рукой хозя${he(p, 'ина', 'йки')} (${p.name}): долг ${loan.sum} долларов, кому: ${q.name}, вернуть до ${loan.due}.${late}`, prefs);
    else this.paper(p, 'note', `lent:${q.id}`, 'Расписка', { paper: 'note', hand: true, title: 'Расписка', body: `Я, ${q.name}, ${he(q, 'получил', 'получила')} в долг ${loan.sum} долларов. Обязуюсь вернуть до ${loan.due}.`, sign: q.name.split(' ').pop() }, `${q.name} ${he(q, 'получил', 'получила')} в долг ${loan.sum} долларов, вернуть до ${loan.due}. Кто дал: ${p.name}.${late}`, prefs);
  }

  private police(p: Person, o: ReturnType<typeof pastOf>['old'][number]) {
    const head = { name: 'Департамент полиции', sub: 'следственный отдел', color: '#28405f', mark: 'П' }, on = calDate(o.day, 0, true), year = yearOf(o.day);
    const prefs: Surface[] = ['sideboard', 'desk', 'shelf', 'night', 'kitchen', 'coffee'];
    if (o.end === 'dropped' || o.end === 'cleared') {
      this.paper(p, 'envelope', `old:${p.id}`, 'Старый конверт', { paper: 'a4', head, meta: [on], to: p.name, title: 'Повестка', body: `Вам надлежит явиться для дачи показаний.\n\nДело: ${OLD[o.what]}.\n\nПриписка от руки: ${END[o.end]}.` }, `Повестка, ${year} год: ${p.name}. Дело: ${OLD[o.what]}. Приписка: ${END[o.end]}.`, prefs);
    } else this.paper(p, 'a4stamp', `old:${p.id}`, 'Документ с печатью', { paper: 'a4stamp', meta: [on], title: 'Выписка из приговора', body: `${he(p, 'Осуждён', 'Осуждена')}: ${p.name}.\n\nДело: ${OLD[o.what]}.\nНаказание: ${END[o.end]}.` }, `Выписка из приговора, ${year} год: ${p.name}. ${cap(OLD[o.what])}, ${END[o.end]}.`, prefs);
  }

  /** The bank presses for its money: read and kept, or torn up in anger. */
  private bank(p: Person, shop: boolean) {
    const F = firms(this.city), what = shop ? 'кредиту на мастерскую' : 'вашему кредиту';
    const doc: Doc = { paper: 'a4', head: { name: F.bank, sub: 'отдел по работе с заёмщиками', color: '#1f5f7b', mark: F.bankMark }, meta: [calDate(this.city.day, 4)], to: p.name, title: 'Напоминание', body: `Подходит срок платежа по ${what}. Просим внести его вовремя.\n\nПри задержке начисляются пени.` };
    const text = `${F.bank} напоминает о платеже по ${shop ? 'кредиту на мастерскую' : 'кредиту'}. Кому: ${p.name}.`;
    if (this.rng.chance(0.5) && this.put(p, 'torn', `bank:${p.id}`, 'Обрывки бумаги', text, ['bin'], { doc, torn: true })) return;
    this.paper(p, 'envelope', `bank:${p.id}`, 'Конверт', doc, text, ['desk', 'sideboard', 'kitchen', 'coffee', 'night', 'shelf']);
  }

  // ---- a life like any other ----

  daily() {
    const { rng, all, city } = this, p = all[0];
    if (!p) return;
    const poor = all.some((q) => pastOf(city, q).need.level >= 2), F = firms(city), months = poor ? rng.int(1, 3) : 0;
    const elec = rng.int(90, 160) * (all.length + 1), water = rng.int(2, 4) * all.length + 1, a = rng.int(10000, 40000), b = rng.int(300, 900);
    const bill: Bill = {
      firm: F.utility, account: String(rng.int(100000, 999999)), period: 'ноябрь 2026', issued: '03.12.2026', due: '25.12.2026', to: p.name, address: homeAddress(city, this.u),
      rows: [{ svc: 'Электроэнергия', unit: 'кВт·ч', prev: a, cur: a + elec, tariff: 0.19 }, { svc: 'Холодная вода', unit: 'м³', prev: b, cur: b + water, tariff: 3.12 }],
      debt: months ? Math.round((elec * 0.19 + water * 3.12) * months * 100) / 100 : 0, months,
    };
    this.paper(p, 'envelope2', 'bill', 'Счёт', { paper: 'a4', title: 'Счёт', body: '', bill }, months ? `За свет и воду, долг за ${months === 1 ? 'месяц' : `${months} месяца`}.` : 'За свет и воду. Долгов нет.', ['kitchen', 'sideboard', 'desk', 'coffee']);
    const list = rng.pick(['хлеб\nмолоко', 'стоматолог\nпт 10:00', 'позвонить\nмаме', 'лампочки\nсоль']);
    this.paper(p, 'sticky', 'sticky', 'Стикер', { paper: 'sticky', hand: true, body: list }, `«${list.replace('\n', ' ')}».`, rng.chance(0.5) ? ['bin', 'kitchen'] : ['kitchen', 'desk', 'sideboard', 'coffee']);
  }
}

/** Where a paper can stand on the bookshelf: gaps between the books. */
const GAPS: [number, number][] = [[112, 27], [189, 27], [124, 89], [142, 149]];

const thing = (art: ItemArt, key: string, name: string, text: string): Item => ({ art, name, x: 0, y: 0, ev: { key, title: 'Осмотр жилья', text: `${name}. ${text}`, tags: [] }, said: text });

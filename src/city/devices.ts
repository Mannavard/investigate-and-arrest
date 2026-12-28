/**
 * What the victim left about the flat, and where. Two layers: the furniture (the case's surfaces —
 * a desk, the coffee table, the nightstand, the kitchen table, the bookshelf, the sideboard, the floor
 * by the body) and what lies on it — the phone, the wallet with the ID, a computer, papers. Any of it
 * may be missing: a flat without a desk has no PC, a robber takes the cash, the phone may be gone.
 * Each suspect's paper lies where such a thing would (a lawyer's letter with the post, a threat pushed
 * under the door, a complaint typed on the computer); ordinary things of a life lie round them — a
 * till receipt, a bill, a sticky note — so the player searches a home, not a list of clues.
 * Pictures and screens are drawn by closeup.ts; this is only what is in them.
 */
import { AGO, whyPaper } from './lost';
import { homeOfVictim } from './moved';
import { he, hhmm } from './words';

import { type Case, type Motive, type Surface, type Tag } from './case';
import type { Loot } from './loot';
import { mugOf, writerOf, type Staged } from './staged';
import { Rng } from '../core/rng';
import { homeAddress, type Building, type City, type Person } from './gen';

/** What reaches the board once it is looked at. The key keeps a thing from being noted twice. */
export interface Ev { key: string; title: string; text: string; tags: Tag[]; /** The paper itself, when it is one: the board pins it as it is. */ doc?: Doc; /** In a home searched: evidence, to be packed by the technicians. */ take?: Take }
/** What a search is after, and whose it is. */
export interface Take { kind: 'coat' | 'shoes' | 'gun' | 'blade' | 'wallet' | 'loot' | 'keys' | 'script' | 'sledge' | 'stain'; pid: number }

/** A paper as it is printed or written: its look, its letterhead, the words. */
export interface Doc {
  paper: 'a4' | 'a4stamp' | 'note' | 'sticky' | 'receipt';
  hand?: boolean;
  /** Whose hand, where it matters (staged.ts, writerOf); none: the one hand everybody writes in. */
  writer?: number;
  caps?: boolean;
  /** A letterhead: the firm's name, a line under it, its colour and a mark (one or two letters). */
  head?: { name: string; sub: string; color: string; mark: string };
  /** Small lines at the top right: the date, a number. */
  meta?: string[];
  to?: string;
  title?: string;
  body: string;
  sign?: string;
  /** A till receipt's rows: what and how much. */
  rows?: [string, string][];
  /** A real till receipt, printed on thermal paper (closeup.ts lays it out). */
  rc?: Receipt;
  /** A utility bill with its meters, tariff and what is owed. */
  bill?: Bill;
  /** A bank statement (the bank's answer to the police). */
  st?: Things['bank'] & { holder: string };
}

/** A shop's till receipt: the shop and where it is, the till, the time, the goods, how it was paid. */
export interface Receipt {
  shop: string; address: string; reg: string; till: number; no: number; cashier: string; date: string; time: string;
  rows: { n: string; q: number; p: number }[];
  /** Paid by card: its last four digits; else cash. */
  card: string | null; auth: string; club: string | null;
}
/** A utility company's bill: meters, tariff, sums, and any debt carried from before. */
export interface Bill {
  firm: string; account: string; period: string; issued: string; due: string; to: string; address: string;
  rows: { svc: string; unit: string; prev: number; cur: number; tariff: number }[];
  debt: number; months: number;
}
/** A card in the wallet. The bank's one is a way into her money (a statement from the bank). */
export interface WCard { kind: 'bank' | 'gym' | 'shop'; name: string; sub: string; no: string; holder: string; color: string; ink: string; until?: string }
/** A line of the bank's statement. */
export interface Tx { date: string; time: string; what: string; sum: number }

/** The pictures things are drawn with, lying on a surface. */
export type ItemArt = 'stain' | 'sledge' | 'a4' | 'a4stamp' | 'note' | 'sticky' | 'receipt' | 'envelope' | 'envelope2' | 'laptopc' | 'pcset' | 'phonelie' | 'wallet' | 'tuck' | 'torn' | 'stash' | 'pistol' | 'blade' | 'gearbox' | 'snapshot' | 'watch' | 'ring' | 'keys' | 'mug' | 'mug-r' | HomeArt;
/** What hangs, stands and lies in a home looked through (home.ts): clothes on the rail and on the hooks, shoes, what is on the shelf. */
export const HOME_SIZE = {
  cards: [61, 42], 'f-blue': [41, 18], 'f-box': [42, 20], 'f-mix': [42, 19], 'h-blue': [15, 83], 'h-cream': [15, 76], 'h-dress': [25, 109],
  'h-navy': [22, 109], 'h-olive': [17, 86], 'h-overalls': [14, 92], 'h-rust': [17, 97], 'h-suit': [18, 89], 'h-trousers': [14, 86], 'h-white': [9, 67],
  photo: [39, 49], 'r-boots': [27, 31], 'r-scarf': [18, 76], 'r-shoes': [28, 17], 'r-umbrella': [23, 96], 's-boots': [27, 25], 's-brogues': [25, 17],
  's-flats': [24, 16], 's-heels': [23, 20], 's-sneakers': [27, 18], shoebox: [76, 62], 'w-bomber': [42, 69], 'w-cardigan': [44, 63], 'w-coat': [37, 83],
  'w-denim': [44, 70], 'w-flannel': [42, 70], 'w-hoodie': [39, 70], 'w-parka': [43, 85], 'w-puffer': [43, 63], 'w-zip': [43, 68], brush1: [27, 57],
  brush2: [35, 56], brush3: [33, 56], keepsake: [44, 54],
} satisfies Record<string, [number, number]>;
export type HomeArt = keyof typeof HOME_SIZE;
/** Their size in art px (the cropped PNGs in closeup/): one scale for all, about 3 px to the cm. */
export const SIZE: Record<ItemArt, [number, number]> = {
  a4: [63, 90], a4stamp: [63, 90], note: [32, 53], sticky: [16, 16], receipt: [21, 70], envelope: [62, 34], envelope2: [59, 29],
  stain: [256, 192],
  sledge: [58, 134],
  ...HOME_SIZE,
  laptopc: [93, 63], pcset: [130, 59], phonelie: [22, 46], wallet: [27, 25], tuck: [20, 33], torn: [44, 45], stash: [28, 23], pistol: [121, 74], blade: [151, 20], gearbox: [72, 80], snapshot: [38, 48], watch: [119, 33], ring: [53, 62], keys: [71, 57], mug: [69, 57], 'mug-r': [69, 57],
};
/** A thing on a surface: a paper to read, or a device or the wallet to open. */
export interface Item {
  art: ItemArt; name: string; x: number; y: number; doc?: Doc; open?: 'laptop' | 'pc' | 'phone' | 'wallet'; ev?: Ev;
  /** Torn to scraps: the paper is pieced together before it can be read; `solved` once it is. */
  torn?: boolean; solved?: boolean;
  /** Hidden inside the furniture (the cistern): seen only once its lid is off. */
  inside?: boolean;
  /** What the eye makes of it, said under the picture. */
  said?: string;
  /** Grey cloth, dyed this colour. */
  dye?: string;
  /** Held up big once it is picked up. */
  shot?: { art: 'stain' | 'runner' | 'runnernick' | 'keys' | 'mug' | 'mug-r' | 'pistol' | 'blade' | 'gearbox' | 'watch' | 'ring' | 'snap-watch' | 'snap-ring'; name: string; text: string };
  /** Who is on the print. */
  faces?: [Person, Person];
  /** What is in it, seen once it is opened: a box, a pocket. */
  box?: { name: string; items: Item[] };
  /** Somebody's own phone, looked through on the spot. */
  mobile?: import('./order').Mobile;
  /** How it lies: its size against the picture's scale (1 = the sprite's own ~3 px/cm), and its turn in degrees. */
  k?: number; rot?: number;
}

/** An envelope, whichever way it was opened: a sheet out of the torn top, or out of the torn end. */
export const isEnvelope = (art: ItemArt) => art === 'envelope' || art === 'envelope2';

/** The box a thing takes once scaled and turned (art px), for laying it out. */
export function footprint(art: ItemArt, k = 1, rot = 0): [number, number] {
  const [w, h] = SIZE[art];
  const a = (rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return [Math.ceil((w * c + h * s) * k), Math.ceil((w * s + h * c) * k)];
}
/** A surface with what lies on it; `i` is its index in the case's surfaces. */
export interface Spot { surf: Surface; i: number; name: string; items: Item[]; /** Its picture mirrored left to right. */ flip?: boolean }

export interface Msg { out: boolean; day: string; time: string; text: string }
export interface Chat { name: string; color: string; msgs: Msg[]; sms?: boolean; ev?: Ev[] }
export interface Call { name: string; day: string; time: string; out: boolean; missed: boolean }
export interface Phone { chats: Chat[]; calls: Call[]; photos: string[]; battery: number }

export interface PcFile { name: string; size: string; date: string; doc: Doc; ev?: Ev }
export interface Mail { box: 'in' | 'sent'; who: string; addr: string; subject: string; date: string; body: string; ev?: Ev }
export interface Post { date: string; text: string; photo?: string }
/** The victim's page on the social network, open in the computer's browser. */
export interface Social { name: string; about: string[]; friends: string[]; posts: Post[] }
export interface Pc { kind: 'laptop' | 'pc'; user: string; password: string; hint: string; files: PcFile[]; mail: Mail[]; social: Social }

/** The ID in the wallet: who the dead are. */
export interface IdCard { last: string; first: string; sex: string; born: string; address: string; no: string; issued: string; until: string }
export interface Wallet { cash: boolean; id: IdCard; cards: WCard[]; bankGone: boolean }

export interface Things {
  spots: Spot[]; pc: Pc | null; phone: Phone | null; wallet: Wallet | null; ident: Ev;
  /** Her bank, and what it gives the police on request: the statement (see caseui's bank inquiry). */
  bank: { name: string; mark: string; color: string; last4: string; statement: Tx[]; balance: number; /** Whose reason its lines show. */ tags?: Tag[] };
}

/**
 * The firms the town lives by, fixed with the town (its seed): the bank is the town's own bank building,
 * the shop a real shop near the victim's home; the power company, the gym and the shop's club card
 * belong to the town as well, so the same names come up in every home.
 */
/** The town's calendar: its first night was Friday 18 December 2026. `back` days before night `day`. */
export function calDate(day: number, back = 0, year = false) {
  const d = new Date(2026, 11, 18 + day - back);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}${year ? `.${d.getFullYear()}` : ''}`;
}

export function firms(city: City) {
  const r = new Rng(city.seed * 13 + 5);
  const bankB = city.buildings.find((b) => b.kind === 'bank');
  const bank = bankB ? bankB.name.replace(/^банк\s+/i, '') : '«Северный кредит»';
  return {
    bank: `Банк ${bank}`,
    bankMark: bank.replace(/[«»]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
    utility: r.pick(['Городские сети', 'Ривер Энерджи', 'Метро-Энерго', 'Норд Ютилитис']),
    gym: r.pick(['фитнес-клуб «Атлет»', 'спортзал «Олимп»', 'фитнес «Пульс»', 'клуб «Железо»']),
  };
}

const first = (p: Person) => p.name.split(' ')[0];
const last = (p: Person) => p.name.split(' ').slice(1).join(' ') || p.name;

const LAWYERS = ['Хейл и Морган', 'Ривера и партнёры', 'Бюро Остина Грея'];
const NOTARIES = ['Р. Ланге', 'М. Сандерс', 'Э. Новак'];
const GOODS: [string, number][] = [['Молоко 1 л', 1.29], ['Хлеб ржаной', 0.99], ['Кофе молотый', 6.49], ['Яблоки 1 кг', 2.1], ['Сыр', 4.35], ['Яйца 10 шт', 2.79], ['Вода 1,5 л', 0.89], ['Сигареты', 7.2], ['Батарейки AA', 3.99], ['Чай чёрный', 2.49]];
const PASSWORDS = ['sunny', 'lucky', 'tango', 'oliver', 'monaco', 'coffee', 'harbor', 'violet'];
const PHOTOS = ['p_sea', 'p_cat', 'p_food', 'p_street', 'p_park', 'p_garage'];
const money = (n: number) => n.toFixed(2).replace('.', ',');
const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What each surface is called, and the part of its picture things can lie on (art px). */
export const SURFACES: Record<Surface, {
  name: string; area: [number, number, number, number]; keep?: [number, number, number, number][];
  /** A lid to lift (art px): the place is always there to search, and `${surf}-open` is its picture with the lid off. */
  lid?: [number, number, number, number];
  /** Where a thing hidden inside lies, once the lid is off (top-left, art px). */
  hidden?: [number, number];
  /** The picture's own scale against the things' ~3 px per cm: a sofa seen whole is far smaller in px per cm than a desk. */
  k?: number;
}> = {
  desk: { name: 'Письменный стол', area: [8, 8, 248, 186], keep: [[0, 0, 64, 64], [184, 0, 256, 74]] },
  coffee: { name: 'Журнальный столик', area: [30, 18, 224, 126] },
  night: { name: 'Тумбочка', area: [98, 34, 186, 106] },
  kitchen: { name: 'Обеденный стол', area: [24, 52, 234, 146] },
  sideboard: { name: 'Комод', area: [56, 32, 212, 98] },
  floor: { name: 'Пол у тела', area: [20, 20, 236, 172], k: 0.7 },
  snow: { name: 'Снег у тела', area: [40, 36, 216, 156], k: 0.9 },
  // Front view: a paper stands in a gap between the books, its foot on the shelf board.
  shelf: { name: 'Книжный шкаф', area: [0, 0, 256, 192] },
  // Kitchen: things lie on the counter round the hob or the sink, or inside.
  stove: { name: 'Плита', area: [8, 8, 248, 186], k: 0.8, keep: [[44, 4, 198, 188], [226, 0, 256, 42]] },
  sink: { name: 'Мойка', area: [8, 8, 248, 160], k: 0.7, keep: [[64, 0, 176, 132], [178, 36, 252, 124]] },
  fridge: { name: 'Холодильник', area: [76, 24, 140, 104], k: 0.35 },
  bin: { name: 'Мусорное ведро', area: [94, 62, 168, 126], k: 1 },
  // Bathroom.
  bathtub: { name: 'Ванна', area: [26, 36, 236, 136], k: 0.45, keep: [[218, 60, 256, 90], [200, 80, 232, 100]] },
  shower: { name: 'Душ', area: [22, 16, 222, 184], k: 0.75, keep: [[150, 0, 232, 72], [16, 8, 50, 42], [96, 76, 136, 108]] },
  basin: { name: 'Раковина', area: [8, 8, 248, 186], k: 0.65, keep: [[56, 0, 176, 130], [24, 4, 72, 44], [136, 16, 184, 42]] },
  toilet: { name: 'Унитаз', area: [8, 8, 248, 186], k: 0.6, keep: [[74, 0, 170, 140], [176, 30, 214, 80]], lid: [76, 2, 166, 32], hidden: [124, 6] },
  washer: { name: 'Стиральная машина', area: [108, 76, 162, 132], k: 0.65 },
  hamper: { name: 'Корзина для белья', area: [66, 44, 156, 132], k: 0.7 },
  // Bedroom and living room.
  bed: { name: 'Кровать', area: [36, 60, 216, 184], k: 0.4 },
  wardrobe: { name: 'Шкаф с одеждой', area: [36, 164, 220, 188], k: 0.5 },
  sofa: { name: 'Диван', area: [36, 16, 228, 91], k: 0.32 },
  armchair: { name: 'Кресло', area: [80, 36, 164, 106], k: 0.6 },
  // The hall: what she dropped coming in lies by the shoe rack.
  coats: { name: 'Вешалка в прихожей', area: [40, 148, 216, 190], k: 0.5 },
  corner: { name: 'Угол', area: [60, 20, 200, 160] },
};
/** Where a paper can stand on the bookshelf: gaps between the books (top-left of the tucked sprite). */
const SHELF_GAPS: [number, number][] = [[112, 27], [189, 27], [124, 89], [142, 149]];

/**
 * Everything at the scene. `people` — the city's, for the names of the victim's friends; the same
 * case always gives the same flat.
 */
export function things(k: Case, city: City): Things {
  const people = city.people;
  const V = k.victim;
  const F = firms(city);
  const rng = new Rng(k.n * 7717 + V.id * 31);
  const home = k.house ? 'дом' : 'квартиру';
  const homeGen = k.house ? 'дома' : 'квартиры';
  const date = (back: number) => { const d = rng.int(1, 27); const m = back > 20 ? 10 : 11; return `${String(d).padStart(2, '0')}.${m}`; };
  // Of one who is missing nothing at his home says who is after him: only the paper with why he might have gone (lost.ts).
  const sus = k.lost ? [] : k.suspects;
  const killerMotive = sus.find((s) => s.killer)?.motive;

  // ---- the furniture: one spot per surface the flat has ----
  const spots: Spot[] = k.surfaces.map((s, i) => ({ surf: s.kind, i, name: SURFACES[s.kind].name, items: [], ...(s.flip ? { flip: true } : {}) }));
  const has = (s: Surface) => spots.some((x) => x.surf === s);
  /** Lay a thing on the first of these surfaces it fits on, the floor if none; null — nowhere. */
  const put = (it: Omit<Item, 'x' | 'y'>, prefs: Surface[]): Spot | null => {
    // Out in the street there is only what was in the pockets.
    if (k.street && it.open !== 'phone' && it.open !== 'wallet') return null;
    for (const s of k.street ? ['snow' as Surface] : [...prefs, 'floor' as Surface]) {
      const sp = spots.find((x) => x.surf === s);
      if (!sp) continue;
      const item = { ...it, x: 0, y: 0 } as Item;
      // Envelopes in a house are opened either way, taking turns (no draw from rng, so the rest of the house stays as it was).
      if (item.art === 'envelope' && (V.id + spots.reduce((a, x) => a + x.items.filter((o) => isEnvelope(o.art)).length, 0)) % 2) item.art = 'envelope2';
      if (s === 'shelf') {
        // Only a sheet can be pushed in between the books.
        if (!item.doc || item.open || item.art === 'receipt' || item.art === 'sticky') continue;
        const free = SHELF_GAPS.filter(([x, y]) => !sp.items.some((o) => o.x === x && o.y === y));
        if (!free.length) continue;
        [item.x, item.y] = rng.pick(free);
        item.art = 'tuck';
        sp.items.push(item);
        return sp;
      }
      if (placeOn(rng, sp, item)) return sp;
    }
    return null;
  };
  /** Tear a paper to scraps and throw them in the bin, by this chance, if there is a bin with room. */
  const tear = (it: Omit<Item, 'x' | 'y' | 'art'>, chance: number) => {
    const sp = spots.find((x) => x.surf === 'bin');
    if (!sp || sp.items.some((o) => o.torn) || !rng.chance(chance)) return false;
    return placeOn(rng, sp, { ...it, art: 'torn', torn: true, x: 0, y: 0 });
  };
  /** Hide a thing inside a piece of furniture with a lid, by this chance. */
  const hide = (it: Omit<Item, 'x' | 'y'>, surf: Surface, chance: number) => {
    const sp = spots.find((x) => x.surf === surf);
    const at = SURFACES[surf].hidden;
    if (!sp || !at || sp.items.some((o) => o.inside) || !rng.chance(chance)) return false;
    sp.items.push({ ...it, x: at[0], y: at[1] } as Item);
    return true;
  };

  const files: PcFile[] = [];
  const mail: Mail[] = [];
  const evOf = (i: number): Ev => ({ key: `paper:${k.papers[i].title}`, title: k.papers[i].title, text: k.papers[i].text, tags: k.papers[i].tags });

  // ---- the computer: a PC on the desk, or a laptop wherever she sat with it; or none ----
  const pcKind: Pc['kind'] | null = has('desk') ? (rng.chance(0.55) ? 'pc' : 'laptop') : rng.chance(0.65) ? 'laptop' : null;
  let pcAt: Spot | null = null;
  if (pcKind === 'pc') pcAt = put({ art: 'pcset', name: 'Компьютер', open: 'pc' }, ['desk']);
  else if (pcKind === 'laptop') pcAt = put({ art: 'laptopc', name: 'Ноутбук', open: 'laptop' }, ['desk', ...rng.shuffle(['coffee', 'kitchen', 'sideboard'] as Surface[])]);
  // A computer left on the floor is no one's habit: then there is none.
  if (pcAt?.surf === 'floor') { pcAt.items = pcAt.items.filter((i) => !i.open); pcAt = null; }
  const computer = !!pcAt;

  // ---- each suspect's paper, where it would be ----
  if (!k.street) sus.forEach((s, i) => {
    if (s.seen && !s.seen.includes('paper')) return;
    const p = s.p;
    const ev = evOf(i);
    const text = k.papers[i].text;
    const quote = (text.match(/«(.+)»/)?.[1] ?? text).replace(/([^.!?…])$/, '$1.');
    const m: Motive = s.motive;
    if (m === 'debt') {
      const iou: Doc = { paper: 'note', hand: true, ...(k.staged && { writer: writerOf(k, p) }), title: 'Расписка',
        body: `Я, ${p.name}, ${he(p, 'получил', 'получила')} в долг ${s.loan?.sum ?? '9 000'} долларов. Обязуюсь вернуть до ${s.loan?.due ?? '1 ноября'}.`, sign: last(p) };
      // Afraid of the one who owes her, she may have hidden it with her cash in a bag in the cistern.
      if (!hide({ art: 'stash', name: 'Пакет в бачке', ev, doc: iou, inside: true }, 'toilet', 0.5))
        put({ art: 'note', name: 'Листок из блокнота', ev, doc: iou }, ['desk', 'night', 'kitchen', 'sideboard', 'shelf', 'coffee']);
    } else if (m === 'work') {
      const where = V.job?.where ?? 'работа';
      const body = `Добрый день.\n\nПри проверке на складе выявлена недостача. Ответственный за участок — ${p.name}. Прошу провести служебную проверку.\n\n${V.name}\n${where}`;
      if (computer) mail.push({ box: 'sent', who: 'Руководство', addr: `office@${slug(where)}.com`, subject: 'Недостача на складе', date: `${date(5)}, 09:14`, ev, body });
      else put({ art: 'a4', name: 'Распечатка', ev, doc: { paper: 'a4', meta: [where, date(5)], title: 'Служебная записка', body: body.replace(/^Добрый день\.\n\n/, '') } }, ['desk', 'sideboard', 'kitchen', 'coffee']);
    } else if (m === 'ex') {
      const firm = rng.pick(LAWYERS);
      put({ art: 'envelope', name: 'Конверт', ev, doc: {
        paper: 'a4', head: { name: `Адвокатское бюро «${firm}»`, sub: 'семейное право · раздел имущества', color: '#7a2433', mark: firm[0] },
        meta: [`№ ${rng.int(100, 900)}/С`, date(3)], to: V.name, title: 'Уведомление',
        body: `Сообщаем, что ${he(p, 'наш клиент', 'наша клиентка')}, ${p.name}, оспаривает раздел ${homeGen} после развода${s.ended ? ` (${s.ended})` : ''} и требует признать за собой долю.\n\nСудебное заседание назначено через две недели. Просим явиться лично или через представителя.`,
        sign: `${firm.split(' ')[0]}, адвокат` } }, ['sideboard', 'desk', 'kitchen', 'shelf', 'coffee']);
    } else if (m === 'heir') {
      put({ art: 'a4stamp', name: 'Документ с печатью', ev, doc: {
        paper: 'a4stamp', meta: ['Копия', date(40)], title: 'Завещание',
        body: `Я, ${V.name}, настоящим распоряжаюсь своим имуществом на случай смерти.\n\nНаследник: ${p.name}.\nИмущество: ${home} и все сбережения.\n\nЗаверено нотариусом ${rng.pick(NOTARIES)}.` } }, ['desk', 'shelf', 'sideboard', 'coffee']);
    } else if (m === 'partner') {
      const bank = { name: F.bank, mark: F.bankMark, color: '#1f5f7b' };
      const deal = text.split(/\s*Рядом — письмо банка/)[0];
      const contract: Doc = { paper: 'a4stamp', title: 'Договор товарищества', meta: [date(60)], body: deal };
      if (computer) files.push({ name: 'Договор_товарищества_скан.pdf', size: '1,8 МБ', date: date(60), ev, doc: contract });
      else put({ art: 'a4stamp', name: 'Договор', ev, doc: contract }, ['desk', 'shelf', 'sideboard']);
      put({ art: 'envelope', name: 'Конверт', ev, doc: {
        paper: 'a4', head: { name: bank.name, sub: 'отдел по работе с проблемной задолженностью', color: bank.color, mark: bank.mark },
        meta: [date(2)], to: V.name, title: 'Уведомление о просрочке',
        body: `Платёж по кредиту автомастерской просрочен на 47 дней. Совладельцы: ${V.name}, ${p.name}.\n\nЕсли долг не будет погашен в течение 14 дней, банк обратится в суд.` } }, ['desk', 'sideboard', 'kitchen', 'coffee']);
    } else if (m === 'grudge') {
      const body = upFirst(text.replace(new RegExp(`^${esc(V.name)}:\\s*`), '').replace(/\s*Ответа нет\.?$/, '')) + `\n\n${date(7)}`;
      const officer = people.find((q) => /участков/.test(q.job?.title ?? ''));
      const doc: Doc = { paper: 'a4', meta: [`Участковому уполномоченному${officer ? ` ${officer.name}` : ''}`, `Заявитель: ${V.name}`], title: 'Заявление', body };
      if (computer) files.push({ name: 'Заявление_участковому.docx', size: '24 КБ', date: date(7), ev, doc });
      // A draft she gave up on may have been torn up and thrown in the bin.
      else if (!tear({ name: 'Обрывки бумаги', ev, doc: { ...doc, hand: true } }, 0.45))
        put({ art: 'a4', name: 'Черновик заявления', ev, doc: { ...doc, hand: true } }, ['kitchen', 'desk', 'coffee', 'sideboard', 'shelf']);
    } else if (m === 'jealous') {
      // A note from the jealous one: kept, or torn up in anger and thrown away.
      if (!tear({ name: 'Обрывки бумаги', ev, doc: { paper: 'note', hand: true, body: quote } }, 0.35))
        put({ art: 'note', name: 'Листок из блокнота', ev, doc: { paper: 'note', hand: true, body: quote } }, ['night', 'coffee', 'desk', 'kitchen', 'sideboard']);
    } else if (m === 'gang') {
      // Pushed under the door, or found and dropped: it lies on the floor.
      put({ art: 'note', name: 'Листок', ev, doc: { paper: 'note', hand: true, caps: true, body: quote } }, ['floor', 'sideboard', 'kitchen']);
    }
  });

  // ---- the phone: dropped by the body, or where it was left; a robber may have taken it ----
  let phoneAt: Spot | null = null;
  if (!k.hand.phoneGone && !(k.stranger && k.hand.clean === undefined && rng.chance(0.4))) {
    const where: Surface[] = rng.chance(0.4) ? ['floor'] : rng.shuffle(['night', 'coffee', 'desk', 'kitchen', 'sideboard', 'bed', 'sofa', 'armchair'] as Surface[]);
    phoneAt = put({ art: 'phonelie', name: 'Телефон', open: 'phone' }, where);
  }

  // Who had come round another day: her phone tells of it, and with no phone here a leaf by her own hand.
  const came = k.secrets?.find((s) => s.message);
  if (came && !phoneAt) {
    const { sticky } = came.message!;
    put({ art: 'sticky', name: 'Стикер', ev: { key: `visit:${came.p.id}`, title: 'Стикер', text: `«${sticky.replace(/\n/g, ', ')}»`, tags: [] }, doc: { paper: 'sticky', hand: true, body: sticky } }, ['desk', 'kitchen', 'sideboard', 'night', 'coffee', 'fridge']);
  }

  // ---- the wallet: always there; emptied if the killer was after money, and then thrown down ----
  const looted = !!k.secrets?.some((s) => s.kind === 'found');
  const robbed = k.stranger || (killerMotive === 'debt' && rng.chance(0.5));
  const born = `${String(rng.int(1, 28)).padStart(2, '0')}.${String(rng.int(1, 12)).padStart(2, '0')}.${2026 - V.age - (rng.chance(0.5) ? 1 : 0)}`;
  const id: IdCard = {
    last: last(V).toUpperCase(), first: first(V).toUpperCase(), sex: he(V, 'М', 'Ж'), born,
    address: homeOfVictim(k, city), no: `${rng.int(10, 99)} ${rng.int(100, 999)} ${rng.int(100000, 999999)}`,
    issued: `${String(rng.int(1, 28)).padStart(2, '0')}.${String(rng.int(1, 12)).padStart(2, '0')}.${rng.int(2018, 2024)}`, until: '',
  };
  id.until = id.issued.replace(/\d{4}$/, (y) => String(+y + 10));
  // Whoever came in after the killer has it at home now.
  if (!looted && !k.lost) put({ art: 'wallet', name: 'Кошелёк', open: 'wallet' }, robbed ? ['floor'] : rng.shuffle(['sideboard', 'night', 'desk', 'kitchen', 'coffee', 'coats'] as Surface[]));
  // The shop she bought food in: a real one near home (the all-night one, the market, the mall), the nearest few.
  const near = (b: Building) => Math.hypot(b.x - k.b.x, b.y - k.b.y);
  const shops = city.buildings.filter((b) => b.kind === 'market' || b.kind === 'mall' || (b.kind === 'shop' && /24|продукт|маркет/i.test(b.name))).sort((a, b) => near(a) - near(b)).slice(0, 3);
  const shopB = shops.length ? rng.pick(shops) : null;
  const shop = shopB ? upFirst(shopB.name) : 'Магазин «24/7»';
  const last4 = String(rng.int(1000, 9999));
  const holder = `${first(V)} ${last(V)}`.toUpperCase();
  const cards: WCard[] = [
    { kind: 'bank', name: F.bank, sub: 'дебетовая', no: `•••• •••• •••• ${last4}`, holder, color: '#1f3f6e', ink: '#e8eef8', until: `${String(rng.int(1, 12)).padStart(2, '0')}/${rng.int(27, 30)}` },
    { kind: 'shop', name: shop, sub: 'карта покупателя', no: `${rng.int(100, 999)} ${rng.int(100, 999)} ${rng.int(100, 999)}`, holder: '', color: '#c8642a', ink: '#fff6ea' },
  ];
  if (rng.chance(V.age < 60 ? 0.7 : 0.35)) cards.push({ kind: 'gym', name: upFirst(F.gym), sub: 'абонемент', no: `№ ${rng.int(1000, 9999)}`, holder, color: '#1e1e22', ink: '#d8ff5a' });
  // A robber who emptied it took the bank card too.
  const wallet: Wallet = { cash: !robbed && !looted, id, cards, bankGone: robbed && !looted && rng.chance(0.7) };
  if (k.loot) wallet.bankGone = !looted && k.loot.atm !== undefined;

  // ---- the ordinary things ----
  const pw = `${rng.pick(PASSWORDS)}${rng.int(10, 99)}`;
  const bought = rng.shuffle(GOODS.slice()).slice(0, rng.int(3, 6)).map(([n, v]) => ({ n, q: rng.chance(0.2) ? 2 : 1, p: v }));
  const total = bought.reduce((a, r) => a + r.q * r.p, 0);
  const rcTime = `${rng.int(17, 21)}:${String(rng.int(0, 59)).padStart(2, '0')}`;
  const byCard = rng.chance(0.7);
  // Whoever is missing has bought nothing since.
  const shopped = k.lost ? AGO + 1 : 1, rcDate = calDate(city.day, shopped, true);
  put({ art: 'receipt', name: 'Чек', doc: {
    paper: 'receipt', body: '', rc: {
      shop, address: shopB ? shopB.address : '', reg: `${rng.int(1000, 9999)}-${rng.int(100000, 999999)}`, till: rng.int(1, 4), no: rng.int(1200, 9800),
      cashier: rng.pick(['Анна', 'Марк', 'Ли', 'Ольга', 'Пол', 'Ирма']), date: rcDate, time: rcTime, rows: bought,
      card: byCard ? last4 : null, auth: String(rng.int(100000, 999999)), club: rng.chance(0.6) ? cards[1].no : null,
    } } }, rng.shuffle(['kitchen', 'desk', 'coffee', 'sideboard'] as Surface[]));
  // The password on a sticky by the computer; without one, a note to self.
  if (pcAt) put({ art: 'sticky', name: 'Стикер', doc: { paper: 'sticky', hand: true, body: rng.chance(0.5) ? `${pcKind === 'pc' ? 'комп' : 'ноут'}\n${pw}` : `пароль\n${pw}` } }, [pcAt.surf, 'desk', 'sideboard']);
  else if (rng.chance(0.6)) put({ art: 'sticky', name: 'Стикер', doc: { paper: 'sticky', hand: true, body: rng.pick(['хлеб\nмолоко', 'стоматолог\nпт 10:00', 'позвонить\nмаме']) } }, ['kitchen', 'desk', 'sideboard', 'night']);
  // Short of money: a debt on the bill, carried over months. Those owed or owing show it.
  const poor = killerMotive === 'debt' || killerMotive === 'partner' || sus.some((x) => x.motive === 'partner') || rng.chance(0.25);
  const months = poor ? rng.int(1, 3) : 0;
  const elec = rng.int(180, 420), water = rng.int(4, 11);
  const tariffE = 0.19, tariffW = 3.12;
  const monthSum = elec * tariffE + water * tariffW;
  const bill: Bill = {
    firm: F.utility, account: String(rng.int(100000, 999999)), period: 'ноябрь 2026', issued: '03.12.2026', due: '25.12.2026',
    to: V.name, address: homeOfVictim(k, city),
    rows: [
      { svc: 'Электроэнергия', unit: 'кВт·ч', prev: rng.int(10000, 40000), cur: 0, tariff: tariffE },
      { svc: 'Холодная вода', unit: 'м³', prev: rng.int(300, 900), cur: 0, tariff: tariffW },
    ],
    debt: months ? Math.round(monthSum * months * 100) / 100 : 0, months,
  };
  bill.rows[0].cur = bill.rows[0].prev + elec;
  bill.rows[1].cur = bill.rows[1].prev + water;
  if (!spots.some((s) => s.items.some((i) => isEnvelope(i.art))) || months) {
    put({ art: 'envelope', name: 'Конверт', doc: { paper: 'a4', title: 'Счёт', body: '', bill } }, ['sideboard', 'kitchen', 'desk', 'coffee']);
  }

  // ---- her money, as the bank sees it ----
  const statement: Tx[] = [];
  const day = (n: number) => calDate(city.day, n);
  if (V.job) statement.push({ date: '01.12', time: '06:00', what: `Зарплата · ${V.job.where.replace(/[«»]/g, '')}`, sum: rng.int(1800, 3600) });
  else statement.push({ date: '01.12', time: '06:00', what: 'Пенсия', sum: rng.int(900, 1500) });
  if (byCard) statement.push({ date: day(shopped), time: rcTime, what: `Покупка · ${shop.replace(/[«»]/g, '')}`, sum: -Math.round(total * 100) / 100 });
  statement.push({ date: day(rng.int(3, 9)), time: '12:14', what: 'Доставка «Быстро»', sum: -rng.int(18, 60) });
  if (cards.some((c) => c.kind === 'gym')) statement.push({ date: '02.12', time: '09:30', what: `Абонемент · ${F.gym.replace(/[«»]/g, '')}`, sum: -45 });
  if (months) statement.push({ date: '10.12', time: '00:01', what: `Автоплатёж · ${F.utility} — отклонён: недостаточно средств`, sum: 0 });
  else statement.push({ date: '10.12', time: '00:01', what: `Автоплатёж · ${F.utility}`, sum: -Math.round(monthSum * 100) / 100 });
  // The suspects' money with her: what makes a motive show in figures.
  for (const x of sus) {
    if (x.seen && !x.seen.includes('bank')) continue;
    if (x.motive === 'debt') statement.push({ date: x.loan?.date ?? '28.09', time: '14:20', what: `Перевод → ${x.p.name}`, sum: -(x.loan?.n ?? 9000) });
    if (x.motive === 'partner') statement.push({ date: day(2), time: '10:05', what: `Списание · кредит автомастерской${x.seen ? `, созаёмщик ${x.p.name}` : ''} — просрочка`, sum: 0 });
    if (x.motive === 'heir' && (x.seen || rng.chance(0.6))) statement.push({ date: day(5), time: '16:40', what: `Перевод → ${x.p.name}`, sum: -rng.int(2, 6) * 100 });
    if (x.motive === 'ex') statement.push({ date: day(8), time: '11:00', what: 'Оплата · адвокатское бюро', sum: -rng.int(3, 8) * 100 });
  }
  // The robber with her card: tried it the same night (the bank sees the attempt, the till does not).
  // Thrown only where the card is gone: the dice of cases already begun stay as they fell.
  const tried = k.loot ? k.loot.atm : wallet.bankGone ? k.leave + rng.int(6, 20) * 60 : undefined;
  if (tried !== undefined) statement.push({ date: day(0), time: hhmm(tried), what: 'Снятие наличных · банкомат — отклонено: неверный ПИН', sum: 0 });
  if (k.lost) {
    // Where the month's money had gone before that: what was left is what he took.
    const had = Math.round(statement.reduce((s, t) => s + t.sum, 0) - k.lost.sum - k.lost.rest);
    if (had > 20) statement.push({ date: '05.12', time: '13:20', what: 'Перевод частному лицу', sum: -had });
    statement.push({ date: day(AGO), time: hhmm(k.lost.atm), what: 'Снятие наличных · банкомат', sum: -k.lost.sum });
  }
  const ord = (t: Tx) => { const [d, m] = t.date.split('.').map(Number); return m * 100000 + d * 2000 + parseInt(t.time) * 60 + parseInt(t.time.slice(3)); };
  statement.sort((a, b) => ord(b) - ord(a));
  const balance = k.lost ? k.lost.rest : poor ? rng.int(2, 60) + rng.int(0, 99) / 100 : rng.int(400, 6000) + rng.int(0, 99) / 100;

  // ---- the computer's own life ----
  const bank = { name: F.bank, mark: F.bankMark, color: '#1f5f7b' };
  let pc: Pc | null = null;
  if (computer) {
    if (V.job) files.push({ name: 'Резюме.docx', size: '31 КБ', date: date(90), doc: { paper: 'a4', title: V.name, meta: [`${V.age} лет`], body: `Опыт работы: ${V.job.title}, ${V.job.where}.\n\nНавыки: ответственность, работа в команде, водительские права категории B.` } });
    files.push({ name: 'Список_покупок.txt', size: '1 КБ', date: date(1), doc: { paper: 'a4', body: rng.shuffle(GOODS.map(([n]) => n.replace(/ \d.*$/, '').toLowerCase())).slice(0, 5).join('\n') } });
    files.push({ name: 'Отпуск_план.docx', size: '18 КБ', date: date(30), doc: { paper: 'a4', title: 'Отпуск', body: `Море, две недели в июле.\nБилеты — заранее, до марта.\nОтложить: ${rng.int(8, 20) * 100} $ в месяц.` } });
    mail.push(
      { box: 'in', who: bank.name, addr: 'noreply@bank.com', subject: 'Выписка по карте за месяц', date: `${date(2)}, 07:02`, body: `Здравствуйте, ${first(V)}!\n\nВыписка по вашей карте готова. Расходы за месяц: ${money(rng.int(60000, 180000) / 100)} $.\n\nЭто письмо отправлено автоматически.` },
      { box: 'in', who: 'Доставка «Быстро»', addr: 'orders@bystro.com', subject: `Заказ №${rng.int(10000, 99999)} в пути`, date: `вчера, 12:${String(rng.int(10, 59))}`, body: 'Ваш заказ передан курьеру. Ожидайте доставку сегодня с 18:00 до 21:00.' },
      { box: 'in', who: 'Городская библиотека', addr: 'info@library.city', subject: 'Напоминание о возврате книги', date: `${date(6)}, 10:30`, body: 'Срок возврата книги истекает через три дня. Продлить можно на сайте или по телефону.' },
    );
    mail.sort((a, b) => (a.date < b.date ? 1 : -1));
    const friends = V.links.map((l) => people[l.to]).filter(Boolean).map((p) => p.name).slice(0, 8);
    const shots = rng.shuffle(PHOTOS.slice());
    const social: Social = {
      name: V.name,
      about: [V.job ? `${upFirst(V.job.title)}, ${V.job.where}` : upFirst(V.status), `Живёт: ${homeOfVictim(k, city).replace(/,\s*кв\.\s*\d+$/, '')}`],
      friends,
      posts: [
        { date: date(3), text: rng.pick(['Вот и зима почти.', 'Ну и неделька.', 'Кто знает хорошего сантехника?']) },
        { date: date(25), text: rng.pick(['Лучший вечер за долгое время.', 'Скучаю по лету.', 'Просто красиво.']), photo: shots[0] },
        { date: date(50), text: rng.pick(['Наконец-то выходной.', 'Новые улицы.', 'Мой любимый угол.']), photo: shots[1] },
      ],
    };
    pc = { kind: pcKind!, user: V.name, password: pw, hint: 'жёлтый листок', files, mail, social };
  }

  // ---- the phone's own life ----
  let phone: Phone | null = null;
  if (phoneAt) {
    const chats: Chat[] = [];
    const COLORS = ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2', '#f79646', '#4bacc6'];
    const timeBefore = (day: string) => (day === 'Сегодня' ? hhmm(Math.max(8 * 3600, k.tk - rng.int(40, 400) * 60)) : hhmm(rng.int(10 * 60, 22 * 60) * 60));
    for (const m of k.phone) {
      const r = m.text.match(/^(\S+), (.+?): «(.+)»\.?$/);
      if (!r) continue;
      const [, day, who, words] = r;
      const outTo = who.split(' → ')[1];
      const name = outTo ?? (who === 'номер скрыт' ? 'Неизвестный номер' : who);
      const ev: Ev = { key: `phone:${m.text}`, title: 'Телефон', text: m.text, tags: m.tags };
      let c = chats.find((x) => x.name === name);
      if (!c) { c = { name, color: COLORS[chats.length % COLORS.length], msgs: [], ev: [] }; chats.push(c); }
      c.msgs.push({ out: !!outTo, day, time: timeBefore(day), text: words });
      c.ev!.push(ev);
    }
    chats.push(
      { name: bank.name, color: bank.color, sms: true, msgs: [{ out: false, day: 'Вчера', time: `${rng.int(17, 21)}:${String(rng.int(10, 59))}`, text: byCard ? `Покупка ${money(total)} $ по карте *${last4} ${shop.replace(/[«»]/g, '').toUpperCase()}. Баланс ${money(balance)} $` : `Баланс карты *${last4}: ${money(balance)} $` }] },
      { name: 'Доставка «Быстро»', color: '#e07b39', sms: true, msgs: [{ out: false, day: 'Вчера', time: '12:40', text: 'Курьер привезёт заказ сегодня с 18:00 до 21:00.' }] },
    );
    if (V.job) chats.push({ name: `Работа · ${V.job.where.replace(/[«»]/g, '')}`, color: '#4bacc6', msgs: [
      { out: false, day: 'Вчера', time: '17:55', text: 'Завтра планёрка в 9:00, не опаздываем.' },
      { out: true, day: 'Вчера', time: '18:02', text: 'Ок 👍' },
    ] });
    const order = (c: Chat) => { const l = c.msgs[c.msgs.length - 1]; return (l.day === 'Сегодня' ? 1 : 0) * 1e5 + parseInt(l.time) * 60 + parseInt(l.time.slice(3)); };
    chats.sort((a, b) => order(b) - order(a));
    for (const c of chats) c.msgs.sort((a, b) => (a.day === b.day ? (a.time < b.time ? -1 : 1) : a.day === 'Вчера' ? -1 : 1));
    // Calls: the people she wrote with, a call or two each, newest first.
    const calls: Call[] = [];
    for (const c of chats.filter((x) => !x.sms)) {
      for (let j = rng.int(1, 2); j > 0; j--) {
        const day = rng.chance(0.5) ? 'Сегодня' : 'Вчера';
        const out = rng.chance(0.4);
        calls.push({ name: c.name, day, time: timeBefore(day), out, missed: !out && rng.chance(0.3) });
      }
    }
    calls.sort((a, b) => (a.day === b.day ? (a.time < b.time ? 1 : -1) : a.day === 'Сегодня' ? -1 : 1));
    phone = { chats, calls, photos: rng.shuffle(PHOTOS.slice()).slice(0, rng.int(4, 6)), battery: rng.int(9, 64) };
  }

  if (k.loot) leavings(k, k.loot, spots, city);
  if (k.staged) laidOut(k, k.staged, spots, phone, city);
  if (k.lost) { const w = whyPaper(city, k); layer(new Rng(`why ${city.seed} ${k.n}`), spots)({ art: w.art, name: w.name, ev: { key: 'paper:why', title: w.title, text: w.text, tags: [] }, doc: w.doc }, ['desk', 'sideboard', 'kitchen', 'coffee', 'night'], (s) => SURFACES[s].k ?? 1); }

  // What the statement says against somebody, in a case made of cards: there it is one of the two places.
  const shown: Tag[] = sus.filter((x) => x.seen?.includes('bank')).map((x) => ({ cat: 'motive', about: x.p.id }));
  const ident: Ev = { key: 'ident', title: 'Личность', text: `${V.name}, ${V.age}. ${homeOfVictim(k, city)}.`, tags: [] };
  return { spots: spots.filter((s) => s.items.length || SURFACES[s.surf].lid), pc, phone, wallet, ident, bank: { name: F.bank, mark: F.bankMark, color: '#1f5f7b', last4, statement, balance, ...(shown.length && { tags: shown }) } };
}

/** Lays a thing where it fits; where nothing does, on top of what lies there. */
const layer = (rng: Rng, spots: Spot[]) => (it: Omit<Item, 'x' | 'y'>, where: Surface[], own: (s: Surface) => number) => {
    const at = [...rng.shuffle(where), 'floor' as Surface].map((s) => spots.find((x) => x.surf === s)).filter((x) => !!x);
    for (const sp of at) if (placeOn(rng, sp, { ...it, x: 0, y: 0 }, own(sp.surf))) return;
    // Everything is full: on top of what lies there.
    const sp = at[at.length - 1], a = SURFACES[sp.surf].area;
    sp.items.push({ ...it, x: rng.int(a[0], a[2] - 40), y: rng.int(a[1], a[3] - 50), k: 0.6, rot: 0 });
};
/** What the stolen things have left behind: the box of one, the papers of another, a photograph of the third. Dice of its own. */
function leavings(k: Case, l: Loot, spots: Spot[], city: City) {
  const V = k.victim, rng = new Rng(`leavings ${city.seed} ${k.n}`), dead = he(V, 'погибшего', 'погибшей'), lay = layer(rng, spots);
  const box = `Пустая коробка: ${l.device.name}. На наклейке серийный номер ${l.device.no}. Самой вещи нет.`;
  lay({ art: 'gearbox', name: 'Пустая коробка', ev: { key: 'loot:device', title: 'Пустая коробка', text: box, tags: [] }, shot: { art: 'gearbox', name: 'Пустая коробка', text: box } }, ['desk', 'coffee', 'bed', 'sofa', 'sideboard'], (s) => 0.75 * (SURFACES[s].k ?? 1));
  const snap = `Снимок. ${he(V, 'Рука', 'Рука')} ${dead}, ${l.worn.on}.`;
  lay({ art: 'snapshot', name: 'Снимок', ev: { key: 'loot:worn', title: 'Снимок', text: snap, tags: [] }, shot: { art: `snap-${l.worn.art}`, name: 'Снимок', text: snap } }, ['night', 'sideboard', 'desk', 'coffee', 'kitchen'], (s) => SURFACES[s].k ?? 1);
  const doc: Doc = { paper: 'a4stamp', title: 'Гарантийный талон', meta: [`№ ${rng.int(1000, 9999)}`], body: `Изделие: ${l.shelf.name}\nСерийный номер: ${l.shelf.no}\nРазмер: 30 × 15 см\n\nПокупатель: ${V.name}\nГарантия: 24 месяца` };
  lay({ art: 'a4stamp', name: 'Гарантийный талон', ev: { key: 'loot:shelf', title: 'Гарантийный талон', text: `${upFirst(l.shelf.name)}, 30 × 15 см, серийный номер ${l.shelf.no}. В ${k.house ? 'доме' : 'квартире'} её нет.`, tags: [] }, doc }, ['desk', 'sideboard', 'kitchen', 'night', 'coffee'], (s) => SURFACES[s].k ?? 1);
}

/**
 * Of a killing laid out as a suicide: the note, and her own things, which say something else. All of them lie there in
 * every such case, so that none tells by being there. Dice of its own.
 */
function laidOut(k: Case, s: Staged, spots: Spot[], phone: Phone | null, city: City) {
  const V = k.victim, rng = new Rng(`laid out ${city.seed} ${k.n}`), lay = layer(rng, spots), own = (x: Surface) => SURFACES[x].k ?? 1, line = (t: string) => t.replace(/\n/g, ' ');
  const paper = (key: string, name: string, art: ItemArt, doc: Doc, text: string, where: Surface[]) => lay({ art, name, ev: { key: `paper:${key}`, title: name, text, tags: [] }, doc }, where, own);
  paper('farewell', 'Записка', 'note', { paper: 'note', hand: true, writer: s.signs.includes('script') ? 1 : 0, body: s.note }, `«${line(s.note)}» От руки, без подписи.`, ['kitchen', 'coffee', 'desk']);
  const list = rng.shuffle(GOODS.map(([n]) => n[0].toLowerCase() + n.slice(1).replace(/ \d.*$/, ''))).slice(0, 4);
  paper('shopping', 'Список покупок', 'note', { paper: 'note', hand: true, writer: 0, title: 'Купить', body: list.join('\n') }, `Купить: ${list.join(', ')}. От руки.`, ['kitchen', 'sideboard', 'desk', 'coffee', 'night']);
  const art = s.left ? 'mug' : 'mug-r', text = mugOf(s);
  lay({ art, name: 'Кружка', ev: { key: 'paper:mug', title: 'Кружка', text, tags: [] }, shot: { art, name: 'Кружка', text } }, ['kitchen', 'coffee', 'desk'], (x) => 0.75 * own(x));
  if (s.signs.includes('plan')) paper('plan', 'Памятка', 'sticky', { paper: 'sticky', hand: true, writer: 0, body: `${calDate(city.day, -1)} ${s.plan.at}\n${s.plan.what}` }, `«Завтра, ${s.plan.at}: ${s.plan.what}».`, ['sideboard', 'night', 'desk', 'kitchen', 'coffee', 'fridge']);
  if (!s.bye || !phone) return;
  const to = city.people[s.bye.to], time = hhmm(s.bye.at), ev: Ev = { key: 'phone:bye', title: 'Телефон', text: `Сегодня, ${time}, ${V.name} → ${to.name}: «${s.bye.text}»`, tags: [] };
  const had = phone.chats.find((c) => c.name === to.name), c: Chat = had ?? { name: to.name, color: '#8064a2', msgs: [], ev: [] };
  c.msgs.push({ out: true, day: 'Сегодня', time, text: s.bye.text });
  (c.ev ??= []).push(ev);
  phone.chats = [c, ...phone.chats.filter((x) => x !== c)];
}

/**
 * Put a thing on a surface's free part, as far as it can from what lies there already (a little
 * overlap is fine: papers lie on papers). False: it does not fit.
 */
export function placeOn(rng: Rng, sp: Pick<Spot, 'surf' | 'items' | 'flip'>, item: Item, own?: number): boolean {
  const S = SURFACES[sp.surf];
  // A mirrored picture has its free part mirrored too.
  const mx = (b: [number, number, number, number]): [number, number, number, number] => (sp.flip ? [256 - b[2], b[1], 256 - b[0], b[3]] : b);
  const area = mx(S.area), keep = (S.keep ?? []).map(mx);
  // Clothes are drawn to the scale of a wardrobe, and a bed or a sofa is about that already.
  const worn = /^[hw]-/.test(item.art), k = own ?? (worn ? 1 : S.k ?? 1);
  // Things are never laid square: each lies a little turned, its own way.
  item.k = k;
  item.rot = rng.int(-22, 22);
  // Along the sofa, where it is too long to lie across.
  if (worn && sp.surf === 'sofa') item.rot = 90 + Math.round(item.rot / 3);
  const [w, h] = footprint(item.art, k, item.rot);
  const [x0, y0, x1, y1] = area;
  if (x1 - x0 < w || y1 - y0 < h) return false;
  const over = (ax: number, ay: number, aw: number, ah: number, b: [number, number, number, number]) =>
    Math.max(0, Math.min(ax + aw, b[2]) - Math.max(ax, b[0])) * Math.max(0, Math.min(ay + ah, b[3]) - Math.max(ay, b[1]));
  let best: [number, number] | null = null;
  let bestCost = Infinity;
  for (let t = 0; t < 60; t++) {
    const x = rng.int(x0, x1 - w), y = rng.int(y0, y1 - h);
    if (keep.some((k) => over(x, y, w, h, k) > 0)) continue;
    const cost = sp.items.reduce((a, o) => { const [ow, oh] = footprint(o.art, o.k, o.rot); return a + over(x, y, w, h, [o.x, o.y, o.x + ow, o.y + oh]); }, 0);
    if (cost < bestCost) { bestCost = cost; best = [x, y]; }
    if (cost === 0) break;
  }
  // What was taken off lies in a heap.
  if (!best || bestCost > w * h * (worn ? 0.75 : 0.35)) return false;
  [item.x, item.y] = best;
  sp.items.push(item);
  // Bigger things underneath, small ones on top.
  sp.items.sort((a, b) => SIZE[b.art][0] * SIZE[b.art][1] - SIZE[a.art][0] * SIZE[a.art][1]);
  return true;
}

function slug(s: string) {
  const T: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
  return s.toLowerCase().replace(/[«»"]/g, '').split('').map((c) => T[c] ?? (/[a-z0-9]/.test(c) ? c : c === ' ' ? '-' : '')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'mail';
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

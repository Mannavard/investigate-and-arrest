/**
 * Lab (dev only): one domestic murder in the generated district, from the call to the court.
 *
 * Built on the night the city already lives: the killer is a resident who was at home that evening; his
 * schedule gets one more trip — to the victim's flat and back — so every camera, every passer-by and
 * every housemate sees exactly what the simulation shows. He alone lies about it: asked, he tells the
 * evening he would have had. Two more people have a motive and no part in it.
 *
 * Everything the player gets is a Note. A note carries hidden tags (what it proves, about whom); the
 * court reads only those, never the player's guesses.
 */
import type { Doc } from './devices';
import { footage } from './cams';
import { cap, he, hhmm, way } from './words';
import { fitCorpse, type CorpsePose } from './paint';
import { Rng } from '../core/rng';
import {
  dressed, FT, MW, SPEED, T0, homeAddress, isHome, streetLabel, streetNear,
  type Building, type City, type Person, type Place, type Seg, type Stay, type Unit,
} from './gen';
import { findPath, locate, realize, stayAt } from './move';
import { arcKey, stepsBetween, stepTold } from './story';
import { exactly, loosely, nameIn, placeIn, vouch, type Told } from './speech';
import { FIBRES, clothOf, fibreColour, inWear, wearAfar } from './wear';
import { TORN, WEAPON, handsOf, noiseOf, plainHand, type Hand } from './hand';
import { kindOf } from './grill';
import { secretsOf, troubled, type Secret } from './secret';
import { tieWords, type Loan } from './tietext';
import { MOTIVE_CARDS, placesOf, type Place4 } from './cards';
import { DECK, faults, framesFor, handsBy, levelOf, lure, nearOf, placed, sledSeen, type Deal, type Played } from './deck';
import { FRAMES, frameOf, type Casting, type Frame } from './frames';
import { buildStreet, shooters, type Street } from './street';
import { dealHidden } from './hidden';
import { dealLost } from './lost';
import { NOTES, PLANS, STEPS, roundOf, stage, type Staged } from './staged';
import { layOwn } from './own';
import { PULLS, TOO_LONG, WAITS, finder, layMoved, parkAddress, sledOf, spotFor, waitsFor, type Moved } from './moved';
import { buyers, itch, lootOf, placeOf, type Loot } from './loot';

export type Motive = 'debt' | 'work' | 'ex' | 'heir' | 'partner' | 'grudge' | 'jealous' | 'gang';
/** `dead`: asked only where there is no body (hunt.ts). */
export type Cat = 'motive' | 'opp' | 'phys' | 'dead';
export interface Tag { cat: Cat; about: number }
export interface Note { /** Off a camera: who, and whether his face shows. */ seen?: { p: number; face: boolean }; id: number; t: number; src: string; text: string; tags: Tag[]; kind: 'scene' | 'paper' | 'talk' | 'lab' | 'cam'; key: string; /** The people it names (never read from the text: many share a name). */ who?: number[]; /** The paper itself, when it is one. */ doc?: Doc;
  /** Somebody's words of where `p` was; `clash`: they argue with his own (truth.ts). */ of?: { p: number; clash: boolean; text: string };
  /** He has told of his evening anew. */ eve?: boolean }
/**
 * nails: what the examiner takes from under her nails; sample: a person's DNA swab; coat, shoes: seized at
 * his home under a warrant — each compared with the traces from the scene; prints: those the technicians lifted
 * themselves.
 */
export type ClueKind = 'patrol' | 'body' | 'door' | 'weapon' | 'phone' | 'papers' | 'cups' | 'print' | 'nails' | 'sample' | 'coat' | 'shoes' | 'prints' | 'spot'
  // By the killer's hand (hand.ts): a case on the floor, a thing torn off him, a washed cup, a knife block with none missing; seized: his gun, his knife.
  | 'casing' | 'torn' | 'washed' | 'block' | 'gun' | 'blade' | 'wallet'
  // The sole of someone who came after the killer (secret.ts).
  | 'print2'
  // A burglary (loot.ts): what he turned out, the clean patch where a thing stood; what the buyer gave up; what was kept, from his home.
  | 'mess' | 'dust' | 'sold' | 'loot'
  // Out in the street (street.ts): the window the shot that missed went into.
  | 'glass'
  // Laid out as a suicide (staged.ts): her keys, and a leaf in his own hand, from a home.
  | 'keys' | 'script'
  // The body was moved (moved.ts): the runners' tracks where it was found, the blood where she was killed.
  | 'sled' | 'blood'
  // The sled itself, from a home (sledge.ts).
  | 'sledge'
  // A floor that has been washed, at the home of whoever hides a killing (hidden.ts).
  | 'stain'
  // At the home of one who is missing: where his coat hung (lost.ts).
  | 'pegs';
/** A piece of the victim's furniture things can lie on, looked at close (devices.ts says what lies there). */
export type Surface = 'desk' | 'coffee' | 'night' | 'kitchen' | 'shelf' | 'sideboard' | 'floor'
  | 'stove' | 'sink' | 'fridge' | 'bin' | 'bathtub' | 'shower' | 'basin' | 'toilet' | 'washer' | 'hamper'
  | 'bed' | 'wardrobe' | 'sofa' | 'armchair' | 'coats'
  // Not a piece of furniture: where a sled stands (sledge.ts).
  | 'corner'
  // Out in the street: what fell out of the dead one's pockets.
  | 'snow';
export interface Surf { kind: Surface; x: number; y: number; /** Its close-up drawn mirrored (a nightstand with the bed on its right). */ flip?: boolean }
export interface Clue {
  kind: ClueKind; b: number; f: number;
  /** Global tile coords of its middle. */
  x: number; y: number;
  /** `taken`: by the technicians; `sent`: in the laboratory. */
  name: string; seen: boolean; taken: boolean; takeable: boolean; sent: boolean;
  /** Found by the technicians, not by the detective: the answer comes later. */
  late?: boolean;
  /** Not from the scene: where it waits for them (the town's tiles; `b` −1: in the street). */
  wait?: { b: number; f: number; x: number; y: number; /** A home that is searched: all marked in it is fetched at once. */ unit?: number };
  lab?: { text: string; tags: Tag[] };
  /** A sample: whose. */
  pid?: number;
  /** A spot: which of the case's surfaces. */
  spot?: number;
}
/** `loan`, `ended`, `says`: only in a case that goes by the people's history: the money lent, when they divorced, his own word for the dead. */
/** `seen`: the two places his reason shows in; none: a case from before the cards, where it shows everywhere. */
export interface Suspect { p: Person; motive: Motive; killer: boolean; loan?: Loan; ended?: string; says?: string; seen?: Place4[] }
export interface Fact { about: number; text: string; tags: Tag[] }
export interface Case {
  n: number;
  victim: Person; killer: Person; suspects: Suspect[];
  unit: Unit; b: Building; address: string;
  /** A family house, not a flat: the neighbours are next door and across the road, not through the wall. */
  house: boolean;
  /**
   * A stranger did it: no tie to the victim, no motive anyone knows of. The people with a grudge are
   * all innocent; he is found from the street — the cameras, the passers-by, his housemates.
   */
  stranger: boolean;
  /** What sort of story it is (frames.ts); none: a case from before the cards. */
  frame?: string;
  /** Death; the killer leaving home, arriving, leaving the flat, home again. */
  tk: number; dep: number; arr: number; leave: number; back: number;
  /** When the death was: as the examiner puts it by the body at a glance, and after the autopsy (autopsy.ts). */
  rough: [number, number]; win: [number, number];
  /** The victim's furniture that things could lie on, and the floor by the body (global tile middles). */
  surfaces: Surf[];
  call: number; caller: Person;
  /** Neighbours awake at the time: what they heard. */
  heard: Map<number, string>;
  /** Passers-by who met the killer on his way: what they saw. */
  saw: Map<number, Fact>;
  /** Neighbours who looked out as he left: clearly, or no more than that somebody did. */
  glimpse: Map<number, { text: string; tags: Tag[] }>;
  gossip: Map<number, Fact[]>;
  /** The number of the deck it was begun with (deck.ts); none: the one of now. */
  deck?: number;
  /** The evening the killer tells. */
  claim: Stay[];
  clues: Clue[];
  weapon: string; cause: string;
  /** How he did it and what he left (hand.ts). */
  hand: Hand;
  body: { x: number; y: number; side: 'N' | 'S' | 'W' | 'E'; pose?: CorpsePose };
  /** Before the murder was put in: to undo arrests etc. */
  papers: { title: string; text: string; tags: Tag[] }[];
  phone: { text: string; tags: Tag[] }[];
  /** What the innocent hide of that evening, out of their own lives. None: the case was made without the people's history. */
  secrets?: Secret[];
  /** A burglary: what was taken, and who bought it. */
  loot?: Loot;
  /** Out in the street: then `b` is the house it happened in front of, `unit` the victim's home, and the clues lie outside (`b` −1). */
  street?: Street;
  /** Laid out as a suicide: what does not fit. */
  staged?: Staged;
  /** Killed at home and found elsewhere: then `address` is where the call was to, `b` and `unit` still where it happened; the body and the tracks lie outside (`b` −1). */
  moved?: Moved;
  /** Nobody is dead: `victim` (and, for want of any, `killer`) is the one who is missing, `caller` the one who waits at the station. */
  lost?: import('./lost').Lost;
}

// ---- small words -------------------------------------------------------------------------------------

/** People round the clock to the quarter. */
export const about = (t: number) => hhmm(Math.round(t / 900) * 900);
const r5 = (t: number) => hhmm(Math.round(t / 300) * 300);
const first = (p: Person) => p.name.split(' ')[0];

/** What a witness saw on his head, dressed for the weather (an umbrella in the rain, a knitted cap in the snow). */
export const headWear = (p0: Person) => { const p = dressed(p0); return p.umbrella ? `под ${p.umbrellaName.split(' ')[0].replace(/ый$/, 'ым').replace(/ий$/, 'им')} зонтом` : p.hat === 'hood' ? 'в капюшоне' : p.hat === 'hat' ? 'в шляпе' : p.hat === 'cap' ? 'в кепке' : p.hat === 'beanie' ? 'в вязаной шапке' : 'без шапки'; };
export const tallWord = (h: number, f: boolean) => (h >= 183 ? (f ? 'высокая' : 'высокий') : h <= 168 ? (f ? 'невысокая' : 'невысокий') : 'среднего роста');

export const streetAt = (city: City, x: number, y: number) => streetNear(city, x, y);

// ---- can it be solved ----------------------------------------------------------------------------------

/**
 * What tells the killer apart from someone else, from what the player can find: the fibres on the weapon
 * (the colour and the stuff of his clothes), the DNA on the cup (man or woman), the shoe print (size), the street witness
 * (height, clothes, hat), and being by the scene near the time on a camera or not. An empty list: nothing.
 */
export function tellsApart(city: City, K: Person, S: Person, o: { near: (p: Person) => boolean; saw: boolean; stranger: boolean; hand?: Hand }): string[] {
  const out: string[] = [], h = o.hand ?? plainHand('soft', 'knife', o.stranger);
  if ((h.fibres || h.torn) && (fibreColour(K) !== fibreColour(S) || clothOf(K) !== clothOf(S))) out.push('волокна');
  if (!o.stranger && (h.nails || h.guest === 'cups') && K.sex !== S.sex) out.push('ДНК');
  if (h.print && shoeSize(K) !== shoeSize(S)) out.push('след');
  if (o.saw && (K.sex !== S.sex || tallWord(K.height, K.sex === 'f') !== tallWord(S.height, S.sex === 'f') || inWear(K) !== inWear(S))) out.push('свидетель');
  if (o.near(K) && !o.near(S)) out.push('камера');
  return out;
}
export const shoeSize = (K: Person) => (K.sex === 'm' ? Math.round((K.height - 180) / 5) + 43 : Math.round((K.height - 165) / 5) + 38);

/** Someone on a camera within reach of the scene, within 45 minutes of the killing (what the board counts). */
export function nearScene(city: City, scene: Building, tk: number) {
  const cams = city.cams.filter((c) => Math.hypot(c.x - (scene.door.x + 0.5), c.y - (scene.door.y + 0.5)) < 45);
  return (p: Person) => cams.some((c) => footage(city, c, tk - 2700, tk + 2700, [p]).length > 0);
}

// ---- the flat ------------------------------------------------------------------------------------------

/** The door of a flat: its tile, the tile just inside and the one just outside (local). */
export function unitDoor(b: Building, f: number, uid: number) {
  const fl = b.floors[f];
  const unitAt = (x: number, y: number) => { if (x < 0 || y < 0 || x >= b.w || y >= b.h) return -9; const ri = fl.room[y * b.w + x]; return ri >= 0 ? fl.rooms[ri].unit : -1; };
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (fl.t[y * b.w + x] !== FT.DOOR) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const a = unitAt(x - dx, y - dy);
        const c = unitAt(x + dx, y + dy);
        if (a === uid && c !== uid && c !== -9) return { x, y, ix: x - dx, iy: y - dy, ox: x + dx, oy: y + dy };
        if (c === uid && a !== uid && a !== -9) return { x, y, ix: x + dx, iy: y + dy, ox: x - dx, oy: y - dy };
      }
    }
  return null;
}

/** The front door of a house, in the same shape: inside is the hall, outside the path to the street. */
export function houseDoor(b: Building) {
  const x = b.door.x - b.x, y = b.door.y - b.y;
  const dy = b.front === 'S' ? 1 : -1;
  return { x, y, ix: x, iy: y - dy, ox: x, oy: y + dy };
}

/** What the phone, the papers and the wallet can lie on: each piece of furniture once, and the floor. */
export const SURF: [Surface, string[]][] = [['desk', ['desk']], ['coffee', ['coffee']], ['night', ['nightstand']], ['kitchen', ['table']], ['shelf', ['bookshelf', 'shelf']], ['sideboard', ['sideboard', 'dresser']],
  ['stove', ['stove']], ['sink', ['sink']], ['fridge', ['fridge']], ['bin', ['bin']],
  ['bathtub', ['bathtub']], ['shower', ['shower']], ['basin', ['basin']], ['toilet', ['toilet']], ['washer', ['washer']], ['hamper', ['hamper']],
  ['bed', ['bed']], ['wardrobe', ['wardrobe', 'closet']], ['sofa', ['sofa']], ['armchair', ['armchair']], ['coats', ['coats']]];
/** Open floor of a home; in a house not the hall either (he is let in, and it happens in a room). */
function freeTiles(b: Building, f: number, uid: number, noHall = false) {
  const fl = b.floors[f];
  const out: { x: number; y: number; type: string }[] = [];
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x;
      const ri = fl.room[i];
      if (fl.t[i] !== FT.FLOOR || fl.solid[i] || ri < 0 || fl.rooms[ri].unit !== uid || fl.rooms[ri].type === 'bathroom' || (noHall && fl.rooms[ri].type === 'hall')) continue;
      out.push({ x, y, type: fl.rooms[ri].type });
    }
  return out;
}

// ---- where he was ----------------------------------------------------------------------------------

export const homeAt = (city: City, p: Person, t: number, awake = true) => { const pl = stayAt(city, p, t); return !!pl && pl.k === 'in' && pl.unit === p.home && (!awake || pl.act !== 'sleep'); };
export const during = (a: number, b: number, ok: (t: number) => boolean) => { for (let t = a; t <= b; t += 120) if (!ok(t)) return false; return ok(b); };

/** Index of the stay running at t (segs and stays line up one to one). */
function stayIndex(city: City, p: Person, t: number): number {
  let c = -1;
  for (const s of realize(city, p)) {
    if (s.k !== 'stay') continue;
    c++;
    if (s.t0 <= t && t < s.t1) return c;
  }
  return -1;
}

// ---- the motives ---------------------------------------------------------------------------------------

export interface MotiveText {
  /** What the suspect is to the victim (for the victim's links), and the other way round. */
  is: (s: Person, v: Person) => string; of: (s: Person, v: Person) => string;
  paper: (s: Person, v: Person) => { title: string; text: string };
  phone: (s: Person, v: Person) => string;
  gossip: (s: Person, v: Person) => string;
  /** How the suspect names the victim when asked. */
  says: (s: Person, v: Person) => string;
}
/** The victim's home in the words of the papers and the gossip: a flat, or a house. */
const FLAT_WORDS = { gen: 'квартиры', pre: 'квартире', nom: 'Квартира', loud: 'на весь подъезд' };
const HOUSE_WORDS = { gen: 'дома', pre: 'доме', nom: 'Дом', loud: 'на всю улицу' };
let HOME = FLAT_WORDS;
/** The gang someone is in, by name, for the motive texts: set from the city by makeCase. */
let GANGS_OF = new Map<number, string>();
const gangOf = (p: Person) => GANGS_OF.get(p.id) ?? 'банды';

const DEBTOR = /^(дала? в долг|одолжила? денег)$/;
const EX = /^бывш(ий муж|ая жена)$/;
const NEPHEW_OF = /^(дядя|тётя)$/;
/**
 * Why K might want V dead, from what K is to V now (and their gangs): a debt he can't pay, a divorce, an
 * inheritance, a share in a business, an old quarrel, a wronged marriage, a gang feud. null: no reason.
 */
export function motiveOf(city: City, K: Person, V: Person): Motive | null {
  const kind = K.links.find((l) => l.to === V.id)?.kind ?? '';
  if (DEBTOR.test(kind)) return 'debt';
  if (EX.test(kind)) return 'ex';
  if (NEPHEW_OF.test(kind)) return 'heir';
  if (/компаньон|совладел/.test(kind)) return 'partner';
  const rivals = K.gang !== undefined && V.gang !== undefined && K.gang !== V.gang;
  if (kind === 'в ссоре') {
    const spouse = K.links.find((l) => l.kind === 'муж' || l.kind === 'жена');
    if (spouse && city.people[spouse.to]?.links.some((l) => l.to === V.id && /любовни/.test(l.kind))) return 'jealous';
    if (rivals) return 'gang';
    if (K.job && V.job && K.job.where === V.job.where) return 'work';
    return 'grudge';
  }
  if (rivals) return 'gang';
  return null;
}

/** How likely K is to act on it: the weight of the reason times the man (his nerve, and what drives this one). */
function urge(city: City, K: Person, V: Person, m: Motive): number {
  const t = K.traits;
  const by: Record<Motive, number> = {
    debt: 0.9 * (0.4 + t.greed), ex: 0.8 * (0.4 + t.temper), heir: 0.7 * (0.3 + t.greed), partner: 0.8 * (0.3 + t.greed),
    grudge: 0.6 * (0.3 + t.temper), work: 0.6 * (0.3 + t.temper), jealous: 1.2 * (0.4 + t.temper),
    gang: 0.55 * (city.feud[[K.gang, V.gang].sort().join('-')] ?? 0.3),
  };
  return by[m] * (0.2 + t.nerve) * (t.vice === 'drugs' || t.vice === 'drink' ? 1.2 : 1);
}

/** Everyone in the district who has a reason, strongest first (with a little chance in it). */
export function tensions(city: City, rng: Rng): { V: Person; K: Person; m: Motive; w: number }[] {
  const P = city.people;
  const out: { V: Person; K: Person; m: Motive; w: number }[] = [];
  const R = P.slice(0, city.base).filter((p) => p.resident && !p.gone && p.home !== null && p.age >= 18);
  for (const K of R) {
    const seen = new Set<number>();
    const consider = (V: Person) => {
      if (seen.has(V.id) || V === K || !V.resident || V.gone || V.home === null) return;
      seen.add(V.id);
      const m = motiveOf(city, K, V);
      // A story that has been growing between them weighs more with every step it took.
      const arc = m ? city.arcs[arcKey(K.id, V.id)] : undefined;
      const heat = arc && arc.m === m ? arc.n : 0;
      if (m) out.push({ V, K, m, w: urge(city, K, V, m) * (1 + 2 * heat) * (0.6 + rng.next() * 0.8) });
    };
    for (const l of K.links) if (P[l.to]) consider(P[l.to]);
    if (K.gang !== undefined && K.rank !== 'боец' || (K.gang !== undefined && K.traits.nerve > 0.4))
      for (const g of city.gangs) if (g.id !== K.gang) for (const id of g.members) consider(P[id]);
  }
  return out.sort((a, b) => b.w - a.w);
}
const WORKSHOP = ['«Ковач и партнёры»', '«Северный бокс»', '«Мастерская на Портовой»'];
const MOTIVES: Record<Motive, MotiveText> = {
  debt: {
    is: (s) => he(s, 'должник', 'должница'), of: (_s, v) => he(v, 'дал в долг', 'дала в долг'),
    paper: (s) => ({ title: 'Расписка', text: `${s.name} ${he(s, 'получил', 'получила')} в долг 9 000 долларов, вернуть до 1 ноября. Подпись. Срок прошёл.` }),
    phone: (s, v) => `Вчера, ${first(v)} → ${s.name}: «Срок прошёл. Не вернёшь до пятницы — иду к юристу».`,
    gossip: (s, v) => `${s.name} ${he(s, 'занял', 'заняла')} у ${he(v, 'него', 'неё')} крупную сумму и не ${he(s, 'отдавал', 'отдавала')}. ${first(v)} ${he(v, 'злился', 'злилась')}, грозил${he(v, '', 'а')} судом.`,
    says: (_s, v) => `${he(v, 'Знакомый', 'Знакомая')}. Знаем друг друга давно, иногда виделись.`,
  },
  work: {
    is: () => 'коллега', of: () => 'коллега',
    paper: (s, v) => ({ title: 'Копия служебной записки', text: `${v.name} — руководству («${v.job?.where ?? 'работа'}»): недостача на складе, ответственный — ${s.name}. Дата — на прошлой неделе.` }),
    phone: (s, v) => `Сегодня, ${s.name}: «Зачем ты это ${he(v, 'сделал', 'сделала')}? Меня увольняют».`,
    gossip: (s, v) => `${s.name} — коллега. Они не ладили: ${first(v)} ${he(v, 'написал', 'написала')} на ${he(s, 'него', 'неё')} докладную, ${he(s, 'его', 'её')} собирались уволить.`,
    says: (_s, v) => `Работали вместе, ${v.job?.where ?? ''}. Коллега.`,
  },
  ex: {
    is: (s) => he(s, 'бывший муж', 'бывшая жена'), of: (_s, v) => he(v, 'бывший муж', 'бывшая жена'),
    paper: (s) => ({ title: 'Письмо адвоката', text: `${s.name} оспаривает раздел ${HOME.gen} после развода. Заседание — через две недели.` }),
    phone: (s) => `Сегодня, ${s.name}: «Мы ещё поговорим о ${HOME.pre}. Лично».`,
    gossip: (s) => `${s.name} — ${he(s, 'бывший муж', 'бывшая жена')}. На прошлой неделе ${he(s, 'приходил', 'приходила')}, кричали ${HOME.loud} — из-за ${HOME.gen}.`,
    says: (_s, v) => `${he(v, 'Мой бывший муж', 'Моя бывшая жена')}. Развелись три года назад.`,
  },
  heir: {
    is: (s) => he(s, 'племянник', 'племянница'), of: (_s, v) => he(v, 'дядя', 'тётя'),
    paper: (s) => ({ title: 'Копия завещания', text: `${HOME.nom} и сбережения — ${s.name}. Заверено нотариусом.` }),
    phone: (s, v) => `Сегодня, ${s.name}: «${he(v, 'Дядя', 'Тётя')}, можно я зайду? Очень нужно».`,
    gossip: (s, v) => `${s.name} — ${he(s, 'племянник', 'племянница')}, единственная родня. Всё достанется ${he(s, 'ему', 'ей')}. Говорят, по уши в долгах, ${he(s, 'приходил', 'приходила')} к ${he(v, 'нему', 'ней')} просить денег.`,
    says: (_s, v) => `${he(v, 'Мой дядя', 'Моя тётя')}.`,
  },
  grudge: {
    is: () => 'в ссоре', of: () => 'в ссоре',
    paper: (s, v) => ({ title: 'Заявление участковому', text: `${v.name}: ${s.name} угрожает, на прошлой неделе ${he(s, 'кричал', 'кричала')} ${HOME.loud}, ${he(s, 'обещал', 'обещала')} «устроить». Прошу принять меры. Ответа нет.` }),
    phone: (s) => `Вчера, ${s.name}: «Ты ещё пожалеешь. Я не шучу».`,
    gossip: (s, v) => `${s.name} с ${he(v, 'ним', 'ней')} в ссоре, и давно. На днях опять сцепились — чуть до драки не дошло.`,
    says: () => 'Знаем друг друга. Не ладили, да. Это не преступление.',
  },
  jealous: {
    is: () => 'в ссоре', of: () => 'в ссоре',
    paper: () => ({ title: 'Записка', text: 'Без подписи, от руки: «Я всё знаю. Держись от моей семьи подальше. Это последний раз, когда я прошу».' }),
    phone: (s, v) => `Вчера, ${s.name}: «Я знаю, где ты ${he(v, 'был', 'была')}. И с кем».`,
    gossip: (s, v) => `У ${he(v, 'него', 'неё')} был роман — с ${he(s, 'женой', 'мужем')} ${nameIn(s, 'gen')}. ${first(s)} узнал${he(s, '', 'а')}. Скандал был на весь дом.`,
    says: (_s, v) => `Знаю, кто это. Говорить ${he(v, 'о нём', 'о ней')} не хочу.`,
  },
  gang: {
    is: (s) => `из ${gangOf(s)}`, of: (_s, v) => `из ${gangOf(v)}`,
    paper: () => ({ title: 'Записка', text: 'Печатными буквами, на обрывке: «Последнее предупреждение. Это наш район».' }),
    phone: () => 'Вчера, номер скрыт: «Скажи своим: ещё раз сунетесь — и всё».',
    gossip: (s, v) => `${s.name} — из ${gangOf(s)}. С ${he(v, 'его', 'её')} компанией у них вражда: драки, больница. Говорят, ${first(s)} ${he(s, 'обещал', 'обещала')} «разобраться».`,
    says: (s) => `Слышал${he(s, '', 'а')}, кто это. Мы не дружили — и всё.`,
  },
  partner: {
    is: (s) => he(s, 'компаньон', 'компаньонка'), of: (_s, v) => he(v, 'компаньон', 'компаньонка'),
    paper: (s, v) => ({ title: 'Договор товарищества', text: `Совладельцы автомастерской ${WORKSHOP[(s.id + v.id) % WORKSHOP.length]}: ${v.name} и ${s.name}, доли поровну. Если один умрёт, его доля переходит другому. Рядом — письмо банка: кредит мастерской просрочен.` }),
    phone: (s) => `Вчера, ${s.name}: «Банк ждать не будет. Подпиши — или я сам всё решу».`,
    gossip: (s, v) => `${s.name} — ${he(s, 'компаньон', 'компаньонка')} по мастерской. Дела шли плохо, они ругались, ${first(v)} ${he(v, 'хотел', 'хотела')} выйти из дела.`,
    says: () => 'Компаньон. У нас общая мастерская.',
  },
};

/** Stands in a neighbour's words for what he heard, till it is settled how it was done. */
const NOISE = '{шум}';

// ---- making the case -----------------------------------------------------------------------------------

/** What decides how a case is made, besides the city and its number. */
export interface Making {
  /** By which number of the deck (deck.ts): a case begun with an earlier one is made as it was then. */
  made?: number;
  /** The cases before it, the latest at the end: this one is to be different. */
  last?: Played[];
  /** The frame it has to have (the lab's ?kind=; a begun case has its own). */
  frame?: string;
  /** The city as it was on the evening one was last seen (lost.ts): built only if it is wanted. None: no such case tonight. */
  then?: () => City;
  /** Only for a test: other frames than the game's. */
  deck?: Frame[];
}
/** A case begun while the finds still said what they meant: it goes on in those words. */
export const spelt = (k: Pick<Case, 'deck'>) => (k.deck ?? DECK) < 12;
/** The case number `n` of this city, by the number of the deck it is to be made with. */
export function dealCase(city: City, n: number, o: Making = {}): Case | null {
  city.cordon = undefined;
  // One who is missing: made of the town two nights ago, not of the cards.
  if (o.then) { let made: City | null = null; const build = o.then; o = { ...o, then: () => (made ??= build()) }; }
  const own = o.frame ? frameOf(o.frame)?.deal : undefined;
  if (own) return o.then ? own(city, n, o.then) : null;
  const made = o.made ?? DECK, last = o.last ?? [], kind = o.frame === 'stranger' ? 'stranger' : o.frame ? 'known' : null;
  const recent = last.slice(-2).map((p) => p.motive).filter((m): m is Motive => !!m);
  // The first is always the same one, and simple: everything lies in sight, one secret.
  if (made < 3 || n === 1) return makeCase(city, n, kind, recent, n === 1 || made < 1, made >= 2, made);
  const rng = new Rng(city.seed * 9173 + n * 6007 + 71), P = city.people, deck = o.deck ?? FRAMES;
  const was = P.map((p) => ({ stays: p.stays, links: p.links.map((l) => ({ ...l })) }));
  const undo = () => { const shut = !!city.cordon; city.cordon = undefined; P.forEach((p, i) => { if (shut || p.stays !== was[i].stays) { p.stays = was[i].stays; p.segs = null; } p.links = was[i].links.map((l) => ({ ...l })); }); };
  for (const slack of [0, 1, 2]) {
    const d: Deal = { made, n, level: levelOf(n), last, slack }, forced = o.frame && (deck.find((f) => f.id === o.frame) ?? frameOf(o.frame));
    for (const F of forced ? [forced] : framesFor(d, rng, deck)) {
      if (F.deal) { const k = o.then && F.deal(city, n, o.then); if (k) return k; undo(); continue; }
      // Dice of its own for each: a begun case is made by its frame alone, whatever was tried before it.
      let tries = 0;
      // As many secrets as there should be, if that can be had soon: one is enough for a case to be fair.
      const k = cast(city, n, new Rng(`case ${city.seed} ${n} ${F.id} ${slack}`), F, d, (k) => { if (!faults(city, k, undefined, tries++ < 5 ? d : undefined).length) return true; undo(); return false; });
      if (k) return k;
    }
  }
  // A town where nothing can be made by the rules still has its murder.
  return makeCase(city, n, kind, recent, false, true, made);
}

/**
 * Before the cards: a stranger's case is every fourth, from the second; whatever can be made is taken.
 * `plain`: everything left as it was before the killers' hands were told apart (the first case; a case of an old save).
 * `recent`: the motives of the last cases, put back in the queue so the next one is a different story.
 * `past`: the case goes by the people's history (past.ts): the innocent have secrets, a debt or a divorce its own day.
 * Not to be changed: the cases of old saves are made by it.
 */
export function makeCase(city: City, n: number, kind: 'stranger' | 'known' | null = null, recent: Motive[] = [], plain = n === 1, past = false, made = 0): Case | null {
  const F = frameOf(kind ?? (n % 4 === 2 ? 'stranger' : 'quarrel'))!;
  return cast(city, n, new Rng(city.seed * 7919 + n * 104729), F, { recent, plain, past, made }, () => true);
}

interface Old { recent: Motive[]; plain: boolean; past: boolean; made: number }
const isDeal = (how: Old | Deal): how is Deal => 'level' in how;

/** Goes through those the frame would cast, and the hours he could have come at, till a case is made that will do. */
function cast(city: City, n: number, rng: Rng, F: Frame, how: Old | Deal, ok: (k: Case) => boolean): Case | null {
  const P = city.people, deal = isDeal(how) ? how : null;
  const police = city.buildings.find((b) => b.kind === 'police');
  const adults = P.filter((p) => p.resident && p.home !== null && isHome(city.units[p.home]) && p.age >= 20 && p.job?.b !== police?.id);
  // Each next case in the same city starts further down the list, so it is somebody else's turn.
  const all = new Rng(city.seed).shuffle(adults.filter((p) => p.age >= 26 && p.age <= 78 && city.units[p.home!].residents.length === 1));
  const shift = ((n - 1) * 7) % Math.max(1, all.length);
  const turn = [...all.slice(shift), ...rng.shuffle(all.slice(0, shift))];
  // Every third case is in a family house out in the suburb, if anyone there lives alone.
  const inHouse = (p: Person) => city.units[p.home!].kind === 'house';
  const victims = n % 3 === 0 ? [...turn.filter(inHouse), ...turn.filter((p) => !inHouse(p))] : turn.filter((p) => !inHouse(p));
  const visitsUnit = (uid: number, except: Person[]) => P.some((q) => !except.includes(q) && q.stays.some((s) => s.place.k === 'in' && s.place.unit === uid));
  GANGS_OF = new Map(city.gangs.flatMap((g) => g.members.map((id) => [id, g.name] as [number, string])));

  /** Her home, if it can happen there. */
  const sceneOf = (V: Person) => {
    const u = city.units[V.home!], b = city.buildings[u.b];
    const door = u.kind === 'house' ? houseDoor(b) : unitDoor(b, u.floor, u.id);
    if (!door) return null;
    const tiles = freeTiles(b, u.floor, u.id, u.kind === 'house');
    return tiles.length < 6 ? null : { u, b, door, tiles };
  };
  const casting: Casting = {
    city, rng,
    // The city's own: whoever has the strongest reason tonight, and the chance to — the victim alone at home.
    *feuds() {
      const alone = new Set(adults.filter((p) => p.age >= 20 && city.units[p.home!].residents.length === 1).map((p) => p.id));
      const adultIds = new Set(adults.map((p) => p.id));
      const ranked = tensions(city, rng).filter((x) => alone.has(x.V.id) && adultIds.has(x.K.id))
        .map((x) => ({ ...x, w: x.w * (deal ? lure(deal, x.K, x.m) : (how as Old).recent.includes(x.m) ? 0.35 : 1) })).sort((a, b) => b.w - a.w);
      for (const { V, K, m } of ranked.slice(0, 40)) if (city.units[K.home!].b !== city.units[V.home!].b && !visitsUnit(V.home!, [V, K])) yield { V, K, m };
    },
    *callers(unknown) {
      for (const V of victims.slice(0, 80)) {
        const u = city.units[V.home!];
        if (visitsUnit(u.id, [V]) || !sceneOf(V)) continue;
        // A stranger: no tie to her at all, most often a man, not old; someone she knows otherwise.
        const killers = rng.shuffle(adults.filter((K) => K !== V && city.units[K.home!].b !== u.b && K.age <= 72
          && (!unknown || (K.age <= 60 && !V.links.some((l) => l.to === K.id) && (K.sex === 'm' || (K.id % 7 === 0))))));
        for (const K of killers.slice(0, 30)) yield { V, K, m: null };
      }
    },
    *alone() {
      for (const V of victims.slice(0, 80)) if (!visitsUnit(V.home!, [V]) && sceneOf(V)) yield { V, K: V, m: null };
    },
    *burglars() {
      const thieves = adults.filter((K) => K.age <= 60 && itch(city, K) >= 1).map((K) => ({ K, w: itch(city, K) * (0.6 + 0.8 * rng.next()) })).sort((a, b) => b.w - a.w).map((x) => x.K);
      for (const V of victims) {
        const comes = homecoming(city, V);
        if (comes === null || visitsUnit(V.home!, [V]) || !sceneOf(V)) continue;
        for (const K of thieves.filter((q) => q !== V && city.units[q.home!].b !== city.units[V.home!].b && !V.links.some((l) => l.to === q.id)).slice(0, 14)) yield { V, K, m: null, comes };
      }
    },
    shooters: () => shooters(city, rng, n),
  };
  /** The tree to take her to, by her building. */
  const parks = new Map<number, ReturnType<typeof spotFor>>();
  for (const { V, K, m, comes } of F.cast(casting)) {
    if (F.street) { const made = deal && buildStreet(city, rng, V, K, F, deal); if (made && ok(made)) return made; continue; }
    const at = sceneOf(V);
    if (!at) continue;
    // No way of his that the rules let through: no use in trying the hours.
    if (deal && (F.stranger || m) && !handsBy(city, K, m ?? '', F, deal).length) continue;
    const { u, b, door, tiles } = at, kb = city.buildings[city.units[K.home!].b];
    const W = findPath(city, kb.door, b.door).length / SPEED + 90;
    if (comes !== undefined) {
      // He is in by the time she is at the door, and home again after the buyer.
      for (const gap of rng.shuffle([7, 9, 11, 13, 15])) {
        const dep = comes - W - gap * 60;
        if (dep < T0 + 300 || !during(dep - 300, comes + W + 1800, (t) => homeAt(city, K, t, t <= dep))) continue;
        const made = build(city, rng, V, K, u, b, door, tiles, dep, 0, W, n, F, m, how, comes);
        if (made && ok(made)) return made;
      }
      continue;
    }
    // Nobody comes: only the hour is to be chosen.
    if (K === V) {
      for (const tk of rng.shuffle(Array.from({ length: 14 }, (_, i) => 21 * 3600 + 40 * 60 + i * 600 + rng.int(0, 9) * 60))) {
        if (!during(tk - 900, tk + 120, (t) => homeAt(city, V, t))) continue;
        const made = build(city, rng, V, V, u, b, door, tiles, tk, 0, 0, n, F, null, how);
        if (made && ok(made)) return made;
      }
      continue;
    }
    // From her door on to a park with a sled, and home from there.
    let to: { x: number; y: number; far: number; home: number } | undefined;
    if (F.id === 'moved') {
      if (!parks.has(b.id)) parks.set(b.id, spotFor(city, b, rng));
      const spot = parks.get(b.id);
      if (!spot) continue;
      to = { ...spot, home: findPath(city, spot, kb.door).length };
    }
    const waits = isDeal(how) && how.made >= 9 ? waitsFor(W) : WAITS;
    if (F.id === 'moved' && waits > TOO_LONG) continue;
    for (const dep of rng.shuffle(Array.from({ length: 14 }, (_, i) => 21 * 3600 + 10 * 60 + i * 600))) {
      // He has the scene to lay out before he goes.
      const dur = rng.int(12, 22) * 60 + (F.id === 'staged' ? 900 : F.id === 'moved' ? waits : 0);
      if (!during(dep - 300, dep + 2 * W + dur + 600 + (to ? (to.far + to.home) / SPEED + 300 : 0), (t) => homeAt(city, K, t, t <= dep))) continue;
      if (!during(dep + W - 300, dep + W + dur + 300, (t) => homeAt(city, V, t))) continue;
      const made = build(city, rng, V, K, u, b, door, tiles, dep, dur, W, n, F, m, how, undefined, to);
      if (made && ok(made)) return made;
    }
  }
  return null;
}

/** When she comes in from the street that evening, having been out for a good while; null: not at an hour that will do. */
function homecoming(city: City, V: Person): number | null {
  const segs = realize(city, V);
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i];
    if (s.k !== 'stay' || s.t0 < 21 * 3600 || s.t0 > 24.5 * 3600 || s.place.k !== 'in' || s.place.unit !== V.home || s.t1 < s.t0 + 1200 || segs[i - 1].k === 'stay') continue;
    if (during(s.t0 - 3000, s.t0 - 300, (t) => !homeAt(city, V, t, false))) return s.t0;
  }
  return null;
}

function build(city: City, rng: Rng, V: Person, K: Person, u: Unit, b: Building, door: NonNullable<ReturnType<typeof unitDoor>>,
  tiles: { x: number; y: number; type: string }[], dep: number, dur: number, W: number, n: number, F: Frame, forced: Motive | null, how: Old | Deal, comes?: number, to?: { x: number; y: number; far: number }): Case | null {
  const { stranger } = F, deal = isDeal(how) ? how : null, plain = !isDeal(how) && how.plain, past = isDeal(how) || how.past;
  const P = city.people;
  const saved = { k: K.stays, v: V.stays };
  const undo = () => { K.stays = saved.k; K.segs = null; V.stays = saved.v; V.segs = null; return null; };

  // Where it happens: a step or three in from the door, on the floor.
  const dist = (t: { x: number; y: number }) => Math.hypot(t.x - door.ix, t.y - door.iy);
  // Room for the body: it lies in whatever pose the spot leaves room for.
  const has = (x: number, y: number) => tiles.some((q) => q.x === x && q.y === y);
  // A pose that fits the spot: no arm in a wall, no leg under the sofa (fitCorpse).
  const fit = (t: { x: number; y: number }, pick: <T>(xs: readonly T[]) => T) => fitCorpse((dx, dy) => has(t.x + dx, t.y + dy), pick);
  const near = tiles.filter((t) => dist(t) >= 1.5 && dist(t) <= 5 && fit(t, (xs) => xs[0]));
  const bodyT = (near.length ? rng.pick(near) : tiles.slice().sort((a, c) => dist(a) - dist(c))[Math.min(2, tiles.length - 1)]);
  const nb = (t: { x: number; y: number }) => tiles.filter((q) => Math.max(Math.abs(q.x - t.x), Math.abs(q.y - t.y)) === 1);
  const standT = nb(bodyT)[0] ?? bodyT;

  // His trip, put into the evening he had.
  const j = stayIndex(city, K, dep);
  if (j < 0) return undo();
  const st = K.stays[j];
  const visit: Place = { k: 'in', b: b.id, f: u.floor, x: standT.x, y: standT.y, unit: u.id, what: `у ${V.name}` };
  // A burglary: she walks in on him, and has not taken her coat off yet.
  const rob = comes === undefined ? null : caught(city, rng, V, K, b, { ...visit, x: bodyT.x, y: bodyT.y, what: 'дома' }, comes, deal?.last.flatMap((p) => p.buyer ?? []) ?? []);
  if (comes !== undefined && !rob) return undo();
  // With her on a sled to the park, a minute or two there, and home.
  const tree: Place | null = to ? { k: 'out', x: to.x + 0.5, y: to.y + 0.5, what: 'в парке' } : null, drop: Stay[] = tree && to ? [{ place: tree, until: dep + W + dur + to.far / SPEED + 240 }] : [];
  // By her own hand: no trip of anybody's; the call comes as late as it would after one.
  const own = F.id === 'own', sham = own || F.id === 'staged';
  // It is done, and he goes home for his sled and back: two walks more, for the cameras and those in the street too.
  const fetch = to && deal && deal.made >= 9 ? { waits: waitsFor(W) + rng.int(1, 3) * 60, off: rng.int(2, 4) * 60, home: { ...st.place } as Place, again: { ...visit } as Place } : null;
  const gone = fetch ? dep + W + dur - fetch.waits + fetch.off : 0;
  const trip: Stay[] = fetch ? [{ place: visit, until: gone }, { place: fetch.home, until: gone + W + 150 }, { place: fetch.again, until: dep + W + dur }] : [{ place: visit, until: rob ? rob.leave : dep + W + dur }];
  if (!own) K.stays = [...K.stays.slice(0, j), { place: st.place, until: dep }, ...trip, ...(rob?.stops ?? drop), { place: st.place, until: st.until }, ...K.stays.slice(j + 1)];
  K.segs = null;
  const segs = realize(city, K);
  const vi = segs.findIndex((s) => s.k === 'stay' && s.place === visit);
  const home = segs.findIndex((s, i) => i > vi && s.k === 'stay' && (!(rob || to) || s.place === st.place));
  if (!own && (vi < 1 || home < 0)) return undo();
  const arr = own ? dep : segs[vi].t0;
  const stayed = (pl: Place) => { const s = segs.find((x) => x.k === 'stay' && x.place === pl); return s && s.t1 - s.t0 >= 100 ? s : null; };
  const got = fetch && stayed(fetch.home), there = fetch && stayed(fetch.again);
  if (fetch && (!got || !there)) return undo();
  const leave = own ? dep + rng.int(14, 18) * 60 : there ? there.t1 : segs[vi].t1;
  const back = own ? leave : segs[home].t0;
  if (own ? false : rob ? arr > rob.comes - 240 : !during(arr - 120, leave, (t) => homeAt(city, V, t))) return undo();
  const tk = own ? dep : rob ? rob.tk : fetch ? leave - fetch.waits : leave - (to ? WAITS / 60 + rng.int(1, 3) : sham ? rng.int(14, 18) : rng.int(2, 5)) * 60;
  if (!rob && !own && tk < arr + 240) return undo();
  const moved = tree ? layMoved(city, rng, b, segs, tree) : undefined;
  if (moved === null || (moved && (moved.off < moved.laid + 40 || !sledSeen(city, { b, killer: K, moved })))) return undo();

  if (moved && got && there) moved.sled = { got: got.t1, there: there.t0 };

  // The victim: from then on, on the floor.
  const { side, pose } = fit(bodyT, (xs) => rng.pick(xs)) ?? { side: rng.pick(['W', 'E'] as const), pose: 'curled' as const };
  const vj = stayIndex(city, V, tk);
  if (vj < 0) return undo();
  const dead: Place = { k: 'in', b: b.id, f: u.floor, x: bodyT.x, y: bodyT.y, unit: u.id, what: 'мёртв', pose: 'lie', side };
  V.stays = [...V.stays.slice(0, vj), { place: V.stays[vj].place, until: tk }, { place: dead, until: Infinity }];
  const loot = rob && soldTo(segs, rob, lootOf(`${city.seed} ${n}`));
  if (rob && !loot) return undo();
  V.segs = null;

  // Who heard it: neighbours awake at home — through the wall in a block of flats; in the suburb, the
  // houses next door and across the road (a scream carries that far on a quiet evening).
  const heard = new Map<number, string>();
  const isHouse = u.kind === 'house';
  const gap = (q: Person) => { const hb = city.buildings[city.units[q.home!].b]; return Math.hypot(hb.door.x - b.door.x, hb.door.y - b.door.y); };
  const house = isHouse
    ? city.buildings.filter((x) => x.kind === 'house' && x.id !== b.id).flatMap((x) => x.units).flatMap((id) => city.units[id].residents).map((id) => P[id]).filter((q) => gap(q) <= 34)
    : b.units.filter((id) => id !== u.id).flatMap((id) => city.units[id].residents).map((id) => P[id]);
  // A stranger gets in on a pretext: a voice at the door says who he is supposed to be.
  const PRETEXTS = isHouse ? ['Проверка газовых счётчиков', 'Курьер, вам посылка', 'Простите, у меня машина заглохла — можно позвонить?'] : ['Газовая служба, проверка', 'Курьер, вам посылка', 'Снизу, вы нас заливаете'];
  const pretext = rng.pick(PRETEXTS);
  // Nobody rang the police: the night was over before anybody made anything of it.
  const shut = (q: Person) => ` Где-то через полчаса хлопнула дверь ${isHouse ? 'дома' : 'подъезда'}. Звонить ${he(q, 'не стал: решил', 'не стала: решила')}, ругаются.`;
  // He went for the sled first; and then she was heavy.
  const dragged = (q: Person) => {
    const down = isHouse ? 'по крыльцу стащили что-то тяжёлое, ступенька за ступенькой, и поволокли по дорожке' : u.floor ? 'по лестнице тащили вниз что-то тяжёлое, ступенька за ступенькой' : 'по коридору к выходу волокли что-то тяжёлое';
    return `${homeAt(city, q, gone + 60) ? ' Минут через пять хлопнула дверь, кто-то быстро ушёл.' : ''}${homeAt(city, q, leave + 60) ? ` А около ${r5(leave)} ${down}. ${he(q, 'Решил', 'Решила')}, мебель вывозят. Звонить не ${he(q, 'стал', 'стала')}.` : ''}`;
  };
  /** Those of one home heard it at one and the same time. */
  const heardIn = new Map<number, number>();
  for (const q of house) {
    const pl = stayAt(city, q, tk);
    if (!pl || pl.k !== 'in' || pl.b !== city.units[q.home!].b || pl.act === 'sleep') continue;
    const awakeAtDoor = stranger && homeAt(city, q, arr);
    if (rob) {
      const df = isHouse ? 0 : city.units[q.home!].floor - u.floor, from = isHouse ? 'с той стороны, от соседнего дома' : df === 0 ? 'с нашей площадки' : df > 0 ? 'снизу' : 'сверху';
      const crack = awakeAtDoor ? `Около ${r5(arr)} ${from} — треск, будто дерево ломают. Я ${he(q, 'решил', 'решила')}, ремонт. ` : '';
      const steps = homeAt(city, q, leave + 60) ? ` Минуты через ${leave - tk > 150 ? 'три' : 'две'} кто-то быстро ${isHouse ? 'ушёл по дорожке к улице' : 'спустился по лестнице'}${he(K, '', '; по шагам — женщина')}.` : '';
      heard.set(q.id, `${crack}Около ${r5(tk)} ${he(V, 'он пришёл', 'она пришла')} домой: ${isHouse ? 'калитка' : 'шаги на лестнице, ключи'}. И почти сразу — ${NOISE}${steps}`);
      continue;
    }
    // Rounded as people say it; never at the same five minutes as the bell before it.
    const ear = tk + (sham || rng.chance(0.5) ? 0 : rng.pick([-300, 300]));
    if (how.made < 11 || !heardIn.has(q.home!)) heardIn.set(q.home!, ear);
    const heardAt = r5(Math.max(heardIn.get(q.home!)!, awakeAtDoor ? arr + 300 : 0));
    if (isHouse) {
      const qb = city.buildings[city.units[q.home!].b];
      const back = qb.front !== b.front && Math.abs(qb.x - b.x) < 6;
      const from = back ? 'из-за забора, от соседей' : 'с улицы, со стороны дома напротив';
      const steps = fetch ? dragged(q) : homeAt(city, q, leave + 60) ? sham ? STEPS : moved ? shut(q) : ` Минут через пять хлопнула входная дверь, кто-то быстро ушёл по дорожке к улице${he(K, '', '; по шагам — женщина')}.` : '';
      // Across the road the porch light shows someone at the door, no more than a shape, dark or light.
      const porch = awakeAtDoor && !back ? `Около ${r5(arr)} видел${he(q, '', 'а')} в окно: у ${he(V, 'его', 'её')} двери под фонарём кто-то стоял — ${wearAfar(K)}, ${headWear(K)}. Потом ${he(V, 'он', 'она')} ${he(K, 'его', 'её')} впустил${he(V, '', 'а')}. ` : '';
      heard.set(q.id, `${porch}Около ${heardAt} ${from} — ${NOISE}${steps}`);
      continue;
    }
    const df = city.units[q.home!].floor - u.floor;
    const from = df === 0 ? 'за стеной' : df === 1 ? 'снизу, прямо под нами' : df > 1 ? 'откуда-то снизу' : df === -1 ? 'сверху' : 'откуда-то сверху';
    const steps = fetch ? dragged(q) : homeAt(city, q, leave + 60) ? sham ? STEPS : moved ? shut(q) : ` Минут через пять хлопнула дверь, кто-то быстро спустился по лестнице${he(K, '', '; по шагам — женщина')}.` : '';
    // Through the wall on the same landing: the bell next door, a voice, what it said.
    const bell = awakeAtDoor && df === 0 ? `Около ${r5(arr)} к ${he(V, 'нему', 'ней')} позвонили. ${he(K, 'Мужской', 'Женский')} голос: «${pretext}». ${he(V, 'Он', 'Она')} открыл${he(V, '', 'а')}. ` : '';
    heard.set(q.id, `${bell}Около ${heardAt} ${from} — ${NOISE}${steps}`);
  }
  if (!heard.size) return undo();
  const callers = [...heard.keys()].map((id) => P[id]).sort((a, c) => isHouse ? gap(a) - gap(c) : Math.abs(city.units[a.home!].floor - u.floor) - Math.abs(city.units[c.home!].floor - u.floor));
  const by = moved && finder(city, moved, [V, K, ...house]);
  if (moved && !by) return undo();
  const caller = by?.p ?? callers[0];
  let call = by ? Math.ceil(by.t) + 60 : (sham ? leave : tk) + rng.int(7, 15) * 60;

  // Who met him on the way, out on the street.
  const saw = new Map<number, Fact>();
  if (!own) for (const s of segs) {
    if (s.k !== 'walk' || s.t0 < dep - 1 || s.t1 > back + 1) continue;
    for (let i = 0; i < s.path.length; i += 2) {
      const t = s.at[i];
      const x = (s.path[i] % MW) + 0.5;
      const y = Math.floor(s.path[i] / MW) + 0.5;
      const nx = s.path[Math.min(i + 1, s.path.length - 1)];
      for (const q of P) {
        // Only people one can find again: those who live or work here, not someone passing through.
        if (q === K || q === V || saw.has(q.id) || q.appears > t || !(q.resident || (q.job?.b ?? null) !== null)) continue;
        const w = locate(city, q, t);
        if (w.b >= 0) continue;
        const d = Math.hypot(w.x - x, w.y - y);
        if (d > 5) continue;
        const close = d < 3;
        const f = close && K.sex === 'f';
        const subj = close ? (f ? 'женщина' : 'мужчина') : 'человек';
        // Under the lamps a colour reads only close by; further off, just dark or light.
        const coat = close ? inWear(K) : wearAfar(K);
        const bag = rob && s.t0 >= leave - 1 ? ' На плече сумка, набитая доверху.' : '', sled = moved && sledOf({ killer: K, back, moved }, K, t), pulls = sled ? PULLS[sled] : '';
        const text = `Около ${r5(t)}, ${streetLabel(streetAt(city, x, y))}: мимо ${f ? 'прошла' : 'прошёл'} ${subj} — ${tallWord(K.height, f)}, ${coat}, ${headWear(K)}. ${f ? 'Шла' : 'Шёл'} ${way((nx % MW) + 0.5 - x, Math.floor(nx / MW) + 0.5 - y)}, ${pulls ? 'не торопясь' : 'быстро'}.${bag}${pulls}`;
        saw.set(q.id, { about: K.id, text, tags: [{ cat: 'opp', about: K.id }] });
      }
    }
  }
  const camHits = city.cams.filter((cam) => footage(city, cam, dep, back, [K]).length > 0).length;
  // A stranger leaves nothing at her place that names him: the street must show him at least twice.
  if (!own) if (stranger ? camHits < 1 || camHits + saw.size < 2 : !camHits && !saw.size) return undo();

  const glimpse: Case['glimpse'] = own ? new Map() : glimpses(city, n, K, [...heard.keys()].map((id) => P[id]).filter((q) => homeAt(city, q, leave + 60)), u, leave, how.made >= 11, deal?.level.window);
  // A calm one goes down quietly: seen well, or not at all.
  if (sham) for (const [id, g] of glimpse) if (!g.tags.length) glimpse.delete(id);
  if (rob) for (const [id, g] of glimpse) if (g.tags.length) glimpse.set(id, { ...g, text: `${g.text} На плече сумка.` });
  if (moved) for (const [id, g] of glimpse) glimpse.set(id, { ...g, text: `${g.text.replace(/ и быстро ушёл| Уш(ёл|ла) быстро\./, '')}${PULLS.full}` });
  // Not enough to place him there: no use in making the rest.
  if (deal && !own && !placed(stranger, nearOf(city, { killer: K, b, tk, dep, call, saw, glimpse, moved }))) return undo();

  HOME = isHouse ? HOUSE_WORDS : FLAT_WORDS;
  // The motives: his, and two more people's.
  const used = new Set<number>([V.id, K.id, ...(loot ? [loot.buyer.id] : []), ...(moved ? [caller.id] : []), ...house.map((q) => q.id), ...(city.units[V.home!].residents)]);
  const can = (m: Motive, s: Person) => {
    // Made up for the night only where it costs the city nothing: a loan, a divorce, a quarrel.
    // By their history there was no such marriage: only where neither has had another.
    if (m === 'ex' && past && [s, V].some((x) => x.links.some((l) => /^(муж|жена|бывш)/.test(l.kind)))) return false;
    if (m === 'ex') return s.sex !== V.sex && Math.abs(s.age - V.age) <= 12 && !s.links.some((l) => l.kind === 'муж' || l.kind === 'жена');
    return m === 'debt' || m === 'grudge';
  };
  // Only someone the evidence can tell from him: else the player has two people and no way to choose.
  const nearC = new Map<number, boolean>();
  const isNear = nearScene(city, b, tk);
  const byScene = (p: Person) => { let v = nearC.get(p.id); if (v === undefined) nearC.set(p.id, v = isNear(p)); return v; };
  const km: Motive = forced ?? motiveOf(city, K, V) ?? (['debt', 'grudge', 'ex'] as Motive[]).find((m) => can(m, K)) ?? 'debt';
  const apartBy = (hand: Hand) => (q: Person) => sham || tellsApart(city, K, q, { near: byScene, saw: saw.size > 0, stranger, hand }).length > 0;
  // How he did it: the likeliest for him. A stranger is found from the street: no more than a couple of people in the
  // district may fit what is known of him, so of his ways one that leaves enough.
  const hand = (deal ? handsBy(city, K, km, F, deal) : plain ? [plainHand(kindOf(K, stranger ? 'stranger' : km), 'knife', stranger)] : handsOf(city, K, n, stranger ? 'stranger' : km, stranger))
    .find((h) => !stranger || P.slice(0, city.base).filter((q) => q !== K && q.resident && !q.gone && q.age >= 18 && !apartBy(h)(q)).length <= 2);
  if (!hand) return undo();
  const apart = apartBy(hand);
  for (const [id, text] of heard) heard.set(id, text.replace(NOISE, rob ? `${he(V, 'его', 'её')} голос: «Вы кто?» — и ${noiseOf({ ...hand, kind: 'cold' })}` : noiseOf(hand)));
  // What of his work does not fit. By dice of its own.
  const pals = V.links.filter((l) => /друг|подруга|сестра|брат|мать|отец|сын|дочь/.test(l.kind)).map((l) => P[l.to]).filter((q) => q && q !== K && !q.gone);
  const dice = own && new Rng(`own ${city.seed} ${n}`);
  const staged = dice ? layOwn(dice, V, { tk, leave, house: isHouse, heard, caller, people: P, home: (q, t) => homeAt(city, q, t), note: dice.pick(NOTES).replace('{а}', he(V, '', 'а')), plan: { what: dice.pick(PLANS), at: `${dice.int(9, 17)}:${dice.pick(['00', '15', '30'])}` } }) : sham ? stage(new Rng(`staged ${city.seed} ${n}`), V, { tk, heard, seen: [...glimpse.keys()], friend: pals[0] ?? null }) : undefined;
  if (staged === null) return undo();
  for (const [id, text] of heard) if (text.includes(STEPS)) heard.set(id, text.replace(STEPS, staged!.walk.includes(id) ? ` Минут через ${leave - tk > 960 ? 'двадцать' : 'пятнадцать'} тихо закрылась дверь, и кто-то ${isHouse ? 'ушёл по дорожке к улице' : 'спустился по лестнице'}.` : ''));
  if (staged?.signs.includes('cup')) hand.guest = 'washed';
  // A stranger's case: three people with a grudge, every one of them innocent; he is not among them.
  const suspects: Suspect[] = stranger || own ? [] : [{ p: K, motive: km, killer: true }];
  // There are fewer drawn faces than people: nobody in one case may share a face with another.
  const ownFace = (q: Person) => ![V, K, ...suspects.map((s) => s.p)].some((x) => x.genome.face === q.genome.face);
  // First those with a real reason: what they are to her now.
  for (const l of rng.shuffle(V.links.slice())) {
    if (suspects.length >= 3) break;
    const q = P[l.to];
    if (!q || used.has(q.id) || !q.resident || q.gone || q.home === null || q.age < 20 || suspects.some((x) => x.p === q) || !apart(q) || !ownFace(q)) continue;
    const m = motiveOf(city, q, V);
    if (m && !suspects.some((x) => x.motive === m)) suspects.push({ p: q, motive: m, killer: false });
  }
  // Then, if too few, a loan or an old quarrel nobody knew of till tonight (the world keeps it after).
  const kinds = rng.shuffle<Motive>(['debt', 'grudge', 'ex']);
  const pool = rng.shuffle(P.filter((q) => q.resident && q.home !== null && q.age >= 20 && !q.gone && !used.has(q.id) && q.job?.b !== city.buildings.find((x) => x.kind === 'police')?.id));
  // By their history, first those who have something of their own to hide.
  if (past) {
    const r = new Rng(city.seed * 5003 + n * 7001 + 3), key = new Map(pool.map((q) => [q, r.next() / troubled(city, q, tk)]));
    pool.sort((x, y) => key.get(x)! - key.get(y)!);
  }
  for (const m of kinds) {
    if (suspects.length >= 3) break;
    if (suspects.some((s) => s.motive === m)) continue;
    const s = pool.find((q) => can(m, q) && !suspects.some((x) => x.p === q) && !V.links.some((l) => l.to === q.id) && apart(q) && ownFace(q));
    if (s) suspects.push({ p: s, motive: m, killer: false });
  }
  for (const s of rng.shuffle(suspects)) {
    const p = s.p;
    const mt = MOTIVES[s.motive];
    // What they are to each other already is their history: not to be written over.
    if (past && V.links.some((l) => l.to === p.id) && motiveOf(city, p, V) === s.motive) continue;
    V.links = V.links.filter((l) => l.to !== p.id);
    p.links = p.links.filter((l) => l.to !== V.id);
    V.links.push({ to: p.id, kind: mt.is(p, V) });
    p.links.push({ to: V.id, kind: mt.of(p, V) });
  }

  // Where each reason shows: in two places, not everywhere.
  if (deal) for (const s of suspects) s.seen = placesOf(MOTIVE_CARDS[s.motive], { phone: !hand.phoneGone, told: stepsBetween(city, s.p.id, V.id).some((st) => st.m === s.motive) });
  const shows = (s: Suspect, p: Place4) => !s.seen || s.seen.includes(p);
  const words = (s: Suspect): MotiveText => ({ ...MOTIVES[s.motive], ...(past ? tieWords(city, s.motive, s.p, V, HOME) : {}) });
  if (past) for (const s of suspects) { const w = tieWords(city, s.motive, s.p, V, HOME); s.says = words(s).says(s.p, V); s.loan = w.loan; s.ended = w.ended; }

  // Who knows what: neighbours and friends of the victim, colleagues for a work quarrel.
  const gossip = new Map<number, Fact[]>();
  const informants = rng.shuffle([
    ...house.filter((q) => q.age >= 20),
    ...V.links.filter((l) => /друг|подруга/.test(l.kind)).map((l) => P[l.to]).filter((q) => q.resident && q.home !== null),
  ]).filter((q) => !suspects.some((s) => s.p === q));
  const tell = (q: Person, s: Suspect) => {
    const list = gossip.get(q.id) ?? [];
    if (list.some((f) => f.about === s.p.id)) return false;
    list.push({ about: s.p.id, text: words(s).gossip(s.p, V), tags: [{ cat: 'motive', about: s.p.id }] });
    gossip.set(q.id, list);
    if (!V.links.some((l) => l.to === q.id)) {
      const ns = isHouse ? house.includes(q) : city.units[q.home!].b === b.id;
      V.links.push({ to: q.id, kind: ns ? he(q, 'сосед', 'соседка') : he(q, 'знакомый', 'знакомая') });
      q.links.push({ to: V.id, kind: ns ? he(V, 'сосед', 'соседка') : he(V, 'знакомый', 'знакомая') });
    }
    return true;
  };
  // Those who saw the steps of a story between a suspect and her tell it as they saw it, from the first.
  for (const s of suspects) {
    for (const st of stepsBetween(city, s.p.id, V.id)) {
      if (st.m !== s.motive || !shows(s, 'talk')) continue;
      for (const id of st.w) {
        const q = P[id];
        if (!q || q === V || !q.resident || q.gone || q.home === null || suspects.some((x) => x.p === q)) continue;
        const list = gossip.get(q.id) ?? [];
        const text = stepTold(city, st, q, city.day);
        const had = list.find((f) => f.about === s.p.id);
        if (had) had.text += ' ' + text;
        else list.push({ about: s.p.id, text, tags: [{ cat: 'motive', about: s.p.id }] });
        gossip.set(q.id, list);
        if (!V.links.some((l) => l.to === q.id)) {
          V.links.push({ to: q.id, kind: he(q, 'знакомый', 'знакомая') });
          q.links.push({ to: V.id, kind: he(V, 'знакомый', 'знакомая') });
        }
      }
    }
  }
  let k = 0;
  for (const s of suspects) {
    if (!shows(s, 'talk')) continue;
    const want = s.killer ? 2 : 1;
    let got = 0;
    const colleagues = s.motive === 'work' ? P.filter((q) => q.resident && q.home !== null && q !== V && q !== s.p && q.job?.where === V.job?.where && !suspects.some((x) => x.p === q)) : [];
    for (const q of [...colleagues, ...informants.slice(k), ...informants]) { if (got >= want) break; if (tell(q, s)) got++; }
    k += got;
  }

  // The flat: what lies about.
  const g = (t: { x: number; y: number }) => ({ x: b.x + t.x + 0.5, y: b.y + t.y + 0.5 });
  const fl = b.floors[u.floor];
  const mine = (x: number, y: number) => { const ri = fl.room[y * b.w + x]; return ri >= 0 && fl.rooms[ri].unit === u.id; };
  const furn = (kinds: string[]) => fl.furn.find((f) => kinds.includes(f.kind) && mine(f.x, f.y));
  const at = (f: { x: number; y: number; w: number; h: number } | undefined, fb: { x: number; y: number }) => (f ? { x: b.x + f.x + f.w / 2, y: b.y + f.y + f.h / 2 } : g(fb));
  // Things on the floor round the body, each on its own tile.
  const taken = new Set<string>([`${bodyT.x},${bodyT.y}`, `${standT.x},${standT.y}`]);
  const spare = () => {
    const t = tiles.filter((q) => !taken.has(`${q.x},${q.y}`)).sort((a, c) => Math.hypot(a.x - bodyT.x, a.y - bodyT.y) - Math.hypot(c.x - bodyT.x, c.y - bodyT.y))[0] ?? bodyT;
    taken.add(`${t.x},${t.y}`);
    return t;
  };
  // Drawn either way, so all that is laid out after it stays where it was.
  const old = rng.pick(['knife', 'statue'] as const);
  if (plain) hand.weapon = old;
  const weapon = WEAPON[hand.weapon];
  const clue = (kind: ClueKind, pos: { x: number; y: number }, name: string, takeable = false): Clue => ({ kind, b: b.id, f: u.floor, x: pos.x, y: pos.y, name, seen: false, taken: false, takeable, sent: false });
  const out = (kind: ClueKind, pos: { x: number; y: number }, name: string, takeable = false): Clue => ({ ...clue(kind, pos, name, takeable), b: -1, f: 0 });
  const clues: Clue[] = [
    // In a house the patrolman waits in the hall, beside the door; at a flat, on the landing outside it.
    moved ? out('patrol', moved.cop, 'Патрульный') : clue('patrol', g(isHouse ? { x: door.ix + (fl.room[door.iy * b.w + door.ix - 1] >= 0 && !fl.solid[door.iy * b.w + door.ix - 1] ? -1 : 1), y: door.iy } : { x: door.ox, y: door.oy }), 'Патрульный'),
    moved ? out('body', moved, V.name) : clue('body', g(bodyT), V.name),
    clue('door', g({ x: door.x, y: door.y }), isHouse ? 'Входная дверь' : 'Дверь квартиры'),
    // His own he took with him: of a gun there is the case on the floor, of a knife nothing.
    ...(staged ? [clue('weapon', g(standT), weapon.name, true)] : hand.way === 'gun' ? [clue('casing', g(spare()), 'гильза', true)] : hand.way === 'blade' ? [] : [clue('weapon', g(spare()), weapon.name, true)]),
  ];
  // Someone she knew sat down for a cup; a stranger was never asked in that far — he left a wet print.
  const byDoor = () => { const t = tiles.filter((q) => !taken.has(`${q.x},${q.y}`)).sort((a, c) => Math.hypot(a.x - door.ix, a.y - door.iy) - Math.hypot(c.x - door.ix, c.y - door.iy))[0] ?? spare(); if (!plain) taken.add(`${t.x},${t.y}`); return t; };
  if (hand.guest === 'cups') clues.push(clue('cups', at(furn(['table', 'counter']), tiles[tiles.length - 1]), 'Две чашки', true));
  if (hand.guest === 'washed') clues.push(clue('washed', at(furn(['sink', 'counter', 'table']), tiles[tiles.length - 1]), 'Сушилка для посуды'));
  if (hand.print) clues.push(clue('print', g(byDoor()), 'След ботинка', true));
  if (hand.torn) clues.push(clue('torn', g(spare()), TORN[hand.torn].name, true));
  // A thing stood there for years, and the dust round it: the furniture itself is looked at for that alone.
  const dusty = rob && (furn(['bookshelf', 'shelf']) ?? furn(['sideboard', 'dresser']) ?? furn(['coffee', 'desk', 'table']));
  if (rob) clues.push(clue('mess', g(spare()), 'Вывернутый ящик'), clue('dust', at(dusty || undefined, spare()), 'След в пыли'));
  // None of the kitchen's knives is missing: he came with one.
  const sunk = clues.find((c) => c.kind === 'washed');
  const block = hand.way === 'blade' && fl.furn.find((f) => f.kind === 'counter' && mine(f.x, f.y) && !(sunk && Math.hypot(at(f, bodyT).x - sunk.x, at(f, bodyT).y - sunk.y) < 1));
  if (block) clues.push(clue('block', at(block, bodyT), 'Подставка для ножей'));
  // A few steps off the body, where the two lines are plain; at home, what she lay in.
  if (moved) clues.push(out('sled', moved.track[Math.max(1, moved.track.length - 6)], 'Следы на снегу', true), clue('blood', g(bodyT), 'Кровь на полу'));
  const lab = (kind: ClueKind, text: string) => { const c = clues.find((x) => x.kind === kind); if (c) c.lab = { text, tags: [] }; };
  const threads = `${fibreColour(K)}, ${FIBRES[clothOf(K)].of} — как ${FIBRES[clothOf(K)].from}`;
  lab('weapon', `${cap(weapon.name)}: отпечатков нет — вытерт${hand.weapon === 'statue' || hand.weapon === 'bottle' ? 'а' : ''}. Волокна ${threads}. Для сравнения нужна его одежда.`);
  if (staged) lab('weapon', roundOf(V, own));
  lab('cups', `Вторая чашка: следы слюны. ДНК — ${he(K, 'мужчина', 'женщина')}, в базе не числится. Пригодна для сравнения с образцом.`);
  lab('print', `След подошвы: ${he(K, 'мужской', 'женский')} ботинок, размер ${shoeSize(K)}, протектор «ёлочкой», стёрт с внешней стороны пятки. Песок и соль с тротуара. Для сравнения нужна его обувь.`);
  lab('casing', 'Гильза девятого калибра, отпечатков нет. След бойка чёткий, у каждого пистолета он свой. Для сравнения нужен сам пистолет.');
  lab('sled', 'Следы санок: два стальных полоза, между ними 34 см, на правом зазубрина. К телу санки шли гружёные, килограммов семьдесят или больше, обратно пустые. Для сравнения нужны сами санки.');
  if (hand.torn) lab('torn', `${cap(TORN[hand.torn].name)}: на ${hand.torn === 'button' ? 'ней' : 'нём'} волокна ${threads}. Вырвали с силой. Для сравнения нужна его одежда.`);

  const surfaces: Surf[] = [];
  for (const [kind, kinds] of SURF) { if (kind === 'sink' && hand.guest === 'washed') continue; const f = furn(kinds); if (f && f !== dusty) surfaces.push({ kind, ...at(f, bodyT), ...(f.flip ? { flip: true } : {}) }); }
  surfaces.push({ kind: 'floor', ...g(spare()) });

  const papers = suspects.map((s) => ({ ...words(s).paper(s.p, V), tags: [{ cat: 'motive' as const, about: s.p.id }] }));
  const phone = rng.shuffle(suspects.filter((s) => shows(s, 'phone')).map((s) => ({ text: words(s).phone(s.p, V), tags: [{ cat: 'motive' as const, about: s.p.id }] })));

  // What the innocent did that evening, or on another day, and will not say. By dice of its own.
  const secrets = past ? secretsOf({ city, n, V, K, b, u, tk, leave, call, caller, heard, saw, suspects, hand, stranger, spot: standT, first: n === 1, ...((staged || moved) && { shut: true as const }), ...(own && { own: true as const }), ...(moved && { moved }), ...(deal && { want: deal.level.secrets }) }) : undefined;
  for (const s of secrets ?? []) {
    if (s.call) call = s.call;
    if (s.message) phone.push({ text: s.message.text, tags: [] });
    if (!s.trip || s.kind !== 'found') continue;
    // Whose it is stays with the secret: a clue that names a person tells the notes of him.
    clues.push(clue('print2', g(byDoor()), hand.print ? 'Второй след ботинка' : 'След ботинка', true));
    lab('print2', `${hand.print ? 'Второй след' : 'След'} подошвы: ${he(s.p, 'мужской', 'женский')} ботинок, размер ${shoeSize(s.p)}, протектор в мелкую клетку. Песок и соль с тротуара. Для сравнения нужна ${he(s.p, 'его', 'её')} обувь.`);
  }

  const spanA = rng.int(10, 45) * 60;
  // Nobody dies after the call about it.
  const win: [number, number] = [Math.floor((tk - spanA) / 300) * 300, Math.min(Math.ceil((tk - spanA + 3600) / 300) * 300, Math.floor(call / 300) * 300)];
  const rough: [number, number] = [Math.min(win[0], Math.max(T0, Math.floor((win[0] - (75 + (V.id % 4) * 15) * 60) / 1800) * 1800)), Math.ceil(call / 900) * 900];
  const claimStays = saved.k;
  return {
    n, victim: V, killer: K, suspects, unit: u, b, address: moved ? parkAddress(city, moved.x, moved.y) : homeAddress(city, u), house: isHouse, stranger,
    tk, dep, arr, leave, back, rough, win, surfaces, call, caller, heard, saw, glimpse, gossip, claim: claimStays, clues,
    weapon: weapon.name, cause: weapon.cause, hand, body: { x: bodyT.x, y: bodyT.y, side, pose }, papers, phone, ...(secrets && { secrets }), ...(deal && { frame: F.id }), ...(loot && { loot }), ...(staged && { staged }), ...(moved && { moved }),
  };
}

interface Caught { comes: number; tk: number; leave: number; stops: Stay[]; buyer: Person; at: Place; home: boolean; bank: Place | null }
/** She comes in while he is there. V's evening ends at the spot where it happens; his goes on to the buyer, and past the bank if it lies on the way. */
function caught(city: City, rng: Rng, V: Person, K: Person, b: Building, hall: Place, comes: number, again: number[]): Caught | null {
  const vj = stayIndex(city, V, comes + 1);
  if (vj < 0) return null;
  V.stays = [...V.stays.slice(0, vj), { place: hall, until: Infinity }];
  V.segs = null;
  const seg = realize(city, V).find((s) => s.k === 'stay' && s.place === hall);
  if (!seg) return null;
  const tk = seg.t0 + rng.int(60, 150), leave = tk + rng.int(2, 4) * 60;
  V.stays[vj] = { place: hall, until: Infinity };
  const far = (p: { x: number; y: number }, q: { x: number; y: number }) => findPath(city, p, q).length / SPEED;
  const bank = city.buildings.find((x) => x.kind === 'bank');
  for (const q of buyers(city, [V, K], again).filter((x) => city.units[x.home!].b !== b.id).slice(0, 8)) {
    const to = placeOf(city, q, leave + 600);
    if (!to) continue;
    const door = city.buildings[to.place.b].door, straight = far(b.door, door);
    if (straight > 1500) continue;
    const side = bank ? far(b.door, bank.door) + far(bank.door, door) : Infinity, by = side < straight + 420 && rng.chance(0.6);
    const out = bank && { x: bank.door.x, y: bank.door.y + (bank.front === 'S' ? 1 : -1) };
    const cash: Place | null = by && out ? { k: 'out', x: out.x, y: out.y, what: 'у банкомата' } : null;
    const t = leave + (cash ? far(b.door, bank!.door) + 180 : 0);
    const end = (cash ? t + far(bank!.door, door) : leave + straight) + 90 + rng.int(6, 10) * 60;
    return { comes: seg.t0, tk, leave, stops: [...(cash ? [{ place: cash, until: t }] : []), { place: to.place, until: end }], buyer: q, at: to.place, home: to.home, bank: cash };
  }
  return null;
}
/** When he was where, by the way he really went. */
function soldTo(segs: Seg[], r: Caught, l: Pick<Loot, 'device' | 'shelf' | 'worn'>): Loot | null {
  const s = segs.find((x) => x.k === 'stay' && x.place === r.at), m = r.bank && segs.find((x) => x.k === 'stay' && x.place === r.bank);
  return s ? { ...l, buyer: r.buyer, sold: s.t0, home: r.home, ...(m && { atm: m.t0 + 40 }) } : null;
}

/**
 * Which of the neighbours awake at the time went to look when the door slammed. Most do not; some see a figure, and
 * some see him well. By a chance of its own, so the rest of the case is what it was.
 */
function glimpses(city: City, n: number, K: Person, awake: Person[], u: Unit, leave: number, one: boolean, well = 0.3): Case['glimpse'] {
  const out: Case['glimpse'] = new Map(), f = K.sex === 'f';
  for (const q of awake) {
    const r = new Rng(city.seed * 31 + n * 977 + q.id * 13).next();
    if (r > 0.55) continue;
    // One peephole, one at it: of a household only he who saw best (`one`; in a case begun before that, each of them).
    const other = !one ? undefined : [...out.keys()].find((id) => city.people[id].home === q.home);
    if (other !== undefined) { if (r >= well || out.get(other)!.tags.length) continue; out.delete(other); }
    const home = city.units[q.home!], landing = u.kind !== 'house' && home.floor === u.floor;
    const look = landing ? he(q, 'Я глянул в глазок', 'Я глянула в глазок') : he(q, 'Я выглянул в окно', 'Я выглянула в окно');
    const from = landing ? 'из той двери' : u.kind === 'house' ? 'из того дома' : 'из подъезда';
    out.set(q.id, r < well
      ? { text: `${look}, было около ${r5(leave)}: ${from} ${f ? 'вышла женщина' : 'вышел мужчина'} — ${tallWord(K.height, f)}, ${landing ? inWear(K) : wearAfar(K)}, ${headWear(K)}. ${f ? 'Ушла' : 'Ушёл'} быстро.`, tags: [{ cat: 'opp', about: K.id }] }
      : { text: `${look}, было около ${r5(leave)}: кто-то вышел ${from} и быстро ушёл. Мужчина или женщина, не ${he(q, 'разобрал', 'разобрала')}.`, tags: [] });
  }
  return out;
}

export const motiveSays = (m: Motive, s: Person, v: Person) => MOTIVES[m].says(s, v);

// ---- what people say -----------------------------------------------------------------------------------

/** A stay as the person tells it, and what counts as «the same place» for merging. */
function told(city: City, p: Person, pl: Place): { key: string; text: string; went: string; began?: string; act?: string } | null {
  const w = pl.what, g = (m: string, f: string) => he(p, m, f);
  const go = g('пошёл', 'пошла'), drop = g('зашёл', 'зашла');
  if (pl.k === 'in' && pl.unit === p.home && p.home !== null) return { key: 'home', text: 'дома', went: `${go} домой`, act: pl.act };
  if (w.startsWith('на работе')) return { key: 'work', text: `на работе${p.job ? `, ${placeIn(p.job.where, 'where')}` : ''}`, went: `${go} на работу${p.job ? `, ${placeIn(p.job.where, 'to')}` : ''}` };
  if (w.startsWith('курит у входа: ')) { const b = w.slice('курит у входа: '.length); return { key: b, text: placeIn(b, 'where'), went: `${go} ${placeIn(b, 'to')}` }; }
  if (w.startsWith('с компанией у входа: ')) { const at = `у входа ${placeIn(w.slice('с компанией у входа: '.length), 'to')}`; return { key: w, text: `с друзьями ${at}`, went: `${g('стоял', 'стояла')} с друзьями ${at}`, began: `${g('встретился', 'встретилась')} с друзьями ${at}` }; }
  if (w.startsWith('в гостях у ')) {
    const name = w.slice('в гостях у '.length);
    const host = pl.k === 'in' && pl.unit >= 0 ? city.units[pl.unit].residents.map((id) => city.people[id]).find((q) => q.name === name) : undefined;
    const q = host ?? city.people.find((x) => x.name === name);
    return { key: w, text: `в гостях у ${q ? nameIn(q, 'gen') : name}`, went: q ? `${drop} к ${nameIn(q, 'dat')}` : `${g('был', 'была')} ${w}` };
  }
  if (w.startsWith('подрабатывает: ')) { const at = placeIn(w.slice('подрабатывает: '.length), 'where'); return { key: w, text: `на подработке, ${at}`, went: `${g('подрабатывал', 'подрабатывала')} ${at}` }; }
  if (w === 'гуляет с собакой') return { key: w, text: 'на улице с собакой', went: g('погулял с собакой', 'погуляла с собакой'), began: g('вышел с собакой', 'вышла с собакой') };
  if (w === 'гуляет') return { key: w, text: 'на улице, просто гулял' + g('', 'а'), went: g('прошёлся по улице', 'прошлась по улице'), began: g('вышел пройтись', 'вышла пройтись') };
  if (w === 'сидит на скамейке') return { key: w, text: 'в сквере, на скамейке', went: g('посидел на скамейке в сквере', 'посидела на скамейке в сквере'), began: g('вышел в сквер посидеть', 'вышла в сквер посидеть') };
  if (w === 'по дороге домой') return { key: w, text: 'по дороге домой', went: `${go} домой` };
  if (w.startsWith('вне района')) return { key: 'city', text: 'в городе, по своим делам', went: g('уехал в город по делам', 'уехала в город по делам') };
  if (w.startsWith('ждёт автобус')) return { key: w, text: 'на автостанции', went: `${go} на автостанцию` };
  if (w.startsWith('ждёт приёма')) return { key: w, text: `в больнице, ждал${g('', 'а')} приёма`, went: `${go} в больницу и ждал${g('', 'а')} приёма` };
  if (w.startsWith('задержан')) return { key: w, text: 'в участке', went: g('попал в участок', 'попала в участок') };
  if (w.startsWith('пациент')) return { key: w, text: 'в больнице', went: g('попал в больницу', 'попала в больницу') };
  if (/камер|у решётки/.test(w)) return { key: 'cell', text: 'в камере', went: g('сидел в камере', 'сидела в камере') };
  // «разговаривает»: only where the detective himself stopped him on his way (move.ts, letGo).
  // «ждёт у двери»: kept out of his home while it is searched (post.ts).
  if (w === 'мёртв' || w === 'разговаривает' || /^ждёт(:| у )/.test(w)) return null;
  // At the dead one's: the killer never tells it, whoever came after him may (secret.ts).
  if (w.startsWith('у ')) { const q = pl.k === 'in' && pl.unit >= 0 ? city.units[pl.unit].residents.map((id) => city.people[id]).find((x) => `у ${x.name}` === w) : undefined; return q ? { key: w, text: `у ${nameIn(q, 'gen')}`, went: `${drop} к ${nameIn(q, 'dat')}` } : null; }
  if (/^(бар |магазин|прачечная|ресторан|закусочная|торговый центр|кафе)/.test(w)) return { key: w, text: placeIn(w, 'where'), went: `${/^(магазин|прачечная)/.test(w) ? drop : go} ${placeIn(w, 'to')}` };
  return { key: w, text: w, went: `${g('был', 'была')} ${w}` };
}

/** The evening between a and b, the way the person tells it (stays merged, walks dropped). */
export function evening(city: City, p: Person, a: number, b: number, stays?: Stay[]): Told[] {
  const segs: Seg[] = stays ? realize(city, { ...p, stays, segs: null }) : realize(city, p);
  const out: Told[] = [];
  for (const s of segs) {
    if (s.k !== 'stay' || s.t1 <= a || s.t0 >= b) continue;
    const tl = told(city, p, s.place);
    if (!tl) continue;
    const prev = out[out.length - 1];
    if (prev && prev.key === tl.key) { prev.t1 = s.t1; if (tl.act && prev.acts[prev.acts.length - 1] !== tl.act) prev.acts.push(tl.act); continue; }
    out.push({ t0: s.t0, t1: s.t1, key: tl.key, text: tl.text, went: tl.went, began: tl.began, acts: tl.act ? [tl.act] : [] });
  }
  return out;
}

/** The evening as he tells it: at first without a clock, `exact` once he is asked for the hours. `narrow`: asked about an hour or two. */
export function tellEvening(city: City, p: Person, a: number, b: number, now: number, o: { stays?: Stay[]; exact?: boolean; narrow?: boolean } = {}): string {
  const end = Math.min(b, now), ev = evening(city, p, a, end, o.stays);
  return o.exact ? exactly(p, ev, a, end) : loosely(p, ev, !!o.narrow);
}
/** Who can bear him out, in his words. */
export function tellWitnesses(city: City, p: Person, ws: Person[], ev: Told[]): string {
  const keys = new Set(ev.map((e) => e.key));
  const home = ws.filter((q) => p.home !== null && q.home === p.home);
  const staff = ws.filter((q) => !home.includes(q) && q.job?.b != null && keys.has(city.buildings[q.job.b].name));
  return vouch(p, home, staff, ws.filter((q) => !home.includes(q) && !staff.includes(q)));
}

/** How much he knows of the dead, 0…1 (the lower the more): the same whenever he is asked. */
export const loreOf = (city: City, p: Person, n: number) => new Rng(city.seed * 17 + p.id * 31 + n).next();

/** Who was really with p at the places p names for [a, b]. */
/** `as`: whoever says he was elsewhere, as he says it. */
export function witnessesFor(city: City, p: Person, a: number, b: number, now: number, stays?: Stay[], as: (q: Person) => Person = (q) => q): Person[] {
  const ev = evening(city, p, a, Math.min(b, now), stays);
  const out = new Set<Person>();
  const segs = stays ? realize(city, { ...p, stays, segs: null }) : realize(city, p);
  for (const e of ev) {
    const t0 = Math.max(e.t0, a);
    const t1 = Math.min(e.t1, b, now);
    for (let t = t0; t <= t1; t += 300) {
      const seg = segs.find((s) => s.k === 'stay' && s.t0 <= t && t < s.t1);
      if (!seg || seg.k !== 'stay' || seg.place.k !== 'in') continue;
      const pl = seg.place;
      const homeish = pl.unit >= 0 && isHome(city.units[pl.unit]);
      const cands = homeish ? city.units[pl.unit].residents.map((id) => city.people[id]) : city.people;
      for (const q of cands) {
        if (q === p || out.has(q) || q.appears > t) continue;
        const qp = stayAt(city, as(q), t);
        if (!qp || qp.k !== 'in' || qp.b !== pl.b || qp.act === 'sleep') continue;
        if (homeish ? qp.unit !== pl.unit : qp.unit >= 0 && isHome(city.units[qp.unit])) continue;
        // Staff and people at the next table; not the whole hospital.
        if (!homeish && Math.hypot(qp.x - pl.x, qp.y - pl.y) > 7) continue;
        out.add(q);
      }
    }
  }
  return [...out].slice(0, 4);
}

/** What A can say of S's whereabouts between a and b: together, or S gone from the home they share. */
export function sawOf(city: City, A: Person, S: Person, a: number, b: number, now: number, tk: number): { text: string; tags: Tag[] } | null {
  const end = Math.min(b, now);
  const marks: { t: number; s: 'with' | 'away' | 'asleep' | '?'; where?: string }[] = [];
  for (let t = a; t <= end; t += 120) {
    const ap = stayAt(city, A, t);
    if (!ap || ap.k !== 'in') { marks.push({ t, s: '?' }); continue; }
    if (ap.act === 'sleep') { marks.push({ t, s: 'asleep' }); continue; }
    const sp = stayAt(city, S, t);
    const together = !!sp && sp.k === 'in' && sp.b === ap.b && (ap.unit === sp.unit || (ap.unit >= 0 && !isHome(city.units[ap.unit])));
    if (together) marks.push({ t, s: 'with', where: ap.unit === A.home ? 'дома' : told(city, A, ap)?.text });
    else if (A.home !== null && A.home === S.home && ap.unit === A.home) marks.push({ t, s: 'away' });
    else marks.push({ t, s: '?' });
  }
  if (!marks.some((m) => m.s === 'with' || m.s === 'away')) return null;
  // Runs of the same state.
  const runs: { s: string; t0: number; t1: number; where?: string }[] = [];
  for (const m of marks) {
    const r = runs[runs.length - 1];
    if (r && r.s === m.s) r.t1 = m.t;
    else runs.push({ s: m.s, t0: m.t, t1: m.t, where: m.where });
  }
  const parts: string[] = [];
  const shared = A.home !== null && A.home === S.home;
  const pr = (m: string, f: string) => he(S, m, f);
  runs.forEach((r, i) => {
    const prev = runs[i - 1];
    if (r.s === 'with') {
      if (shared) parts.push(prev?.s === 'away' ? `Около ${about(r.t0)} ${pr('вернулся', 'вернулась')}.` : `${cap(pr('он', 'она'))} ${pr('был', 'была')} дома${i === 0 ? '' : ` с ${about(r.t0)}`}.`);
      // A moment apart, and together again for a moment: nothing to tell.
      else if (!parts.length || about(r.t0) !== about(r.t1)) parts.push(`Мы были вместе — ${r.where ?? 'там же'}, примерно с ${about(r.t0)} до ${about(r.t1)}.`);
    } else if (r.s === 'away') {
      parts.push(prev?.s === 'with' ? `Около ${about(r.t0)} ${pr('ушёл', 'ушла')}, не ${pr('сказал', 'сказала')} куда.` : `${pr('Его', 'Её')} не было дома${i === 0 ? '' : ` с ${about(r.t0)}`}.`);
    } else if (r.s === 'asleep' && runs.slice(0, i).some((x) => x.s === 'with' || x.s === 'away')) {
      parts.push(`В ${about(r.t0)} я ${he(A, 'лёг', 'легла')} спать, дальше не знаю.`);
    }
  });
  const gone = marks.some((m) => m.s === 'away' && Math.abs(m.t - tk) <= 25 * 60);
  return { text: parts.join(' '), tags: gone ? [{ cat: 'opp', about: S.id }] : [] };
}

/** Where S is now, as a housemate would put it. `hid`: they were not told where he went. */
export function nowOf(city: City, A: Person, S: Person, now: number, hid = false): string | null {
  if (A.home === null || A.home !== S.home) return null;
  const w = locate(city, S, now);
  const homeB = city.units[S.home].b;
  // At home, or just about the house.
  if ((w.place?.k === 'in' && w.place.unit === S.home) || (!w.place && w.b === homeB)) return null;
  if (!w.place || hid) return `Сейчас ${he(S, 'его', 'её')} нет — ${he(S, 'ушёл', 'ушла')} куда-то.`;
  const tl = told(city, S, w.place);
  return `Сейчас ${he(S, 'его', 'её')} нет — ${tl ? tl.text : 'где-то в городе'}.`;
}

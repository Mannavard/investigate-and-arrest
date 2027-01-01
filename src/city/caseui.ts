/**
 * Lab (dev only): the case on screen — the call at the top, the board on the right, talking to people,
 * the scene in the flat, the lab, camera recordings, the arrest and the court.
 */
import { dropNow } from './save/file';
import { packRuns, packT, unpackRuns, unpackT, type SegSave } from './save/pack';
import { loadAside, saveAside } from './save/people';
import { Tapes, type Skill, type TapesSave } from './tape/box';
import type { Booth } from './tape/viewer';
import { chores, type Job } from './engine/chores';
import { addCss, el, esc } from './ui/dom';
import type { MenuItem } from './menu';
import { WD_SHORT, cap, he, hhmm, short } from './words';
import type { Tone } from './toast';
import { faceCanvas, makeGenome, type Genome } from '../render/faceGen';
import { CAST, type CastId } from './cast';
import { backdrop, onWall, unknownFace } from '../render/portrait/backdrop';
import { FACT_CSS, litHtml, spansOf, type Fact, type Span } from './facts';
import { onPlate, unit, wayButton } from './frame';
import { Dialogue, type Choice, type Page, type Speaker } from './dialogue';
import { Closeup, type CloseupSave, type Scraps, type ThingShot } from './closeup';
import { farFrom, homeSpots, type HomeSpot } from './home';
import { SURFACES, calDate, things, type Doc, type Ev, type Take, type Things } from './devices';
import { hideIn } from './hide';
import { backOf, drawSledge, matchSays, sledgeAt, sledgeOn } from './sledge';
import { fingersOf, latents, PRINTED, type Latent } from './prints';
import { USES, type StationUse } from './precinct';
import { FT, GD, MW, T, T0, weekday, wornOn, faceAt, homeAddress, lookAt, onShift, sceneCars, type Building, type City, type Furn, type Person, type Place, type Pt, type Seg } from './gen';
import { Rng } from '../core/rng';
import { cutAt, findPath, hold, indoorPath, iwalk, letGo, locate, runTo, stayAt, walkInto, walkOut, type Spot } from './move';
import type { Squad, Unit } from './game/squad';
import { DECK, madeBy, played, playedOf } from './deck';
import { buildCity, cotOf, gapAfter, newGame, saveWorld, world, type CaseRec } from './world';
import { nameIn, placeIn } from './speech';
import { dossier, hasDos, learnField, learnLink, learnTold, metSelf } from './dossier';
import { drawCorpse } from './paint';
import { taskOf } from './tasks';
import { QuestList } from './quests';
import { FIBRES, clothOf, colourWord, fibreColour } from './wear';
import { PHOTO, POL } from './paper';
import { BOARD_CSS, currentQuest, drawBoard, quests, stepTab, type BoardTab, type SignId, type Signs } from './board';
import { handOver, newDesk, packDesk, rehang, unpackDesk, WU, type DeskSave } from './desk';
import { dropWall, keepInk, leaveWall, pinTo, rekey, unpin, WALL_CSS, wallKey } from './wall';
import {
  type ClueKind, dealCase, spelt, shoeSize, loreOf, motiveSays, nowOf, tellEvening, tellWitnesses, witnessesFor, evening, unitDoor,
  type Case, type Cat, type Clue, type Motive, type Note, type Tag,
} from './case';
import type { Cand } from './aim';
import { Autopsy, type AutopsySave } from './autopsy';
import { Expert, inPerson } from './expert';
import type { Standing } from './castcard';
import { Gus } from './gus';
import { Mentor, type MentorSave } from './mentor';
import { Farewell } from './farewell';
import { GusBook, drawShut, type Entry, type Web } from './gusbook';
import { Newspaper } from './newspaper';
import { Forensics, LATE, waitsAt, type ForensicsSave } from './forensics';
import { Radio } from './radio';
import { DIES, FINE, enough, knownSigns, lackOf, reaction, signField, signsOf, wordOf, armed, type Force, type Grounds, type SignKind } from './danger';
import { drawFallen, fallenPages, nextName, wallSpot } from './fallen';
import { kindIn, word as wordOn } from './grill';
import { TORN, WEAPON } from './hand';
import { Posts, type PostsSave } from './post';
import { Takedown, type TakedownSave } from './takedown';
import { Ending, type EndingSave } from './ending';
import { CATS, NO_MOTIVE, gist, killedAt, question, yearsWord } from './prosecutor';
import { SolvedWindow } from './solved';
import { NO_DNA, refusal, refuses } from './swab';
import { Silence, type SilenceSave } from './silence';
import { Ruling, POINTS, type RulingSave } from './ruling';
import { Search, type SearchSave, type Told } from './search';
import { DAY_CSS } from './lastday';
import { owesSays } from './grill';
import { FROZEN, Hunt, copSays, drawStain, emptySays, stainSays, type HuntSave } from './hunt';
import { Rescue, type RescueSave } from './rescue';
import { groveOf } from './hidden';
import { AGO, DOOR, PEGS } from './lost';
import { doubtOf, oddAsks, rang } from './own';
import { PISTOL, doorOf, patrolSays, roundSays, scriptSays, wristOf } from './staged';
import { Trace, type TraceSave } from './trace';
import { NO_BLOOD, drawSmear, drawTrack, lieOf, homeOfVictim, sledWay, tagText } from './moved';
import { atSceneOf, feudOf, fingerSays, hushed, placeOfIt, trackWay } from './street';
import { casingsOf, groundOf, tapeOf } from './cordon';
import { Truth, type TruthSave } from './truth';
import { oldLine } from './secret';
import { stole } from './loot';
import { Missing, type MissingSave } from './missing';
import { before, byName, chains, chiefOf, keep as keepOrder, orderAsk, phoneOf, type Mobile } from './order';
import { pastOf } from './past';

type Ctx = CanvasRenderingContext2D;
export interface Host {
  city: City;
  /** The case's clock: an action that takes time has already taken it, even while the world catches up. */
  now(): number;
  /** Time spent on something: the world plays it out quickly. */
  advance(sec: number): void;
  det: { x: number; y: number; b: number; f: number; half: boolean };
  say(text: string, tone?: Tone): void;
  /** Where on the screen someone (or a spot, in tiles) is; null: not in the picture. */
  onScreen?(who: Person | { x: number; y: number }): { x: number; y: number } | null;
  /** Draws the town as a camera had it; none in a test. */
  booth?: Booth;
  /** A sound of the hands: a click, a paper. */
  sfx?(n: 'ui-click' | 'paper' | 'quest-done'): void;
  /** Questions for whoever stands in his own doorway: who the detective is, whom he is after, to call them, to come in. */
  doorAsk?(p: Person): { key: string; text: string; ask: () => Answer }[];
  /** At the door before the detective has said who he is: only the doorway's questions. */
  doorOnly?(p: Person): boolean;
  /** What he says on opening (null: the usual «Да?»). */
  doorHello?(p: Person): string | null;
  /** Whether he stands in his own doorway, answering the knock: spoken to across the threshold. */
  inDoorway?(p: Person): boolean;
  /** The detective sits down on the chair at this tile, facing (dx, dy); he gets up by walking off. */
  sit?(x: number, y: number, dx: number, dy: number, talk?: boolean): void;
  /** The key to a home is given to him. */
  giveKey?(unit: number): void;
  /** The door of a home a patrol holds: shut and locked, or opened for him. */
  shutHome?(unit: number, shut: boolean): void;
  /** Hours are being played through quickly. */
  rushing?(): boolean;
}
export type Target = { k: 'clue'; c: Clue; d: number } | { k: 'person'; p: Person; d: number; x: number; y: number }
  /** The prosecutor on duty, at his desk in the court. */
  | { k: 'pros'; d: number; x: number; y: number }
  /** The examiner, by her table at the station; the laboratory's man, by his bench. */
  | { k: 'medic'; d: number; x: number; y: number }
  | { k: 'lab'; d: number; x: number; y: number }
  /** The patrolman at the door of a home to be searched. */
  | { k: 'post'; unit: number; d: number; x: number; y: number }
  /** His partner, in the first case. */
  | { k: 'gus'; d: number; x: number; y: number }
  /** The furniture of a home he was let into (home.ts). */
  | { k: 'look'; s: HomeSpot; d: number; x: number; y: number }
  /** Something of a gun lying about in someone's home. */
  | { k: 'arm'; p: Person; d: number; x: number; y: number }
  /** Gus by his desk, his things packed. */
  | { k: 'bye'; d: number; x: number; y: number }
  /** His notebook, on a table at home. */
  | { k: 'book'; d: number; x: number; y: number }
  /** The photographs by the station's entrance. */
  | { k: 'fallen'; d: number; x: number; y: number }
  /** What he uses in the station: his own desk, the case board, the property counter. */
  | { k: 'use'; use: StationUse; d: number; x: number; y: number; p: Furn };

// ---- what carries over between cases ------------------------------------------------------------------

interface Meta { points: number; lab: number; archive: boolean; auto?: boolean; trace?: boolean; picks: boolean; solved: number; lost: number }
const META_KEY = 'city.case.meta';
const meta: Meta = { points: 0, lab: 1, archive: false, picks: false, solved: 0, lost: 0 };
const saveMeta = () => localStorage.setItem(META_KEY, JSON.stringify(meta));
const LAB_MIN = [0, 40, 20, 10];
const UPGRADES: { id: string; name: string; what: string; cost: number; has: () => boolean; buy: () => void; place: 'office' | 'home' }[] = [
  { id: 'lab2', name: 'Лаборатория: второй эксперт', what: 'результаты за 20 минут', cost: 3, has: () => meta.lab >= 2, buy: () => { meta.lab = 2; }, place: 'office' },
  { id: 'lab3', name: 'Лаборатория: ночная смена', what: 'результаты за 10 минут', cost: 5, has: () => meta.lab >= 3, buy: () => { meta.lab = Math.max(meta.lab, 3); }, place: 'office' },
  { id: 'auto', name: 'Камеры: распознавание лиц', what: 'снимают каждого, кто идёт на камеру', cost: 3, has: () => !!meta.auto, buy: () => { meta.auto = true; }, place: 'office' },
  { id: 'archive', name: 'Камеры у дверей', what: 'их записи приходят сами, ходить за ними не нужно', cost: 4, has: () => meta.archive, buy: () => { meta.archive = true; }, place: 'office' },
  { id: 'trace', name: 'Камеры: слежение по лицу', what: 'сами ведут человека от камеры к камере', cost: 5, has: () => !!meta.trace, buy: () => { meta.trace = true; }, place: 'office' },
  { id: 'picks', name: 'Хороший набор отмычек', what: 'хороший замок — за 3 секунды', cost: 2, has: () => meta.picks, buy: () => { meta.picks = true; }, place: 'home' },
];

// ---- styles & DOM -------------------------------------------------------------------------------------

const CSS = `
/* The case in the top right corner: what and where, the key that lays the way; the quests under it (quests.ts). */
#bannerWrap { position: fixed; right: calc(var(--u) * 5); top: calc(var(--u) * 5); max-width: calc(100vw - var(--u) * 10); pointer-events: none; }
#banner { pointer-events: auto; position: relative; z-index: 1; isolation: isolate; box-sizing: border-box; min-width: min(calc(var(--u) * 132), calc(100vw - var(--u) * 10)); display: flex; align-items: center; justify-content: space-between; gap: calc(var(--u) * 6); padding: calc(var(--u) * 3) calc(var(--u) * 5) calc(var(--u) * 4) calc(var(--u) * 6); font: calc(var(--u) * 2.9)/calc(var(--u) * 7.5) 'Head', monospace; color: #f4e6c8; letter-spacing: .5px; }
#banner[hidden] { display: none; }
#banner .red { color: #ef8070; letter-spacing: 1px; }
#banner .addr { font-size: calc(var(--u) * 4.5); line-height: calc(var(--u) * 10.5); }
#banner .dim { color: #b9b3bd; }
#banner .way { position: relative; flex: none; padding: 0; border: 0; background: none; cursor: pointer; }
#banner .way canvas { display: block; width: calc(var(--u) * 21); height: calc(var(--u) * 18); image-rendering: pixelated; }
#banner .way:hover canvas, #banner .way:focus-visible canvas { filter: brightness(1.15); }
#banner .way:active canvas { transform: translateY(var(--u)); }
#banner .way:focus { outline: none; }
#banner .way::after { content: attr(aria-label); position: absolute; right: 0; top: calc(100% + var(--u) * 6); padding: 0 calc(var(--u) * 4); background: #201c33; box-shadow: 0 0 0 var(--u) #15121f; color: #f7cb7c; font: calc(var(--u) * 2.9)/calc(var(--u) * 9) 'Head', monospace; white-space: nowrap; visibility: hidden; }
#banner .way:hover::after, #banner .way:focus-visible::after { visibility: visible; }
#shop .dim { color: #8a86a0; }
.btn { color: #8fb8ff; cursor: pointer; border: 1px solid #2f3a5a; padding: 0 6px; background: rgba(20,24,44,0.8); font: inherit; }
.btn:hover { background: #2a2f52; }
.btn.on { color: #ffe2a8; border-color: #6a5a30; }
.btn.off { color: #5a5874; border-color: #24223a; cursor: default; }
#shop { position: fixed; inset: 0; z-index: 40; background: rgba(6,5,14,0.82); display: flex; align-items: center; justify-content: center; }
#shop[hidden] { display: none; }
#shop .paper { width: 520px; background: #14122a; border: 1px solid #4a4260; padding: 18px 22px; position: relative; }
#shop h2 { font-weight: normal; color: #ffe2a8; letter-spacing: 2px; margin: 0 0 10px; font-size: 16px; }
#shop .row { padding: 4px 0; border-bottom: 1px solid #24223a; }
#shop .acts { margin-top: 14px; display: flex; gap: 8px; justify-content: flex-end; }
`;


// ---- the case -----------------------------------------------------------------------------------------

/** `toB`: the building the car is driving to now; `dest` may have changed on the way. */
interface Convoy { unit: Unit; dest: Place & { k: 'in' }; phase: 'coming' | 'riding' | 'done'; toB: number }


/** `harris`: only in saves from when he gave the call. */
type Role = 'harris' | 'dispatcher' | 'cop' | 'labMan';
/**
 * The case in a save: the player's work on it, and what is under way. People by id, clues, prints and cars
 * by their numbers; times with no end are null. The case itself (who, where, what lies in the flat) is made again.
 */
/** Homes looked through: the furniture he has seen, the torn papers put together and those begun. */
interface HomesSave { seen: string[]; solved: string[]; scraps: [string, Scraps][] }
export interface CaseSave {
  notes: Note[]; nid: number; known: number[]; marks: [number, { m: number; a: number }][]; proofs: [string, number][];
  signs: Signs; locked: SignId[]; colourWord: string | null; sel: number | null;
  wall: [string, { x: number; y: number }][]; threads: { a: string; b: string }[]; facts: [string, Fact][];
  /** What he drew and wrote on the wall. None: a save from when the wall was as wide as its window. */
  desk?: DeskSave;
  /** None: a save from when the detective carried the evidence himself. */
  forensics?: ForensicsSave;
  trace?: TraceSave;
  /** None: a save from when the examiner gave the exact hour by the body. */
  autopsy?: AutopsySave;
  /** None: a save from when he took people in by himself. */
  takedown?: TakedownSave;
  /** Those who hold the homes to be searched; none in a save from before them. */
  posts?: PostsSave;
  /** None: nothing was stolen, or a save from before robberies. */
  missing?: MissingSave;
  /** Those who saw a shooting in the street. None: it was not one, or a save from before they could be got to talk. */
  silence?: SilenceSave;
  /** None: it was called in as a murder. */
  ruling?: RulingSave;
  /** None: nobody is missing. */
  search?: SearchSave;
  hunt?: HuntSave;
  rescue?: RescueSave;
  /** Who was let go. */
  freed?: number[];
  /** Whose secrets are out, and what excuses were given. None: a save from before anybody but the killer lied. */
  truth?: TruthSave;
  /** None: not the first case, or a save from before he was in it. */
  mentor?: MentorSave;
  /** The morning paper has not been seen yet. */
  paper?: boolean;
  coached: string[]; refused: number[]; warrants: number[]; searched: number[]; pinned: [string, number][];
  /** The clues made with the case: seen 1, taken 2, sent 4, late 8. Those added since, whole. */
  clues: number[]; added: Clue[];
  lab: { c: number; ready: number }[];
  /** What the cameras have shown. A list: a save from when each recording was a list of its own. */
  tapes: TapesSave | { cam: number }[];
  prints: { lifted: number[]; letters: [number, string][]; rolled: number[] } | null; scanner: boolean;
  things: CloseupSave | null; /** None: a save from before homes were looked through. */ homes?: HomesSave; identified: boolean;
  arrested: number | null; aside: SegSave[] | null;
  convoys: { p: number; unit: number; dest: Place & { k: 'in' }; phase: Convoy['phase']; toB: number }[];
  chase: { p: number; t1: number; hide: number } | null; pickup: { p: number; t: number; hide: number } | null;
  struggle: { p: number; t1: number; loose: boolean } | null;
  standoff: { p: number; t1: number | null; next: number; backup: number[] } | null;
  jailed: { p: number; b: number; place: Place & { k: 'in' }; tier: Spot } | null;
  charge: Record<Cat, number>;
  route: { x: number; y: number; label: string; path: number[] | null; inner: number[] | null; at: number; spot: (Spot & { b: number }) | null; unit?: number } | null;
  asked: string[]; tab: BoardTab; focusQ: string | null; inSight: string[]; putAway: string[]; fresh: string[]; small: boolean;
  calls: (Omit<Page, 'who'> & { who: Role })[];
  closed: boolean; /** None: a save from before the interrogations. */ ending?: EndingSave;
}

/** «в …»: the rooms of a home. */
const ROOM: Record<string, string> = { hall: 'прихожей', bathroom: 'ванной', wc: 'туалете', bedroom: 'спальне', kitchen: 'кухне', living: 'гостиной', studio: 'комнате', office: 'кабинете', storage: 'кладовке', laundry: 'прачечной', garage: 'гараже' };
/** Whose thing it is, by the note's key. */
const ownerOf = (key: string, P: Person[]): Person | null => { const m = /:(?:letters?|photo|guest|guest-shoes|cards|side|old|box|bank|ex):(\d+)$/.exec(key); return m ? P[Number(m[1])] : null; };

/** Till when one tells of the evening before last. */
const EVE = 25 * 3600;

/** `kind`: ?kind= of the lab, or as the save has it. */
export function startCase(host: Host, n: number, kind: string | null = null) {
  const { city } = host;
  const t0 = performance.now();
  // Read here, not as the file loads: a save opened by then has laid out its own.
  try { Object.assign(meta, JSON.parse(localStorage.getItem(META_KEY) ?? '{}')); } catch { /* a broken entry is none */ }
  const last = world().cases.filter((e) => e.n < n).map(played);
  // A case already begun is made as it was then; a new one of the cards. ?made=2 and lower: as before them (lab only).
  const begun = world().cases.find((e) => e.n === n), asked = new URLSearchParams(location.search).get('made');
  const made = begun ? madeBy(begun) : asked === null ? DECK : Number(asked);
  // The evening one was last seen has to be a quiet one: not a night of an earlier case, and not from before the town was there.
  const asIs = kind ?? begun?.cards?.frame, quiet = city.day >= AGO && !world().cases.some((e) => e.n < n && e.day >= city.day - AGO);
  const kase = dealCase(city, n, { made, last, frame: asIs, ...((asIs || quiet) && { then: () => buildCity(world(), city.day - AGO) }) });
  if (!kase) { console.warn('no case could be made in this city'); return null; }
  console.info(`case ${n}: ${kase.victim.name} ${kase.lost ? `missing, at ${kase.lost.host.name}'s` : `killed ${hhmm(kase.tk)} by ${kase.killer.name}`} (${kase.suspects.find((s) => s.killer)?.motive ?? 'stranger'}); deck ${made}: ${kase.frame ?? 'as before'}, ${kase.hand.kind}/${kase.hand.way}; ${Math.round(performance.now() - t0)} ms`);
  kase.deck = made;
  if (kase.house && !kase.lost) sceneCars(city, kase.b);
  // The case goes into the city's record now: whatever comes of it, she is dead in the cases after.
  const w = world();
  const had = w.cases.find((e) => e.n === n);
  if (!had || had.victim !== kase.victim.id || (!had.verdict && had.killer !== kase.killer.id)) {
    w.cases = w.cases.filter((e) => e.n !== n);
    w.events = w.events.filter((e) => !(e.k === 'dead' && e.p === had?.victim && e.day === had.day));
    w.cases.push({ n, day: city.day, victim: kase.victim.id, killer: kase.killer.id, verdict: null, made, cards: playedOf(kase), motive: kase.stranger ? 'stranger' : kase.suspects.find((s) => s.killer)?.motive });
    w.cases.sort((a, b) => a.n - b.n);
    if (!kase.lost) w.events.push({ day: city.day, k: 'dead', p: kase.victim.id, why: kase.staged ? 'unclear' : 'murder' });
    saveWorld(w);
  }
  return new CaseUI(host, kase);
}

/**
 * `link`: a's word for b, as a said it; `told`: what was said of someone; `self`: what he said of himself
 * (field → text). All of it goes into the department's dossier (dossier.ts) with the speaker as its source.
 */
export interface Answer { text: string; tags: Tag[]; who?: Person[]; link?: { a: Person; b: Person; kind: string }; told?: { about: Person; text: string }[]; self?: Record<string, string>; /** He walks off after saying it: the talk ends. */ end?: boolean;
  /** Whom it tells of, that evening (truth.ts); `eve`: his own evening told anew; `check`: who can bear it out, for the notes. */
  of?: Note['of']; eve?: boolean; check?: string }

/** What is asked first, by the first part of the key: what follows from his last words, the night, the dead, then the rest. */
const RANK = ['intro', 'name', 'sale', 'sale-number', 'sale-law', 'sale-word', 'tell', 'who-was', 'who-of', 'who-else', 'who-oath', 'offer-station', 'offer-home', 'offer-guard', 'why-mum', 'press', 'dna+', 'wallet', 'own', 'sledshot', 'sledhome', 'shot', 'word', 'kin', 'guest', 'prints', 'letter', 'like', 'sole', 'sled', 'why', 'base', 'when', 'alibi', 'call', 'order', 'victim', 'photo', 'saw', 'odd', 'where', 'vjob', 'knew', 'last', 'enemies', 'complaint', 'about', 'in', 'who', 'dna', 'job'];
/** Questions of a talk in sight at once. */
const FRESH = 3;

export class CaseUI {
  readonly k: Case;
  h: Host;
  notes: Note[] = [];
  private nid = 1;
  known = new Set<number>();
  marks = new Map<number, { m: number; a: number }>();
  /** The note the player laid under a suspect's motive or chance: `<person>:m`, `<person>:a` → the note. */
  proofs = new Map<string, number>();
  /** The signs strip: what the player has marked of the killer; `locked`: what the lab's paper says. */
  signs: Signs = { sex: null, tall: null, tone: null, colour: null, wear: null };
  locked = new Set<SignId>();
  /** The word for the fibres the lab found (the chip's name). */
  colourWord: string | null = null;
  /** The person whose file is open beside the cards. */
  sel: number | null = null;
  /** The wall: where each card is pinned (v — the victim, p<id> — a person, n<id> — a note, s, m — desk.ts), the lowest first, and the threads between them. */
  wall = new Map<string, { x: number; y: number }>();
  threads: { a: string; b: string }[] = [];
  /** The player's own on it: stickers, marks, ink. */
  desk = newDesk();
  /** Facts taken from what was said and read, by the wall's key: each a card there. */
  facts = new Map<string, Fact>();
  /** What has been said of the case: the call, his partner's word on each question, his advice step by step. */
  private coached = new Set<string>();
  get told() { return this.coached; }
  /** His partner, who leads the first case. */
  readonly mentor: Mentor | null;
  /** His goodbye, once the first case is closed. */
  farewell: Farewell | null = null;
  private rustle = () => this.h.sfx?.('paper');
  private book = new GusBook(this.rustle);
  private paper = new Newspaper(this.rustle);
  /** The case before this one ended in a sentence: the morning paper has it, before the call. */
  private paperDue: boolean;
  /** Whom he can call himself. */
  readonly radio: Radio;
  /** Those who take the evidence and the body away. */
  readonly forensics = new Forensics(this);
  /** Where the dead one lived, when the body lay elsewhere (trace.ts). */
  trace!: Trace;
  /** The examiner: where she is, and the hour of death. */
  readonly autopsy: Autopsy;
  /** The laboratory's man, who tells of the scene's evidence himself. */
  readonly expert: Expert;
  /** Those who come to take someone in. */
  readonly takedown: Takedown;
  readonly ruling: Ruling;
  /** One who is missing: how the looking for him stands. */
  readonly search: Search;
  readonly hunt: Hunt;
  readonly rescue: Rescue;
  /** Those who hold a home till it is searched. */
  readonly posts: Posts;
  /** What was stolen, and the search for it. */
  readonly missing = new Missing(this);
  readonly silence = new Silence(this);
  /** Who hides what of that evening, and what has come out. */
  readonly truth = new Truth(this);
  /** Whom he has taken and let go: they have nothing more to say to him. */
  freed = new Set<number>();
  /** The interrogation, the prosecutor, the court. */
  readonly ending: Ending;
  /** Who refused a swab; whose home the prosecutor let us search; whose home was searched. */
  refused = new Set<number>();
  warrants = new Set<number>();
  searched = new Set<number>();
  lab: { c: Clue; ready: number }[] = [];
  readonly tapes: Tapes;
  private pinned = new Map<string, number>();
  arrested: Person | null = null;
  /** The car taking each detainee somewhere: on its way to him, with him in it, or done. */
  private convoys = new Map<Person, Convoy>();
  private savedSegs: Person['segs'] = null;
  /** The case's cars on the street — the patrol taking someone in, the backup (main makes it, with the traffic). */
  squad!: Squad;
  /** A gun going off (global tile coords, when): main draws the flash. */
  shots: { x: number; y: number; t: number }[] = [];
  /** Until when the view shakes (a struggle). */
  shakeUntil = 0;
  /** He ran from the arrest: the chase lasts while he runs; if he gets away, the patrol finds him later. */
  private chase: { p: Person; t1: number; hide: Building } | null = null;
  private pickup: { p: Person; t: number; hide: Building } | null = null;
  /** He shoots from where he stands until the backup is there. */
  private standoff: { p: Person; t1: number; next: number; backup: Unit[] } | null = null;
  /** A struggle: held till then, then taken (or he breaks loose). */
  private struggle: { p: Person; t1: number; loose: boolean } | null = null;
  /** After a guilty verdict: his cell in the county jail, and where to stand on the tier to talk to him. */
  jailed: { p: Person; b: Building; place: Place & { k: 'in' }; tier: Spot } | null = null;
  charge: Record<Cat, number> = { motive: 0, opp: 0, phys: 0, dead: 0 };
  /** Where the dots lead: a street door (x, y global), and inside that house, a spot on a floor. */
  route: { x: number; y: number; label: string; path: Int32Array | null; inner: Int32Array | null; at: number; spot: (Spot & { b: number }) | null; /** The flat it leads to. */ unit?: number } | null = null;
  talking: Person | null = null;
  private asked = new Set<string>();
  tab: BoardTab = 'case';
  /** The question the player chose to work on; null — the next open one. */
  focusQ: string | null = null;
  /** The quests in sight under the plate, and those he has put away himself: these do not come back unasked. */
  private inSight = new Set<string>();
  private putAway = new Set<string>();
  private quests = new QuestList((id) => {
    // The one he is on already: its card on the board.
    if (currentQuest(this)?.id === id) { this.tab = 'case'; this.toggleBoard(true); } else this.pickQuest(id);
  }, () => this.h.sfx?.('quest-done'));
  fresh = new Set<string>();
  closed = false;
  home: { b: Building; unit: number } | null = null;
  readonly police: Building;
  /** Where the case goes: the court, and the duty prosecutor's place in it (global tile centre). */
  readonly courthouse: Building;
  readonly pros: { b: number; f: number; x: number; y: number };

  private banner = el('div');
  private bannerPlate: () => void = () => {};
  board = el('div');
  /** Everything said and seen comes up here, at the bottom; the board on the right is the log. */
  private dlg = new Dialogue();
  /** Papers, the phone, the weapon: picked up and looked at closely. */
  private eyeOn = new Closeup();
  /** A close-up is up with prints to scan and the scanner put away (for the key hint). */
  get scanHint() { return this.eyeOn.scannable; }
  /** What the victim left on the desk and in the phone, made once per case. */
  private stuff: { k: Case; t: Things } | null = null;
  /** The fingerprint scanner on (Q in a close-up at the scene): the picture under its light. */
  scanner = false;
  /** The flat's latent prints, and each readable pattern's letter, by whose. */
  private fp: { k: Case; l: Latent[] } | null = null;
  private letters = new Map<number, string>();
  /** Calls waiting for the box to be free (the lab ringing back). */
  private calls: Page[] = [];
  /** A weapon just taken off someone: looked at once he is free. */
  private toSee: ThingShot[] = [];
  get harris() { return Object.assign(this.lasting('harris', ''), { radio: true }); }
  get dispatcher() { return Object.assign(this.lasting('disp', 'диспетчер'), { radio: true }); }
  private faces = new Map<number, Speaker>();
  private solved = new SolvedWindow(() => false);
  private shopEl = el('div');

  constructor(host: Host, kase: Case) {
    this.h = host;
    this.k = kase;
    this.eyeOn.sfx = (n) => host.sfx?.(n);
    const ui = this;
    this.eyeOn.scan = {
      get on() { return ui.scanner; },
      toggle: () => { this.scanner = !this.scanner; },
      // Only the victim's flat has been gone over for prints.
      marks: (view) => (atSceneOf(this.k, this.h.det) && (!this.k.moved || this.h.det.b >= 0) ? this.latents().filter((l) => l.view === view) : null),
      lift: (m) => this.lift(m as Latent),
    };
    this.police = host.city.buildings.find((b) => b.kind === 'police')!;
    this.courthouse = host.city.buildings.find((b) => b.kind === 'court') ?? this.police;
    this.pros = prosSpot(this.courthouse);
    this.autopsy = new Autopsy(this, this.dlg, host);
    this.expert = new Expert(this, this.dlg, host, () => this.coached);
    this.takedown = new Takedown(this, this.dlg, host);
    this.ruling = new Ruling(this, this.dlg, host);
    this.search = new Search(this, host);
    this.hunt = new Hunt(this, this.dlg, host);
    this.rescue = new Rescue(this, this.dlg, host);
    this.trace = new Trace(this, host);
    this.posts = new Posts(this, this.dlg, host);
    this.mentor = kase.n === 1 ? new Mentor(this, this.dlg, host) : null;
    this.paperDue = world().cases.some((e) => e.n === kase.n - 1 && e.verdict === 'guilty');
    this.tapes = new Tapes(this, host);
    this.radio = new Radio(this, this.dlg, new Gus(this, this.dlg, () => this.coached));
    this.ending = new Ending(this, this.dlg, host);
    addCss(CSS + BOARD_CSS + DAY_CSS + WALL_CSS + FACT_CSS);
    this.banner.id = 'banner';
    this.board.id = 'board';
    this.board.hidden = true;
    this.shopEl.id = 'shop';
    this.shopEl.hidden = true;
    const wrap = el('div');
    wrap.id = 'bannerWrap';
    wrap.append(this.banner, this.quests.el);
    this.bannerPlate = onPlate(this.banner);
    this.dlg.facts = {
      of: (p) => this.spans(p.text, p.src ?? p.who?.name ?? 'Осмотр', p.ids),
      has: (f) => this.has(f),
      take: (f) => { this.takeFact(f); host.sfx?.('ui-click'); },
    };
    // A fact in a note, wherever on the board the note is shown.
    this.board.addEventListener('click', (e) => {
      const fx = (e.target as HTMLElement).closest<HTMLElement>('.fx');
      const n = fx && this.notes.find((x) => x.id === Number(fx.closest<HTMLElement>('[data-note]')?.dataset.note));
      if (!n) return;
      e.stopPropagation();
      this.takeFact(this.noteSpans(n)[Number(fx.dataset.i)].fact);
      host.sfx?.('ui-click');
    });
    document.body.append(wrap, this.board, this.solved.el, this.shopEl);
    const keys = document.getElementById('keys');
    if (keys) keys.style.right = '14px';
    // The places to search are there from the start: the furniture things lie on.
    this.things();
    const body = kase.clues.find((c) => c.kind === 'body');
    if (body) body.name = 'тело';
    this.made = kase.clues.length;
    this.renderBoard();
  }

  // ---- saves ----

  /** How many clues the case was made with; those after them were added by the player's work. */
  private made: number;

  save(): CaseSave {
    const { k } = this, { people } = this.h.city;
    const carId = (c: unknown) => this.squad.units.indexOf(c as Unit);
    const roles: Role[] = ['dispatcher', 'cop', 'labMan', 'harris'];
    const r = this.route, a = this.arrested;
    keepInk(this);
    return {
      notes: this.notes, nid: this.nid, known: [...this.known], marks: [...this.marks], proofs: [...this.proofs],
      signs: this.signs, locked: [...this.locked], colourWord: this.colourWord, sel: this.sel,
      wall: [...this.wall], threads: this.threads, facts: [...this.facts], desk: packDesk(this.desk),
      paper: this.paperDue, mentor: this.mentor?.save(), coached: [...this.coached], refused: [...this.refused], warrants: [...this.warrants], searched: [...this.searched], pinned: [...this.pinned],
      clues: k.clues.slice(0, this.made).map((c) => (c.seen ? 1 : 0) | (c.taken ? 2 : 0) | (c.sent ? 4 : 0) | (c.late ? 8 : 0)), added: k.clues.slice(this.made),
      lab: this.lab.map((j) => ({ c: k.clues.indexOf(j.c), ready: j.ready })),
      tapes: this.tapes.save(),
      prints: this.fp ? { lifted: this.fp.l.flatMap((l, i) => (l.lifted ? [i] : [])), letters: [...this.letters], rolled: [...this.rolled] } : null, scanner: this.scanner,
      things: this.eyeOn.save(), homes: this.saveHomes(), identified: this.identified,
      arrested: a?.id ?? null, aside: a && saveAside(a, this.savedSegs, carId),
      convoys: [...this.convoys].filter(([, c]) => c.phase !== 'done').map(([p, c]) => ({ p: p.id, unit: carId(c.unit), dest: c.dest, phase: c.phase, toB: c.toB })),
      chase: this.chase && { ...this.chase, p: this.chase.p.id, hide: this.chase.hide.id },
      pickup: this.pickup && { ...this.pickup, p: this.pickup.p.id, hide: this.pickup.hide.id },
      struggle: this.struggle && { ...this.struggle, p: this.struggle.p.id },
      standoff: this.standoff && { p: this.standoff.p.id, t1: packT(this.standoff.t1), next: this.standoff.next, backup: this.standoff.backup.map(carId) },
      jailed: this.jailed && { ...this.jailed, p: this.jailed.p.id, b: this.jailed.b.id },
      charge: this.charge,
      route: r && { ...r, path: r.path && packRuns(r.path), inner: r.inner && packRuns(r.inner) },
      asked: [...this.asked], tab: this.tab, focusQ: this.focusQ, inSight: [...this.inSight], putAway: [...this.putAway], fresh: [...this.fresh], small: this.banner.classList.contains('small'),
      calls: this.calls.flatMap((c) => { const who = roles.find((x) => this[x] === c.who); return who ? [{ ...c, who }] : []; }),
      closed: this.closed, ending: this.ending.save(), forensics: this.forensics.save(), autopsy: this.autopsy.save(), takedown: this.takedown.save(), posts: this.posts.save(), ...(k.loot && { missing: this.missing.save() }), ...(k.street && { silence: this.silence.save() }), ...((k.staged || k.lost) && { ruling: this.ruling.save() }), ...(k.lost && { search: this.search.save(), hunt: this.hunt.save() }), ...(k.lost?.held && { rescue: this.rescue.save() }), ...(k.moved && { trace: this.trace.save() }), freed: [...this.freed], truth: this.truth.save(),
    };
  }

  /** Over the case just made. The people and the squad's cars are to be as they were already. */
  load(s: CaseSave) {
    const { k } = this, { people, buildings, cams } = this.h.city;
    const units = this.squad.units;
    Object.assign(this, {
      notes: s.notes, nid: s.nid, signs: s.signs, colourWord: s.colourWord, sel: s.sel, threads: s.threads, identified: s.identified,
      scanner: s.scanner, charge: s.charge, tab: s.tab, focusQ: s.focusQ, closed: s.closed,
    });
    this.ending.load(s.ending);
    this.known = new Set(s.known);
    this.marks = new Map(s.marks);
    this.proofs = new Map(s.proofs);
    this.locked = new Set(s.locked);
    dropWall(this);
    this.desk = s.desk ? unpackDesk(s.desk) : newDesk();
    this.wall = new Map(s.desk ? s.wall : rehang(s.wall, WU / unit()));
    this.facts = new Map(s.facts);
    // A case under way has had its call, whoever gave it.
    this.coached = new Set([...s.coached, 'call']);
    // A case under way from before him: the talk about the lock is long past.
    if (this.mentor && !s.mentor) this.coached.add('lock');
    this.mentor?.load(s.mentor);
    this.paperDue = !!s.paper;
    this.refused = new Set(s.refused);
    this.warrants = new Set(s.warrants);
    this.searched = new Set(s.searched);
    this.pinned = new Map(s.pinned);
    this.asked = new Set(s.asked);
    this.fresh = new Set(s.fresh);
    this.inSight = new Set(s.inSight);
    this.putAway = new Set(s.putAway);
    this.quests.reset();
    s.clues.forEach((v, i) => Object.assign(k.clues[i], { seen: !!(v & 1), taken: !!(v & 2), sent: !!(v & 4), ...(v & 8 ? { late: true } : {}) }));
    k.clues.push(...s.added);
    const body = k.clues.find((c) => c.kind === 'body');
    if (body && s.identified) body.name = k.victim.name;
    this.lab = s.lab.map((j) => ({ c: k.clues[j.c], ready: j.ready }));
    // An older one had some cameras' lists: the city's recordings are his, and those doors'.
    this.tapes.load(!Array.isArray(s.tapes) ? s.tapes : s.tapes.length ? { town: true, doors: [...new Set(s.tapes.map((t) => cams[t.cam].b))].filter((b) => b !== k.b.id), opened: [], leads: [], goal: null, subs: [] } : undefined);
    if (s.prints) {
      const l = this.latents();
      this.letters = new Map(s.prints.letters);
      this.rolled = new Set(s.prints.rolled);
      for (const i of s.prints.lifted) { l[i].lifted = true; if (l[i].pid !== null) l[i].label = this.letterOf(l[i].pid!); }
    }
    if (s.forensics) this.forensics.load(s.forensics);
    else this.emptyBag();
    this.autopsy.load(s.autopsy);
    this.freed = new Set(s.freed);
    this.truth.load(s.truth);
    this.missing.load(s.missing);
    this.silence.load(s.silence);
    this.ruling.load(s.ruling);
    this.rescue.load(s.rescue);
    this.search.load(s.search);
    this.hunt.load(s.hunt);
    this.trace.load(s.trace);
    for (const id of s.truth?.own ?? []) this.refused.delete(id);
    this.takedown.load(s.takedown);
    if (s.things) this.eyeOn.load(this.things(), s.things);
    this.loadHomes(s.homes);
    if (s.arrested !== null) {
      this.arrested = people[s.arrested];
      this.savedSegs = loadAside(this.h.city, this.arrested, s.aside, (i) => units[i]);
    }
    for (const c of s.convoys) {
      const conv: Convoy = { unit: units[c.unit], dest: c.dest, phase: c.phase, toB: c.toB };
      this.convoys.set(people[c.p], conv);
      this.meetCar(people[c.p], conv);
    }
    this.chase = s.chase && { ...s.chase, p: people[s.chase.p], hide: buildings[s.chase.hide] };
    this.pickup = s.pickup && { ...s.pickup, p: people[s.pickup.p], hide: buildings[s.pickup.hide] };
    this.struggle = s.struggle && { ...s.struggle, p: people[s.struggle.p] };
    this.standoff = s.standoff && { p: people[s.standoff.p], t1: unpackT(s.standoff.t1), next: s.standoff.next, backup: s.standoff.backup.map((i) => units[i]) };
    this.jailed = s.jailed && { ...s.jailed, p: people[s.jailed.p], b: buildings[s.jailed.b] };
    this.route = s.route && { ...s.route, path: s.route.path && unpackRuns(s.route.path), inner: s.route.inner && unpackRuns(s.route.inner) };
    this.calls = s.calls.map((c) => ({ ...c, who: this[c.who] }));
    this.banner.classList.toggle('small', s.small);
    // Last: whom the case holds by now is known.
    this.posts.load(s.posts);
    this.renderBoard();
    if (this.ending.done?.up) this.showSolved(true);
    if (this.ruling.done?.up) this.showRuled(true);
    if (this.search.done?.up) this.showFound(true);
  }

  // ---- notes ----

  /**
   * A line on the board. `who`: the people it names (many share a name, so never read from the text);
   * a motive names its owner too. Proofs of presence and lab traces name no one.
   */
  note(kind: Note['kind'], src: string, text: string, tags: Tag[], key: string, who: Person[] = []): Note | null {
    if (this.notes.some((x) => x.key === key)) return null;
    const P = this.h.city.people;
    const named = [...who, ...tags.filter((t) => t.cat === 'motive').map((t) => P[t.about])].filter((p) => p !== this.k.victim);
    const n: Note = { id: this.nid++, t: this.h.now(), src, text, tags, kind, key, who: [...new Set(named.map((p) => p.id))] };
    this.notes.push(n);
    this.fresh.add('notes');
    for (const p of [...who, ...tags.filter((t) => t.cat === 'motive').map((t) => P[t.about])]) if (p !== this.k.victim) this.meet(p, true, kind === 'talk' ? `со слов: ${src}` : src);
    return n;
  }

  // ---- facts ----

  /** Whom a name means: one the line itself points at, else the only one he knows by it. */
  private named(name: string, ids: number[] = []): Person | null {
    const P = this.h.city.people, V = this.k.victim;
    const hint = ids.filter((id) => P[id].name === name);
    if (hint.length === 1) return P[hint[0]];
    const all = [...this.known].filter((id) => P[id].name === name && (P[id] !== V || this.identified));
    return all.length === 1 ? P[all[0]] : null;
  }
  spans(text: string, src: string, ids?: number[]): Span[] {
    return spansOf(this.h.city, text, { src, who: (n) => this.named(n, ids), victim: this.k.victim, b: this.k.b.id });
  }
  /** A note's facts: in an answer, not in the question he put himself. */
  noteSpans(n: Note): Span[] {
    // Whom a name means changes only as he gets to know people.
    const v = `${this.known.size}:${this.identified}`, had = this.spansMade.get(n);
    if (had && had.v === v && had.text === n.text) return had.spans;
    const q = n.kind === 'talk' && n.key.startsWith('talk:') ? n.text.indexOf('» — ') + 4 : 0;
    const spans = this.spans(n.text.slice(q > 3 ? q : 0), n.src, n.who).map((s) => (q > 3 ? { ...s, a: s.a + q, b: s.b + q } : s));
    this.spansMade.set(n, { v, text: n.text, spans });
    return spans;
  }
  private spansMade = new WeakMap<Note, { v: string; text: string; spans: Span[] }>();
  noteHtml(n: Note): string { return litHtml(n.text, this.noteSpans(n), (f) => this.has(f)); }
  /** On the wall already (the victim is there from the start). */
  has(f: Fact) { return f.key === 'v' || this.wall.has(f.key); }
  /** To the wall; once more — off it, unless a thread is tied to it by now. */
  private takeFact(f: Fact) {
    if (f.key === 'v') return;
    if (this.wall.has(f.key)) { if (!this.threads.some((t) => t.a === f.key || t.b === f.key)) unpin(this, f.key); }
    else {
      if (f.key[0] === 'f') { if (!this.facts.has(f.key)) this.facts.set(f.key, f); }
      else this.meet(this.h.city.people[Number(f.key.slice(1))], true, f.src);
      pinTo(this, f.key);
      this.fresh.add('wall');
    }
    this.renderBoard();
  }
  /** A name on a card that now belongs to someone he knows becomes that person's card, threads and all. */
  settleNames() {
    for (const [key, f] of [...this.facts]) {
      if (f.kind !== 'who') continue;
      const p = this.named(f.text);
      if (!p) continue;
      const to = p === this.k.victim ? 'v' : `p${p.id}`;
      const at = this.wall.get(key);
      if (at && !this.wall.has(to)) this.wall.set(to, at);
      this.wall.delete(key);
      this.facts.delete(key);
      rekey(this, key, to);
      handOver(this.desk, key, to);
      const seen = new Set<string>();
      this.threads = this.threads
        .map((t) => ({ a: t.a === key ? to : t.a, b: t.b === key ? to : t.b }))
        .filter((t) => { const id = [t.a, t.b].sort().join(); return t.a !== t.b && !seen.has(id) && !!seen.add(id); });
    }
  }
  meet(p: Person, mark = true, src = 'знакомство') {
    this.record(p, src);
    if (this.known.has(p.id)) return;
    this.known.add(p.id);
    this.marks.set(p.id, { m: 0, a: 0 });
    if (mark) this.fresh.add('people');
  }

  /**
   * His name in the dossier, from `src`; with a name, the department's base gives the rest of the record:
   * age and address (a resident's). Work, evenings, ties — only from what people say.
   */
  private record(p: Person, src: string) {
    const w = world(), n = this.k.n, [old] = pastOf(this.h.city, p).old;
    if (this.truth.on && old && !w.dossier?.[p.id]?.f.old) { learnField(w, p.id, 'old', { text: oldLine(old), src: 'база отдела', n }); saveWorld(w); }
    if (hasDos(w, p.id)) return;
    learnField(w, p.id, 'name', { text: p.name, src, n });
    learnField(w, p.id, 'age', { text: String(p.age), src: 'база отдела', n });
    if (p.home !== null) learnField(w, p.id, 'address', { text: homeAddress(this.h.city, this.h.city.units[p.home]), src: 'база отдела', n });
    saveWorld(w);
  }
  /** What an answer told, into the dossier: the speaker is the source. */
  private learnFrom(p: Person, ans: Answer) {
    const w = world();
    const n = this.k.n;
    const src = p.name;
    if (ans.link) learnLink(w, ans.link.a.id, ans.link.b.id, { text: ans.link.kind, src, n });
    for (const t of ans.told ?? []) { this.record(t.about, `со слов: ${src}`); learnTold(w, t.about.id, { text: t.text, src, n }); }
    for (const [f, text] of Object.entries(ans.self ?? {})) {
      if (f === 'eve') learnTold(w, p.id, { text: `Вечер дела: ${text}`, src: he(p, 'сам', 'сама'), n });
      else learnField(w, p.id, f, { text, src: he(p, 'сам', 'сама'), n });
    }
    saveWorld(w);
  }

  // ---- time ----

  /** `covered`: the town's map or a menu lies over the picture. */
  tick(covered = false) {
    const now = this.h.now();
    this.quests.tick(!covered && !this.busy);
    this.tickArrest(now);
    this.takedown.tick(now);
    this.posts.tick(now);
    this.missing.tick(now);
    if (this.k.street) this.silence.tick(now);
    this.trace.tick(now);
    this.rescue.tick(now);
    this.hunt.tick(now);
    this.ending.tick();
    this.forensics.tick(now);
    this.autopsy.tick();
    this.expert.tick();
    for (const j of this.lab.slice()) {
      if (now < j.ready) continue;
      // What he shows himself waits for the detective to come (expert.ts).
      if (inPerson(j.c)) continue;
      this.calls.push(this.answer(j));
      this.renderBoard();
    }
    if (!covered) { this.after(); this.remember(); }
    // The lab rings when he is free to listen.
    if (this.toSee.length && !this.busy) this.eyeOn.look(this.toSee.splice(0));
    if (this.calls.length && !this.busy) this.dlg.show(this.calls.splice(0));
    const d = this.h.det;
    const atScene = atSceneOf(this.k, d);
    if (atScene && !this.banner.classList.contains('small')) { this.banner.classList.add('small'); this.renderBanner(); }
    // There: the dots go.
    const r = this.route;
    if (r?.spot && d.b === r.spot.b && d.f === r.spot.f && !d.half) {
      const B = this.h.city.buildings[r.spot.b];
      if (Math.hypot(d.x - (B.x + r.spot.x + 0.5), d.y - (B.y + r.spot.y + 0.5)) < 1.6) { this.route = null; this.renderBoard(); }
    } else if (r && !r.spot && d.b >= 0 && this.h.city.bidx[Math.floor(r.y) * MW + Math.floor(r.x)] === d.b) this.route = null;
    // A mark on the street: standing on it.
    else if (r && !r.spot && d.b < 0 && Math.hypot(d.x - r.x - 0.5, d.y - r.y - 0.5) < 1.6) { this.route = null; this.renderBoard(); }
  }

  /** The laboratory has done with a thing: onto the board, and what its man says of it. */
  answer(j: { c: Clue; ready: number }): Page {
    this.lab.splice(this.lab.indexOf(j), 1);
    if (j.c.kind === 'sample' || j.c.kind === 'coat' || j.c.kind === 'shoes' || j.c.kind === 'gun' || j.c.kind === 'blade' || j.c.kind === 'wallet' || j.c.kind === 'loot' || j.c.kind === 'sold' || j.c.kind === 'keys' || j.c.kind === 'script' || j.c.kind === 'sledge' || j.c.kind === 'stain') j.c.lab = this.compare(j.c);
    if (j.c.kind === 'prints') j.c.lab = this.liftRest();
    // A piece of a finger on the case: it names three.
    const three = this.k.street && j.c.kind === 'casing' ? this.k.suspects.map((s) => s.p).sort((a, b) => a.id - b.id) : [];
    const ids = j.c.pid !== undefined ? [j.c.pid] : three.map((p) => p.id);
    this.note('lab', 'Лаборатория', j.c.lab!.text, j.c.lab!.tags, j.c.pid !== undefined ? `lab:${j.c.kind}:${j.c.pid}` : `lab:${j.c.kind}`, ids.map((id) => this.h.city.people[id]));
    if (three.length) { const f = feudOf(this.h.city, this.k); this.note('paper', 'База отдела', f.text, f.tags, 'base:feud', f.who); }
    // The lab's paper marks the strip itself: the fibres' colour, the DNA's sex.
    const K = this.k.killer;
    if (j.c.kind === 'torn' || (j.c.kind === 'weapon' && this.k.hand.fibres)) { this.signs.colour = fibreColour(K); this.colourWord = colourWord(K); this.locked.add('colour'); }
    if (j.c.kind === 'cups' || j.c.kind === 'nails') { this.signs.sex = K.sex; this.locked.add('sex'); }
    // The cup is read for prints in the laboratory, whether he did it himself or not.
    if (j.c.kind === 'cups') this.liftRest('cups');
    const page: Page = { who: this.labMan, src: 'Лаборатория', text: inPerson(j.c) ? j.c.lab!.text : `Готово. ${j.c.lab!.text}`, ids };
    if (j.c.pid === undefined) this.compareAgain();
    return page;
  }

  // ---- what the cases leave ----

  /** Those he has put away: the last one only once the court has had its say. */
  convicts(): CaseRec[] { return world().cases.filter((e) => e.verdict === 'guilty' && !(e.n === this.k.n && this.ending.trial)); }

  /** The paper before a case; after the first one, Gus by his desk with his things packed. */
  private after() {
    // The one who waited has walked off with his answer: then the page about it.
    if (this.search.done?.up && this.solved.el.hidden && !this.busy) { this.showFound(); return; }
    if (this.paperDue && !this.busy) { this.paperDue = false; this.morning(); return; }
    if (this.k.n !== 1 || !this.closed || this.ending.trial || (world().book && !this.farewell)) return;
    const f = (this.farewell ??= this.parting());
    // He calls once, when the detective has nothing else before his eyes.
    if (!f.waits || this.coached.has('bye') || this.busy || this.calls.length || this.h.rushing?.()) return;
    this.coached.add('bye');
    const here = this.h.det.b === this.police.id && this.h.det.f === f.at.f, way = () => { if (this.route?.label !== 'bye') this.toggleWay('bye'); };
    if (here) { way(); return; }
    this.dlg.show([{ who: { ...this.mentor!.who(), radio: true, at: undefined }, text: 'Напарник, я в Отделе, вещи собираю. Загляни, пока я не ушёл. Второй раз я на пенсию не выйду, меня и на первый еле хватило.' }], way, way);
  }
  /** Somebody has not got over an earlier case: he rings once the scene of this one is in other hands. */
  private remember() {
    if (this.busy || this.calls.length || this.wild || this.h.rushing?.() || this.closed || this.ruling.open || !(this.k.lost ? this.search.begun : this.forensics.cleared)) return;
    const { city } = this.h, e = world().cases.find((x) => x.n < this.k.n && x.doubt && x.doubt.told === undefined), who = e && city.people[e.doubt!.who];
    // Whoever it was may be the dead one now.
    if (!e || !who || who.gone || who === this.k.victim) return;
    e.doubt!.told = this.k.n;
    saveWorld(world());
    this.ring(this.dispatcher, rang(e.doubt!, city.people[e.victim], city));
    this.renderBoard();
  }
  private parting(): Farewell {
    const m = this.mentor!, how = () => (m.stage === 'with' ? 'with' : [...this.coached].some((x) => x.startsWith('adv:')) ? 'called' : 'alone');
    const f: Farewell = new Farewell(this.police, this.dlg, this.h.det, how, () => ({ ...m.who(), radio: false, at: () => this.h.onScreen?.(f.at) ?? null }), this.rustle,
      () => { world().book = true; saveWorld(world()); }, () => { this.h.say('Блокнот Гаса ждёт вас дома, на столе.', 'news'); if (this.route?.label !== 'home') this.toggleWay('home'); });
    return f;
  }

  private spot: { x: number; y: number; b: number; f: number } | null | undefined;
  /** Where the notebook lies at home, the town's tiles; null — he has none yet. From the second case on it is there anyway. */
  private get bookAt() {
    if (!this.home || (!world().book && this.k.n === 1)) return null;
    return (this.spot ??= tableAt(this.home.b, this.h.city.units[this.home.unit]));
  }
  private portrait(p: Person) { return onWall(faceCanvas(faceAt(p, 12 * 3600, true), undefined, true)); }
  private openBook() {
    const { people } = this.h.city;
    const entries = this.convicts().map((e): Entry => {
      const K = people[e.killer];
      return { n: e.n, face: this.portrait(K), victim: people[e.victim].name, killer: K.name, sentence: `${he(K, 'Осуждён', 'Осуждена')}${e.years ? `: ${e.years} ${yearsWord(e.years)}` : ''}. Окружная тюрьма.`, first: e.n === 1, ...(e.order && { rang: `Перед выстрелом ${he(people[e.order.boss], 'звонил', 'звонила')} ${people[e.order.boss].name}.` }) };
    });
    const webs = chains(world().cases).map(({ boss, calls }): Web => {
      const B = people[boss], held = this.convicts().some((e) => e.killer === boss);
      return {
        face: this.portrait(B), name: B.name, rank: chiefOf(this.h.city, B), foot: B.gone === 'dead' ? 'Спросить уже не с кого.' : held ? 'Сидит, но за другое.' : 'Взять пока не на чем.',
        calls: calls.map((e) => ({ n: e.n, face: this.portrait(people[e.killer]), by: byName(people[e.killer]), at: hhmm(e.order.at), before: before(e.order.at, e.order.tk), was: e.order.was })),
      };
    });
    this.book.show(entries, !world().book, webs);
  }

  private morning() {
    const { city } = this.h, e = world().cases.find((x) => x.n === this.k.n - 1)!, K = city.people[e.killer], V = city.people[e.victim], jail = city.buildings.find((b) => b.kind === 'prison');
    const news = world().events.filter((v): v is Extract<typeof v, { k: 'news' }> => v.k === 'news' && v.day > e.day && v.day < city.day).slice(-1).map((v) => v.text);
    const quote = [
      '«Все ответы были у меня на столе ещё до заседания», — сказал прокурор Торн. Он не улыбнулся.',
      '«Защита спорила недолго», — сказал прокурор Торн и посмотрел на часы.',
      '«Вопросов у суда не осталось. У меня тоже», — сказал прокурор Торн.',
    ][e.n % 3 === 1 ? 0 : e.n % 3 === 2 ? 1 : 2];
    const ads = ['Куплю удочку. Научите, какой стороной держать. Спросить Гаса.', 'Продаю удочку, почти новую. Рыба не прилагается. Спросить Гаса.', 'Меняю удочку на шахматы. Спросить Гаса.', 'Ищу партнёра по шахматам. Проигрываю с достоинством. Спросить Гаса.'];
    this.paper.show({
      day: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'][weekday(city.day)], face: faceCanvas(faceAt(K, 12 * 3600, true), undefined, true), under: `${K.name}, ${K.age}. Отбывает срок в окружной тюрьме.`,
      head: `${e.years ? `${e.years} ${yearsWord(e.years)}` : 'Приговор'} за ${e.saved ? 'похищение' : 'убийство'} ${nameIn(V, 'gen')}`,
      lead: [`${K.name} ${he(K, 'признан виновным', 'признана виновной')}. Приговор вынесен окружным судом.`, quote, 'Дело вёл отдел убийств. Полковник Харрис от разговора отказался: занят.'],
      brief: news.length ? news : ['Ночь прошла спокойно.'], ad: ads[(e.n - 1) % ads.length],
    }, jail && e.tier ? () => { this.routeTo(jail.door.x, jail.door.y, `past${e.n}`, { b: jail.id, ...e.tier! }); this.renderBoard(); } : null);
  }

  // ---- what is in reach ----

  /**
   * Everything of the case in reach, for the one choice of what E acts on (aim.ts).
   * `clear`: nothing opaque between him and a point. `shut`: whether the door at a point is shut.
   */
  reach(drawn: { p: Person | null; x: number; y: number }[], clear: (x: number, y: number) => boolean, shut: (x: number, y: number) => boolean): Cand<Target>[] {
    const d = this.h.det;
    const out: Cand<Target>[] = [];
    for (const c of this.k.clues) {
      if (c.b !== d.b || c.f !== d.f || (c.kind === 'patrol' && this.h.now() < this.k.call + 480)) continue;
      // In a bag or gone: there is only the card where it lay.
      if (c.taken || (c.kind === 'body' && this.forensics.wrapped)) continue;
      const dist = Math.hypot(c.x - d.x, c.y - d.y);
      if (dist >= 1.35 || !clear(c.x, c.y)) continue;
      // The lock on the flat's door: shut, or once looked at, E is the door's own again (F still has the look).
      if (c.kind === 'door' && (c.seen || shut(c.x, c.y))) continue;
      const r = c.kind === 'door' ? 0.5 : 0.3;
      out.push({ v: { k: 'clue', c, d: dist }, x: c.x, y: c.y, hw: r, hh: r, bias: c.seen ? 0.15 : 0 });
    }
    if (d.b === this.pros.b && d.f === this.pros.f && !this.ending.prosAway) {
      const { x, y } = this.pros;
      const dist = Math.hypot(x - d.x, y - d.y);
      if (dist < 1.5 && clear(x, y)) out.push({ v: { k: 'pros', d: dist, x, y }, x, y, hw: 0.3, hh: 0.3 });
    }
    const medic = this.medicHere;
    if (medic && !d.half) {
      const { x, y } = medic, dist = Math.hypot(x - d.x, y - d.y);
      if (dist < 1.5 && clear(x, y)) out.push({ v: { k: 'medic', d: dist, x, y }, x, y, hw: 0.3, hh: 0.3, bias: 0.15 });
    }
    const lab = this.expert.at;
    if (lab && lab.b === d.b && lab.f === d.f && !d.half) {
      const { x, y } = lab, dist = Math.hypot(x - d.x, y - d.y);
      if (dist < 1.5 && clear(x, y)) out.push({ v: { k: 'lab', d: dist, x, y }, x, y, hw: 0.3, hh: 0.3, bias: 0.15 });
    }
    const post = this.posts.inReach;
    if (post && !d.half && clear(post.x, post.y)) out.push({ v: { k: 'post', ...post }, x: post.x, y: post.y, hw: 0.3, hh: 0.3, bias: -0.2 });
    const gus = this.mentor?.inReach;
    if (gus && clear(gus.x, gus.y)) out.push({ v: { k: 'gus', ...gus }, x: gus.x, y: gus.y, hw: 0.3, hh: 0.3, bias: this.mentor!.waits ? -0.6 : 0.2 });
    const bye = this.farewell?.reach;
    if (bye && !d.half) out.push({ v: { k: 'bye', ...bye }, x: bye.x, y: bye.y, hw: 0.3, hh: 0.3, bias: -0.6 });
    const book = this.bookAt;
    if (book && book.b === d.b && book.f === d.f && !d.half) {
      const { x, y } = book, dist = Math.hypot(x - d.x, y - d.y);
      if (dist < 1.5 && clear(x, y)) out.push({ v: { k: 'book', d: dist, x, y }, x, y, hw: 0.3, hh: 0.3 });
    }
    for (const a of this.armsIn(d.b, d.f)) {
      const dist = Math.hypot(a.x - d.x, a.y - d.y);
      if (!d.half && dist < 1.5 && this.known.has(a.p.id) && !this.closed && clear(a.x, a.y)) out.push({ v: { k: 'arm', p: a.p, d: dist, x: a.x, y: a.y }, x: a.x, y: a.y, hw: 0.3, hh: 0.3, bias: this.knows(a.p, 'home') ? 0.4 : 0 });
    }
    if (!d.half) for (const s of this.homeHere()) {
      const dist = farFrom(s, d.x, d.y);
      if (s.f === d.f && dist < s.near && clear(s.x, s.y)) out.push({ v: { k: 'look', s, d: dist, x: s.x, y: s.y }, x: s.x, y: s.y, hw: s.hw, hh: s.hh, bias: this.lookedAt.has(s.id) ? 0.15 : 0 });
    }
    const wall = this.fallenAt;
    if (wall && d.b === this.police.id && d.f === 0 && !d.half && d.y > wall.y) {
      const dist = Math.hypot(wall.x - d.x, wall.y - d.y);
      if (dist < 1.6) out.push({ v: { k: 'fallen', d: dist, ...wall }, ...wall, hw: 0.4, hh: 0.2, bias: 0.2 });
    }
    if (d.b === this.police.id && !d.half) {
      const b = this.police;
      for (const p of b.floors[d.f].furn) {
        const use = USES[p.kind];
        if (!use) continue;
        const [x0, y0] = [b.x + p.x, b.y + p.y];
        const dist = Math.hypot(d.x - Math.max(x0, Math.min(x0 + p.w, d.x)), d.y - Math.max(y0, Math.min(y0 + p.h, d.y)));
        const x = x0 + p.w / 2, y = y0 + p.h / 2;
        if (dist < 1.2 && this.facesUse(p)) out.push({ v: { k: 'use', use, d: dist, x, y, p }, x, y, hw: p.w / 2, hh: p.h / 2 });
      }
    }
    // Through the bars of a cell he can be spoken to from the tier, a step further off.
    const B = d.b >= 0 ? this.h.city.buildings[d.b] : null;
    const inCell = (x: number, y: number) => {
      if (B?.kind !== 'prison') return false;
      const fl = B.floors[d.f];
      const ri = fl.room[(Math.floor(y) - B.y) * B.w + Math.floor(x) - B.x];
      return ri >= 0 && fl.rooms[ri].type === 'cell';
    };
    // The station's custody is all of one kind of room, its corridor too: only from there, and only his own man.
    const custody = (p: Person) => {
      if (p !== this.arrested || B !== this.police || d.half) return false;
      const fl = B.floors[d.f], ri = fl.room[(Math.floor(d.y) - B.y) * B.w + Math.floor(d.x) - B.x];
      return ri >= 0 && fl.rooms[ri].type === 'cells';
    };
    for (const q of drawn) {
      if (!q.p || (q.p === this.k.victim && !this.k.lost) || q.p === this.standoff?.p) continue;
      const dist = Math.hypot(q.x - d.x, q.y - d.y);
      // Across a threshold, or through the bars of a cell, a step further off.
      const answers = !!this.h.inDoorway?.(q.p);
      const barred = custody(q.p), far = answers || barred || inCell(q.x, q.y);
      if (dist >= (barred ? 3.4 : far ? 2.6 : 1.5) || (!far && !clear(q.x, q.y))) continue;
      // Whoever came to his knock is whom he wants, not the door the man stands in.
      out.push({ v: { k: 'person', p: q.p, d: dist, x: q.x, y: q.y }, x: q.x, y: q.y, hw: 0.3, hh: 0.3, bias: answers ? -1.2 : barred ? -1 : 0 });
    }
    // One he has put away, from before his bars: wherever in the cell he is, on his cot too, and before whoever walks by.
    if (B?.kind === 'prison' && !d.half) for (const e of this.convicts()) {
      const p = this.h.city.people[e.killer], w = atBars(d, B, e.tier) ? locate(this.h.city, p, this.h.now()) : null;
      if (w?.b === B.id && w.f === d.f && inCell(w.x, w.y) && Math.abs(w.x - d.x) < 2.5) out.push({ v: { k: 'person', p, d: 1.2, x: w.x, y: w.y }, x: d.x, y: d.y + Math.sign(w.y - d.y) * 1.2, hw: 0.3, hh: 0.3, bias: -1.2 });
    }
    return out;
  }
  /** The look at the lock, for the menu of the door it is on. */
  lockMenu(d: { b: number; f: number; gx: number; gy: number }): MenuItem[] {
    const c = this.k.clues.find((q) => q.kind === 'door' && q.b === d.b && q.f === d.f && Math.floor(q.x) === d.gx && Math.floor(q.y) === d.gy);
    return c ? [{ text: 'Осмотреть замок', ok: true, run: () => this.examine(c) }] : [];
  }

  /** Whether he stands before the piece in its own room: not behind a wall or over the partition. */
  private facesUse(p: Furn): boolean {
    const d = this.h.det, b = this.police, y = b.y + p.y, room = b.floors[d.f].room;
    if (room[(Math.floor(d.y) - b.y) * b.w + Math.floor(d.x) - b.x] !== room[p.y * b.w + p.x]) return false;
    return p.side === 'N' ? d.y > y + p.h - 0.3 : d.y < y + 0.3;
  }
  private use(t: Target & { k: 'use' }) {
    if (t.use === 'evidence') { this.property(); return; }
    if (t.use === 'desk') this.h.sit?.(this.police.x + t.p.x + 1, this.police.y + t.p.y + (t.p.side === 'N' ? 1 : -1), 0, t.p.side === 'N' ? -1 : 1);
    this.toggleBoard(true);
  }
  /** What E does with it, in a word. */
  eText(t: Target): string {
    if (t.k === 'use') return t.use === 'desk' ? 'Сесть за свой стол' : t.use === 'board' ? 'Доска расследования' : 'Посмотреть улики';
    if (t.k === 'bye') return 'Попрощаться';
    if (t.k === 'book') return 'Открыть блокнот';
    return t.k === 'clue' || t.k === 'arm' || t.k === 'look' ? 'Осмотреть' : t.k === 'fallen' ? 'Посмотреть' : 'Поговорить';
  }

  /** The plate over it: what it is, as far as he can tell, and what E does. */
  signOf(t: Target): { name: string; act: string; done?: boolean } {
    if (t.k === 'use') return t.use === 'desk' ? { name: 'Ваш стол', act: 'сесть' } : t.use === 'board' ? { name: 'Доска расследования', act: 'открыть' } : { name: 'Хранилище улик', act: 'посмотреть' };
    if (t.k === 'arm') { const done = this.knows(t.p, 'home'); return { name: this.armOf(t.p).includes('кобура') ? 'Кобура' : 'Коробка', act: done ? 'осмотрено' : 'осмотреть', done }; }
    if (t.k === 'look') { const done = this.lookedAt.has(t.s.id); return { name: SURFACES[t.s.surf].name, act: done ? 'осмотрено' : 'осмотреть', done }; }
    if (t.k === 'fallen') return { name: 'Фотографии на стене', act: 'посмотреть' };
    if (t.k === 'pros' || t.k === 'gus' || t.k === 'medic' || t.k === 'lab') return { name: CAST[t.k].name, act: 'поговорить' };
    if (t.k === 'post') return { name: 'Патрульный', act: 'поговорить' };
    if (t.k === 'bye') return { name: CAST.gus.name, act: 'попрощаться' };
    if (t.k === 'book') return { name: 'Блокнот Гаса', act: 'открыть' };
    if (t.k === 'person') {
      const term = this.convicts().find((e) => e.killer === t.p.id)?.years;
      return { name: this.introduced(t.p) ? `${t.p.name}${term ? `, ${term} ${yearsWord(term)}` : ''}` : he(t.p, 'Незнакомец', 'Незнакомка'), act: 'поговорить' };
    }
    const c = t.c;
    if (c.kind === 'patrol') return { name: 'Патрульный', act: 'выслушать доклад' };
    return { name: c.kind === 'body' ? 'Тело' : cap(c.name), act: c.seen ? 'осмотрено' : 'осмотреть', done: c.seen };
  }

  /** What F has for it that E has not and the case cannot do without, at the moment it is wanted: taught once each. */
  moreOf(t: Target): { id: string; text: string } | null {
    if (t.k !== 'person' || !this.introduced(t.p) || this.closed || this.ruling.missing) return null;
    if (this.arrested === t.p) return !this.sampleOf(t.p) ? { id: 'sample', text: 'Взять образец ДНК' } : this.k.street && !this.notes.some((n) => n.key === `calls:${t.p.id}`) ? { id: 'phone', text: 'Посмотреть телефон' } : null;
    return !this.arrested && !this.takedown.busy && !this.ruling.open && enough(this.groundsOf(t.p)) ? { id: 'arrest', text: 'Задержать' } : null;
  }

  /** E: the plain thing. */
  act(t: Target) {
    if (t.k === 'use') { this.use(t); return; }
    if (t.k === 'person') this.openTalk(t.p);
    else if (t.k === 'pros') this.prosDesk();
    else if (t.k === 'gus') this.mentor?.talk();
    else if (t.k === 'bye') this.farewell?.talk();
    else if (t.k === 'book') this.openBook();
    else if (t.k === 'medic') this.autopsy.talk();
    else if (t.k === 'lab') this.expert.talk();
    else if (t.k === 'post') this.posts.report(t.unit);
    else if (t.k === 'arm') this.lookArm(t.p);
    else if (t.k === 'look') this.lookHome(t.s);
    else if (t.k === 'fallen') this.dlg.show(fallenPages(world().fallen ?? []));
    else this.examine(t.c);
  }

  /** F: everything that can be done with it. */
  menu(t: Target): MenuItem[] {
    if (t.k === 'use') return [{ text: this.eText(t), ok: true, run: () => this.use(t) }, ...this.placeMenu()];
    if (t.k === 'person') {
      const p = t.p;
      const items: MenuItem[] = [{ text: 'Поговорить', ok: true, run: () => this.openTalk(p) }];
      // Only one who has given his name: else the menu itself would say this is the man from the letter.
      if (this.introduced(p) && !this.ruling.missing) {
        if (this.arrested === p) {
          // In custody a swab needs no consent.
          items.push({ text: 'Взять образец ДНК и отпечатки', ok: !this.sampleOf(p) && !this.chase && !this.standoff && !this.struggle, note: this.sampleOf(p) ? 'взят' : undefined, run: () => this.takeSample(p) });
          if (this.k.street) items.push({ text: 'Посмотреть телефон', ok: !this.closed && !this.chase && !this.standoff && !this.struggle, run: () => { const m = phoneOf(this.k, this.h.city, p); this.eyeOn.phone(m, hhmm(this.h.now()), () => this.readCalls(p, m)); } });
          items.push({ text: 'Отпустить', ok: !this.closed && !this.wild, run: () => this.release() });
        }
        else items.push({ text: 'Задержать', ok: !this.arrested && !this.closed && !this.takedown.busy && !this.ruling.open, note: this.ruling.open ? 'сначала решение Харриса' : this.arrested ? 'уже есть задержанный' : this.takedown.busy ? this.takedown.state : undefined, run: () => this.takedown.ask(p) });
      }
      return items;
    }
    if (t.k === 'look') return [{ text: 'Осмотреть', ok: true, run: () => this.act(t) }, ...this.placeMenu()];
    if (t.k === 'arm' || t.k === 'fallen' || t.k === 'bye' || t.k === 'book') return [{ text: this.eText(t), ok: true, run: () => this.act(t) }];
    if (t.k === 'post') return [{ text: 'Поговорить', ok: true, run: () => this.posts.report(t.unit) }];
    if (t.k === 'lab') return [{ text: 'Поговорить', ok: true, run: () => this.expert.talk() }];
    if (t.k === 'medic') return [{ text: 'Поговорить', ok: true, run: () => this.autopsy.talk() }];
    if (t.k === 'gus') return [{ text: 'Поговорить', ok: true, run: () => this.mentor?.talk() }];
    if (t.k === 'pros') return [
      { text: 'Передать дело', ok: !!this.arrested && !this.closed, note: this.closed ? 'дело в суде' : !this.arrested ? 'нет задержанного' : undefined, run: () => this.ending.hand() },
      { text: 'Просить ордер', ok: !this.closed, run: () => this.petition() },
    ];
    const c = t.c;
    const items: MenuItem[] = [{ text: c.kind === 'patrol' ? 'Выслушать доклад' : 'Осмотреть', ok: true, run: () => this.examine(c) }];
    if (c.kind === 'body' && c.seen) {
      const done = this.rolled.has(this.k.victim.id);
      items.push({ text: 'Откатать отпечатки пальцев', ok: !done, note: done ? 'сняты' : undefined, run: () => this.rollVictim() });
    }
    return items;
  }

  /** F with nothing in reach: what the place offers. */
  placeMenu(): MenuItem[] {
    const d = this.h.det;
    const items: MenuItem[] = [];
    if (d.b === this.police.id) {
      items.push({ text: 'Улучшения', ok: true, run: () => this.openShop('office') });
    }
    if ((this.home && d.b === this.home.b.id) || d.b === this.courthouse.id) items.push(...this.ending.waitItems());
    if (this.home && d.b === this.home.b.id) {
      items.push({ text: 'Отдохнуть час', ok: true, run: () => { this.h.advance(3600); this.h.say('Час прошёл.'); } });
      items.push({ text: 'Улучшения', ok: true, run: () => this.openShop('home') });
    }
    return items;
  }

  /** What the department has bought (openShop). */
  skill(s: Skill) { return !!(s === 'doors' ? meta.archive : meta[s]); }
  /** Whoever he follows on the recordings may have passed this street door. */
  wantsFootage(b: Building): boolean { return !this.closed && this.tapes.leads.includes(b.id); }
  /** On a building's street door: its camera's recording. */
  doorMenu(b: Building): MenuItem[] {
    if (this.closed || !this.looked) return [];
    const { tapes } = this;
    if (b === this.k.b && !this.k.moved && !this.k.lost) return [{ text: 'Запись камеры', ok: false, note: this.k.street ? 'хозяин говорит, давно не пишет' : 'разбита', run: () => {} }];
    return [tapes.doors.has(b.id) ? { text: 'Посмотреть запись камеры', ok: true, run: () => tapes.openDoor(b) } : {
      text: 'Забрать запись камеры', ok: true, run: () => {
        if (!tapes.fetch(b)) return;
        if (this.route?.label === `b${b.id}`) this.route = null;
        this.h.say(`Запись у двери: ${b.address}.`, 'news');
        this.renderBoard();
        // On somebody's trail it is looked at here and now.
        if (tapes.goal || !tapes.town) tapes.openDoor(b);
      },
    }];
  }

  // ---- the scene ----

  /**
   * What the victim left about the flat, made once per case: each piece of furniture with something
   * on it becomes a place to look at (a clue of kind 'spot').
   */
  private things() {
    if (this.stuff?.k !== this.k) {
      const k = this.k;
      const t = things(k, this.h.city);
      // Whatever a hand takes hold of is worth a look under the scanner, empty or not.
      k.surfaces.forEach((sf, i) => {
        if (PRINTED.has(sf.kind) && !t.spots.some((x) => x.i === i)) t.spots.push({ surf: sf.kind, i, name: SURFACES[sf.kind].name, items: [], ...(sf.flip ? { flip: true } : {}) });
      });
      this.stuff = { k, t };
      k.clues = k.clues.filter((c) => c.kind !== 'spot');
      t.spots.forEach((sp, i) => {
        const at = k.surfaces[sp.i];
        const lone = sp.surf === 'floor' || sp.surf === 'snow' ? sp.items.find((x) => x.open === 'phone' || x.open === 'wallet') ?? sp.items[0] : null;
        const name = lone ? (k.street ? 'Вещи из карманов' : sp.items.length > 1 ? 'Вещи на полу' : `${lone.name} на полу`) : sp.name;
        k.clues.push({ kind: 'spot', b: k.street ? -1 : k.b.id, f: k.street ? 0 : k.unit.floor, x: at.x, y: at.y, name, seen: false, taken: false, takeable: false, sent: false, spot: i });
      });
      // The face on the ID card is the one on the floor.
      this.eyeOn.face = faceCanvas(faceAt(k.victim, this.h.now()), '#c9d1dc', true);
    }
    return this.stuff.t;
  }

  // ---- a home he was let into (home.ts) ----

  private homes = new Map<number, HomeSpot[]>();
  /** Furniture he has looked at in homes. */
  private lookedAt = new Set<string>();
  private homeOf(unit: number): HomeSpot[] {
    let s = this.homes.get(unit);
    if (!s) { 
      const { k } = this, { city } = this.h, lab = new URLSearchParams(location.search).has('armed');
      s = homeSpots(city, unit, k.victim, spelt(k)).map((x) => ({ ...x, id: `${unit}:${x.id}` }));
      const guns = k.clues.some((c) => c.kind === 'casing') ? city.units[unit].residents.map((id) => city.people[id]).filter((p) => armed(city, p, k.n) || (lab && p === k.killer)) : [];
      hideIn(k, city, unit, s, guns);
      this.homes.set(unit, s);
    }
    return s;
  }
  /** What there is to look at where he stands: only with a warrant for one who lives here, and let in by the patrolman. */
  private homeHere(): HomeSpot[] {
    if (this.closed) return [];
    for (const id of this.warrants) {
      const { home } = this.h.city.people[id];
      if (home !== null && home !== this.k.unit.id && this.posts.lets(home) && this.posts.detIn(home)) return this.homeOf(home);
    }
    return [];
  }
  private clueOf(t: Take) { return this.k.clues.find((c) => c.kind === t.kind && c.pid === t.pid); }
  /** Not there any more: fetched by the technicians, or taken off him when he was taken in. */
  private gone(t: Take) { const c = this.clueOf(t); return !!c && (c.taken || c.wait?.unit === undefined); }
  private nameTake(t: Take) { const p = this.h.city.people[t.pid]; return t.kind === 'coat' ? `${p.coatName}: ${p.name}` : t.kind === 'shoes' ? `ботинки: ${p.name}` : t.kind === 'gun' ? `пистолет: ${p.name}` : t.kind === 'blade' ? `складной нож: ${p.name}` : t.kind === 'loot' ? this.k.loot!.worn.name : t.kind === 'keys' ? `связка ключей: ${p.name}` : t.kind === 'script' ? `образец почерка: ${p.name}` : t.kind === 'sledge' ? `санки: ${p.name}` : t.kind === 'stain' ? `доски с пола: ${p.name}` : `кошелёк с документами ${this.k.lost ? he(this.k.victim, 'пропавшего', 'пропавшей') : he(this.k.victim, 'погибшего', 'погибшей')}`; }
  /** Clothes and shoes only of those the paper names; a weapon and the dead one's things, whoever keeps them. */
  private wanted(t: Take) { return this.warrants.has(t.pid) || (t.kind !== 'coat' && t.kind !== 'shoes'); }
  /** Marked for the technicians, where it lies. False: marked already, or not what the search is for. */
  private mark(t: Take, s: HomeSpot, late = false): boolean {
    if (this.clueOf(t) || !this.wanted(t)) return false;
    this.k.clues.push({ kind: t.kind, b: -1, f: 0, x: 0, y: 0, name: this.nameTake(t), seen: !late, taken: false, takeable: false, sent: false, pid: t.pid, ...(late && { late }), wait: { b: s.b, f: s.f, x: s.x, y: s.y, unit: Number(s.id.split(':')[0]) } });
    return true;
  }
  /** Everything a search of this home is for that has not been marked yet: where it is. */
  private unmarked(unit: number): { t: Take; ev: Ev; s: HomeSpot }[] {
    const soles = this.k.clues.some((c) => c.kind === 'print' || c.kind === 'print2');
    return this.homeOf(unit).flatMap((s) => s.items.flatMap((i) => { const t = i.ev?.take; return t && !this.clueOf(t) && this.wanted(t) && (t.kind !== 'shoes' || soles) ? [{ t, ev: i.ev!, s }] : []; }));
  }
  /** The room to look into (again), as the man at the door puts it; null: nothing has been missed. */
  roomMissed(unit: number): { room: string; again: boolean } | null {
    const all = this.unmarked(unit), first = all.find((x) => !this.lookedAt.has(x.s.id)) ?? all[0];
    if (!first) return null;
    const { s } = first, b = this.h.city.buildings[s.b], fl = b.floors[s.f], at = (q: HomeSpot) => fl.room[Math.floor(q.y - b.y) * b.w + Math.floor(q.x - b.x)], ri = at(s);
    return { room: ROOM[fl.rooms[ri]?.type] ?? 'дальней комнате', again: this.homeOf(unit).some((q) => q.f === s.f && at(q) === ri && this.lookedAt.has(q.id)) };
  }
  /** What is marked in a home and not fetched yet. */
  markedIn(unit: number) { return this.k.clues.filter((c) => c.wait?.unit === unit && !c.taken); }
  /** The home is done with, and the man at its door can go. */
  homeDone(unit: number) { return [...this.warrants].filter((id) => this.h.city.people[id].home === unit).every((id) => this.searched.has(id)) && !this.markedIn(unit).length && !this.forensics.atHome(unit); }
  /** Nothing to be fetched from there: the search ends without the technicians. */
  endSearch(unit: number) { for (const id of this.warrants) if (this.h.city.people[id].home === unit) this.searched.add(id); this.renderBoard(); }

  /** The technicians are in: what the detective has passed by they will find themselves. */
  passedBy(unit: number) { for (const { t, s } of this.unmarked(unit)) this.mark(t, s, true); }
  spotted(c: Clue) {
    const x = this.homeOf(c.wait!.unit!).flatMap((s) => s.items).find((i) => i.ev?.take?.kind === c.kind && i.ev.take.pid === c.pid)?.ev, p = this.h.city.people[c.pid!];
    if (x) this.note('scene', `Жильё: ${p.name}`, `Нашли криминалисты. ${x.text}`, [], c.kind === 'wallet' ? x.key : `late:${c.kind}:${p.id}`, [p]);
  }
  /** They leave a home: the list of what they took. */
  fetched(unit: number) {
    const { city } = this.h, P = city.people, owners = [...this.warrants].map((id) => P[id]).filter((p) => p.home === unit), address = homeAddress(city, city.units[unit]);
    const had = new Set(this.notes.flatMap((n) => (n.key.startsWith(`list:${unit}:`) ? n.key.split(':').slice(3) : [])));
    const got = this.k.clues.map((c, i) => ({ c, i })).filter(({ c, i }) => c.wait?.unit === unit && c.taken && !had.has(String(i)));
    for (const p of owners) this.searched.add(p.id);
    if (got.length) {
      const late = got.filter(({ c }) => c.late).map(({ c }) => c.name), names = got.map(({ c }) => c.name);
      const n = this.note('paper', 'Опись', `Обыск по ордеру, ${address}. Забрали криминалисты: ${names.join(', ')}.`, [], `list:${unit}:${got.length}:${got.map(({ i }) => i).join(':')}`, owners);
      const doc: Doc = { paper: 'a4stamp', title: 'Опись изъятого', meta: [calDate(city.day, 0, true), hhmm(this.h.now())], body: `${address}\nОрдер: ${owners.map((p) => p.name).join(', ')}\n\n${names.map((x, i) => `${i + 1}. ${cap(x)}`).join('\n')}\n\nКопия оставлена по адресу.` };
      if (n) n.doc = doc;
      this.ring(this.dispatcher, `Диспетчер. Криминалисты закончили: ${address}. Забрали вещей: ${got.length}, опись у вас в записях.${late.length ? ` Нашли и то, чего вы не отметили: ${late.join(', ')}. Ответ по этому будет позже.` : ''}`);
    }
    this.renderBoard();
  }

  /** Nothing is taken: what he looks at becomes a note, and what the search is for is marked for the technicians. */
  private lookHome(s: HomeSpot) {
    const P = this.h.city.people, unit = Number(s.id.split(':')[0]), mine = [...this.warrants].map((id) => P[id]).find((p) => p.home === unit);
    this.lookedAt.add(s.id);
    this.eyeOn.home({ ...s, items: s.items.filter((i) => (i.mobile ? i.mobile.pid !== this.arrested?.id : !i.ev?.take || !this.gone(i.ev.take))) }, (ev) => {
      const m = s.items.find((i) => i.ev === ev)?.mobile;
      if (m) { this.readCalls(P[m.pid], m); return; }
      // Out of the wallet: as if it had lain at the scene.
      if (!/^(look|search):/.test(ev.key)) { this.read(ev); return; }
      const t = ev.take, owner = t ? P[t.pid] : ownerOf(ev.key, P) ?? mine, who = owner?.home === unit && (t?.kind === 'wallet' || t?.kind === 'gun' || t?.kind === 'blade' || t?.kind === 'loot' || t?.kind === 'keys' || t?.kind === 'script' || t?.kind === 'sledge' || t?.kind === 'stain' || this.known.has(owner.id)) ? owner : mine;
      // A debt to the dead is a reason, and here it is on paper.
      const owes = ev.key.endsWith(`:owes:${this.k.victim.id}`) && mine && ev.text.includes(mine.name);
      const n = this.note(ev.doc ? 'paper' : 'scene', mine ? `Жильё: ${mine.name}` : ev.title, ev.text, owes ? [{ cat: 'motive', about: mine.id }] : [], ev.key, who ? [who] : []);
      if (n && ev.doc) n.doc = ev.doc;
      const marked = !!t && this.mark(t, s);
      if (n || marked) this.renderBoard();
      const c = t && this.clueOf(t);
      return c?.wait?.unit === unit ? 'Отмечено для криминалистов.' : undefined;
    }, this.things(), hhmm(this.h.now()));
  }
  /** A phone looked through, at home or off one who is held. The chief's call goes into the notebook, whatever comes of this case. */
  private readCalls(p: Person, m: Mobile) {
    const { k } = this, { city } = this.h, o = k.street?.order, his = !!o && (p === k.killer || p.id === o.boss);
    const n = this.note('paper', `Телефон: ${p.name}`, m.ev.text, [], m.ev.key, his ? [p, p === k.killer ? city.people[o!.boss] : k.killer] : [p]);
    const rec = world().cases.find((e) => e.n === k.n), kept = his && rec && !rec.order && keepOrder(k, city);
    if (rec && kept) { rec.order = kept; saveWorld(world()); }
    if (n) this.renderBoard();
  }
  private everyThing = (s: HomeSpot) => s.items.flatMap((i) => [i, ...(i.box?.items ?? [])]).filter((i) => i.torn && i.ev);
  private saveHomes(): HomesSave {
    const torn = [...this.homes.values()].flat().flatMap(this.everyThing);
    return { seen: [...this.lookedAt], solved: torn.filter((i) => i.solved).map((i) => i.ev!.key), scraps: torn.flatMap((i) => { const st = i.solved ? null : this.eyeOn.scraps(i); return st ? [[i.ev!.key, st] as [string, Scraps]] : []; }) };
  }
  private loadHomes(s: HomesSave | undefined) {
    this.homes.clear();
    this.lookedAt = new Set(s?.seen);
    for (const unit of new Set([...(s?.solved ?? []), ...(s?.scraps ?? []).map(([k]) => k)].map((k) => Number(k.split(':')[1])))) for (const i of this.homeOf(unit).flatMap(this.everyThing)) {
      if (s!.solved.includes(i.ev!.key)) i.solved = true;
      const st = s!.scraps.find(([k]) => k === i.ev!.key);
      if (st) this.eyeOn.layScraps(i, st[1]);
    }
  }

  /** A paper with a reason in it still lies about unread. Not those in the computer: it may keep its password. */
  get unread() {
    const about = (tags: Tag[]) => tags.filter((t) => t.cat === 'motive').map((t) => t.about), known = new Set(this.notes.flatMap((n) => about(n.tags)));
    return this.things().spots.some((s) => s.items.some((i) => i.ev && about(i.ev.tags).some((id) => !known.has(id))));
  }

  /** What the case is about is known to him: the body looked at, or whoever is close to the missing one heard out. */
  get looked() { return this.k.lost ? this.search.begun : !!this.k.clues.find((c) => c.kind === 'body')?.seen; }

  /** Whether the dead have a name yet: from the ID in the wallet, or her own page on the computer. */
  identified = false;
  /** Who the victim is: from the papers, from a page of the victim's (`web`, with the work), or from someone who knew (`word`). */
  identify(web: boolean, word?: Person, src?: string) {
    const k = this.k, V = k.victim, first = !this.identified;
    this.identified = true;
    this.meet(V, false, src ?? (word ? `со слов: ${word.name}` : web ? 'страница в соцсети' : 'удостоверение личности'));
    const body = k.clues.find((c) => c.kind === 'body');
    if (body) body.name = V.name;
    const job = cap(V.job ? `${V.job.title}, ${V.job.where}` : V.status);
    if (web) { learnField(world(), V.id, 'work', { text: job, src: 'страница в соцсети', n: k.n }); saveWorld(world()); }
    if (!first) return;
    this.note('scene', 'Личность', `${V.name}, ${V.age}.${web ? ` ${job}.` : ''} ${homeOfVictim(k, this.h.city)}.`, [], 'ident');
    this.trace.named();
    this.renderBanner();
  }

  /** A paper, a file, a letter or a chat read in the close-up: it goes to the board. */
  private read(ev: Ev) {
    if (ev.key.startsWith('ident')) { this.identify(ev.key === 'ident:web'); this.renderBoard(); return; }
    const n = this.note('paper', ev.title, ev.text, ev.tags, ev.key);
    if (n) n.doc = ev.doc;
    this.renderBoard();
  }

  /** A paper on the board, taken up to be read. */
  readAgain(n: Note) { if (n.doc) this.eyeOn.paper(n.doc, n.src); }
  /** The hours of the death as he knows them: roughly till the examiner has told him what the autopsy showed. */
  get win(): [number, number] { return this.autopsy.told === null ? this.k.rough : this.k.win; }
  /** The body, as it looks and how long ago, at a glance (`hour`: with the rough hours). Gone before he looked at it: the examiner shows him at her table. */
  bodyPages(c: Clue, hour = true): Page[] {
    const k = this.k, V = k.victim, { rough } = this.autopsy, medic = this.medic;
    // Who it is comes from the wallet or the computer; the body itself shows only so much.
    const looks = this.identified ? `${V.name}, ${V.age}` : `${he(V, 'Мужчина', 'Женщина')}, на вид около ${Math.round(V.age / 5) * 5}`;
    c.seen = true;
    // He came home to it: in his coat, and robbed.
    const m0 = !!k.moved, bare = k.lost ? ` ${FROZEN(V, this.rescue.late)}${backOf(k, this.h.city)}` : k.loot ? ` ${he(V, 'Он', 'Она')} в пальто, ключи рядом${spelt(k) ? `: только ${he(V, 'вошёл', 'вошла')}` : ''}. Телефона нет. ${k.loot.worn.art === 'watch' ? `На запястье светлая полоса${spelt(k) ? ' от часов' : ''}` : `На пальце светлая полоска${spelt(k) ? ' от кольца' : ''}`}.` : k.staged ? wristOf(k.staged) : m0 ? ` ${NO_BLOOD} ${he(V, 'Он', 'Она')} в домашнем, без пальто и без шапки. Карманы пустые: ни документов, ни ключей, ни телефона.${backOf(k, this.h.city)}` : '';
    // Out in the snow in what is worn at home: nobody walks here so. The tag is all that names anybody.
    const m = k.moved, tag = m ? tagText(this.h.city, m) : '';
    if (m && !this.notes.some((n) => n.key === 'tag')) this.note('scene', 'Бирка прачечной', tag, [], 'tag');
    this.note('scene', 'Тело', `${looks}. ${k.cause}.${bare}${hour && !k.lost ? ` На глаз: смерть наступила ${rough}.` : ''}`, [], 'body');
    return [
      { who: c.taken ? medic : { name: 'Тело', sub: 'осмотр' }, src: 'Тело', text: `${looks}. ${k.cause}.${bare}` },
      ...(hour ? [{ who: c.taken ? medic : { name: 'Тело', sub: 'осмотр' }, src: 'Тело', text: k.lost ? `На глаз не скажу: мороз. ${he(V, 'Лежал', 'Лежала')} здесь с того вечера. Точное время покажет вскрытие.` : c.taken ? `На глаз — ${rough}. Точнее скажу, когда закончу.` : `Тело ещё не остыло. На глаз смерть наступила ${rough}. Точное время покажет вскрытие.` }] : []),
    ];
  }
  examine(c: Clue) {
    const k = this.k;
    const V = k.victim, old = spelt(k);
    c.seen = true;
    // What is found goes to the board as a note, and comes up in the box as it is found.
    const pages: Page[] = [];
    // What is picked up and looked at closely: shown big, in place of the box.
    const shots: ThingShot[] = [];
    // The detective's own eye: the thing's name over what he sees, no face.
    const eye: Speaker = { name: c.kind === 'body' ? 'Тело' : cap(c.name), sub: 'осмотр' };
    const seen = (src: string, text: string, key: string, who: Speaker = eye, tags: Tag[] = [], meet: Person[] = []) => {
      this.note(c.kind === 'papers' || c.kind === 'phone' ? 'paper' : 'scene', src, text, tags, key, meet);
      pages.push({ who, text, src, ids: meet.map((p) => p.id) });
    };
    switch (c.kind) {
      case 'patrol': if (k.lost?.dead) { seen('Патрульный', copSays(k.lost.dead, V, groveOf(this.h.city, k.lost.dead).name, this.rescue.late), 'patrol', this.cop); break; }
        if (k.moved) {
        seen('Патрульный', `Вызов в ${hhmm(k.call)}. Звонил${he(k.caller, '', 'а')} ${k.caller.name}, ${homeAddress(this.h.city, this.h.city.units[k.caller.home!])}: ${he(k.caller, 'шёл', 'шла')} мимо и ${he(k.caller, 'увидел', 'увидела')} под деревом ${he(V, 'мёртвого мужчину', 'мёртвую женщину')}. К телу никто не подходил, кроме меня. Документов нет, кто ${he(V, 'он', 'она')} — неизвестно. От дороги к телу по снегу идёт след, я его обошёл.`, 'patrol', this.cop, [], [k.caller]);
        break;
      }
        if (k.street) {
        seen('Патрульный', `Вызов в ${hhmm(k.call)}. Звонил${he(k.caller, '', 'а')} ${k.caller.name}, ${homeAddress(this.h.city, this.h.city.units[k.caller.home!])}: слышал${he(k.caller, '', 'а')} выстрелы. На тротуаре ${he(V, 'мёртвый мужчина', 'мёртвая женщина')}, рядом стояла ${he(V, 'его', 'её')} компания. Отогнали за ленту. Все здесь были, и никто ничего не видел. Гильзы лежат дальше по тротуару, от них следы. По следам мы не ходили.`, 'patrol', this.cop, [], [k.caller]);
        break;
      }
        if (k.staged) { seen('Патрульный', patrolSays(k, `${k.caller.name}, ${k.house ? homeAddress(this.h.city, this.h.city.units[k.caller.home!]) : this.h.city.units[k.caller.home!].label}`).replace('{t}', hhmm(k.call)), 'patrol', this.cop, [], [k.caller]); break; }
        seen('Патрульный', `Вызов в ${hhmm(k.call)}. Звонил${he(k.caller, '', 'а')} ${k.caller.name}, ${k.house ? `${he(k.caller, 'сосед', 'соседка')}, ${homeAddress(this.h.city, this.h.city.units[k.caller.home!])}` : this.h.city.units[k.caller.home!].label}: слышал${he(k.caller, '', 'а')} ${k.loot ? 'треск, а потом крик' : 'шум'}. ${k.loot ? 'Дверь взломана.' : 'Дверь была не заперта.'} В ${k.house ? 'доме' : 'квартире'} — ${he(V, 'мёртвый мужчина', 'мёртвая женщина')}. Документов при ${he(V, 'нём', 'ней')} нет, кто ${he(V, 'он', 'она')} — неизвестно. Ничего не трогали.`, 'patrol', this.cop, [], [k.caller]);
        break;
      case 'body':
        pages.push(...this.bodyPages(c));
        if (k.moved) this.toSee.push({ art: 'tag', name: 'Бирка прачечной', text: tagText(this.h.city, k.moved), mark: String(k.moved.tag.no) });
        break;
      case 'pegs':
        seen('Что взято', PEGS(V, k.lost?.bare, old), 'pegs');
        break;
      case 'door':
        if (k.lost) { seen('Дверь', DOOR, 'door'); shots.push({ art: 'door', name: 'Дверь', text: DOOR }); break; }
        seen('Дверь', k.loot ? (old ? 'Замок выломан, на косяке свежие щепки. Работали ломиком, быстро. Ключом эту дверь не открывали.' : 'Замок выломан. На косяке свежие щепки и вмятины от ломика.') : k.staged ? doorOf(k.staged) : 'Замок цел, следов взлома нет. Ключ изнутри, в замке.', 'door');
        shots.push({ art: k.loot ? 'doorbroken' : k.staged?.signs.includes('keys') ? 'doorshut' : 'door', name: 'Дверь', text: pages[pages.length - 1].text });
        break;
      case 'weapon': case 'cups': case 'print': case 'print2': case 'casing': case 'torn': case 'washed': case 'block': case 'mess': case 'dust': case 'glass': case 'sled': {
        const e = this.evidence(c);
        seen(e.src, e.text, c.kind);
        shots.push(...e.shots);
        break;
      }
      case 'blood':
        seen('Кровь на полу', `Большая лужа, от неё к двери смазанная полоса.${old ? ' Убили здесь, а потом волокли.' : ''}`, 'blood');
        break;
      case 'spot':
        // Nothing reaches the board until it is picked up and read.
        this.eyeOn.spot(this.things(), c.spot!, hhmm(this.h.now()), (ev) => this.read(ev));
        break;
    }
    this.renderBoard();
    if (shots.length) this.eyeOn.look(shots);
    else if (pages.length) this.dlg.show(pages);
  }


  /** A piece of evidence: what there is to see of it, and its pictures. */
  private evidence(c: Clue): { src: string; text: string; shots: ThingShot[] } {
    const e = this.evidenceOf(c);
    // Under the picture stands what it is, no more: what it means he works out himself. The whole of it is in the notes.
    return { ...e, shots: e.shots.map((s) => ({ ...s, text: s.text.match(/^.*?[.!?](?= [А-ЯЁ]|$)/)?.[0] ?? s.text })) };
  }
  private evidenceOf(c: Clue): { src: string; text: string; shots: ThingShot[] } {
    const name = cap(c.name), { hand } = this.k, old = spelt(this.k);
    /** What it means: said in the cases of old only. */
    const so = (s: string) => (old ? ` ${s}` : '');
    const one = (art: ThingShot['art'], src: string, text: string) => ({ src, text, shots: [{ art, name: src, text }] });
    if (this.k.staged && c.kind === 'weapon') return { src: 'Пистолет', text: PISTOL, shots: [{ art: 'pistol', name: 'Пистолет', text: PISTOL, on: 'floor' }] };
    if (c.kind === 'weapon') {
      const id = hand.weapon as 'knife' | 'statue' | 'hammer' | 'bottle' | 'cord', by = `${name} ${this.k.moved ? 'на полу' : 'у тела'}${id === 'cord' ? '' : ', в крови'}.`;
      return {
        src: name, text: old ? `${by} Вещь из этой же квартиры: ${WEAPON[id].from}.` : `${by} ${WEAPON[id].gap}`,
        // Shown, not told: the block on the kitchen counter with a slot empty.
        shots: [{ art: id, name, text: by }, ...(id === 'knife' ? [{ art: 'knifeblock' as const, name: 'Подставка для ножей', text: 'На кухне.' }] : [])],
      };
    }
    if (c.kind === 'gun') return one('pistol', 'Пистолет', `${name}. Девятый калибр${old ? ', как и гильза с места. Тот ли это пистолет, скажет баллистика' : '. Сравнить его можно в баллистике'}.`);
    if (c.kind === 'blade') return one('blade', 'Складной нож', `${name}. Клинок узкий, у острия зазубрина. Вымыт, но лаборатория посмотрит под рукояткой.`);
    if (this.k.street && c.kind === 'casing') return one('casings', 'Гильзы', `Три гильзы на снегу, девятый калибр. До тела шагов пять${old ? ': стреляли отсюда' : ''}. Пистолета рядом нет.`);
    if (this.k.street && c.kind === 'print') return one('tracks', 'Следы на снегу', `Следы ботинок от гильз. Носок вдавлен глубже пятки, шаг широкий${old ? ': бежали' : ''}. ${trackWay(this.h.city, this.k.street)}`);
    if (c.kind === 'sledge') return one(sledgeAt(this.k, this.h.city, this.h.city.people[c.pid!].home!)?.his ? 'runnernick' : 'runner', 'Полоз санок', `${name}.`);
    if (c.kind === 'sled') return one('runners', 'Следы санок', `Две ровные борозды, между ними следы ботинок. Сюда борозды глубокие, обратно едва видны. ${sledWay(this.h.city, this.k.moved!)}`);
    if (c.kind === 'glass') return one('glass', 'Разбитая витрина', `В витрине дыра от пули, осколки на снегу.${so('Стреляли трижды и второпях: одна пуля ушла мимо.')}`);
    if (c.kind === 'casing') return one('casing', 'Гильза', 'Гильза на полу, ещё пахнет порохом. Пистолета рядом нет.');
    if (c.kind === 'torn') return one(hand.torn!, name, `${TORN[hand.torn!].what}. ${this.k.moved ? 'Лежит на полу, рядом с кровью' : 'Лежит у тела'}. На одежде ${he(this.k.victim, 'погибшего', 'погибшей')} всё на месте.`);
    if (c.kind === 'washed') return one('washed', 'Сушилка', 'В сушилке чашка, ещё мокрая. Вся остальная посуда сухая.' + (this.k.staged ? '' : so('Кто-то вымыл за собой перед уходом.')));
    if (c.kind === 'block') return one('blockfull', 'Подставка для ножей', `Все ножи на месте.${so('Гость пришёл со своим.')}`);
    if (c.kind === 'mess') return one('drawer', 'Вывернутый ящик', 'Ящик выброшен на пол вместе со всем, что в нём было. Футляр от украшений раскрыт.' + so('Искали быстро и только ценное.'));
    if (c.kind === 'dust') return one('dust', 'След в пыли', 'В пыли чистый прямоугольник, примерно 30 на 15 см.' + so('Здесь годами что-то стояло, а забрали сегодня.'));
    if (c.kind === 'cups') { const text = `Две чашки на столе. Из обеих пили${old ? ' — был гость' : ''}.`; return { src: 'Чашки', text, shots: [{ art: 'cups', name: 'Чашки', text }] }; }
    if (c.kind === 'print2') { const text = this.k.hand.print ? `Рядом ещё один мокрый след, тоже носком внутрь. Рисунок подошвы другой${old ? ': у порога стояли двое' : ''}.` : 'У порога мокрый след ботинка, носком внутрь.'; return { src: name, text, shots: [{ art: 'print', name, text }] }; }
    const into = `У порога — мокрый след ботинка, носком в ${this.k.house ? 'дом' : 'квартиру'}.`, by = shoeSize(this.k.killer) - shoeSize(this.k.victim);
    const text = old ? `${into} Обуви такого размера в прихожей нет.${this.k.hand.guest === 'print' ? ' За стол гостя не звали.' : ''}` : `${into} ${by ? `Он ${by > 0 ? 'больше' : 'меньше'} обуви, что стоит в прихожей.` : 'Он такой же длины, как обувь в прихожей.'}`;
    return { src: 'След ботинка', text, shots: [{ art: 'print', name: 'След ботинка', text }] };
  }

  // ---- what the technicians do to the case (forensics.ts) ----

  /** The number on the card by a piece of evidence, in the order they were found; 0 — none stands there. */
  cardNo(c: Clue): number {
    if (!c.takeable || !c.seen) return 0;
    const id = (x: Clue) => this.notes.find((n) => n.key === x.kind)?.id ?? 0, mine = id(c);
    return 1 + this.k.clues.filter((x) => x !== c && (!this.k.moved || (x.b < 0) === (c.b < 0)) && x.takeable && x.seen && id(x) < mine).length;
  }
  /** Someone rings: heard once he is free to listen. */
  ring(who: Speaker, text: string) { this.calls.push({ who, text }); }
  /** They found what he had passed by: on the board as if he had seen it. */
  found(c: Clue) {
    c.seen = true;
    const e = this.evidence(c);
    this.note('scene', e.src, `Нашли криминалисты. ${e.text}`, [], c.kind);
  }
  /** The scene is cleared: whatever prints he has not read himself go to the laboratory too, and are read last. */
  cleared() {
    if (this.k.clues.some((c) => c.kind === 'prints') || this.latents().every((l) => l.lifted)) return;
    this.k.clues.push({ kind: 'prints', b: -1, f: 0, x: 0, y: 0, name: 'отпечатки с места', seen: true, taken: true, takeable: false, sent: false, late: true });
  }
  /** The body is at the station: her fingers are rolled there, if he has not done it. */
  bodyIn() { this.roll(this.k.victim, false); }
  toLab(list: Clue[], t: number) {
    for (const c of list) {
      c.sent = true;
      this.lab.push({ c, ready: t + LAB_MIN[meta.lab] * 60 + (c.late ? LATE : 0) });
    }
  }
  /** A save from when he carried it all himself: what is in his bag goes to the laboratory; with all of it taken, the body is gone too. */
  private emptyBag() {
    this.toLab(this.k.clues.filter((c) => c.taken && !c.sent), this.h.now());
    if (this.k.clues.every((c) => !c.takeable || c.taken)) this.k.clues.find((c) => c.kind === 'body')!.taken = true;
  }
  /** The prints he has not read himself, read in the laboratory (`view`: only those on one thing). */
  private liftRest(view?: string): { text: string; tags: Tag[] } {
    const found: string[] = [];
    this.latents().forEach((l, i) => {
      if (l.lifted || (view && l.view !== view)) return;
      l.lifted = true;
      if (l.pid !== null) l.label = this.letterOf(l.pid);
      const text = `${cap(l.where)}: ${l.pid === null ? 'след ткани, рука в перчатке' : `узор ${l.label}`}.`;
      if (view) this.note('scene', 'Отпечатки', text, [], `fp:${i}`); else if (!found.includes(text)) found.push(text);
    });
    return { text: `Отпечатки с места. ${found.join(' ') || 'Ничего нового.'}`, tags: [] };
  }
  /** New traces are in: whatever had been compared before them is compared once more, on the same line of the board. */
  private compareAgain() {
    for (const c of this.k.clues) {
      if (c.pid === undefined) continue;
      const n = this.notes.find((x) => x.key === `lab:${c.kind}:${c.pid}`), r = n && this.compare(c);
      if (!n || !r || r.text === n.text) continue;
      c.lab = r;
      Object.assign(n, r);
      this.calls.push({ who: this.labMan, text: `Сверили заново, с новыми следами. ${r.text}`, ids: [c.pid] });
    }
  }
  /** Left where it was taken, for the technicians; in custody it is a floor away from the laboratory already. */
  private leave(kind: ClueKind, name: string, p: Person) {
    const { det } = this.h, held = this.arrested === p;
    const c: Clue = { kind, b: -1, f: 0, x: 0, y: 0, name, seen: true, taken: held, takeable: false, sent: false, pid: p.id };
    if (!held) c.wait = { b: det.b, f: Math.max(0, det.f), x: det.x, y: det.y };
    this.k.clues.push(c);
    if (kind === 'gun' || kind === 'blade') this.toSee.push(...this.evidence(c).shots);
    if (held) this.toLab([c], this.h.now());
  }
  /** The buyer lays it all on the table: for the technicians, and to be looked at. */
  leaveGoods(p: Person, name: string) {
    this.leave('sold', name, p);
    const l = this.k.loot!;
    this.toSee.push({ art: l.device.art, name: cap(l.device.name), text: `${cap(l.device.name)}, № ${l.device.no}.` }, { art: 'speaker', name: cap(l.shelf.name), text: `${cap(l.shelf.name)}, № ${l.shelf.no}.` });
  }
  /** The property counter: what the case has there, to be looked at once more. */
  private property() {
    const kept = this.k.clues.filter((c) => c.sent && (c.takeable || c.kind === 'coat' || c.kind === 'shoes' || c.kind === 'gun' || c.kind === 'blade' || c.kind === 'wallet' || c.kind === 'loot' || c.kind === 'sold' || c.kind === 'keys' || c.kind === 'script' || c.kind === 'sledge' || c.kind === 'stain'));
    if (!kept.length) { this.h.say('По этому делу здесь пока ничего нет.', 'no'); return; }
    this.dlg.choose(null, 'Хранилище улик. Что показать?', kept.map((c) => ({
      text: cap(c.name), mark: { text: this.forensics.stateOf(c), cls: 'dim' as const },
      run: () => {
        const said = this.notes.find((n) => n.key === (c.pid === undefined ? `lab:${c.kind}` : `lab:${c.kind}:${c.pid}`))?.text ?? 'Лаборатория ещё не закончила.';
        if (!c.takeable && c.kind !== 'gun' && c.kind !== 'blade' && c.kind !== 'sledge') { this.dlg.show([{ who: null, text: said }], () => this.property()); return; }
        this.dlg.close();
        this.eyeOn.look(this.evidence(c).shots.slice(0, 1).map((x) => ({ ...x, text: said })));
      },
    })), () => this.dlg.close(), 'Уйти');
  }

  // ---- the fingerprint scanner ----

  /** The flat's latent prints, made once per case. */
  private latents(): Latent[] {
    if (this.fp?.k !== this.k) { this.fp = { k: this.k, l: latents(this.k, this.h.city) }; this.letters.clear(); this.rolled.clear(); }
    return this.fp.l;
  }
  /** A print held under the scanner in a close-up until read: its pattern's letter, and a line on the board. */
  private lift(l: Latent) {
    l.lifted = true;
    this.h.advance(90);
    const i = this.latents().indexOf(l);
    let text: string;
    if (l.pid === null) text = `${cap(l.where)}: след ткани — рука в перчатке. Узора нет.`;
    else {
      const L = this.letterOf(l.pid);
      l.label = L;
      text = `${cap(l.where)}: узор ${L}.`;
    }
    this.note('scene', 'Отпечатки', text, [], `fp:${i}`);
    this.renderBoard();
  }
  /** Whose fingers have been rolled: theirs is known, and the pattern's letter on their card. */
  rolled = new Set<number>();
  /** A pattern's letter for a person: the same whether his print was first lifted at the scene or rolled. */
  private letterOf(pid: number) {
    let L = this.letters.get(pid);
    if (!L) { L = 'ABCDEFHKLMNOPRSTUY'[this.letters.size] ?? '?'; this.letters.set(pid, L); }
    return L;
  }
  /** Ink and a card: his fingers rolled, his pattern's letter on the board. */
  private roll(p: Person, mine = true) {
    this.latents();
    const L = this.letterOf(p.id);
    if (this.rolled.has(p.id)) return L;
    this.rolled.add(p.id);
    if (mine) this.h.advance(60);
    const V = this.k.victim;
    const name = p === V && !this.identified ? he(V, 'погибшего', 'погибшей') : p.name;
    this.note('scene', 'Дактокарта', `Отпечатки пальцев: ${name} — узор ${L}.`, [], `roll:${p.id}`, p === V ? [] : [p]);
    return L;
  }
  private rollVictim() {
    const V = this.k.victim;
    const L = this.roll(V);
    this.h.say(`Отпечатки погибше${he(V, 'го', 'й')} сняты: узор ${L}.`, 'news');
    this.renderBoard();
  }
  /** A person's card as the board shows it: his fingers, the letter, where that pattern was lifted. */
  printCard(id: number): { letter: string; fingers: string[]; found: string[] } | null {
    if (!this.rolled.has(id)) return null;
    const found = [...new Set(this.latents().filter((l) => l.lifted && l.pid === id).map((l) => l.where))];
    return { letter: this.letters.get(id)!, fingers: fingersOf(id), found };
  }

  // ---- samples ----

  /** The DNA traces from the scene the lab can compare a sample with. */
  private dnaTraces() { return this.k.clues.filter((c) => (c.kind === 'nails' || c.kind === 'cups') && c.taken); }
  /** Prints lifted from the scene that carry a pattern (all but a glove's). */
  private liftedReadable() { return this.latents().filter((l) => l.lifted && l.pid !== null); }
  /** Anything a person's sample can be compared with: a DNA trace, or a print. */
  private hasTraces() { return this.gotPistol || (!!this.k.street && this.k.clues.some((c) => c.kind === 'casing' && c.taken)) || this.dnaTraces().length > 0 || this.liftedReadable().length > 0; }
  /** The pistol of a killing laid out as a suicide is in the laboratory's hands, with the finger on its round. */
  private get gotPistol() { return !!this.k.staged && this.k.clues.some((c) => c.kind === 'weapon' && c.taken); }
  sampleOf(p: Person) { return this.k.clues.find((c) => c.kind === 'sample' && c.pid === p.id) ?? null; }
  /** A swab taken from him, sealed and left for the technicians. */
  private takeSample(p: Person) {
    if (this.sampleOf(p)) return;
    this.leave('sample', `образец ДНК и отпечатки: ${p.name}`, p);
    const L = this.roll(p);
    this.h.say(`Образец ДНК и отпечатки: ${p.name}, узор ${L}. ${this.arrested === p ? 'Уже в лаборатории' : 'Ждёт криминалистов'}.`, 'news');
    this.renderBoard();
  }
  /** The lab's word on a sample: it matches a trace from the scene, or it does not. Only a match is proof. */
  private compare(c: Clue): { text: string; tags: Tag[] } {
    const p = this.h.city.people[c.pid!];
    const K = this.k.killer;
    if (c.kind === 'coat') {
      const what = `${cap(p.coatName)}, ${p.name}`;
      const { hand, clues } = this.k, got = (kind: ClueKind) => clues.some((x) => x.kind === kind && x.taken);
      if (!hand.fibres && !hand.torn) return { text: `${what}: сравнить не с чем, чужих волокон на месте не нашли.`, tags: [] };
      if (!got('weapon') && !got('torn')) return { text: `${what}: сравнить не с чем — улики ещё на месте.`, tags: [] };
      const off = got('torn') ? ` ${cap(TORN[hand.torn!].gone)}: место свежее, ${TORN[hand.torn!].name} подходит точно.` : '', where = got('weapon') ? 'с орудия' : 'с места';
      const blood = got('weapon') && hand.weapon !== 'cord' ? ` На рукаве — замытое пятно, кровь ${he(this.k.victim, 'погибшего', 'погибшей')}.` : '';
      return p === K
        ? { text: `${what}: волокна ${where} идентичны — ${FIBRES[clothOf(p)].of}, тот же состав, тот же краситель.${off}${blood}`, tags: [{ cat: 'phys', about: p.id }] }
        : { text: `${what}: волокна ${where} не совпадают — ${clothOf(p) !== clothOf(K) ? 'другая ткань' : fibreColour(p) !== fibreColour(K) ? 'ткань похожа, краситель другой' : 'ткань и цвет похожи, но состав красителя другой'}.`, tags: [] };
    }
    if (c.kind === 'keys') return { text: `Связка ключей, изъята дома: ${p.name}. Один подходит к двери ${he(this.k.victim, 'погибшего', 'погибшей')}, замок закрывали им. На брелоке пальцы ${he(this.k.victim, 'погибшего', 'погибшей')} и ${he(p, 'хозяина', 'хозяйки')} жилья.`, tags: [{ cat: 'phys', about: p.id }, { cat: 'opp', about: p.id }] };
    if (c.kind === 'sledge') { const r = matchSays(this.k, this.h.city, p, this.k.clues.some((x) => x.kind === 'sled' && x.taken)); return { text: r.text, tags: r.his ? [{ cat: 'phys', about: p.id }, { cat: 'opp', about: p.id }] : [] }; }
    if (c.kind === 'stain' && c.pid === undefined) return { text: emptySays(this.k.victim), tags: [] };
    if (c.kind === 'stain') return { text: stainSays(this.k.victim, p), tags: [{ cat: 'phys', about: p.id }, { cat: 'opp', about: p.id }] };
    if (c.kind === 'wallet' && this.k.lost) return { text: `Кошелёк, взят дома: ${p.name}. Документы на имя: ${this.k.victim.name}. На карте пальцы ${he(p, 'хозяина', 'хозяйки')} жилья: ${he(p, 'он держал', 'она держала')} её в руках. По этой карте сняли деньги в ${hhmm(this.k.lost.atm)}.`, tags: [{ cat: 'opp', about: p.id }, ...(this.k.lost.held ? [{ cat: 'phys' as const, about: p.id }] : [])] };
    if (c.kind === 'script') return { text: scriptSays(this.k, p), tags: p === K && this.k.staged!.signs.includes('script') ? [{ cat: 'phys', about: p.id }] : [] };
    if (c.kind === 'sold') return { text: this.missing.compareSold(), tags: [] };
    // Off her own hand that night: it says what he came for, and that he was there.
    if (c.kind === 'loot') return { text: `${cap(this.k.loot!.worn.name)}, ${this.k.loot!.worn.art === 'watch' ? 'изъяты' : 'изъято'} дома: ${p.name}. На обороте кожа и пот ${he(this.k.victim, 'погибшего', 'погибшей')}, ДНК та же. Вещь ${he(this.k.victim, 'его', 'её')}, и сняли её в ту ночь.`, tags: [{ cat: 'motive', about: p.id }, { cat: 'opp', about: p.id }] };
    if (c.kind === 'wallet') return { text: `Кошелёк ${he(this.k.victim, 'погибшего', 'погибшей')}, ${p.name}: пальцы ${he(this.k.victim, 'погибшего', 'погибшей')} и ${he(p, 'хозяина', 'хозяйки')} жилья. Крови нет.`, tags: [] };
    if (c.kind === 'blade') return { text: `Складной нож, ${p.name}: вымыт, но под рукояткой осталась кровь ${he(this.k.victim, 'погибшего', 'погибшей')}. Клинок с зазубриной подходит к ране.`, tags: [{ cat: 'phys', about: p.id }] };
    if (c.kind === 'gun') {
      if (!this.k.clues.some((x) => x.kind === 'casing' && x.taken)) return { text: `Баллистика. Пистолет, ${p.name}: сравнить не с чем, гильза ещё на месте.`, tags: [] };
      return p === K ? { text: `Баллистика. Пистолет, ${p.name}: след бойка тот же, что на гильзе с места. Стреляли из него.`, tags: [{ cat: 'phys', about: p.id }] }
        : { text: `Баллистика. Пистолет, ${p.name}: гильза с места не от него.`, tags: [] };
    }
    if (c.kind === 'shoes') {
      const other = this.k.clues.find((x) => x.kind === 'print2' && x.taken);
      // He was there; that is not to say he killed.
      if (other && this.k.secrets?.some((s) => s.kind === 'found' && s.p === p)) return { text: `Ботинки, ${p.name}: ${this.k.hand.print ? 'второй след' : 'след'} у порога от них. Тот же размер, тот же рисунок.`, tags: [{ cat: 'opp', about: p.id }] };
      if (!this.k.clues.some((x) => x.kind === 'print' || x.kind === 'print2')) return { text: `Ботинки, ${p.name}: сравнить не с чем, следов обуви на месте не было.`, tags: [] };
      if (!other && !this.k.clues.some((x) => x.kind === 'print' && x.taken)) return { text: `Ботинки, ${p.name}: сравнить не с чем — след ${this.k.street ? 'на снегу' : 'у порога'} ещё не снят.`, tags: [] };
      return p === K
        ? { text: `Ботинки, ${p.name}: ${this.k.street ? 'следы на снегу от них' : 'след у порога оставлен левым ботинком'} — тот же размер, протектор «ёлочкой», тот же износ пятки.`, tags: [{ cat: 'phys', about: p.id }] }
        : { text: `Ботинки, ${p.name}: со следом ${this.k.street ? 'на снегу' : 'у порога'} не совпадают.`, tags: [] };
    }
    const parts: string[] = [];
    let proof = false;
    const where = this.dnaTraces().map((t) => (t.kind === 'nails' ? `с ДНК из-под ногтей ${he(this.k.victim, 'погибшего', 'погибшей')}` : 'с ДНК со второй чашки'));
    if (where.length) {
      const with_ = where.join(' и ');
      if (p === K) { parts.push(`ДНК совпадает ${with_}. Вероятность случайного совпадения — меньше одной на миллиард.`); proof = true; }
      else parts.push(`ДНК не совпадает ${with_}.`);
    } else if (!this.k.street) parts.push(NO_DNA);
    if (this.k.street) {
      const got = this.k.clues.some((x) => x.kind === 'casing' && x.taken);
      parts.push(got ? fingerSays(this.k, p) : 'Гильзы ещё на месте, отпечатки сравнить не с чем.');
      return { text: `${p.name}: ${parts.join(' ')}`, tags: got && p === K ? [{ cat: 'phys', about: p.id }] : [] };
    }
    if (this.gotPistol) { parts.push(roundSays(this.k, p)); if (p === K) proof = true; }
    // Prints say who touched it, never when: a match is a fact, what it means is the detective's.
    const read = this.liftedReadable();
    if (read.length) {
      const mine = read.filter((l) => l.pid === p.id);
      if (mine.length) {
        parts.push(`Отпечатки пальцев совпадают с узором ${this.letters.get(p.id)}: ${[...new Set(mine.map((l) => l.where))].join(', ')}.`);
        if (p === K) proof = true;
      } else parts.push(`С узорами с места (${[...new Set(read.map((l) => this.letters.get(l.pid!)))].join(', ')}) отпечатки не совпадают.`);
    }
    if (!proof && !where.length && !read.some((l) => l.pid === p.id)) parts.push('Это ещё не алиби: следов могли и не оставить.');
    return { text: `${p.name}: ${parts.join(' ')}`, tags: proof ? [{ cat: 'phys', about: p.id }] : [] };
  }

  // ---- the warrant ----

  /** At the prosecutor's desk: hand over the case, or ask to search someone's home. */
  private prosDesk() {
    if (this.closed) { this.ending.hand(); return; }
    const ch: Choice[] = [{ text: 'Мне нужен ордер', run: () => this.petition() }];
    if (this.arrested) ch.unshift({ text: 'Передать дело', run: () => this.ending.hand() });
    this.dlg.choose(this.prosecutor, 'Слушаю.', ch, () => this.dlg.close());
  }
  /** What a petition rests on, as the prosecutor counts it: a reason, a chance to, a refused swab. */
  grounds(p: Person): string[] {
    // Only notes that name him: a description or a face on a tape is not a name the prosecutor can sign.
    const has = (cat: Cat) => this.notes.some((n) => n.who?.includes(p.id) && n.tags.some((t) => t.cat === cat && t.about === p.id));
    const out: string[] = [];
    // A war between two gangs is everybody's reason: it points at nobody.
    if (this.k.street ? this.notes.some((n) => n.key === 'lab:casing' && n.who?.includes(p.id)) : false) out.push('неполный отпечаток на гильзе');
    if (has('motive') && !this.k.street) out.push(this.k.loot && p === this.k.killer ? 'краденое сбыто скупщику' : 'мотив');
    if (this.missing.proven && p === this.k.killer) out.push('вещи опознаны');
    if (this.k.loot && stole(this.h.city, p)) out.push('уже попадался на краже');
    if (has('opp')) out.push('был рядом в то время');
    if (this.refused.has(p.id)) out.push('отказ сдать образец');
    return out;
  }
  private petition() {
    if (this.rescue.captive) { this.rescue.petition(); return; }
    if (this.ruling.missing) { this.dlg.show([{ who: this.prosecutor, text: 'Ордер? Человек ушёл из дома, и только. Пока Харрис не скажет, что это убийство, я ничего не подпишу.' }]); return; }
    if (this.ruling.open) { this.dlg.show([{ who: this.prosecutor, text: 'Ордер? Мне передали, что человек застрелился сам. Решите с Харрисом, что это было, тогда приходите.' }]); return; }
    const who = [...this.known].map((id) => this.h.city.people[id]).filter((p) => p !== this.k.victim && p.home !== null && p.home !== this.k.unit.id && !this.warrants.has(p.id));
    if (!who.length) { this.dlg.show([{ who: this.prosecutor, text: 'На кого? Мне нужно имя.' }]); return; }
    this.dlg.choose(this.prosecutor, 'На кого ордер?', who.map((p) => ({ text: p.name, run: () => {
      const g = this.grounds(p);
      // One reason is not enough: half the town has no alibi, and a grudge is not a crime.
      const { match } = this.groundsOf(p);
      if (match) g.push('совпадение в лаборатории');
      if (g.length >= 2 || match) {
        this.warrants.add(p.id);
        this.note('paper', 'Прокурор', `Ордер на обыск жилья и задержание: ${p.name}. Основания: ${g.join(', ')}.`, [], `warrant:${p.id}`, [p]);
        this.dlg.show([{ who: this.prosecutor, text: `${cap(g.join(', '))}. Достаточно. Подписываю обыск жилья: ${p.name}. Изымайте ${this.sought}. Дойдёт до задержания, эта же бумага пустит вас через порог.` }, { who: this.dispatcher, text: `Диспетчер. Патруль выехал, адрес: ${homeAddress(this.h.city, this.h.city.units[p.home!])}. Встанут у двери и никого не впустят до вас.` }]);
        this.posts.send(p);
      } else {
        const lack = g.length ? `Есть только одно: ${g[0]}.` : 'У вас на этого человека ничего нет.';
        this.dlg.show([{ who: this.prosecutor, text: `${lack} ${this.k.street ? 'Вражда? Она у всей банды, а ордер на всю банду я не подпишу. Нужно хотя бы два основания на одного человека: отпечаток на гильзе, что был рядом' : 'Нужно хотя бы два основания: мотив, что был рядом'} в то время, отказ сдать образец${this.k.loot ? ', старая кража, опознанная вещь' : ''}. Без них суд ордер не примет.` }]);
      }
      this.renderBoard();
    } })), () => this.dlg.close(), 'Назад');
  }
  /** What a search is for: of what he killed with, only what is known to be missing. */
  get sought() { return `${this.soughtBy}${this.k.loot ? `, ${this.missing.list.some((r) => r.id === 'worn') ? this.k.loot.worn.name : 'краденое'}` : ''}`; }
  private get soughtBy() {
    const seen = (kind: ClueKind) => this.k.clues.some((c) => c.kind === kind && c.seen), { way } = this.k.hand;
    if (this.k.staged) return 'ключи, рукописи, одежду и обувь';
    if (this.rescue.saved !== null) return `вещи ${he(this.k.victim, 'потерпевшего', 'потерпевшей')}`;
    if (this.k.lost) return `вещи ${he(this.k.victim, 'пропавшего', 'пропавшей')}${sledgeOn(this.k) ? ', следы крови и санки' : ' и следы крови'}`;
    const sled = sledgeOn(this.k);
    return way === 'gun' && seen('casing') ? 'одежду, обувь и пистолет' : way === 'blade' && seen('body') ? `одежду, обувь${sled ? ', нож и санки' : ' и нож'}` : sled ? 'одежду, обувь и санки' : 'одежду и обувь';
  }
  /**
   * Made ready while he walks, so nothing stops when it is first needed: the words that light up in a talk,
   * the faces of those the case is about, as the board and a talk show them.
   */
  *warm(): Job {
    this.spans('', '');
    yield;
    chores.add(this.tapes.prepare(), 3);
    const k = this.k;
    for (const who of ['dispatcher', 'cop', 'medic', 'labMan', 'prosecutor'] as const) { void this[who]; yield; }
    for (const p of new Set([null, k.caller, k.victim, ...k.suspects.map((s) => s.p)])) {
      if (p) { this.speakerOf(p); yield; }
      for (const size of ['small', 'head', 'bust'] as const) { this.boardFace(p, size, true); yield; }
      this.photo(p, true);
      yield;
    }
  }

  // ---- people ----

  /** What there is to take him in on. */
  groundsOf(p: Person): Grounds {
    return { list: this.grounds(p), match: this.notes.some((n) => n.kind === 'lab' && n.tags.some((t) => t.cat === 'phys' && t.about === p.id)), again: this.freed.has(p.id) };
  }
  /** In the first case his partner asks once, before anyone is sent for: what has convinced you? */
  doubt(p: Person, g: Grounds, go: () => void) {
    const m = this.mentor;
    if (m?.stage !== 'with' || this.coached.has('doubt')) { go(); return; }
    this.coached.add('doubt');
    const who = m.who(), shut = () => this.dlg.close();
    const then = (text: string) => () => this.dlg.show([{ who, text }, { who, text: `И подумай, кого звать. Прочти, что у нас есть на ${he(p, 'него', 'неё')}: служба, лицензия, что говорят соседи. Одно совпадение — просто жизнь, два — уже пистолет.` }], go, shut);
    this.dlg.choose(who, 'Погоди с наручниками. Что тебя убедило?', [
      { text: g.match ? 'Лаборатория: совпало.' : `Всё сходится: ${g.list.join(', ')}.`, run: then('Тогда вперёд. И готовься объяснять это людям, которые в это время спали.') },
      { text: 'Чутьё.', run: then('Чутьё оставь мне, я с ним на рыбалку поеду. Прокурору понадобится что-нибудь потяжелее.') },
      { text: 'Дай ещё подумать.', run: () => this.dlg.show([{ who, text: 'Думай. За это, в отличие от ошибок, не увольняют.' }]) },
    ], shut, 'Не сейчас', {});
  }

  /** He stays where he is: they are coming for him. */
  pin(p: Person, now: number, at?: Place): Place {
    if (this.talking === p) this.closeTalk();
    letGo(this.h.city, p, now);
    p.away = undefined;
    const here = at ?? this.hereOf(p, now, 'задержан');
    this.savedSegs = p.segs;
    p.segs = [...cutAt(p.segs ?? [], now), { k: 'stay', place: here, t0: now, t1: Infinity }];
    return here;
  }

  /** `?armed=1` in the lab: whoever did it has a gun. */
  private hasGun(p: Person) { return !this.k.clues.some((c) => c.kind === 'gun' && c.pid === p.id) && (armed(this.h.city, p, this.k.n) || (p === this.k.killer && new URLSearchParams(location.search).has('armed'))); }
  /** The knife he killed with, on him still: at home till he is taken, then in his pocket. */
  private hasBlade(p: Person) { return p === this.k.killer && this.k.hand.way === 'blade' && !this.k.clues.some((c) => c.kind === 'blade'); }
  get squadChief() { return this.staff('swat', 'Командир SWAT', '', 'm', 1, { uniform: 'police', cap: true }); }

  /** They stand round him, in `car` (none: on foot): what he does, by who he is. (`?arrest=flee` etc. in the lab.) */
  taken(p: Person, force: Force, car: Unit | null) {
    // They came for the one who was kept there, not for him who kept him.
    if (this.rescue.takes(p)) return;
    const now = this.h.now(), K = this.k.killer, gun = this.hasGun(p), swat = force === 'swat';
    this.arrested = p;
    this.meet(p);
    // Known by sight from here on, let go or not.
    if (!metSelf(world(), p.id)) learnField(world(), p.id, 'name', { text: p.name, src: 'знакомство', n: this.k.n });
    this.closeTalk();
    const forced = new URLSearchParams(location.search).get('arrest');
    const how = p === K && (forced === 'comply' || forced === 'confess' || forced === 'flee' || forced === 'fight' || forced === 'shoot') ? forced
      : reaction(kindIn(this.k, p), { guilty: p === K, armed: gun, force }, new Rng(this.h.city.seed * 31 + this.k.n * 977 + p.id).next());
    const who = this.speakerOf(p), chief = this.squadChief;
    // What was on him, said once he is held.
    const found: Page[] = swat ? [{ who: chief, text: gun ? 'Чисто. Пистолет забрали. Правильно, что позвали нас.' : this.rescue.held ? 'Чисто. Оружия нет, но с такими лучше не гадать.' : 'Чисто. Оружия нет. Детектив, а мы-то вам зачем были?' }]
      : gun && how !== 'shoot' ? [{ who: this.cop, text: `Пистолет в кармане. Отдал${he(p, '', 'а')} без глупостей. Повезло нам, детектив.` }] : [];
    switch (how) {
      case 'comply':
        this.dlg.show([{ who, text: p === K ? `Ладно. Пойду сам${he(p, '', 'а')}.` : `Это ошибка. Я ничего не делал${he(p, '', 'а')}! Вы ещё пожалеете.` }, ...found]);
        this.takeIn(p, now, car);
        break;
      case 'confess': {
        const why: Record<string, string> = {
          debt: `Знаете, что такое долг? Это когда слышишь телефон и уже знаешь, кто. Отдать было нечем, а ${he(this.k.victim, 'он', 'она')} всё говорил${he(this.k.victim, '', 'а')} про суд. Спокойно так. Как про погоду.`,
          work: `Одна страница. ${he(this.k.victim, 'Он написал', 'Она написала')} про меня одну страницу, и после неё со мной перестали здороваться. Я ${he(p, 'остался', 'осталась')} бы без работы, а ${he(this.k.victim, 'он', 'она')} и дальше ${he(this.k.victim, 'пил', 'пила')} бы там свой кофе.`,
          ex: `${he(this.k.victim, 'Он', 'Она')} забирал${he(this.k.victim, '', 'а')} у меня всё. Сначала годы, потом ${this.k.house ? 'дом' : 'квартиру'}. Я ${he(p, 'стоял', 'стояла')} в чужой прихожей и вдруг ${he(p, 'понял', 'поняла')}, что своей у меня больше не будет.`,
          heir: `Мне всю жизнь обещали: потом всё будет твоё. Потом. А долги, они не потом, они сейчас. Я ${he(p, 'просил', 'просила')}. ${he(this.k.victim, 'Он погладил', 'Она погладила')} меня по плечу, как ребёнка.`,
          gang: `${he(this.k.victim, 'Его предупреждали', 'Её предупреждали')}. Два раза.`,
          partner: `Мы эту мастерскую красили своими руками. Она тонула, а ${he(this.k.victim, 'он решил', 'она решила')} уйти и забрать свою половину. Половину лодки, понимаете? Посреди реки.`,
          grudge: `Это тянулось годами. Каждое слово поперёк, каждая встреча до крика. ${he(this.k.victim, 'Он умел', 'Она умела')} сказать так, что потом неделю не спишь. В тот вечер ${he(this.k.victim, 'он опять сказал', 'она опять сказала')}.`,
          jealous: `Я ${he(p, 'знал', 'знала')} уже месяц. Ужинал${he(p, '', 'а')}, улыбал${he(p, 'ся', 'ась')}, ${he(p, 'спрашивал', 'спрашивала')}, как прошёл день. Мне врали в глаза, а я ${he(p, 'кивал', 'кивала')}. Человек не может столько кивать.`,
        };
        const sus = this.k.suspects.find((s) => s.p === p);
        // A stranger has no reason he can give; what he says is how he chose her.
        const text = this.rescue.saved !== null ? `Да. Это я. ${owesSays(this.k)} Я ${he(this.k.victim, 'его', 'её')} пальцем не тронул${he(p, '', 'а')}. Еду ${he(p, 'носил', 'носила')}.` : this.k.lost?.dead ? `Да. Это я. ${owesSays(this.k)} Потом ночью ${he(p, 'отвёз', 'отвезла')} ${he(this.k.victim, 'его', 'её')} на санках. ${groveOf(this.h.city, this.k.lost.dead).name}, под деревом.` : this.k.loot ? `Да. Я. Там никого не должно было быть! Свет не горел, я ${he(p, 'проверил', 'проверила')}. А ${he(this.k.victim, 'он вошёл', 'она вошла')}.` : this.k.stranger
          ? `Да. Я. Я ${he(this.k.victim, 'его', 'её')} не знал${he(p, '', 'а')}. Видел${he(p, '', 'а')} несколько раз на улице. ${he(this.k.victim, 'Он', 'Она')} сам${he(this.k.victim, '', 'а')} открыл${he(this.k.victim, '', 'а')} дверь.`
          : `Да. Это я.${why[sus?.motive ?? ''] ? ` ${why[sus!.motive]}` : ''}${this.k.staged ? ` Я думал${he(p, '', 'а')}, никто не станет смотреть.` : this.k.street ? '' : ` Я не хотел${he(p, '', 'а')}, чтобы так вышло.`}`;
        this.dlg.show([{ who, text }, ...found]);
        this.note('talk', p.name, `При задержании: «${text}»`, [{ cat: 'motive', about: p.id }], `confess:${p.id}`, [p]);
        this.takeIn(p, now, car);
        break;
      }
      case 'flee':
        this.dlg.show([{ who, text: 'Нет. Не дамся!' }]);
        this.runFrom(p, now);
        break;
      case 'fight':
        this.dlg.show([{ who: null, text: `${p.name} вырывается и бьёт наотмашь.` }]);
        this.shakeUntil = now + 4;
        this.struggle = { p, t1: now + 20, loose: new Rng(p.id * 7 + this.k.n).next() < 0.4 };
        p.segs = [...cutAt(p.segs ?? [], now), { k: 'stay', place: this.hereOf(p, now, 'отбивается'), t0: now, t1: Infinity }];
        break;
      // The squad was on him first: a flash, a crash, and nobody is hurt.
      case 'storm': {
        const w = locate(this.h.city, p, now);
        this.shots.push({ x: w.x, y: w.y, t: now });
        this.shakeUntil = now + 1.5;
        this.dlg.show([{ who: null, text: `Вспышка, грохот, крик. Через пять секунд ${he(p, 'он', 'она')} на полу, а пистолет у бойца в руке.` }, ...found]);
        this.takeIn(p, now, car);
        break;
      }
      case 'shoot': this.shootout(p, now); break;
    }
    if (swat && !gun && !this.rescue.held) this.blame(FINE.swat, 'SWAT к безоружному', 'Харрис. Детектив, SWAT стоит городу как небольшая больница, а вы послали его к человеку без пистолета. Соседи уже звонят. Мне. Читайте, что есть на человека, прежде чем звать кавалерию.');
    this.tab = 'charge';
    this.renderBoard();
  }

  /** He had a gun, and only a patrol came: one of them is hit. He holds out till more are there. */
  private shootout(p: Person, now: number) {
    const city = this.h.city, w = locate(city, p, now), luck = new Rng(city.seed * 17 + this.k.n * 389 + p.id).next();
    const dead = luck < DIES, wd = world(), name = nextName(wd.fallen ?? [], this.k.n);
    this.dlg.show([{ who: null, text: `У ${he(p, 'него', 'неё')} пистолет! Выстрел. Патрульный падает.` }, { who: this.cop, text: 'Офицер ранен! Скорую и подкрепление! Детектив, не лезьте под пули!' }]);
    this.shots.push({ x: w.x, y: w.y, t: now });
    p.segs = [...cutAt(p.segs ?? [], now), { k: 'stay', place: this.hereOf(p, now, 'отстреливается'), t0: now, t1: Infinity }];
    // Two cars of backup from the station to the kerb nearest him; he gives up once both are there.
    const backup: Unit[] = [];
    for (let i = 0; i < 2; i++) {
      // Each from its own place at the station's kerb, each to its own by him.
      const base = this.squad.doorSpot(this.police);
      const stop = w.b >= 0 ? this.squad.doorSpot(city.buildings[w.b]) : this.squad.spotNear(w.x, w.y);
      if (base && stop) backup.push(this.squad.send(base, stop, now + i * 6));
    }
    // With no car able to come, he holds out a minute and gives up.
    this.standoff = { p, t1: backup.length ? Infinity : now + 60, next: now + 1, backup };
    this.takedown.hit(now);
    if (dead) {
      (wd.fallen ??= []).push({ name, day: city.day, n: this.k.n });
      wd.events.push({ day: city.day, k: 'news', text: `Офицер ${name} погиб при задержании. Отдел скорбит.` });
      saveWorld(wd);
      this.blame(FINE.dead, 'погиб патрульный', `Харрис. Офицер ${name} умер по дороге в больницу. У человека был пистолет, а вы послали двоих с наручниками. Его фотография будет висеть у входа. Проходите мимо неё каждый день, детектив.`);
    } else {
      wd.events.push({ day: city.day, k: 'news', text: `Офицер ${name} ранен при задержании. Жить будет.` });
      saveWorld(wd);
      this.blame(FINE.hurt, 'ранен патрульный', `Харрис. Офицер ${name} в больнице, жить будет. А мог и не жить. У человека был пистолет, и вы могли это узнать заранее. В следующий раз узнайте.`);
    }
  }
  /** He holds out with a gun still. */
  get shooting() { return !!this.standoff; }
  /** Taken, but not in hand yet: running, fighting, shooting. */
  get wild() { return !!(this.chase || this.standoff || this.struggle); }

  /** A blunder: the department's points, and a word from Harris once there is time to listen. */
  private blame(pts: number, why: string, text: string) {
    const lost = Math.min(meta.points, pts);
    meta.points -= lost;
    saveMeta();
    this.note('scene', 'Промах', `${cap(why)}.${lost ? ` Очки отдела: −${lost}.` : ''}`, [], `blame:${this.nid}`);
    this.ring(this.harris, `${text}${lost ? ` Минус ${lost} ${lost === 1 ? 'очко' : 'очка'} отдела.` : ''}`);
  }

  // ---- whether he has a gun ----

  private knows(p: Person, kind: SignKind) { return knownSigns(world(), this.h.city, p, this.k.n).some((s) => s.kind === kind); }
  dangers(p: Person) { return knownSigns(world(), this.h.city, p, this.k.n); }
  private learnArm(p: Person, kind: SignKind, src: string) {
    learnField(world(), p.id, signField(kind), { text: '', src, n: this.k.n });
    saveWorld(world());
  }
  /** What lies in his home that tells of it; '' — nothing. */
  private armOf(p: Person) { return signsOf(this.h.city, p, this.k.n).find((s) => s.kind === 'home')?.text ?? ''; }
  private lookArm(p: Person) {
    const text = this.armOf(p);
    if (!this.knows(p, 'home')) {
      this.learnArm(p, 'home', 'осмотр жилья');
      this.note('scene', 'Осмотр жилья', `${p.name}. ${text}`, [], `arm:${p.id}`, [p]);
      this.renderBoard();
    }
    this.dlg.show([{ who: { name: text.includes('кобура') ? 'Кобура' : 'Коробка', sub: 'осмотр' }, text: text.includes('кобура') ? 'Кобура, кожа вытерта. Пустая. Пистолета рядом нет.' : 'Коробка патронов, девять миллиметров. Половины не хватает.' }]);
  }
  /** Where such things lie on each floor of a building, made once. */
  private arms = new Map<string, { p: Person; x: number; y: number }[]>();
  private armsIn(b: number, f: number) {
    if (b < 0) return [];
    const key = `${b}:${f}`, had = this.arms.get(key);
    if (had) return had;
    const { city } = this.h, B = city.buildings[b], fl = B.floors[f], out: { p: Person; x: number; y: number }[] = [];
    const KINDS = ['sideboard', 'dresser', 'nightstand', 'desk', 'bookshelf', 'coffee', 'table'];
    for (const p of B.units.flatMap((u) => city.units[u].residents).map((id) => city.people[id])) {
      if (p === this.k.victim || !this.armOf(p)) continue;
      const q = KINDS.flatMap((kind) => fl?.furn.filter((x) => x.kind === kind && fl.rooms[fl.room[x.y * B.w + x.x]]?.unit === p.home) ?? [])[0];
      if (q && !out.some((o) => Math.hypot(o.x - B.x - q.x - q.w / 2, o.y - B.y - q.y - q.h / 2) < 0.5)) out.push({ p, x: B.x + q.x + q.w / 2, y: B.y + q.y + q.h / 2 });
    }
    this.arms.set(key, out);
    return out;
  }
  /** The photographs' place, the town's tiles; null — nobody to remember. */
  private get fallenAt() {
    const w = world()?.fallen?.length ? wallSpot(this.police) : null;
    return w && { x: this.police.x + w.x + 0.5, y: this.police.y + w.y + 0.9 };
  }

  /** The accused's state, for the board: on the run, in the car, in the cell. */
  whereHeld(p: Person): string {
    const at = this.ending.whereIs(p);
    if (at) return at;
    if (this.chase?.p === p) return 'бежит';
    if (this.pickup?.p === p) return 'в розыске';
    if (this.standoff?.p === p) return 'отстреливается';
    if (this.struggle?.p === p) return 'отбивается';
    const now = this.h.now();
    const w = locate(this.h.city, p, now);
    if (w.car) return 'в машине полиции';
    if (w.place?.what === 'задержан') return 'ждёт патруль';
    if (this.ending.trial?.p === p.id) return 'ждёт суда';
    if (this.jailed?.p === p) return this.jailed.b.name;
    if (w.b === this.police.id) return 'в участке';
    return 'под конвоем';
  }

  /** Where he stands at t, as a place to stay at. */
  private hereOf(p: Person, t: number, what: string): Place {
    const city = this.h.city;
    const w = locate(city, p, t);
    if (w.place) return { ...w.place, what, act: undefined, pose: undefined } as Place;
    if (w.b < 0) return { k: 'out', x: w.x, y: w.y, what };
    const B = city.buildings[w.b];
    return { k: 'in', b: w.b, f: w.f, x: w.x - B.x - 0.5, y: w.y - B.y - 0.5, unit: -1, what };
  }

  /** The patrol comes for him and takes him to the station's cells. */
  /** Out of where he was kept, to the station: in the car of those who got him out, or in one sent for him. */
  escort(p: Person, dest: Place & { k: 'in' }) {
    const t = this.h.now(), car = this.takedown.carFor(p);
    this.takedown.back(t, !!car);
    this.transport(p, t, dest, car);
  }
  goHome(p: Person) { this.sendHome(p); }
  /** Found out with nobody there to hold him: he runs, and it is for the detective to catch him. */
  bolt(p: Person) { this.arrested = p; this.meet(p); this.savedSegs = p.segs; this.runFrom(p, this.h.now()); this.renderBoard(); }
  private takeIn(p: Person, t: number, ready: Unit | null = null) {
    // The car those who took him came in, if it is by: they all go back to it. Else they go without him.
    // What he killed with goes to the laboratory with him: a gun where one was shot with, a knife out of his pocket.
    if (this.arrested === p) {
      const what: ['gun' | 'blade', string] | null = this.hasBlade(p) ? ['blade', 'складной нож'] : this.hasGun(p) && this.k.clues.some((c) => c.kind === 'casing') ? ['gun', 'пистолет'] : null;
      if (what) {
        this.leave(what[0], `${what[1]}: ${p.name}`, p);
        this.note('scene', 'Задержание', `Изъято при задержании: ${what[1]}, ${p.name}. Передано в лабораторию.`, [], `seized:${what[0]}:${p.id}`, [p]);
      }
    }
    const w = locate(this.h.city, p, t), own = this.takedown.carFor(p), k = own?.walk();
    if (!ready && own && k && Math.hypot(k.x - w.x, k.y - w.y) < 25) ready = own;
    this.takedown.back(t, !!own && ready === own);
    this.transport(p, t, this.cellPlace() as Place & { k: 'in' }, ready);
  }

  /**
   * A patrol car from the station to the kerb nearest him (or `ready`, one already standing there); he
   * waits where he is till it pulls up, is walked out to it and in; it drives to the kerb by `dest` the
   * way the traffic does; he is walked in, and the car goes back to its round. His timeline is written
   * as each of those happens, not ahead: the drive takes what the street makes it take.
   */
  private transport(p: Person, t: number, dest: Place & { k: 'in' }, ready: Unit | null = null) {
    const city = this.h.city;
    const sq = this.squad;
    // A car already on its way for him, or with him in it: the same car, only the address changes.
    const cur = this.convoys.get(p);
    if (cur && cur.phase !== 'done') {
      // (A car under way finishes its leg first, then drives on if the address is new.)
      cur.dest = dest;
      return;
    }
    const w = locate(city, p, t);
    p.segs = [...cutAt(p.segs ?? [], t), { k: 'stay', place: this.hereOf(p, t, p === this.k.victim ? 'ждёт машину' : 'задержан'), t0: t, t1: Infinity }];
    const base = sq.doorSpot(this.police);
    const pick = ready ? ready.stop : w.b >= 0 ? sq.doorSpot(city.buildings[w.b]) : sq.spotNear(w.x, w.y);
    const unit = ready ?? (base && pick ? sq.send(base, pick, t) : null);
    if (!unit || !sq.doorSpot(city.buildings[dest.b])) { p.segs = [...cutAt(p.segs, t), { k: 'stay', place: dest, t0: t, t1: Infinity }]; return; }
    const conv: Convoy = { unit, dest, phase: 'coming', toB: dest.b };
    this.convoys.set(p, conv);
    if (ready && ready.state === 'there') this.boardCar(p, conv, t);
    else this.meetCar(p, conv);
  }
  /** What is to happen when the car pulls up, by how far they have got: said again when a save is opened. */
  private meetCar(p: Person, conv: Convoy) {
    conv.unit.onThere = conv.phase === 'coming' ? (t) => this.boardCar(p, conv, t) : conv.phase === 'riding' ? (t) => this.leaveCar(p, conv, t) : null;
  }
  /** It is here for him: out to it, in, and off. */
  private boardCar(p: Person, conv: Convoy, t: number) {
    const city = this.h.city, sq = this.squad, { unit } = conv;
    const out = walkOut(city, p, t, unit.walk());
    p.segs = [...cutAt(p.segs ?? [], t), ...out.segs, { k: 'ride', car: unit, t0: out.t, t1: Infinity }];
    conv.phase = 'riding';
    conv.toB = conv.dest.b;
    sq.go(unit, sq.doorSpot(city.buildings[conv.dest.b])!, Math.max(out.t + 2, this.takedown.leavesAt(p)), null);
    this.meetCar(p, conv);
    this.renderBoard();
  }
  /** Where it was going: in with him — or on, if by now he is wanted elsewhere. */
  private leaveCar(p: Person, conv: Convoy, t: number) {
    const city = this.h.city, sq = this.squad, { unit } = conv;
    const on = conv.dest.b !== conv.toB ? sq.doorSpot(city.buildings[conv.dest.b]) : null;
    if (on) { conv.toB = conv.dest.b; sq.go(unit, on, t + 2, null); this.meetCar(p, conv); return; }
    conv.phase = 'done';
    const inn = this.bookIn(p, unit.walk(), t + 1, conv.dest);
    p.segs = [...cutAt(p.segs ?? [], t + 1), ...inn.segs];
    sq.retire(unit, inn.t + 10);
    this.renderBoard();
  }

  /**
   * In through the door to `dest`. At the county jail he is booked in first: a few minutes in the office by
   * the entrance, where he leaves in the jail's orange, then on to his cell.
   */
  private bookIn(p: Person, from: Pt, t0: number, dest: Place & { k: 'in' }): { segs: Seg[]; t: number } {
    const city = this.h.city;
    const b = city.buildings[dest.b];
    if (b.kind !== 'prison') return walkInto(city, from, t0, dest);
    const fl = b.floors[0];
    const office = fl.rooms.findIndex((r) => r.type === 'office');
    let desk: (Place & { k: 'in' }) | null = null;
    if (office >= 0) {
      const r = fl.rooms[office];
      for (let y = r.y; y < r.y + r.h && !desk; y++) for (let x = r.x; x < r.x + r.w && !desk; x++)
        if (fl.room[y * b.w + x] === office && !fl.solid[y * b.w + x] && fl.t[y * b.w + x] === FT.FLOOR) desk = { k: 'in', b: b.id, f: 0, x, y, unit: dest.unit, what: `оформление: ${b.name}` };
    }
    if (!desk) { p.inmate = t0; return walkInto(city, from, t0, dest); }
    const inn = walkInto(city, from, t0, desk);
    const last = inn.segs[inn.segs.length - 1];
    const tOut = inn.t + 300;
    last.t1 = tOut;
    p.inmate = inn.t + 240;
    const segs: Seg[] = [...inn.segs];
    let t = tOut;
    const ip = indoorPath(b, desk, dest);
    if (ip && ip.length > 1) { const s = iwalk(b, ip, t); segs.push(s); t = s.t1; }
    // A while at the bars, watching the tier; then on the cot, like the rest of them.
    const cot = cotOf(city, dest);
    const fl1 = b.floors[dest.f];
    const cf = cot && fl1.furn.find((q) => q.kind === 'cot' && q.x === cot.x && q.y === cot.y);
    if (cot) {
      const bed: Place = { k: 'in', b: b.id, f: cot.f, x: cot.x, y: cot.y, unit: dest.unit, what: `спит в камере: ${b.name}`, pose: 'lie', side: cf?.side };
      segs.push({ k: 'stay', place: dest, t0: t, t1: t + 1800 });
      let tb = t + 1800;
      const ib = indoorPath(b, dest, bed as Place & { k: 'in' });
      if (ib && ib.length > 1) { const s = iwalk(b, ib, tb); segs.push(s); tb = s.t1; }
      segs.push({ k: 'stay', place: bed, t0: tb, t1: Infinity });
    } else segs.push({ k: 'stay', place: dest, t0: t, t1: Infinity });
    return { segs, t };
  }

  /** Let go: from wherever he is now, home on foot, and there for the night. A stranger to the district: his own evening. */
  private sendHome(p: Person) {
    const city = this.h.city;
    const now = this.h.now();
    const home = [...p.stays].reverse().find((s) => s.place.k === 'in' && p.home !== null && s.place.unit === p.home)?.place;
    // The car sent for him turns back; if he is already in it, it drops him at his door.
    const cv = this.convoys.get(p);
    if (cv?.phase === 'riding' && home?.k === 'in') { this.transport(p, now, home); return; }
    if (cv?.phase === 'coming') { cv.unit.onThere = null; this.squad.retire(cv.unit, now); cv.phase = 'done'; }
    if (!home || home.k !== 'in') { p.segs = this.savedSegs; return; }
    const out = walkOut(city, p, now, city.buildings[home.b].door);
    const inn = walkInto(city, city.buildings[home.b].door, out.t, home);
    p.segs = [...cutAt(p.segs ?? [], now), ...out.segs, ...inn.segs];
  }

  /** He runs: for some building well away; if the detective doesn't catch him on the way, he hides there. */
  private runFrom(p: Person, t: number) {
    const city = this.h.city;
    const w = locate(city, p, t);
    const far = new Rng(p.id * 13 + this.k.n).shuffle(city.buildings.filter((b) => (b.kind === 'flat' || b.kind === 'bar' || b.kind === 'office') && Math.hypot(b.door.x - w.x, b.door.y - w.y) > 30 && Math.hypot(b.door.x - w.x, b.door.y - w.y) < 60));
    const hide = far[0] ?? this.police;
    const inside: Place = { k: 'in', b: hide.id, f: 0, x: hide.door.x - hide.x, y: hide.door.y - hide.y + (hide.front === 'S' ? -2 : 2), unit: -1, what: 'прячется' };
    const run = runTo(city, p, t, hide.door as Pt, inside);
    p.segs = [...cutAt(p.segs ?? [], t), ...run.segs];
    this.chase = { p, t1: run.t1, hide };
    this.takedown.chase(t, hide, inside);
  }

  /** Each frame: the chase, the struggle, the shooting, the patrol finding him where he hid. */
  private tickArrest(now: number) {
    const d = this.h.det;
    const city = this.h.city;
    const c = this.chase;
    if (c) {
      const w = locate(city, c.p, now);
      const near = w.b === d.b && Math.hypot(w.x - d.x, w.y - d.y) < 1.3;
      if (near) {
        this.chase = null;
        this.dlg.show([{ who: this.speakerOf(c.p), text: 'Всё, всё! Сдаюсь.' }]);
        this.shakeUntil = now + 1.5;
        this.takeIn(c.p, now);
        this.renderBoard();
      } else if (now > c.t1) {
        this.chase = null;
        this.takedown.back(now, false);
        this.pickup = { p: c.p, t: now + 15 * 60, hide: c.hide };
        this.dlg.show([{ who: this.cop, text: `Ушёл${he(c.p, '', 'а')}. Объявили в розыск, патрули ищут.` }]);
        this.renderBoard();
      }
    }
    const pk = this.pickup;
    if (pk && now >= pk.t) {
      this.pickup = null;
      this.calls.push({ who: this.cop, text: `${pk.p.name} — наш${he(pk.p, 'ёл', 'ла')}ся: прятал${he(pk.p, 'ся', 'ась')}, ${pk.hide.address}. Везём в участок.` });
      this.takeIn(pk.p, now);
      this.renderBoard();
    }
    const st = this.struggle;
    if (st && now >= st.t1) {
      this.struggle = null;
      if (st.loose) { this.dlg.show([{ who: null, text: `${st.p.name} вырывается и бежит!` }]); this.runFrom(st.p, now); }
      else { this.dlg.show([{ who: null, text: 'Скрутили. Наручники.' }]); this.takeIn(st.p, now); }
      this.renderBoard();
    }
    if (this.shots.length) this.shots = this.shots.filter((x) => now - x.t < 2);
    const so = this.standoff;
    // Both backup cars there: half a minute more, and he gives up.
    if (so && so.t1 === Infinity && so.backup.every((u) => u.state === 'there')) so.t1 = Math.max(...so.backup.map((u) => u.since)) + 25;
    if (so) {
      const w = locate(city, so.p, now);
      if (now >= so.next) {
        this.shots.push({ x: w.x, y: w.y, t: now });
        if (Math.hypot(w.x - d.x, w.y - d.y) < 14) this.shakeUntil = Math.max(this.shakeUntil, now + 0.4);
        so.next = now + 3 + ((now * 7) % 5);
      }
      if (now >= so.t1) {
        this.standoff = null;
        this.dlg.show([{ who: this.speakerOf(so.p), text: 'Ладно! Не стреляйте! Бросаю!' }, { who: this.cop, text: 'Лицом в землю! Руки!' }]);
        this.takeIn(so.p, now, so.backup[0] ?? null);
        for (const u of so.backup.slice(1)) this.squad.retire(u, now + 20);
        this.renderBoard();
      }
    }
  }

  /** Let go: asked once, for it cannot be taken back. */
  private release() {
    const p = this.arrested;
    if (!p || this.wild) return;
    const shut = () => this.dlg.close();
    this.dlg.choose(this.cop, `Отпускаем? Тогда извиняться вам. И говорить с нами ${he(p, 'он', 'она')} больше не станет.`, [
      { text: 'Отпустить с извинениями.', run: () => { shut(); this.letOff(p); } },
    ], shut, 'Пусть пока сидит', {});
  }
  /** The same whoever he is: that he is let go says nothing of whether he did it. */
  private letOff(p: Person) {
    if (this.arrested !== p) return;
    this.sendHome(p);
    this.arrested = null;
    this.freed.add(p.id);
    this.charge = { motive: 0, opp: 0, phys: 0, dead: 0 };
    this.h.say(`${p.name}: отпущен${he(p, '', 'а')} с извинениями.`);
    this.blame(FINE.innocent, `${p.name}: задержание без толку`, `Харрис. Мы забрали человека и вернули с извинениями: ${p.name}. Адвокат уже звонил, вежливый. Вежливые хуже всего. В следующий раз сначала докажите, потом наручники.`);
    this.renderBoard();
  }
  cellPlace(): Place {
    const b = this.police;
    const fl = b.floors[0];
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        const i = y * b.w + x;
        const ri = fl.room[i];
        if (ri >= 0 && fl.rooms[ri].type === 'cells' && fl.t[i] === 2 && !fl.solid[i]) return { k: 'in', b: b.id, f: 0, x, y, unit: fl.rooms[ri].unit, what: `задержан: ${b.name}`, pose: 'sit', side: 'N' };
      }
    return { k: 'in', b: b.id, f: 0, x: b.door.x - b.x, y: b.door.y - b.y + (b.front === 'S' ? -2 : 2), unit: -1, what: `задержан: ${b.name}` };
  }

  /**
   * A free cell in the county jail (no one in it now): he stands at its bars. Also the tile on the tier
   * outside them, where the route leads.
   */
  private jailCell(p: Person): CaseUI['jailed'] {
    const city = this.h.city;
    const b = city.buildings.find((x) => x.kind === 'prison');
    if (!b) return null;
    const now = this.h.now();
    const taken = new Set<string>();
    // A cell is taken by whoever sleeps in it tonight, out on the tier or not just now.
    for (const q of city.people) {
      if (q === p) continue;
      const pls = [stayAt(city, q, now), ...q.stays.map((s) => s.place)];
      for (const pl of pls) if (pl?.k === 'in' && pl.b === b.id) taken.add(`${pl.f}:${b.floors[pl.f].room[Math.floor(pl.y) * b.w + Math.floor(pl.x)]}`);
    }
    const cells: { f: number; ri: number }[] = [];
    b.floors.forEach((fl, f) => fl.rooms.forEach((r, ri) => { if (r.type === 'cell') cells.push({ f, ri }); }));
    // Men on the ground floor, women in the wing upstairs.
    const wing = b.floors.length > 1 ? (p.sex === 'f' ? 1 : 0) : 0;
    const mine = cells.filter((x) => x.f === wing);
    const c = mine.find((x) => !taken.has(`${x.f}:${x.ri}`)) ?? cells.find((x) => !taken.has(`${x.f}:${x.ri}`)) ?? mine[0] ?? cells[0];
    if (!c) return null;
    const fl = b.floors[c.f];
    const r = fl.rooms[c.ri];
    const tierAbove = r.y > 0 && fl.room[(r.y - 1) * b.w + r.x] >= 0 && fl.rooms[fl.room[(r.y - 1) * b.w + r.x]].type === 'tier';
    const y = tierAbove ? r.y + 1 : r.y + r.h - 2;
    const place: Place & { k: 'in' } = { k: 'in', b: b.id, f: c.f, x: r.x + 1, y, unit: r.unit, what: `отбывает срок: ${b.name}`, side: tierAbove ? 'S' : 'N' };
    return { p, b, place, tier: { f: c.f, x: r.x + 1, y: tierAbove ? r.y - 1 : r.y + r.h } };
  }
  /** The verdict into the city's log: the case closed or put by; a convict's cot in the county jail from tomorrow. */
  private closeRec(verdict: 'guilty' | 'lost', jail: { tier: { f: number; x: number; y: number }; cot: { f: number; x: number; y: number } } | null, years?: number) {
    const w = world();
    const rec = w.cases.find((e) => e.n === this.k.n);
    if (rec) { rec.verdict = verdict; rec.years = years; if (this.missing.word !== null) rec.word = this.missing.word; if (jail) rec.tier = jail.tier; }
    if (jail) w.events.push({ day: this.h.city.day, k: 'jail', p: this.k.killer.id, cell: jail.cot });
    // The city goes on: a few nights pass, and then the next call (whenever the game is opened next).
    w.day = Math.max(w.day, this.h.city.day + gapAfter(w, this.k.n));
    saveWorld(w);
  }
  /** Harris has heard why it is no suicide: from here on she was killed, for the city too. */
  ruledMurder() {
    const w = world(), e = w.events.find((x) => x.k === 'dead' && x.p === this.k.victim.id && x.day === this.h.city.day);
    if (e?.k === 'dead') { e.why = 'murder'; saveWorld(w); }
    else if (this.k.lost) { w.events.push({ day: this.h.city.day, k: 'dead', p: this.k.victim.id, why: 'murder' }); saveWorld(w); }
    // The same quests go on, with another meaning.
    this.focusQ = null;
  }
  /** The missing one is found, and whoever asked has his answer: closed without a court. Returns the points there were before. */
  foundLost(told: Told): number {
    const had = meta.points, { lost } = this.k, rec = world().cases.find((e) => e.n === this.k.n);
    meta.points += POINTS + 1;
    saveMeta();
    this.closed = true;
    this.route = null;
    if (rec && lost) rec.found = { told, asker: lost.asker.id, host: lost.host.id, why: lost.why, ...(lost.about && { about: lost.about.id }) };
    this.closeRec('lost', null);
    return had;
  }
  showFound(whole = false) {
    const d = this.search.done!, V = this.k.victim, L = this.k.lost!, next = UPGRADES.filter((u) => !u.has()).sort((a, b) => a.cost - b.cost)[0] ?? null, took = d.at - this.k.call;
    const h = Math.floor(took / 3600), m = Math.floor((took % 3600) / 60), off = () => { d.up = false; };
    this.solved.show({
      face: this.boardFace(V, 'bust', true), name: V.name, sub: he(V, 'пропавший', 'пропавшая'), title: `Дело ${nameIn(V, 'gen')}`, stamp: he(V, 'НАЙДЕН', 'НАЙДЕНА'),
      facts: [['От вызова до решения', `${h ? `${h} ч ` : ''}${m} мин`], ['Где', `у ${nameIn(L.host, 'gen')}`], [`Что знает ${L.asker.name}`, d.told === 'address' ? 'адрес' : he(V, 'он жив', 'она жива')]],
      rows: [['Дело закрыто', POINTS], [he(V, 'Найден живым', 'Найдена живой'), 1]], from: d.from, next,
      harris: `${he(V, 'Живой', 'Живая')}. Знаешь, как редко я это пишу? Иди домой.`, when: 'Суда не будет: никто ничего не нарушил.',
      stay: () => { off(); this.renderBoard(); }, go: () => { off(); this.nextCase(); },
    }, whole);
  }
  /** Put down as a suicide: the case is closed, whoever did it lives on. Returns the points there were before. */
  ruledSuicide(pts: number): number {
    const had = meta.points, rec = world().cases.find((e) => e.n === this.k.n);
    // Whoever was taken in for it goes home.
    if (this.arrested) this.letOff(this.arrested);
    meta.points += pts;
    saveMeta();
    this.closed = true;
    this.route = null;
    const e = world().events.find((x) => x.k === 'dead' && x.p === this.k.victim.id && x.day === this.h.city.day), doubt = doubtOf(this.k, this.h.city);
    if (e?.k === 'dead') e.why = 'unclear';
    if (rec) { rec.ruled = 'suicide'; if (doubt) rec.doubt = doubt; }
    this.closeRec('lost', null);
    return had;
  }
  showRuled(whole = false) {
    const d = this.ruling.done!, V = this.k.victim, next = UPGRADES.filter((u) => !u.has()).sort((a, b) => a.cost - b.cost)[0] ?? null, took = d.at - this.k.call;
    const h = Math.floor(took / 3600), m = Math.floor((took % 3600) / 60), off = () => { d.up = false; };
    this.solved.show({
      face: this.boardFace(V, 'bust', true), name: this.identified ? V.name : he(V, 'Неизвестный', 'Неизвестная'), sub: he(V, 'погибший', 'погибшая'),
      title: `Дело ${this.identified ? nameIn(V, 'gen') : `№ ${this.k.n}`}`, stamp: 'ЗАКРЫТО',
      facts: [['От вызова до решения', `${h ? `${h} ч ` : ''}${m} мин`], ['Опрошено людей', String(new Set(this.notes.filter((n) => n.key.startsWith('talk:')).map((n) => n.key.split(':')[1])).size)], ['Решение', 'самоубийство']],
      rows: [['Дело закрыто', POINTS]], from: d.from, next,
      harris: d.again ? 'Передумать вовремя тоже надо уметь. Выспись.' : 'Тяжёлый вызов. Выспись, завтра будет другой.', when: 'Суда не будет. Дело ушло в архив.',
      stay: () => { off(); this.renderBoard(); }, go: () => { off(); this.nextCase(); },
    }, whole);
  }
  /** Back to his own evening: let go, or acquitted. */
  private free(p: Person) {
    this.sendHome(p);
    if (this.arrested === p) this.arrested = null;
  }

  // ---- talking ----

  private openTalk(p: Person) {
    if (this.takedown.holds(p)) return;
    // Let go once: not a word more of the case.
    if (this.freed.has(p.id) && this.arrested !== p) {
      this.dlg.show([{ who: this.speakerOf(p), text: ['Вы меня уже один раз забрали. Хватит. Всё через адвоката.', 'Извинения я слышал' + he(p, '', 'а') + '. Больше ничего слышать не хочу.', 'Нет. Говорите с моим адвокатом.'][p.id % 3] }]);
      return;
    }
    if (!this.ending.takes(p, () => this.talkTo(p))) this.talkTo(p);
  }
  private talkTo(p: Person) {
    this.talking = p;
    // He stops for the talk; the rest of his evening waits.
    hold(p, this.h.now());
    this.talkMenu(p, this.h.doorHello?.(p) ?? this.silence.hello(p) ?? this.search.hello(p) ?? 'Да?');
  }
  closeTalk() {
    if (this.talking) letGo(this.h.city, this.talking, this.h.now());
    this.talking = null;
    this.dlg.close();
  }

  /** He has given his name himself (or is under arrest): till then the detective sees a face, whoever told him of it. One who is looked for he knows from the photo. */
  introduced(p: Person) {
    return this.arrested === p || (!!this.k.lost && p === this.k.victim && this.search.begun) || metSelf(world(), p.id);
  }
  /** How a person shows in the box: face, and as far as they are known, name and what they do. */
  speakerOf(p: Person): Speaker {
    // in uniform while on shift: the same person met off duty has his own clothes on (a second face, cached apart)
    const now = this.h.now();
    // … and at home in the winter he has no parka on (a third)
    const inside = locate(this.h.city, p, now).b >= 0;
    const key = onShift(p, now) && p.work ? p.id + 0.5 : inside && p.under ? p.id + 0.25 : p.id;
    let s = this.faces.get(key);
    if (!s) { s = { name: '', face: faceCanvas(faceAt(p, now, inside), '#2a2440', true, inside ? undefined : wornOn(p, now)), at: () => this.h.onScreen?.(p) ?? null }; this.faces.set(key, s); }
    s.nameless = !this.introduced(p);
    s.name = s.nameless ? he(p, 'Незнакомец', 'Незнакомка') : p.name;
    s.sub = !s.nameless && dossier(world(), p.id).f.work ? (p.job ? `${p.job.title}, ${p.job.where}` : p.status) : undefined;
    return s;
  }
  /** People of the job, not of the city: a face made from a name. */
  staff(key: string, name: string, sub: string, sex: 'm' | 'f', age: 0 | 1 | 2, dress: Partial<Genome>): Speaker {
    const id = -1 - [...key].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 100000;
    let s = this.faces.get(id);
    if (!s) { s = { name, sub, face: faceCanvas({ ...makeGenome(`${key}${this.h.city.seed}`, { sex, age }), ...dress }, '#2a2440', true) }; this.faces.set(id, s); }
    return s;
  }
  /** One of the lasting characters (cast.ts): the same in every town. */
  private lasting(id: CastId, sub: string): Speaker {
    const key = -200000 - Object.keys(CAST).indexOf(id);
    let s = this.faces.get(key);
    if (!s) { s = { name: CAST[id].name, sub, face: faceCanvas(CAST[id].genome, '#2a2440', true) }; this.faces.set(key, s); }
    return s;
  }
  get cop() { return this.staff('cop', 'Патрульный', '', 'm', 1, { uniform: 'police', cap: true }); }
  /** She is spoken with only where she stands: by her table at the station. */
  get medic() { return Object.assign(this.lasting('medic', 'судмедэксперт'), { at: () => { const m = this.autopsy.at; return m ? this.h.onScreen?.(m) ?? null : null; } }); }
  private get medicHere() { return this.medicOn(this.h.det.b, this.h.det.f); }
  private medicOn(b: number, f: number) { const m = this.autopsy.at; return m && m.b === b && m.f === f ? m : null; }
  get labMan() { return this.lasting('lab', 'лаборатория'); }
  get prosecutor() { return Object.assign(this.lasting('pros', 'дежурный'), { at: () => this.h.onScreen?.(this.pros) ?? null }); }

  /** His last words: they stay up while the questions are gone through. */
  private lastSaid: { p: Person; line: string; said: Partial<Page> | null } | null = null;
  /**
   * The questions, under the person's last line: three not asked yet, the nearest to the matter first, and behind
   * «о другом» the rest, those already asked last (an answer may change; what was said is in the notes).
   */
  private talkMenu(p: Person, line: string | null, said: Partial<Page> | null = null) {
    if (line !== null) this.lastSaid = { p, line, said };
    const last = this.lastSaid?.p === p ? this.lastSaid : null;
    const all: (Choice & { at: number })[] = this.questions(p).filter((q) => !q.key.startsWith('knows:'))
      .map((q) => ({ at: RANK.indexOf(q.key.split(':')[0]), text: q.short ?? q.text, done: this.asked.has(`${p.id}:${q.key}`), run: () => this.askQ(p, q.key, q.text, q.ask) }));
    const others = this.others(p);
    if (others.length && this.introduced(p) && !this.h.doorOnly?.(p)) all.push({ at: RANK.indexOf('about'), text: 'Спросить о человеке…', done: others.every((s) => this.asked.has(`${p.id}:about:${s.id}`)), run: () => this.aboutMenu(p) });
    all.sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.at - b.at);
    const fresh = all.filter((c) => !c.done).length;
    const n = fresh === all.length && fresh <= FRESH + 1 ? fresh : Math.min(fresh, FRESH);
    const ch: Choice[] = all.slice(0, n), rest = all.slice(n);
    if (rest.length) ch.push({ text: 'Спросить о другом…', run: () => this.dlg.choose(this.speakerOf(p), last?.line ?? null, rest, () => this.talkMenu(p, null), 'Назад', last?.said) });
    this.dlg.choose(this.speakerOf(p), last?.line ?? null, ch, () => this.closeTalk(), undefined, last?.said);
  }
  /** Who he can be asked about. */
  private others(p: Person) { return this.k.lost ? [] : [...this.known].map((id) => this.h.city.people[id]).filter((s) => s !== p && s !== this.k.victim); }
  private aboutMenu(p: Person) {
    const last = this.lastSaid?.p === p ? this.lastSaid : null;
    // At a door, one of the household is first asked after: is he known here at all.
    const door = this.questions(p).filter((q) => q.key.startsWith('knows:'));
    const list = this.others(p).map((s) => {
      const q = door.find((x) => x.key.endsWith(`:${s.id}`));
      return {
        text: s.name, done: this.asked.has(`${p.id}:about:${s.id}`),
        run: () => q ? this.askQ(p, q.key, q.text, q.ask) : this.askQ(p, `about:${s.id}`, `${s.name} — что можете сказать?`, () => this.aboutQ(p, s)),
      };
    }).sort((a, b) => Number(a.done) - Number(b.done));
    this.dlg.choose(this.speakerOf(p), last?.line ?? null, list, () => this.talkMenu(p, null), 'Назад', last?.said);
  }
  /** A question takes the time it takes to ask: the clock runs on as usual, no skip. */
  private askQ(p: Person, key: string, text: string, fn: () => Answer) {
    const once = `${p.id}:${key}`;
    const ans = fn();
    this.asked.add(once);
    this.learnFrom(p, ans);
    // Before the name there is nothing to write down, nor under whom.
    if (key !== 'name' && !key.startsWith('intro')) {
      const n = this.note('talk', p.name, `«${text}» — ${ans.text}${ans.check ? ` Проверить: ${ans.check}.` : ''}`, ans.tags, `talk:${once}:${ans.text.length}`, ans.who);
      if (n) Object.assign(n, { ...(ans.of && { of: ans.of }), ...(ans.eve && { eve: true }) });
    }
    // A face off the cameras may have a name now.
    this.tapes.settle();
    this.renderBoard();
    const said = { asked: text, ids: this.notes.find((n) => n.key === `talk:${once}:${ans.text.length}`)?.who };
    // The answer stays, the next questions under it; if he walks off, it is the last line.
    if (ans.end) this.dlg.show([{ ...said, who: this.speakerOf(p), text: ans.text }], () => this.closeTalk(), () => this.closeTalk());
    else this.talkMenu(p, ans.text, said);
  }

  /** Whether anything that begins so was asked: «<person>:<question>». */
  wasAsked(start: string) { return [...this.asked].some((x) => x.startsWith(start)); }

  /** What everybody is asked about is the evening he was last seen; not so where he was killed only this morning (rescue.ts). */
  private get lastSeen() { return this.rescue.late ? null : this.k.lost ?? null; }
  private window(): [number, number] {
    const k = this.k;
    const examined = !!k.clues.find((c) => c.kind === 'body')?.seen;
    // Of one who was missing: the evening before last, as far as the cameras have it.
    if (this.lastSeen && !examined) return [T0, EVE];
    // Before the body is seen: the whole of last evening, to an hour after the call.
    // Seen: the rough hours as they are, the exact ones with half an hour to spare.
    const [a, b] = this.win, spare = this.autopsy.told === null ? 0 : 1800;
    return examined || k.lost ? [a - spare, b + spare] : [T0, Math.min(this.h.now(), k.call + 3600)];
  }

  private questions(p: Person): { key: string; text: string; /** In the list, where the whole of it is too long. */ short?: string; ask: () => Answer }[] {
    const k = this.k;
    const V = k.victim;
    const city = this.h.city;
    const now = this.h.now();
    const [a, b] = this.window();
    // The night is behind: told as yesterday once the day has come.
    const past = now >= 24 * 3600 + 5 * 3600;
    const span = this.lastSeen ? a === T0 ? 'позавчера вечером' : `позавчера с ${hhmm(a)} до ${hhmm(b)}` : a === T0 ? (past ? 'вчера вечером' : 'этим вечером') : `${past && a < 24 * 3600 ? 'вчера ' : ''}с ${hhmm(a)} до ${hhmm(b)}`;
    const sus = k.suspects.find((s) => s.p === p);
    const out: { key: string; text: string; short?: string; ask: () => Answer }[] = [];
    out.push(...(this.h.doorAsk?.(p) ?? []));
    if (this.h.doorOnly?.(p)) return out;
    // First of all, who he is: nothing else is asked of a man without a name.
    if (!this.introduced(p)) return [{
      key: 'name', text: this.h.inDoorway?.(p) ? 'Как вас зовут?' : 'Полиция, веду расследование. Как вас зовут?',
      ask: () => { this.meet(p); return { text: `${p.name}.`, tags: [], self: { name: p.name } }; },
    }];
    if (this.ruling.missing || (k.lost && p === V)) return [...out, ...this.search.asks(p)];
    // His prints (and a swab), by consent: to rule him out. Who gives them and who does not: swab.ts. Once his secret is out he is asked anew.
    const open = this.truth.stage(p) === '+', again = open && this.wasAsked(`${p.id}:dna`);
    if (p !== V && !this.ruling.quiet && !this.sampleOf(p) && this.arrested !== p) out.push({
      key: again ? 'dna+' : 'dna', text: again ? 'Теперь сдадите образец и отпечатки?' : this.dnaTraces().length ? 'Сдадите образец ДНК и отпечатки пальцев? Это минута.' : 'Дадите откатать отпечатки пальцев? Чтобы исключить ваши.', short: again ? undefined : this.dnaTraces().length ? 'Сдадите ДНК и отпечатки пальцев?' : 'Дадите откатать отпечатки?', ask: () => {
        if (refuses(k, city, p, open)) { this.refused.add(p.id); return { text: refusal(k, p), tags: [] }; }
        this.takeSample(p);
        return { text: again ? 'Берите. Вы и так уже всё знаете.' : 'Берите. Мне скрывать нечего.', tags: [] };
      },
    });
    // He was missing first: those questions stay, and the evening asked about is the one before last.
    const L = this.lastSeen, eve = L?.then ?? city, me = L ? L.then.people[p.id] : p, till = L ? EVE : now;
    if (k.lost) out.push(...this.search.asks(p));
    // No name for the dead yet: whoever lives by or knew the victim can give it.
    const near = !k.street && ((p === k.caller && !k.moved) || k.heard.has(p.id)), tied = p.links.some((x) => x.to === V.id) || V.links.some((x) => x.to === p.id);
    const sameHouse = p.home !== null && city.units[p.home].b === (k.street ? k.unit.b : k.b.id), own = !!k.street && p.gang !== undefined && p.gang === V.gang;
    /** One of hers, not only a neighbour. How much this one knows of the dead: from his own chance, the same whenever he is asked. */
    const close = own || [...p.links.filter((x) => x.to === V.id), ...V.links.filter((x) => x.to === p.id)].some((x) => !/сосед/.test(x.kind)), lore = loreOf(city, p, k.n);
    if (!this.identified && p !== V && k.clues.some((c) => c.kind === 'body' && c.seen)) out.push({
      key: 'victim', text: k.moved ? `Вот снимок. ${he(V, 'Этого мужчину', 'Эту женщину')} нашли ${/^Парк/.test(k.address) ? 'в парке' : 'в роще'}. Кто это?` : `${k.street ? `${cap(placeOfIt(k))},` : `По адресу ${k.address}`} ${he(V, 'погиб мужчина', 'погибла женщина')}, на вид около ${Math.round(V.age / 5) * 5}. Кто ${he(V, 'он', 'она')}?`, short: `Кто ${he(V, 'этот погибший', 'эта погибшая')}?`,
      ask: () => {
        // His own say who he is; the ones he was at war with do not.
        if (own) { this.identify(false, p); return { text: `${V.name}. ${he(V, 'Наш', 'Наша')}. Больше ничего не скажу.`, tags: [] }; }
        const f = he(V, 'его', 'её');
        // Those of the same house know at least the door.
        if (this.trace.knows(p)) { this.identify(false, p); return { text: `Господи. Это ${V.name}, ${k.house ? 'из соседнего дома' : `${k.unit.label}, ${k.unit.floor + 1} этаж`}. ${he(V, 'Жил один', 'Жила одна')}.`, tags: [] }; }
        if (lore < (close ? 1 : near || tied ? 0.7 : sameHouse ? 0.25 : 0)) {
          this.identify(false, p);
          return { text: `Это ${V.name}. ${he(V, 'Жил один', 'Жила одна')}.`, tags: [] };
        }
        if (near || tied) return { text: lore < 0.9 ? `Зовут вроде ${V.name.split(' ')[0]}. А фамилию не скажу, не спрашивал${he(p, '', 'а')}.` : `В лицо ${f} знаю, а как зовут — нет. Здоровались, и всё.`, tags: [] };
        return { text: sameHouse ? `В лицо ${f} знаю, а как зовут — нет. Спросите соседей поближе.` : k.moved ? 'Впервые вижу.' : 'Не знаю, кто там жил.', tags: [] };
      },
    });
    if (!L && p !== V && (this.identified || k.clues.some((c) => c.kind === 'body' && c.seen))) out.push({
      key: 'vjob', text: `Что вы знаете о ${he(V, 'погибшем', 'погибшей')}?`,
      ask: () => {
        const r = new Rng(city.seed * 19 + p.id * 37 + k.n), knows = (friend: number, by: number, house: number) => r.next() < (close ? friend : near || tied ? by : sameHouse ? house : 0);
        const parts: string[] = [], j = V.job, at = j && placeIn(j.where, 'where');
        if (knows(0.95, 0.5, 0.15)) {
          learnField(world(), V.id, 'work', { text: j ? `${cap(j.title)}, ${j.where}.` : `${cap(V.status)}.`, src: `со слов: ${p.name}`, n: k.n });
          parts.push(j ? (V.status === 'студент' ? `${he(V, 'Учился', 'Училась')} ${at}.` : `${cap(j.title)}, ${he(V, 'работал', 'работала')} ${at}.`)
            : V.status === 'пенсионер' ? `Уже не ${he(V, 'работал', 'работала')}, на пенсии.` : V.status === 'безработный' ? `${he(V, 'Сидел', 'Сидела')} без работы.` : `${cap(V.status)}.`);
        }
        if (knows(0.9, 0.7, 0.3)) parts.push(`${he(V, 'Жил один', 'Жила одна')}.`);
        if (knows(0.85, 0.25, 0.05)) parts.push(`Телефон ${he(V, 'его', 'её')} у меня записан: 555-${String(1000 + ((V.id * 7919 + city.seed) % 9000))}.`);
        if (!parts.length) return { text: near || tied || sameHouse ? 'Почти ничего. Виделись мельком, и всё.' : `Ничего. Я ${he(V, 'его', 'её')} не ${he(p, 'знал', 'знала')}.`, tags: [] };
        return { text: parts.join(' '), tags: [] };
      },
    });
    if (!L && this.known.has(V.id) && p !== V) out.push({
      key: 'knew', text: `Вы знали ${he(V, 'погибшего', 'погибшую')}?`, ask: () => {
        const own = p.links.find((x) => x.to === V.id);
        const link = own ? { a: p, b: V, kind: own.kind } : undefined;
        if (sus) return { text: sus.says ?? motiveSays(sus.motive, p, V), tags: [], link: { a: p, b: V, kind: /^(в ссоре|любовни|из )/.test(own?.kind ?? '') ? he(V, 'знакомый', 'знакомая') : own?.kind ?? he(V, 'знакомый', 'знакомая') } };
        const l = V.links.find((x) => x.to === p.id);
        if (!l && sameHouse) return { text: `Только в лицо: живём в одном доме.`, tags: [], link: { a: p, b: V, kind: 'в лицо, один дом' } };
        if (!l && near) return { text: 'По-соседски: здоровались, не больше.', tags: [], link: { a: p, b: V, kind: 'в лицо, по соседству' } };
        if (!l) return { text: `Нет. Не знал${he(p, '', 'а')} ${he(V, 'его', 'её')}.`, tags: [] };
        if (/сосед/.test(l.kind)) return { text: `${cap(he(V, 'сосед', 'соседка'))}. ${k.house ? 'Здоровались через забор' : 'Здоровались на лестнице'}, иногда болтали.`, tags: [], link };
        if (/друг|подруга/.test(l.kind)) return { text: `Мы дружили. Не могу поверить.`, tags: [], link };
        if (/коллега/.test(l.kind)) return { text: 'Работали вместе.', tags: [], link };
        return { text: `${cap(l.kind)}.`, tags: [], link };
      },
    });
    // Of everyone who knew her. In a case from before there were secrets nobody was asked.
    if (this.truth.on && this.known.has(V.id) && p !== V && (sus || tied) && (!k.moved || this.trace.known)) out.push({
      key: `last${this.truth.excused(p).flat ? '~' : ''}`, text: k.street ? `Бываете ${placeOfIt(k)}?` : 'Когда вы были там в последний раз?', ask: () => ({ text: wordOn(this.askCtx(p), 'flat').say, tags: [] }),
    });
    out.push(...this.truth.asks(p), ...this.missing.asks(p), ...this.silence.asks(p));
    // Once the call has been seen.
    const rung = k.street && this.notes.some((n) => n.key === `calls:${k.killer.id}` || n.key === `calls:${k.street!.order?.boss}`) ? orderAsk(k, city, p) : null;
    if (rung) out.push(rung);
    const claim = this.truth.stays(p);
    // The exact hours are asked about anew, whatever was said of the rough ones.
    const hour = `${this.autopsy.told ? `${a}!` : a}${this.truth.stage(p)}`;
    // Once he has said where he was, its place is taken by who can bear it out.
    if (!this.asked.has(`${p.id}:where:${hour}`) || p === V) out.push({
      key: `where:${hour}`, text: `Где вы были ${span}?`, ask: () => { const t = tellEvening(eve, me, a, b, till, { stays: claim, narrow: a !== T0 }); return { text: t, tags: [], self: { eve: t } }; },
    });
    // More than one place in it: then by the hours.
    if (this.asked.has(`${p.id}:where:${hour}`) && evening(eve, me, a, Math.min(b, till), claim).length > 1) out.push({
      key: `when:${hour}`, text: 'Во сколько это было? Хотя бы примерно.', ask: () => { const t = tellEvening(eve, me, a, b, till, { stays: claim, exact: true }); return { text: t, tags: [], self: { eve: t } }; },
    });
    if (L && sledgeOn(k) && p !== V && this.asked.has(`${p.id}:where:${hour}`)) out.push(...this.truth.sledAsks(p));
    if (p !== V && !L) out.push({
      key: 'job', text: 'Чем вы занимаетесь?', ask: () => {
        const t = p.job ? `${cap(p.job.title)}, ${p.job.where}.${p.status === 'работает' ? ` Смена ${hhmm(p.job.from)}–${hhmm(p.job.to)}.` : ''}` : `${cap(p.status)}.`;
        const at = p.job && placeIn(p.job.where, 'where');
        const say = !p.job ? { пенсионер: 'На пенсии я.', безработный: 'Сейчас без работы. Ищу.' }[p.status as string] ?? t
          : p.status === 'студент' ? `Учусь ${at}.`
          : `Я ${p.job.title}, работаю ${at}.${p.status === 'работает' ? ` Смена с ${hhmm(p.job.from)} до ${hhmm(p.job.to)}.` : ''}`;
        return { text: say, tags: [], self: { work: t } };
      },
    });
    if (this.asked.has(`${p.id}:where:${hour}`)) out.push({
      key: `alibi:${hour}`, text: 'Кто может это подтвердить?', ask: () => {
        const ws = L ? witnessesFor(eve, me, a, b, till, claim).filter((q) => q.id < eve.base && q.id !== V.id).map((q) => city.people[q.id]) : this.truth.witnesses(p, a, b, now).filter((q) => q !== V);
        return { text: tellWitnesses(city, p, ws, evening(eve, me, a, Math.min(b, till), claim)), tags: [], who: ws };
      },
    });
    // The district officer: complaints that came to him from her, and what he did with them.
    if (/участков/.test(p.job?.title ?? '') && this.known.has(V.id)) out.push({
      key: 'complaint', text: `Поступали от ${nameIn(V, 'gen')} заявления?`, ask: () => {
        const i = k.suspects.findIndex((x) => x.motive === 'grudge' && (!x.seen || x.seen.includes('talk') || x.seen.includes('paper')));
        if (i < 0) return { text: `Нет. От ${he(V, 'него', 'неё')} ко мне ничего не поступало.`, tags: [] };
        const g = k.suspects[i].p;
        return { text: `Было. ${he(V, 'Жаловался', 'Жаловалась')} на ${nameIn(g, 'acc')}: угрозы, крики на весь подъезд. Я ${he(p, 'ходил', 'ходила')} к ${he(g, 'нему', 'ней')}, ${he(g, 'он', 'она')} всё ${he(g, 'отрицал', 'отрицала')}. Дальше беседы не пошло.`, tags: k.papers[i].tags, who: [g] };
      },
    });
    // The pictures off the cameras: whose face is this?
    for (const s of this.tapes.noted.filter((q) => q.face && !this.tapes.named(q.p)).slice(-3)) {
      const q = s.p, n = this.notes.find((x) => x.key === `cam:${q.id}`);
      if (!n) continue;
      out.push({
        key: `photo:${q.id}`, text: `Вот снимок с камеры, ${hhmm(s.hits[0].t)}. Знаете ${he(q, 'этого человека', 'эту женщину')}?`, short: `${he(q, 'Знаете человека', 'Знаете женщину')} на снимке? (${hhmm(s.hits[0].t)})`,
        ask: () => {
          if (q === p) return { text: `Ну да, это я. А что, по улице ходить уже нельзя?`, tags: [], who: [p] };
          const link = p.links.find((x) => x.to === q.id), home = q.home !== null && p.home !== null && city.units[q.home].b === city.units[p.home].b, job = !!q.job && !!p.job && q.job.b !== null && q.job.b === p.job.b;
          const r = new Rng(city.seed * 23 + p.id * 41 + q.id).next();
          if (link || job || this.silence.names(p, q) || (home && r < 0.75)) return { text: `${he(q, 'Знаю', 'Знаю')}. Это ${q.name}${q.home === null ? '' : `, ${homeAddress(city, city.units[q.home])}`}.`, tags: [], who: [q] };
          return { text: home ? `Лицо знакомое, живёт где-то здесь. А имени не знаю.` : 'Впервые вижу.', tags: [] };
        },
      });
    }
    if (L) return out;
    out.push({
      key: 'saw', text: 'Видели или слышали что-нибудь?', ask: () => {
        const mum = hushed(k, p);
        if (mum) return { text: mum, tags: [] };
        const parts: string[] = [];
        const tags: Tag[] = [];
        const h = k.heard.get(p.id);
        if (h) parts.push(h);
        const g = k.glimpse.get(p.id);
        if (g) { parts.push(g.text); tags.push(...g.tags); }
        if (p === k.caller && k.moved) parts.push(`${he(p, 'Шёл', 'Шла')} мимо около ${hhmm(k.call - 60)}, смотрю: под деревом кто-то лежит. ${he(p, 'Думал', 'Думала')}, пьяный. ${he(p, 'Подошёл', 'Подошла')} поближе и сразу ${he(p, 'позвонил', 'позвонила')} вам. Никого рядом не было.`);
        else if (p === k.caller) parts.push(`Я и позвонил${he(p, '', 'а')} в полицию.`);
        const s = k.saw.get(p.id);
        if (s) { parts.push(s.text); tags.push(...s.tags); }
        parts.push(...this.truth.saw(p));
        return { text: parts.length ? parts.join(' ') : 'Нет. Ничего такого.', tags };
      },
    });
    out.push(...oddAsks(k, p, (key) => this.notes.some((n) => n.key === key || (key.startsWith('talk:') && n.key.startsWith(`${key}:`)))));
    if (this.known.has(V.id) && (p !== k.killer || k.stranger)) out.push({
      key: 'enemies', text: `Кто мог желать ${he(V, 'ему', 'ей')} зла?`, ask: () => {
        const g = k.gossip.get(p.id);
        if (!g?.length) return { text: `Не знаю. Врагов у ${he(V, 'него', 'неё')} вроде не было.`, tags: [] };
        return { text: g.map((f) => f.text).join(' '), tags: g.flatMap((f) => f.tags), told: g.map((f) => ({ about: city.people[f.about], text: f.text })) };
      },
    });
    if (p === k.killer && !k.stranger && this.known.has(V.id)) out.push({
      key: 'enemies', text: `Кто мог желать ${he(V, 'ему', 'ей')} зла?`, ask: () => ({ text: 'Понятия не имею. Мы не так близко общались.', tags: [] }),
    });
    return out;
  }

  private aboutQ(p: Person, s: Person): Answer {
    const k = this.k;
    const city = this.h.city;
    const now = this.h.now();
    const [a, b] = this.window();
    const parts: string[] = [];
    const tags: Tag[] = [];
    const told: { about: Person; text: string }[] = [];
    const l = p.links.find((x) => x.to === s.id), seen = this.truth.sees(p, s, Math.max(a, T0), b, now);
    if (l && !seen?.whole) parts.push(`${cap(l.kind)}.`);
    const g = (k.gossip.get(p.id) ?? []).filter((f) => f.about === s.id);
    for (const f of g) { parts.push(f.text); tags.push(...f.tags); told.push({ about: s, text: f.text }); }
    if (seen) { parts.push(seen.text); tags.push(...seen.tags); told.push({ about: s, text: seen.text }); }
    if (this.silence.names(p, s)) { const w = `${he(s, 'Он стрелял', 'Она стреляла')}. Я уже сказал${he(p, '', 'а')}.`; parts.push(w); tags.push({ cat: 'opp', about: s.id }); }
    const gun = wordOf(city, p, s, k.n);
    if (gun) { parts.push(gun); this.learnArm(s, 'word', p.name); }
    const nw = nowOf(city, p, s, now, this.truth.away(p, s, now));
    if (nw) parts.push(nw);
    if (!parts.length) parts.push(`Не знаю ${he(s, 'такого', 'такую')}.`);
    return { text: parts.join(' '), tags, told, link: l ? { a: p, b: s, kind: l.kind } : undefined, ...(seen && this.truth.on && { of: { p: s.id, clash: seen.clash, text: seen.text } }) };
  }

  /** Keys: the dialogue box first (E/Space go on, digits pick, Esc leaves). True if the key was used. */
  key(code: string, repeat = false): boolean {
    // A held key turns no pages: what is said is read at his own pace.
    if (this.solved.open) { if (!repeat) this.solved.key(code); return true; }
    const sheet = this.paper.open ? this.paper : this.book.open ? this.book : null;
    if (sheet) { if (!repeat) sheet.key(code); return true; }
    if (repeat && (this.dlg.open || this.eyeOn.open) && /^(KeyE|Space|Enter|Digit\d)$/.test(code)) return true;
    if (this.solved.open || !this.shopEl.hidden) {
      if (code === 'Escape') this.shopEl.hidden = true;
      return true;
    }
    if (this.eyeOn.key(code)) return true;
    if (code === 'KeyB' && !this.dlg.open) { this.toggleBoard(); return true; }
    if (code === 'KeyR' && !repeat && (this.radio.out || (!this.busy && this.radio.ready))) { if (this.radio.out) this.radio.shut(); else this.radio.open(); return true; }
    // The board open: Esc closes it, Q and E go through its tabs, nothing walks.
    if (!this.board.hidden) { if (code === 'Escape' || code === 'KeyB') this.toggleBoard(false); else if (!repeat && (code === 'KeyQ' || code === 'KeyE')) stepTab(this, code === 'KeyE' ? 1 : -1); return true; }
    return this.dlg.key(code);
  }
  /** The player's wall has keys of its own (Tab, F, Ctrl+Z), before the town's. */
  wallKey(e: KeyboardEvent) { return this.boardOpen && this.tab === 'wall' && !this.eyeOn.open && !this.solved.open && this.shopEl.hidden && wallKey(this, e); }
  get busy() { return this.tapes.up || this.paper.open || this.book.open || this.dlg.open || this.eyeOn.open || this.solved.open || !this.shopEl.hidden || !this.board.hidden; }
  /** Screen px the board takes on the right: it is a whole screen now, opened and closed. */
  get panel() { return 0; }
  /** Screen px a talk takes at the bottom. */
  get low() { return this.dlg.low; }

  // ---- routes ----

  routeTo(x: number, y: number, label: string, spot: (Spot & { b: number }) | null = null) { this.route = { x, y, label, path: null, inner: null, at: -1, spot }; }
  /** To a house; with a flat, on to its door, up the stairs. */
  routeToB(b: Building, label: string, unit = -1) {
    const u = unit >= 0 ? this.h.city.units[unit] : null;
    const door = u && u.kind !== 'house' && (u.floor > 0 || b.kind !== 'flat') ? unitDoor(b, u.floor, u.id) : null;
    this.routeTo(b.door.x, b.door.y, label, door ? { b: b.id, f: u!.floor, x: door.ox, y: door.oy } : null);
    if (u) this.route!.unit = u.id;
  }
  private routeToPros() {
    const b = this.courthouse;
    this.routeTo(b.door.x, b.door.y, 'pros', { b: b.id, f: this.pros.f, x: Math.floor(this.pros.x) - b.x, y: Math.floor(this.pros.y) - b.y });
  }
  private routeToScene() {
    const k = this.k;
    const pc = k.clues.find((c) => c.kind === (k.lost ? 'door' : 'patrol'))!;
    if (k.street || k.moved) { this.routeTo(Math.floor(pc.x), Math.floor(pc.y), 'scene', null); return; }
    this.routeTo(k.b.door.x, k.b.door.y, 'scene', { b: k.b.id, f: k.unit.floor, x: Math.floor(pc.x) - k.b.x, y: Math.floor(pc.y) - k.b.y });
    this.route!.unit = k.unit.id;
  }

  // ---- whose door ----

  /** The flats he is after: where the dots lead, and every address on his wall. */
  wantedUnits(): Set<number> {
    const out = new Set<number>();
    if (this.route?.unit !== undefined) out.add(this.route.unit);
    for (const key of this.wall.keys()) {
      const name = this.facts.get(key);
      if (name?.kind !== 'place') continue;
      const u = this.unitAt(key.slice('fplace:'.length));
      if (u !== undefined) out.add(u);
    }
    return out;
  }
  private addresses: Map<string, number> | null = null;
  private unitAt(address: string) {
    this.addresses ??= new Map(this.h.city.units.filter((u) => u.label).map((u) => [homeAddress(this.h.city, u), u.id]));
    return this.addresses.get(address);
  }
  /** Who lives there, as far as the department's dossier has it; the dead man only once he has a name. */
  livesAt(unit: number): string {
    if (this.home?.unit === unit) return 'ваша квартира';
    const w = world(), V = this.k.victim;
    const who = this.h.city.units[unit].residents.filter((id) => w.dossier?.[id]?.f.address && (id !== V.id || this.identified)).map((id) => this.h.city.people[id].name);
    return who.length > 2 ? `${who.slice(0, 2).join(', ')} и ещё ${who.length - 2}` : who.join(', ');
  }

  // ---- court (the talk of it: ending.ts) ----

  /** The prosecutor has taken it: the case is closed, the department has its points now. Returns what it had before. */
  accepted(pts: number, years: number): number {
    const had = meta.points, acc = this.arrested!;
    meta.points += pts;
    meta.solved++;
    saveMeta();
    this.closed = true;
    const rec = world().cases.find((e) => e.n === this.k.n);
    if (rec && this.rescue.saved !== null) rec.saved = true;
    const j = (this.jailed = this.jailCell(acc)), cot = j ? cotOf(this.h.city, j.place) : null;
    this.closeRec('guilty', j && cot ? { tier: { f: j.tier.f ?? 0, x: j.tier.x, y: j.tier.y }, cot } : null, years);
    return had;
  }
  /** After the hearing: a patrol car takes him to his cell in the county jail. */
  sentToJail(p: Person) { if (this.jailed) this.transport(p, this.h.now(), this.jailed.place); }
  /** He is brought somewhere without a car: one on its way for him turns back. */
  dropCar(p: Person) {
    const cv = this.convoys.get(p);
    if (!cv || cv.phase === 'done') return;
    cv.unit.onThere = null;
    this.squad.retire(cv.unit, this.h.now());
    cv.phase = 'done';
  }
  /** What an interrogation goes by: his evening as he tells it, and whether his prints are in the flat from another day. */
  askCtx(p: Person) {
    // Of one who was kept he is asked about the evening he was led off, come what may: that is what the cameras have.
    const { k } = this, L = this.lastSeen ?? (this.k.lost?.held ? this.k.lost : null), city = L?.then ?? this.h.city, now = L ? EVE : this.h.now(), [a, b] = L && !this.lastSeen ? [T0, EVE] : this.window(), stays = this.truth.stays(p), q = L ? L.then.people[p.id] : p;
    return {
      ...(k.lost?.dead && { grove: groveOf(this.h.city, k.lost.dead).name }), k, p, evening: tellEvening(city, q, a, b, now, { stays, narrow: a !== T0 }), home: evening(city, q, a, Math.min(b, now), stays).every((e) => e.key === 'home'),
      hid: this.truth.hid(p), excused: this.truth.excused(p), sled: this.truth.sled(p), visited: this.latents().some((l) => l.pid === p.id), span: L ? a === T0 ? 'позавчера вечером' : `позавчера с ${hhmm(a)} до ${hhmm(b)}` : a === T0 ? 'в тот вечер' : `в тот вечер с ${hhmm(a)} до ${hhmm(b)}`,
    };
  }
  /** What he says of the evening before last (hidden.ts). */
  tellThen(p: Person) { return this.askCtx(p).evening; }
  showSolved(whole = false) {
    const d = this.ending.done!, p = this.h.city.people[d.p], V = this.k.victim, next = UPGRADES.filter((u) => !u.has()).sort((a, b) => a.cost - b.cost)[0] ?? null;
    const h = Math.floor(d.took / 3600), m = Math.floor((d.took % 3600) / 60), off = () => { d.up = false; };
    this.solved.show({
      face: this.boardFace(p, 'bust', true), name: p.name, sub: he(p, 'передан в суд', 'передана в суд'),
      title: `Дело ${this.identified ? nameIn(V, 'gen') : `№ ${this.k.n}`}`,
      facts: [['От вызова до суда', `${h ? `${h} ч ` : ''}${m} мин`], ['Опрошено людей', String(d.talked)], ['Поймано на лжи', String(d.lies)], ['Признание', d.owned ? 'есть' : 'нет']],
      rows: d.rows, from: d.from, next,
      harris: this.rescue.saved !== null ? `${he(V, 'Живой', 'Живая')}. За тридцать лет я могу такие дела посчитать на пальцах. Спасибо, детектив.` : d.owned ? 'Признание, и всё сходится. Чисто сработано, детектив.' : d.rows.length > 1 ? 'Крепкое дело. Торн даже не ворчал, а он ворчит всегда.' : 'Взяли, и ладно. В следующий раз не оставляй защите щелей.',
      when: `Заседание в ${hhmm(d.at)}, второй этаж суда. Приходить не обязательно: приговор сообщат.`,
      stay: () => { off(); this.renderBoard(); }, go: () => { off(); this.nextCase(); },
    }, whole);
  }
  /** This night is over: the page again, on the next call. */
  nextCase() {
    dropNow();
    const q = new URLSearchParams(location.search);
    if (q.has('case')) q.set('case', String(this.k.n + 1));
    q.delete('day');
    location.search = q.toString();
  }

  private openShop(place: 'office' | 'home') {
    const paper = el('div', 'paper');
    paper.append(el('h2', '', place === 'office' ? 'Отдел' : 'Дом'));
    paper.append(el('div', 'row', `<span class="dim">Раскрыто дел: ${meta.solved} · отложено: ${meta.lost} · очки отдела:</span> <span style="color:#ffe2a8">${meta.points}</span>`));
    for (const u of UPGRADES.filter((x) => x.place === place)) {
      const row = el('div', 'row', `${esc(u.name)} <span class="dim">— ${esc(u.what)}</span> `);
      const b = el('span', `btn${u.has() ? ' on' : meta.points < u.cost ? ' off' : ''}`, u.has() ? 'есть' : `${u.cost}`);
      if (!u.has() && meta.points >= u.cost) b.addEventListener('click', () => { meta.points -= u.cost; u.buy(); saveMeta(); this.openShop(place); });
      row.append(b);
      paper.append(row);
    }
    const acts = el('div', 'acts');
    const close = el('span', 'btn', 'Закрыть');
    close.addEventListener('click', () => { this.shopEl.hidden = true; });
    acts.append(close);
    paper.append(acts);
    this.shopEl.innerHTML = '';
    this.shopEl.append(paper);
    this.shopEl.hidden = false;
  }
  get picksFast() { return meta.picks; }

  // ---- banner & board ----

  renderBanner() {
    const k = this.k;
    this.banner.hidden = this.closed;
    this.banner.innerHTML = '';
    // Which floor, and whose door one goes in by when the flat is over a shop.
    const where = k.moved ? 'найдено тело' : k.street ? `на улице, у входа: ${k.b.name}` : k.house ? 'частный дом' : `${k.unit.floor + 1} этаж${k.b.kind !== 'flat' ? ` · здание: ${k.b.name}` : ''}`;
    // At the scene it is known where: the floor and the house go.
    const small = this.banner.classList.contains('small');
    this.banner.append(el('div', 'what', `<span class="red">${k.lost ? this.rescue.saved !== null || this.rescue.captive ? 'Похищение' : !this.ruling.missing ? 'Убийство' : this.search.found ? he(k.victim, 'Найден', 'Найдена') : 'Пропал человек' : this.ruling.quiet ? 'Смерть' : 'Убийство'}</span> <span class="dim">· вызов ${hhmm(k.call)}${small || (k.lost && !this.search.begun) ? '' : ` · ${esc(where)}`}</span><div class="addr">${esc(k.lost && !this.search.begun ? 'Вас ждут в Отделе' : k.address)}</div>`));
    this.showQuests();
    // The way to where the quest he is on is done; one with no place of its own — to the scene.
    const q = currentQuest(this), to = (q && taskOf(this, q).where?.route) ?? 'scene';
    const on = this.route?.label === to, way = document.createElement('button');
    way.className = 'way';
    way.setAttribute('aria-label', on ? 'Убрать маршрут' : 'Проложить маршрут');
    way.setAttribute('aria-pressed', String(on));
    way.append(wayButton(on));
    // The keys stay the detective's: the button never keeps the focus a click gives it.
    way.addEventListener('mousedown', (e) => e.preventDefault());
    way.addEventListener('click', () => this.toggleWay(to));
    this.banner.append(way);
    this.bannerPlate();
  }

  /** The list under the plate: three quests come up by themselves, and the one he is on; the rest is his to say. */
  private showQuests() {
    // Handed over: only the hearing is still to come.
    const qs = quests(this).filter((q) => !this.closed || q.id === 'trial'), open = qs.filter((q) => q.a === null);
    const cur = this.closed ? open[0] ?? null : currentQuest(this);
    for (const id of [...this.inSight]) if (!open.some((q) => q.id === id)) this.inSight.delete(id);
    if (cur && !this.putAway.has(cur.id)) this.inSight.add(cur.id);
    // One he has put away keeps its place empty: nothing else comes up for it.
    const room = 3 - open.filter((q) => this.putAway.has(q.id)).length;
    for (const q of open) if (this.inSight.size < room && !this.putAway.has(q.id)) this.inSight.add(q.id);
    this.quests.set(open.filter((q) => this.inSight.has(q.id)).map((q) => {
      const t = taskOf(this, q);
      return { id: q.id, title: t.title, at: t.where && t.where.route !== 'scene' ? t.where.text : undefined, now: q.id === cur?.id };
    }), new Set(qs.filter((q) => q.a !== null).map((q) => q.id)));
  }
  /** The radio's key is worth a word: with Gus on the case, once he has said what it is for. */
  get radioDue() { return this.radio.ready && (this.mentor?.stage !== 'with' || (this.coached.has('crew') && this.forensics.sceneDue) || (this.coached.has('cams') && this.tapes.wanted) || this.forensics.waiting.length > 0 || this.takedown.wanted); }
  /** The board's key: in the first case once Gus has shown him what the board is for. */
  get boardDue() { return this.mentor?.stage === 'with' ? this.coached.has('board') : this.notes.length > 0; }
  questInSight(id: string) { return this.inSight.has(id); }
  /** The eye at a quest: in sight in the town, or put away. */
  toggleQuest(id: string) {
    if (this.inSight.delete(id)) this.putAway.add(id);
    else { this.putAway.delete(id); this.inSight.add(id); }
    this.renderBoard();
  }
  /** The quest he takes up now: it is in sight, whatever he said before. */
  pickQuest(id: string) { this.focusQ = id; this.putAway.delete(id); this.renderBoard(); }

  /**
   * A face for the board, a picture made once a size: `bust` as in a talk, `head` the head and shoulders cut out
   * of it, `small` the same for a list. Nobody, or one known only by name: a dark figure (`ahead`: made ready all the same).
   */
  private boardFaces = new Map<string, string>();
  /** The victim's face is his once he has seen the body (the board asks); anyone else's once he has met him. */
  private seenFace(p: Person | null) { return p && (p.id === this.k.victim.id || this.introduced(p)) ? p : null; }
  boardFace(p: Person | null, size: 'bust' | 'head' | 'small', ahead = false): HTMLImageElement {
    if (!ahead) p = this.seenFace(p);
    const w = { bust: 64, head: 39, small: 26 }[size];
    const n = Math.round(w * unit() * (window.devicePixelRatio || 1)), key = `${p?.id}:${size}:${n}`;
    let src = this.boardFaces.get(key);
    if (!src) {
      const [x, y, s] = size === 'bust' ? [0, 0, 128] : [25, 16, 78];
      src = this.faceCut(p, x, y, s, s, n, n);
      this.boardFaces.set(key, src);
    }
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    img.style.cssText = `width:calc(var(--u) * ${w});height:calc(var(--u) * ${w})`;
    return img;
  }

  /**
   * A piece of the 128 px bust at the very size the screen shows it, W×H of the screen's own px: whole px stay hard,
   * the rest are softened evenly (three times over with hard edges, then down with soft ones).
   */
  private faceCut(p: Person | null, x: number, y: number, w: number, h: number, W: number, H: number): string {
    const f = p ? onWall(faceCanvas(p.genome)) : unknownFace(), k = f.width / 128;
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = W; c.height = H;
    if (W % w === 0 && H % h === 0) {
      g.imageSmoothingEnabled = false;
      g.drawImage(f, x * k, y * k, w * k, h * k, 0, 0, W, H);
      return c.toDataURL();
    }
    const big = document.createElement('canvas');
    big.width = w * 3; big.height = h * 3;
    const b = big.getContext('2d')!;
    b.imageSmoothingEnabled = false;
    b.drawImage(f, x * k, y * k, w * k, h * k, 0, 0, big.width, big.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 0, 0, W, H);
    return c.toDataURL();
  }

  /** A photo for the wall's polaroid, every px of the bust kept: softened evenly where they miss the screen's. Nobody: a dark figure. */
  private photos = new Map<string, string>();
  photo(p: Person | null, ahead = false): HTMLImageElement {
    if (!ahead) p = this.seenFace(p);
    const S = unit() * POL * (window.devicePixelRatio || 1), W = Math.round(PHOTO.w * S), H = Math.round(PHOTO.h * S), id = `${p?.id}:${W}`;
    let src = this.photos.get(id);
    if (!src) {
      // Four of the bust's px to one of the polaroid's.
      src = this.faceCut(p, 14, 10, PHOTO.w * 4, PHOTO.h * 4, W, H);
      this.photos.set(id, src);
    }
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    return img;
  }

  /** Everything that shows how the case stands: the board if it is open, the banner, the partner's next line. */
  renderBoard() {
    // The banner first: it settles which quests are in sight, and the board's eyes show it.
    this.renderBanner();
    if (!this.board.hidden) drawBoard(this, this.board);
    this.coach();
  }
  get boardOpen() { return !this.board.hidden; }
  /** Open or close the board (the town stands still while it is open). */
  toggleBoard(on: boolean = this.board.hidden === true) {
    if (!on) leaveWall(this);
    this.board.hidden = !on;
    document.body.classList.toggle('board-open', on);
    this.renderBoard();
  }

  /**
   * The dispatcher gives the call. In the first case the partner has a word on each tool and rule as it comes to
   * hand (mentor.ts), unless he was told no. Nobody leads him to the answer, in any case.
   */
  private coach() {
    if (this.closed) return;
    if (!this.coached.has('call')) {
      this.coached.add('call');
      this.calls.push({ who: this.dispatcher, text: this.radio.opening() });
    }
    this.mentor?.follow(this.coached);
  }

  /** When the lab will have done with it; null — it is not there. */
  labReady(c: Clue): number | null { return this.lab.find((j) => j.c === c)?.ready ?? null; }
  clock(t: number) { return hhmm(t); }
  /** The way to a place of the case or to someone's home (`p<id>`): taken, or let go when it is the one he is on. */
  toggleWay(label: string) {
    const p = /^p\d+$/.test(label) ? this.h.city.people[Number(label.slice(1))] : null;
    if (this.route?.label === label) this.route = null;
    else if (label === 'gus') { const g = this.mentor?.at; if (g && g.b < 0) this.routeTo(Math.floor(g.x), Math.floor(g.y), 'gus'); else this.routeToScene(); }
    else if (label === 'scene') this.routeToScene();
    else if (label === 'body') { const d = lieOf(this.k); if (d) this.routeTo(Math.floor(d.cop.x), Math.floor(d.cop.y), 'body', null); }
    else if (label === 'flat') this.routeToB(this.k.b, label, this.k.unit.id);
    else if (label === 'bye' && this.farewell) { const b = this.police, a = this.farewell.at; this.routeTo(b.door.x, b.door.y, 'bye', { b: b.id, f: a.f, x: Math.floor(a.x) - b.x, y: Math.floor(a.y) - b.y }); }
    else if (/^b\d+$/.test(label)) this.routeToB(this.h.city.buildings[Number(label.slice(1))], label);
    else if (label === 'medic' || label === 'lab') { const m = label === 'lab' ? this.expert.at : this.autopsy.at; if (m) { const b = this.h.city.buildings[m.b]; this.routeTo(b.door.x, b.door.y, label, { b: b.id, f: m.f, x: Math.floor(m.x) - b.x, y: Math.floor(m.y) - b.y }); } else this.routeToB(this.police, label); }
    else if (label === 'pros') this.routeToPros();
    else if (label === 'ask') this.ending.wayUp();
    else if (label === 'cell') { const c = this.cellPlace() as Place & { k: 'in' }; this.routeTo(this.police.door.x, this.police.door.y, 'cell', { b: this.police.id, f: c.f, x: c.x, y: c.y }); }
    else if (label === 'hall') this.ending.toHall();
    else if (label === 'jail' && this.jailed) { const j = this.jailed; this.routeTo(j.b.door.x, j.b.door.y, 'jail', { b: j.b.id, ...j.tier }); }
    else if (label === 'home' && this.home) this.routeToB(this.home.b, label, this.home.unit);
    else if (label === 'office') this.routeToB(this.police, label);
    else if (p && p.home !== null) { const u = this.h.city.units[p.home]; this.routeToB(this.h.city.buildings[u.b], label, u.id); }
    this.renderBoard();
  }
  private placeRow(body: HTMLElement, name: string, b: Building, label: string, extra = '') {
    const row = el('div', 'row', `<div><span class="dim">${esc(name)}</span><br>${esc(extra || b.address)}</div>`);
    const r = el('span', `btn${this.route?.label === label ? ' on' : ''}`, this.route?.label === label ? 'маршрут ✓' : 'маршрут');
    r.addEventListener('click', () => this.toggleWay(label));
    row.append(r);
    body.append(row);
  }

  /** Beside the task: where to go, where the evidence is, the earlier cases, the week's news. */
  boardCase(body: HTMLElement) {
    const k = this.k;
    const all = body, two = el('div', 'two'), found = el('div');
    body = el('div');
    two.append(body, found);
    all.append(two);
    body.append(el('h3', '', 'Места'));
    if (!k.lost || this.search.begun) this.placeRow(body, k.lost ? `Дом ${he(k.victim, 'пропавшего', 'пропавшей')}` : this.ruling.quiet ? 'Место' : k.moved ? 'Где нашли тело' : 'Место преступления', k.b, 'scene', k.address);
    if (k.moved && this.trace.known) this.placeRow(body, 'Где убили', k.b, 'flat', homeOfVictim(k, this.h.city));
    this.placeRow(body, 'Отдел', this.police, 'office');
    if (this.farewell?.waits) this.placeRow(body, 'Гас', this.police, 'bye', 'Собирает вещи в Отделе');
    const { ready, told } = this.autopsy, by = this.lab.filter((j) => inPerson(j.c)).map((j) => j.ready).sort((a, b) => a - b)[0];
    const state = (t: number) => (this.h.now() >= t ? 'закончено' : `закончит к ${hhmm(t)}`);
    if (ready !== null) this.placeRow(body, 'Судмедэксперт', this.police, 'medic', `Доктор Крейн, Отдел${told === null ? ` · ${state(ready)}` : ''}`);
    if (by !== undefined) this.placeRow(body, 'Лаборатория', this.police, 'lab', `Майлз Картер, Отдел · ${state(by)}`);
    const lies = k.lost && lieOf(k);
    if (lies) { const r = el('div', 'row', `<div><span class="dim">Где нашли тело</span><br>${esc(groveOf(this.h.city, k.lost!.dead!).name)}</div>`), go = el('span', `btn${this.route?.label === 'body' ? ' on' : ''}`, this.route?.label === 'body' ? 'маршрут ✓' : 'маршрут'); go.addEventListener('click', () => this.toggleWay('body')); r.append(go); body.append(r); }
    if (this.rescue.held && (this.rescue.captive || this.search.flatKnown)) this.placeRow(body, 'Пустая квартира', k.lost!.b, `b${k.lost!.b.id}`, homeAddress(this.h.city, k.lost!.unit));
    if (!this.ruling.missing || this.rescue.captive) this.placeRow(body, 'Прокурор', this.courthouse, 'pros', this.courthouse.name);
    if (this.home) this.placeRow(body, 'Дом', this.home.b, 'home', homeAddress(this.h.city, this.h.city.units[this.home.unit]));
    if (this.jailed && !this.ending.trial) this.placeRow(body, 'Осуждённый', this.jailed.b, 'jail', `${this.jailed.p.name}, ${this.jailed.b.name}`);
    // Her name known (or her bank card found): the department asks her bank for the account (it takes a while).
    if (this.identified || this.notes.some((n) => n.key === 'card:bank')) {
      const bk = this.things().bank;
      const got = this.notes.some((n) => n.key === 'bank:statement');
      const row = el('div', 'row', `<div><span class="dim">Карта *${bk.last4}</span><br>${esc(bk.name)}</div>`);
      const r = el('span', 'btn', got ? 'выписка' : 'запросить');
      r.addEventListener('click', () => {
        if (!got) {
          this.h.advance(1800);
          const lines = bk.statement.map((t) => `${t.date} ${t.time} — ${t.what}${t.sum ? `: ${t.sum > 0 ? '+' : ''}${t.sum.toFixed(2).replace('.', ',')} $` : ''}`);
          const n = this.note('paper', `Выписка · ${bk.name}`, `${lines.join('\n')}\nОстаток: ${bk.balance.toFixed(2).replace('.', ',')} $`, bk.tags ?? [], 'bank:statement');
          if (n) n.doc = { paper: 'a4', body: '', st: { ...bk, holder: this.k.victim.name } };
          this.h.say('Банк прислал выписку по счёту.', 'news');
        }
        this.eyeOn.statement(bk, this.k.victim.name);
        this.renderBoard();
      });
      row.append(r);
      body.append(row);
    }
    body = all;
    // The district's earlier cases: whom it lost, and where the ones put away sit now. A lost case names no one.
    const city = this.h.city;
    const past = world().cases.filter((e) => e.n < k.n && e.verdict);
    if (past.length) {
      body.append(el('h3', '', 'Прошлые дела'));
      const jail = city.buildings.find((b) => b.kind === 'prison');
      for (const e of past) {
        const V0 = city.people[e.victim];
        const K0 = city.people[e.killer];
        if (!V0) continue;
        if (e.verdict === 'guilty' && K0 && jail && e.tier) {
          const row = el('div', 'row', `<div>${esc(V0.name)}<br><span class="dim">${e.saved ? he(V0, 'спасён', 'спасена') : 'закрыто'}: ${esc(K0.name)}, ${esc(jail.name)}${e.years ? `, ${e.years} ${yearsWord(e.years)}` : ''}</span></div>`);
          const label = `past${e.n}`;
          const r = el('span', `btn${this.route?.label === label ? ' on' : ''}`, 'маршрут');
          const tier = e.tier;
          r.addEventListener('click', () => {
            if (this.route?.label === label) this.route = null;
            else this.routeTo(jail.door.x, jail.door.y, label, { b: jail.id, ...tier });
            this.renderBoard();
          });
          row.append(r);
          body.append(row);
        } else body.append(el('div', 'row', `${esc(V0.name)}<span class="dim">${e.found ? he(V0, 'нашёлся', 'нашлась') : e.ruled ? 'закрыто: самоубийство' : 'отложено'}${e.doubt?.told !== undefined ? `<br>${esc(`${he(city.people[e.doubt.who], 'звонил', 'звонила')} ${city.people[e.doubt.who].name}: ${e.doubt.text}`)}` : ''}</span>`));
      }
    }
    // The bulletin: what the city did since the last case (the week before, on the first).
    const since = past.length ? Math.max(...past.map((e) => e.day + 1)) : Math.max(0, city.day - 7);
    const news = world().events.filter((e): e is Extract<typeof e, { k: 'news' }> => e.k === 'news' && e.day >= since && e.day < city.day);
    if (news.length) {
      body.append(el('h3', '', 'Сводка'));
      for (const e of news.slice(-12)) body.append(el('div', 'row', `<div><span class="dim">${WD_SHORT[weekday(e.day)]}</span> ${esc(e.text)}</div>`));
    }
    const gone = this.missing.list;
    if (gone.length) {
      found.append(el('h3', '', 'Пропало'));
      for (const g of gone) found.append(el('div', 'row', `<div>${esc(cap(g.text))}<br><span class="dim">${this.missing.fate(g)}</span></div>`));
    }
    const list = k.clues.filter((c) => c.seen && (c.takeable || c.taken) && c.kind !== 'body' || (c.wait && c.seen));
    if (list.length) {
      found.append(el('h3', '', 'Улики'));
      for (const c of list) found.append(el('div', 'row', `<div>${esc(cap(c.name))}<br><span class="dim">${this.forensics.stateOf(c)}${c.wait && !c.taken ? ` · ${esc(waitsAt(this, c))}` : ''}</span></div>`));
    }
  }

  /** «Камеры»: whose recordings he has, and those of them he has written down. */
  boardCams(side: HTMLElement, body: HTMLElement) {
    const { tapes } = this, watch = (text: string, at?: { cam: number; t?: number }) => { const b = el('span', 'btn', text); b.addEventListener('click', () => { this.toggleBoard(false); tapes.open(at); }); return b; };
    if (tapes.town) {
      const b = watch('Смотреть записи');
      b.classList.add('big');
      side.append(el('h3', '', 'Город'), el('div', 'row', `Камера на каждом перекрёстке. ${this.k.lost ? 'Позавчера, с' : 'С'} ${hhmm(tapes.t0)} до ${hhmm(tapes.t1)}.`), b);
    }
    side.append(el('h3', '', 'У дверей'));
    for (const id of tapes.doors) {
      const i = tapes.eyes.findIndex((e) => e.b === id), r = el('div', 'row', `<span>${esc(tapes.eyes[i].name)}</span>`);
      r.append(watch('смотреть', { cam: i }));
      side.append(r);
    }
    if (!tapes.doors.size) side.append(el('div', 'dim', 'Эти записи хранят хозяева. Их забирают на месте, у входной двери.'));
    const list = tapes.noted;
    body.append(el('h3', '', 'Кто попал в заметки'));
    if (!list.length) { body.append(el('div', 'dim', 'Пока никто. Открой запись и сними лица тех, кто проходил рядом с домом в нужное время.')); return; }
    for (const s of list) {
      const n = this.notes.find((x) => x.key === `cam:${s.p.id}`);
      if (!n) continue;
      const r = el('div', 'nt cam', `<div class="tx">${this.noteHtml(n)}</div>`), key = `n${n.id}`, on = this.wall.has(key), acts = el('div', 'acts'), pin = el('span', `btn${on ? ' on' : ''}`, on ? 'на доске ✓' : 'на доску');
      r.dataset.note = String(n.id);
      r.prepend(this.tapeFace(n)!);
      pin.addEventListener('click', () => { if (on) unpin(this, key); else pinTo(this, key); this.renderBoard(); });
      acts.append(watch('на записи', s.hits[0]), pin);
      r.append(acts);
      body.append(r);
    }
  }
  /** The picture off a camera that goes with a note: his face, or the dark figure. */
  tapeFace(n: Note): HTMLCanvasElement | null {
    if (!n.seen) return null;
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = 64;
    c.className = 'shot';
    if (n.seen.face) { g.drawImage(backdrop(), 32, 26, 64, 64, 0, 0, 64, 64); g.imageSmoothingEnabled = false; g.drawImage(faceCanvas(faceAt(this.tapes.city.people[n.seen.p], this.tapes.t0), undefined, false, wornOn(this.tapes.city.people[n.seen.p], this.tapes.t0)), 32, 15, 64, 64, 0, 0, 64, 64); }
    else g.drawImage(unknownFace(), 32, 26, 64, 64, 0, 0, 64, 64);
    return c;
  }

  /** «Суд»: what the prosecutor will ask, and what he has been answered; the talk itself is at his desk. */
  boardCharge(body: HTMLElement) {
    const acc = this.arrested, { trial, done } = this.ending;
    if (this.closed) {
      body.append(el('div', 'row', trial ? `Заседание ${this.ending.day(trial.at)} в ${hhmm(trial.at)}, второй этаж суда.` : done ? `Приговор: ${done.years} ${yearsWord(done.years)}.` : 'Дело закрыто.'));
      if (trial) this.placeRow(body, 'Прийти на заседание', this.courthouse, 'hall', this.courthouse.name);
    }
    if (!acc) { body.append(el('div', 'dim', 'Задержанных нет.')); return; }
    for (const cat of CATS) {
      const n = this.notes.find((x) => x.id === this.charge[cat]), g = this.ending.gradeOf(cat);
      body.append(el('h3', '', esc(question(cat, this.k, acc, killedAt(this.win)))));
      body.append(el('div', 'row dim', n ? esc(gist(n)) : this.charge[cat] === NO_MOTIVE ? 'Причины не было.' : 'Ещё не отвечали.'));
      if (n || this.charge[cat] === NO_MOTIVE) body.append(el('div', ['bad', 'warn', 'ok'][g], ['Прокурор не принял', 'Слабый ответ', 'Крепкий ответ'][g]));
    }
    if (this.closed) return;
    this.placeRow(body, 'Прокурор', this.courthouse, 'pros', this.courthouse.name);
    const acts = el('div', 'acts'), rel = el('span', 'btn', 'Отпустить');
    rel.addEventListener('click', () => this.release());
    acts.append(rel);
    body.append(acts);
  }

  // ---- drawing ----

  /** Those of the case who stand in the town now and are not of its people. */
  standing(): { who: Standing; b: number; f: number; x: number; y: number }[] {
    const m = this.autopsy.at, x = this.expert.at, g = this.mentor?.at, bye = this.farewell && !this.farewell.gone ? this.farewell.at : null, cop = this.k.clues.find((c) => c.kind === 'patrol'), now = this.h.now();
    return [
      ...(g && !this.closed ? [{ who: 'gus' as const, b: g.b, f: g.f, x: g.x, y: g.y }] : []),
      ...(bye ? [{ who: 'gus' as const, b: this.police.id, f: bye.f, x: bye.x, y: bye.y }] : []),
      ...(m ? [{ who: 'medic' as const, b: m.b, f: m.f, x: m.x, y: m.y }] : []),
      ...(x ? [{ who: 'lab' as const, b: x.b, f: x.f, x: x.x, y: x.y }] : []),
      ...(this.ending.prosAway ? [] : [{ who: 'pros' as const, ...this.pros }]),
      ...(cop && now >= this.k.call + 480 ? [{ who: 'cop' as const, b: cop.b, f: cop.f, x: cop.x, y: cop.y }] : []),
    ];
  }

  /** On a floor in sight, the one he is on or one seen in through an open door: what lies there, who stands there for the case. */
  drawFloor(S: Ctx, vx: number, vy: number, b: number, f: number, drawPerson: (x: number, y: number, who: 'cop' | 'pros' | 'medic' | 'lab' | 'judge') => void) {
    const { city } = this.h;
    for (const q of this.ending.figures(b, f)) drawPerson(q.x * T - vx, q.y * T - vy, q.who);
    if (b === this.pros.b && f === this.pros.f && !this.ending.prosAway) drawPerson(this.pros.x * T - vx, this.pros.y * T - vy, 'pros');
    const medic = this.medicOn(b, f), lab = this.expert.at;
    if (medic) drawPerson(medic.x * T - vx, medic.y * T - vy, 'medic');
    if (lab && lab.b === b && lab.f === f) drawPerson(lab.x * T - vx, lab.y * T - vy, 'lab');
    this.forensics.drawFloor(S, vx, vy, b, f);
    const stain = this.hunt.on ? this.k.lost!.dead!.stain : null;
    if (stain && stain.b === b && stain.f === f) drawStain(S, stain, vx, vy);
    // A sled in the corner of a home, till it is taken.
    if ((this.k.moved?.sled || this.hunt.on) && b >= 0) for (const id of city.buildings[b].units) {
      const s = sledgeAt(this.k, city, id);
      if (s && s.f === f && !this.k.clues.some((c) => c.kind === 'sledge' && c.taken && c.wait?.unit === id)) drawSledge(S, s, vx, vy);
    }
    for (const a of this.armsIn(b, f)) {
      const x = Math.round(a.x * T - vx), y = Math.round(a.y * T - vy), r = (c: string, dx: number, dy: number, w: number, h: number) => { S.fillStyle = c; S.fillRect(x + dx, y + dy, w, h); };
      if (this.armOf(a.p).includes('кобура')) { r('#1c120c', -4, -3, 8, 6); r('#6a4428', -3, -2, 6, 2); r('#8a5c38', -3, -2, 5, 1); r('#6a4428', -3, 0, 3, 2); r('#c8b070', 1, -1, 1, 1); }
      else { r('#1a1410', -4, -3, 8, 6); r('#a03a2a', -3, -2, 6, 4); r('#e8d8a0', -3, -1, 6, 1); r('#d8a840', 0, -2, 1, 1); r('#d8a840', 2, -2, 1, 1); }
    }
    for (const s of this.homeHere()) if (s.b === b && s.f === f && this.lookedAt.has(s.id)) tick(S, Math.round(s.x * T - vx), Math.round(s.y * T - vy));
    const lost = b === this.police.id && f === 0 ? this.fallenAt : null;
    if (lost) drawFallen(S, (lost.x - 0.5) * T - vx, (lost.y - 0.9) * T - vy, world().fallen!.length);
    this.mentor?.draw(S, vx, vy, b, f);
    const book = this.bookAt;
    if (book && b === book.b && f === book.f) drawShut(S, book.x * T - vx, book.y * T - vy);
    this.farewell?.draw(S, vx, vy, b, f);
    for (const c of this.k.clues) {
      if (c.b !== b || c.f !== f) continue;
      const px = Math.round(c.x * T - vx);
      const py = Math.round(c.y * T - vy);
      if (c.kind === 'patrol') { if (this.h.now() >= this.k.call + 480) drawPerson(c.x * T - vx, c.y * T - vy, 'cop'); continue; }
      if (!c.taken) drawThing(S, c, px, py, this.k.weapon);
      // Read already: a small tick; evidence has its own card (forensics.ts).
      if (c.seen && c.kind === 'spot') tick(S, px, py);
    }
  }

  /** A scene out in the street: what is on the pavement, under the feet of all who go there. */
  drawStreet(g: Ctx, vx: number, vy: number, realT: number, drawPerson: (x: number, y: number, who: 'cop') => void) {
    const { k } = this;
    const lies = lieOf(k);
    if (lies) {
      const bc = k.clues.find((c) => c.kind === 'body')!, { cop } = lies;
      if (k.moved) drawTrack(g, lies, vx, vy);
      if (!bc.taken && !this.forensics.wrapped) drawCorpse(g, Math.round(bc.x * T - vx), Math.round(bc.y * T - vy), lies.side, k.moved ? { ...k.victim, coat: INDOOR } : k.victim, 'back', { seed: k.n * 7919 + k.victim.id, dry: true });
      this.forensics.drawFloor(g, vx, vy, -1, 0);
      if (this.h.now() >= k.call + 480) drawPerson(cop.x * T - vx, cop.y * T - vy, 'cop');
      return;
    }
    if (!k.street) return;
    groundOf(g, k.street, vx, vy);
    this.forensics.drawFloor(g, vx, vy, -1, 0);
    for (const c of k.clues) if (c.b < 0 && !c.taken && c.kind === 'spot') {
      const px = Math.round(c.x * T - vx), py = Math.round(c.y * T - vy);
      drawThing(g, c, px, py, k.weapon);
      if (c.seen) tick(g, px, py);
    }
    if (!k.clues.find((c) => c.kind === 'casing')!.taken) casingsOf(g, k.street, vx, vy);
    if (this.h.now() < k.call + 480) return;
    const cop = k.clues.find((c) => c.kind === 'patrol')!;
    tapeOf(g, k.street, vx, vy, realT);
    drawPerson(cop.x * T - vx, cop.y * T - vy, 'cop');
  }

  /** After the night shading: the route. */
  overlay(S: Ctx, vx: number, vy: number, realT: number) {
    const city = this.h.city;
    const d = this.h.det;
    if (this.route) {
      const r = this.route;
      if (!r.path || realT - r.at > 0.5) {
        // Indoors: through this house's corridors and stairs (to the spot, or out to the street door).
        const B = d.b >= 0 ? city.buildings[d.b] : null;
        const here: Spot | null = B ? { f: d.f, x: Math.floor(d.x) - B.x, y: Math.floor(d.y) - B.y, half: d.half } : null;
        const sameHouse = !!B && r.spot?.b === B.id;
        r.inner = B && here ? indoorPath(B, here, sameHouse ? r.spot! : 'door') : null;
        r.path = sameHouse ? new Int32Array(0) : findPath(city, B ? B.door : { x: Math.floor(d.x), y: Math.floor(d.y) }, { x: r.x, y: r.y });
        r.at = realT;
      }
      // Dots running toward the place, every other tile.
      const ph = Math.floor(realT * 4) % 2;
      const dot = (tx: number, ty: number) => {
        const x = Math.round(tx * T + T / 2 - vx);
        const y = Math.round(ty * T + T / 2 - vy);
        if (x < -4 || y < -4 || x > S.canvas.width + 4 || y > S.canvas.height + 4) return;
        S.fillStyle = 'rgba(40,24,6,0.6)';
        S.fillRect(x - 2, y - 2, 4, 4);
        S.fillStyle = '#ffd678';
        S.fillRect(x - 1, y - 1, 2, 2);
      };
      if (r.inner && d.b >= 0) {
        const B = city.buildings[d.b];
        const n = B.w * B.h;
        for (let i = 1; i < r.inner.length; i++) {
          if ((i + ph) % 2) continue;
          const v = r.inner[i];
          // Only the steps on the floor in view.
          if (Math.floor(v / n) >> 1 !== d.f) continue;
          const loc = v % n;
          dot(B.x + (loc % B.w), B.y + Math.floor(loc / B.w));
        }
      }
      if (d.b < 0 || !r.spot || r.spot.b !== d.b) for (let i = 1; i < r.path.length; i++) if (!((i + ph) % 2)) dot(r.path[i] % MW, Math.floor(r.path[i] / MW));
      // The ring: on the spot when it is on this floor, else at the house's street door.
      const B = r.spot ? city.buildings[r.spot.b] : null;
      const [rx, ry] = B && r.spot && d.b === B.id && d.f === r.spot.f ? [B.x + r.spot.x, B.y + r.spot.y] : [r.x, r.y];
      // Inside that house on another floor: no ring at the door behind him — the dots lead on.
      if (!(B && r.spot && d.b === B.id && d.f !== r.spot.f)) {
        const pulse = 4 + (Math.sin(realT * 4) + 1) * 2;
        S.strokeStyle = 'rgba(255,214,120,0.9)';
        S.beginPath();
        S.arc(rx * T + T / 2 - vx, ry * T + T / 2 - vy, pulse + 3, 0, Math.PI * 2);
        S.stroke();
      }
    }
  }
  /** Where the mark goes over the target in reach (world tiles, its tip), or null. */
  markAt(target: Target | null): { x: number; y: number; up: number } | null {
    if (!target || this.busy) return null;
    const [x, y] = target.k === 'clue' ? [target.c.x, target.c.y] : [target.x, target.y];
    return { x, y, up: target.k === 'clue' ? 5 : 14 };
  }
  /** A body on the floor, lying across: arms flung out, a dark pool spreading from the head. */
  drawCorpse(g: Ctx, px: number, py: number, p: Person) {
    // What he wore when he was killed: a uniform if on shift.
    const { side, pose, x, y } = this.k.body;
    const b = this.k.b, fl = b.floors[this.k.street ? 0 : this.k.unit.floor], street = this.k.street;
    const free = (dx: number, dy: number) => { if (street) return this.h.city.ground[Math.floor(y + dy) * MW + Math.floor(x + dx)] === GD.WALK; const lx = x + dx, ly = y + dy; return lx >= 0 && ly >= 0 && lx < b.w && ly < b.h && fl.t[ly * b.w + lx] === FT.FLOOR && !fl.solid[ly * b.w + lx]; };
    if (this.k.moved) drawSmear(g, this.k, Math.round(px) - Math.round((x + 0.5) * T), Math.round(py) - Math.round((y + 0.5) * T));
    drawCorpse(g, px, py, side, { ...p, coat: lookAt(p, this.k.tk).coat }, pose ?? 'sprawl', { seed: this.k.n * 7919 + p.id, free, gone: !!this.k.moved || this.forensics.wrapped || this.forensics.cleared, dry: this.k.hand.way === 'cord' });
  }

}

/** Standing on the tier before this cell, where the route to it ends. */
export const atBars = (d: { x: number; y: number; f: number }, b: Building, tier: CaseRec['tier']) => !!tier && d.f === tier.f && Math.hypot(d.x - b.x - tier.x - 0.5, d.y - b.y - tier.y - 0.5) <= 1.3;

/** A table in a flat one can walk up to, best a desk: the spot on it nearest to where he would stand. */
export function tableAt(b: Building, u: City['units'][number]): { x: number; y: number; b: number; f: number } | null {
  const fl = b.floors[u.floor], RANK_T = ['desk', 'table', 'table2', 'coffee', 'dresser', 'nightstand', 'counter', 'bookshelf'];
  const own = (x: number, y: number) => { const r = fl.room[y * b.w + x]; return r >= 0 && fl.rooms[r].unit === u.id; };
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && own(x, y) && fl.t[y * b.w + x] === FT.FLOOR && !fl.solid[y * b.w + x];
  const rank = (k: string) => { const i = RANK_T.indexOf(k); return i < 0 ? 99 : i; };
  for (const p of fl.furn.filter((q) => own(q.x, q.y) && RANK_T.includes(q.kind)).sort((x, y) => rank(x.kind) - rank(y.kind)))
    for (let y = p.y - 1; y <= p.y + p.h; y++) for (let x = p.x - 1; x <= p.x + p.w; x++) {
      // Beside it, not at its corner.
      if (!free(x, y) || (x < p.x || x >= p.x + p.w) === (y < p.y || y >= p.y + p.h) || !indoorPath(b, 'door', { f: u.floor, x, y })) continue;
      return { b: b.id, f: u.floor, x: b.x + Math.max(p.x, Math.min(p.x + p.w - 1, x)) + 0.5, y: b.y + Math.max(p.y, Math.min(p.y + p.h - 1, y)) + 0.5 };
    }
  return null;
}

/**
 * The duty prosecutor's place: at a desk in an office of the court's ground floor (the court works by
 * day; the duty office by night), on a tile one can walk up to from the street door.
 */
function prosSpot(b: Building): { b: number; f: number; x: number; y: number } {
  const fl = b.floors[0];
  const free = (x: number, y: number) => x > 0 && y > 0 && x < b.w - 1 && y < b.h - 1 && fl.t[y * b.w + x] === 2 && !fl.solid[y * b.w + x];
  const desks = fl.furn.filter((p) => p.kind === 'desk' || p.kind === 'counter');
  // Right at a desk's edge (side by side, not across a corner).
  const byDesk = (x: number, y: number) => desks.some((p) =>
    (x >= p.x && x < p.x + p.w && (y === p.y - 1 || y === p.y + p.h)) || (y >= p.y && y < p.y + p.h && (x === p.x - 1 || x === p.x + p.w)));
  const rooms = ['office', 'lobby', 'precinct'];
  for (const type of rooms)
    for (let y = 1; y < b.h - 1; y++)
      for (let x = 1; x < b.w - 1; x++) {
        const ri = fl.room[y * b.w + x];
        if (ri < 0 || fl.rooms[ri].type !== type || !free(x, y) || !byDesk(x, y)) continue;
        if (indoorPath(b, 'door', { f: 0, x, y })) return { b: b.id, f: 0, x: b.x + x + 0.5, y: b.y + y + 0.5 };
      }
  return { b: b.id, f: 0, x: b.door.x + 0.5, y: b.door.y + (b.front === 'S' ? -1.5 : 2.5) };
}


/** Looked at already. */
function tick(S: Ctx, px: number, py: number) { S.fillStyle = '#e8c040'; S.fillRect(px + 4, py - 6, 3, 3); S.fillStyle = '#7a5a10'; S.fillRect(px + 4, py - 4, 3, 1); }
/** What she had on at home, light against the snow: no coat (moved.ts). */
const INDOOR = '#b8a8c4';
function drawThing(S: Ctx, c: Clue, px: number, py: number, weapon: string) {
  const r = (col: string, x: number, y: number, w: number, h: number) => { S.fillStyle = col; S.fillRect(px + x, py + y, w, h); };
  switch (c.kind) {
    case 'weapon':
      if (weapon === 'молоток') { r('#7a5230', -1, -1, 6, 2); r('#9aa0a8', -4, -3, 3, 6); r('#6a0c10', -4, 2, 2, 1); break; }
      if (weapon === 'винная бутылка') { r('#1f4a2c', -4, -2, 6, 4); r('#2f6a40', -3, -1, 4, 1); r('#1f4a2c', 2, -1, 3, 2); r('#6a0c10', -4, 2, 2, 1); break; }
      if (weapon === 'шнур от торшера') { r('#15151a', -5, 1, 4, 1); r('#15151a', -2, -1, 1, 3); r('#15151a', -2, -2, 5, 1); r('#15151a', 2, -1, 1, 3); r('#15151a', 3, 1, 3, 1); r('#c87838', 5, 0, 1, 1); break; }
      if (weapon === 'кухонный нож') { r('#c8ccd4', -3, 0, 5, 1); r('#3a2414', 2, -1, 3, 2); r('#6a0c10', -1, 1, 2, 1); }
      else { r('#8a6a2a', -1, -3, 3, 6); r('#c8a050', 0, -3, 1, 5); r('#6a0c10', 1, 2, 2, 1); }
      break;
    case 'phone': r('#101018', -1, -2, 3, 5); r('#4a78c8', 0, -1, 1, 2); break;
    // On furniture the furniture is the mark; on the floor, the thing itself.
    case 'spot':
      if (c.name.startsWith('Телефон')) { r('#101018', -1, -2, 3, 5); r('#4a78c8', 0, -1, 1, 2); }
      else if (c.name.startsWith('Кошел')) { r('#5a3418', -2, -1, 4, 3); r('#8a5a30', -1, -1, 2, 1); }
      else if (c.name.startsWith('Вещи')) { r('#101018', -3, -2, 2, 4); r('#5a3418', 1, -1, 3, 3); }
      else if (c.name.endsWith('на полу')) { r('#e8e4d8', -2, -2, 4, 5); r('#8a8478', -1, 0, 2, 1); }
      break;
    case 'papers': r('#d8d2c0', -3, -2, 5, 4); r('#ebe6d8', -1, -1, 5, 4); r('#8a8478', 0, 0, 3, 1); r('#8a8478', 0, 2, 2, 1); break;
    case 'casing': r('#e0b050', -1, 0, 2, 1); r('#8a6420', 1, 0, 1, 1); break;
    case 'torn': r('#1c1614', -1, -1, 2, 2); r('#8a7a68', 0, 0, 1, 1); break;
    case 'mess': r('#4a2c18', -5, -4, 8, 6); r('#1c100a', -4, -3, 6, 4); r('#d8d2c0', 2, 1, 4, 3); r('#5a3a44', -3, 2, 4, 2); break;
    // The furniture stands there: only the clean patch on it.
    case 'dust': r('#8a8078', -4, -2, 8, 4); r('#3a2416', -2, -1, 5, 2); break;
    case 'washed': r('#e8e4dc', -1, -1, 3, 2); r('#8fc4e8', 2, 1, 1, 1); break;
    case 'block': r('#6a4428', -2, -1, 4, 3); r('#15151a', -2, -2, 1, 1); r('#15151a', 0, -2, 1, 1); r('#15151a', 1, -2, 1, 1); break;
    case 'cups': r('#e8e4dc', -3, -1, 2, 2); r('#e8e4dc', 1, 0, 2, 2); r('#5a3a1a', 2, 0, 1, 1); break;
    // A wet sole on the floor: the tread in short bars, the heel apart.
    case 'print': case 'print2': r('#3a3a44', -2, -4, 4, 5); r('#4a4a56', -1, -3, 2, 1); r('#4a4a56', -1, -1, 2, 1); r('#3a3a44', -2, 2, 4, 3); r('#4a4a56', -1, 3, 2, 1); break;
  }
}


/**
 * The game: a living city, a murder a night. Lab parameters still work: /lab/city.html?seed=7
 * WASD — walk (stairs too), Shift — faster, T — torch, C — camera cones,
 * R — floor plans of every building, 1/2/3 — clock speed, wheel — zoom, click a person — his card,
 * E — action (pet the stray beside you, else open/shut the door), F — context menu of whatever is beside you
 * (an animal: pet, feed, send away; a door: key, lockpick, kick, knock). Every kind of thing gets one. 4 — a whole day in minutes. Public doors open by themselves.
 * F1 — the detective's notebook: how the work is done (the town stands still).
 * Tab — the whole map (the town stands still; click to set a mark), B — the board, M — sound on/off.
 */
import '@fontsource/ibm-plex-mono/400.css';
import './city.css';
import { loaded, stage } from './loading';
import { loadLayers } from '../render/portrait/bust';
import { pixelText } from './font';
import { Rng } from '../core/rng';
import {
  FT, GD, weekday, MH, MW, T, inMap, streetLabel, streetNear,
  type Building, type Person, type Place,
  lookAt, onShift, signalAt, restOn, clearOfThin, SPEED,
} from './gen';
import type { Side } from '../core/types';
import { fromDoor, locate, locateThen, realize, stairStep, stairZone, stayAt, toDoor, type Spot as Tile } from './move';
import { castCard, type Standing } from './castcard';
import { Squad } from './game/squad';
import { chores, type Job } from './engine/chores';
import { glow, headlights, hexRgb, mix, sized, type Ctx } from './engine/draw';
import { Lru } from './engine/lru';
import { setText } from './ui/dom';
import { WD_SHORT, cap, hhmm } from './words';
import { feedsNow } from './held';
import { drawBag } from './loot';
import { CamLog } from './cams';
import type { Booth, Shown } from './tape/viewer';
import { Menu, type MenuItem } from './menu';
import { showPerson } from './person';
import { Rain } from './rain';
import { Sky } from './sky';
import { Lamps, signalCorners } from './streetlights';
import { drawBusy, drawCarAt, drawFlash, figurePass, headingOf, drawDog, drawLying, drawPerson, paintFloor, SHADOW_ALPHA, paintGround, paintOverlay, drawAwning, paintRoofs, shade, signAt, type Look } from './paint';
import { drawMark } from './mark';
import { roomKey, switchesOf, type LightSwitch } from './switches';
import { DoorPlate, Dwell, drawTape, spanOf, type Sign } from './doorsigns';
import { choose, clearLine, type Cand } from './aim';
import { actionsFor, drawAnimals, inReach, loadAnimals, pet, saveAnimals, spawnAnimals, stepAnimals, type Animal } from './animals';
import { drawCorner, drawHedge, drawTree, type Glint } from './props';
import { drawSlab, facadeSig, paintFacade, specFor, type Env, type Face, type Facade, type Lit, type Shape, type Slab, type Spot, type View } from './relief';
import { STATION_ROOMS } from './precinct';
import { castLook } from './cast';
import { meeting } from './meeting';
import { startCase, type CaseUI, type Target } from './caseui';
import { World, type Body } from './engine/world';
import { aabb, circle } from './engine/shapes';
import { BEAST, CAR_L, Layer, WALKER } from './core/bodies';
import { Traffic } from './core/traffic';
import { Taxi } from './game/taxi';
import { Garage } from './game/garage';
import { MODELS, type ModelId } from './core/models';
import { CityMap } from './map';
import { buildCity, openGame, openWorld, saveWorld, setWorld } from './world';
import { dkey, doorBits, drawFloorDoors, loadDoors, makeDoors, saveDoors, stepDoorSwing, type Door } from './doors';
import { WEATHER, WINTER } from './season';
import { CitySound, type HeardCar } from './sound';
import { Asides } from './aside';
import { Lights, Plows, SnowField, Snowfall, Tractors, beaconOn, drawFir, drawSnowman, snowfall } from './winter';
import { KeyHints } from './keyhints';
import { Grade } from './grade';
import { onPlate, unit } from './frame';
import { Card } from './card';
import { Toast, type Tone } from './toast';
import { Notebook } from './notebook';
import { playIntro } from './intro';
import { PauseMenu, wantsIntro } from './pause';
import { dropNight, fileOf, keepNow, nightLost, openNow as openFile, type SaveFile } from './save/file';
import { stampOf, type Night } from './save/night';
import { loadPeople, savePeople } from './save/people';

const q = new URLSearchParams(location.search);
await stage('Знакомимся с горожанами', 0.4, 300);
await loadLayers(); // the portraits, before anyone can speak
// The world: ?seed=N opens that city's own save (the lab), else the game in play, else a new city.
// A lab's page (any of its parameters) neither opens the night in play nor writes over it.
const lab = ['seed', 'case', 'day', 'time', 'start', 'at', 'kind', 'arrest', 'armed', 'cash'].some((x) => q.has(x));
const file: SaveFile | null = lab ? null : openFile();
/** The night to go on with, laid over the city once it stands (openNight). */
const saved: Night | null = file?.night ?? null;
const W0 = file?.world ?? (q.has('seed') ? openWorld(Number(q.get('seed'))) : openGame());
/** A city never played: the game opens on its intro (?intro=1 / 0 forces it either way). */
const introOn = q.has('intro') ? q.get('intro') === '1' : wantsIntro(!saved && !q.has('seed') && W0.day === 0 && !W0.sim && !W0.cases.length);
setWorld(W0);
saveWorld(W0);
const seed = W0.seed;
// Tonight's case: the one left open, else the next. ?case=N and ?day=D pick them by hand.
const caseN = saved ? saved.n : q.get('case') && q.get('case') !== '0' ? Number(q.get('case')) : W0.cases.find((c) => c.verdict === null)?.n ?? W0.cases.length + 1;
const night = saved ? saved.day : q.get('day') ? Number(q.get('day')) : W0.cases.find((c) => c.n === caseN)?.day
  // One is missing since two nights ago: the town has to have had them (lost.ts).
  ?? (['lost', 'hidden', 'held'].includes(q.get('kind') ?? '') ? Math.max(W0.day, 3) : W0.day);
const t0 = performance.now();
await stage('Строим улицы', 0.5, 400);
const city = buildCity(W0, night);
console.info(`city #${seed}: ${city.buildings.length} buildings, ${city.units.length} units, ${city.people.filter((p) => p.resident).length} residents, ${city.people.length} people in all, ${Math.round(performance.now() - t0)} ms`);

/** The floors seen last; with every plan open some dozens are in view at once. */
const floorCache = new Lru<string, HTMLCanvasElement>(96);
const floorImg = (b: Building, f: number) => floorCache.of(`${b.id}:${f}`, () => paintFloor(b, f));

// ---- state ----------------------------------------------------------------------------------------

// ?time=13.5: start at that hour (lab only).
let gameT = q.get('time') ? Number(q.get('time')) * 3600 : 21 * 3600 + 40 * 60;
let speed = 2;
let zoom = Number(q.get('zoom') ?? 3);
let showCams = false;
let xray = false;
/**
 * V: flat roofs (as before) or boxes with walls, GTA-style. ?relief=0 starts flat.
 * ?lean: how far a roof slides at the screen's edge, in its own heights (1 = as far as it is tall).
 */
let relief = q.get('relief') !== '0';
const LEAN = Number(q.get('lean') ?? 1.4);
const bar0 = city.buildings.find((b) => b.kind === 'bar')!;
const det = {
  x: bar0.door.x + 0.5 + 2, y: bar0.front === 'S' ? bar0.door.y + 2.5 : bar0.door.y - 1.5,
  b: -1, f: 0, half: false, dx: 0, dy: 1, phase: 0, moving: false, torch: false,
  /** On a chair (his own desk at the station): where he stood before, to get up to. */
  seat: null as { x: number; y: number; talk?: boolean } | null,
};
// ?start=police (any building kind): begin inside that building, just past its street door.
// The case (?case=0 turns it off): the day begins at the detective's office.
const caseOn = q.get('case') !== '0';
const startKind = q.get('start') ?? (caseOn && !q.get('at') ? 'police' : null);
const startB = startKind ? city.buildings.find((b) => b.kind === startKind) : undefined;
if (startB) {
  det.b = startB.id; det.x = startB.door.x + 0.5; det.y = startB.front === 'S' ? startB.door.y - 1.5 : startB.door.y + 2.5;
  det.dy = startB.front === 'S' ? -1 : 1;
  // &at=4,3 — a tile inside it (building coords) instead of the door.
  const at = q.get('at')?.split(',').map(Number);
  if (at?.length === 2) { det.x = startB.x + at[0] + 0.5; det.y = startB.y + at[1] + 0.5; }
}
// ?at=x,y: start on the street at that tile (lab only).
if (q.get('at') && !startB) { const [ax, ay] = q.get('at')!.split(',').map(Number); det.x = ax + 0.5; det.y = ay + 0.5; det.b = -1; }
const DET_LOOK: Look = { coat: '#7a6648', hair: '#2a1c14', skin: '#e3b08c', hat: 'hat', hatColor: '#3a2e26', umbrella: null };
const animals = spawnAnimals(city, seed, det);
const who = () => ({ x: det.x, y: det.y, outside: det.b < 0, running: det.moving && (keys.has('ShiftLeft') || keys.has('ShiftRight')) });
let camX = det.x * T;
let camY = det.y * T;
const keys = new Set<string>();
/** The soft tutorial: a key shown when it is of use, gone once used; Esc lists them all. */
const hints = new KeyHints();
const notebook = new Notebook();
const pause = new PauseMenu({ controls: () => hints.openHelp(), label: () => `город ${seed}`, file: () => fileOf(W0, saveNight()), next: () => (kase?.closed ? () => kase.nextCase() : null) });
/** The intro is over the screen: the town has not begun yet. */
let introUp = false;
/** What E would do this frame, for the hint (null: nothing in reach). */
let eWhat: string | null = null;
/** Q is worth showing: a close-up with prints, the scanner put away. */
let scanQ = false;
/** How light it is round him on screen (0–255), measured from the finished picture while the torch is still to be taught. */
let lum = 255, lumT = 0, darkFor = 0;
/** Below this he can hardly see: the torch is worth a word. */
const DARK_LUM = 20;

// ---- DOM ------------------------------------------------------------------------------------------

const screen = document.getElementById('screen') as HTMLCanvasElement;
const sg = screen.getContext('2d')!;
/** The town's colour, laid over the finished picture. */
const grade = new Grade();
const clockEl = document.getElementById('clock')!;
onPlate(document.getElementById('hud')!);
// The city's seed, in the corner: to reproduce a bug, open the lab with ?seed=N.
document.getElementById('seed')!.textContent = `seed ${seed}`;
const whereEl = document.getElementById('where')!;
const entriesEl = document.getElementById('entries')!;
// What the cameras saw, line by line: only in the lab, without a case.
document.getElementById('log')!.hidden = q.get('case') !== '0';
const card = new Card(document.getElementById('card')!);
let W = 0;
let H = 0;
let sw = 0;
let sh = 0;
let scene: HTMLCanvasElement;
let S: CanvasRenderingContext2D;
let light: HTMLCanvasElement;
let L: CanvasRenderingContext2D;
/** The roofs seen this frame, in plain night, laid over the light map: street light stays below them. */
let roofMask: HTMLCanvasElement;
let RM: CanvasRenderingContext2D;
const LS = 0.5;

function resize() {
  W = innerWidth;
  H = innerHeight;
  screen.width = W;
  screen.height = H;
  sg.imageSmoothingEnabled = false;
  sw = Math.ceil(W / zoom) + 1;
  sh = Math.ceil(H / zoom) + 1;
  [scene, S] = sized(scene && [scene, S], sw, sh);
  [light, L] = sized(light && [light, L], Math.ceil(sw * LS) + 2, Math.ceil(sh * LS) + 2);
  [roofMask, RM] = sized(roofMask && [roofMask, RM], light.width, light.height);
}
addEventListener('resize', resize);
resize();

addEventListener('keydown', (e) => {
  // The notebook: over anything but the menus, and from a text field too.
  if (e.code === 'F1') {
    e.preventDefault();
    if (e.repeat || introUp || pause.open || hints.helpOpen || kase?.tapes.up) return;
    keys.clear(); notebook.toggle(); hints.used('f1');
    return;
  }
  if (notebook.open) { if (notebook.key(e.code)) e.preventDefault(); return; }
  // A recording on the screen: the keys are its own.
  if (kase?.tapes.up) { keys.clear(); kase.tapes.key(e, true); return; }
  // Typing in the board's fields is not walking.
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (kase?.wallKey(e)) { e.preventDefault(); keys.clear(); return; }
  // The controls (Esc with nothing else open): the game waits while they are up.
  if (!e.repeat) hints.pressed(e.code);
  // The pause menu (Esc with nothing else open): the game waits while it is up.
  if (pause.open) { e.preventDefault(); keys.clear(); if (!e.repeat) pause.key(e.code); return; }
  if (hints.key(e.code)) { e.preventDefault(); keys.clear(); return; }
  if (e.code === 'Escape' && !e.repeat && !menu.open && !card.open && !cityMap.open && !kase?.busy) {
    e.preventDefault(); keys.clear(); hints.escUsed(); pause.show(); return;
  }
  if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) { closeMenu(); cityMap.toggle(); if (cityMap.open) hints.used('tab'); } return; }
  if (cityMap.open) { if (e.code === 'Escape') cityMap.close(); return; }
  // The colour's strength: at any moment, over a talk too.
  if (e.code === 'KeyG' && !e.repeat && grade.works) { grade.next(); say(grade.strength ? `Цвет: ${grade.strength}%` : 'Цвет: как нарисовано'); return; }
  keys.add(e.code);
  if (menu.open) {
    const n = Number(e.code.replace('Digit', ''));
    if (e.code.startsWith('Digit') && n >= 1) { menu.pick(n - 1); return; }
    if (e.code === 'KeyF' || e.code === 'Escape') { closeMenu(); return; }
  }
  if (kase?.key(e.code, e.repeat)) { e.preventDefault(); if (e.code === 'KeyB' && kase.busy) hints.used('b'); if (e.code === 'KeyQ' && scanQ) hints.used('q'); if (e.code === 'KeyR' && kase.radio.out) { closeMenu(); hints.used('r'); } return; }
  if (taxi.key(e.code, e.repeat)) { e.preventDefault(); return; }
  if (garage.key(e.code, e.repeat)) { e.preventDefault(); return; }
  if (e.code === 'KeyT') { det.torch = !det.torch; hints.used('t'); }
  if (e.code === 'KeyC') showCams = !showCams;
  if (e.code === 'KeyX') xray = !xray;
  if (e.code === 'KeyV') relief = !relief;
  if (e.code === 'Digit1') speed = 2;
  if (e.code === 'Digit2') speed = 30;
  if (e.code === 'Digit3') speed = 120;
  if (e.code === 'Digit4') speed = 1200;
  if (e.code === 'Escape') card.close();
  if (e.code === 'KeyE' && !e.repeat) { if (eWhat) hints.used('e'); act(); }
  if (e.code === 'KeyF' && !e.repeat) {
    if (aim?.k === 'animal') openAnimalMenu(aim.a);
    else if (aim?.k === 'case' && kase) {
      // The lock and the door it is on are one thing: one menu.
      const c = aim.t.k === 'clue' && aim.t.c.kind === 'door' ? aim.t.c : null;
      const d = c && doorAtTile(Math.floor(c.x), Math.floor(c.y));
      if (d) openMenu(d); else openCaseMenu([...kase.menu(aim.t), ...taxi.menu()], aim.t);
    }
    else if (aim?.k === 'car') openCaseMenu([...garage.menu(), ...taxi.menu()], null);
    else if (!(aim?.k === 'door' && openMenu(aim.d)) && !busy) openCaseMenu([...taxi.menu(), ...(kase?.placeMenu() ?? [])], null);
    if (menu.open) hints.used('f');
  }
});
addEventListener('keyup', (e) => { if (kase?.tapes.up) kase.tapes.key(e, false); keys.delete(e.code); hints.released(e.code); });
addEventListener('blur', () => keys.clear());
addEventListener('wheel', (e) => {
  if (kase?.tapes.up) return;
  const z = Math.max(2, Math.min(5, zoom + (e.deltaY < 0 ? 1 : -1)));
  if (z !== zoom) { zoom = z; resize(); }
}, { passive: true });

// ---- the detective --------------------------------------------------------------------------------

const passable = (v: number) => v === FT.FLOOR || v === FT.DOOR || v === FT.STAIRS;

function walkTile(tx: number, ty: number): boolean {
  if (!inMap(tx, ty)) return false;
  const bi = city.bidx[ty * MW + tx];
  if (bi < 0) { const v = city.ground[ty * MW + tx]; return v !== GD.BLD && v !== GD.OUTER && v !== GD.WALL; }
  const b = city.buildings[bi];
  if (det.b === bi) {
    const fl = b.floors[det.f];
    const i = (ty - b.y) * b.w + (tx - b.x);
    if (fl.t[i] === FT.DOOR) {
      const d = doors.get(dkey(bi, det.f, tx - b.x, ty - b.y));
      if (!d?.open) return false;
      // Someone stands in his doorway: in only once he says so.
      if (answer && answer.d === d && !answer.let) return false;
    }
    return passable(fl.t[i]) && !fl.solid[i];
  }
  return det.b < 0 && tx === b.door.x && ty === b.door.y && !!doors.get(dkey(bi, 0, tx - b.x, ty - b.y))?.open;
}

/** The same for a point: on a tile with a thin piece (a radiator, a TV) the floor in front of it is free. */
const walkPoint = (x: number, y: number) => walkTile(Math.floor(x), Math.floor(y))
  || (det.b >= 0 && clearOfThin(city.buildings[det.b], det.f, x - city.buildings[det.b].x, y - city.buildings[det.b].y));

/** Cars are solid: parked ones and those on the move. Tile coords in, px compared. */
function carAt(x: number, y: number): boolean {
  if (det.b >= 0) return false;
  return world.any(TOUCH, { x: x * T, y: y * T, a: 0 }, Layer.CAR | Layer.PARKED | Layer.MACHINE);
}
/** A point with a little margin: where a step would put his feet. */
const TOUCH = circle(3);

function canStand(x: number, y: number) {
  const r = 0.28;
  // Already pressed against a car (it braked late): let him step away.
  if (carAt(x, y) && !carAt(det.x, det.y)) return false;
  return walkPoint(x - r, y - r) && walkPoint(x + r, y - r) && walkPoint(x - r, y + r) && walkPoint(x + r, y + r);
}

/**
 * One step to (nx, ny). The stairs are walked, not keyed — the same rule people follow (move.ts):
 * up flight A to the landing and the next floor is drawn (he is on the half-landing below it); along
 * the landing and down flight B into its corridor. `det.half` says he is on the landing below the floor shown.
 */
/**
 * On or by the stairs, the four corners of his body: each on a tile he may walk, and never over the
 * banister — from one flight into the other.
 */
function stairBody(b: Building, x: number, y: number, z: ReturnType<typeof stairZone>): boolean {
  const r = 0.28;
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
    const tx = Math.floor(cx), ty = Math.floor(cy);
    const zc = stairZone(b, tx - b.x, ty - b.y);
    if (zc === z) continue;
    if ((zc === 'A' && z === 'B') || (zc === 'B' && z === 'A')) return false;
    // A shoulder over the stairwell is no wall: on the top floor flight A is walled in the plan, and
    // checking it stopped him at the landing. Which flight he is on, stairStep has already said.
    if (zc !== null) continue;
    if (!walkPoint(cx, cy)) return false;
  }
  return true;
}

function tryStep(nx: number, ny: number): boolean {
  if (det.b >= 0) {
    const b = city.buildings[det.b];
    const z0 = stairZone(b, Math.floor(det.x) - b.x, Math.floor(det.y) - b.y);
    const z1 = stairZone(b, Math.floor(nx) - b.x, Math.floor(ny) - b.y);
    if (z0 !== null || z1 !== null) {
      // On the stairs only the step he stands on counts: his shoulder over the next flight is no wall
      // (on the top floor flight A is walled, and a body check there would stop him at the landing).
      const st = stairStep(b, det.f, det.half, z0, z1);
      if (!st) return false;
      const was = { f: det.f, half: det.half };
      det.f = st.f;
      det.half = st.half;
      // His body as well as his feet: it keeps clear of the walls and the banister between the flights,
      // so he never sinks into them and comes off the stairs where he can walk on.
      if (!walkPoint(nx, ny) || !stairBody(b, nx, ny, z1)) { det.f = was.f; det.half = was.half; return false; }
      det.x = nx;
      det.y = ny;
      return true;
    }
  }
  if (!canStand(nx, ny)) return false;
  det.x = nx;
  det.y = ny;
  return true;
}

// ---- doors ----------------------------------------------------------------------------------------

const { doors, doorsOf } = makeDoors(city, seed);
const isLocked = (d: Door) => !d.broken && d.lock > 0 && (d.hours ? !openNow(city.buildings[d.b]) : d.locked);
/** What he carries. Lab: the bar's keys (he's a regular), a set of picks. */
const kit = { picks: true, keys: new Set<string>() };
for (const d of doors.values()) if (d.b === bar0.id && d.lock > 0) kit.keys.add(d.id);

function doorAtTile(tx: number, ty: number): Door | undefined {
  const bi = city.bidx[ty * MW + tx];
  if (bi < 0) return undefined;
  const b = city.buildings[bi];
  return doors.get(dkey(bi, det.b === bi ? det.f : 0, tx - b.x, ty - b.y));
}

/** The doors within an arm's reach. */
function doorsInReach(): Door[] {
  const list = det.b < 0
    ? city.buildings.map((b) => doors.get(dkey(b.id, 0, b.door.x - b.x, b.door.y - b.y))).filter((d): d is Door => !!d)
    : doorsOf.get(`${det.b}:${det.f}`) ?? [];
  return list.filter((d) => Math.hypot(d.gx + 0.5 - det.x, d.gy + 0.5 - det.y) <= 1.5);
}

/** What E and F act on now: one thing out of all in reach (aim.ts), chosen anew each frame. */
type Aim = { k: 'animal'; a: Animal } | { k: 'case'; t: Target } | { k: 'car' } | { k: 'door'; d: Door } | { k: 'switch'; s: LightSwitch };
type OnE = Aim | { k: 'taxi' };
let aim: Aim | null = null;
/** Everything in reach this frame: an open menu stays while its thing is among these. */
let near: Cand<Aim>[] = [];
const sameTarget = (a: Target, z: Target) => a.k === z.k && (a.k === 'clue' ? a.c === (z as typeof a).c : a.k === 'person' ? a.p === (z as typeof a).p : a.k === 'look' ? a.s === (z as typeof a).s : a.k === 'use' || a.k === 'arm' ? a.p === (z as typeof a).p : true);
const sameAim = (a: OnE, z: OnE) => a.k === z.k && (a.k === 'animal' ? a.a === (z as typeof a).a : a.k === 'case' ? sameTarget(a.t, (z as typeof a).t) : a.k === 'door' ? a.d === (z as typeof a).d : a.k === 'switch' ? a.s === (z as typeof a).s : true);
/** Walls, windows and shut doors: nobody is spoken to, nothing picked up through them. */
function opaque(tx: number, ty: number): boolean {
  if (!inMap(tx, ty)) return true;
  const bi = city.bidx[ty * MW + tx];
  if (bi < 0) return false;
  const b = city.buildings[bi];
  const v = b.floors[det.b === bi ? det.f : 0].t[(ty - b.y) * b.w + tx - b.x];
  if (v === FT.DOOR) { const d = doorAtTile(tx, ty); return !!d && !d.open && !d.broken; }
  return v === FT.WALL || v === FT.WIN;
}
function takeAim() {
  near = [];
  if (!taxi.holds && !garage.holds) {
    for (const a of inReach(animals, who())) near.push({ v: { k: 'animal', a }, x: a.x, y: a.y, hw: 0.25, hh: 0.25, bias: a.owner ? 0.4 : 0.1 });
    if (kase) {
      const clear = (x: number, y: number) => clearLine(det.x, det.y, x, y, opaque);
      const shut = (x: number, y: number) => { const d = doorAtTile(Math.floor(x), Math.floor(y)); return !!d && !d.open && !d.broken; };
      for (const c of kase.reach(drawn, clear, shut)) near.push({ ...c, v: { k: 'case', t: c.v } });
    }
    const car = garage.touch();
    if (car) near.push({ v: { k: 'car' }, x: car.x / T, y: car.y / T, hw: 0, hh: 0 });
    // In the dark the switch comes before the open door beside it; once the light is on it is seldom meant.
    if (det.b >= 0) for (const s of switchesOf(city.buildings[det.b], det.f)) {
      if (Math.hypot(s.x - det.x, s.y - det.y) > 1.45 || !clearLine(det.x, det.y, s.x + s.nx * 0.3, s.y + s.ny * 0.3, opaque) || (litRooms.has(s.id) && !lampsOn.has(s.id))) continue;
      near.push({ v: { k: 'switch', s }, x: s.x, y: s.y, hw: 0.1, hh: 0.1, bias: lampsOn.has(s.id) ? 0.9 : -0.2 });
    }
    // A shut door is in the way; an open one is walked through, and shut only when nothing else is meant.
    for (const d of doorsInReach()) {
      const shut = !d.open && !d.broken;
      near.push({ v: { k: 'door', d }, x: d.gx + 0.5, y: d.gy + 0.5, hw: 0.5, hh: 0.5, blocks: shut, bias: shut ? 0 : onTile(d) ? 1.5 : 0.6 });
    }
  }
  const last = aim;
  aim = choose(det, near, last ? (v) => sameAim(v, last) : undefined);
}
/** What E does now: a cab that waits by him (or that stands with him in it) comes first (taxi.key), F still has the rest. */
const onE = (): OnE | null => (kase?.busy ? null : taxi.target() ? { k: 'taxi' } : aim);
const doorNear = (d: Door) => near.some((c) => c.v.k === 'door' && c.v.d === d);

const onTile = (d: Door) => {
  const r = 0.28;
  return [[-r, -r], [r, -r], [-r, r], [r, r]].some(([ox, oy]) => Math.floor(det.x + ox) === d.gx && Math.floor(det.y + oy) === d.gy);
};

const toast = new Toast(document.getElementById('toast')!);
function say(text: string, tone?: Tone) { toast.say(text, tone); }

// ---- the case -------------------------------------------------------------------------------------

/** Game seconds still to play out fast: what an action (a question, a search) took. */
let skip = 0;
/** Where someone in the picture (or a spot, in tiles) is on the screen, in its px. */
function onScreen(who: Person | { x: number; y: number }): { x: number; y: number } | null {
  const d = 'genome' in who ? drawn.find((e) => e.p === who) : who;
  return d ? { x: (d.x * T - vx) * zoom, y: (d.y * T - vy) * zoom } : null;
}
/**
 * A recording is on the screen: the town as it was at that hour. Neither the detective, nor his car, nor any that came
 * after the call are in it; the walkers and the cars are the recording's own.
 */
let tape: Shown | null = null;
/** The live town's zoom, kept while a recording has its own. */
let zoom0: number | null = null;
let litAt = NaN;
const booth: Booth = {
  draw(o) {
    const was = { gameT, vx, vy, peek, xray, drawn };
    zoom0 ??= zoom;
    if (zoom !== o.zoom) { zoom = o.zoom; resize(); }
    tape = o; gameT = o.t; vx = o.vx; vy = o.vy; peek = -1; xray = false; drawn = [];
    realT += o.dt;
    sky.at(gameT);
    if (!(Math.abs(o.t - litAt) < 60)) { litAt = o.t; lightRooms(o.t); }
    try { paint(o.dt); } finally { tape = null; ({ gameT, vx, vy, peek, xray, drawn } = was); }
  },
  close() { if (zoom0 !== null) { zoom = zoom0; zoom0 = null; resize(); } litAt = NaN; sky.at(gameT); },
};
/** The windows lit at an hour gone by. */
function lightRooms(t: number) {
  litRooms.clear();
  for (const p of city.people) {
    if (!p.segs) continue;
    const pl = locateThen(city, p, t).place;
    if (pl?.k !== 'in' || pl.act === 'sleep') continue;
    const b = city.buildings[pl.b], key = `${b.id}:${pl.f}:${b.floors[pl.f].room[Math.floor(pl.y) * b.w + Math.floor(pl.x)]}`;
    if (pl.act !== 'tv') litRooms.set(key, 'warm'); else if (!litRooms.has(key)) litRooms.set(key, 'tv');
  }
}
/** The cars to be drawn: the town's, or the recording's. */
const carsNow = () => tape ? tape.cars() : traffic.each();
await stage('Открываем дело', 0.65, 300);
const kase: CaseUI | null = caseOn ? startCase({ city, now: () => gameT + skip, advance: (s) => { skip += s; }, rushing: () => skip > 0, det, say, onScreen, booth, sfx: (n) => sound.fx(n), doorAsk, inDoorway: (p) => answer?.p === p, giveKey, sit: (x, y, dx, dy, talk) => { det.seat = { ...(det.seat ?? { x: det.x, y: det.y }), talk }; det.x = x + 0.5; det.y = y + 0.5; det.dx = dx; det.dy = dy; }, doorOnly: (p) => answer?.p === p && !answer.intro, doorHello, shutHome }, caseN, saved ? saved.kind : q.get('kind')) : null;
const cityMap = new CityMap({ city, det, kase: () => kase });
await stage('Зажигаем фонари', 0.8, 500);
// Painted once the case is there: a murder at a house brings the patrol car and the ambulance to its kerb.
// In winter the ground comes in two: what the snow lies on, and what stands over it (the live snow between).
const ground = paintGround(city, WINTER ? 'base' : 'all');
const groundTop = WINTER ? paintGround(city, 'top') : null;
/** Seen only with the town drawn flat (V): painted when it first is. */
let flatRoofs: ReturnType<typeof paintRoofs> | null = null, flatOver: ReturnType<typeof paintOverlay> | null = null;
const COP_LOOK: Look = { coat: '#1e2a4a', hair: '#2a1c14', skin: '#d8a888', hat: 'cap', hatColor: '#141c34', umbrella: null };
/** Those who stand at their work and are not of the townspeople. */
const STAFF_LOOK: Record<'cop' | 'pros' | 'medic' | 'lab' | 'judge', Look> = { judge: { coat: '#1a1822', hair: '#c8c4bc', skin: '#d8a888', hat: null, hatColor: '#000', umbrella: null }, cop: COP_LOOK, pros: castLook('pros'), medic: castLook('medic'), lab: castLook('lab') };
if (kase) {
  const k = kase.k;
  // He is called at once: twenty minutes after the call he gets out at the victim's street door,
  // the patrol already there. Only the climb to the flat is left.
  if (!q.get('time')) gameT = k.call + (k.lost ? 2 : 20) * 60;
  if (!q.get('start') && !q.get('at')) {
    const b = k.lost ? kase.police : k.b, out = b.front === 'S' ? 1 : -1;
    det.b = -1; det.f = 0; det.half = false;
    det.dx = 0; det.dy = -out;
    det.x = b.door.x + 0.5; det.y = b.door.y + out * 2 + 0.5;
    // Two tiles out on the pavement; nearer if something stands there.
    for (const step of [2, 1, 3]) if (walkTile(b.door.x, b.door.y + out * step)) { det.y = b.door.y + out * step + 0.5; break; }
    // The first case: he starts some way down the pavement, his partner waits at the door. The way to him
    // is laid: he does not know yet that there is one to ask for.
    // Found out in a park: from the road, by the tracks, along them to the body.
    if (k.moved) {
      const { track, x, y } = k.moved, from = track[0];
      let best = Infinity;
      for (let ty = Math.floor(from.y) - 5; ty <= from.y + 5; ty++) for (let tx = Math.floor(from.x) - 5; tx <= from.x + 5; tx++) {
        const off = Math.min(...track.map((t) => Math.hypot(t.x - tx - 0.5, t.y - ty - 0.5))), far = Math.hypot(from.x - tx - 0.5, from.y - ty - 0.5);
        if (off > 1.2 && far < best && walkTile(tx, ty) && city.ground[ty * MW + tx] !== GD.ROAD) { best = far; det.x = tx + 0.5; det.y = ty + 0.5; }
      }
      det.dx = x - det.x; det.dy = y - det.y;
    }
    if (k.n === 1) {
      const m = meeting(city, k);
      Object.assign(det, m.det, { dx: -m.dir, dy: 0 });
      kase.toggleWay('gus');
    }
  }
  // The patrol left the street door and the flat's door open — over a shop that has shut for the night too.
  // The missing one has locked up after himself; the spare key is with whoever asked (lost.ts).
  for (const d of doors.values())
    if (k.lost) { if (d.b === k.b.id && (k.house ? d.kind === 'front' : d.kind === 'unit' && d.unit === k.unit.id)) { d.hours = false; d.locked = true; } }
    else if (k.moved) { if (d.b === k.b.id && (k.house ? d.kind === 'front' : d.kind === 'unit' && d.unit === k.unit.id)) { d.hours = false; d.locked = false; } }
    else if (d.b === k.b.id && (d.kind === 'front' || (d.kind === 'unit' && d.unit === k.unit.id))) { d.hours = false; d.locked = false; d.open = true; }
  // The court's duty entrance is open all night: the prosecutor on duty takes cases.
  for (const d of doors.values()) if (d.b === kase.courthouse.id && d.kind === 'front') { d.hours = false; d.locked = false; }
  // His own flat: an empty one near the station; he has the keys.
  const pol = kase.police;
  const homeU = city.units
    .filter((u) => u.kind === 'flat' && !u.residents.length && u.b !== k.b.id && city.buildings[u.b].kind === 'flat')
    .sort((a, b) => Math.hypot(city.buildings[a.b].door.x - pol.door.x, city.buildings[a.b].door.y - pol.door.y) - Math.hypot(city.buildings[b.b].door.x - pol.door.x, city.buildings[b.b].door.y - pol.door.y))[0];
  if (homeU) {
    kase.home = { b: city.buildings[homeU.b], unit: homeU.id };
    for (const d of doors.values()) if (d.b === homeU.b && (d.kind === 'front' || d.unit === homeU.id) && d.lock > 0) kit.keys.add(d.id);
  }
  kase.renderBoard();
}
/** How the doors stand as the night opens. */
const doors0 = doorBits(doors);
/** … and what it was made as, before anything of the player's own (his car) stands in it. */
const stamp = stampOf(city, kase?.k ?? null, doors.size);

function setOpen(d: Door, open: boolean) {
  if (d.broken || d.open === open) return;
  if (open && kase?.posts.taped(d)) { say('Опечатано. Впустит патрульный у двери.', 'no'); return; }
  if (!open && onTile(d)) return;
  if (open && isLocked(d)) { say('Заперто.', 'no'); return; }
  d.open = open;
  passing.delete(d);
}

/** The spare key to a home, from whoever had it: to the street door too. */
function giveKey(unit: number) {
  const u = city.units[unit];
  for (const d of doors.values()) if (d.b === u.b && (d.kind === 'front' || (d.kind === 'unit' && d.unit === unit)) && d.lock > 0) kit.keys.add(d.id);
}

/** The door of a home a patrol holds till it is searched: shut and locked, then opened for him by the man at it. */
function shutHome(unit: number, shut: boolean) {
  const u = city.units[unit];
  for (const d of doors.values()) {
    // Where she was killed: found at last, the patrol opens the house to him as well (trace.ts).
    const front = u.kind === 'house' || (!shut && !!kase?.k.moved && kase.k.unit === u);
    if (d.b !== u.b || d.broken || !((front && d.kind === 'front') || (u.kind !== 'house' && d.kind === 'unit' && d.unit === unit))) continue;
    d.hours = false;
    d.locked = shut;
    d.open = !shut;
    passing.delete(d);
  }
}

/** E: the plain thing with whatever he means. */
function act() {
  if (!aim) return;
  if (aim.k === 'animal') pet(aim.a);
  else if (aim.k === 'case') kase?.act(aim.t);
  else if (aim.k === 'car') garage.act();
  else if (aim.k === 'switch') { if (!lampsOn.delete(aim.s.id)) lampsOn.add(aim.s.id); sound.fx('ui-click'); }
  else if (!busy) setOpen(aim.d, !aim.d.open);
}

/**
 * A chance that hangs on the city's seed and the case, not on the moment: the same game played the same
 * way comes out the same. `salt`: what is being decided (a door, a person, the how-many-th try).
 */
const roll = (...salt: number[]) => new Rng(salt.reduce((h, n) => (Math.imul(h, 31) + n) | 0, city.seed * 7 + caseN)).next();
const idOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 33) + c.charCodeAt(0)) | 0, 5381);
/** Shoulders put to each door so far: every try its own roll. */
const kicks = new Map<string, number>();
/** A slow job on a door: picking its lock or putting a shoulder to it. Moving off cancels. */
let busy: { d: Door; kind: 'pick' | 'kick'; t: number; dur: number } | null = null;

function finishBusy() {
  const { d, kind } = busy!;
  busy = null;
  if (kind === 'pick') { d.hours = false; d.locked = false; say('Замок поддался.', 'news'); return; }
  const chance = d.lock === 2 ? 0.18 : d.lock === 1 ? 0.4 : 0.6;
  const n = (kicks.get(d.id) ?? 0) + 1;
  kicks.set(d.id, n);
  if (roll(1, idOf(d.id), n) < chance) { d.broken = true; d.open = true; d.hours = false; d.locked = false; sound.fx('door-break', 0, 1.2); say('Дверь распахнулась, косяк в щепках.', 'news'); }
  else { sound.fx('door-kick', 0, 1.1); say('Дверь выдержала. Грохот на весь этаж.', 'no'); }
}

const knocked = new Set<string>();

/**
 * Someone at his own door: who, the tile he stands on inside, whether he has let the detective in;
 * whether the detective has said who he is, and whom of the household he has asked about.
 */
let answer: { d: Door; p: Person; unit: number; at: Tile; let: boolean; shut: boolean; wasLocked: boolean; intro: boolean; asked: Set<number> } | null = null;
/** Woken by the knock: up and standing by their beds until the detective is gone. */
let roused: { unit: number; b: number; f: number; ps: Person[] } | null = null;
const g = (p: Person, m: string, f: string) => (p.sex === 'm' ? m : f);
/** The tile just inside a flat's door, on the flat's side; `side`: the back of whoever stands there, turned from the door. */
function insideOf(d: Door, unit: number): (Tile & { side: Side }) | null {
  const b = city.buildings[d.b];
  const fl = b.floors[d.f];
  const sides: [number, number, Side][] = d.horiz ? [[0, 1, 'S'], [0, -1, 'N']] : [[1, 0, 'E'], [-1, 0, 'W']];
  for (const [dx, dy, side] of sides) {
    const x = d.x + dx, y = d.y + dy;
    if (x < 0 || y < 0 || x >= b.w || y >= b.h) continue;
    const i = y * b.w + x;
    const ri = fl.room[i];
    if (ri >= 0 && fl.rooms[ri].unit === unit && fl.t[i] === FT.FLOOR && !fl.solid[i]) return { f: d.f, x, y, side };
  }
  return null;
}
/** The unit the detective stands in (−1: a corridor, the stairs, the street). */
function detUnit(): number {
  if (det.b < 0) return -1;
  const B = city.buildings[det.b];
  const fl = B.floors[det.f];
  const ri = fl.room[Math.floor(det.y - B.y) * B.w + Math.floor(det.x - B.x)];
  return ri >= 0 ? fl.rooms[ri].unit : -1;
}
function callToDoor(d: Door, p: Person, unit: number, intro = false) {
  const at = insideOf(d, unit);
  if (!at) { d.locked = false; d.open = true; return; }
  toDoor(city, p, gameT, city.buildings[d.b], at, unit);
  answer = { d, p, unit, at, let: false, shut: !d.open, wasLocked: d.locked, intro, asked: new Set() };
  if (roused) roused.ps = roused.ps.filter((q) => q !== p);
}
const asleepNow = (p: Person) => stayAt(city, p, gameT)?.act === 'sleep';
/**
 * Up from his bed: to the nearest free floor beside it in his own home (not where another of them
 * already stands), and he stays there on his feet, awake, until the detective has gone.
 */
function getUp(p: Person, unit: number): boolean {
  const w = locate(city, p, gameT);
  if (w.b < 0) return false;
  const B = city.buildings[w.b];
  const fl = B.floors[w.f];
  const taken = new Set<string>();
  if (answer) taken.add(`${answer.at.f}:${answer.at.x}:${answer.at.y}`);
  for (const q of roused?.ps ?? []) { const s = locate(city, q, gameT).place; if (s?.k === 'in') taken.add(`${s.f}:${s.x}:${s.y}`); }
  const mine = (x: number, y: number) => x >= 0 && y >= 0 && x < B.w && y < B.h && fl.room[y * B.w + x] >= 0 && fl.rooms[fl.room[y * B.w + x]].unit === unit;
  const x0 = Math.floor(w.x) - B.x, y0 = Math.floor(w.y) - B.y;
  const seen = new Set<number>([y0 * B.w + x0]);
  const q: [number, number][] = [[x0, y0]];
  while (q.length) {
    const [x, y] = q.shift()!;
    const i = y * B.w + x;
    if (fl.t[i] === FT.FLOOR && !fl.solid[i] && !taken.has(`${w.f}:${x}:${y}`)) {
      toDoor(city, p, gameT, B, { f: w.f, x, y }, unit, g(p, 'проснулся', 'проснулась'));
      return true;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!mine(nx, ny) || seen.has(ny * B.w + nx)) continue;
      seen.add(ny * B.w + nx);
      q.push([nx, ny]);
    }
  }
  return false;
}
/** The knock woke the household: whoever was asleep at home gets up (the one going to the door aside). */
function rouse(d: Door, unit: number, except: Person) {
  const B = city.buildings[d.b];
  if (!roused || roused.unit !== unit) { settle(); roused = { unit, b: B.id, f: d.f, ps: [] }; }
  for (const id of city.units[unit].residents) {
    const p = city.people[id];
    if (p === except || roused.ps.includes(p) || !asleepNow(p)) continue;
    const pl = stayAt(city, p, gameT);
    if (pl?.k !== 'in' || pl.unit !== unit) continue;
    if (getUp(p, unit)) roused.ps.push(p);
  }
}
/** The detective has gone: the woken go back to bed. */
function settle() {
  if (!roused) return;
  for (const p of roused.ps) if (kase?.talking !== p) fromDoor(city, p, gameT);
  roused = null;
}
/** He goes back in: the door shut again behind him unless the detective was let in. */
function sendBack(keepOpen: boolean) {
  if (!answer) return;
  const a = answer;
  answer = null;
  fromDoor(city, a.p, gameT);
  if (!keepOpen && a.shut && !onTile(a.d)) { a.d.open = false; a.d.locked = a.wasLocked; }
}
/** Each frame: he opens once at the door; he goes back once the detective walks off (not while he is let in and inside). */
function tickAnswer() {
  if (roused) {
    const inside = det.b === roused.b && detUnit() === roused.unit;
    // Still at the door, or talking to whoever was called to it.
    const near = answer?.unit === roused.unit;
    if (!inside && !near && !roused.ps.includes(kase?.talking as Person)) settle();
  }
  if (!answer) return;
  const a = answer;
  // The patrol has come with a warrant: the door is theirs to keep now, and he is led out with the rest.
  if (kase?.posts.holds(a.unit) && kase.talking !== a.p) { sendBack(true); if (roused?.unit === a.unit) settle(); return; }
  // What he was hiding is out: he lets the detective in.
  if (kase?.search.open && a.p === kase.k.lost!.host) a.let = true;
  const w = locate(city, a.p, gameT);
  const B = city.buildings[a.d.b];
  const there = w.b === a.d.b && w.f === a.d.f && Math.abs(w.x - (B.x + a.at.x + 0.5)) < 0.3 && Math.abs(w.y - (B.y + a.at.y + 0.5)) < 0.3;
  if (there && !a.d.open) { a.d.locked = false; a.d.open = true; }
  const inside = a.let && det.b === a.d.b && detUnit() === a.unit;
  // On the street before a house's own front door counts as at the door: only the distance tells.
  const elsewhere = det.b >= 0 ? det.b !== a.d.b || det.f !== a.d.f : a.d.kind !== 'front';
  const far = elsewhere || Math.hypot(det.x - a.d.gx - 0.5, det.y - a.d.gy - 0.5) > 4.5;
  if (far && !inside && kase?.talking !== a.p) sendBack(a.let);
}
const lateHour = () => { const h = (gameT / 3600) % 24; return h >= 23 || h < 6; };
/** A pick that stays the same for the same person and question. */
const pickFor = <T,>(p: Person, salt: number, xs: T[]): T => xs[Math.abs((p.id * 7919 + salt * 104729 + city.seed) | 0) % xs.length];
/** What he opens the door with. */
function doorHello(p: Person): string | null {
  const a = answer;
  if (!a || a.p !== p) return null;
  // He was told to expect him: no need to say who he is.
  const waited = kase?.silence.hello(p);
  if (waited) { a.intro = true; return waited; }
  if (a.intro) return pickFor(p, 1, ['Да? Вы ко мне?', 'Да? Это вы меня спрашивали?']);
  return lateHour() ? pickFor(p, 2, ['Кто там? Вы время видели?', 'Да?.. Что случилось, ночь же.']) : pickFor(p, 3, ['Да? Вы к кому?', 'Здравствуйте. Вы к кому?']);
}
/** What X is to him, as he would say it: «мой сын», «моя жена». */
function kinOf(p: Person, x: Person): string | null {
  const l = p.links.find((q) => q.to === x.id);
  if (!l) return null;
  return `${g(x, 'мой', 'моя')} ${l.kind}`;
}
const FAMILY = /^(муж|жена|сын|дочь|отец|мать)$/;
/**
 * The doorway's questions. First the detective says who he is; then he can ask whether they know the
 * one he is after, whether that one is at home and could come to the door; who else lives there; and
 * to come in.
 */
function doorAsk(p: Person) {
  const a = answer;
  if (!a || a.p !== p) return [];
  const out: { key: string; text: string; ask: () => { text: string; tags: []; who?: Person[]; link?: { a: Person; b: Person; kind: string }; end?: boolean } }[] = [];
  if (!a.intro) {
    out.push({
      key: `intro:${a.unit}`, text: lateHour() ? 'Простите за поздний час. Полиция, я веду расследование. Пара вопросов.' : 'Здравствуйте. Полиция, я веду расследование. Пара вопросов.',
      ask: () => {
        a.intro = true;
        const guilty = kase?.k.killer === p;
        if (guilty) return { text: pickFor(p, 4, ['Полиция? А что случилось?', 'Расследование? Ну, спрашивайте.']), tags: [] };
        return { text: lateHour() ? pickFor(p, 5, ['Ночь на дворе… Ладно, что случилось?', 'Хорошо. Только потише, пожалуйста.']) : pickFor(p, 6, ['Да, конечно. Что случилось?', 'Слушаю вас.']), tags: [] };
      },
    });
    return out;
  }
  const home = city.units[a.unit].residents.map((id) => city.people[id]).filter((q) => !q.gone);
  // Whom he can ask about: the household people the detective knows by name.
  for (const x of home.filter((q) => q !== p && kase?.known.has(q.id))) {
    if (a.asked.has(x.id)) continue;
    out.push({
      key: `knows:${a.unit}:${x.id}`, text: `${x.name} — знаете ${g(x, 'такого', 'такую')}?`,
      ask: () => {
        a.asked.add(x.id);
        const kin = kinOf(p, x);
        const l = p.links.find((q) => q.to === x.id);
        const link = l ? { a: p, b: x, kind: l.kind } : undefined;
        // Family keep their own: a guarded answer, the way still open.
        const wary = !!l && FAMILY.test(l.kind) && (kase?.k.killer === x ? pickFor(p, 8, [true, true, false]) : pickFor(p, 9, [false, false, false, true]));
        if (kin && wary) return { text: `Допустим. Это ${kin}. А вам ${g(x, 'он', 'она')} зачем?`, tags: [], link };
        if (kin && l && FAMILY.test(l.kind)) return { text: pickFor(p, 10, [`Да, это ${kin}.`, `${cap(kin)}. А что случилось?`, `Конечно, это ${kin}.`]), tags: [], link };
        if (l) return { text: `Да, мы вместе снимаем эту квартиру.`, tags: [], link };
        return { text: `Да, ${g(x, 'он', 'она')} живёт здесь.`, tags: [] };
      },
    });
  }
  // Asked about and not the one at the door: is he in, can he come?
  const callable = home.filter((q) => a.asked.has(q.id) && q !== p);
  for (const x of callable) {
    // More than one of them asked about: by name, so the questions differ.
    const who = callable.length > 1 ? x.name.split(' ')[0] : g(x, 'Он', 'Она');
    out.push({
      key: `call:${a.unit}:${x.id}`, text: `${who} дома? Можно с ${g(x, 'ним', 'ней')} поговорить?`,
      ask: () => {
        const pl = stayAt(city, x, gameT);
        const w = locate(city, x, gameT);
        const inHome = (pl?.k === 'in' && pl.unit === a.unit) || (!pl && w.b === a.d.b && !x.away);
        if (!inHome) {
          if (onShift(x, gameT) && x.job) return { text: `Нет, ${g(x, 'он', 'она')} на работе. ${cap(x.job.where)}.`, tags: [] };
          return { text: `Нет, ${g(x, 'его', 'её')} нет дома. Уш${g(x, 'ёл', 'ла')}, ещё не вернул${g(x, 'ся', 'ась')}.`, tags: [] };
        }
        const sleeping = asleepNow(x);
        // The one at the door goes to fetch him and stays up; the other comes to the door.
        p.held = undefined;
        const d = a.d;
        const shut = a.shut;
        sendBack(true);
        if (roused?.unit === a.unit && getUp(p, a.unit)) roused.ps.push(p);
        callToDoor(d, x, a.unit, true);
        if (answer) answer.shut = shut;
        return { text: sleeping ? `${g(x, 'Он', 'Она')} спит. Сейчас разбужу.` : 'Сейчас позову.', tags: [], end: true };
      },
    });
  }
  out.push({
    key: `who:${a.unit}`, text: 'Кто ещё здесь живёт?',
    ask: () => {
      const rest = home.filter((q) => q !== p);
      if (!rest.length) return { text: `Я живу ${g(p, 'один', 'одна')}.`, tags: [] };
      for (const q of rest) a.asked.add(q.id);
      const parts = rest.map((q) => { const l = p.links.find((z) => z.to === q.id); return l ? `${l.kind} — ${q.name}` : q.name; });
      return { text: `${cap(parts.join(', '))}.`, tags: [], who: rest };
    },
  });
  if (!a.let) out.push({
    key: `in:${a.unit}`, text: 'Можно войти, осмотреться?', ask: () => {
      // Whoever has something to hide keeps the door; some people just do.
      const guilty = kase?.k.killer === p || kase?.k.lost?.host === p;
      const no = kase?.k.lost?.host === p || roll(2, p.id) < (guilty ? 0.7 : 0.15);
      if (no) return { text: guilty ? 'Нет. Без ордера — нет.' : 'Извините, не сейчас. Говорите здесь.', tags: [] };
      a.let = true;
      return { text: 'Проходите.', tags: [] };
    },
  });
  return out;
}
function knock(d: Door) {
  sound.fx('door-knock', 0, 0.9);
  if (kase) {
    const b = city.buildings[d.b];
    // In the house (walking its stairs counts), or in that flat.
    const awakeIn = (p: Person, unit?: number) => { const w = locate(city, p, gameT); return w.b === b.id && (unit === undefined || (w.place?.k === 'in' && w.place.unit === unit)); };
    const sleeping = (p: Person) => stayAt(city, p, gameT)?.act === 'sleep';
    // Flats over a shop shut for the night: its door is their street door, and they buzz one in just the same.
    const over = b.kind !== 'house' && b.units.some((u) => city.units[u].kind === 'flat');
    if (d.kind === 'front' && (b.kind === 'flat' || b.kind === 'office' || over)) {
      const there = b.units.flatMap((u) => city.units[u].residents).map((id) => city.people[id]).filter((p) => awakeIn(p));
      if (there.some((p) => !sleeping(p))) { d.hours = false; d.locked = false; say('Щёлкнул замок: открыли по домофону.', 'news'); }
      else say('Никто не отвечает.', 'no');
      return;
    }
    // A house's front door is the household's own door.
    const own = d.kind === 'unit' ? d.unit : d.kind === 'front' && b.kind === 'house' ? b.units[0] : -1;
    if (own >= 0) {
      const there = city.units[own].residents.map((id) => city.people[id]).filter((p) => awakeIn(p, own));
      if (!there.length) { say(kase.rescue.knock(own) ? 'Тишина. Потом глухие удары, будто ногой в стену.' : 'Тишина.'); return; }
      const asleep = there.every(sleeping);
      if (asleep && !knocked.has(d.id)) { knocked.add(d.id); say('Тишина. Потом скрипнула кровать.'); return; }
      if (answer?.d === d) return;
      // Someone comes to the door: an adult if there is one awake; he opens, and stands in the doorway.
      const up = there.filter((p) => !sleeping(p));
      const pool = (up.length ? up : there).filter((p) => p.age >= 16);
      const from = pool.length ? pool : there;
      const p = from[Math.floor(roll(3, own, Math.floor(gameT / 3600)) * from.length)];
      callToDoor(d, p, own);
      // The knock woke the house: the others get up too.
      rouse(d, own, p);
      say(asleep ? 'Шаги за дверью: кого-то разбудили.' : 'Шаги за дверью.');
      return;
    }
  }
  const unit = d.unit >= 0 ? d.unit : d.kind === 'front' && city.buildings[d.b].kind === 'house' ? city.buildings[d.b].units[0] : -1;
  const inside = unit >= 0
    ? city.units[unit].residents.map((id) => city.people[id]).filter((p) => { const pl = stayAt(city, p, gameT); return pl?.k === 'in' && pl.unit === unit; })
    : [];
  if (!inside.length) say('Тишина.');
  else if (inside.every((p) => stayAt(city, p, gameT)?.act === 'sleep')) say('Тишина. Потом скрипнула кровать.');
  else say('За дверью стихли. Никто не открыл.');
}

// ---- F: what can be done with it ----------------------------------------------------------------

const menu = new Menu(document.getElementById('menu')!, document.getElementById('hud')!);
let menuDoor: Door | null = null;
let menuAnimal: Animal | null = null;

function openMenu(d: Door): boolean {
  if (busy) return true;
  menuDoor = d;
  if (kase?.posts.taped(d)) { menu.show([{ text: 'Опечатано', ok: false, note: 'впустит патрульный', run: () => {} }]); return true; }
  const locked = isLocked(d);
  const key = kit.keys.has(d.id);
  const items: MenuItem[] = [];
  if (!d.broken) items.push(d.open ? { text: 'Закрыть', ok: !onTile(d), run: () => setOpen(d, false) } : { text: 'Открыть', ok: !locked, note: locked ? 'заперто' : undefined, run: () => setOpen(d, true) });
  if (d.lock > 0 && !d.broken) {
    items.push(locked
      ? { text: 'Отпереть ключом', ok: key, note: key ? undefined : 'нет ключа', run: () => { d.hours = false; d.locked = false; say('Ключ повернулся.'); } }
      : { text: 'Запереть ключом', ok: key && !d.open, note: !key ? 'нет ключа' : d.open ? 'открыта' : undefined, run: () => { d.hours = false; d.locked = true; say('Заперто на ключ.'); } });
    if (locked) {
      items.push({ text: 'Вскрыть отмычкой', ok: kit.picks, note: d.lock === 2 ? 'хороший замок' : 'простой замок', run: () => { busy = { d, kind: 'pick', t: 0, dur: d.lock === 2 ? (kase?.picksFast ? 3 : 6) : 2.5 }; } });
      items.push({ text: 'Выбить', ok: true, note: 'шумно', run: () => { busy = { d, kind: 'kick', t: 0, dur: 0.7 }; } });
    }
  }
  if (!d.open && !d.broken) items.push({ text: 'Постучать', ok: true, run: () => knock(d) });
  if (kase) items.push(...kase.lockMenu(d));
  // Somebody's trail has led here: the recording comes first.
  if (kase && d.kind === 'front') { const b = city.buildings[d.b]; items[kase.wantsFootage(b) ? 'unshift' : 'push'](...kase.doorMenu(b)); }
  if (!items.length) { menuDoor = null; return false; }
  menu.show(items);
  return true;
}
/** The case's menus: a person or a thing in reach, or what the place offers. */
let menuCase: { target: Target | null; x: number; y: number; follow?: boolean } | null = null;
function openCaseMenu(items: MenuItem[], t: Target | null): boolean {
  if (!items.length) return false;
  const [x, y] = t ? (t.k === 'clue' ? [t.c.x, t.c.y] : [t.x, t.y]) : [det.x, det.y];
  menuCase = { target: t, x, y };
  menu.show(items);
  return true;
}
function openAnimalMenu(a: Animal): boolean {
  menuAnimal = a;
  menu.show([...actionsFor(a), ...taxi.menu()]);
  return true;
}
function closeMenu() { menu.close(); menuDoor = null; menuAnimal = null; menuCase = null; }
menu.closed = closeMenu;
function placeMenu() {
  if (menuCase) {
    const m = menuCase;
    // A menu in the cab rides along with it.
    if (m.follow) { m.x = det.x; m.y = det.y; }
    const gone = m.target ? !near.some((c) => c.v.k === 'case' && sameTarget(c.v.t, m.target!)) : Math.hypot(det.x - m.x, det.y - m.y) > 1;
    if (gone) { closeMenu(); return; }
    menu.put(((m.x + 0.8) * T - vx) * zoom, ((m.y - 0.8) * T - vy) * zoom);
    return;
  }
  if (menuAnimal) {
    if (!near.some((c) => c.v.k === 'animal' && c.v.a === menuAnimal)) { closeMenu(); return; }
    menu.put(((menuAnimal.x + 0.8) * T - vx) * zoom, ((menuAnimal.y - 0.8) * T - vy) * zoom);
    return;
  }
  if (!menuDoor) return;
  if (!doorNear(menuDoor)) { closeMenu(); return; }
  menu.put(((menuDoor.gx + 1.2) * T - vx) * zoom, ((menuDoor.gy - 0.2) * T - vy) * zoom);
}

/** Doors a passer-by opened to walk through: shut again once they are past (they have the keys). */
const passing = new Set<Door>();
/** Each door's last state, to hear it open and shut. */
const wasOpen = new Map<Door, boolean>();
function tickDoors(dt: number) {
  const folk = [...drawn, ...(kase?.forensics.walkers ?? []), ...(kase?.takedown.walkers ?? []), ...(kase?.posts.walkers(gameT) ?? []), ...(kase?.mentor?.walkers ?? [])];
  for (const d of doors.values()) {
    stepDoorSwing(d, dt);
    // A door heard: on his floor, not the shops' sliding glass; one kicked in has its own crash.
    const was = wasOpen.get(d);
    if (was !== d.open) {
      wasOpen.set(d, d.open);
      if (was !== undefined && !d.auto && !d.broken && (det.b === d.b ? det.f === d.f : det.b < 0 && d.f === 0)) {
        sound.fx(d.open ? 'door-open' : 'door-close', Math.hypot(det.x - d.gx - 0.5, det.y - d.gy - 0.5), 0.55);
      }
    }
    if (d.broken) continue;
    if (d.auto) {
      const near = (x: number, y: number) => Math.abs(x - (d.gx + 0.5)) < 1.6 && Math.abs(y - (d.gy + 0.5)) < 1.6;
      const someone = near(det.x, det.y) || folk.some((p) => near(p.x, p.y));
      if (someone && !d.open && !isLocked(d)) d.open = true;
      else if (!someone && d.open && !onTile(d)) d.open = false;
      continue;
    }
    // Indoors people walk their own way through the house: on the floor in sight, whoever walks through
    // a shut door opens it, and shuts it behind them as they found it (never in his face).
    const inSight = (det.b === d.b && det.f === d.f) || (det.b < 0 && peek === d.b && d.f === 0) || (xray && d.f === 0 && det.b !== d.b);
    if (!inSight) { if (passing.delete(d)) d.open = false; continue; }
    const cx = d.gx + 0.5;
    const cy = d.gy + 0.5;
    // Walking up to it and through, or standing in the doorway itself — not someone just behind it.
    const through = folk.some((p) => {
      if (!p.inside) return false;
      const [along, across] = d.horiz ? [p.x - cx, p.y - cy] : [p.y - cy, p.x - cx];
      return Math.abs(along) < 0.6 && Math.abs(across) < (p.moving ? 0.95 : 0.78);
    });
    if (through && !d.open) { d.open = true; passing.add(d); }
    else if (!through && passing.has(d) && !onTile(d)) { d.open = false; passing.delete(d); }
  }
  toast.tick(dt, taxi.asking);
  if (!busy) return;
  if (det.moving || !doorNear(busy.d)) { busy = null; return; }
  busy.t += dt;
  if (busy.t >= busy.dur) finishBusy();
}

const doorPlate = new DoorPlate();
/** How near a flat's door he reads its number, tiles. */
const READS = 2.6;
/** The door of a flat he is coming up to along the landing: the nearest, and not from inside a flat. */
function flatNear(): Door | null {
  if (det.b < 0 || det.half) return null;
  const b = city.buildings[det.b], fl = b.floors[det.f];
  const ri = fl.room[(Math.floor(det.y) - b.y) * b.w + Math.floor(det.x) - b.x];
  if (ri >= 0 && fl.rooms[ri].unit >= 0) return null;
  let best: Door | null = null, bd = READS;
  for (const d of doorsOf.get(`${b.id}:${det.f}`) ?? []) {
    const k = Math.hypot(d.gx + 0.5 - det.x, d.gy + 0.5 - det.y);
    if (d.kind === 'unit' && city.units[d.unit]?.label && k < bd) { best = d; bd = k; }
  }
  return best;
}
const dwell = new Dwell();
let meant: OnE | null = null;
/** What E acts on, in words: the thing and the one plain act (F has the rest). */
function signOf(it: OnE): Pick<Sign, 'name' | 'act' | 'done'> {
  if (it.k === 'case') return kase!.signOf(it.t);
  if (it.k === 'animal') return { name: it.a.owner ? it.a.name : it.a.kind === 'cat' ? 'Кошка' : 'Собака', act: 'погладить' };
  if (it.k === 'taxi') return { name: 'Такси', act: taxi.canLeave ? 'выйти' : 'сесть' };
  if (it.k === 'car') return { name: 'Ваша машина', act: 'сесть' };
  if (it.k === 'switch') return { name: 'Свет', act: lampsOn.has(it.s.id) ? 'выключить' : 'включить' };
  return kase?.posts.taped(it.d) ? { name: 'Дверь', act: 'опечатано', done: true } : { name: 'Дверь', act: it.d.open ? 'закрыть' : 'открыть' };
}
/**
 * The plate over what E acts on, once he slows down by it; `tip`: where the mark over it points (px of S).
 * A flat's door (`here`: he is at it) has its number up at once, and from a few steps off.
 */
function sign(dt: number, here: Door | null, lock: boolean, tip: { x: number; y: number } | null) {
  const it = onE();
  const settled = dwell.tick(dt, !!it && !!meant && sameAim(it, meant), det.moving, who().running) && !!it;
  meant = it;
  const at = here ?? (it || kase?.busy ? null : flatNear());
  const u = at?.kind === 'unit' ? city.units[at.unit] : undefined;
  if (menu.open) { doorPlate.show(null); return; }
  if (!at || !u?.label) {
    doorPlate.show(it && tip && settled ? { x: tip.x * zoom, y: (tip.y - 10) * zoom, ...signOf(it) } : null);
    return;
  }
  doorPlate.show({
    x: ((at.gx + 0.5) * T - vx) * zoom, y: (at.gy * T - vy - 12) * zoom,
    name: u.label[0].toUpperCase() + u.label.slice(1), who: kase?.livesAt(u.id) ?? '', act: kase?.posts.taped(at) ? 'опечатано' : !here || !settled ? '' : lock ? 'осмотреть замок' : at.open ? 'закрыть' : 'открыть', want: !!kase?.wantedUnits().has(u.id),
  });
}

/** Leaves on the floor he sees. From the street the roof hides them. */
function drawDoors(interiors: { b: Building; f: number }[]) {
  for (const { b, f } of interiors) drawFloorDoors(S, doorsOf.get(`${b.id}:${f}`) ?? [], b, b.x * T - vx, b.y * T - vy);
  // The scene's door: the flat's own, a house's street door.
  if (kase && !kase.closed) for (const { b, f } of interiors) {
    if (b !== kase.k.b || (kase.k.moved && !kase.trace.known) || kase.k.lost) continue;
    for (const d of doorsOf.get(`${b.id}:${f}`) ?? [])
      if (kase.k.house ? d.kind === 'front' : d.kind === 'unit' && d.unit === kase.k.unit.id) drawTape(S, d, d.gx * T - vx, d.gy * T - vy);
  }
  // A home held till it is searched.
  if (kase) for (const { b, f } of interiors) for (const d of doorsOf.get(`${b.id}:${f}`) ?? []) if (kase.posts.taped(d)) drawTape(S, d, d.gx * T - vx, d.gy * T - vy);
  if (busy) {
    const px = Math.round(det.x * T - vx) - 8;
    const py = Math.round(det.y * T - vy) - 16;
    S.fillStyle = '#0c0a14';
    S.fillRect(px - 1, py - 1, 18, 4);
    S.fillStyle = busy.kind === 'pick' ? '#c9a24a' : '#c25a3a';
    S.fillRect(px, py, Math.round(16 * Math.min(1, busy.t / busy.dur)), 2);
  }
}

/**
 * Blocked going (ax, ay): if the way ahead opens a step to one side (a doorway, a gap between things),
 * and he is within half a tile of lining up with it, move him sideways toward it by up to `v`.
 */
function slideToGap(ax: number, ay: number, v: number) {
  const r = 0.28;
  const ahead = ay ? Math.floor(det.y + ay * (r + 0.1)) : Math.floor(det.x + ax * (r + 0.1));
  const along = ay ? det.x : det.y;
  let best: number | null = null;
  for (const c of [Math.floor(along) - 1, Math.floor(along), Math.floor(along) + 1]) {
    const open = ay ? walkTile(c, ahead) : walkTile(ahead, c);
    if (!open) continue;
    const off = c + 0.5 - along;
    if (Math.abs(off) > 0.62 || Math.abs(off) < 1e-3) continue;
    if (best === null || Math.abs(off) < Math.abs(best)) best = off;
  }
  if (best === null) return;
  const s = Math.sign(best) * Math.min(Math.abs(best), v);
  if (ay) tryStep(det.x + s, det.y);
  else tryStep(det.x, det.y + s);
}

function moveDetective(dt: number) {
  if (kase?.busy || skip > 0 || taxi.holds || garage.holds) { det.moving = false; return; }
  let vx = 0;
  let vy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
  det.moving = vx !== 0 || vy !== 0;
  if (!det.moving) return;
  if (det.seat) { det.x = det.seat.x; det.y = det.seat.y; det.seat = null; }
  const n = Math.hypot(vx, vy);
  const v = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6 : 3.2) * dt;
  vx = (vx / n) * v;
  vy = (vy / n) * v;
  det.dx = vx;
  det.dy = vy;
  const x0 = det.x;
  const y0 = det.y;
  tryStep(det.x + vx, det.y);
  tryStep(det.x, det.y + vy);
  // A doorway is one tile wide: walking at it a little off its middle, he slides along the wall into it
  // instead of stopping dead on the jamb.
  if (vx === 0 && det.y === y0) slideToGap(0, Math.sign(vy), Math.abs(vy));
  if (vy === 0 && det.x === x0) slideToGap(Math.sign(vx), 0, Math.abs(vx));
  // Feet follow the ground actually covered: a stride is ~0.7 tile, so running steps faster,
  // and pressing against a wall doesn't walk on the spot.
  const moved = Math.hypot(det.x - x0, det.y - y0);
  det.moving = moved > 1e-4;
  det.phase += moved * 4.5;
  const tx = Math.floor(det.x);
  const ty = Math.floor(det.y);
  const bi = city.bidx[ty * MW + tx];
  if (bi < 0) { det.b = -1; det.f = 0; det.half = false; }
  else if (bi !== det.b) { det.b = bi; det.f = 0; det.half = false; }
}

// ---- traffic --------------------------------------------------------------------------------------

/** Everything solid on the street, for collisions and for the cars to brake for (engine/world.ts). */
const world = new World(64);
const traffic = new Traffic(world, city);
let realT = 0;
// Winter: the snow on the ground, the tractors on the pavements, the plows in the traffic, the lights, the flakes.
const snow = WINTER ? new SnowField(city) : null;
const tractors = snow ? new Tractors(snow, world) : null;
const plows = snow ? new Plows(traffic) : null;
const xmas = WINTER ? new Lights(city) : null;
const flakes = WINTER ? new Snowfall() : null;
/** The lights run on the game clock, the same one the walkers wait on. */
const lightFor = (horiz: boolean) => signalAt(horiz, gameT);
/** A cab: hailed at the kerb (F), boarded (E), driven to an address. */
const taxi = new Taxi({
  city, world, traffic, det, kase, say, look: DET_LOOK, light: lightFor,
  menu: (items) => { if (openCaseMenu(items, null)) menuCase!.follow = true; },
  drawDet: (g, x, y, dx, dy, phase, moving) => drawPerson(g, x, y, DET_LOOK, dx, dy, phase, moving),
});
/** His own car: bought at the used-car lot, driven by hand (W/S/A/D, Space), left where he stops it. */
const SELLER_LOOK: Look = { coat: '#5a3a2a', hair: '#3a2a1c', skin: '#d8a888', hat: 'cap', hatColor: '#7a2a24', umbrella: null };
const garage = new Garage({
  city, world, det, animals, keys, say,
  now: () => gameT,
  menu: (items) => { if (openCaseMenu(items, null)) menuCase!.follow = true; },
  card: (c) => { card.show(c); },
  drawDet: (g, x, y, dx, dy, phase, moving) => drawPerson(g, x, y, DET_LOOK, dx, dy, phase, moving),
  drawSeller: (g, x, y, dx, dy) => drawPerson(g, x, y, SELLER_LOOK, dx, dy, 0, false),
}, startB ? { x: (startB.door.x + 0.5) * T, y: (startB.front === 'S' ? startB.door.y + 1.5 : startB.door.y - 0.5) * T } : { x: det.x * T, y: det.y * T }, q.get('cash') ? Number(q.get('cash')) : undefined);
// The patrol is still at the scene, lights going.
if (kase && !kase.k.lost) garage.scene(kase.k.moved ? { x: kase.k.moved.track[0].x, y: kase.k.moved.track[0].y, open: true } : kase.k.b, !!kase.k.street);
/** The case's own cars: they drive in the traffic. */
if (kase) kase.squad = new Squad({ city, world, traffic, light: lightFor, clock: () => gameT });
/** Police and ambulance lights this frame (world px), for their glow on the next. */
let flashes: { x: number; y: number; rgb: string }[] = [];

let glints: Glint[] = [];
/** The detective, the people out on the street and the animals, as bodies in the world. */
const detBody = world.add(Layer.PLAYER, WALKER, det.x * T, det.y * T);
const folk: Body[] = [];
const beasts = animals.map((a) => world.add(Layer.ANIMAL, BEAST, a.x * T, a.y * T, 0, a));
/** `dt`: the traffic's seconds since the last time. */
function syncBodies(dt: number) {
  // Walking to a car's door or from it, he is on foot like anyone: the traffic brakes for him.
  const m = taxi.cab.man.shown ? taxi.cab.man : garage.man.shown ? garage.man : null;
  detBody.off = det.b >= 0 || (!m && (taxi.holds || garage.holds));
  const x = m ? m.x : det.x * T, y = m ? m.y : det.y * T;
  // His pace in the street's own seconds; a jump (in or out of a car, through a door) is no pace.
  const far = Math.hypot(x - detBody.x, y - detBody.y);
  detBody.vx = dt > 0 && far < 2 * T ? (x - detBody.x) / dt : 0;
  detBody.vy = dt > 0 && far < 2 * T ? (y - detBody.y) / dt : 0;
  world.move(detBody, x, y);
  const out = drawn.filter((d) => !d.inside);
  while (folk.length < out.length) folk.push(world.add(Layer.PERSON, WALKER, 0, 0));
  folk.forEach((b, i) => { const d = out[i]; b.off = !d; if (!d) return;
    const n = Math.hypot(d.dx, d.dy) || 1, v = d.moving ? SPEED * T * 2 : 0;
    b.vx = (d.dx / n) * v; b.vy = (d.dy / n) * v;
    world.move(b, d.x * T, d.y * T);
  });
  animals.forEach((a, i) => world.move(beasts[i], a.x * T, a.y * T));
}

// ---- people & cameras -----------------------------------------------------------------------------

interface Drawn { p: Person | null; x: number; y: number; dx: number; dy: number; moving: boolean; place: Place | null; inside: boolean }
let drawn: Drawn[] = [];
/** Rooms with someone awake in them: 'tv' glows blue. Key: building:floor:room. */
const litRooms = new Map<string, 'warm' | 'tv'>();
/** Rooms the detective has put the light on in (switches.ts). */
const lampsOn = new Set<string>();
/** Rooms he put the light on in, on his way to the door: on until he is back where he was. */
const trail = new Map<number, Set<string>>();

/** Those out on the pavement letting a snow tractor by. */
const asides = new Asides();
let asideT = gameT;

function gather(): Drawn[] {
  const out: Drawn[] = [];
  const dtAside = gameT - asideT;
  asideT = gameT;
  litRooms.clear();
  for (const p of city.people) {
    if (!p.segs && (p.appears > gameT + 1 || (p.stays.length === 2 && p.appears + 400 < gameT))) continue;
    const w = locate(city, p, gameT);
    // In the back of a patrol car: the car is drawn, not him.
    if (w.car) continue;
    const seen = (b: number, f: number) => (det.b === b && det.f === f) || (det.b < 0 && peek === b && f === 0) || (xray && f === 0 && det.b !== b);
    // Walking about his own flat he puts the light on where he goes; the way to a knocked door stays lit
    // until he is settled again.
    if (!w.place && w.b >= 0) {
      const B = city.buildings[w.b];
      const ri = B.floors[w.f].room[Math.floor(w.y - B.y) * B.w + Math.floor(w.x - B.x)];
      if (ri >= 0 && B.floors[w.f].rooms[ri].unit >= 0) {
        const key = `${B.id}:${w.f}:${ri}`;
        litRooms.set(key, 'warm');
        if (p.away || answer?.p === p) { let s = trail.get(p.id); if (!s) trail.set(p.id, (s = new Set())); s.add(key); }
      }
    }
    const lights = trail.get(p.id);
    if (lights) {
      if (w.place && !p.away && answer?.p !== p) trail.delete(p.id);
      else for (const k of lights) litRooms.set(k, 'warm');
    }
    if (!w.place) {
      // Walking: the street, or the corridors and stairs of a house.
      asides.drop(p.id);
      if (w.b < 0) out.push({ p, x: w.x, y: w.y, dx: w.dx, dy: w.dy, moving: w.moving, place: null, inside: false });
      else if (seen(w.b, w.f)) out.push({ p, x: w.x, y: w.y, dx: w.dx, dy: w.dy, moving: w.moving, place: null, inside: true });
      continue;
    }
    const pl = w.place;
    if (pl.k === 'edge') continue;
    if (pl.k === 'out') {
      const by = tractors && !pl.pose && pl.what !== 'мёртв' ? asides.step(p.id, w.x, w.y, tractors.all, dtAside, p.held !== undefined) : null;
      out.push({ p, x: w.x, y: w.y, dx: 0, dy: 1, moving: false, ...by, place: pl, inside: false });
      continue;
    }
    const b = city.buildings[pl.b];
    if (pl.act !== 'sleep') {
      const ri = b.floors[pl.f].room[Math.floor(pl.y) * b.w + Math.floor(pl.x)];
      const key = `${b.id}:${pl.f}:${ri}`;
      if (pl.act === 'tv') { if (!litRooms.has(key)) litRooms.set(key, 'tv'); } else litRooms.set(key, 'warm');
    }
    if (seen(pl.b, pl.f)) {
      const sway = pl.pose || pl.act || p.held !== undefined ? 0 : Math.sin(gameT / 40 + p.id) * 0.15;
      // `side` is where their back is: they face the other way (the table, the counter, the TV).
      out.push({ p, x: w.x + sway, y: w.y, dx: w.dx, dy: w.dy, moving: false, place: pl, inside: true });
    }
  }
  // Someone stopped to talk turns to the detective.
  for (const d of out) if (d.p && d.p.held !== undefined) { d.dx = det.x - d.x; d.dy = det.y - d.y; d.moving = false; }
  return out;
}

/** Opening hours run on the time of day, so a café that shut at 21:00 opens again at 07:00. */
const openNow = (b: Building) => { if (!b.open) return false; const h = gameT % 86400; return (h >= b.open[0] && h < b.open[1]) || (h + 86400 >= b.open[0] && h + 86400 < b.open[1]); };

// ---- day & night ----------------------------------------------------------------------------------

const sky = new Sky();
const lamps = new Lamps(city);
/** Street lamps come on one by one in the dusk, off again at dawn. */
const lampOn = (x: number, y: number) => sky.dark > 0.3 + (((x * 7 + y * 13) % 100) / 100) * 0.25;

const roomLit = (b: Building, f: number, ri: number): false | 'warm' | 'tv' => {
  const r = b.floors[f].rooms[ri];
  // Not on a recording: nobody had been there yet.
  if (!tape && lampsOn.has(roomKey(b.id, f, ri))) return 'warm';
  // The duty prosecutor works all night: his office is lit.
  if (kase && b.id === kase.pros.b && f === kase.pros.f && b.floors[f].room[(Math.floor(kase.pros.y) - b.y) * b.w + Math.floor(kase.pros.x) - b.x] === ri) return 'warm';
  // The station never sleeps: its corridors and the detectives' floor are lit all night.
  if (b.kind === 'police' && (r.type === 'hall' || r.type === 'bureau')) return 'warm';
  if (r.unit < 0) return (det.b === b.id && det.f === f) || (f === 0 && openNow(b)) ? 'warm' : litRooms.get(`${b.id}:${f}:${ri}`) ?? false;
  if (b.open && f === 0) return openNow(b) ? 'warm' : false;
  return litRooms.get(`${b.id}:${f}:${ri}`) ?? false;
};
const tvFlick = (n: number) => 0.55 + 0.45 * Math.abs(Math.sin(realT * 3.1 + n) * Math.sin(realT * 1.7 + n * 2));

// ---- relief: buildings as boxes -------------------------------------------------------------------

const slabs: Slab[] = [
  ...city.outer.map((r, i) => ({ id: 1000 + i, x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T, floors: 3 + ((i * 5 + r.x) % 5), roof: r.roof, b: null })),
  ...city.buildings.map((b) => ({ id: b.id, x: b.x * T, y: b.y * T, w: b.w * T, h: b.h * T, floors: b.floors.length, roof: b.roof, b })),
  ...city.walls.map((r, i): Slab => ({ id: 5000 + i, x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T, floors: r.tower ? 2 : 1, roof: '#6a686c', b: null, style: r.tower ? 'tower' : 'wall' })),
];
let roofsRelief: HTMLCanvasElement | null = null;
/** This frame's relief projection, null in the flat view. */
let rv: View | null = null;
const env: Env = {
  open: (b) => openNow(b),
  lit: (b, face) => (f, i): Lit => {
    // The room just inside that wall tile.
    const [ix, iy] = face === 'N' ? [i, 1] : face === 'S' ? [i, b.h - 2] : face === 'W' ? [1, i] : [b.w - 2, i];
    const ri = b.floors[f].room[iy * b.w + ix];
    return ri >= 0 ? roomLit(b, f, ri) : false;
  },
};
const facades = new Map<string, { f: Facade; t: number }>();
/** A facade, painted again only when its lit windows change (checked twice a second). */
function facadeOf(sl: Slab, face: Face): Facade {
  const key = `${sl.id}:${face}`;
  const hit = facades.get(key);
  if (hit && (!sl.b || realT - hit.t < 0.5)) return hit.f;
  const spec = specFor(sl, face, env);
  if (hit) { hit.t = realT; if (facadeSig(spec) === hit.f.sig) return hit.f; }
  const f = paintFacade(spec);
  facades.set(key, { f, t: realT });
  return f;
}
let spots: Spot[] = [];
let shapes: Shape[] = [];


const camLog = new CamLog(city, entriesEl, gameT);

// ---- card -----------------------------------------------------------------------------------------

/** His card, on the right of the screen. */
const openCard = (p: Person) => showPerson(card, city, p, gameT, !!q.get('debug'));

screen.addEventListener('click', (e) => {
  const wx = vx + e.clientX / zoom;
  const wy = vy + e.clientY / zoom;
  let best: Drawn | null = null;
  let bd = 9;
  for (const d of drawn) {
    if (!d.p) continue;
    const dist = Math.hypot(d.x * T - wx, d.y * T - wy);
    if (dist < bd) { bd = dist; best = d; }
  }
  let own: Standing | null = null;
  // Those of the case, on the street or on a floor in sight.
  for (const s of kase?.standing() ?? []) {
    if (s.b >= 0 && !(det.b === s.b && det.f === s.f) && !(det.b < 0 && peek === s.b && s.f === 0)) continue;
    const dist = Math.hypot(s.x * T - wx, s.y * T - wy);
    if (dist < bd) { bd = dist; own = s.who; }
  }
  if (own) card.show(castCard(own, city.seed));
  else if (best?.p) openCard(best.p);
  else card.close();
});

// ---- lights ---------------------------------------------------------------------------------------

/** A failing lamp: steady most of the time, a short stutter every 8–14 s. */
const flick = (seedN: number) => { const cyc = 8 + (Math.abs(Math.round(seedN)) % 7); const t = (realT + seedN) % cyc; return t > 0.8 ? 1 : Math.sin(t * 38) > 0.1 ? 1 : 0.2; };

interface Win { b: Building; f: number; x: number; y: number; ri: number; nx: number; ny: number }
const windows: Win[] = [];
for (const b of city.buildings)
  b.floors.forEach((fl, f) => {
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        if (fl.t[y * b.w + x] !== FT.WIN) continue;
        const nx = x === 0 ? -1 : x === b.w - 1 ? 1 : 0;
        const ny = y === 0 ? -1 : y === b.h - 1 ? 1 : 0;
        const ri = fl.room[(y - ny) * b.w + (x - nx)];
        if (ri >= 0) windows.push({ b, f, x, y, ri, nx, ny });
      }
  });

/** The bottom taken by a talk, screen px: the view goes up from under it smoothly. */
let under = 0;
let vx = 0;
let vy = 0;
const inView = (x: number, y: number, w: number, h: number) => x + w > vx && y + h > vy && x < vx + sw && y < vy + sh;

const torchPoly = () => beam(det.x, det.y, Math.atan2(mouse.y - det.y * T, mouse.x - det.x * T), 0.42, 9);
/** A cone of light on the floor he is on, stopped by the walls: from (x, y) along a0, `half` to each side, `far` tiles. */
function beam(x: number, y: number, a0: number, half: number, far: number): { x: number; y: number }[] {
  const pts = [{ x, y }];
  for (let i = 0; i <= 24; i++) {
    const a = a0 - half + (2 * half * i) / 24;
    let d = 0;
    while (d < far) {
      const tx = Math.floor(x + Math.cos(a) * (d + 0.15));
      const ty = Math.floor(y + Math.sin(a) * (d + 0.15));
      if (!walkTile(tx, ty) && !isFurn(tx, ty)) break;
      d += 0.15;
    }
    pts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
  }
  return pts;
}
/** The technicians' camera flashes on his floor now, each a short bright beam. */
const camFlashes = () => tape ? [] : (kase?.forensics.flashes(gameT) ?? []).filter((f) => det.b === f.b && (f.b < 0 || det.f === f.f)).map((f) => ({ ...f, poly: beam(f.x, f.y, f.a, 0.62, 6) }));
function fillBeam(g: CanvasRenderingContext2D, x: number, y: number, far: number, poly: { x: number; y: number }[], rgb: string, a: number) {
  const gr = g.createRadialGradient(x * T, y * T, 0, x * T, y * T, far * T);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.35, `rgba(${rgb},${a * 0.7})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  poly.forEach((p, i) => (i ? g.lineTo(p.x * T, p.y * T) : g.moveTo(p.x * T, p.y * T)));
  g.closePath();
  g.fill();
}
const isFurn = (tx: number, ty: number) => {
  if (det.b < 0) { const v = city.ground[ty * MW + tx]; return v !== GD.BLD && v !== GD.OUTER && v !== GD.WALL; }
  const b = city.buildings[det.b];
  const i = (ty - b.y) * b.w + (tx - b.x);
  return tx >= b.x && ty >= b.y && tx < b.x + b.w && ty < b.y + b.h && !!b.floors[det.f].solid[i];
};
const mouse = { x: 0, y: 0 };
screen.addEventListener('mousemove', (e) => { mouse.x = vx + e.clientX / zoom; mouse.y = vy + e.clientY / zoom; });

function lighting(interiors: { b: Building; f: number }[]) {
  L.setTransform(1, 0, 0, 1, 0, 0);
  L.globalCompositeOperation = 'source-over';
  L.fillStyle = sky.color;
  L.fillRect(0, 0, light.width, light.height);
  L.setTransform(LS, 0, 0, LS, -vx * LS, -vy * LS);
  // Relief: walls catch the glow of the sky (more near the top), far to near, roofs back to plain night.
  for (const s of shapes) {
    if (s.k === 'roof') { L.fillStyle = sky.color; L.fillRect(s.x + vx, s.y + vy, s.w, s.h); continue; }
    const gr = L.createLinearGradient(s.bx + vx, s.by + vy, s.tx + vx, s.ty + vy);
    gr.addColorStop(0, mix('#3c4070', '#c8c8d2', 1 - sky.dark));
    gr.addColorStop(1, mix('#7a7cb0', '#ececf0', 1 - sky.dark));
    L.fillStyle = gr;
    L.beginPath();
    for (let i = 0; i < 8; i += 2) (i ? L.lineTo(s.p[i] + vx, s.p[i + 1] + vy) : L.moveTo(s.p[i] + vx, s.p[i + 1] + vy));
    L.closePath();
    L.fill();
  }
  L.globalCompositeOperation = 'lighter';
  for (const l of city.lamps) {
    if (l.mode === 'dead' || !lampOn(l.x, l.y) || !inView(l.x - 80, l.y - 80, 160, 160)) continue;
    const a = (l.mode === 'flicker' ? flick(l.x + l.y) : 1) * sky.dark;
    // A pool of light on the ground under each head; a lantern's is smaller and warmer.
    // On snow a pool of light shows twice as bright: a little less of it.
    const heads = lamps.heads(l);
    const post = l.kind === 'post' || (!l.kind && !lamps.axis(l));
    for (const [hx, hy] of heads) glow(L, hx, hy, post ? 60 : heads.length > 1 ? 64 : 72, post ? '255,200,140' : '255,190,120', (post ? 0.75 : WINTER ? 0.62 : 0.8) * a);
  }
  for (const b of city.buildings) {
    if (!inView(b.x * T - 80, b.y * T - 80, b.w * T + 160, b.h * T + 160)) continue;
    const open = openNow(b);
    if (b.sign && open && peek !== b.id) { const s = signAt(b); glow(L, s.x + 8, s.y + (b.front === 'S' ? 10 : -4), 60, hexRgb(b.sign.color), 0.55 * sky.dark); }
  }
  for (const w of windows) {
    const b = w.b;
    if (w.f > 1 || !inView((b.x + w.x) * T - 40, (b.y + w.y) * T - 40, 80, 80)) continue;
    const lit = roomLit(b, w.f, w.ri);
    if (!lit) continue;
    const cx = (b.x + w.x + 0.5 + w.nx * 0.9) * T;
    const cy = (b.y + w.y + 0.5 + w.ny * 0.9) * T;
    const shop = b.open && w.f === 0;
    const tv = lit === 'tv' ? tvFlick(b.id + w.ri) : 1;
    glow(L, cx, cy, shop ? 30 : w.f === 0 ? 20 : 14, lit === 'tv' ? '130,160,255' : shop && b.kind === 'shop' ? '200,230,255' : '255,205,140', (shop ? 0.5 : w.f === 0 ? 0.42 : 0.25) * tv * sky.dark);
  }
  // Lit windows on the walls (relief view), where the wall puts them on screen.
  for (const s of spots) glow(L, s.x + vx, s.y + vy, s.r, s.rgb, s.a * sky.dark);
  for (const { b, f } of interiors) {
    b.floors[f].rooms.forEach((r, ri) => {
      const lit = roomLit(b, f, ri);
      if (!lit) return;
      const k = 0.15 + 0.85 * sky.dark;
      L.fillStyle = lit === 'tv' ? `rgba(130,160,255,${0.5 * tvFlick(b.id + ri) * k})`
        : r.type === 'shop' || r.type === 'laundry' ? `rgba(200,220,235,${0.72 * k})` : `rgba(255,214,165,${0.62 * k})`;
      L.fillRect((b.x + r.x) * T - 2, (b.y + r.y) * T - 2, r.w * T + 4, r.h * T + 4);
    });
  }
  for (const { car, x, y, a } of carsNow()) {
      if (sky.dark < 0.25 || !inView(x - 120, y - 120, 240, 240)) continue;
      const ux = Math.cos(a), uy = Math.sin(a);
      headlights(L, { x, y, a }, CAR_L / 2, 95, 0.2, 0.6 * sky.dark);
      glow(L, x - ux * MODELS[car.model ?? 'sedan'].hl, y - uy * MODELS[car.model ?? 'sedan'].hl, 16, '255,40,40', 0.5);
    }
  if (!tape) {
    taxi.light(L, glow, sky.dark, realT);
    garage.light(L, glow, sky.dark, flashes);
    glow(L, det.x * T, det.y * T, 26, '190,200,255', 0.25 * sky.dark);
  }
  if (xmas) {
    xmas.light(L, glow, sky.dark, inView);
    // The plows' and the tractors' beacons sweep the snow amber.
    for (const b of beacons()) if (beaconOn(realT, b.ph) && inView(b.x - 50, b.y - 50, 100, 100)) glow(L, b.x, b.y, 48, '255,170,50', 0.55 * Math.max(0.3, sky.dark));
  }
  if (det.torch && !tape) {
    const poly = torchPoly();
    const gr = L.createRadialGradient(det.x * T, det.y * T, 0, det.x * T, det.y * T, 9 * T);
    gr.addColorStop(0, 'rgba(255,245,220,0.85)');
    gr.addColorStop(1, 'rgba(255,245,220,0)');
    L.fillStyle = gr;
    L.beginPath();
    poly.forEach((p, i) => (i ? L.lineTo(p.x * T, p.y * T) : L.moveTo(p.x * T, p.y * T)));
    L.closePath();
    L.fill();
  }
  const shots = camFlashes();
  for (const f of shots) fillBeam(L, f.x, f.y, 6, f.poly, '236,242,255', f.k);
  // Lamps, signs and headlights light the street and the walls, never the roofs over them: put the
  // plain night back over every roof still in sight (a nearer wall cuts a farther roof).
  RM.setTransform(1, 0, 0, 1, 0, 0);
  RM.globalCompositeOperation = 'source-over';
  RM.clearRect(0, 0, roofMask.width, roofMask.height);
  RM.setTransform(LS, 0, 0, LS, -vx * LS, -vy * LS);
  RM.fillStyle = sky.color;
  if (rv) {
    for (const s of shapes) {
      if (s.k === 'roof') { RM.globalCompositeOperation = 'source-over'; RM.fillRect(s.x + vx, s.y + vy, s.w, s.h); continue; }
      RM.globalCompositeOperation = 'destination-out';
      RM.beginPath();
      for (let i = 0; i < 8; i += 2) (i ? RM.lineTo(s.p[i] + vx, s.p[i + 1] + vy) : RM.moveTo(s.p[i] + vx, s.p[i + 1] + vy));
      RM.closePath();
      RM.fill();
    }
  } else if (!xray) {
    for (const b of city.buildings)
      if (peek !== b.id && inView(b.x * T, b.y * T, b.w * T, b.h * T)) RM.fillRect(b.x * T, b.y * T, b.w * T, b.h * T);
  }
  L.setTransform(1, 0, 0, 1, 0, 0);
  L.globalCompositeOperation = 'source-over';
  L.drawImage(roofMask, 0, 0);
  S.globalCompositeOperation = 'multiply';
  S.imageSmoothingEnabled = true;
  S.drawImage(light, 0, 0, light.width, light.height, 0, 0, light.width / LS, light.height / LS);
  S.imageSmoothingEnabled = false;
  // A flash is more than lit: what is near it is washed out for a moment.
  if (shots.length) {
    S.globalCompositeOperation = 'lighter';
    S.save();
    S.translate(-vx, -vy);
    for (const f of shots) fillBeam(S, f.x, f.y, 4, f.poly, '225,235,255', f.k * 0.4);
    S.restore();
  }
  S.globalCompositeOperation = 'source-over';
}

function emissive() {
  flashes = [];
  S.globalCompositeOperation = 'source-over';
  // The switches on the floor he is on: a small plate with a light in it, to be found in the dark.
  if (!tape && det.b >= 0) for (const s of switchesOf(city.buildings[det.b], det.f)) {
    const x = Math.round(s.x * T - vx), y = Math.round(s.y * T - vy), lit = litRooms.has(s.id) || lampsOn.has(s.id);
    S.fillStyle = '#16131f'; S.fillRect(x - 2, y - 2, 5, 5);
    S.fillStyle = lit ? '#e6dfce' : '#8d8798'; S.fillRect(x - 1, y - 1, 3, 3);
    S.fillStyle = lit ? '#a79f8c' : '#d8924a'; S.fillRect(x, y, 1, 1);
    const near = 1 - Math.hypot(s.x - det.x, s.y - det.y) / 6;
    if (!lit && near > 0) { S.globalCompositeOperation = 'lighter'; glow(S, x, y, 6, '255,170,70', 0.4 * near); S.globalCompositeOperation = 'source-over'; }
  }
  for (const b of city.buildings) {
    if (!inView(b.x * T - 40, b.y * T - 40, b.w * T + 80, b.h * T + 80)) continue;
    const roofed = peek !== b.id && !xray;
    const open = openNow(b);
    if (b.sign && roofed && open) {
      const s = signAt(b);
      const dead = b.kind === 'laundry' ? (i: number) => i === 3 && !((realT % 11) < 0.5 && Math.sin(realT * 40) > 0) : undefined;
      // In relief the sign hangs on the wall (painted with the facade); only its reflection stays here.
      if (!relief) pixelText(S, b.sign.text, s.x - vx, s.y - vy, b.sign.color, dead);
      S.globalCompositeOperation = 'lighter';
      if (!relief) glow(S, s.x - vx + b.sign.text.length * 2, s.y - vy + 2, 22, hexRgb(b.sign.color), 0.3);
      // Its reflection on the wet pavement below (not on snow).
      const ry = b.front === 'S' ? (b.y + b.h) * T + 2 : b.y * T - 26;
      for (let k = 0; k < (WINTER ? 0 : 6); k++) {
        const wob = Math.round(Math.sin(realT * 3 + k) * 1.5);
        S.fillStyle = `rgba(${hexRgb(b.sign.color)},${0.08 - k * 0.01})`;
        S.fillRect(s.x - vx + wob, ry - vy + k * 4, b.sign.text.length * 4, 2);
      }
      S.globalCompositeOperation = 'source-over';
    }
  }
  // Lit windows seen from above: a warm sliver on the roof's edge.
  for (const w of windows) {
    const b = w.b;
    if (peek === b.id || xray || relief || sky.dark < 0.4) continue;
    if (!inView((b.x + w.x) * T, (b.y + w.y) * T, T, T) || !roomLit(b, w.f, w.ri)) continue;
    const px = (b.x + w.x) * T - vx;
    const py = (b.y + w.y) * T - vy;
    S.fillStyle = w.f === 0 && b.open ? (b.kind === 'shop' ? '#d8f0ff' : '#ffc890') : roomLit(b, w.f, w.ri) === 'tv' ? (tvFlick(b.id + w.ri) > 0.75 ? '#a8c0ff' : '#7890d8') : '#e8b870';
    if (w.ny) S.fillRect(px + 3, py + (w.ny > 0 ? T - 1 : 0), T - 6, 1);
    else S.fillRect(px + (w.nx > 0 ? T - 1 : 0), py + 3, 1, T - 6);
  }
  for (const { car, x, y, a, signal } of carsNow()) {
      if (!inView(x - 30, y - 30, 60, 60)) continue;
      const ux = Math.cos(a), uy = Math.sin(a);
      const px = (ox: number, oy: number) => [Math.round(x - vx + ux * ox - uy * oy), Math.round(y - vy + uy * ox + ux * oy)];
      const hl = MODELS[car.model ?? 'sedan'].hl;
      S.fillStyle = '#fff6d8';
      for (const oy of [-7, 6]) { const [lx, ly] = px(hl - 1, oy); S.fillRect(lx - 1, ly - 1, 2, 2); }
      S.fillStyle = car.v < 10 ? '#ff4040' : '#c02828';
      for (const oy of [-7, 6]) { const [lx, ly] = px(-hl, oy); S.fillRect(lx - 1, ly - 1, 2, 2); }
      // Its indicator, before a turn and in it, or as it pulls out.
      if (signal && Math.floor(realT * 2.6) % 2 === 0) { S.fillStyle = '#ffb030'; for (const ox of [hl - 2, -hl + 1]) { const [lx, ly] = px(ox, signal * 9); S.fillRect(lx - 1, ly - 1, 2, 2); } }
      // A patrol car or an ambulance on a call.
      if (car.siren && car.model) {
        const f = drawFlash(S, x - vx, y - vy, a, car.model, realT + car.vmax * 0.07);
        if (f) flashes.push({ x: f.x + vx, y: f.y + vy, rgb: f.rgb });
      }
    }
  if (!tape) taxi.lamps(S, vx, vy, realT);
  if (!tape) flashes = [...flashes, ...garage.lamps(S, vx, vy, realT, sky.dark)];
  // Lit signal lamps stay bright through the night shading, with a little halo.
  for (const g of glints) {
    S.fillStyle = g.rgb;
    S.fillRect(g.x, g.y, g.w, g.h);
    S.globalCompositeOperation = 'lighter';
    glow(S, g.x + g.w / 2, g.y + g.h / 2, 6, hexRgb(g.rgb), 0.5);
    S.globalCompositeOperation = 'source-over';
  }
  if (xmas) {
    xmas.draw(S, rv, vx, vy, sw, sh, realT, sky.dark, (id) => peek === id || xray);
    for (const b of beacons()) {
      if (!inView(b.x - 10, b.y - 10, 20, 20) || covered(b.x - vx, b.y - vy)) continue;
      const on = beaconOn(realT, b.ph);
      S.fillStyle = on ? '#ffb030' : '#7a4a10';
      S.fillRect(Math.round(b.x - vx) - 1, Math.round(b.y - vy) - 1, 2, 2);
      if (on) { S.globalCompositeOperation = 'lighter'; glow(S, b.x - vx, b.y - vy, 8, '255,170,50', 0.6); S.globalCompositeOperation = 'source-over'; }
    }
  }
  // The cones go on a layer of their own, the buildings drawn over the street cut out of it.
  if (tape) return;
  if (showCams) {
    if (coneLayer.width !== sw || coneLayer.height !== sh) { coneLayer.width = sw; coneLayer.height = sh; }
    CL.setTransform(1, 0, 0, 1, 0, 0);
    CL.clearRect(0, 0, sw, sh);
  }
  for (const cam of kase?.tapes.eyes ?? []) {
    const at = cam.post, x = at.x * T - vx, y = at.y * T - vy;
    if (x < -20 || y < -20 || x > sw + 20 || y > sh + 20) continue;
    if (showCams) {
      CL.fillStyle = 'rgba(255,70,70,0.07)';
      CL.strokeStyle = 'rgba(255,90,90,0.3)';
      CL.beginPath();
      cam.poly.forEach((p, k) => (k ? CL.lineTo(p.x * T - vx, p.y * T - vy) : CL.moveTo(p.x * T - vx, p.y * T - vy)));
      CL.closePath();
      CL.fill();
      CL.stroke();
    }
    if (covered(x, y)) continue;
    S.fillStyle = '#18181e';
    S.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    const dir = Math.atan2(cam.mid.y - at.y, cam.mid.x - at.x);
    S.fillStyle = '#4a4a52';
    S.fillRect(Math.round(x + Math.cos(dir) * 2) - 1, Math.round(y + Math.sin(dir) * 2) - 1, 2, 2);
    if (Math.floor(realT * 1.5 + cam.id) % 2) { S.fillStyle = '#ff2a2a'; S.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1); }
  }
  if (showCams) { cutCovered(CL); S.drawImage(coneLayer, 0, 0); }
}

const coneLayer = document.createElement('canvas');
const CL = coneLayer.getContext('2d')!;
/** Inside the four corners p (x0, y0 … x3, y3)? */
function inQuad(p: number[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = 6; i < 8; j = i, i += 2) {
    const [xi, yi, xj, yj] = [p[i], p[i + 1], p[j], p[j + 1]];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * Is this screen point under a building — a wall or a roof drawn over the street in relief, a roof seen
 * flat? Things down on the street there (a beacon, a camera) are out of sight.
 */
function covered(sx: number, sy: number): boolean {
  if (rv) return shapes.some((s) => (s.k === 'roof' ? sx >= s.x && sx < s.x + s.w && sy >= s.y && sy < s.y + s.h : inQuad(s.p, sx, sy)));
  if (xray) return false;
  const wx = (sx + vx) / T, wy = (sy + vy) / T;
  return city.buildings.some((b) => b.id !== peek && wx >= b.x && wx < b.x + b.w && wy >= b.y && wy < b.y + b.h);
}
/** Clears from a screen-sized layer whatever the buildings cover (see covered). */
function cutCovered(g: CanvasRenderingContext2D) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  if (rv) {
    for (const s of shapes) {
      g.beginPath();
      if (s.k === 'roof') g.rect(s.x, s.y, s.w, s.h);
      else for (let i = 0; i < 8; i += 2) (i ? g.lineTo(s.p[i], s.p[i + 1]) : g.moveTo(s.p[i], s.p[i + 1]));
      g.fill();
    }
  } else if (!xray) {
    for (const b of city.buildings) if (b.id !== peek) g.fillRect(b.x * T - vx, b.y * T - vy, b.w * T, b.h * T);
  }
  g.restore();
}

/** Where the amber beacons are: one on each plow's cab (two lamps, taking turns), one on each tractor. */
function beacons(): { x: number; y: number; ph: number }[] {
  if (tape) return [];
  const out = tractors ? tractors.beacons() : [];
  if (!plows) return out;
  for (const { car, x, y, a } of traffic.each()) {
      if (!plows.isPlow(car)) continue;
      const ux = Math.cos(a), uy = Math.sin(a);
      const ax = MODELS.plow.hl - 10;
      for (const [o, ph] of [[-6, 0], [5, 0.45]]) out.push({ x: x + ux * ax - uy * o, y: y + uy * ax + ux * o, ph: ph + car.vmax * 0.01 });
    }
  return out;
}

// ---- weather --------------------------------------------------------------------------------------

const rain = WEATHER === 'rain' ? new Rain(city) : null;

/** Under a roof we can see through: the building he is in, or any building with the plans open. */
function insideCurrent(wx: number, wy: number) {
  if (xray) {
    const tx = Math.floor(wx / T);
    const ty = Math.floor(wy / T);
    return inMap(tx, ty) && city.bidx[ty * MW + tx] >= 0;
  }
  if (peek < 0) return false;
  const b = city.buildings[peek];
  return wx >= b.x * T && wy >= b.y * T && wx < (b.x + b.w) * T && wy < (b.y + b.h) * T;
}

// ---- frame ----------------------------------------------------------------------------------------

function streetName(): string {
  return streetLabel(streetNear(city, det.x, det.y));
}

let clockWas = '';
function hud() {
  // After midnight it is already the next day of the week.
  const day = WD_SHORT[weekday(city.day + Math.floor(gameT / (24 * 3600)))], html = `<i>${day}${speed === 2 ? '' : ` ×${speed / 2}`}</i>${hhmm(gameT)}`;
  if (html !== clockWas) clockEl.innerHTML = clockWas = html;
  if (det.b < 0) { setText(whereEl, streetName()); return; }
  const b = city.buildings[det.b];
  const fl = b.floors[det.f];
  const ri = fl.room[(Math.floor(det.y) - b.y) * b.w + (Math.floor(det.x) - b.x)];
  const unit = ri >= 0 && fl.rooms[ri].unit >= 0 ? city.units[fl.rooms[ri].unit] : null;
  const level = det.half ? `лестница, ${det.f}–${det.f + 1} этаж` : b.floors.length > 1 ? `${det.f + 1} этаж` : '';
  // In the station, the room by its name.
  const room = b.kind === 'police' && ri >= 0 ? STATION_ROOMS[fl.rooms[ri].type] : undefined;
  // On a landing: which flats are on it.
  const here = !unit && !det.half ? b.units.map((u) => city.units[u]).filter((u) => u.floor === det.f && (u.kind === 'flat' || u.kind === 'office') && u.label) : [];
  const flats = here.length ? `${here[0].kind === 'flat' ? 'кв.' : 'офис'} ${spanOf(here.map((u) => u.label))}` : '';
  // The address on a line of its own; under it where in the house he is: whose place it is, the floor, the flat.
  const own = unit?.label || flats || (b.name === b.address ? '' : b.name);
  setText(whereEl, [b.address, [room, level, room ? '' : own].filter(Boolean).join(' · ')].filter(Boolean).join('\n'));
}

// ---- sound ----------------------------------------------------------------------------------------

const sound = new CitySound();
notebook.sfx = (n) => sound.fx(n);
// No frames come while the page is hidden: the next one gives the sound back.
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.hush(true); });
const heardShots = new WeakSet<object>();
const heardBarks = new WeakSet<object>();
function listen(dt: number) {
  const cars: HeardCar[] = [];
  const kind = (m: ModelId | undefined) => ({ loud: MODELS[m ?? 'sedan'].loud, heavy: m === 'van' || m === 'truck' || m === 'plow' });
  for (const { car, x, y } of traffic.each()) {
    cars.push({ id: car, x: x / T, y: y / T, siren: !!car.siren, police: car.model === 'police', ...kind(car.model) });
  }
  // Parked, a car keeps its lights on for a while, but not its siren.
  if (kase) for (const u of kase.squad.units) if (u.shown) cars.push({ id: u, x: u.x / T, y: u.y / T, siren: u.state === 'driving' && u.lit(gameT), police: u.model === 'police', ...kind(u.model) });
  const barks: { x: number; y: number }[] = [];
  for (const a of animals) for (const p of a.pops) if (p.s === 'гав' && !heardBarks.has(p)) { heardBarks.add(p); barks.push({ x: a.x, y: a.y }); }
  const shots: { x: number; y: number }[] = [];
  if (kase) for (const f of kase.shots) if (!heardShots.has(f) && f.t <= gameT) { heardShots.add(f); shots.push({ x: f.x, y: f.y }); }
  sound.tick(dt, {
    x: det.x, y: det.y, inside: det.b >= 0, floor: det.f, hour: (gameT / 3600) % 24, pace: skip > 0 ? 600 : speed,
    moving: det.moving, running: who().running, phase: det.phase,
    snow: snow && det.b < 0 ? snow.depth[Math.floor(det.y) * MW + Math.floor(det.x)] ?? 0 : 0,
    driving: garage.driving, riding: taxi.holds, carSpeed: garage.driving ? garage.speed : taxi.holds ? taxi.cab.v : 0,
    cars, barks, shots,
  });
}

let last = performance.now();
/**
 * The building whose roof is off: the one he is in, or — on the street — the one whose street door he
 * is about to walk through, so he sees the doorway and the hall before he steps in.
 */
let peek = -1;
/** How far each awning is rolled up (0 down … 1 up): out of the way while he is at that door. */
const folds = new Map<number, number>();
function drawAwnings(dt: number) {
  for (const b of city.buildings) {
    if (!b.sign) continue;
    const was = folds.get(b.id) ?? 0;
    const at = peek === b.id && (det.b < 0 || det.f === 0) && Math.hypot(b.door.x + 0.5 - det.x, b.door.y + 0.5 - det.y) < PEEK;
    const fold = at ? Math.min(1, was + dt * 5) : Math.max(0, was - dt * 5);
    folds.set(b.id, fold);
    if (inView((b.door.x - 1) * T, (b.door.y - 1) * T, 3 * T, 3 * T)) drawAwning(S, b, vx, vy, fold);
  }
}
const PEEK = 2.2;
function updatePeek() {
  if (det.b >= 0) { peek = det.b; return; }
  peek = -1;
  let best = PEEK;
  for (const b of city.buildings) {
    const d = Math.hypot(b.door.x + 0.5 - det.x, b.door.y + 0.5 - det.y);
    if (d < best) { best = d; peek = b.id; }
  }
}

function frame(now: number) {
  updatePeek();
  // The first frame's own time can lie behind the clock: the town never runs backwards.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  // The whole map open: the town stands still behind it.
  if (cityMap.open) cityMap.drawBig(now / 1000);
  // The case's board open, a menu, the notebook: the same, the town waits, and so do the hints about it.
  const still = kase?.tapes.up || cityMap.open || kase?.boardOpen || pause.open || hints.helpOpen || notebook.open || introUp;
  sound.hush(!!still);
  if (still) { hints.wait(); if (kase?.tapes.up) kase.tapes.frame(dt); }
  else step(dt);
  chores.run();
  if (now - kept > 60_000) keep();
  requestAnimationFrame(frame);
}

/**
 * Everyone's way through the day, worked out while he plays, those about to come out first: a street of new
 * faces, or a camera's recording, then finds it ready.
 */
function* townsfolk(): Job {
  const soon = (p: Person) => (p.appears > gameT ? p.appears - gameT : 1e6);
  for (const p of city.people.filter((x) => !x.segs).sort((a, b) => soon(a) - soon(b))) if (!p.segs) { realize(city, p); yield; }
}
if (kase) chores.add(kase.warm(), 4);
chores.add(townsfolk());

function step(dt: number) {
  realT += dt;
  // Time an action took runs by fast, never in a jump: a minute and a half in a blink, an hour in a few seconds.
  const ff = skip > 0 ? Math.min(skip, Math.max(600, skip * 2.5) * dt) : 0;
  skip -= ff;
  gameT += dt * speed + ff;
  sky.at(gameT);
  moveDetective(dt);
  taxi.tick(dt);
  garage.tick(dt);
  // While he drives, the clock keeps the street's own pace.
  if (garage.holds) speed = 2;
  tickDoors(dt);
  tickAnswer();
  stepAnimals(city, animals, who(), dt, world.bodies(Layer.CAR | Layer.MACHINE).filter((b) => !b.off).map((b) => { const [x0, y0, x1, y1] = aabb(b.shape, b); return { x: b.x / T, y: b.y / T, hw: (x1 - x0) / 2 / T, hh: (y1 - y0) / 2 / T }; }));
  // Traffic keeps pace with the clock (small steps so the cars still brake in time).
  let left = Math.min((dt * speed + ff) / 2, 3);
  syncBodies(left);
  const began = performance.now();
  // Hours run by after a search: as many of the street's steps as a frame has room for, one at least.
  while (left > 1e-6 && performance.now() - began < 8) { const h = Math.min(0.05, left); traffic.step(h, lightFor); taxi.drive(h); garage.drive(h); kase?.squad.drive(h); left -= h; }
  if (snow) {
    const dtG = dt * speed + ff;
    const seenW = (x: number, y: number) => inView(x - 40, y - 40, 80, 80);
    snow.tick(dtG, gameT);
    plows!.tick(snow);
    tractors!.tick(dtG, seenW, gameT, city.cordon && gameT > city.cordon.from && !kase?.closed ? city.cordon.box : undefined);
  }

  const ahead = garage.lookAhead();
  camX += (det.x * T + ahead.x - camX) * Math.min(1, dt * 6);
  camY += (det.y * T + ahead.y - camY) * Math.min(1, dt * 6);
  // The view's middle is the part the side panel leaves free.
  const free = sw - (kase ? kase.panel : 250) / zoom;
  under += ((kase?.low ?? 0) - under) * Math.min(1, dt * 6);
  vx = Math.round(Math.max(0, Math.min(MW * T - sw, camX - free / 2)));
  vy = Math.round(Math.max(0, Math.min(MH * T - sh, camY - (sh - under / zoom) / 2)));
  // A struggle, a shot close by: the view jolts.
  if (kase && kase.shakeUntil > gameT) { vx += Math.round((Math.random() - 0.5) * 6); vy += Math.round((Math.random() - 0.5) * 6); }

  drawn = gather();
  if (kase) kase.tick(cityMap.open || menu.open); else camLog.scan(gameT, drawn.filter((d) => !d.inside), det.b < 0 ? { p: null, x: det.x, y: det.y, dx: det.dx, dy: det.dy, moving: det.moving } : null);
  kase?.mentor?.tick(dt, cityMap.open || menu.open);
  kase?.farewell?.tick(dt);
  takeAim();
  listen(dt);
  paint(dt);
  hud();
  cityMap.drawMini(realT);
  placeMenu();
}

/** The picture: the town from (vx, vy) at `gameT`, or, for a recording, as it was then. */
function paint(dt: number) {
  S.globalCompositeOperation = 'source-over';
  if (tape) { S.fillStyle = '#0c0a16'; S.fillRect(0, 0, sw, sh); }
  S.drawImage(ground, vx, vy, sw, sh, 0, 0, sw, sh);
  if (snow) {
    snow.draw(S, vx, vy, sw, sh);
    S.drawImage(groundTop!, vx, vy, sw, sh, 0, 0, sw, sh);
    if (!tape) tractors!.draw(S, vx, vy, sw, sh);
  }
  for (const { car, x, y, a } of carsNow()) if (inView(x - 30, y - 30, 60, 60)) drawCarAt(S, x - vx, y - vy, a, car.color, car.model);
  // The case's own cars: the patrol taking someone in, the backup.
  if (kase && !tape) for (const u of kase.squad.units) {
    if (!u.shown || !inView(u.x - 30, u.y - 30, 60, 60)) continue;
    drawCarAt(S, u.x - vx, u.y - vy, u.a, u.color, u.model);
    // On its way the light bar goes; pulled up, it goes on a while, then stops.
    if (u.lit(gameT)) {
      const f = drawFlash(S, u.x - vx, u.y - vy, u.a, u.model, realT);
      if (f) flashes.push({ x: f.x + vx, y: f.y + vy, rgb: f.rgb });
    }
  }
  // Muzzle flashes: a burst of light for a moment where he fires from.
  if (kase && !tape) for (const f of kase.shots) {
    const age = gameT - f.t;
    if (age < 0 || age > 0.35) continue;
    const x = f.x * T - vx, y = f.y * T - vy;
    const r = 26 * (1 - age / 0.35);
    const grad = S.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,240,190,0.95)');
    grad.addColorStop(1, 'rgba(255,200,90,0)');
    S.fillStyle = grad;
    S.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (!tape) {
    taxi.draw(S, vx, vy);
    kase?.drawStreet(S, vx, vy, realT, (x, y, who) => drawPerson(S, x, y, STAFF_LOOK[who], 0, 1, 0, false));
    kase?.mentor?.draw(S, vx, vy, -1);
    garage.draw(S, vx, vy, sw, sh);
  }
  const interiors: { b: Building; f: number }[] = [];
  for (const b of city.buildings) {
    const mine = peek === b.id;
    if (!mine && !xray) continue;
    if (!inView(b.x * T, b.y * T, b.w * T, b.h * T)) continue;
    interiors.push({ b, f: det.b === b.id ? det.f : 0 });
  }
  const drawInteriors = () => {
    for (const { b, f } of interiors) {
      if (f > 0) { S.fillStyle = 'rgba(8,8,14,0.55)'; S.fillRect(b.x * T - vx - 6, b.y * T - vy - 6, b.w * T + 12, b.h * T + 12); }
      S.drawImage(floorImg(b, f), b.x * T - vx, b.y * T - vy);
    }
    drawDoors(interiors);
    for (const { b, f } of interiors) kase?.drawFloor(S, vx, vy, b.id, f, (x, y, who) => drawPerson(S, x, y, STAFF_LOOK[who], 0, 1, 0, false));
  };
  // The detective goes into the same passes as the people round him (his shadow and theirs one layer).
  const detFig = (): ((g: Ctx) => void)[] => tape || taxi.hidesDet || garage.hidesDet ? [] : det.seat ? [(g) => drawBusy(g, det.x * T - vx, det.y * T - vy, DET_LOOK, det.dx, det.dy, det.seat?.talk ? undefined : 'pc', 'sit', realT, 0, undefined, [Math.sign(det.dx), Math.sign(det.dy)])] : [(g) => drawPerson(g, det.x * T - vx, det.y * T - vy, DET_LOOK, det.dx, det.dy, det.phase, det.moving)];
  const drawArm = () => { if (!tape && !taxi.hidesDet && !garage.hidesDet) taxi.drawArm(S, vx, vy, realT); };
  spots = [];
  shapes = [];
  glints = [];
  if (relief) {
    // Street level first (people, trees), then the boxes over it, far ones first; the building
    // he is in (or every one, with the plans open) stays a flat plan.
    drawFolk(false, det.b < 0 ? detFig() : []);
    if (det.b < 0) drawArm();
    if (!tape) drawAnimals(S, animals, vx, vy, sw, sh, realT, aim?.k === 'animal' ? aim.a : null);
    drawAwnings(dt);
    roofsRelief ??= paintRoofs(city, false);
    const v: View = { cx: sw / 2, cy: sh / 2, vx, vy, sw, sh, k: LEAN / (Math.max(sw, sh) / 2) };
    const wx = vx + v.cx;
    const wy = vy + v.cy;
    const dist = (s: Slab) => Math.hypot(s.x + s.w / 2 - wx, s.y + s.h / 2 - wy);
    rv = v;
    // Boxes and the tall things on the street together, far ones first, so a near tree hides a
    // far wall and a near wall hides a far lamp.
    const items: { d: number; draw: () => void }[] = [];
    const near = (x: number, y: number, m: number) => inView(x - m, y - m, 2 * m, 2 * m);
    const at = (x: number, y: number) => Math.hypot(x - wx, y - wy);
    for (const s of slabs) if (!s.b || (peek !== s.b.id && !xray)) items.push({ d: dist(s), draw: () => drawSlab(S, s, v, (face) => facadeOf(s, face), roofsRelief!, spots, shapes) });
    for (const t of city.trees) if (near(t.x, t.y, 60)) items.push({ d: at(t.x, t.y), draw: () => drawTree(S, v, t) });
    for (const h of city.hedges) if (near((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, 40)) items.push({ d: at((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2), draw: () => drawHedge(S, v, h, !!snow) });
    if (xmas) {
      for (const f of xmas.firs) if (near(f.x, f.y, 90)) items.push({ d: at(f.x, f.y), draw: () => drawFir(S, v, f) });
      for (const m of xmas.snowmen) if (near(m.x, m.y, 40)) items.push({ d: at(m.x, m.y), draw: () => drawSnowman(S, v, m) });
    }
    for (const l of city.lamps) if (near(l.x, l.y, 60)) items.push({ d: at(l.x, l.y), draw: () => lamps.draw(S, v, l) });
    for (const c of signalCorners(gameT, near)) if (near(c.px, c.py, 60)) items.push({ d: at(c.px, c.py), draw: () => drawCorner(S, v, c.px, c.py, c.ax, c.ay, c.fx, c.fy, c.sig, c.ped, realT, glints) });
    items.sort((a, b) => b.d - a.d);
    for (const it of items) it.draw();
    drawInteriors();
    drawFolk(true, det.b >= 0 ? detFig() : []);
    if (det.b >= 0) drawArm();
  } else {
    rv = null;
    S.drawImage(flatRoofs ??= paintRoofs(city), vx, vy, sw, sh, 0, 0, sw, sh);
    drawInteriors();
    drawFolk(false);
    if (!tape) drawAnimals(S, animals, vx, vy, sw, sh, realT, aim?.k === 'animal' ? aim.a : null);
    drawFolk(true, detFig());
    drawArm();
    drawAwnings(dt);
    S.drawImage(flatOver ??= paintOverlay(city), vx, vy, sw, sh, 0, 0, sw, sh);
    const flat = { cx: sw / 2, cy: sh / 2, vx, vy, sw, sh, k: 0 };
    if (xmas) {
      for (const f of xmas.firs) if (inView(f.x - 40, f.y - 40, 80, 80)) drawFir(S, flat, f);
      for (const m of xmas.snowmen) if (inView(m.x - 20, m.y - 20, 40, 40)) drawSnowman(S, flat, m);
    }
    for (const h of city.hedges) if (inView(h.x0 - 10, h.y0 - 10, h.x1 - h.x0 + 20, h.y1 - h.y0 + 20)) drawHedge(S, flat, h, !!snow);
    for (const l of city.lamps) if (inView(l.x - 20, l.y - 20, 40, 40)) lamps.draw(S, flat, l);
    for (const c of signalCorners(gameT, (x, y, m) => inView(x - m, y - m, 2 * m, 2 * m))) if (inView(c.px - 60, c.py - 60, 120, 120)) drawCorner(S, flat, c.px, c.py, c.ax, c.ay, c.fx, c.fy, c.sig, c.ped, realT, glints);
  }
  lighting(interiors);
  emissive();
  if (!tape) kase?.overlay(S, vx, vy, realT);
  // One mark over whatever E acts on now.
  let doorHere: Door | null = null;
  let tip: { x: number; y: number } | null = null;
  if (!tape) {
    const it = onE();
    const a = it?.k === 'animal' ? it.a : null;
    const m = it?.k === 'case' ? kase!.markAt(it.t) : null;
    const car = it?.k === 'car' ? garage.target() : it?.k === 'taxi' ? taxi.target() : null;
    const d = it?.k === 'door' ? it.d : null, lamp = it?.k === 'switch' ? it.s : null;
    // The lock to look at is on a door too.
    doorHere = d ?? (it?.k === 'case' && it.t.k === 'clue' && it.t.c.kind === 'door' ? doorAtTile(Math.floor(it.t.c.x), Math.floor(it.t.c.y)) ?? null : null);
    eWhat = a ? 'Погладить' : it?.k === 'case' ? kase!.eText(it.t) : it?.k === 'taxi' ? (taxi.canLeave ? 'Выйти из такси' : 'Сесть в такси') : car ? 'Сесть в машину' : lamp ? (lampsOn.has(lamp.id) ? 'Выключить свет' : 'Включить свет') : d ? (d.open ? 'Закрыть дверь' : 'Открыть дверь') : null;
    scanQ = !!kase?.scanHint;
    // How dark it really is round him: the finished picture's light, a couple of tiles square, sampled
    // once a second; the torch hint waits for it to stay dark a while.
    // Reading the picture back stops everything until the graphics card has caught up: only while the hint
    // may still be needed, and never by day.
    if (det.torch || hints.knows('t') || sky.dark < 0.3) lum = 255;
    else if ((lumT -= dt) <= 0) {
      lumT = 1;
      const r = T * 2, sx = Math.round(det.x * T - vx - r / 2), sy = Math.round(det.y * T - vy - r / 2);
      if (sx >= 0 && sy >= 0 && sx + r <= sw && sy + r <= sh) {
        const px = S.getImageData(sx, sy, r, r).data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        lum = sum / (px.length / 4);
      }
    }
    darkFor = lum < DARK_LUM ? darkFor + dt : 0;
    hints.tick(dt, {
      blocked: (!!kase?.busy && !scanQ) || cityMap.open || menu.open || card.open || (taxi.holds && !taxi.canLeave) || garage.holds,
      moving: det.moving, running: who().running, e: eWhat, f: !!eWhat, more: it?.k === 'case' ? kase!.moreOf(it.t) : d?.kind === 'front' && kase?.wantsFootage(city.buildings[d.b]) ? { id: 'cams', text: 'Записи камер' } : null,
      board: !!kase?.boardDue, radio: !!kase?.radioDue, scanner: scanQ,
      dark: darkFor > 3 && !det.torch, outside: det.b < 0,
    });
    tip = a ? { x: a.x * T - vx, y: a.y * T - vy - 8 } : m ? { x: m.x * T - vx, y: m.y * T - vy - m.up }
      : car ? { x: car.x - vx, y: car.y - vy - 12 } : lamp ? { x: lamp.x * T - vx, y: lamp.y * T - vy - 5 } : d ? { x: (d.gx + 0.5) * T - vx, y: (d.gy + 0.5) * T - vy - 8 } : null;
    if (tip) drawMark(S, tip.x, tip.y, realT);
  }
  if (flakes) flakes.draw(S, dt, vx, vy, sw, sh, snowfall(gameT), sky.dark, insideCurrent);
  else rain?.draw(S, dt, vx, vy, sw, sh, insideCurrent);

  sg.imageSmoothingEnabled = false;
  sg.drawImage(grade.apply(scene), 0, 0, sw, sh, 0, 0, sw * zoom, sh * zoom);
  if (!tape) sign(dt, doorHere, aim?.k === 'case', tip);
}

/** Each figure's heading eases round to where it is going instead of snapping (rad/s). */
const headings = new Map<number, number>();
let lastTurnT = 0;
const TURN_RATE = 9;
function turnTo(id: number, target: number, dt: number): number {
  const cur = headings.get(id);
  if (cur === undefined) { headings.set(id, target); return target; }
  let d = target - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const step = Math.sign(d) * Math.min(Math.abs(d), TURN_RATE * dt);
  const h = cur + step;
  headings.set(id, h);
  return h;
}
/** Shadows of everyone in view, drawn solid here and laid on the scene once. */
let shadowLayer: HTMLCanvasElement | null = null;
let SL: CanvasRenderingContext2D;
/**
 * Everyone in view in three passes (see figurePass): all the shadows as one layer, the bodies, then the
 * umbrellas over every head, so a neighbour's shadow never lands on a canopy and shadows don't stack.
 * `extra` are more figures for the same passes (the detective).
 */
function drawFolk(inside: boolean, extra: ((g: Ctx) => void)[] = []) {
  const figs: ((g: Ctx) => void)[] = [];
  const bodyOnly: (() => void)[] = [];
  if (tape) { if (!inside) figs.push(...tape.figs(vx, vy)); }
  else gatherFolk(inside, figs, bodyOnly);
  if (kase && !tape) {
    const fo = kase.forensics, { b: sb, unit } = kase.k;
    const seen = (b: number, f: number) => (det.b === b && det.f === f) || (det.b < 0 && peek === b && f === 0) || (xray && f === 0 && det.b !== b);
    figs.push(...fo.figures(inside, seen, vx, vy, gameT, (g) => g === S), ...kase.takedown.figures(inside, seen, vx, vy, gameT, (g) => g === S), ...kase.posts.figures(inside, seen, vx, vy, gameT));
    if (!inside && (kase.k.street || kase.k.moved)) bodyOnly.push(() => fo.drawCards(S, vx, vy, -1, 0));
    else if (inside && !kase.k.street && seen(sb.id, unit.floor)) bodyOnly.push(() => fo.drawCards(S, vx, vy, sb.id, unit.floor));
  }
  figs.push(...extra);
  if (!figs.length && !bodyOnly.length) return;
  if (!shadowLayer || shadowLayer.width !== sw || shadowLayer.height !== sh) [shadowLayer, SL] = sized(shadowLayer && [shadowLayer, SL], sw, sh);
  else SL.clearRect(0, 0, sw, sh);
  figurePass('shadow');
  for (const f of figs) f(SL);
  const prev = S.globalAlpha;
  S.globalAlpha = prev * SHADOW_ALPHA;
  S.drawImage(shadowLayer, 0, 0);
  S.globalAlpha = prev;
  figurePass('body');
  for (const f of bodyOnly) f();
  for (const f of figs) f(S);
  figurePass('top');
  for (const f of figs) f(S);
  figurePass('all');
}
const DESKS = /^(desk|pdesk|odesk|pdeskL|pdeskR|cubicle|chiefdesk)$/;
/** At a computer: the side his desk is on (a unit step), if there is one next to his seat; else he has it on his lap. */
function deskAhead(pl: Place): [number, number] | null {
  if (pl.k !== 'in') return null;
  const fl = city.buildings[pl.b]?.floors[pl.f];
  if (!fl) return null;
  const x = Math.floor(pl.x), y = Math.floor(pl.y);
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    const tx = x + dx, ty = y + dy;
    if (fl.furn.some((q) => (DESKS.test(q.kind) || DESKS.test(q.look ?? '')) && tx >= q.x && tx < q.x + q.w && ty >= q.y && ty < q.y + q.h)) return [dx, dy];
  }
  return null;
}
/** Pyjamas and old T-shirts; the blankets people sleep under on a sofa. */
const NIGHTWEAR = ['#b9c0d0', '#7f92b4', '#b08e92', '#5f7284', '#a8a08c', '#8a9a84'];
const THROWS = ['#6a3f3a', '#3f5a62', '#6b5a3a', '#4c4a6a'];
function gatherFolk(inside: boolean, figs: ((g: Ctx) => void)[], bodyOnly: (() => void)[]) {
  const dtTurn = Math.min(0.1, Math.max(0, realT - lastTurnT));
  if (!inside) lastTurnT = realT;
  for (const d of drawn) {
    if (d.inside !== inside) continue;
    const p = d.p!;
    const px = d.x * T - vx;
    const py = d.y * T - vy;
    if (px < -12 || py < -12 || px > sw + 12 || py > sh + 12) continue;
    const ph = gameT * 6 + p.id;
    if (p.dog && !d.inside && d.place?.what !== 'дома') {
      const n = Math.hypot(d.dx, d.dy) || 1;
      bodyOnly.push(() => drawDog(S, px - (d.dx / n) * 10 + 5, py - (d.dy / n) * 10 + 4, d.dx, d.dy, ph));
    }
    const pl = d.place;
    if (kase && p === kase.k.victim && pl?.what === 'мёртв') { const k = kase; bodyOnly.push(() => k.drawCorpse(S, px, py, p)); continue; }
    const hd = turnTo(p.id, headingOf(d.dx, d.dy), dtTurn || 1 / 60);
    const look = lookAt(p, gameT); // in uniform on shift, as on the card's portrait
    const rest = pl?.k === 'in' && pl.pose === 'lie' ? restOn(city.buildings[pl.b], pl) : null;
    if (rest && pl?.k === 'in') {
      // In the middle of his place on the bed, in what he sleeps in: a gown in the ward, his own (or the jail's) clothes on a bunk.
      const wear = rest.kind === 'cot' ? look.coat : rest.kind === 'hbed' ? '#a9c6c4' : NIGHTWEAR[p.id % NIGHTWEAR.length];
      const mx = px + (rest.x - pl.x) * T, my = py + (rest.y - pl.y) * T;
      figs.push((g) => drawLying(g, mx, my, { ...look, coat: wear }, rest.side, realT, p.id, rest.span, rest.kind === 'sofa' ? THROWS[p.id % THROWS.length] : null));
    }
    else if (!d.moving && pl && (pl.pose || pl.act)) {
      const reach = pl.act === 'pc' && pl.pose === 'sit' ? deskAhead(pl) : null;
      figs.push((g) => drawBusy(g, px, py, look, d.dx, d.dy, pl.act, pl.pose === 'sit' ? 'sit' : 'stand', realT, p.id, reach ? headingOf(reach[0], reach[1]) : hd, reach));
    }
    else { const lk = d.inside ? { ...look, umbrella: null } : look; figs.push((g) => drawPerson(g, px, py, lk, d.dx, d.dy, ph, d.moving, hd)); if (kase && feedsNow(kase.k, p, gameT)) figs.push((g) => drawBag(g, px, py, d.dx, d.dy)); }
  }
}
// ---- saves ----------------------------------------------------------------------------------------

/** The night as it stands: what differs from the one the seed makes (save/night.ts). */
function saveNight(): Night {
  const carId = (c: unknown) => kase?.squad.units.indexOf(c as never) ?? -1;
  // Getting out of a car: he is out of it.
  const out = taxi.landing ?? garage.landing;
  return {
    n: caseN, day: night, kind: saved ? saved.kind : q.get('kind'), stamp, t: gameT, skip, zoom: zoom0 ?? zoom,
    det: { x: out ? out.x / T : det.x, y: out ? out.y / T : det.y, b: det.b, f: det.f, half: det.half, dx: det.dx, dy: det.dy, phase: det.phase, torch: det.torch, seat: det.seat },
    doors: saveDoors(doors, doors0, passing), kicks: [...kicks], knocked: [...knocked],
    answer: answer && { ...answer, d: answer.d.id, p: answer.p.id, asked: [...answer.asked] },
    roused: roused && { ...roused, ps: roused.ps.map((p) => p.id) },
    people: savePeople(city, carId), units: kase?.squad.save() ?? [], kase: kase?.save() ?? null,
    taxi: taxi.save(), garage: garage.saved(), traffic: traffic.save(), animals: saveAnimals(animals, city),
    snow: snow && { depth: snow.save(), tractors: tractors!.save() }, lamps: [...lampsOn],
  };
}
/** Over the night just made: the street first, then those who ride in its cars, then the case that has to do with both. */
function openNight(s: Night) {
  if (s.stamp !== stamp) throw new Error('save: the seed makes another night now');
  gameT = s.t;
  skip = s.skip;
  zoom = s.zoom;
  Object.assign(det, s.det, { moving: false });
  traffic.load(s.traffic);
  garage.load(s.garage);
  kase?.squad.load(s.units);
  taxi.load(s.taxi);
  loadPeople(city, s.people, (i) => kase?.squad.units[i], gameT);
  loadDoors(doors, s.doors);
  for (const [d, n] of s.kicks) kicks.set(d, n);
  for (const d of s.knocked) knocked.add(d);
  for (const id of s.lamps ?? []) lampsOn.add(id);
  answer = s.answer && { ...s.answer, d: doors.get(s.answer.d)!, p: city.people[s.answer.p], asked: new Set(s.answer.asked) };
  roused = s.roused && { ...s.roused, ps: s.roused.ps.map((i) => city.people[i]) };
  if (s.kase) kase?.load(s.kase);
  loadAnimals(animals, s.animals, city);
  if (snow && s.snow) { snow.load(s.snow.depth); tractors!.load(s.snow.tractors); }
  camX = det.x * T;
  camY = det.y * T;
  resize();
}
if (saved) {
  const t1 = performance.now();
  try { openNight(saved); console.info(`night opened in ${Math.round(performance.now() - t1)} ms`); } catch (e) {
    // Half laid is worse than none: the page again, on the call.
    console.error(e);
    dropNight(file!);
    location.reload();
    await new Promise(() => {});
  }
}
if (nightLost()) say('Сохранение от другой версии игры: ночь открыта с начала дела.', 'no');

/** The game in play writes itself: every minute of play, and whenever the page is left. */
let kept = performance.now(), noRoom = false;
function keep() {
  kept = performance.now();
  if (introUp || keepNow(() => fileOf(W0, saveNight()))) { noRoom = false; return; }
  if (!noRoom) say('В браузере нет места: игра не сохраняется.', 'no');
  noRoom = true;
}
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

// The first picture is the slowest, every wall of it painted anew: done while the loading screen is still up.
await stage('Выходим в город', 1, 1200);
step(1 / 60);
await loaded();
last = performance.now();
// A new city opens on its street and a few lines under it; the night starts as they fade.
if (introOn) {
  introUp = true;
  playIntro(kase && !kase.k.lost ? { at: hhmm(kase.k.call), address: kase.k.address } : null, () => { introUp = false; });
}
requestAnimationFrame(frame);

// For poking at it from the console.
Object.assign(window, { city, det, doors, shade, setTime: (h: number, m = 0) => { gameT = h * 3600 + m * 60; } });
Object.defineProperty(window, 'gameT', { get: () => gameT });
Object.defineProperty(window, 'drawnNow', { get: () => drawn });
/** Runs n frames by hand (a hidden tab gets no animation frames). */
Object.assign(window, { tick: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) step(dt); } });
Object.assign(window, { openCard, animals, doors, kit, kase, taxi, world, traffic, garage, snow, tractors, plows, xmas, chores, saveNight });

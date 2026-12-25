/**
 * Street animals of the City lab: stray dogs and cats, each with its own street habits.
 * E (action) pets the one beside you, F (context) feeds it — or sends away a dog that follows you.
 *
 * Dogs: friendly but wary of a stranger who runs at them. Feed one and it adopts you: it trots at
 * your heel, sits when you stop, sniffs about, waits at the door while you're inside, and stays
 * with you until you send it away.
 * Cats: their own masters. They groom, doze, sit on the warm roof of a parked car or slip under it.
 * A cat takes food and petting when it pleases and never follows anyone. Startled, it dives under
 * the nearest car.
 * Cars are solid for everyone; only a cat gets onto a car, with a hop, or under it.
 */
import { GD, MW, T, inMap, type City } from './gen';

export type Kind = 'cat' | 'dog';
type Mode =
  | 'wander' | 'sit' | 'lie' | 'sniff' | 'scratch' | 'groom' | 'sleep'
  | 'flee' | 'eat' | 'petted' | 'swat'
  | 'follow' | 'wait' | 'shooed'
  | 'toCar' | 'hop' | 'onCar' | 'underCar';

export interface Animal {
  id: number;
  kind: Kind;
  name: string;
  fur: string;
  dark: string;
  x: number; y: number; dx: number; dy: number;
  mode: Mode;
  /** Seconds left in the current mode. */
  t: number;
  tx: number; ty: number;
  trust: number;
  /** A dog that adopted you stays with you until sent away. */
  owner: boolean;
  /** The parked car a cat is heading to, sits on or hides under. */
  car: number;
  under: boolean;
  /** Hop: from where to where, and how far along (0..1). */
  hop: { x0: number; y0: number; x1: number; y1: number; k: number; then: Mode } | null;
  phase: number;
  moving: boolean;
  pops: { s: string; t: number; c: string }[];
}

const CAT_FUR = [['#2a2420', '#141010'], ['#d08a3a', '#9a5a20'], ['#8a8a90', '#5a5a62'], ['#e8e0d0', '#b0a690'], ['#6a4a30', '#3a2818']];
const DOG_FUR = [['#8a6036', '#5a3e22'], ['#c8b490', '#8e7a58'], ['#3a3030', '#1e1818'], ['#a07a4a', '#6a4e2a']];
const CAT_NAMES = ['Мурка', 'Уголёк', 'Рыжик', 'Дымка', 'Пломбир', 'Тень', 'Барон', 'Кнопка', 'Сажа'];
const DOG_NAMES = ['Бублик', 'Шарик', 'Лохматый', 'Найда', 'Граф', 'Рекс', 'Дружок'];

let rand = 1;
const rnd = () => { rand = (rand * 1103515245 + 12345) & 0x7fffffff; return rand / 0x7fffffff; };
const pick = <X>(xs: X[]) => xs[Math.floor(rnd() * xs.length)];

/** A car as a box in tile units: centre and half-sizes. */
export interface CarBox { x: number; y: number; hw: number; hh: number }
const boxOf = (c: { x: number; y: number; horiz: boolean; a?: number }): CarBox => {
  const a = c.a ?? (c.horiz ? 0 : Math.PI / 2);
  const cx = Math.abs(Math.cos(a)), sy = Math.abs(Math.sin(a));
  return { x: c.x / T, y: c.y / T, hw: (cx * 22 + sy * 10) / T, hh: (sy * 22 + cx * 10) / T };
};
const inBox = (b: CarBox, x: number, y: number, pad = 0.15) => Math.abs(x - b.x) < b.hw + pad && Math.abs(y - b.y) < b.hh + pad;

function ground(city: City, x: number, y: number, kind: Kind, road = kind === 'cat'): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!inMap(tx, ty) || city.bidx[ty * MW + tx] >= 0) return false;
  const v = city.ground[ty * MW + tx];
  if (v === GD.BLD || v === GD.OUTER || v === GD.WALL) return false;
  if (!road && (v === GD.ROAD || v === GD.INTER)) return false;
  return true;
}

export function spawnAnimals(city: City, seed: number, near: { x: number; y: number }): Animal[] {
  rand = seed * 7919 + 13;
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < city.ground.length; i++) {
    const v = city.ground[i];
    if ((v === GD.YARD || v === GD.PARK || v === GD.GRASS) && city.bidx[i] < 0) spots.push({ x: i % MW, y: Math.floor(i / MW) });
  }
  const parked = city.parked.map(boxOf);
  const out: Animal[] = [];
  const add = (kind: Kind, p: { x: number; y: number }, onCar = false) => {
    const [fur, dark] = pick(kind === 'cat' ? CAT_FUR : DOG_FUR);
    const names = kind === 'cat' ? CAT_NAMES : DOG_NAMES;
    const x = p.x + 0.5;
    const y = p.y + 0.5;
    if (!onCar && parked.some((b) => inBox(b, x, y))) return;
    out.push({
      id: out.length, kind, name: names[out.filter((a) => a.kind === kind).length % names.length], fur, dark,
      x, y, dx: 0, dy: 1, mode: kind === 'cat' ? pick<Mode>(['sit', 'groom', 'sleep']) : pick<Mode>(['sit', 'lie', 'sniff']),
      t: 2 + rnd() * 6, tx: x, ty: y, trust: kind === 'dog' ? 0.35 : 0.2, owner: false, car: -1, under: false, hop: null,
      phase: rnd() * 10, moving: false, pops: [],
    });
  };
  for (let i = 0; i < 9 && spots.length; i++) add('cat', pick(spots));
  for (let i = 0; i < 5 && spots.length; i++) add('dog', pick(spots));
  // Two cats already on cars: a warm bonnet is a cat's favourite seat.
  for (let i = 0; i < 2 && city.parked.length; i++) {
    const ci = Math.floor(rnd() * city.parked.length);
    const b = parked[ci];
    add('cat', { x: b.x - 0.5, y: b.y - 0.5 }, true);
    if (out.length && out[out.length - 1].kind === 'cat') { const c = out[out.length - 1]; c.mode = 'onCar'; c.car = ci; c.t = 20 + rnd() * 40; }
  }
  // Someone to meet near the start.
  const close = spots.filter((p) => Math.hypot(p.x - near.x, p.y - near.y) < 14).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y));
  if (close[1]) add('cat', close[1]);
  if (close[4] ?? close[2]) add('dog', close[4] ?? close[2]);
  return out;
}

/** The detective as the animals see him. */
export interface Who { x: number; y: number; outside: boolean; running: boolean }

function pop(a: Animal, s: string, c: string) { if (a.pops.some((p) => p.s === s && p.t > 1)) return; a.pops.push({ s, t: 1.4, c }); if (a.pops.length > 3) a.pops.shift(); }
const idle = (a: Animal) => !['flee', 'hop', 'shooed'].includes(a.mode);

/** Those he can reach out to; your own dog hears you from a little further off. */
export const inReach = (animals: Animal[], who: Who, reach = 1.5): Animal[] => who.outside
  ? animals.filter((a) => !a.under && a.mode !== 'hop' && Math.hypot(a.x - who.x, a.y - who.y) < reach + (a.owner ? 1.5 : 0))
  : [];

/** E: pet. A dog loves it; a cat decides for itself. */
export function pet(a: Animal) {
  if (!idle(a)) return;
  if (a.kind === 'dog') {
    if (a.trust < 0.15) { setMode(a, 'flee', 2); pop(a, 'р-р', '#ff8a8a'); return; }
    a.trust = Math.min(1, a.trust + 0.1);
    setMode(a, 'petted', 1.6, a.owner ? 'follow' : undefined);
    pop(a, '♥', '#ff7a9a');
    if (rnd() < 0.4) pop(a, 'гав', '#ffe2a8');
    return;
  }
  const r = rnd();
  if (a.mode === 'sleep' && r < 0.5) { pop(a, '…', '#8a86a0'); return; } // won't even wake up
  if (r < 0.5 + a.trust * 0.3) {
    setMode(a, 'petted', 2, a.mode === 'onCar' ? 'onCar' : 'sit');
    a.trust = Math.min(1, a.trust + 0.05);
    pop(a, 'мрр', '#ffe2a8');
    pop(a, '♥', '#ff7a9a');
  } else if (r < 0.85) {
    // Had enough: gets up and strolls off without a look back.
    pop(a, '…', '#8a86a0');
    if (a.mode !== 'onCar') wanderOff(a, 3);
  } else {
    setMode(a, 'swat', 0.6, a.mode === 'onCar' ? 'onCar' : 'sit');
    pop(a, 'ш-ш', '#ff8a8a');
  }
}

/** Send away a dog that follows you. */
export function shoo(a: Animal) {
  a.owner = false;
  a.trust = 0.1;
  pop(a, '…', '#8a86a0');
  const ang = Math.atan2(a.dy, a.dx) + Math.PI;
  a.tx = a.x + Math.cos(ang) * 8;
  a.ty = a.y + Math.sin(ang) * 8;
  setMode(a, 'shooed', 6);
}

/** What can be done with this animal: the context menu (F). The first item is also E. */
export function actionsFor(a: Animal): { text: string; ok: boolean; note?: string; run: () => void }[] {
  const out: { text: string; ok: boolean; note?: string; run: () => void }[] = [
    { text: 'Погладить', ok: true, run: () => pet(a) },
    { text: 'Покормить', ok: a.mode !== 'onCar', note: a.mode === 'onCar' ? 'не спустится' : undefined, run: () => feed(a) },
  ];
  if (a.kind === 'dog' && a.owner) out.push({ text: 'Прогнать', ok: true, run: () => shoo(a) });
  return out;
}

/** Feed it. */
export function feed(a: Animal) {
  if (!idle(a)) return;
  if (a.mode === 'onCar') { pop(a, '…', '#8a86a0'); return; } // won't come down for it
  setMode(a, 'eat', a.kind === 'cat' ? 3 : 2.5);
  a.trust = Math.min(1, a.trust + (a.kind === 'dog' ? 0.5 : 0.1));
  pop(a, 'ням', '#b8f0a0');
}

/**
 * That parked car is about to drive off: a cat on its roof or under it jumps clear now; one on its way
 * to it changes its mind. `gone`: it has already left — whoever is still about it just sits where it is.
 */
export function leaveCar(animals: Animal[], ci: number, gone = false) {
  for (const a of animals) {
    if (a.car !== ci) continue;
    if (a.mode === 'toCar' || gone) { if (a.hop) a.hop.then = 'sit'; else setMode(a, 'sit', 2); a.car = -1; a.under = false; }
    else if (a.mode === 'onCar' || a.mode === 'underCar') a.t = 0;
  }
}

// ---- saves ----

/** `on`: where the car stands that he is on, under or going to; `then`: what he does after this. */
export type AnimalSave = Omit<Animal, 'pops' | 'car'> & { on: [number, number] | null; then?: Mode };

export const saveAnimals = (animals: Animal[], city: City): AnimalSave[] => animals.map(({ pops: _, car, ...a }) => ({ ...a, on: city.parked[car] ? [city.parked[car].x, city.parked[car].y] : null, then: next.get({ ...a, car, pops: _ }) }));

export function loadAnimals(animals: Animal[], saved: AnimalSave[], city: City) {
  animals.length = 0;
  for (const { on, then, ...s } of saved) {
    const a: Animal = { ...s, pops: [], car: on ? city.parked.findIndex((c) => Math.hypot(c.x - on[0], c.y - on[1]) < 2) : -1 };
    animals.push(a);
    if (then) next.set(a, then);
    // Its car has driven off meanwhile: it sits where it is.
    if (a.car < 0 && ['toCar', 'hop', 'onCar', 'underCar'].includes(a.mode)) { a.hop = null; a.under = false; setMode(a, 'sit', 2); }
  }
}

function setMode(a: Animal, m: Mode, t: number, after?: Mode) {
  a.mode = m;
  a.t = t;
  next.set(a, after);
}
const next = new WeakMap<Animal, Mode | undefined>();

function wanderOff(a: Animal, r: number) {
  const ang = rnd() * Math.PI * 2;
  a.tx = a.x + Math.cos(ang) * (1 + rnd() * r);
  a.ty = a.y + Math.sin(ang) * (1 + rnd() * r);
  setMode(a, 'wander', 3 + rnd() * 4);
}

/** Pick what a resting animal does next — a tiny per-species habit table. */
function settle(a: Animal, city: City, parked: CarBox[]) {
  const r = rnd();
  if (a.kind === 'dog') {
    if (r < 0.35) wanderOff(a, 4);
    else if (r < 0.55) setMode(a, 'sniff', 2 + rnd() * 3);
    else if (r < 0.65) setMode(a, 'scratch', 1.2);
    else if (r < 0.85) setMode(a, 'lie', 6 + rnd() * 10);
    else setMode(a, 'sit', 3 + rnd() * 5);
    return;
  }
  // Cats: mostly nothing at all, then a car if one is near.
  const ci = nearestCar(a, parked, 6);
  if (ci >= 0 && r < 0.3) { a.car = ci; a.under = rnd() < 0.45; setMode(a, 'toCar', 8); return; }
  if (r < 0.5) wanderOff(a, 3);
  else if (r < 0.7) setMode(a, 'groom', 3 + rnd() * 4);
  else if (r < 0.9) setMode(a, 'sleep', 10 + rnd() * 25);
  else setMode(a, 'sit', 3 + rnd() * 6);
  void city;
}

function nearestCar(a: Animal, parked: CarBox[], within: number): number {
  let best = -1;
  let bd = within;
  parked.forEach((b, i) => { const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < bd) { bd = d; best = i; } });
  return best;
}

let lastWho: Who | null = null;

/**
 * `moving` — the cars on the road right now, as boxes in tile units.
 */
export function stepAnimals(city: City, animals: Animal[], who: Who, dt: number, moving: CarBox[] = []) {
  const parked = city.parked.map(boxOf);
  const detMoving = !!lastWho && Math.hypot(who.x - lastWho.x, who.y - lastWho.y) > 1e-3;
  lastWho = { ...who };
  const blocked = (a: Animal, x: number, y: number) =>
    !ground(city, x, y, a.kind, a.kind === 'cat' || a.owner || a.mode === 'flee') || parked.some((b) => inBox(b, x, y)) || moving.some((b) => inBox(b, x, y, 0.3) && !inBox(b, a.x, a.y, 0.3));

  for (const a of animals) {
    for (const p of a.pops) p.t -= dt;
    a.pops = a.pops.filter((p) => p.t > 0);
    a.t -= dt;
    a.moving = false;
    const d = Math.hypot(a.x - who.x, a.y - who.y);

    // A car bearing down: everyone on foot scrambles off the road.
    if (a.mode !== 'underCar' && a.mode !== 'onCar' && a.mode !== 'hop' && moving.some((b) => inBox(b, a.x, a.y, 1.2))) {
      const b = moving.find((m) => inBox(m, a.x, a.y, 1.2))!;
      const n = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      a.tx = a.x + ((a.x - b.x) / n) * 3;
      a.ty = a.y + ((a.y - b.y) / n) * 3;
      setMode(a, 'flee', 1.2);
    }

    // Running at an animal startles it — unless it's your dog.
    if (who.outside && who.running && d < 3 && !a.owner && idle(a) && a.mode !== 'underCar' && a.mode !== 'onCar' && (a.kind === 'cat' || a.trust < 0.6)) {
      const ci = a.kind === 'cat' ? nearestCar(a, parked, 4) : -1;
      if (ci >= 0) { a.car = ci; a.under = true; setMode(a, 'toCar', 3); }
      else {
        const n = d || 1;
        a.tx = a.x + ((a.x - who.x) / n) * 4;
        a.ty = a.y + ((a.y - who.y) / n) * 4;
        setMode(a, 'flee', 2.5);
      }
    }

    let speed = 0;
    switch (a.mode) {
      case 'flee': speed = a.kind === 'cat' ? 6 : 5; if (a.t <= 0) setMode(a, a.owner ? 'follow' : 'sit', 2); break;
      case 'shooed': speed = 2.2; if (a.t <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 0.3) setMode(a, 'sit', 4); break;
      case 'eat': case 'petted': case 'swat': case 'scratch':
        if (a.t <= 0) {
          const after = next.get(a);
          if (a.mode === 'eat' && a.kind === 'dog' && a.trust > 0.45 && !a.owner) { a.owner = true; pop(a, '♥', '#ff7a9a'); }
          if (a.owner) setMode(a, 'follow', 1);
          else if (after) setMode(a, after, after === 'onCar' ? 20 + rnd() * 30 : 3 + rnd() * 3);
          else if (a.kind === 'cat') wanderOff(a, 4); // fed, and off about its business
          else setMode(a, 'sit', 3);
        }
        break;
      case 'follow': {
        if (!who.outside) { a.tx = who.x; a.ty = who.y; setMode(a, 'wait', 1); break; }
        if (d > 2.2) { a.tx = who.x - Math.sign(who.x - a.x) * 0.6; a.ty = who.y - Math.sign(who.y - a.y) * 0.6; speed = d > 5 ? 6 : 3.4; }
        else if (!detMoving && a.t <= 0) {
          // You stopped: it sits by you, now and then sniffs about a little.
          if (rnd() < 0.25) { a.tx = who.x + (rnd() - 0.5) * 3; a.ty = who.y + (rnd() - 0.5) * 3; setMode(a, 'sniff', 2); }
          else setMode(a, 'sit', 2 + rnd() * 2);
        }
        break;
      }
      case 'wait':
        // At the door while you're inside; up again the moment you're out.
        if (who.outside) setMode(a, 'follow', 0);
        break;
      case 'sit': case 'lie': case 'sniff': case 'groom': case 'sleep':
        if (a.owner && (detMoving || d > 2.5) && who.outside) { setMode(a, 'follow', 0.5); break; }
        if (a.owner && !who.outside) { setMode(a, 'wait', 1); break; }
        if (a.mode === 'sniff' && Math.hypot(a.tx - a.x, a.ty - a.y) > 0.3) speed = 0.8;
        if (a.t <= 0) { if (a.owner) setMode(a, 'follow', 3); else settle(a, city, parked); }
        break;
      case 'wander':
        speed = a.kind === 'cat' ? 1.1 : 1.6;
        if (a.t <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 0.2) settle(a, city, parked);
        break;
      case 'toCar': {
        const b = parked[a.car];
        if (!b) { setMode(a, 'sit', 2); break; }
        // Walk to the car's side, then hop on or squeeze under.
        const sx = b.x + Math.sign(a.x - b.x || 1) * (b.hw + 0.35);
        const sy = Math.abs(a.y - b.y) < b.hh ? a.y : b.y + Math.sign(a.y - b.y) * (b.hh + 0.35);
        a.tx = sx; a.ty = sy;
        speed = a.t < 5 ? 4 : 1.4;
        if (Math.hypot(sx - a.x, sy - a.y) < 0.25) {
          a.hop = { x0: a.x, y0: a.y, x1: b.x + (rnd() - 0.5) * b.hw, y1: b.y + (rnd() - 0.5) * b.hh, k: 0, then: a.under ? 'underCar' : 'onCar' };
          setMode(a, 'hop', 1);
        } else if (a.t <= 0) setMode(a, 'sit', 2);
        break;
      }
      case 'hop': {
        const h = a.hop!;
        h.k = Math.min(1, h.k + dt / (a.under ? 0.5 : 0.35));
        a.x = h.x0 + (h.x1 - h.x0) * h.k;
        a.y = h.y0 + (h.y1 - h.y0) * h.k;
        if (h.k >= 1) { a.hop = null; setMode(a, h.then, h.then === 'onCar' ? 25 + rnd() * 50 : 15 + rnd() * 40); if (h.then === 'onCar' && rnd() < 0.6) a.dy = 1; }
        break;
      }
      case 'onCar': case 'underCar': {
        // Stays put a good while; startled under a car it just waits longer.
        if (a.t <= 0) {
          const b = parked[a.car];
          const side = rnd() < 0.5 ? -1 : 1;
          const horiz = b.hw > b.hh;
          const x1 = horiz ? b.x + (rnd() - 0.5) * b.hw : b.x + side * (b.hw + 0.4);
          const y1 = horiz ? b.y + side * (b.hh + 0.4) : b.y + (rnd() - 0.5) * b.hh;
          if (!blocked(a, x1, y1)) { a.hop = { x0: a.x, y0: a.y, x1, y1, k: 0, then: 'sit' }; a.under = a.mode === 'underCar'; setMode(a, 'hop', 1); }
          else a.t = 3;
        }
        break;
      }
    }

    if (speed > 0) {
      const ex = a.tx - a.x;
      const ey = a.ty - a.y;
      const n = Math.hypot(ex, ey);
      if (n > 0.05) {
        const s = Math.min(n, speed * dt);
        const nx = a.x + (ex / n) * s;
        const ny = a.y + (ey / n) * s;
        let moved = false;
        if (!blocked(a, nx, a.y)) { a.x = nx; moved = true; }
        if (!blocked(a, a.x, ny)) { a.y = ny; moved = true; }
        if (!moved) {
          if (a.mode === 'wander') settle(a, city, parked);
          else if (a.mode === 'follow' || a.mode === 'toCar') {
            // Round the obstacle: a sidestep across the way it was going.
            const sx = a.x + (-ey / n) * s;
            const sy = a.y + (ex / n) * s;
            if (!blocked(a, sx, sy)) { a.x = sx; a.y = sy; moved = true; }
          }
        }
        if (moved) { a.dx = ex; a.dy = ey; a.phase += s * 6; a.moving = true; }
      }
    }
    // When it isn't going anywhere it looks at you, if you're close and it cares.
    if (!a.moving && who.outside && d < 4 && ['sit', 'petted', 'follow', 'wait', 'eat'].includes(a.mode) && (a.kind === 'dog' || rnd() < 0.02)) {
      a.dx = who.x - a.x;
      a.dy = who.y - a.y;
    }
  }
}

// ---- drawing --------------------------------------------------------------------------------------

const rect = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

function drawCat(g: CanvasRenderingContext2D, X: number, Y: number, a: Animal, t: number) {
  if (a.mode === 'underCar') {
    // Under a car: two eyes in the dark, blinking now and then.
    if (Math.sin(t * 1.3 + a.id * 3) > -0.92) { rect(g, '#c8e070', X - 1, Y, 1, 1); rect(g, '#c8e070', X + 1, Y, 1, 1); }
    return;
  }
  if (a.mode === 'sleep' || (a.mode === 'onCar' && a.dy > 0.5)) {
    // Curled up in a ball, the tail wrapped round; breathing.
    const b = Math.sin(t * 1.5 + a.id) > 0 ? 1 : 0;
    rect(g, 'rgba(0,0,0,0.3)', X - 3, Y + 1, 7, 2);
    rect(g, a.fur, X - 2, Y - 2, 5, 4 + b);
    rect(g, a.dark, X - 2, Y + 1 + b, 5, 1);
    rect(g, a.dark, X + 1, Y - 2, 1, 1);
    return;
  }
  const vert = Math.abs(a.dy) >= Math.abs(a.dx);
  const f = vert ? (a.dy < 0 ? -1 : 1) : a.dx < 0 ? -1 : 1;
  const sway = Math.round(Math.sin(t * (a.mode === 'swat' ? 14 : 2) + a.id) * 1.2);
  const step = a.moving ? (Math.sin(a.phase * 2) > 0 ? 1 : 0) : 0;
  const lick = a.mode === 'groom' && Math.sin(t * 6) > 0 ? 1 : 0;
  rect(g, 'rgba(0,0,0,0.35)', X - 3, Y + 1, 6, 2);
  if (vert) {
    rect(g, a.fur, X - 1, Y - 2, 3, 5);
    rect(g, a.dark, X + sway, Y - f * 5 + (f < 0 ? 0 : -1), 1, 3);
    const hy = Y + f * 3 - 1 + lick;
    rect(g, a.fur, X - 1, hy, 3, 3);
    rect(g, a.dark, X - 1, hy - 1, 1, 1);
    rect(g, a.dark, X + 1, hy - 1, 1, 1);
    if (f > 0 && !lick) { rect(g, '#c8e070', X - 1, hy + 1, 1, 1); rect(g, '#c8e070', X + 1, hy + 1, 1, 1); }
    if (step) rect(g, a.dark, X - 1, Y + 1, 1, 1);
  } else {
    rect(g, a.fur, X - 2, Y - 1, 5, 3);
    rect(g, a.dark, X - f * 4, Y - 2 + sway, 1, 3);
    const hx = X + f * 3 - 1;
    rect(g, a.fur, hx, Y - 2 + lick, 3, 3);
    rect(g, a.dark, hx + (f > 0 ? 2 : 0), Y - 3 + lick, 1, 1);
    rect(g, a.dark, hx + (f > 0 ? 0 : 2), Y - 3 + lick, 1, 1);
    if (!lick) rect(g, '#c8e070', hx + (f > 0 ? 2 : 0), Y - 1, 1, 1);
    rect(g, a.dark, X - 1 + step, Y + 2, 1, 1);
    rect(g, a.dark, X + 1 - step, Y + 2, 1, 1);
  }
}

function drawDog(g: CanvasRenderingContext2D, X: number, Y: number, a: Animal, t: number) {
  const vert = Math.abs(a.dy) >= Math.abs(a.dx);
  const f = vert ? (a.dy < 0 ? -1 : 1) : a.dx < 0 ? -1 : 1;
  const happy = a.owner || a.mode === 'petted' || a.mode === 'eat';
  const wag = a.mode === 'shooed' ? 0 : Math.sin(t * (happy ? 18 : 5) + a.id) > 0 ? 1 : -1;
  const step = a.moving ? (Math.sin(a.phase * 2) > 0 ? 1 : 0) : 0;
  const nose = a.mode === 'sniff' || a.mode === 'eat' ? (Math.sin(t * 9) > 0 ? 1 : 0) : 0;
  const lying = a.mode === 'lie' || (a.mode === 'wait' && a.t < -4);
  const scr = a.mode === 'scratch' && Math.sin(t * 25) > 0 ? 1 : 0;
  rect(g, 'rgba(0,0,0,0.35)', X - 4, Y + 2, 9, 2);
  if (vert) {
    rect(g, a.fur, X - 2 - (lying ? 1 : 0), Y - 3, 5 + (lying ? 2 : 0), 7);
    rect(g, a.dark, X - 1, Y - 2, 3, 1);
    rect(g, a.dark, X + wag, Y - f * 5, 1, a.mode === 'shooed' ? 1 : 2);
    const hy = Y + f * 4 - (f < 0 ? 2 : 0) + f * nose;
    rect(g, a.fur, X - 2, hy, 5, 3);
    rect(g, a.dark, X - 2, hy + (f > 0 ? 0 : 1) + (a.mode === 'shooed' ? 1 : 0), 1, 2);
    rect(g, a.dark, X + 2, hy + (f > 0 ? 0 : 1) + (a.mode === 'shooed' ? 1 : 0), 1, 2);
    if (f > 0) rect(g, '#141010', X, hy + 2, 1, 1);
    if (step || scr) { rect(g, a.dark, X - 2, Y + 3, 1, 1); rect(g, a.dark, X + 2, Y - 3 + scr, 1, 1); }
  } else {
    rect(g, a.fur, X - 3, Y - 2 - (lying ? 0 : 0), 7, 4 + (lying ? 1 : 0));
    rect(g, a.dark, X - 2, Y - 2, 5, 1);
    rect(g, a.dark, X - f * 5, Y - 2 + wag, 2, 1);
    const hx = X + f * 4 - (f < 0 ? 2 : 0) + f * nose;
    rect(g, a.fur, hx, Y - 3 + nose, 3, 4);
    rect(g, a.dark, hx + (f > 0 ? 0 : 2), Y - 3 + nose + (a.mode === 'shooed' ? 1 : 0), 1, 3);
    rect(g, '#141010', hx + (f > 0 ? 2 : 0), Y + nose, 1, 1);
    if (!lying) { rect(g, a.dark, X - 2 + step, Y + 2, 1, 1); rect(g, a.dark, X + 2 - step - scr, Y + 2 - scr, 1, 1); }
  }
}

let rimBuf: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;
/**
 * A small figure drawn with a thin pale edge round its solid silhouette (not its soft shadow), so a dark
 * cat or dog stays readable against a dark wall or slush; on snow the edge simply vanishes.
 */
function rimmed(g: CanvasRenderingContext2D, X: number, Y: number, draw: (h: CanvasRenderingContext2D, x: number, y: number) => void) {
  const N = 32, C = 16;
  if (!rimBuf) { const c = document.createElement('canvas'); c.width = c.height = N; rimBuf = [c, c.getContext('2d', { willReadFrequently: true })!]; }
  const [sc, sg] = rimBuf;
  sg.clearRect(0, 0, N, N);
  draw(sg, C, C);
  const im = sg.getImageData(0, 0, N, N), d = im.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && d[(y * N + x) * 4 + 3] > 160;
  const out = new Uint8Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (d[(y * N + x) * 4 + 3] < 100 && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) out[y * N + x] = 1;
  for (let i = 0; i < N * N; i++)
    if (out[i]) { const j = i * 4, k = d[j + 3] / 255; d[j] = 232 * 0.65 + d[j] * k * 0.35; d[j + 1] = 228 * 0.65 + d[j + 1] * k * 0.35; d[j + 2] = 214 * 0.65 + d[j + 2] * k * 0.35; d[j + 3] = Math.max(d[j + 3], 150); }
  sg.putImageData(im, 0, 0);
  g.drawImage(sc, X - C, Y - C);
}

/** Pixel icons, 7 × 6: o = fill, x = dark edge. */
const ICONS: Record<string, { rows: string[]; c: string }> = {
  heart: { c: '#ff5a7a', rows: ['.xx.xx.', 'xooxoox', 'xoooooх', '.xooox.', '..xox..', '...x...'] },
  bowl: { c: '#c8a060', rows: ['.o.o.o.', 'xxxxxxx', 'xoooooх', '.xooox.', '..xxx..', '.......'] },
  angry: { c: '#ff4a3a', rows: ['x.....x', 'ox...xo', '.ox.xo.', '.......', '.xxxxx.', 'x.....x'] },
  dots: { c: '#c8c4d8', rows: ['.......', '.......', 'xx.xx.xx', 'oo.oo.oo', '.......', '.......'] },
  voice: { c: '#ffe2a8', rows: ['..xx...', '..xox..', '..x.ox.', '..x..x.', 'xxx....', 'oox....'] },
};
const ICON_OF: Record<string, keyof typeof ICONS> = { '♥': 'heart', 'ням': 'bowl', 'р-р': 'angry', 'ш-ш': 'angry', '…': 'dots', 'гав': 'voice', 'мрр': 'voice' };
function drawIcon(g: CanvasRenderingContext2D, cx: number, y: number, s: string) {
  const ic = ICONS[ICON_OF[s] ?? 'voice'];
  const X = Math.round(cx) - 3, Y = Math.round(y);
  ic.rows.forEach((row, ry) => [...row.replace(/х/g, 'x')].forEach((c, rx) => {
    if (c === '.') return;
    g.fillStyle = c === 'x' ? '#1a0e10' : ic.c;
    g.fillRect(X + rx, Y + ry, 1, 1);
  }));
  // A light glint on the fill, so it reads on dark ground too.
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(X + 1, Y + 1, 1, 1);
}

export function drawAnimals(g: CanvasRenderingContext2D, animals: Animal[], vx: number, vy: number, sw: number, sh: number, t: number, focus: Animal | null) {
  for (const a of animals) {
    const X = Math.round(a.x * T - vx);
    let Y = Math.round(a.y * T - vy);
    if (X < -12 || Y < -12 || X > sw + 12 || Y > sh + 12) continue;
    if (a.mode === 'hop' && a.hop) {
      // A hop is an arc, quick and short; squeezing under is a low crouch, no arc.
      if (!a.under) Y -= Math.round(Math.sin(a.hop.k * Math.PI) * 6);
      else if (a.hop.k > 0.5 && a.hop.then === 'underCar') continue;
    }
    if (a.mode === 'onCar') Y -= 2; // sits up on the roof
    rimmed(g, X, Y, (h, x, y) => (a.kind === 'cat' ? drawCat(h, x, y, a, t) : drawDog(h, x, y, a, t)));
    // What it feels, in big pixel icons rising over it and fading: side by side when there are several.
    a.pops.forEach((p, k) => {
      const f = 1 - p.t / 1.4;
      g.globalAlpha = Math.min(1, p.t * 1.5);
      drawIcon(g, X - (a.pops.length * 9) / 2 + k * 9 + 4, Y - 12 - Math.round(f * 10), p.s);
      g.globalAlpha = 1;
    });
  }
}

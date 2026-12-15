/**
 * Street animals of the City lab: stray cats and dogs that wander the yards, parks and pavements.
 * Walk up slowly and press E (action) to pet one, F (context) to feed it. A stray trusts you little at first: run at it
 * and it bolts; pet or feed it and it warms up. A fed animal follows you for a while.
 */
import { GD, MW, T, inMap, type City } from './gen';

export type Kind = 'cat' | 'dog';
type Mode = 'wander' | 'sit' | 'flee' | 'eat' | 'follow' | 'petted';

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
  phase: number;
  /** Little floating marks: hearts, «мрр», «гав». */
  pops: { s: string; t: number; c: string }[];
}

const CAT_FUR = [['#2a2420', '#141010'], ['#d08a3a', '#9a5a20'], ['#8a8a90', '#5a5a62'], ['#e8e0d0', '#b0a690'], ['#6a4a30', '#3a2818']];
const DOG_FUR = [['#8a6036', '#5a3e22'], ['#c8b490', '#8e7a58'], ['#3a3030', '#1e1818'], ['#a07a4a', '#6a4e2a']];
const CAT_NAMES = ['Мурка', 'Уголёк', 'Рыжик', 'Дымка', 'Пломбир', 'Тень', 'Барон', 'Кнопка'];
const DOG_NAMES = ['Бублик', 'Шарик', 'Лохматый', 'Найда', 'Граф', 'Рекс'];

let rand = 1;
const rnd = () => { rand = (rand * 1103515245 + 12345) & 0x7fffffff; return rand / 0x7fffffff; };

/** Where a stray may stand: open ground outside, not inside buildings; dogs keep off the roadway. */
export function openGround(city: City, x: number, y: number, kind: Kind): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!inMap(tx, ty) || city.bidx[ty * MW + tx] >= 0) return false;
  const v = city.ground[ty * MW + tx];
  if (v === GD.BLD || v === GD.OUTER) return false;
  if (kind === 'dog' && (v === GD.ROAD || v === GD.INTER)) return false;
  return true;
}

export function spawnAnimals(city: City, seed: number, near: { x: number; y: number }): Animal[] {
  rand = seed * 7919 + 13;
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < city.ground.length; i++) {
    const v = city.ground[i];
    if ((v === GD.YARD || v === GD.PARK || v === GD.GRASS) && city.bidx[i] < 0) spots.push({ x: i % MW, y: Math.floor(i / MW) });
  }
  const out: Animal[] = [];
  const add = (kind: Kind, p: { x: number; y: number }) => {
    const furs = kind === 'cat' ? CAT_FUR : DOG_FUR;
    const names = kind === 'cat' ? CAT_NAMES : DOG_NAMES;
    const [fur, dark] = furs[Math.floor(rnd() * furs.length)];
    const x = p.x + 0.5;
    const y = p.y + 0.5;
    out.push({
      id: out.length, kind, name: names[out.filter((a) => a.kind === kind).length % names.length], fur, dark,
      x, y, dx: 0, dy: 1, mode: 'sit', t: rnd() * 4, tx: x, ty: y,
      trust: kind === 'dog' ? 0.35 : 0.15, phase: rnd() * 10, pops: [],
    });
  };
  for (let i = 0; i < 8 && spots.length; i++) add('cat', spots[Math.floor(rnd() * spots.length)]);
  for (let i = 0; i < 5 && spots.length; i++) add('dog', spots[Math.floor(rnd() * spots.length)]);
  // One cat and one dog near where the detective starts, so there's someone to meet.
  const close = spots.filter((p) => Math.hypot(p.x - near.x, p.y - near.y) < 14).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y));
  if (close[0]) add('cat', close[0]);
  if (close[3] ?? close[1]) add('dog', close[3] ?? close[1]);
  return out;
}

/** The detective as the animals see him. */
export interface Who { x: number; y: number; outside: boolean; running: boolean }

function pop(a: Animal, s: string, c: string) { a.pops.push({ s, t: 1.4, c }); if (a.pops.length > 4) a.pops.shift(); }

export function nearest(animals: Animal[], who: Who, reach = 1.4): Animal | null {
  if (!who.outside) return null;
  let best: Animal | null = null;
  let bd = reach;
  for (const a of animals) { const d = Math.hypot(a.x - who.x, a.y - who.y); if (d < bd) { bd = d; best = a; } }
  return best;
}

export function pet(a: Animal) {
  if (a.mode === 'flee') return;
  if (a.trust < 0.1) { a.mode = 'flee'; a.t = 2; pop(a, a.kind === 'cat' ? 'ш-ш' : 'р-р', '#ff8a8a'); return; }
  a.mode = 'petted';
  a.t = 1.6;
  a.trust = Math.min(1, a.trust + 0.12);
  pop(a, a.kind === 'cat' ? 'мрр' : 'гав', '#ffe2a8');
  pop(a, '♥', '#ff7a9a');
}

export function feed(a: Animal) {
  if (a.mode === 'flee') return;
  a.mode = 'eat';
  a.t = 3;
  a.trust = Math.min(1, a.trust + 0.35);
  pop(a, a.kind === 'cat' ? 'ням' : 'ням-ням', '#b8f0a0');
}

export function stepAnimals(city: City, animals: Animal[], who: Who, dt: number) {
  for (const a of animals) {
    for (const p of a.pops) p.t -= dt;
    a.pops = a.pops.filter((p) => p.t > 0);
    a.t -= dt;
    const d = Math.hypot(a.x - who.x, a.y - who.y);
    // Running straight at a stray scares it, unless it already trusts you.
    if (who.outside && who.running && d < 3 && a.trust < 0.6 && a.mode !== 'flee') { a.mode = 'flee'; a.t = 2.5; }
    let speed = 0;
    if (a.mode === 'flee') {
      const n = d || 1;
      a.tx = a.x + ((a.x - who.x) / n) * 3;
      a.ty = a.y + ((a.y - who.y) / n) * 3;
      speed = a.kind === 'cat' ? 6 : 5;
      if (a.t <= 0) { a.mode = 'sit'; a.t = 2 + rnd() * 3; }
    } else if (a.mode === 'eat' || a.mode === 'petted') {
      if (a.t <= 0) { a.mode = a.trust > 0.45 && who.outside ? 'follow' : 'sit'; a.t = a.mode === 'follow' ? 40 : 3; }
    } else if (a.mode === 'follow') {
      if (!who.outside || a.t <= 0) { a.mode = 'sit'; a.t = 3; }
      else if (d > 1.6) { a.tx = who.x; a.ty = who.y; speed = d > 4 ? 5 : 3; }
    } else if (a.mode === 'sit') {
      if (a.t <= 0) {
        a.mode = 'wander';
        a.t = 3 + rnd() * 4;
        const ang = rnd() * Math.PI * 2;
        a.tx = a.x + Math.cos(ang) * (1 + rnd() * 3);
        a.ty = a.y + Math.sin(ang) * (1 + rnd() * 3);
      }
    } else if (a.mode === 'wander') {
      speed = a.kind === 'cat' ? 1.1 : 1.5;
      if (a.t <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 0.2) { a.mode = 'sit'; a.t = 2 + rnd() * 6; }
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
        if (openGround(city, nx, a.y, a.kind)) { a.x = nx; moved = true; }
        if (openGround(city, a.x, ny, a.kind)) { a.y = ny; moved = true; }
        if (!moved && a.mode === 'wander') { a.mode = 'sit'; a.t = 1; }
        a.dx = ex; a.dy = ey;
        a.phase += s * 6;
      }
    } else if (a.mode === 'sit' || a.mode === 'petted' || a.mode === 'follow') {
      // Sitting animals look at you when you're close.
      if (who.outside && d < 4) { a.dx = who.x - a.x; a.dy = who.y - a.y; }
    }
  }
}

const rect = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

function drawCat(g: CanvasRenderingContext2D, X: number, Y: number, a: Animal, moving: boolean, t: number) {
  const vert = Math.abs(a.dy) >= Math.abs(a.dx);
  const f = vert ? (a.dy < 0 ? -1 : 1) : a.dx < 0 ? -1 : 1;
  const sway = Math.round(Math.sin(t * 2 + a.id) * 1.2);
  const step = moving ? (Math.sin(a.phase * 2) > 0 ? 1 : 0) : 0;
  rect(g, 'rgba(0,0,0,0.35)', X - 3, Y + 1, 6, 2);
  if (vert) {
    rect(g, a.fur, X - 1, Y - 2, 3, 5);                          // body
    rect(g, a.dark, X + sway, Y - f * 5 + (f < 0 ? 0 : -1), 1, 3); // tail
    const hy = Y + f * 3 - 1;
    rect(g, a.fur, X - 1, hy, 3, 3);                              // head
    rect(g, a.dark, X - 1, hy + (f < 0 ? 0 : 0) - 1, 1, 1);        // ears
    rect(g, a.dark, X + 1, hy - 1, 1, 1);
    if (f > 0) { rect(g, '#c8e070', X - 1, hy + 1, 1, 1); rect(g, '#c8e070', X + 1, hy + 1, 1, 1); }
    if (step) rect(g, a.dark, X - 1, Y + 1, 1, 1);
  } else {
    rect(g, a.fur, X - 2, Y - 1, 5, 3);
    rect(g, a.dark, X - f * 4, Y - 2 + sway, 1, 3);
    const hx = X + f * 3 - 1;
    rect(g, a.fur, hx, Y - 2, 3, 3);
    rect(g, a.dark, hx + (f > 0 ? 2 : 0), Y - 3, 1, 1);
    rect(g, a.dark, hx + (f > 0 ? 0 : 2), Y - 3, 1, 1);
    rect(g, '#c8e070', hx + (f > 0 ? 2 : 0), Y - 1, 1, 1);
    rect(g, a.dark, X - 1 + step, Y + 2, 1, 1);
    rect(g, a.dark, X + 1 - step, Y + 2, 1, 1);
  }
}

function drawStray(g: CanvasRenderingContext2D, X: number, Y: number, a: Animal, moving: boolean, t: number) {
  const vert = Math.abs(a.dy) >= Math.abs(a.dx);
  const f = vert ? (a.dy < 0 ? -1 : 1) : a.dx < 0 ? -1 : 1;
  const happy = a.mode === 'petted' || a.mode === 'follow' || a.mode === 'eat';
  const wag = Math.sin(t * (happy ? 18 : 5) + a.id) > 0 ? 1 : -1;
  const step = moving ? (Math.sin(a.phase * 2) > 0 ? 1 : 0) : 0;
  rect(g, 'rgba(0,0,0,0.35)', X - 4, Y + 2, 9, 2);
  if (vert) {
    rect(g, a.fur, X - 2, Y - 3, 5, 7);
    rect(g, a.dark, X - 1, Y - 2, 3, 1);
    rect(g, a.dark, X + (happy ? wag : 0), Y - f * 5 - (f > 0 ? 0 : 0), 1, 2);
    const hy = Y + f * 4 - (f < 0 ? 2 : 0);
    rect(g, a.fur, X - 2, hy, 5, 3);
    rect(g, a.dark, X - 2, hy + (f > 0 ? 0 : 1), 1, 2);
    rect(g, a.dark, X + 2, hy + (f > 0 ? 0 : 1), 1, 2);
    if (f > 0) { rect(g, '#141010', X, hy + 2, 1, 1); }
    if (step) { rect(g, a.dark, X - 2, Y + 3, 1, 1); rect(g, a.dark, X + 2, Y - 3, 1, 1); }
  } else {
    rect(g, a.fur, X - 3, Y - 2, 7, 4);
    rect(g, a.dark, X - 2, Y - 2, 5, 1);
    rect(g, a.dark, X - f * 5, Y - 2 + (happy ? wag : 0), 2, 1);
    const hx = X + f * 4 - (f < 0 ? 2 : 0);
    rect(g, a.fur, hx, Y - 3, 3, 4);
    rect(g, a.dark, hx + (f > 0 ? 0 : 2), Y - 3, 1, 3);
    rect(g, '#141010', hx + (f > 0 ? 2 : 0), Y, 1, 1);
    rect(g, a.dark, X - 2 + step, Y + 2, 1, 1);
    rect(g, a.dark, X + 2 - step, Y + 2, 1, 1);
  }
}

export function drawAnimals(g: CanvasRenderingContext2D, animals: Animal[], vx: number, vy: number, sw: number, sh: number, t: number, focus: Animal | null) {
  for (const a of animals) {
    const X = Math.round(a.x * T - vx);
    const Y = Math.round(a.y * T - vy);
    if (X < -12 || Y < -12 || X > sw + 12 || Y > sh + 12) continue;
    const moving = a.mode === 'wander' || a.mode === 'flee' || (a.mode === 'follow' && Math.hypot(a.tx - a.x, a.ty - a.y) > 1.6);
    if (a === focus) { g.strokeStyle = 'rgba(255,226,168,0.35)'; g.strokeRect(X - 6.5, Y - 6.5, 13, 13); }
    if (a.kind === 'cat') drawCat(g, X, Y, a, moving, t);
    else drawStray(g, X, Y, a, moving, t);
    let k = 0;
    for (const p of a.pops) {
      g.globalAlpha = Math.min(1, p.t);
      g.fillStyle = p.c;
      g.font = '6px monospace';
      g.fillText(p.s, X - 4 + k * 5, Y - 7 - (1.4 - p.t) * 8);
      g.globalAlpha = 1;
      k++;
    }
  }
}

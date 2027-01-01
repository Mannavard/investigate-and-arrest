/**
 * What a burglar took, and where it went. Three things he sold the same night to one who asks no questions, one he kept.
 * Each has left its trace in the flat: a clean patch in the dust, an empty box with a number, a photograph. The buyer is one
 * of the town: a trader of the covered market, or else a barman; with him the thief stopped on his way home, and the
 * cameras saw it.
 *
 * It is all settled as the case is made; what comes of it is missing.ts. Draft wording.
 */
import { feeds } from './held';
import { bagOf } from './hidden';
import { Rng } from '../core/rng';
import { guestPlace, type City, type Person, type Place } from './gen';
import type { Case } from './case';
import { stayAt } from './move';
import { pastOf } from './past';

/** phone — hers; device — its box is left; shelf — the dust round it is left; worn — taken off her, and kept. */
export type LootId = 'phone' | 'device' | 'shelf' | 'worn';
export const SOLD: LootId[] = ['phone', 'device', 'shelf'];
export interface Loot {
  device: { art: 'camera' | 'tablet'; name: string; acc: string; no: string };
  shelf: { art: 'speaker'; name: string; no: string };
  worn: { art: 'watch' | 'ring'; name: string; /** What is seen on the photograph. */ on: string };
  /** Who bought it, when he was brought it, and whether at home (else over the bar). */
  buyer: Person; sold: number; home: boolean;
  /** When he tried her card on the way; none: he did not. */
  atm?: number;
}

export function lootOf(seed: string): Pick<Loot, 'device' | 'shelf' | 'worn'> {
  const r = new Rng(`loot ${seed}`), no = () => `${r.pick(['K', 'N', 'R', 'T'])}${r.int(10, 99)}-${r.int(1000, 9999)}-${r.int(10, 99)}`;
  return {
    device: r.pick([{ art: 'camera' as const, name: 'фотоаппарат «Орион»', acc: 'фотоаппарат «Орион»' }, { art: 'tablet' as const, name: 'планшет «Слейт»', acc: 'планшет «Слейт»' }].map((d) => ({ ...d, no: no() }))),
    shelf: { art: 'speaker', name: 'колонка «Тембр»', no: no() },
    worn: r.pick([{ art: 'watch' as const, name: 'часы с тёмным циферблатом на коричневом ремешке', on: 'часы с тёмным циферблатом на коричневом ремешке' }, { art: 'ring' as const, name: 'кольцо с красным камнем', on: 'кольцо с красным камнем' }]),
  };
}

/** In a town where neither trades by night: one who knows what a thing is worth, or a mechanic with a garage. */
const TRADER = /^торгов(ец|ка)$/, BARMAN = /^бармен/, OTHER = [/^оценщи(к|ца)$/, /^механик$/];
/** Those who would take a thing off a stranger's hands, the ones who did before first. */
export function buyers(city: City, not: Person[], again: number[] = []): Person[] {
  const market = city.buildings.filter((b) => b.kind === 'market').map((b) => b.id), homes = new Set(not.map((p) => p.home));
  const all = city.people.filter((p) => p.resident && !p.gone && p.home !== null && p.age >= 25 && !homes.has(p.home) && p.job && !not.includes(p));
  const rank = (p: Person) => (again.includes(p.id) ? 0 : TRADER.test(p.job!.title) && market.includes(p.job!.b ?? -1) ? 1 : BARMAN.test(p.job!.title) ? 2 : 3 + OTHER.findIndex((r) => r.test(p.job!.title)));
  return all.map((p) => ({ p, r: rank(p) })).filter((x) => x.r !== 2 || BARMAN.test(x.p.job!.title)).sort((a, b) => a.r - b.r || b.p.traits.greed - a.p.traits.greed).map((x) => x.p);
}
/** Where he is to be found at that hour: behind his bar, or at home. */
export function placeOf(city: City, q: Person, t: number): { place: Place & { k: 'in' }; home: boolean } | null {
  const at = stayAt(city, q, t);
  if (at?.k !== 'in') return null;
  if (at.unit === q.home) return { place: guestPlace(city, q.home!, `у ${q.name}`), home: true };
  if (BARMAN.test(q.job!.title) && at.b === q.job!.b) return { place: { ...at, what: city.buildings[at.b].name, act: undefined, pose: undefined }, home: false };
  return null;
}

/** He has been taken for it before: the department's base has it. */
export const stole = (city: City, p: Person) => pastOf(city, p).old.some((o) => (o.what === 'theft' || o.what === 'robbery') && o.end !== 'cleared');
/** Drawn to it: the one in need, sooner one who has done it. */
export const itch = (city: City, p: Person) => { const h = pastOf(city, p); return h.need.level + (stole(city, p) ? 1.2 : 0) + p.traits.greed * 0.5; };

/** With the things on his shoulder: from her door to the buyer's. */
export const loaded = (k: Pick<Case, 'loot' | 'killer' | 'leave' | 'lost' | 'victim'>, p: Person, t: number) => (k.lost ? bagOf(k, p, t) || feeds(k, p, t) : !!k.loot && p === k.killer && t >= k.leave - 1 && t < k.loot.sold);
/** The bag, seen from above, at his side: drawn before him, so that his shoulder is over it. */
export function drawBag(g: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) {
  const n = Math.hypot(dx, dy) || 1, sx = Math.round(x - (dy / n) * 5), sy = Math.round(y + (dx / n) * 5);
  g.fillStyle = '#0e0c12'; g.fillRect(sx - 3, sy - 3, 6, 6);
  g.fillStyle = '#6a5a44'; g.fillRect(sx - 2, sy - 2, 4, 4);
  g.fillStyle = '#a08a68'; g.fillRect(sx - 2, sy - 2, 4, 1);
}

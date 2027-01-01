/**
 * Dealing a case and weighing it. The cards (cards.ts, frames.ts) say what there may be; here they are drawn so that a
 * case is not like the last ones, laid together, and, once the city has played the night, what has really been left is
 * counted (`weigh`) and held against the rules of balance (`faults`). A case that breaks one is thrown away.
 *
 * A case is not saved: it is made anew from its number. So how cases are made has a number too, kept with each of them
 * (`made` in CaseRec). Whoever changes the cards or the dealing so that a case would come out another, raises DECK and
 * keeps the old way for the lower numbers; a card added gets the new number as its `since`.
 */
import { Rng } from '../core/rng';
import { MOTIVE_CARDS, NATURES, SECRET_CARDS, WAY_CARDS, lay, type Near, type Place4, type Touch } from './cards';
import { sawOf, type Case, type Motive } from './case';
import { things } from './devices';
import { armed } from './danger';
import { FRAMES, type Frame } from './frames';
import type { City, Person } from './gen';
import { kindOf, type Kind } from './grill';
import { HOUSE, tornOf, touches, type Hand, type Way } from './hand';
import { stole } from './loot';
import { latents } from './prints';
import { blindOf, nearKilling } from './moved';
import { shownIn } from './staged';
import { refuses } from './swab';
import { eyes, onTape } from './tape/passes';
import type { CaseRec } from './world';

/** How cases are made now. 0: before the killers' hands were told apart; 1: by the hand; 2: by the people's history; 3: of cards; 4: with a robbery among the frames; 5: with a gang's shooting in the street; 6: with a killing laid out as a suicide; 7: with a suicide that is one; 8: with a body that was moved; 9: where he goes home for his own sled; 10: with one who is missing, and three ways it ends; 11: where those of one home heard it at one time, and one of them at most looked out.; 12: what is found is told as it looks, with no conclusion */
export const DECK = 12;
/** By which of them this one was made. */
export const madeBy = (r: Pick<CaseRec, 'made' | 'hands' | 'past'>): number => r.made ?? (r.past ? 2 : r.hands ? 1 : 0);

/** What a case was made of, kept with it: the next ones are to be different. */
export interface Played { frame: string; motive?: Motive; kind?: Kind; way?: Way; touch?: string[]; /** Who bought what was stolen. */ buyer?: number }
export const playedOf = (k: Case): Played => ({ frame: k.frame ?? (k.stranger ? 'stranger' : 'quarrel'), motive: k.suspects.find((s) => s.killer)?.motive, ...(!k.hand.own && { kind: k.hand.kind, way: k.hand.way }), touch: touches(k.hand), ...(k.loot && { buyer: k.loot.buyer.id }) });
/** Of a case from before that was kept: no more than whether a stranger did it, and why. */
export const played = (r: CaseRec): Played => r.cards ?? { frame: r.motive === 'stranger' ? 'stranger' : 'quarrel', ...(r.motive && r.motive !== 'stranger' && { motive: r.motive as Motive }) };

// ---- harder as it goes ----

/** `secrets`: how many of the innocent hide something, at least and at most. `touch`: the most that shows his touch. `thin`: how likely a trace that could be done without is not left. `window`: how likely a neighbour who looked out saw him well. */
export interface Level { secrets: [number, number]; touch: number; thin: number; window: number }
const LEVELS: [from: number, Level][] = [
  [7, { secrets: [2, 2], touch: 3, thin: 0.6, window: 0.15 }],
  [4, { secrets: [1, 2], touch: 4, thin: 0.3, window: 0.22 }],
  [1, { secrets: [1, 1], touch: 5, thin: 0, window: 0.3 }],
];
export const levelOf = (n: number): Level => LEVELS.find(([from]) => n >= from)![1];

/** One dealing. `last`: the cases before it, the latest at the end. `slack`: 0 — by every rule; 1 — his touch may show as it did last time; 2 — whatever can be solved. */
export interface Deal { made: number; n: number; level: Level; last: Played[]; slack: number }

// ---- drawing ----

/** So many cases in a row have no frame twice, and no nature with the same way. */
const APART = { frame: 2, hand: 4 };

/** The frames to try tonight, the drawn one first. With no more than two in the deck the quarrel may come again: else the player would know the stranger by the number of the case. */
export function framesFor(d: Deal, rng: Rng, deck: Frame[] = FRAMES): Frame[] {
  const all = deck.filter((f) => f.since <= d.made), kin = (id: string) => deck.find((f) => f.id === id)?.like ?? id, lately = new Set(d.last.slice(1 - APART.frame).map((p) => kin(p.frame)));
  const again = (f: Frame) => lately.has(kin(f.id)) && !(all.length < 3 && f.id === 'quarrel');
  const order = all.map((f) => ({ f, w: rng.next() ** (1 / f.weight) })).sort((a, b) => b.w - a.w).map((x) => x.f);
  return [...order.filter((f) => !again(f)), ...(d.slack > 1 ? order.filter(again) : [])];
}

/** How gladly a killer like this is taken: the rarer natures sooner, the last case's motive and nature later. */
export function lure(d: Deal, K: Person, m: Motive): number {
  const kind = kindOf(K, m), last = d.last[d.last.length - 1];
  return NATURES[kind].weight * MOTIVE_CARDS[m].weight * (last?.kind === kind ? 0.4 : 1) * (d.last.slice(-2).some((p) => p.motive === m) ? 0.35 : 1);
}

/** The ways he might have done it that the rules let through, the likeliest for him first. */
export function handsBy(city: City, K: Person, motive: string, F: Frame, d: Deal): Hand[] {
  const rng = new Rng(city.seed * 6151 + d.n * 3571 + K.id * 17 + 3), kind = kindOf(K, F.id === 'robbery' ? 'robbery' : F.stranger ? 'stranger' : motive), nature = NATURES[kind], gun = armed(city, K, d.n);
  const lately = d.last.slice(1 - APART.hand), last = d.last[d.last.length - 1]?.touch;
  const ways = (Object.entries(nature.ways) as [Way, number][]).filter(([w]) => (w !== 'gun' || gun) && !(F.id === 'moved' && (w === 'gun' || w === 'cord')) && WAY_CARDS[w].since <= d.made)
    .map(([w, x]) => ({ w, x: rng.next() ** (1 / x) })).sort((a, b) => b.x - a.x).map((x) => x.w);
  const out: Hand[] = [];
  // It has to look like her own doing: one way only, and a pistol that leads to nobody, so he need not own one.
  if (F.id === 'own') return [{ kind: 'cold', way: 'gun', weapon: 'pistol', guest: 'print', print: false, fibres: false, nails: false, torn: null, wiped: false, gloves: false, clean: true, phoneGone: false, staged: true, own: true }];
  if (F.id === 'staged') return (kind === 'sly' || kind === 'cold') && (d.slack > 1 || !lately.some((p) => p.kind === kind && p.way === 'gun'))
    ? [{ kind, way: 'gun', weapon: 'pistol', guest: 'print', print: false, fibres: false, nails: false, torn: null, wiped: kind === 'sly', gloves: kind === 'cold', clean: true, phoneGone: false, staged: true }] : [];
  for (const way of ways) {
    if (d.slack < 2 && lately.some((p) => p.kind === kind && p.way === way)) continue;
    for (let i = 0; i < 4; i++) {
      const h = handBy(rng, K, kind, way, F, d);
      if (d.slack < 1 && last && same(touches(h), last)) continue;
      out.push(h);
    }
  }
  return out;
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function handBy(rng: Rng, K: Person, kind: Kind, way: Way, F: Frame, d: Deal): Hand {
  const nature = NATURES[kind], got = lay([F, nature, WAY_CARDS[way]], () => rng.next());
  const h: Hand = {
    kind, way, weapon: way === 'house' ? rng.pick(HOUSE) : way === 'gun' ? 'pistol' : way,
    guest: got.has('cups') ? 'cups' : nature.guest === 'cups' ? 'print' : nature.guest, print: got.has('print') || (nature.guest === 'cups' && !got.has('cups')),
    fibres: got.has('fibres'), nails: got.has('nails'), torn: got.has('torn') ? tornOf(K) : null,
    wiped: kind === 'sly', gloves: kind === 'cold' && !F.stranger && !got.has('fingers'), clean: !got.has('fingers'), phoneGone: !got.has('phone'),
  };
  // Nobody sat down with a burglar: there is no cup for him to wash.
  if (F.id === 'robbery') Object.assign(h, { guest: 'print', print: true, phoneGone: true });
  // Later on less is left: first what was torn off, then the skin under her nails.
  const spare = () => touches(h).length;
  if (h.torn && spare() > 2 && (spare() > d.level.touch || rng.chance(d.level.thin))) h.torn = null;
  if (h.nails && spare() > 2 && (spare() > d.level.touch || rng.chance(d.level.thin))) h.nails = false;
  if (spare() < 2) h.print = true;
  return h;
}

// ---- what there really is ----

/** `why`: where his reason is seen; `faces`: on how many cameras his face is. */
export interface Weight { why: Place4[]; near: Near[]; touch: Touch[]; faces: number; who: number }

/** Where someone's reason can be read or heard, as the flat, the bank and the people are. */
export function seenAt(k: Case, city: City, p: Person, T = things(k, city)): Place4[] {
  const of = (tags?: { cat: string; about: number }[]) => !!tags?.some((t) => t.cat === 'motive' && t.about === p.id);
  const paper = T.spots.some((s) => s.items.some((i) => of(i.ev?.tags))) || !!T.pc && (T.pc.files.some((f) => of(f.ev?.tags)) || T.pc.mail.some((m) => of(m.ev?.tags)));
  return ([['paper', paper], ['phone', !!T.phone?.chats.some((c) => c.ev?.some((e) => of(e.tags)))], ['talk', [...k.gossip.values()].some((fs) => fs.some((f) => of(f.tags)))], ['bank', of(T.bank.tags)]] as [Place4, boolean][]).filter(([, x]) => x).map(([p]) => p);
}

/** What shows that he was near, and on how many cameras his face is: all that is needed for it is known before the rest of a case is made. */
export function nearOf(city: City, k: Pick<Case, 'killer' | 'b' | 'tk' | 'dep' | 'call' | 'saw' | 'glimpse' | 'moved'>): { near: Near[]; faces: number } {
  const { killer: K, b, tk } = k;
  // As long as the recordings go (tape/box.ts), and near is what its notes count for near.
  const shots = onTape(city, eyes(city, blindOf(k)), K, k.dep, k.call + 20 * 60).filter((x) => x.face);
  const byIt = shots.some((x) => nearKilling(k, x.eye, x.t));
  const kin = city.people.some((q) => q !== K && !q.gone && q.home !== null && q.home === K.home && !!sawOf(city, q, K, tk - 60, tk + 60, k.call + 3600, tk)?.tags.length);
  const near = ([['street', k.saw.size > 0], ['window', [...k.glimpse.values()].some((g) => g.tags.length)], ['camera', byIt], ['kin', kin]] as [Near, boolean][]).filter(([, x]) => x).map(([n]) => n);
  return { near, faces: new Set(shots.map((x) => x.eye.id)).size };
}
/** Two things at least, and one of them tells who it was: a coat and a hat do not. Nobody at home would be asked about a stranger till a camera has shown him. */
/** Out in the street nobody talks: a camera has to have his face. */
export const placed = (stranger: boolean, w: { near: Near[] }, street = false) => street ? w.near.includes('camera') : w.near.length >= 2 && (w.near.includes('camera') || (!stranger && w.near.includes('kin')));

/** Counted on the case as it lies there, not by the cards: what of the killer can be found, by the questions it answers. */
export function weigh(city: City, k: Case): Weight {
  const { killer: K, hand } = k, has = (kind: string) => k.clues.some((c) => c.kind === kind);
  // Nobody came and nobody touched anything.
  if (k.staged?.own) return { why: [], near: [], touch: [], faces: 0, who: 0 };
  const { near, faces } = nearOf(city, k);
  const touch = ([['fibres', hand.fibres && has('weapon')], ['nails', hand.nails], ['cups', has('cups')], ['print', has('print')], ['torn', has('torn')], ['gun', has('casing')], ['blade', hand.way === 'blade'],
    ['keys', !!k.staged], ['round', !!k.staged], ['script', !!k.staged?.signs.includes('script')],
    ['fingers', latents(k, city).some((l) => l.pid === K.id)]] as [Touch, boolean][]).filter(([, x]) => x).map(([t]) => t);
  // The pistol's history, and not his own: it is the whole gang's reason.
  const why = k.stranger || k.street ? [] : seenAt(k, city, K);
  return { why, near, touch, faces, who: why.length + Math.min(2, faces) + near.filter((x) => x !== 'camera').length };
}

/** The recording that shows him come out of her door with the sled, and the face to follow him by; null: none does. */
export function sledSeen(city: City, k: Pick<Case, 'b' | 'killer' | 'moved'>) {
  const m = k.moved!, all = onTape(city, eyes(city, blindOf(k)), k.killer, m.out - 5, m.laid);
  return all.some((x) => x.face) && all.some((x) => x.eye.cross) ? all.find((x) => x.from === k.b.id) ?? null : null;
}

/** The rules of balance (docs/case-schema.md) it breaks, in words; none: it can be solved, and not in one way only. */
export function faults(city: City, k: Case, w = weigh(city, k), d?: Deal): string[] {
  const out: string[] = [];
  const need = (ok: boolean, what: string) => { if (!ok) out.push(what); };
  const own = k.staged?.own;
  if (own) {
    need(k.staged!.signs.length >= 1 && k.staged!.signs.length <= 2 && shownIn(k, things(k, city)), 'самоубийство: странностей не одна и не две, или их не увидеть');
    need(k.staged!.signs.every((s) => own[s] && k.heard.has(own[s].who)), 'самоубийство: странность некому объяснить');
  }
  if (!own) need(w.who + (k.loot || k.street ? 1 : 0) >= 2, 'кто он: меньше двух источников');
  if (!own) need(k.stranger || !!k.street || w.why.length === 2, `зачем: видно в ${w.why.length} местах, а не в двух`);
  if (!own) need(placed(k.stranger, w, !!k.street), 'был рядом: меньше двух улик, или никто не назовёт его');
  // Two grounds, and his home is searched: the rest lies there. As the prosecutor counts them (grounds in caseui.ts): of what places him there only a camera is one.
  // A burglar is to be reached by the street alone, whatever comes of the things he sold.
  // A piece of a finger on a case is one too, for each of the three it fits.
  if (!own) need([w.why.length > 0 || !!k.street, w.near.includes('camera'), refuses(k, city, k.killer) || (!!k.loot && stole(city, k.killer))].filter(Boolean).length >= 2, 'ордер не на чем получить');
  if (!own) need(w.touch.filter((t) => t !== 'fingers').length >= 2, 'касался: меньше двух улик');
  if (!own) need(w.touch.some((t) => t !== 'fingers' && t !== 'print'), 'касался: одного следа мало для суда');
  // Both ways to where she lived: the one with the sled, seen on his way from her door; and somebody who knows her there.
  if (k.moved) need(sledSeen(city, k) !== null, 'тело перенесли: камеры не доведут до дома');
  need(k.suspects.length === 3, 'подозреваемых меньше трёх');
  need(!!(k.secrets?.length || k.street) && k.secrets!.every((s) => s.proofs.filter((x) => x.clears).length >= 2 && s.proofs.every((x) => !x.clears || SECRET_CARDS[s.kind].clears.includes(x.by))), 'тайну нечем снять');
  need(!k.staged || !!own || (k.staged.signs.length >= 3 && shownIn(k, things(k, city))), 'самоубийство: меньше трёх нестыковок, или их не увидеть');
  need(!d || d.slack > 0 || !!k.street || (k.secrets?.length ?? 0) >= d.level.secrets[0], 'тайн меньше, чем положено');
  return out;
}

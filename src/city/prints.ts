/**
 * Latent fingerprints in the victim's flat: who touched what, made once per case from what happened.
 *
 * Hands leave prints on hard, smooth things — handles, taps, knobs, table edges — never on fabric. The
 * victim's are everywhere; the killer's where the night put his hands (the door, the cup he was given,
 * whatever stood by the body); a stranger may have worn gloves. Someone else with a reason to visit may
 * have been here another day: a print says who, never when.
 *
 * Each print sits on a close-up picture (`view`: the surface's, or 'door' / 'cups'), at the place a hand
 * takes hold of (TOUCH in touch.ts), laid along it; the scanner finds it there.
 */
import { Rng } from '../core/rng';
import type { City } from './gen';
import type { Case } from './case';
import { FINGERS, FINGER_PX, TOUCH, inPoly } from './touch';

export interface Latent {
  /** The close-up it is on: a surface kind, 'door' or 'cups'. */
  view: string;
  /** Which of that picture's touched things (TOUCH[view]). */
  zi: number;
  /** Its middle, art px on that picture. */
  x: number; y: number;
  /** Turn (radians) and squash across, so it lies on its thing as a finger would. */
  rot: number; sq: number;
  /** Its width on the picture, art px: a fingertip at the picture's scale. */
  fw: number;
  /** The fingertip's picture (lab/city/prints): one of the person's own fingers, or 'glove'. */
  sprite: string;
  /** Part of the finger did not touch: faded from this side (radians in the print's frame), this much (0..0.6). */
  cutA: number; cut: number;
  /** What it is on, in the board's words («ручка двери»). */
  where: string;
  /** Whose: a person's id; below zero, someone from long ago no one will name; null: a gloved hand. */
  pid: number | null;
  look: 'whorl' | 'glove';
  lifted: boolean;
  /** The pattern's letter once lifted ('' for a glove's cloth). */
  label: string;
  /** Scan progress, 0..1. */
  prog: number;
}

/** The surfaces a print can be found on: those with a touched thing on their picture. */
export const PRINTED = new Set(Object.keys(TOUCH));

/** A person's own three fingers that leave prints, always the same for the same person. */
export function fingersOf(pid: number): string[] {
  const r = new Rng(pid * 7919 + 13);
  return r.shuffle(FINGERS).slice(0, 3);
}

/** Where a guest who sat down for a while puts his hands. */
const GUEST = ['kitchen', 'coffee', 'basin', 'fridge', 'toilet', 'sink'];
/** Ex, partner, heir, debtor, the jealous, a colleague: people who had a reason to be let in on another day. */
const VISITS = new Set(['ex', 'partner', 'heir', 'debt', 'jealous', 'work']);

export function latents(k: Case, city: City): Latent[] {
  // Out in the street there is nothing to take hold of; the cases are the laboratory's.
  if (k.street) return [];
  const rng = new Rng(city.seed * 7 + k.n * 131 + 17);
  const out: Latent[] = [];
  const V = k.victim.id, K = k.killer.id;
  const cups = k.clues.some((c) => c.kind === 'cups');
  const hard = k.surfaces.filter((s) => PRINTED.has(s.kind));
  const body = { x: k.b.x + k.body.x + 0.5, y: k.b.y + k.body.y + 0.5 };
  const put = (view: string, pid: number | null, look: Latent['look'] = 'whorl', zi = -1, worn = false, tight = 1) => {
    const zs = TOUCH[view];
    const fw = FINGER_PX[view] ?? 4;
    for (let tries = 0; tries < 40 / tight; tries++) {
      const z = zi >= 0 ? zi : rng.int(0, zs.length - 1);
      const t = zs[z];
      const xs = t.poly.map((p) => p[0]), ys = t.poly.map((p) => p[1]);
      const x = Math.round(Math.min(...xs) + rng.next() * (Math.max(...xs) - Math.min(...xs)));
      const y = Math.round(Math.min(...ys) + rng.next() * (Math.max(...ys) - Math.min(...ys)));
      // Well on the thing, so the outline only trims an edge of the print, never boxes it in.
      const m = Math.min(fw / 2, (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) - 1) / 2);
      if (![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([dx, dy]) => inPoly(t.poly, x + dx, y + dy))) continue;
      // Prints on one thing keep apart, so each can be found and read on its own.
      if (out.some((l) => l.view === view && Math.hypot(l.x - x, l.y - y) < (fw * 1.8 + 2) * tight)) continue;
      // Along a lever, across an edge, any way on a knob; tip this way or that.
      const along = t.a === null ? rng.next() * 360 : t.a + (rng.next() - 0.5) * 40 + (rng.next() < 0.5 ? 0 : 180);
      const sprite = look === 'glove' ? 'glove' : rng.pick(fingersOf(pid ?? 0));
      out.push({
        view, zi: z, x, y, rot: ((along - 90) * Math.PI) / 180, sq: t.sq, fw, sprite,
        cutA: rng.next() * Math.PI * 2, cut: worn ? 0.35 + rng.next() * 0.25 : rng.next() < 0.6 ? 0.15 + rng.next() * 0.45 : 0,
        where: t.word, pid, look, lifted: false, label: '', prog: 0,
      });
      return;
    }
  };
  // Her own, on most of what she used, a few times over.
  const came = k.secrets?.find((s) => s.kind === 'visited'), after = k.secrets?.find((s) => s.kind === 'found');
  // A handle has room for two or three hands: hers goes on it last where others matter more (`tight`: closer together).
  if (!came && !after) put('door', V, 'whorl', 0);
  for (const s of hard) if (rng.next() < 0.9) for (let n = rng.int(1, 2); n > 0; n--) put(s.kind, V);

  // His: the door he came through, the cup he was given, and whatever stood within reach of where it happened.
  const nearBody = hard.slice().sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y))[0];
  const byBody = nearBody && Math.hypot(nearBody.x - body.x, nearBody.y - body.y) < 4;
  if (k.hand.wiped) {
    // He went over all he remembered touching; one thing in two cases he forgot.
    if (byBody && (k.hand.clean === undefined ? rng.next() < 0.5 : !k.hand.clean)) put(nearBody.kind, K);
  } else if (k.hand.gloves || (k.stranger && (k.hand.clean ?? rng.next() < 0.5))) {
    put('door', null, 'glove', 0);
    if (byBody) put(nearBody.kind, null, 'glove');
  } else {
    put('door', K, 'whorl', 0, false, came || after ? 0.6 : 1);
    if (cups) put('cups', K);
    if (byBody && rng.next() < 0.6) put(nearBody.kind, K);
  }

  // Whoever was here another day and will not own to it; or came in after, and held on to the door.
  if (after) put('door', after.p.id, 'whorl', 0, false, 0.6);
  if (came) {
    put('door', came.p.id, 'whorl', 0, false, 0.6);
    for (const s of rng.shuffle(hard.filter((s) => GUEST.includes(s.kind))).slice(0, rng.int(1, 2))) put(s.kind, came.p.id);
  }
  if (came || after) put('door', V, 'whorl', 0);
  // Someone else who had a reason to come round, on another day.
  if (!k.stranger) {
    const guest = came ? null : rng.shuffle(k.suspects.filter((s) => !s.killer && VISITS.has(s.motive)))[0];
    if (guest && rng.next() < 0.75) {
      put('door', guest.p.id, 'whorl', 0);
      for (const s of rng.shuffle(hard.filter((s) => GUEST.includes(s.kind))).slice(0, rng.int(1, 2))) put(s.kind, guest.p.id);
    }
  }

  // Older prints, half worn away: hers from other days, or someone's from long ago whom nothing names.
  for (const s of rng.shuffle(hard).slice(0, 3)) put(s.kind, rng.next() < 0.55 ? V : -1 - rng.int(0, 1), 'whorl', -1, true);
  return out;
}

import { describe, expect, it } from 'vitest';
import type { CaseUI as UI, Answer } from '../../../src/city/caseui';
import type { City, Person } from '../../../src/city/gen';
import type { SecretKind } from '../../../src/city/secret';
import type { Note } from '../../../src/city/case';

(globalThis as { location?: unknown }).location ??= { search: '' };
// Just enough of a page for the windows' modules.
const any: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : any), set: () => true, apply: () => any, construct: () => any as object });
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener: () => {}, document: any, Image: any, getComputedStyle: any, Path2D: any, ResizeObserver: any, matchMedia: any, window: { setTimeout: (f: () => void) => f(), addEventListener: () => {} }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
const { GEN, buildCity, setWorld, world } = await import('../../../src/city/world');
const { dealCase } = await import('../../../src/city/case');
const { CaseUI } = await import('../../../src/city/caseui');
const { learnField } = await import('../../../src/city/dossier');
const { against, answer, breaks, caughtLine, kindIn, newAsk, word } = await import('../../../src/city/grill');
const { realize } = await import('../../../src/city/move');
const { onTape } = await import('../../../src/city/tape/passes');

type Q = { key: string; text: string; short?: string; ask: () => Answer };
/** The parts of it a player's hands reach. */
type Open = Omit<UI, 'k' | 'identified'> & { k: UI['k']; questions(p: Person): Q[]; aboutQ(p: Person, s: Person): Answer; askQ(p: Person, key: string, text: string, fn: () => Answer): void; latents(): { pid: number | null; lifted: boolean }[]; roll(p: Person): string; read(ev: { key: string; title: string; text: string; tags: [] }): void; identified: boolean };
/** Prints the talks, to be read through: TALK=1. */
const TALK = !!(globalThis as { process?: { env: Record<string, string> } }).process?.env.TALK;
const NAMED = /undefined|null|NaN|\[object/;

function open(city: City, k: NonNullable<ReturnType<typeof dealCase>>): Open {
  const ui = new CaseUI({ city, now: () => k.call + 7200, advance: () => {}, det: { x: 0, y: 0, b: -1, f: 0, half: false }, say: () => {} }, k) as unknown as Open;
  // Neither the board nor the box is looked at here.
  Object.assign(ui, { renderBoard: () => {}, talkMenu: () => {}, speakerOf: () => ({ name: '' }) });
  k.clues.find((c) => c.kind === 'body')!.seen = true;
  // He has told Harris already that it was a murder.
  if (k.staged) (ui as unknown as UI).ruling.ruled = 'murder';
  ui.identified = true;
  // Found in the park: by now he knows where she lived.
  if (k.moved) (ui as unknown as UI).trace.known = true;
  ui.known.add(k.victim.id);
  return ui;
}
const meet = (ui: Open, p: Person) => { ui.meet(p); learnField(world(), p.id, 'name', { text: p.name, src: 'сам', n: ui.k.n }); };
const find = (ui: Open, p: Person, key: string) => ui.questions(p).find((q) => q.key.startsWith(key));
function put(ui: Open, p: Person, key: string): Note {
  const q = find(ui, p, key)!;
  expect(q, `${p.name}: ${key} among ${ui.questions(p).map((x) => x.key)}`).toBeTruthy();
  const n = ui.notes.length;
  ui.askQ(p, q.key, q.text, q.ask);
  const got = ui.notes.slice(n).find((x) => x.key.startsWith('talk:'))!;
  expect(got, `${p.name}: ${key} gave no note`).toBeTruthy();
  expect(`${q.text} ${q.short ?? ''} ${got.text}`, key).not.toMatch(NAMED);
  if (TALK) console.log(`${p.name}, ${got.src}: ${got.text}`);
  return got;
}
function about(ui: Open, p: Person, s: Person) { ui.askQ(p, `about:${s.id}`, `${s.name} — что можете сказать?`, () => ui.aboutQ(p, s)); return ui.notes.filter((n) => n.key.startsWith(`talk:${p.id}:about:${s.id}`)).pop()!; }
/** Taken off the recordings and written down, as in the viewer. */
function film(ui: Open, p: Person, t: number, cam: string) {
  ui.tapes.town = true;
  const i = ui.tapes.eyes.findIndex((e) => e.name === cam), key = `${p.id}`, had = ui.tapes.subs.get(key);
  if (had) had.hits.push({ cam: i, t }); else ui.tapes.subs.set(key, { key, p, face: true, hits: [{ cam: i, t }], state: 'note' });
  ui.tapes.passed(i);
  ui.tapes.settle();
}

/** Cases of these cities; every secret goes from the lie to the word that bears it out. */
export function liesIn(from: number, to: number) {
  describe(`lies and what breaks them, cities ${from}–${to}`, () => {
    const met = new Set<SecretKind>();
    for (let seed = from; seed <= to; seed++) it(`city ${seed}`, { timeout: 90_000 }, () => {
      const city = buildCity({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] } as never, seed % 4 ? 0 : 30);
      for (let n = 1; n <= 4; n++) {
        const was = city.people.map((q) => [q.stays, q.segs, q.links] as const);
        const k = dealCase(city, n)!;
        setWorld({ gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] });
        for (const s of k.secrets!) { met.add(s.kind); innocent(city, k, s, `${seed}/${n} ${s.kind} ${s.p.name}`); }
        if (k.killer !== k.victim) killer(city, k, `${seed}/${n}`);
        city.people.forEach((q, i) => { [q.stays, q.segs, q.links] = was[i]; });
      }
    });
    it('most of the six are met', () => expect(met.size).toBeGreaterThanOrEqual(4));
  });
}

function innocent(city: City, k: Open['k'], s: NonNullable<Open['k']['secrets']>[number], say: string) {
  if (TALK) console.log(`\n=== ${say}`);
  const ui = open(city, k), { p } = s, P = city.people, goer = s.theirs ? s.other! : p;
  for (const q of [p, ...(s.other ? [s.other] : []), ...(s.theirs ? [s.theirs.with] : [])]) meet(ui, q);
  const first = put(ui, p, 'where:').text;
  const other = goer !== p ? put(ui, goer, 'where:').text : '';
  put(ui, p, 'last');
  // Nothing in hand: nothing to ask with.
  expect(ui.truth.asks(p).map((q) => q.key), say).toEqual([]);
  const vouched = put(ui, p, 'alibi:');
  if (s.kind === 'affair') expect(vouched.who, say).not.toContain(s.other!.id);
  let done: Note | null = null;

  if (s.kind === 'visited') {
    const near = P[s.proofs.find((x) => x.saw)!.who!];
    meet(ui, near);
    expect(put(ui, near, 'saw').text, say).toContain(s.proofs.find((x) => x.saw)!.text);
    expect(find(ui, p, 'like:'), say).toBeTruthy();
    const c = ui.askCtx(p);
    ui.read({ key: `phone:${s.message!.text}`, title: 'Телефон', text: s.message!.text, tags: [] });
    expect(breaks(ui.notes.at(-1)!, c), say).toContain('flat');
    expect(word(c, 'flat').say, say).toBe(s.lie);
    done = put(ui, p, 'letter');
  } else if (s.kind === 'police') {
    expect(put(ui, p, 'dna').text, say).toContain(s.lie);
    expect(ui.grounds(p), say).toContain('отказ сдать образец');
    expect(put(ui, p, 'why').text, say).toMatch(/» — .{10}/);
    done = put(ui, p, 'base');
    // It is no ground any more, and he gives the sample.
    expect(ui.grounds(p), say).not.toContain('отказ сдать образец');
    expect(put(ui, p, 'dna').text, say).toContain('Берите');
    expect(ui.sampleOf(p), say).toBeTruthy();
  } else {
    // Off a camera, or, where there is none, by a neighbour's word.
    const cam = s.proofs.find((x) => x.seen?.p === goer.id && x.seen.face)?.seen;
    if (s.kind === 'covers') { const lied = about(ui, p, goer); expect(lied.text, say).toContain(s.lie); if (!abroad(city, goer, s.theirs!.claim, k.call + 7200)) expect(lied.text, `${say}: where she is now`).not.toMatch(/подработк|в баре|на складе|в прачечной/); expect(lied.of, say).toMatchObject({ p: goer.id, clash: false }); }
    if (cam) film(ui, goer, cam.t, cam.cam);
    else { const w = s.proofs.find((x) => x.saw)!, q = P[w.who!]; meet(ui, q); expect(put(ui, q, 'saw').text, say).toContain(w.text); }
    const key = cam ? 'shot:' : 'like:';
    if (goer === p) {
      expect(breaks(ui.notes.at(-1)!, ui.askCtx(p)), `${say} ${JSON.stringify([ui.notes.at(-1), cam])}`).toContain('where');
      table(ui, p, say);
      done = put(ui, p, key);
      // The cold give up no more than is proven.
      if (find(ui, p, 'press')) done = put(ui, p, 'press');
    } else if (s.kind === 'covers') {
      if (cam) done = put(ui, p, 'kin:');
      // The one covered for is told on now.
      const own = put(ui, goer, cam ? 'word:' : key);
      if (find(ui, goer, 'press')) put(ui, goer, 'press');
      if (!cam) done = put(ui, p, 'kin:');
      expect(own.text, say).not.toBe(other);
    } else {
      put(ui, goer, key);
      if (find(ui, goer, 'press')) put(ui, goer, 'press');
      done = put(ui, p, 'word:');
    }
  }
  // It is the secret, not the killing; and he is asked anew, and tells the evening as it was.
  const key = s.truth.replace(/^(Хорошо|Ладно)\. /, '').slice(0, 25);
  expect(done!.text, say).toContain(key);
  expect(done!.text, say).toMatch(/Проверить: /);
  expect(ui.truth.stays(p), say).toBeUndefined();
  if (s.trip) expect(put(ui, p, 'where:').text, say).not.toBe(first);
  if (goer !== p) { expect(ui.truth.stays(goer), say).toBeUndefined(); expect(put(ui, goer, 'where:').text, say).not.toBe(other); }
  // Whoever he was with says the same.
  const w = s.theirs ? s.theirs.with : s.kind === 'affair' || s.kind === 'side' ? s.other! : null;
  if (w && w !== p) { const x = s.proofs.find((q) => q.by === 'word' && !q.saw && q.who === w.id)!; (ui.truth as unknown as { alone: () => boolean }).alone = () => true; expect(about(ui, w, goer).text, say).toContain(x.text); }
  // Kept in a save.
  const again = open(city, k);
  again.truth.load(JSON.parse(JSON.stringify(ui.truth.save())));
  expect(again.truth.stays(p), say).toBeUndefined();
}

/** Out at that time by the evening he tells, with nothing to hide in it: that is said as it is. */
const abroad = (city: City, p: Person, claim: Person['stays'], t: number) => realize(city, { ...p, stays: claim, segs: null }).some((g) => g.k === 'stay' && g.t0 <= t && t < g.t1 && !(g.place.k === 'in' && g.place.unit === p.home));
/** By the evening he tells he was in at that time. */
const stayed = (city: City, k: Open['k'], t: number) => { const segs = realize(city, { ...k.killer, stays: k.claim, segs: null }); return [t - 60, t, t + 60].every((x) => segs.some((g) => g.t0 <= x && x < g.t1 && (g.k === 'iwalk' || (g.k === 'stay' && g.place.k === 'in')))); };
/** The same across the table: his word on record, and the note laid against it. */
function table(ui: Open, p: Person, say: string) {
  const saved = JSON.stringify(ui.truth.save()), c = ui.askCtx(p), s = newAsk(kindIn(ui.k, p)), n = ui.notes.at(-1)!;
  answer(s, 'where');
  expect(against(s, n, 'where', c), say).toBe(true);
  expect(caughtLine(c, 'where', kindIn(ui.k, p)), say).not.toMatch(NAMED);
  expect(ui.truth.caught(p, 'where').check, say).toBeTruthy();
  expect(ui.truth.stays(p), say).toBeUndefined();
  // The rest of it goes on from the street.
  ui.truth.load(JSON.parse(saved));
}
/** His fingers on her things, lifted and known for his. */
function fingers(ui: Open, p: Person): boolean {
  const mine = ui.latents().filter((l) => l.pid === p.id);
  for (const l of mine) l.lifted = true;
  ui.roll(p);
  return mine.length > 0;
}

function killer(city: City, k: Open['k'], say: string) {
  if (TALK) console.log(`\n=== ${say} KILLER`);
  const ui = open(city, k), K = k.killer;
  meet(ui, K);
  // Whoever refuses is asked why, the killer like the rest.
  for (const q of k.suspects.map((x) => x.p).concat(K)) { meet(ui, q); if (ui.sampleOf(q) || ui.refused.has(q.id)) continue; put(ui, q, 'dna'); expect(!!find(ui, q, 'why'), say).toBe(ui.refused.has(q.id)); if (ui.refused.has(q.id)) put(ui, q, 'why'); }
  const lie = put(ui, K, 'where:').text;
  const hit = onTape(city, ui.tapes.eyes, K, k.dep, Math.min(k.back, k.call + 1200)).find((x) => x.face && stayed(city, k, x.t));
  if (!hit) return;
  film(ui, K, hit.t, hit.eye.name);
  let got = put(ui, K, 'shot:');
  if (find(ui, K, 'press')) got = put(ui, K, 'press');
  // Another evening now, and nobody in it to ask.
  expect(got.text, say).not.toMatch(/Проверить/);
  expect(got.who ?? [], say).toEqual([]);
  const now = put(ui, K, 'where:').text;
  expect(now, say).not.toBe(lie);
  expect(now, say).toMatch(/прош[её]л|прошлась|пройтись|улиц/);
  // The dead one's prints of him, if they know each other: another day, and which he does not say.
  if (k.stranger) { expect(find(ui, K, 'last'), say).toBeUndefined(); return; }
  put(ui, K, 'last');
  if (fingers(ui, K)) {
    expect(put(ui, K, 'prints:').text, say).toMatch(/на днях/);
    expect(put(ui, K, 'last').text, say).toMatch(/на днях/);
  }
  // Another who had a reason, with nothing to hide, is asked the same.
  const plain = k.suspects.map((x) => x.p).find((q) => q !== K && !k.secrets!.some((x) => x.p === q || x.other === q) && ui.latents().some((l) => l.pid === q.id));
  if (plain) { meet(ui, plain); put(ui, plain, 'last'); fingers(ui, plain); expect(put(ui, plain, 'prints:').text, say).toMatch(/на той неделе/); }
}

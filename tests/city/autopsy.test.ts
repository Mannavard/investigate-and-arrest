import { expect, it } from 'vitest';
import type { Clue, Note } from '../../src/city/case';
import type { CaseUI, Host } from '../../src/city/caseui';
import type { Dialogue, Page } from '../../src/city/dialogue';

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
const { generateCity } = await import('../../src/city/gen');
const { evening, makeCase } = await import('../../src/city/case');
const { Autopsy } = await import('../../src/city/autopsy');

const cases = [1, 3, 7, 11].flatMap((seed) => (['known', 'stranger'] as const).flatMap((kind) => { const city = generateCity(seed), k = makeCase(city, 1, kind); return k ? [{ city, k, name: `${seed} ${kind}` }] : []; }));

/** The case about her, with only what she asks of it. */
function world({ city, k }: (typeof cases)[number]) {
  k.clues = k.clues.filter((c) => c.kind !== 'nails');
  for (const c of k.clues) c.seen = false;
  const o = { t: k.call + 1200, pages: [] as Page[], choice: [] as { run: () => void }[], rung: [] as string[], lab: [] as Clue[], notes: [] as Note[] };
  const body = k.clues.find((c) => c.kind === 'body')!, h = { city, now: () => o.t, advance: (s: number) => { o.t += s; }, det: { b: -1, f: 0, x: 0, y: 0 } };
  const pages = (_: Clue, hour = true) => { body.seen = true; return [{ who: null, text: hour ? 'rough' : 'body' }]; };
  const ui = {
    k, h, police: city.buildings.find((b) => b.kind === 'police')!, medic: { name: 'medic' }, dispatcher: { name: 'disp' }, notes: o.notes,
    forensics: { cleared: false, laid: false, out: false }, ring: (_: unknown, t: string) => o.rung.push(t), renderBoard() {}, bodyPages: pages,
    examine: (c: Clue) => { o.pages = pages(c) as Page[]; }, toLab: (l: Clue[]) => { for (const c of l) c.sent = true; o.lab.push(...l); },
    truth: { stays: (p: unknown) => (p === k.killer ? k.claim : undefined) },
    note: (kind: string, src: string, text: string, tags: unknown[], key: string) => o.notes.push({ kind, src, text, tags, key, t: o.t, id: o.notes.length + 1 } as unknown as Note),
  };
  const dlg = { show: (p: Page[]) => { o.pages = p; }, choose: (who: unknown, text: string, list: { run: () => void }[]) => { o.pages = [{ who, text }] as Page[]; o.choice = list; }, close() {} } as unknown as Dialogue;
  const make = () => new Autopsy(ui as unknown as CaseUI, dlg, h as unknown as Host);
  return { o, ui, body, make, A: make() };
}
const said = (o: { pages: Page[] }) => o.pages.map((p) => p.text).join(' ');

it('the rough hours hold the exact ones, both hold the death, and the rough are much wider', () => {
  expect(cases.length).toBeGreaterThan(6);
  for (const { k, name } of cases) {
    const [r0, r1] = k.rough, [w0, w1] = k.win;
    expect(r0 <= w0 && w0 <= k.tk && k.tk <= w1 && w1 <= r1, name).toBe(true);
    expect(w1, name).toBeLessThanOrEqual(k.call);
    expect(r1 - r0, name).toBeGreaterThan(1.5 * (w1 - w0));
  }
});

it('never at the scene, nothing while she works, all of it once he comes to her', () => {
  for (const c of cases) {
    const { o, ui, body, A } = world(c);
    expect(A.at!.b, c.name).toBe(ui.police.id);
    A.talk();
    expect([o.pages.length, A.told, body.seen], 'nobody on her table yet').toEqual([1, null, false]);
    body.seen = true;
    ui.forensics.cleared = true;
    o.t += 1200;
    A.begin(o.t);
    expect(A.at!.b).toBe(ui.police.id);
    A.tick(); A.talk();
    expect([A.told, o.rung.length, o.lab.length, o.notes.length]).toEqual([null, 0, 0, 0]);
    o.choice[0].run();
    expect(o.t, 'waited by her table').toBeGreaterThanOrEqual(A.ready!);
    A.tick(); A.tick();
    expect(o.rung.length).toBe(1);
    expect(A.told, 'not over the radio').toBe(null);
    A.talk();
    expect(A.told).toBe(o.t);
    expect(o.lab.map((x) => x.kind)).toEqual(['nails']);
    expect(o.notes.map((n) => n.key)).toEqual(['autopsy', 'nails']);
    expect(said(o)).not.toMatch(/undefined|null|NaN/);
    A.talk();
    expect(o.lab.length, 'once only').toBe(1);
    expect(body.seen).toBe(true);
  }
});

it('a body he never looked at: she tells of it too', () => {
  const { o, ui, body, A } = world(cases[0]);
  ui.forensics.cleared = true;
  A.begin(o.t); o.t += 4000;
  A.talk();
  expect(body.seen).toBe(true);
  expect(o.pages[0].text).toBe('body');
  expect(A.told).not.toBe(null);
});

it('an alibi for the rough hours is asked for anew only where his own words leave the exact ones open', () => {
  let open = 0, holds = 0;
  for (const c of cases) {
    const { o, ui, A } = world(c), { k, city } = c;
    for (const p of new Set([...k.suspects.map((s) => s.p), k.caller, ...[...k.heard.keys()].map((id) => city.people[id])])) {
      const key = `talk:${p.id}:where:${k.rough[0]}:9`;
      o.notes.push({ kind: 'talk', key, t: o.t, text: '', src: p.name, tags: [], id: 1 } as unknown as Note);
      A.told = null;
      expect(A.alibi(p).stale).toBe(false);
      A.told = o.t + 1;
      const one = evening(city, p, ...k.win, p === k.killer ? k.claim : undefined).length === 1, r = A.alibi(p);
      expect(r.stale, `${c.name}: ${p.name}`).toBe(!one);
      if (one) holds++; else open++;
      ui.notes.push({ ...o.notes[o.notes.length - 1], key: `talk:${p.id}:where:x:9`, t: o.t + 2 } as Note);
      expect(A.alibi(p).stale, 'asked again').toBe(false);
    }
  }
  console.info(`alibis: ${holds} hold, ${open} open`);
  expect(holds).toBeGreaterThan(0);
  expect(open).toBeGreaterThan(0);
});

it('saves: hers go on; from before her work at the station what he has heard he keeps', () => {
  const { o, ui, body, make, A } = world(cases[0]);
  A.begin(o.t);
  const B = make();
  B.load(JSON.parse(JSON.stringify(A.save())));
  expect(B.ready).toBe(A.ready);
  body.seen = true;
  const early = make();
  early.load(undefined);
  expect([early.told, early.ready]).toEqual([0, null]);
  Object.assign(ui.forensics, { cleared: true, out: true });
  const riding = make();
  riding.load(undefined);
  expect(riding.ready, 'she comes with the van').toBe(null);
  ui.forensics.out = false;
  const gone = make();
  gone.load(undefined);
  expect(gone.at!.b).toBe(ui.police.id);
  expect(gone.waits).toBe(false);
  body.seen = false;
  const unseen = make();
  unseen.load(undefined);
  expect([unseen.told, unseen.ready]).toEqual([null, o.t + 3600]);
});

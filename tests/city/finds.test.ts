import { expect, test } from 'vitest';
import { town } from './deck/check';

// Just enough of a page for the windows' modules.
const any: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : any), set: () => true, apply: () => any, construct: () => any as object });
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener: () => {}, document: any, Image: any, getComputedStyle: any, Path2D: any, ResizeObserver: any, matchMedia: any, window: { setTimeout: () => 0, clearTimeout: () => {}, addEventListener: () => {} } });
const { dealCase } = await import('../../src/city/case');
const { hideIn } = await import('../../src/city/hide');
const { homeSpots } = await import('../../src/city/home');
const { CaseUI } = await import('../../src/city/caseui');

type K = NonNullable<ReturnType<typeof dealCase>>;
type City = ReturnType<typeof town>;
/** What a find was made to mean, in the words of before. */
const MEANS = /был гость|гостя не звали|Гость пришёл|вымыл за собой|из этой же квартиры|только ценное|забрали сегодня|стояли двое|стреляли отсюда|бежали|ушла мимо|такого размера в прихожей|гильз[аы] с места|Стирали одну|Недавно стирали|Мыли одно|до следующего раза|Чуж(ое|ая)|По базе здесь/;
const KINDS = ['weapon', 'cups', 'washed', 'print', 'print2', 'casing', 'torn', 'block', 'mess', 'dust', 'glass'];

function told(city: City, k: K, deck?: number) {
  const kk = { ...k, deck }, self = { k: kk, h: { city } }, of = (CaseUI.prototype as unknown as { evidenceOf(c: unknown): { text: string } }).evidenceOf;
  const out = kk.clues.filter((c) => KINDS.includes(c.kind)).map((c) => of.call(self, c).text);
  for (const s of k.suspects) {
    if (s.p.home === null) continue;
    const sp = homeSpots(city, s.p.home, k.victim, deck === 11);
    hideIn(kk, city, s.p.home, sp, [k.killer]);
    out.push(...sp.flatMap((x) => x.items.map((i) => i.ev?.text ?? '')));
  }
  return out;
}

test('what is found is told as it looks; a case begun before goes on in its own words', () => {
  let was = 0, seen = 0;
  for (const [seed, n, frame] of [[5, 1], [7, 3], [11, 4], [42, 6], [7, 2, 'robbery'], [11, 5, 'gang'], [7, 4, 'moved'], [11, 3, 'staged']] as [number, number, string?][]) {
    const city = town(seed), k = dealCase(city, n, { frame });
    if (!k) continue;
    const now = told(city, k), then = told(city, k, 11);
    seen += now.length;
    for (const t of now) { expect(t).not.toMatch(MEANS); expect(t).not.toMatch(/undefined|\s\s|\.\./); }
    // The same finds in the same places, only the words differ.
    expect(then.length).toBe(now.length);
    was += then.filter((t) => MEANS.test(t)).length;
  }
  expect(seen).toBeGreaterThan(40);
  expect(was).toBeGreaterThan(6);
});

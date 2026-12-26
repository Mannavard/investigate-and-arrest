import { expect, test, vi } from 'vitest';

// Pictures, painted as they load: of no use here.
vi.mock('../../src/city/closeup', () => ({ paperEl: () => null }));
vi.mock('../../src/city/wall', () => ({}));
vi.mock('../../src/city/paper', () => ({ artUrl: () => '', PHOTO: {}, POL: 1, POLAROID: {} }));
vi.mock('../../src/city/quests', () => ({}));

// The town reads its options from the address bar.
(globalThis as { location?: unknown }).location ??= { search: '' };
// The questions live beside the board, whose plates measure the window as they load.
const nothing = () => {};
Object.assign(globalThis, { Image: class {}, innerHeight: 1080, innerWidth: 1920, addEventListener: nothing, document: { documentElement: { style: { setProperty: nothing } } } });
const { generateCity } = await import('../../src/city/gen');
const { makeCase } = await import('../../src/city/case');
const { adviceOf } = await import('../../src/city/advice');
const { currentQ, questions } = await import('../../src/city/board');
type UI = Parameters<typeof adviceOf>[0];

const city = generateCity(11), k = makeCase(city, 1)!;
// The places to search are laid out by the game as it opens the case.
k.clues.push({ ...k.clues[0], kind: 'spot', seen: false, taken: false, sent: false, takeable: false });
/** The case as the advice sees it: only what the detective has. */
const at = (over: Partial<UI> = {}) => ({
  k, h: { city, now: () => k.call }, notes: [], signs: { sex: null, tall: null, tone: null, colour: null, wear: null }, focusQ: null, arrested: null, closed: false,
  identified: false, known: new Set<number>(), warrants: new Set<number>(), searched: new Set<number>(), refused: new Set<number>(), charge: {}, labReady: () => null,
  forensics: { sceneDue: true, atScene: null, cleared: false, waiting: [] },
  win: k.rough, autopsy: { ready: null, told: null, waits: false, alibi: () => ({ note: null, stale: false, covers: false }) },
  ending: { asked: () => null, hint: () => '', trial: null, done: null }, police: city.buildings[0], freed: new Set<number>(), takedown: { state: '', ripe: [], busy: false, due: null }, ...over,
}) as unknown as UI;
const see = (...kinds: string[]) => k.clues.forEach((c) => { c.seen = kinds.includes(c.kind); });
const patrol = { key: 'patrol', kind: 'talk', tags: [], text: '', src: '', id: 1 } as unknown as UI['notes'][number];

test('the advice goes by what has been done: the patrolman, the body, the door, the name, the papers', () => {
  see();
  expect(adviceOf(at()).id).toBe('patrol');
  expect(adviceOf(at({ notes: [patrol] })).id).toBe('body');
  see('body');
  expect(adviceOf(at({ notes: [patrol] })).id).toBe('door');
  see('body', 'door');
  expect(adviceOf(at({ notes: [patrol] })).id).toBe('name');
  expect(adviceOf(at({ notes: [patrol], identified: true })).id).toBe('motive');
});

test('the autopsy: while she works it is no task of the hour, once she waits it comes first', () => {
  see('body', 'door');
  const her = (over: object) => at({ notes: [patrol], autopsy: { ready: k.call + 7200, told: null, waits: false, alibi: () => ({ note: null, stale: false }), ...over } } as unknown as Partial<UI>);
  expect(questions(her({})).map((q) => q.id)).toContain('autopsy');
  expect(currentQ(her({}))!.id).not.toBe('autopsy');
  expect(currentQ(her({ waits: true }))!.id).toBe('autopsy');
  expect(adviceOf(her({ waits: true })).way).toBe('medic');
  // Heard: on with what was open before it.
  expect(currentQ(her({ told: k.call + 7300 }))!.id).toBe(currentQ(her({}))!.id);
  see();
  expect(adviceOf(at({ notes: [patrol], forensics: { sceneDue: false, atScene: null, cleared: true, waiting: [] } } as unknown as Partial<UI>)).way).toBe('medic');
});

test('who called is not named before the patrolman has said it', () => {
  see('body', 'door');
  const heard = (notes: UI['notes']) => adviceOf(at({ notes, focusQ: 'heard' }));
  expect(heard([]).steps.join(' ')).not.toContain(k.caller.name);
  expect(heard([patrol]).steps[2]).toContain(k.caller.name);
});

test('on every question there is a word, and he never names the killer unasked', () => {
  see('body', 'door');
  for (const q of questions(at({ notes: [patrol] }))) {
    const a = adviceOf(at({ notes: [patrol], focusQ: q.id }));
    expect(a.steps.length, q.id).toBeGreaterThan(0);
    if (k.killer !== k.caller) expect(a.steps.join(' '), q.id).not.toContain(k.killer.name);
  }
});

test('in the first case the partner comes first, and only then the rest', () => {
  see();
  const ids = (mentor: object) => questions(at({ mentor } as Partial<UI>)).map((q) => q.id);
  expect(ids({ waits: true, stage: 'door' })).toEqual(['gus']);
  expect(ids({ waits: false, stage: 'with' }).slice(0, 2)).toEqual(['gus', 'what']);
  // Begun without him: the work is in sight all the same.
  see('body');
  expect(ids({ waits: true, stage: 'door' })).toContain('door');
});

test('enough to take someone in: whom to send is what he speaks of', () => {
  see('body', 'door');
  const ripe = { state: '', ripe: [k.killer], busy: false, due: null } as unknown as UI['takedown'];
  const ui = at({ notes: [patrol], identified: true, focusQ: 'who', takedown: ripe } as Partial<UI>);
  const a = adviceOf(ui);
  if (currentQ(ui)?.id === 'who') { expect(a.id).toBe('take'); expect(a.steps.join(' ')).not.toContain(k.killer.name); }
  else throw new Error(`the question is ${currentQ(ui)?.id}`);
});

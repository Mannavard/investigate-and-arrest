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
/** The recordings: none asked for yet. */
const footage = (over: object = {}) => ({ town: false, noted: [], followed: null, leads: [], houseOf: () => null, named: () => false, ...over }) as unknown as UI['tapes'];
/** The case as the advice sees it: only what the detective has. */
const at = (over: Partial<UI> = {}) => ({
  k, h: { city, now: () => k.call }, notes: [], tapes: footage(), expert: { waits: false }, signs: { sex: null, tall: null, tone: null, colour: null, wear: null }, focusQ: null, arrested: null, closed: false,
  identified: false, known: new Set<number>(), warrants: new Set<number>(), searched: new Set<number>(), refused: new Set<number>(), charge: {}, labReady: () => null,
  forensics: { sceneDue: true, atScene: null, cleared: false, waiting: [] },
  win: k.rough, autopsy: { ready: null, told: null, waits: false, alibi: () => ({ note: null, stale: false, covers: false }) },
  ruling: { open: false, quiet: false, wanted: false, suicide: false }, ending: { asked: () => null, hint: () => '', trial: null, done: null }, police: city.buildings[0], freed: new Set<number>(), takedown: { state: '', ripe: [], busy: false, due: null }, ...over,
}) as unknown as UI;
const see = (...kinds: string[]) => k.clues.forEach((c) => { c.seen = kinds.includes(c.kind); });
const patrol = { key: 'patrol', kind: 'talk', tags: [], text: '', src: '', id: 1 } as unknown as UI['notes'][number];

/** Called, on their way. */
const gone = { sceneDue: false, atScene: 'drive', cleared: false, waiting: [] } as unknown as UI['forensics'];
const print = { ...patrol, key: 'fp:0', id: 2 } as UI['notes'][number];
const motive = { ...patrol, key: 'paper', kind: 'paper', id: 3, tags: [{ cat: 'motive', about: k.suspects[0].p.id }] } as unknown as UI['notes'][number];

test('the scene is gone over step by step, and only then the technicians are called and the neighbours asked', () => {
  const steps: string[] = [], on = (over: Partial<UI>) => { const ui = at(over), id = currentQ(ui)!.id; steps.push(id); if (id !== 'who') expect(adviceOf(ui).id.split(':')[0], 'the advice is of the same').toBe(id === 'what' ? 'body' : id); };
  see();
  on({});
  expect(questions(at()).map((q) => q.id)).toEqual(['patrol']);
  on({ notes: [patrol] });
  see('body'); on({ notes: [patrol] });
  on({ notes: [patrol], identified: true });
  see('body', 'weapon'); on({ notes: [patrol], identified: true });
  see('body', 'weapon', 'cups', 'print'); on({ notes: [patrol], identified: true });
  see('body', 'weapon', 'cups', 'print', 'door'); on({ notes: [patrol], identified: true });
  on({ notes: [patrol, print], identified: true });
  const done = { notes: [patrol, print, motive], identified: true };
  on(done);
  expect(questions(at(done)).map((q) => q.id)).not.toContain('heard');
  on({ ...done, forensics: gone });
  const heard = { ...patrol, kind: 'talk', key: `talk:${k.caller.id}:saw:9`, text: '«…» — крик', src: k.caller.name, id: 4 } as UI['notes'][number];
  on({ ...done, forensics: gone, notes: [...done.notes, heard] });
  on({ ...done, forensics: gone, notes: [...done.notes, heard], tapes: footage({ town: true }) });
  // One written down off them; then he is followed, to a door, and it has a name.
  const s = { p: k.killer, face: true, hits: [], state: 'note' }, ui = { ...done, forensics: gone, notes: [...done.notes, heard] } as Partial<UI>, home = city.buildings[city.units[k.killer.home!].b];
  on({ ...ui, tapes: footage({ town: true, noted: [s] }) });
  on({ ...ui, tapes: footage({ town: true, noted: [s], followed: s, leads: [home.id] }) });
  on({ ...ui, tapes: footage({ town: true, noted: [s], followed: s, houseOf: () => home }) });
  on({ ...ui, tapes: footage({ named: () => true, town: true, noted: [s], followed: s, houseOf: () => home }) });
  expect(steps).toEqual(['patrol', 'what', 'name', 'weapon', 'guest', 'door', 'prints', 'motive', 'crew', 'heard', 'cams', 'faces', 'way', 'way', 'house', 'look']);
});

test('a step skipped is come back to; what the technicians are called for is theirs', () => {
  see('body', 'door');
  expect(currentQ(at({ notes: [patrol] }))!.id).toBe('name');
  expect(currentQ(at({ notes: [patrol, motive], identified: true, forensics: gone }))!.id).toBe('heard');
});

test('the experts: nothing to wait for on the list, and once one of them has done he comes first', () => {
  see('body', 'door');
  const her = (over: object, rest: Partial<UI> = {}) => at({ notes: [patrol, motive], identified: true, forensics: gone, autopsy: { ready: k.call + 7200, told: null, waits: false, alibi: () => ({ note: null, stale: false }), ...over }, ...rest } as unknown as Partial<UI>);
  expect(questions(her({})).map((q) => q.id)).not.toContain('autopsy');
  expect(questions(her({})).map((q) => q.id)).not.toContain('lab');
  expect(currentQ(her({ waits: true }))!.id).toBe('autopsy');
  expect(adviceOf(her({ waits: true })).way).toBe('medic');
  expect(adviceOf(her({}, { expert: { waits: true } } as Partial<UI>)).way).toBe('lab');
  // Heard: on with what was open before it.
  expect(currentQ(her({ told: k.call + 7300 }))!.id).toBe(currentQ(her({}))!.id);
  see();
  expect(adviceOf(at({ notes: [patrol], forensics: { sceneDue: false, atScene: null, cleared: true, waiting: [] } } as unknown as Partial<UI>)).way).toBe('medic');
});

test('who called is not named before the patrolman has said it', () => {
  see('body', 'door');
  const heard = (notes: UI['notes']) => adviceOf(at({ notes, forensics: gone, focusQ: 'heard' }));
  expect(heard([]).steps.join(' ')).not.toContain(k.caller.name);
  expect(heard([patrol]).steps[2]).toContain(k.caller.name);
});

test('on every question there is a word, and he never names the killer unasked', () => {
  see('body', 'door');
  for (const forensics of [at().forensics, gone]) for (const q of questions(at({ notes: [patrol], forensics }))) {
    const a = adviceOf(at({ notes: [patrol], forensics, focusQ: q.id }));
    expect(a.steps.length, q.id).toBeGreaterThan(0);
    if (k.killer !== k.caller) expect(a.steps.join(' '), q.id).not.toContain(k.killer.name);
  }
});

test('in the first case the partner comes first, and only then the rest', () => {
  see();
  const ids = (mentor: object) => questions(at({ mentor } as Partial<UI>)).map((q) => q.id);
  expect(ids({ waits: true, stage: 'door' })).toEqual(['gus']);
  expect(ids({ waits: false, stage: 'with' }).slice(0, 2)).toEqual(['gus', 'patrol']);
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

test('the quests say what waits for him, and never where to look or whom to suspect', async () => {
  const { quests, currentQuest } = await import('../../src/city/board'), { taskOf } = await import('../../src/city/tasks');
  const ids = (ui: UI) => quests(ui).filter((q) => q.a === null).map((q) => q.id);
  see();
  expect(ids(at())).toEqual(['patrol']);
  // Over the whole of the scene there is one quest, whatever he has found in it and whatever he has missed.
  see('body');
  expect(ids(at({ notes: [patrol] }))).toEqual(['scene']);
  see('body', 'weapon', 'door');
  expect(ids(at({ notes: [patrol, motive], identified: true }))).toEqual(['scene']);
  // The scene is in good hands: from there on it is his.
  const on = at({ notes: [patrol, print, motive], identified: true, forensics: gone });
  expect(ids(on)).toEqual(['solve']);
  expect(quests(on).find((q) => q.id === 'scene')!.a).not.toBeNull();
  // One with a reason is known to the questions; the quests don't say the name.
  for (const q of quests(on)) { const t = taskOf(on, q); for (const s of k.suspects) expect(`${t.title} ${t.why}`).not.toContain(s.p.name); }
  // Who waits for him comes first.
  const her = at({ notes: [patrol], forensics: gone, autopsy: { ...on.autopsy, waits: true } as UI['autopsy'] });
  expect(currentQuest(her)!.id).toBe('autopsy');
  expect(currentQuest(at({ notes: [patrol], identified: true, forensics: gone, focusQ: 'solve' }))!.id).toBe('solve');
});

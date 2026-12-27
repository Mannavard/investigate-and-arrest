import { expect, it } from 'vitest';
import { town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { Ruling } = await import('../../../src/city/ruling');
type Choice = import('../../../src/city/dialogue').Choice;
type Note = import('../../../src/city/case').Note;

/** As much of the game as the talk with Harris needs. */
function desk(seed = 3) {
  const city = town(seed), k = dealCase(city, 2, { frame: 'staged' })!, notes: Note[] = [];
  const d = { line: '', rows: [] as Choice[], said: [] as string[], murder: 0, closed: 0, page: 0 };
  const ui = { k, notes, closed: false, identified: true, harris: k.caller, renderBoard() {}, ruledMurder() { d.murder++; }, ruledSuicide() { d.closed++; ui.closed = true; return 7; }, showRuled() { d.page++; },
    note(kind: Note['kind'], src: string, text: string, tags: Note['tags'], key: string) { notes.push({ id: notes.length, t: 0, kind, src, text, tags, key, who: [] } as Note); } };
  const dlg = { close() { d.rows = []; }, choose(_: unknown, line: string, rows: Choice[]) { d.line = line; d.rows = rows; }, show(ps: { text: string }[], end?: () => void) { d.rows = []; d.said = ps.map((p) => p.text); end?.(); } };
  const R = new Ruling(ui as never, dlg as never, { now: () => k.call + 3600 } as never);
  const press = (part: string) => { const c = d.rows.find((r) => r.text.toLowerCase().includes(part.toLowerCase())); expect(c, `${part} in ${d.rows.map((r) => r.text)}`).toBeTruthy(); c!.run(); };
  const seen = (key: string, text = key) => ui.note('scene', key, text, [], key);
  return { k, ui, d, R, press, seen };
}

it('Harris is there to be called once the place has been seen', () => {
  const { R, seen } = desk();
  expect(R.open).toBe(true);
  for (const key of ['patrol', 'body']) { seen(key); expect(R.wanted).toBe(false); }
  seen('paper:farewell');
  expect(R.wanted).toBe(true);
});
it('a murder needs two notes that cannot both be; after three misses he sends the detective back, at no cost', () => {
  const { R, d, press, seen } = desk();
  for (const key of ['patrol', 'body', 'paper:farewell', 'door']) seen(key);
  R.ask(); press('убийство');
  for (let i = 0; i < 3; i++) { press('patrol'); press('farewell'); }
  expect(R.open).toBe(true);
  expect(d.said[0]).toContain('Хватит гадать');
  R.ask(); press('убийство'); press('door'); expect(d.rows.some((r) => /door/i.test(r.text))).toBe(false); press('patrol');
  expect(R.ruled).toBe('murder');
  expect(d.murder).toBe(1);
  expect(R.wanted).toBe(false);
});
it('called a suicide, it is closed after one more question, and nothing says it was wrong', () => {
  const { R, d, ui, press, seen } = desk();
  for (const key of ['patrol', 'body', 'paper:farewell']) seen(key);
  ui.identified = false; R.ask(); press('Дело можно закрывать'); expect(d.said[0]).toContain('Без имени'); expect(R.open).toBe(true); ui.identified = true;
  R.ask(); press('Дело можно закрывать'); expect(d.closed).toBe(0); press('Подождите'); expect(R.open).toBe(true);
  R.ask(); press('Дело можно закрывать'); press('Уверен');
  expect([d.closed, d.page, d.murder, ui.closed]).toEqual([1, 1, 0, true]);
  expect([...d.said, ...ui.notes.map((n) => n.text)].join()).not.toMatch(/ошиб|убий/i);
  const B = desk().R; B.load(JSON.parse(JSON.stringify(R.save())));
  expect([B.suicide, B.open, B.done]).toEqual([true, false, R.done]);
});

import { expect, it } from 'vitest';

(globalThis as { location?: unknown }).location ??= { search: '' };
(globalThis as { document?: unknown }).document ??= { documentElement: { style: { setProperty() {} } } };
(globalThis as { addEventListener?: unknown }).addEventListener ??= () => {};
(globalThis as { innerHeight?: number }).innerHeight ??= 768;
const { spanOf } = await import('../../src/city/doorsigns');

it('a floor’s numbers as a span', () => {
  expect(spanOf(['кв. 6', 'кв. 5'])).toBe('5–6');
  expect(spanOf(['кв. 10', 'кв. 9', 'кв. 11'])).toBe('9–11');
  expect(spanOf(['офис 301'])).toBe('301');
  expect(spanOf([''])).toBe('');
});

it('the plate comes up for what he stops at, not for what he goes past', async () => {
  const { Dwell } = await import('../../src/city/doorsigns');
  const after = (s: number, moving: boolean, running: boolean) => { const d = new Dwell(); let up = d.tick(0.05, false, moving, running); for (let t = 0.05; t < s; t += 0.05) up = d.tick(0.05, true, moving, running); return up; };
  expect(after(0.25, false, false)).toBe(true);
  expect(after(0.25, true, false)).toBe(false);
  expect(after(0.6, true, false)).toBe(true);
  expect(after(3, true, true)).toBe(false);
  const d = new Dwell();
  for (let i = 0; i < 10; i++) d.tick(0.05, true, false, false);
  expect(d.tick(0.05, true, true, true)).toBe(true); // up already: it stays
  expect(d.tick(0.05, false, true, false)).toBe(false); // another thing
});

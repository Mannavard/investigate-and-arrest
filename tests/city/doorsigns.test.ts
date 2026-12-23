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

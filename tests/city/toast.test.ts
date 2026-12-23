import { beforeAll, describe, expect, it, vi } from 'vitest';

let spoken: typeof import('../../src/city/toast').spoken, secondsFor: typeof import('../../src/city/toast').secondsFor;
beforeAll(async () => {
  // frame.ts measures the window as it loads.
  vi.stubGlobal('innerHeight', 1080);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { documentElement: { style: { setProperty() {} } } });
  ({ spoken, secondsFor } = await import('../../src/city/toast'));
});

describe('a word in passing', () => {
  it('speech goes under the name, without the quotes', () => {
    expect(spoken('Таксист: «Кленовый бульвар, 3, понял».')).toEqual({ who: 'Таксист', text: 'Кленовый бульвар, 3, понял.', note: '' });
    expect(spoken('Таксист: «Куда едем?»')).toEqual({ who: 'Таксист', text: 'Куда едем?', note: '' });
    expect(spoken('Продавец: «Ключи ваши». Осталось 5 $.')).toEqual({ who: 'Продавец', text: 'Ключи ваши.', note: 'Осталось 5 $.' });
  });
  it('stays as long as it takes to read', () => {
    expect(secondsFor('Тишина.')).toBe(2.4);
    expect(secondsFor('W — газ, S — тормоз и назад, A/D — руль, пробел — ручник. E — выйти.')).toBeGreaterThan(5);
  });
  it('what just happened has no speaker', () => {
    for (const t of ['Заперто.', 'Запись камеры «Почта»: 4 человек.', 'Изъято: нож.', 'Приехали: Кленовый бульвар, 3.'])
      expect(spoken(t)).toEqual({ who: null, text: t, note: '' });
  });
});

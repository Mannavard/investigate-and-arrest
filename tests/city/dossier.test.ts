import { describe, expect, it } from 'vitest';
import { learnField, learnLink, metSelf, tieSaid, workSaid } from '../../src/city/dossier';
import type { World } from '../../src/city/world';

const V = { id: 1, links: [{ to: 2, kind: 'бывшая жена' }] };
const eva = { id: 2, links: [{ to: 1, kind: 'бывший муж' }] };
const line = (text: string) => ({ text, src: 'сама', n: 1 });

describe('what the board may say of someone', () => {
  it('a name in a letter tells neither the tie nor the work', () => {
    const w = {} as World;
    learnField(w, 2, 'name', { text: 'Ева Ковач', src: 'Телефон', n: 1 });
    expect(tieSaid(w, V, eva)).toBeNull();
    expect(workSaid(w, 2)).toBeNull();
  });
  it('a face has a name only once its owner gives it', () => {
    const w = {} as World;
    expect(metSelf(w, 2)).toBe(false);
    learnField(w, 2, 'name', { text: 'Ева Ковач', src: 'Телефон', n: 1 });
    expect(metSelf(w, 2)).toBe(false);
    learnField(w, 2, 'name', line('Ева Ковач'));
    expect(metSelf(w, 2)).toBe(true);
  });
  it('the tie owned up to is told from the victim’s end', () => {
    const w = {} as World;
    learnLink(w, 2, 1, line('бывший муж'));
    expect(tieSaid(w, V, eva)).toBe('бывшая жена');
  });
  it('less than the truth stays what was said', () => {
    const w = {} as World;
    learnLink(w, 2, 1, line('знакомый'));
    expect(tieSaid(w, V, eva)).toBe('жертва — знакомый');
  });
  it('the work without its place and hours', () => {
    const w = {} as World;
    learnField(w, 2, 'work', line('Диспетчер, такси «Город». Смена 09:00–18:00.'));
    expect(workSaid(w, 2)).toBe('диспетчер');
  });
});

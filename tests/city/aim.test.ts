import { describe, expect, it } from 'vitest';
import { choose, clearLine, type Cand } from '../../src/city/aim';

const door = (x: number, y: number, open = false): Cand<string> => ({ v: 'door', x, y, hw: 0.5, hh: 0.5, blocks: !open, bias: open ? 0.6 : 0 });
const small = (v: string, x: number, y: number): Cand<string> => ({ v, x, y, hw: 0.3, hh: 0.3 });
const UP = { dx: 0, dy: -1 }, DOWN = { dx: 0, dy: 1 }, LEFT = { dx: -1, dy: 0 };

describe('what E acts on', () => {
  // A shut door at (5, 4.5), its face at y = 5; pressed against it he stands at y = 5.28.
  const at = { x: 5, y: 5.28 };
  it('pressed against a shut door: the door, whoever stands beside him or on his very spot', () => {
    for (const [x, y] of [[4.55, 5.3], [5.45, 5.6], [5, 5.28], [5, 5.5], [5.2, 5.1], [4, 5.3]])
      expect(choose({ ...at, ...UP }, [small('man', x, y), door(5, 4.5)])).toBe('door');
  });
  it('the same for a body or a clue by the door; turned to it, the body', () => {
    const c = [small('body', 4.1, 5.5), door(5, 4.5)];
    expect(choose({ ...at, ...UP }, c)).toBe('door');
    expect(choose({ ...at, ...LEFT }, c)).toBe('body');
  });
  it('turned away from the door to a man: the man', () => {
    expect(choose({ ...at, ...DOWN }, [small('man', 5, 6.3), door(5, 4.5)])).toBe('man');
  });
  it('an open door gives way to a clue ahead', () => {
    expect(choose({ x: 5, y: 5.6, ...UP }, [small('clue', 5.4, 4.6), door(5, 4.5, true)])).toBe('clue');
  });
  it('of two things side by side, the one he faces', () => {
    const c = [small('a', 4.2, 5), small('b', 5.7, 5)];
    expect(choose({ x: 5, y: 5, ...LEFT }, c)).toBe('a');
    expect(choose({ x: 5, y: 5, dx: 1, dy: 0 }, c)).toBe('b');
  });
  it('the choice does not flicker between equals', () => {
    const c = [small('a', 4.2, 5), small('b', 5.79, 5)];
    expect(choose({ x: 5, y: 5, ...UP }, c, (v) => v === 'a')).toBe('a');
  });
  it('nothing in reach: nothing', () => expect(choose({ ...at, ...UP }, [])).toBeNull());
});

describe('through walls', () => {
  const wall = (_x: number, y: number) => y === 4;
  it('a wall between hides, the tile the thing is on does not', () => {
    expect(clearLine(5.5, 5.3, 5.5, 3.7, wall)).toBe(false);
    expect(clearLine(5.5, 5.3, 5.5, 4.5, wall)).toBe(true);
    expect(clearLine(5.5, 5.3, 6.5, 5.3, wall)).toBe(true);
  });
});

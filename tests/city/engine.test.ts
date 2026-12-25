import { describe, expect, it } from 'vitest';
import { Chores, type Job } from '../../src/city/engine/chores';
import { Lru } from '../../src/city/engine/lru';

describe('the cache that never outgrows its size', () => {
  it('lets go of what was used longest ago', () => {
    const c = new Lru<string, number>(3);
    c.set('a', 1); c.set('b', 2); c.set('c', 3);
    expect(c.get('a')).toBe(1);
    c.set('d', 4);
    expect(c.size).toBe(3);
    expect(c.get('b')).toBeUndefined();
    expect([c.get('a'), c.get('c'), c.get('d')]).toEqual([1, 3, 4]);
  });
  it('makes a thing once', () => {
    const c = new Lru<string, object>(2);
    const a = c.of('a', () => ({}));
    expect(c.of('a', () => ({}))).toBe(a);
  });
});

describe('long work a little at a time', () => {
  /** A clock that each step of a job moves on by `ms`. */
  const setup = () => {
    let t = 0;
    const log: string[] = [];
    const job = function* (name: string, steps: number, ms: number): Job { for (let i = 0; i < steps; i++) { t += ms; log.push(name + i); yield; } };
    return { chores: new Chores(() => t), log, job };
  };
  it('stops when the frame has no more time for it, and goes on in the next', () => {
    const { chores, log, job } = setup();
    chores.add(job('a', 5, 1), 2);
    chores.run();
    expect(log).toEqual(['a0', 'a1']);
    chores.run(); chores.run(); chores.run();
    expect(log.length).toBe(5);
    expect(chores.idle).toBe(true);
  });
  it('takes a step each frame even if one is longer than its time', () => {
    const { chores, log, job } = setup();
    chores.add(job('a', 2, 50), 2);
    chores.run();
    expect(log).toEqual(['a0']);
  });
  it('does first what the player waits for', () => {
    const { chores, log, job } = setup();
    chores.add(job('slow', 9, 1), 2);
    chores.run();
    chores.add(job('now', 3, 1), 8);
    chores.run();
    expect(log.slice(2, 5)).toEqual(['now0', 'now1', 'now2']);
  });
  it('drops a job that fails and keeps the others', () => {
    const { chores, log, job } = setup();
    chores.add((function* (): Job { throw new Error('bad'); })(), 8);
    chores.add(job('a', 1, 1), 2);
    expect(() => chores.run()).toThrow('bad');
    chores.run();
    expect(log).toEqual(['a0']);
  });
});

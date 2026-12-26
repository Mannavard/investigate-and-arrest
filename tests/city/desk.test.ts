import { describe, expect, it } from 'vitest';
import { handOver, newDesk, packDesk, rehang, START, unpackDesk, WORLD, type Pt } from '../../src/city/desk';

const json = <V>(v: V): V => JSON.parse(JSON.stringify(v));

describe('the player\'s own on the board', () => {
  const full = () => {
    const d = newDesk();
    d.slips.set('s1', { pad: 'pink', text: 'Кто пил?\nСпросить Эву' });
    d.stamps.set('m2', { id: 'own:b:БЫЛА В БАРЕ', on: 'n4', dx: 12, dy: 30 });
    d.stamps.set('m3', { id: 'ask', on: null, dx: 0, dy: 0 });
    d.own = ['own:b:БЫЛА В БАРЕ'];
    d.nid = 4;
    d.ink.set('cork', 'data:1'); d.ink.set('s1', 'data:2');
    return d;
  };
  it('comes back from a save as it was', () => { expect(unpackDesk(json(packDesk(full())))).toEqual(full()); });
  it('a sticker thrown away leaves nothing in the save', () => {
    const d = full();
    d.stamps.set('m5', { id: 'yes', on: 's1', dx: 1, dy: 1 });
    d.slips.delete('s1');
    const s = packDesk(d);
    expect(s.ink.map(([k]) => k)).toEqual(['cork']);
    expect(s.stamps.map(([k]) => k)).toEqual(['m2', 'm3']);
  });
  it('a card that became a person hands over its marks and ink, but not over his own ink', () => {
    const d = full();
    d.ink.set('fwho:Эва', 'data:3');
    d.stamps.set('m6', { id: 'yes', on: 'fwho:Эва', dx: 1, dy: 1 });
    handOver(d, 'fwho:Эва', 'p7');
    expect(d.stamps.get('m6')!.on).toBe('p7');
    expect(d.ink.get('p7')).toBe('data:3');
    d.ink.set('fx', 'data:4');
    handOver(d, 'fx', 'p7');
    expect(d.ink.get('p7')).toBe('data:3');
    expect(d.ink.has('fx')).toBe(false);
  });
  it('a wall from an older save: the same picture about the victim, all of it on the cork', () => {
    const was: [string, Pt][] = [['v', { x: 700, y: 26 }], ['p1', { x: 400, y: 400 }], ['n2', { x: 900, y: 9000 }]];
    const now = new Map(rehang(was, 4 / 3));
    expect(now.get('v')).toEqual(START);
    expect(now.get('p1')!.x - START.x).toBeCloseTo(-400, 0);
    for (const q of now.values()) { expect(q.x).toBeGreaterThanOrEqual(0); expect(q.y).toBeLessThan(WORLD.h - 300); }
    expect(rehang([], 1)).toEqual([]);
  });
});

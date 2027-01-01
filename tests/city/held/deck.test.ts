import { expect, it } from 'vitest';
import { town } from '../deck/check';
import { goneDealt } from './check';

const { dealCase } = await import('../../../src/city/case');

const got = goneDealt([1, 2, 3, 5, 6, 7]);
it('all three ways it can end are dealt', () => expect([...got.keys()].sort()).toEqual(['held', 'hidden', 'lost']));
it('no such case where there was no such evening', { timeout: 60_000 }, () => {
  const city = town(3, 5);
  for (let n = 2; n <= 7; n++) expect(['lost', 'hidden', 'held']).not.toContain(dealCase(city, n, {})!.frame);
});

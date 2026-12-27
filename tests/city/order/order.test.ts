import { describe, expect, it } from 'vitest';
import { keep as aside, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { homeSpots } = await import('../../../src/city/home');
const { hideIn } = await import('../../../src/city/hide');
const { locate, realize } = await import('../../../src/city/move');
const { before, chains, keep, orderAsk, phoneOf, rang } = await import('../../../src/city/order');
const { stampOf } = await import('../../../src/city/save/night');
const { hhmm } = await import('../../../src/city/words');
type CaseRec = import('../../../src/city/world').CaseRec;

describe('the call before the shot', () => {
  for (const seed of [3, 8]) it(`city ${seed}: it is in both evenings, moves nobody, and only the two phones have it`, { timeout: 120_000 }, () => {
    const city = town(seed), recs: CaseRec[] = [];
    for (const n of [2, 4]) {
      const back = aside(city), k = dealCase(city, n, { frame: 'gang' })!, K = k.killer, o = k.street!.order!, B = city.people[o.boss];
      expect(o, `${seed}/${n}`).toBeTruthy();
      expect(city.gangs.find((g) => g.id === K.gang)!.boss).toBe(B.id);
      expect(B).not.toBe(K);
      // Before he left home; at home, and the chief wherever he was: both with a phone at the ear.
      expect(o.at).toBeLessThan(k.dep);
      expect(locate(city, K, o.at + 30).b).toBe(city.units[K.home!].b);
      for (const p of [K, B]) {
        const w = locate(city, p, o.at + 30), a = locate(city, p, o.at - 20), c = locate(city, p, o.at + 100);
        expect(w.place?.act).toBe('phone');
        expect([a.x, a.y, c.x, c.y]).toEqual([w.x, w.y, w.x, w.y]);
        expect(realize(city, p).filter((s) => s.k === 'stay').length).toBe(p.stays.length);
        // With the call taken out he is where he was, at every minute of the night.
        const plain = { ...p, stays: p.stays.filter((s) => !s.call), segs: null };
        for (let t = 18 * 3600; t < 29 * 3600; t += 60) { const x = locate(city, p, t), y = locate(city, plain, t); expect([x.b, x.f, x.x, x.y]).toEqual([y.b, y.f, y.x, y.y]); }
      }
      // A night saved before there were calls is the same night still.
      const stamp = stampOf(city, k, 1), with_ = [K, B].map((p) => p.stays);
      [K, B].forEach((p) => { p.stays = p.stays.filter((s) => !s.call); p.segs = null; });
      expect(stampOf(city, k, 1)).toBe(stamp);
      // The same dice, the same minute.
      expect(rang(city, n, K, k.dep)).toEqual(o);
      [K, B].forEach((p, i) => { p.stays = with_[i]; p.segs = null; });

      const his = phoneOf(k, city, K);
      expect(his.phone.calls[0]).toEqual({ name: B.name, day: 'Сегодня', time: hhmm(o.at), out: false, missed: false });
      expect(his.say).toContain(before(o.at, k.tk));
      expect(his.ev.tags).toEqual([]);
      expect(phoneOf(k, city, B).phone.calls[0]).toMatchObject({ name: K.name, out: true });
      for (const { p } of k.suspects) if (p !== K && p !== B) { expect(phoneOf(k, city, p).phone.calls.map((c) => c.name)).not.toContain(B.name); expect(orderAsk(k, city, p)).toBeNull(); }
      expect(orderAsk(k, city, K)!.ask().tags).toEqual([]);

      // One phone in the home of each of the three, and what lay there before lies where it lay.
      for (const { p } of k.suspects) {
        const lay = (street: typeof k.street) => { const s = homeSpots(city, p.home!, k.victim); hideIn({ ...k, street }, city, p.home!, s, []); return s.flatMap((x) => x.items.map((i) => ({ i, at: `${x.id} ${i.art} ${i.x} ${i.y}` }))); };
        const now = lay(k.street), was = lay(undefined);
        expect(now.filter((x) => x.i.mobile?.pid === p.id).length).toBe(1);
        expect(now.filter((x) => !x.i.mobile).map((x) => x.at)).toEqual(was.map((x) => x.at));
      }
      const kept = keep(k, city)!;
      expect(kept.was).toMatch(/^\S.* был(а)? .+\.$/);
      recs.push({ n, day: 0, victim: k.victim.id, killer: K.id, verdict: 'guilty', order: kept });
      back();
    }
    // Two cases of one gang lead to one chief.
    const web = chains(recs), gangs = new Set(recs.map((r) => city.people[r.killer].gang));
    expect(web.length).toBe(gangs.size);
    if (gangs.size === 1) expect(web[0].calls.map((c) => c.n)).toEqual([2, 4]);
  });
  it('a gang with no chief has nobody to ring', { timeout: 60_000 }, () => {
    const city = town(3);
    for (const g of city.gangs) city.people[g.boss].gone = 'dead';
    const k = dealCase(city, 2, { frame: 'gang' })!;
    expect(k.street!.order).toBeNull();
    expect(keep(k, city)).toBeNull();
    expect(phoneOf(k, city, k.killer).say).toBe('За вечер звонков нет.');
  });
  it('the time is said as people say it', () => {
    expect(before(0, 600)).toBe('за десять минут до выстрелов');
    expect(before(0, 1200)).toBe('за двадцать минут до выстрелов');
    expect(before(0, 1800)).toBe('за полчаса до выстрелов');
    expect(before(0, 3600)).toBe('за час до выстрелов');
    expect(before(0, 7300)).toBe('за два часа до выстрелов');
  });
});

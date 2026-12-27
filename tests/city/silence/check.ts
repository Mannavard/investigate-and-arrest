import { describe, expect, it } from 'vitest';
import type { CaseUI } from '../../../src/city/caseui';
import type { Person } from '../../../src/city/gen';
import { keep, town } from '../deck/check';

const { dealCase } = await import('../../../src/city/case');
const { locate } = await import('../../../src/city/move');
const { Silence, alike, fits, keyOf, offered, others, picks, refusal, sightOf, speaks, tale, whoItWas, whyMum, wrongOne } = await import('../../../src/city/silence');
type Now = import('../../../src/city/silence').Now;

/** The talks one by one, to be read: TALK=1 and --silent=false. */
const TALK = !!(globalThis as { process?: { env: Record<string, string> } }).process?.env.TALK;

export function mumIn(seeds: number[]) {
  describe('those who saw a shooting, and say nothing', () => {
    for (const seed of seeds) it(`city ${seed}`, { timeout: 60_000 }, () => {
      const city = town(seed), back = keep(city), k = dealCase(city, 2, { frame: 'gang' })!, s = k.street!, K = k.killer, P = city.people;
      const saw = s.hush.map((id) => P[id]), key = (p: Person) => keyOf(k, city, p)!, rest = k.suspects.map((x) => x.p).filter((q) => q !== K);

      // Whoever did not see it has no such talk, the three least of all.
      for (const x of k.suspects) expect(keyOf(k, city, x.p)).toBeNull();
      // In every case one can be got to talk before anybody is taken, and he names the one of the three.
      const early = saw.filter((p) => key(p) === 'station' && p.gang === s.of);
      expect(early.length).toBeGreaterThan(0);
      for (const p of early) { const w = whoItWas(k, city, p); expect(w.who).toEqual([K]); expect(w.tags).toEqual([{ cat: 'opp', about: K.id }]); expect(w.text).toContain(K.name); }

      for (const p of saw) {
        const own = p.gang === s.of, kk = key(p), said: string[] = [];
        expect(own ? ['station', 'arrest'] : ['home', 'guard', 'station']).toContain(kk);
        // Among his own nobody speaks; each has a way.
        const all: Now[] = ['crowd', 'out', 'station', 'home', 'guard', 'held', 'wrong'];
        expect(speaks(kk, 'crowd') || speaks(kk, 'out') || speaks(kk, 'wrong')).toBe(false);
        expect(all.some((n) => speaks(kk, n))).toBe(true);
        // Silence is fear, not ignorance: no refusal names anyone of the other gang, none says there was nothing.
        for (const n of all.filter((x) => !speaks(kk, x) && x !== 'wrong')) { const t = refusal(k, city, p, n); said.push(`${n}: ${t}`); for (const x of k.suspects) expect(t).not.toContain(x.p.name); }
        if (kk !== 'arrest') expect((['station', 'home', 'guard'] as const).some((o) => offered(k, city, p, o).ok)).toBe(true);
        for (const o of ['station', 'home', 'guard'] as const) said.push(`(${o}) ${offered(k, city, p, o).text}`);

        // What he saw is what there was: where he stood, where that one ran.
        const v = sightOf(k, city, p), w = locate(city, p, k.tk);
        expect(Math.abs(v.gun - Math.hypot(w.x - s.shots[0].x, w.y - s.shots[0].y))).toBeLessThan(1.5);
        const t = tale(k, city, p);
        expect(t.tags).toEqual([]);
        if (!own) {
          expect(t.text).toContain(v.ran);
          expect(whoItWas(k, city, p).who).toBeUndefined();
          const got = picks(k, p);
          if (fits(k).length === 1) { expect(got.who).toEqual([K]); expect(got.text).toContain(K.name); }
          else expect(got.tags).toEqual([]);
        }
        said.push(`>> ${t.text}`, `>> ${whoItWas(k, city, p).text}`, `>> ${picks(k, p).text}`, `>> ${others(k, city, p).text}`, `>> ${whyMum(k, p)}`);
        for (const x of rest) { const h = wrongOne(k, p, x); said.push(`!! ${h}`); expect(h).not.toContain(K.name); }
        for (const x of said) expect(x).not.toMatch(/undefined|NaN|null| {2}|\.\./);
        if (TALK) console.log(`${seed} ${p.name} ${kk}\n${said.join('\n')}`);
      }
      expect(alike(K, K)).toBe(true);

      // ---- a paper, the way there, the talk, the way back ----
      const p = early[0], B = city.buildings.find((b) => b.kind === 'police')!, t0 = k.call + 1200, det = { x: 0, y: 0, b: -1, f: 0, half: false };
      const o = { t: t0, rung: [] as string[], asked: new Set<string>(), guarded: [] as number[] };
      const ui = {
        k, h: { city, det, now: () => o.t, inDoorway: () => false }, police: B, closed: false, talking: null, arrested: null as Person | null, jailed: null, takedown: { holds: () => false }, dispatcher: {}, notes: [],
        ending: { chair: { b: B.id, f: 0, x: 4, y: 4, side: 'N' }, whereIs: () => null }, whereHeld: () => 'в участке', wasAsked: (a: string) => [...o.asked].some((x) => x.startsWith(a)),
        posts: { guards: (u: number) => o.guarded.includes(u), guard: (q: Person) => o.guarded.push(q.home!) }, renderBoard: () => {}, ring: (_: unknown, t: string) => o.rung.push(t),
      };
      // A chair that is there, in this station.
      const fl = B.floors[0], ch = fl.furn.find((q) => q.kind === 'chair')!;
      Object.assign(ui.ending.chair, { x: ch.x, y: ch.y });
      let S = new Silence(ui as unknown as CaseUI);
      const ask = (q: Person, start: string) => { const a = S.asks(q).find((x) => x.key.startsWith(start))!; expect(a, `${start} of ${S.asks(q).map((x) => x.key)}`).toBeTruthy(); o.asked.add(`${q.id}:${a.key}`); return a.ask(); };
      const run = (secs: number) => { for (const end = o.t + secs; o.t < end;) { o.t += 5; S.tick(o.t); } };
      const plan = locate(city, p, t0 + 5 * 3600).place?.what;
      expect(S.asks(p)).toEqual([]);
      o.asked.add(`${p.id}:saw`);
      ask(p, 'tell');
      expect(S.open(p)).toBe(false);
      ask(p, 'offer-station');
      expect(S.waits.map((x) => [x.p, x.at])).toEqual([[p, 'way']]);
      run(300);
      // Saved on the way, and gone on with.
      const was = JSON.parse(JSON.stringify(S.save()));
      S = new Silence(ui as unknown as CaseUI); S.load(was);
      run(2400);
      expect(o.rung).toHaveLength(1);
      expect(locate(city, p, o.t)).toMatchObject({ b: B.id, moving: false, place: { what: 'ждёт: Отдел' } });
      expect(S.now(p)).toBe('station');
      det.b = B.id;
      ask(p, 'tell');
      expect(S.open(p)).toBe(true);
      expect(ask(p, 'who-was').who).toEqual([K]);
      det.b = -1;
      run(60);
      expect(S.save().visits).toEqual([]);
      run(5 * 3600 - (o.t - t0));
      expect(locate(city, p, o.t).b).not.toBe(B.id);
      if (plan) expect(locate(city, p, o.t).place?.what ?? 'идёт').toBeTruthy();

      // One of the other gang behind bars: he who would not before speaks now; of the wrong one he only hints.
      for (const q of saw.filter((x) => key(x) === 'arrest')) {
        const alone = S.now(q) !== 'crowd';
        ui.arrested = rest[0]; if (alone) expect(S.now(q)).toBe('wrong');
        ui.arrested = K; if (alone) expect(S.now(q)).toBe('held');
        ui.arrested = null;
      }
      back();
    });
  });
}

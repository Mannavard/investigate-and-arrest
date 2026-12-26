/**
 * Game: the case's own cars — the patrol car sent for someone, the backup, the car to the county jail,
 * the technicians' van.
 * Each drives as the street's traffic does (core/driver.ts): out from the kerb by the station into a gap,
 * by the roads, stopping on red, braking for what is in its way, and in to a kerb by where it is wanted.
 * There it stands, lights going a while; given somewhere else to go, it goes; done, it pulls away and is
 * one of the street's patrol cars again.
 *
 * Nothing here knows of the case: when it gets there, it says so (`onThere`), with the game time.
 */
import { T, type City } from '../gen';
import type { Signal } from '../props';
import type { World } from '../engine/world';
import { box } from '../engine/shapes';
import { CAR_W, Layer } from '../core/bodies';
import { Driver, type DriveSave } from '../core/driver';
import { MODELS, SWAT_VAN, flashes, type ModelId } from '../core/models';
import type { Traffic } from '../core/traffic';
import { CAR_L, OPP, angleOf, doorKerb, edgeAt, kerbAt, kerbSide, laneAt, latOf, longOf, pt, stopNear, type Spot } from '../core/roads';
import { pullAway, route } from '../core/route';

export interface SquadHost {
  city: City;
  world: World;
  traffic: Traffic;
  light(horiz: boolean): Signal;
  /** Game seconds, as the street runs. */
  clock(): number;
}

/** How long the lights go once it has pulled up (game s). */
const LIT = 90;
/** Stood still this long on its way (not at a light: a light is shorter), it gets past. */
const STUCK = 150;

/** A car of the case in a save; what it does on arrival is the case's to say again (caseui.ts). */
export interface UnitSave {
  model: ModelId; color: string; state: 'waiting' | 'driving' | 'there'; departAt: number | null; to: Spot | null; stop: Spot;
  since: number; standing: boolean; still: number; shown: boolean; at: [number, number, number]; drive: DriveSave | null;
}

export class Unit {
  readonly car: Driver;
  state: 'waiting' | 'driving' | 'there' | 'off' = 'waiting';
  /** It leaves where it stands at this game time, for `to`; null — it stays. */
  departAt: number | null = null;
  to: Spot | null = null;
  /** When it last pulled up. */
  since = 0;
  onThere: ((t: number) => void) | null = null;
  /** Shown before it moves: it stands at its kerb (sent from where it already is). */
  standing = false;
  /** Game seconds it has stood still on its way. */
  still = 0;

  constructor(world: World, public stop: Spot, readonly model: ModelId, readonly color: string) {
    this.car = new Driver(world);
    const [x, y] = pt(stop.h, stop.long, stop.lat);
    Object.assign(this.car, { x, y, a: angleOf(stop.h), vmax: Math.min(120, MODELS[model].vmax) });
  }

  get x() { return this.car.x; }
  get y() { return this.car.y; }
  get a() { return this.car.a; }
  get shown() { return !!this.car.body; }
  /** Lights going: on its way, and a while after it pulls up. */
  lit(t: number) { return (flashes(this.model) || this.color === SWAT_VAN) && (this.state === 'driving' || (this.state === 'there' && t - this.since < LIT)); }
  /** The pavement tile by its kerb-side doors: where someone walks to, to get in. */
  walk(): { x: number; y: number } {
    const s = this.stop;
    const lat = edgeAt(s.h, s.road) + kerbSide(s.h) * 0.5 * T;
    const [x, y] = pt(s.h, s.long, lat);
    return { x: Math.floor(x / T), y: Math.floor(y / T) };
  }
}

export class Squad {
  readonly units: Unit[] = [];

  constructor(private h: SquadHost) {}

  /** A car leaves `from` (a kerb) at game time `at`, for `to`. */
  send(from: Spot, to: Spot, at: number, model: ModelId = 'police', color = MODELS[model].service?.color ?? '#1e2a4a'): Unit {
    const u = new Unit(this.h.world, from, model, color);
    u.departAt = at;
    u.to = to;
    this.units.push(u);
    return u;
  }

  /** On from where it stands, at `at`. */
  go(u: Unit, to: Spot, at: number, onThere: ((t: number) => void) | null) {
    u.to = to;
    u.departAt = at;
    u.onThere = onThere;
    u.state = 'waiting';
    u.standing = true;
  }

  /** Done here: back to the round at `at`. */
  retire(u: Unit, at: number) {
    u.to = null;
    u.departAt = at;
  }

  save(): UnitSave[] {
    return this.units.map((u) => ({
      model: u.model, color: u.color, state: u.state as UnitSave['state'], departAt: u.departAt, to: u.to, stop: u.stop,
      since: u.since, standing: u.standing, still: u.still, shown: u.shown, at: [u.x, u.y, u.a], drive: u.state === 'driving' ? u.car.save() : null,
    }));
  }
  /** The cars as they were, by the same numbers. */
  load(saved: UnitSave[]) {
    for (const s of saved) {
      const u = new Unit(this.h.world, s.stop, s.model, s.color);
      Object.assign(u, { state: s.state, departAt: s.departAt, to: s.to, since: s.since, standing: s.standing, still: s.still });
      this.units.push(u);
      if (s.state !== 'driving') { const [x, y, a] = s.at; Object.assign(u.car, { x, y, a }); }
      // Pulling in when it was saved: there, as soon as the street moves.
      else if (!u.car.resume(s.drive, s.stop)) Object.assign(u, { state: 'waiting', to: s.stop, departAt: 0 });
      if (s.shown) { u.car.show(true); this.h.traffic.makeRoom(u.car.body!); }
    }
  }

  /** The kerb by building b's street door. */
  doorSpot(b: Parameters<typeof doorKerb>[1]): Spot | null { return this.free(doorKerb(this.h.city, b, this.h.world)); }

  /** The kerb nearest a point (tiles) out in the street; by the nearest street door if it's off the roads. */
  spotNear(x: number, y: number): Spot | null {
    const city = this.h.city;
    const sp = kerbAt(city, x * T, y * T, 14 * T, this.h.world);
    if (sp) return this.free(sp);
    const b = [...city.buildings].sort((p, q) => Math.hypot(p.door.x - x, p.door.y - y) - Math.hypot(q.door.x - x, q.door.y - y))[0];
    return b ? this.doorSpot(b) : null;
  }

  /** `sp`, or the nearest kerb along the same side that no car of ours stands at or is going to. */
  private free(sp: Spot | null): Spot | null {
    if (!sp) return null;
    const city = this.h.city;
    const taken = (c: Spot) => this.units.some((u) => u.state !== 'off' && [u.stop, u.to].some((s) => s && s.h === c.h && s.road === c.road && Math.abs(s.long - c.long) < CAR_L + 10));
    if (!taken(sp)) return sp;
    // Along this side of the street, then across it; at the kerb if it can, else double-parked.
    const tries: Spot[] = [];
    for (const h of [sp.h, OPP[sp.h]])
      for (const d of [60, -60, 120, -120, 180, -180, 240, -240, 300, -300]) {
        const c = stopNear(city, h, sp.road, sp.long + d, 3 * T, undefined, this.h.world);
        if (c && !taken(c)) tries.push(c);
      }
    // The nearest: across the road counts a little further than this side.
    const far = (c: Spot) => Math.abs(c.long - sp.long) + (c.h === sp.h ? 0 : 50);
    const kerb = tries.filter((c) => Math.abs(c.lat - laneAt(c.h, c.road)) > 1).sort((a, b) => far(a) - far(b));
    return kerb[0] ?? tries.sort((a, b) => far(a) - far(b))[0] ?? sp;
  }

  /** The street's small steps (game seconds). */
  drive(dt: number) {
    const now = this.h.clock();
    const roads = { lanes: this.h.traffic.lanes, light: this.h.light, stops: this.h.traffic.stops };
    for (const u of this.units) {
      if (u.state === 'waiting' && u.standing && !u.shown && this.clear(u)) u.car.show(true);
      if ((u.state === 'waiting' || u.state === 'there') && u.departAt !== null && now >= u.departAt && (u.shown || this.clear(u))) {
        u.departAt = null;
        if (!u.to) { this.leave(u); continue; }
        const to = u.to;
        const same = to.h === u.stop.h && to.road === u.stop.road && Math.abs(to.long - u.stop.long) < 2;
        const P = same ? null : route(u.stop, true, to);
        const from = { ...u.stop, ...this.standAt(u) };
        u.stop = to;
        u.to = null;
        // No way by the roads (or it is there already): it is simply there.
        if (!P) { u.car.show(true); this.arrive(u, now); continue; }
        u.car.show(true);
        u.car.follow(P, { v: 0, from });
        u.state = 'driving';
        continue;
      }
      if (u.state === 'driving') {
        u.car.step(dt, roads);
        // Stuck behind something that won't move for a long while: the driver works his way round it.
        u.still = u.car.v < 1 ? u.still + dt : 0;
        if (u.still > STUCK && u.car.path) { u.car.s = u.car.path.end; u.car.v = 0; u.still = 0; u.car.step(0, roads); }
        // Its place at the kerb is taken: the next one along.
        if (u.car.shutOut) { const sp = u.car.pullOver(this.h.city); u.car.held = 0; if (sp) u.stop = sp; }
        if (!u.car.arrived) continue;
        this.arrive(u, now);
      }
    }
    for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i].state === 'off') this.units.splice(i, 1);
  }

  /** Nobody is where it is to appear, nor about to be. */
  private clear(u: Unit) { return !this.h.world.any(box(CAR_L * 2, CAR_W / 2), u.car, Layer.CAR, null, 6); }

  /** Where it stands now as along/across the road it is leaving. */
  private standAt(u: Unit) { const s = u.stop; return { long: longOf(s.h, u.x, u.y), lat: latOf(s.h, u.x, u.y) }; }

  private arrive(u: Unit, now: number) {
    u.car.squareTo(u.stop.h);
    u.state = 'there';
    u.since = now;
    const f = u.onThere;
    u.onThere = null;
    f?.(now);
  }

  /** Away from the kerb, and one of the street's patrol cars again. */
  private leave(u: Unit) {
    const s = u.stop;
    const long = longOf(s.h, u.x, u.y), lat = latOf(s.h, u.x, u.y);
    u.car.show(true);
    u.car.follow(pullAway(s.h, s.road, long, lat), { v: 0, from: { ...s, long, lat }, halts: false });
    this.h.traffic.adopt({ p: 0, v: 0, vmax: u.car.vmax, color: u.color, model: u.model }, u.car, true);
    u.state = 'off';
  }
}

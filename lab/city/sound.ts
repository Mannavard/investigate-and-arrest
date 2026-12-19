/**
 * The town's sound: real field recordings (Freesound, CC0 — see sfx/CREDITS.md; cut with ffmpeg), laid where they happen.
 *
 *  - beds: the air of the town, looped with a crossfade — day traffic, the quiet night, rain, the snowy city,
 *    the winter wind, birds of a morning. They follow the clock and the season; indoors they come through the
 *    walls muffled, under the room's own hum;
 *  - cars: a car that is about to pass close by plays a real pass-by, timed so its loudest moment falls when it
 *    is nearest, panned with it as it goes; a car waiting at the lights beside him idles;
 *  - sirens on the cars that run them, near or far; a horn now and then from a car in the jam;
 *  - his own steps: crunching snow, or the pavement and the floors; a car door when he gets in or out;
 *  - the dogs that bark beside him, a far dog at night, crows on a winter day, a shot where one is fired.
 *
 * Nothing plays until the first key or click (the browser wants a gesture). M — sound on/off (kept).
 */
import { WEATHER, WINTER } from './season';

const URLS = import.meta.glob('./sfx/*.{mp3,wav}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (name: string) => URLS[`./sfx/${name}.mp3`] ?? URLS[`./sfx/${name}.wav`];

/** The pass-bys are cut so their loudest moment falls at this second. */
const PASS_PEAK = 2.5;
const KEY = 'city.sound';

export interface Heard {
  /** The listener, in tiles. */
  x: number; y: number;
  /** In a building; on which floor. */
  inside: boolean; floor: number;
  /** Hour of the day, 0..24 (fractional). */
  hour: number;
  /** Game seconds per real second (2 = the street's own pace). */
  pace: number;
  /** His feet: walking, running, and the stride phase (a step every π). */
  moving: boolean; running: boolean; phase: number;
  /** In his own car, its speed in px/s; in a taxi. */
  driving: boolean; carSpeed: number; riding: boolean;
  /** Every car on the streets: tile position and whether its siren runs (the case's patrols included). */
  cars: { id: object; x: number; y: number; siren: boolean; police: boolean }[];
  /** Dogs that barked this moment, shots fired this moment (tiles). */
  barks: { x: number; y: number }[];
  shots: { x: number; y: number }[];
}

type Buf = AudioBuffer;

/** A recording looped with a crossfade: copies overlap by `xf` seconds, so the seam is never heard. */
class Bed {
  readonly gain: GainNode;
  private next = 0;
  private level = 0;
  constructor(private ac: AudioContext, private buf: Buf, out: AudioNode, private xf = 4) {
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    // Each bed starts at its own place, so two beds of one length never breathe together.
    this.next = ac.currentTime + 0.05;
    this.schedule(Math.random() * Math.max(0, buf.duration - xf * 2 - 1));
  }
  private schedule(offset = 0) {
    const { ac, buf, xf } = this;
    const t = this.next;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    const len = buf.duration - offset;
    // Equal power in and out over the overlap.
    const IN = new Float32Array(16).map((_, i) => Math.sin(((i / 15) * Math.PI) / 2));
    const OUT = new Float32Array(16).map((_, i) => Math.cos(((i / 15) * Math.PI) / 2));
    g.gain.setValueAtTime(0, t);
    g.gain.setValueCurveAtTime(IN, t, xf);
    g.gain.setValueCurveAtTime(OUT, t + len - xf, xf);
    src.connect(g).connect(this.gain);
    src.start(t, offset);
    src.stop(t + len + 0.05);
    src.onended = () => g.disconnect();
    this.next = t + len - xf;
  }
  /** Keep a copy queued ahead; glide to the wanted level. */
  tick(want: number) {
    if (this.ac.currentTime > this.next - 2) this.schedule();
    if (Math.abs(want - this.level) > 0.002) {
      this.level = want;
      this.gain.gain.setTargetAtTime(want, this.ac.currentTime, 0.8);
    }
  }
}

/** A sound at a place: its own gain and pan, moved every frame. */
interface Voice { src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode; lp?: BiquadFilterNode }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class CitySound {
  private ac: AudioContext | null = null;
  private on = localStorage.getItem(KEY) !== '0';
  private bufs = new Map<string, Buf>();
  private master!: GainNode;
  /** The street: everything outdoors goes through it, muffled when he is indoors. */
  private street!: GainNode;
  private wall!: BiquadFilterNode;
  private room!: GainNode;
  private beds = new Map<string, Bed>();
  private passing = new Map<object, { v: Voice; until: number }>();
  private idling = new Map<object, Voice>();
  private sirens = new Map<object, Voice>();
  private last = new Map<object, { x: number; y: number }>();
  private lastPass = new WeakMap<object, number>();
  private engine: Voice | null = null;
  private step = 0;
  private wasIn: boolean | null = null;
  private wasHeld = false;
  private nextHorn = 0;
  private nextFar = 0;
  private nextCrow = 0;

  constructor() {
    // Dev: the console can reach it (levels, voices).
    if (import.meta.env.DEV) (window as unknown as { citySound: CitySound }).citySound = this;
    const go = () => { void this.start(); };
    addEventListener('keydown', go, { once: true });
    addEventListener('pointerdown', go, { once: true });
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyM' || e.repeat || e.target instanceof HTMLInputElement) return;
      this.on = !this.on;
      localStorage.setItem(KEY, this.on ? '1' : '0');
      if (this.ac) this.master.gain.setTargetAtTime(this.on ? 1 : 0, this.ac.currentTime, 0.15);
    });
  }

  private async start() {
    if (this.ac) return;
    let ac: AudioContext;
    try { ac = new AudioContext(); } catch { return; }
    this.ac = ac;
    this.master = ac.createGain();
    this.master.gain.value = this.on ? 1 : 0;
    // A gentle limiter on the whole, so a shot next to a siren never clips.
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.25;
    this.master.connect(lim).connect(ac.destination);
    this.wall = ac.createBiquadFilter();
    this.wall.type = 'lowpass';
    this.wall.frequency.value = 18000;
    this.wall.Q.value = 0.5;
    this.street = ac.createGain();
    this.street.connect(this.wall).connect(this.master);
    this.room = ac.createGain();
    this.room.gain.value = 0;
    this.room.connect(this.master);
    const names = Object.keys(URLS).map((k) => k.slice(6).replace(/\.\w+$/, ''));
    await Promise.all(names.map(async (n) => {
      try {
        const data = await (await fetch(url(n))).arrayBuffer();
        this.bufs.set(n, await ac.decodeAudioData(data));
      } catch { /* a missing recording stays silent */ }
    }));
    const bed = (n: string, out: AudioNode = this.street) => { const b = this.bufs.get(n); if (b) this.beds.set(n, new Bed(ac, b, out)); };
    bed('bed-day'); bed('bed-night'); bed('bed-far-sirens');
    if (WEATHER === 'rain') bed('bed-rain');
    if (WINTER) { bed('bed-snow-day'); bed('bed-snow-night'); bed('bed-wind'); }
    if (!WINTER) bed('bed-birds');
    bed('room', this.room);
  }

  private bufsOf(prefix: string) { return [...this.bufs.entries()].filter(([k]) => k.startsWith(prefix)).map(([, b]) => b); }

  /** A one-off sound at a place relative to him (tiles), through the street or straight to the ear. */
  private shot(buf: Buf | undefined, vol: number, pan = 0, rate = 1, out: AudioNode = this.street, lp = 0): Voice | null {
    const ac = this.ac;
    if (!ac || !buf) return null;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = ac.createGain();
    gain.gain.value = vol;
    const p = ac.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    let lpf: BiquadFilterNode | undefined;
    if (lp) { lpf = ac.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = lp; src.connect(lpf).connect(gain); } else src.connect(gain);
    gain.connect(p).connect(out);
    src.start();
    src.onended = () => p.disconnect();
    return { src, gain, pan: p, lp: lpf };
  }

  private loop(buf: Buf | undefined, out: AudioNode = this.street): Voice | null {
    const v = this.shot(buf, 0, 0, 1, out, 18000);
    // The loops are cut seamless (wav, no encoder padding): the whole buffer loops.
    if (v) v.src.loop = true;
    return v;
  }
  private stop(v: Voice) {
    const t = this.ac!.currentTime;
    v.gain.gain.setTargetAtTime(0, t, 0.15);
    v.src.stop(t + 0.8);
  }

  tick(dt: number, h: Heard) {
    const ac = this.ac;
    if (!ac || !this.bufs.size) return;
    const now = ac.currentTime;
    const hr = h.hour;
    // 1 by day, 0 at night; the town wakes at six and settles from nine at night.
    const day = smooth(5.5, 8, hr) * (1 - smooth(20, 23.5, hr));
    const fast = h.pace > 2.5;

    // Indoors: the street through the walls (higher floors hear less of it), the room's own hum.
    if (this.wasIn !== h.inside) {
      this.wasIn = h.inside;
      const f = h.inside ? 650 : 18000;
      this.wall.frequency.setTargetAtTime(f, now, 0.12);
      this.street.gain.setTargetAtTime(h.inside ? 0.45 / (1 + h.floor * 0.35) : 1, now, 0.12);
      this.room.gain.setTargetAtTime(h.inside ? 1 : 0, now, 0.2);
    }

    // ---- beds ----
    let near = 0;
    for (const c of h.cars) if (Math.hypot(c.x - h.x, c.y - h.y) < 14) near++;
    const busy = clamp(0.55 + near * 0.06, 0.55, 1);
    const wet = WEATHER === 'rain';
    const set = (n: string, v: number) => this.beds.get(n)?.tick(v);
    set('bed-day', (WINTER ? 0.5 : 0.75) * day * busy);
    set('bed-night', (WINTER ? 0.25 : 0.55) * (1 - day));
    set('bed-far-sirens', 0.18 * (1 - day));
    set('bed-rain', wet ? 0.55 : 0);
    set('bed-snow-day', WINTER ? 0.55 * day : 0);
    set('bed-snow-night', WINTER ? 0.75 * (1 - day) : 0);
    set('bed-wind', WINTER ? 0.18 + 0.12 * (1 - day) : 0);
    // Birds sing of a morning, a little all day, not in the rain.
    const birds = smooth(4.5, 6.5, hr) * (1 - smooth(9, 12, hr)) * 0.5 + day * 0.12;
    set('bed-birds', WINTER ? 0 : birds * (wet ? 0.3 : 1));
    set('room', 0.5);

    // ---- cars ----
    const seen = new Set<object>();
    const passes = this.bufsOf(wet ? 'pass-wet' : 'pass-dry');
    for (const c of h.cars) {
      seen.add(c.id);
      const px = c.x - h.x, py = c.y - h.y;
      const d = Math.hypot(px, py);
      const prev = this.last.get(c.id);
      this.last.set(c.id, { x: c.x, y: c.y });
      if (!prev || dt <= 0) continue;
      // Real seconds: the traffic runs at the clock's pace.
      const vx = (c.x - prev.x) / dt, vy = (c.y - prev.y) / dt;
      const sp = Math.hypot(vx, vy);
      const pan = clamp(px / 9, -1, 1);
      // A pass-by: the car will be nearest in PASS_PEAK seconds, and near enough to hear the tyres.
      const p = this.passing.get(c.id);
      if (p) {
        p.v.pan.pan.setTargetAtTime(pan, now, 0.05);
        if (now > p.until) this.passing.delete(c.id);
      } else if (!fast && sp > 1.2 && d < 26 && passes.length && this.passing.size < 5) {
        const tca = -(px * vx + py * vy) / (sp * sp);
        const miss = Math.hypot(px + vx * tca, py + vy * tca);
        if (tca > PASS_PEAK - 0.15 && tca < PASS_PEAK + 0.15 && miss < 7 && now - (this.lastPass.get(c.id) ?? -99) > 6) {
          const vol = 0.7 / (1 + miss * 0.45) * clamp(sp / 5, 0.6, 1.2);
          const v = this.shot(pick(passes), vol, pan, clamp(0.85 + sp * 0.03, 0.85, 1.15));
          if (v) { this.passing.set(c.id, { v, until: now + PASS_PEAK * 2 + 1 }); this.lastPass.set(c.id, now); }
        }
      }
      // Waiting at the lights beside him: the engine ticks over.
      let idle = this.idling.get(c.id);
      const idleWant = !fast && sp < 0.3 && d < 6 ? 0.16 / (1 + d * 0.5) : 0;
      if (idleWant > 0 && !idle && this.idling.size < 3) {
        idle = this.loop(this.bufs.get('idle')) ?? undefined;
        if (idle) { idle.src.playbackRate.value = 0.9 + Math.random() * 0.25; this.idling.set(c.id, idle); }
      }
      if (idle) {
        if (idleWant <= 0) { this.stop(idle); this.idling.delete(c.id); }
        else { idle.gain.gain.setTargetAtTime(idleWant, now, 0.3); idle.pan.pan.setTargetAtTime(pan, now, 0.1); }
      }
      // Sirens carry far; the farther, the duller.
      let s = this.sirens.get(c.id);
      if (c.siren && d < 40 && !s && this.sirens.size < 2) {
        s = this.loop(this.bufs.get(c.police ? 'siren-police' : 'siren-ambulance')) ?? undefined;
        if (s) this.sirens.set(c.id, s);
      }
      if (s) {
        if (!c.siren || d >= 42) { this.stop(s); this.sirens.delete(c.id); }
        else {
          s.gain.gain.setTargetAtTime(0.5 / (1 + d * 0.22), now, 0.1);
          s.pan.pan.setTargetAtTime(pan, now, 0.1);
          s.lp!.frequency.setTargetAtTime(clamp(9000 / (1 + d * 0.25), 900, 9000), now, 0.1);
        }
      }
    }
    for (const id of this.last.keys()) if (!seen.has(id)) {
      this.last.delete(id);
      const i = this.idling.get(id); if (i) { this.stop(i); this.idling.delete(id); }
      const s = this.sirens.get(id); if (s) { this.stop(s); this.sirens.delete(id); }
    }

    // A horn from somewhere in the traffic, more of them by day.
    if (now > this.nextHorn) {
      this.nextHorn = now + 18 + Math.random() * (day > 0.5 ? 35 : 120);
      const close = h.cars.filter((c) => Math.hypot(c.x - h.x, c.y - h.y) < 18);
      if (close.length && !fast) {
        const c = pick(close);
        const d = Math.hypot(c.x - h.x, c.y - h.y);
        this.shot(pick(this.bufsOf('horn')), 0.32 / (1 + d * 0.2), (c.x - h.x) / 9, 0.95 + Math.random() * 0.1, this.street, clamp(9000 / (1 + d * 0.2), 1500, 9000));
      }
    }
    // A far dog at night; crows over the winter roofs by day.
    if (now > this.nextFar) {
      this.nextFar = now + 30 + Math.random() * 60;
      if (day < 0.4) this.shot(pick(this.bufsOf('dog')), 0.08, Math.random() * 1.6 - 0.8, 0.9 + Math.random() * 0.15, this.street, 1400);
    }
    if (WINTER && now > this.nextCrow) {
      this.nextCrow = now + 25 + Math.random() * 50;
      if (day > 0.5) this.shot(pick(this.bufsOf('crow')), 0.12, Math.random() * 1.6 - 0.8, 0.92 + Math.random() * 0.16, this.street, 5000);
    }
    for (const b of h.barks) {
      const d = Math.hypot(b.x - h.x, b.y - h.y);
      this.shot(pick(this.bufsOf('dog')), 0.5 / (1 + d * 0.35), (b.x - h.x) / 6, 0.95 + Math.random() * 0.15);
    }
    for (const s of h.shots) {
      const d = Math.hypot(s.x - h.x, s.y - h.y);
      this.shot(this.bufs.get('gunshot'), 0.9 / (1 + d * 0.12), (s.x - h.x) / 8, 1, this.master, clamp(16000 / (1 + d * 0.1), 2500, 16000));
    }

    // ---- him ----
    // Getting in or out of a car: a door.
    const held = h.driving || h.riding;
    if (held !== this.wasHeld) { this.wasHeld = held; this.shot(this.bufs.get('car-door'), 0.4, 0, 0.95 + Math.random() * 0.1, this.master); }
    // His own engine while he drives.
    if (h.driving && !this.engine) { this.engine = this.loop(this.bufs.get('idle'), this.master); }
    if (this.engine) {
      if (!h.driving) { this.stop(this.engine); this.engine = null; }
      else {
        const k = clamp(Math.abs(h.carSpeed) / 160, 0, 1.2);
        this.engine.gain.gain.setTargetAtTime(0.2 + k * 0.15, now, 0.1);
        this.engine.src.playbackRate.setTargetAtTime(0.85 + k * 0.9, now, 0.1);
      }
    }
    // Steps: one every half stride.
    const n = Math.floor(h.phase / Math.PI);
    if (n !== this.step) {
      this.step = n;
      if (h.moving && !held) {
        const snow = WINTER && !h.inside;
        const steps = this.bufsOf(snow ? 'step-snow' : 'step-hard');
        this.shot(pick(steps), (h.running ? 0.32 : 0.2) * (h.inside && !snow ? 0.8 : 1), 0, 0.92 + Math.random() * 0.16, this.master);
      }
    }
  }
}

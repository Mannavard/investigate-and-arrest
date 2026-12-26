/**
 * The town's sound: real field recordings (Freesound, CC0 — see sfx/CREDITS.md; cut with ffmpeg).
 *
 * The ear is the player's man: every sound that comes from a thing comes from where that thing is, through a
 * panner in the town's space (tiles; screen x is left–right, screen y is front–back), fading with distance,
 * duller far off. The listener moves with him.
 *
 *  - beds: the air of the town, looped with a crossfade — day traffic, the quiet night, rain, the snowy city,
 *    the winter wind, birds of a morning. They follow the clock and the season; indoors they come through the
 *    walls muffled, under the room's own hum;
 *  - cars: each car near him is a source of its own — its engine (pitched by its speed and its kind) and its
 *    tyres on the road (louder the faster it goes, hissing when wet), with the Doppler shift of its approach;
 *  - sirens on the cars that run them; a horn now and then from a car in the traffic;
 *  - in a car (his own or a taxi) he hears the car first: the engine and the cabin on the road; the street
 *    comes in dull through the glass;
 *  - his steps: crunching only where the snow lies deep, else the pavement and the floors; a car door when he
 *    gets in or out;
 *  - the dogs that bark beside him, a far dog at night, crows on a winter day, a shot where one is fired.
 *
 *  - while the town stands still (the board, the menu, the map) it is silent: see `hush`.
 *
 * Nothing plays until the first key or click (the browser wants a gesture). M — sound on/off (kept).
 */
import { WEATHER, WINTER } from './season';

const URLS = import.meta.glob('./sfx/*.{mp3,wav}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (name: string) => URLS[`./sfx/${name}.mp3`] ?? URLS[`./sfx/${name}.wav`];

const KEY = 'city.sound';
/** Metres in a tile (a man is about one tile tall from above) — for the Doppler shift only. */
const M_PER_TILE = 1.5;
const SOUND_SPEED = 343;
/** How many cars are heard as sources at once (the nearest). */
const VOICES = 8;
/** Snow deeper than this crunches underfoot. */
const DEEP = 0.6;

export interface HeardCar {
  id: object;
  /** Tiles. */
  x: number; y: number;
  siren: boolean; police: boolean;
  /** How loud the model is (1 quiet compact … 5 sports car); heavy: a van or a truck, lower and rougher. */
  loud: number; heavy: boolean;
}

export interface Heard {
  /** The listener, in tiles. */
  x: number; y: number;
  /** In a building; on which floor. */
  inside: boolean; floor: number;
  /** Hour of the day, 0..24 (fractional). */
  hour: number;
  /** Game seconds per real second (2 = the street's own pace). */
  pace: number;
  /** His feet: walking, running, and the stride phase (a step every π); the snow where he stands, 0..1. */
  moving: boolean; running: boolean; phase: number; snow: number;
  /** In a car — his own (driving) or a taxi (riding) — and its speed in px/s. */
  driving: boolean; riding: boolean; carSpeed: number;
  /** Every car on the streets but the one he is in (the case's patrols included). */
  cars: HeardCar[];
  /** Dogs that barked this moment, shots fired this moment (tiles). */
  barks: { x: number; y: number }[];
  shots: { x: number; y: number }[];
}

type Buf = AudioBuffer;

/** A recording looped with a crossfade: copies overlap by `xf` seconds, so the seam is never heard. */
class Bed {
  readonly gain: GainNode;
  private next = 0;
  level = 0;
  constructor(private ac: AudioContext, private buf: Buf, out: AudioNode, private xf = 4) {
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    // Each bed starts at its own place, so two beds of one length never breathe together.
    this.next = ac.currentTime + 0.05;
    this.schedule(Math.random() * Math.max(0, buf.duration - xf * 2 - 1));
  }
  private schedule(offset = 0) {
    const { ac, buf } = this;
    // After a pause (a hidden tab, a long close-up) the queue may lie in the past: start from now.
    const t = Math.max(this.next, ac.currentTime + 0.05);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    const len = buf.duration - offset;
    // A short recording gets a short overlap, so the fade in and the fade out never meet.
    const xf = Math.min(this.xf, len / 3);
    // Equal power in and out over the overlap.
    const IN = new Float32Array(16).map((_, i) => Math.sin(((i / 15) * Math.PI) / 2));
    const OUT = new Float32Array(16).map((_, i) => Math.cos(((i / 15) * Math.PI) / 2));
    try {
      g.gain.setValueAtTime(0, t);
      g.gain.setValueCurveAtTime(IN, t, xf);
      g.gain.setValueCurveAtTime(OUT, t + len - xf - 0.01, xf);
    } catch { g.gain.value = 1; }
    src.connect(g).connect(this.gain);
    src.start(t, offset);
    src.stop(t + len + 0.05);
    src.onended = () => g.disconnect();
    this.next = t + len - xf;
  }
  /** Keep a copy queued ahead; glide to the wanted level. */
  tick(want: number, tc = 0.8) {
    if (this.ac.currentTime > this.next - 2) this.schedule();
    if (Math.abs(want - this.level) > 0.002) {
      this.level = want;
      this.gain.gain.setTargetAtTime(want, this.ac.currentTime, tc);
    }
  }
}

/** A sound source: what plays → (air: duller with distance) → gain → where it is. */
interface Src { gain: GainNode; air: BiquadFilterNode; out: AudioNode; panner: PannerNode | null }
/** A car: its engine and its tyres, one place in the town. */
interface CarVoice extends Src { engine: AudioBufferSourceNode; tyres: AudioBufferSourceNode; tyreGain: GainNode; base: number; sp: number; d: number; x: number; y: number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** How far off a thing is heard as dull: the air takes the top off. */
const airAt = (d: number) => clamp(16000 / (1 + d * 0.12), 1200, 16000);

export class CitySound {
  private ac: AudioContext | null = null;
  private on = localStorage.getItem(KEY) !== '0';
  private bufs = new Map<string, Buf>();
  private master!: GainNode;
  /** All that sounds in the town by itself (the street, the room, his car): silent while the town stands still. */
  private town!: GainNode;
  private hushed = false;
  /** The street: everything outdoors goes through it, muffled through walls or a car's glass. */
  private street!: GainNode;
  private wall!: BiquadFilterNode;
  private room!: GainNode;
  /** In a car: the engine and the road under him. */
  private cabin!: GainNode;
  private beds = new Map<string, Bed>();
  private inCar = new Map<string, { gain: GainNode; src: AudioBufferSourceNode }>();
  private voices = new Map<object, CarVoice>();
  private sirens = new Map<object, Src & { src: AudioBufferSourceNode }>();
  private last = new Map<object, { x: number; y: number }>();
  private step = 0;
  private shut: 'out' | 'in' | 'car' | null = null;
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
    // He faces up the screen: x is right, the screen's y is back (+z), up is the sky.
    const L = ac.listener;
    if (L.forwardX) {
      L.forwardX.value = 0; L.forwardY.value = 0; L.forwardZ.value = -1;
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else L.setOrientation(0, 0, -1, 0, 1, 0);
    this.master = ac.createGain();
    this.master.gain.value = this.on ? 1 : 0;
    // A gentle limiter on the whole, so a shot next to a siren never clips.
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.25;
    this.master.connect(lim).connect(ac.destination);
    this.town = ac.createGain();
    this.town.gain.value = this.hushed ? 0 : 1;
    this.town.connect(this.master);
    this.wall = ac.createBiquadFilter();
    this.wall.type = 'lowpass';
    this.wall.frequency.value = 18000;
    this.wall.Q.value = 0.5;
    this.street = ac.createGain();
    this.street.connect(this.wall).connect(this.town);
    this.room = ac.createGain();
    this.room.gain.value = 0;
    this.room.connect(this.town);
    this.cabin = ac.createGain();
    this.cabin.gain.value = 0;
    this.cabin.connect(this.town);
    const names = Object.keys(URLS).map((k) => k.slice(6).replace(/\.\w+$/, ''));
    await Promise.all(names.map(async (n) => {
      try {
        const data = await (await fetch(url(n))).arrayBuffer();
        this.bufs.set(n, await ac.decodeAudioData(data));
      } catch { /* a missing recording stays silent */ }
    }));
    const bed = (n: string, out: AudioNode = this.street, xf = 4) => { const b = this.bufs.get(n); if (b) this.beds.set(n, new Bed(ac, b, out, xf)); };
    bed('bed-day'); bed('bed-night'); bed('bed-far-sirens');
    if (WEATHER === 'rain') bed('bed-rain');
    if (WINTER) { bed('bed-snow-day'); bed('bed-snow-night'); bed('bed-wind'); }
    if (!WINTER) bed('bed-birds');
    bed('room', this.room);
    // His car: seamless loops (wav), the engine's pitch free to follow the speed.
    for (const n of ['engine-cabin', 'cabin-drive']) {
      const s = this.source(null, this.cabin);
      const src = this.play(this.bufs.get(n), s, 0, 1, true);
      if (src) this.inCar.set(n, { gain: s.gain, src });
    }
  }

  /**
   * The town stands still behind a window (the board, the menu, the map) or the page is hidden: its loops would go on
   * at whatever they were at, a siren and tyres that never pass. What his hands do in the window is still heard.
   */
  hush(on: boolean) {
    if (this.hushed === on) return;
    this.hushed = on;
    if (this.ac && this.town) this.town.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, on ? 0.08 : 0.25);
  }

  /**
   * A sound of his own hands or near him: a door he or someone in sight opens or shuts, his knock or kick, a paper picked up,
   * a click of a phone, a pencil's tick at a quest done. `d` — how far off, in tiles (duller and quieter further away).
   */
  fx(name: 'door-open' | 'door-close' | 'door-knock' | 'door-kick' | 'door-break' | 'paper' | 'ui-click' | 'quest-done', d = 0, vol = 0.5) {
    if (!this.ac || !this.on) return;
    const n = name === 'paper' ? 'paper-1' : name;
    if (d > 14) return;
    this.once(this.bufs.get(n), null, d, vol / (1 + d * 0.25), 0.96 + Math.random() * 0.08, this.master);
  }

  private bufsOf(prefix: string) { return [...this.bufs.entries()].filter(([k]) => k.startsWith(prefix)).map(([, b]) => b); }

  /** A source at (x, y) in tiles — or, with no place, straight to the ear (his own steps, his car). */
  private source(at: { x: number; y: number } | null, out: AudioNode = this.street): Src {
    const ac = this.ac!;
    const air = ac.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 16000;
    const gain = ac.createGain();
    air.connect(gain);
    let panner: PannerNode | null = null;
    if (at) {
      panner = ac.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 2.5;
      panner.rolloffFactor = 1.1;
      panner.maxDistance = 200;
      this.place(panner, at.x, at.y);
      gain.connect(panner).connect(out);
    } else gain.connect(out);
    return { gain, air, out, panner };
  }
  private place(p: PannerNode, x: number, y: number) {
    const t = this.ac!.currentTime;
    if (p.positionX) { p.positionX.setTargetAtTime(x, t, 0.03); p.positionY.value = 0; p.positionZ.setTargetAtTime(y, t, 0.03); }
    else p.setPosition(x, 0, y);
  }
  private play(buf: Buf | undefined, s: Src, vol: number, rate = 1, loop = false): AudioBufferSourceNode | null {
    if (!buf) return null;
    const src = this.ac!.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.playbackRate.value = rate;
    s.gain.gain.value = vol;
    src.connect(s.air);
    // Loops start anywhere in themselves, so two cars of one recording never phase together.
    src.start(this.ac!.currentTime, loop ? Math.random() * buf.duration : 0);
    src.onended = () => (s.panner ?? s.gain).disconnect();
    return src;
  }
  /** A one-off at a place. */
  private once(buf: Buf | undefined, at: { x: number; y: number } | null, d: number, vol: number, rate = 1, out: AudioNode = this.street) {
    if (!buf) return;
    const s = this.source(at, out);
    s.air.frequency.value = airAt(d);
    this.play(buf, s, vol, rate);
  }
  private fade(gain: GainNode, srcs: AudioBufferSourceNode[]) {
    const t = this.ac!.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.2);
    for (const s of srcs) s.stop(t + 1);
  }

  tick(dt: number, h: Heard) {
    const ac = this.ac;
    if (!ac || !this.bufs.size) return;
    const now = ac.currentTime;
    const hr = h.hour;
    // 1 by day, 0 at night; the town wakes at six and settles from nine at night.
    const day = smooth(5.5, 8, hr) * (1 - smooth(20, 23.5, hr));
    const fast = h.pace > 2.5;
    const held = h.driving || h.riding;

    // The ear goes with him.
    const L = ac.listener;
    if (L.positionX) { L.positionX.setTargetAtTime(h.x, now, 0.03); L.positionY.value = 0; L.positionZ.setTargetAtTime(h.y, now, 0.03); }
    else L.setPosition(h.x, 0, h.y);

    // Indoors: the street through the walls (higher floors hear less of it) over the room's hum.
    // In a car: the street through the glass, the car itself loud.
    const shut = held ? 'car' : h.inside ? 'in' : 'out';
    if (this.shut !== shut) {
      this.shut = shut;
      this.wall.frequency.setTargetAtTime(shut === 'out' ? 18000 : shut === 'car' ? 900 : 650, now, 0.12);
      this.street.gain.setTargetAtTime(shut === 'out' ? 1 : shut === 'car' ? 0.4 : 0.45 / (1 + h.floor * 0.35), now, 0.12);
      this.room.gain.setTargetAtTime(shut === 'in' ? 1 : 0, now, 0.2);
      this.cabin.gain.setTargetAtTime(shut === 'car' ? 1 : 0, now, 0.15);
    }

    // ---- beds ----
    let near = 0;
    for (const c of h.cars) if (Math.hypot(c.x - h.x, c.y - h.y) < 14) near++;
    const busy = clamp(0.55 + near * 0.06, 0.55, 1);
    const wet = WEATHER === 'rain';
    const set = (n: string, v: number, tc?: number) => this.beds.get(n)?.tick(v, tc);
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

    // ---- his car: the engine by its speed, the road under it ----
    const k = clamp(Math.abs(h.carSpeed) / 150, 0, 1.3);
    const engine = this.inCar.get('engine-cabin'), road = this.inCar.get('cabin-drive');
    if (engine) { engine.gain.gain.setTargetAtTime(held ? 0.45 + k * 0.25 : 0, now, 0.1); engine.src.playbackRate.setTargetAtTime(0.75 + k * 0.75, now, 0.1); }
    if (road) { road.gain.gain.setTargetAtTime(held ? clamp(k * 1.4, 0, 1) * 0.8 : 0, now, 0.15); road.src.playbackRate.setTargetAtTime(0.9 + k * 0.15, now, 0.15); }

    // ---- the cars around him ----
    const seen = new Set<object>();
    const ranked: { c: HeardCar; d: number; vx: number; vy: number; sp: number }[] = [];
    for (const c of h.cars) {
      seen.add(c.id);
      const prev = this.last.get(c.id);
      this.last.set(c.id, { x: c.x, y: c.y });
      const d = Math.hypot(c.x - h.x, c.y - h.y);
      // Real seconds: the traffic keeps the clock's pace.
      const vx = prev && dt > 0 ? (c.x - prev.x) / dt : 0, vy = prev && dt > 0 ? (c.y - prev.y) / dt : 0;
      // A jump (a car re-placed, a fast clock) is no speed.
      const sp = Math.hypot(vx, vy) > 60 ? 0 : Math.hypot(vx, vy);
      ranked.push({ c, d, vx, vy, sp });
    }
    ranked.sort((a, b) => a.d - b.d);
    const heard = new Set(fast ? [] : ranked.slice(0, VOICES).filter((r) => r.d < 30).map((r) => r.c.id));
    for (const [id, v] of this.voices) if (!heard.has(id)) { this.fade(v.gain, [v.engine, v.tyres]); this.voices.delete(id); }
    for (const r of ranked) {
      const { c, d } = r;
      if (heard.has(c.id)) {
        let v = this.voices.get(c.id);
        if (!v) v = this.carVoice(c) ?? undefined;
        if (!v) continue;
        // Speed, smoothed: a car does not jump from 0 to 40 between two frames.
        v.sp += (r.sp - v.sp) * clamp(dt * 4, 0, 1);
        // Doppler: coming closer — higher, going away — lower.
        const vr = d > 0.01 ? ((c.x - h.x) * r.vx + (c.y - h.y) * r.vy) / d : 0;
        const dop = clamp(SOUND_SPEED / (SOUND_SPEED + vr * M_PER_TILE), 0.85, 1.15);
        const run = clamp(v.sp / 9, 0, 1.4);
        v.engine.playbackRate.setTargetAtTime(v.base * (0.85 + run * 0.55) * dop, now, 0.05);
        v.tyres.playbackRate.setTargetAtTime((0.85 + run * 0.3) * dop, now, 0.05);
        const eng = (0.22 + 0.1 * c.loud) * (0.6 + run * 0.5);
        v.gain.gain.setTargetAtTime(eng, now, 0.08);
        v.tyreGain.gain.setTargetAtTime(Math.pow(clamp(v.sp / 8, 0, 1.3), 1.3) * (wet || WINTER ? 1.1 : 0.85), now, 0.08);
        v.air.frequency.setTargetAtTime(airAt(d), now, 0.05);
        this.place(v.panner!, c.x, c.y);
      }
      // Sirens carry far.
      let s = this.sirens.get(c.id);
      if (c.siren && d < 45 && !s && this.sirens.size < 2) {
        const src = this.source(c);
        const node = this.play(this.bufs.get(c.police ? 'siren-police' : 'siren-ambulance'), src, 0.9, 1, true);
        if (node) { s = { ...src, src: node }; this.sirens.set(c.id, s); }
      }
      if (s) {
        if (!c.siren || d >= 48) { this.fade(s.gain, [s.src]); this.sirens.delete(c.id); }
        else { this.place(s.panner!, c.x, c.y); s.air.frequency.setTargetAtTime(airAt(d * 0.6), now, 0.1); }
      }
    }
    for (const id of [...this.last.keys()]) if (!seen.has(id)) {
      this.last.delete(id);
      const s = this.sirens.get(id); if (s) { this.fade(s.gain, [s.src]); this.sirens.delete(id); }
    }

    // A horn from a car in the traffic near him, more of them by day.
    if (now > this.nextHorn) {
      this.nextHorn = now + 18 + Math.random() * (day > 0.5 ? 35 : 120);
      const close = ranked.filter((r) => r.d < 20);
      if (close.length && !fast) {
        const r = pick(close);
        this.once(pick(this.bufsOf('horn')), r.c, r.d, 0.7, 0.95 + Math.random() * 0.1);
      }
    }
    // A far dog at night; crows over the winter roofs by day — somewhere off among the houses.
    const far = () => { const a = Math.random() * Math.PI * 2, r = 25 + Math.random() * 20; return { x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r }; };
    if (now > this.nextFar) {
      this.nextFar = now + 30 + Math.random() * 60;
      if (day < 0.4) this.once(pick(this.bufsOf('dog')), far(), 35, 0.9, 0.9 + Math.random() * 0.15);
    }
    if (WINTER && now > this.nextCrow) {
      this.nextCrow = now + 25 + Math.random() * 50;
      if (day > 0.5) this.once(pick(this.bufsOf('crow')), far(), 15, 0.9, 0.92 + Math.random() * 0.16);
    }
    for (const b of h.barks) this.once(pick(this.bufsOf('dog')), b, Math.hypot(b.x - h.x, b.y - h.y), 0.7, 0.95 + Math.random() * 0.15);
    for (const s of h.shots) this.once(this.bufs.get('gunshot'), s, Math.hypot(s.x - h.x, s.y - h.y) * 0.5, 1.6, 1, this.master);

    // ---- him ----
    // Getting in or out of a car: a door.
    if (held !== this.wasHeld) { this.wasHeld = held; this.once(this.bufs.get('car-door'), null, 0, 0.4, 0.95 + Math.random() * 0.1, this.master); }
    // Steps: one every half stride. Snow crunches only where it lies deep.
    const n = Math.floor(h.phase / Math.PI);
    if (n !== this.step) {
      this.step = n;
      if (h.moving && !held) {
        const snow = !h.inside && h.snow > DEEP;
        this.once(pick(this.bufsOf(snow ? 'step-snow' : 'step-hard')), null, 0, (h.running ? 0.32 : 0.2) * (h.inside ? 0.8 : 1), 0.92 + Math.random() * 0.16, this.master);
      }
    }
  }

  private carVoice(c: HeardCar): CarVoice | null {
    const eng = this.bufs.get('engine-out'), tyr = this.bufs.get('tyres-out');
    if (!eng || !tyr) return null;
    const s = this.source(c);
    const ac = this.ac!;
    // The tyres: their own gain into the same place; wet roads hiss.
    const tyreGain = ac.createGain();
    tyreGain.gain.value = 0;
    let into: AudioNode = tyreGain;
    if (WEATHER === 'rain') {
      const hiss = ac.createBiquadFilter();
      hiss.type = 'highshelf'; hiss.frequency.value = 2500; hiss.gain.value = 7;
      hiss.connect(tyreGain);
      into = hiss;
    }
    tyreGain.connect(s.air);
    const engine = this.play(eng, s, 0, 1, true)!;
    const tyres = ac.createBufferSource();
    tyres.buffer = tyr;
    tyres.loop = true;
    tyres.connect(into);
    tyres.start(ac.currentTime, Math.random() * tyr.duration);
    // Each car its own engine: a little higher or lower, a van or a truck lower still.
    const base = (c.heavy ? 0.7 : 0.9) + Math.random() * 0.25 + (c.loud >= 4 ? 0.12 : 0);
    const v: CarVoice = { ...s, engine, tyres, tyreGain, base, sp: 0, d: 0, x: c.x, y: c.y };
    this.voices.set(c.id, v);
    return v;
  }
}

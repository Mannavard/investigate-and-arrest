/**
 * What people say instead of the truth, what breaks it, and how they give it up. The facts are the case's (secret.ts,
 * the killer's `claim`): nothing is made up here, only told.
 *
 * Whoever lies tells another evening (`stays`), and the two of a pair bear each other out. When the notes have something
 * about a man, the talk has a question with it (`asks`): a recording, somebody's words of him, his fingers on her things.
 * The question comes of the note, never of who he is or whether he lies, so by itself it gives nothing away. An
 * innocent answers with his secret and says who can bear it out; the killer has a new excuse, with nobody in it.
 *
 * Draft wording.
 */
import { evening, sawOf, tallWord, witnessesFor, type Note, type Tag } from './case';
import type { Answer, CaseUI } from './caseui';
import { MW, SPEED, type Person, type Stay } from './gen';
import { kindIn, type Kind, type Topic } from './grill';
import { findPath, locate, realize } from './move';
import { pastOf } from './past';
import { oldLine, type Proof, type Secret } from './secret';
import { carpet, hasOne, sledgeOn, tellsOfSled } from './sledge';
import { nameIn, placeIn } from './speech';
import { whyNot } from './swab';
import { he, hhmm } from './words';

/** `own`: who have given their secret up; `half`: who own to going out and no more; `sorry`: the excuses given («<person>:where», «<person>:flat»). */
export interface TruthSave { own: number[]; half: number[]; sorry: string[] }
export interface Ask { key: string; text: string; short?: string; ask: () => Answer }
/** What an interrogation needs of it (grill.ts): the truth behind his words, by topic, and which notes break them. */
export interface Hid { where?: string; flat?: string; /** Said along with his evening. */ more?: string; breaks: (n: Note) => Topic[] }
/** The one who lies, and what of: his own secret, or he is the one who went out in somebody else's. */
interface Lie { s: Secret; goer: boolean }

const BEFORE: Record<Kind, string> = { soft: 'Я скажу. Только не кричите. ', hot: 'Да что вы прицепились! Хорошо! ', sly: 'Скажу, если это останется между нами. ', cold: '', gang: 'Допустим. ' };
/** The killer's, when he is shown to have been out: nothing in it can be checked. */
const WALKED: Record<Kind, (p: Person) => string> = {
  soft: (p) => `Я… да, ${he(p, 'выходил', 'выходила')}. Просто подышать. ${he(p, 'Один', 'Одна')}, никого не ${he(p, 'встретил', 'встретила')}. Я ${he(p, 'испугался', 'испугалась')}, что вы не так поймёте.`,
  hot: (p) => `Да, ${he(p, 'выходил', 'выходила')}! Проветриться! ${he(p, 'Один', 'Одна')}! По улице ходить запрещено?!`,
  sly: (p) => `${he(p, 'Забыл', 'Забыла')} сказать: ${he(p, 'выходил', 'выходила')} пройтись. ${he(p, 'Один', 'Одна')}, без цели. С памятью у всех бывает.`,
  cold: (p) => `Никуда. Просто ${he(p, 'шёл', 'шла')}. Никого не ${he(p, 'встретил', 'встретила')}.`,
  gang: (p) => `${he(p, 'Гулял', 'Гуляла')}. ${he(p, 'Один', 'Одна')}.`,
};

export class Truth {
  private own = new Set<number>();
  private half = new Set<number>();
  private sorry = new Set<string>();

  constructor(private ui: CaseUI) {}
  save(): TruthSave { return { own: [...this.own], half: [...this.half], sorry: [...this.sorry] }; }
  load(s: TruthSave | undefined) { this.own = new Set(s?.own); this.half = new Set(s?.half); this.sorry = new Set(s?.sorry); }

  private get k() { return this.ui.k; }
  private get city() { return this.ui.h.city; }
  /** Only in a case that goes by the people's history: one under way from before it stays as it was. */
  get on() { return !!this.k.secrets; }

  // ---- who lies ----

  private part(p: Person): Lie | null {
    for (const s of this.k.secrets ?? []) { if (s.p === p) return { s, goer: false }; if (s.theirs && s.other === p) return { s, goer: true }; }
    return null;
  }
  /** What he still keeps to himself. */
  private lie(p: Person): Lie | null { return this.own.has(p.id) ? null : this.part(p); }
  /** The two who say the same: one covers for the other. */
  private pair(p: Person): Person | null { const s = this.part(p)?.s; return s?.kind === 'covers' ? (s.p === p ? s.other! : s.p) : null; }

  private walks = new Map<number, Stay[]>();
  /** His evening with a walk in it and nothing more: from his own door and back, when he was really out. */
  private walked(p: Person, base: Stay[], dep: number, back: number): Stay[] {
    const had = this.walks.get(p.id);
    if (had) return had;
    const { city } = this, segs = realize(city, { ...p, stays: base, segs: null }).filter((s) => s.k === 'stay');
    const at = (t: number) => segs.findIndex((s) => s.t0 <= t && t < s.t1), j = at(dep), m = at(back), from = base[j]?.place;
    if (j < 0 || m < 0 || from.k !== 'in') return base;
    const path = findPath(city, city.buildings[from.b].door, this.k.b.door), i = path[Math.min(40, path.length >> 1)], x = i % MW, W = Math.min(40, path.length >> 1) / SPEED + 60;
    const out: Stay[] = [...base.slice(0, j), { place: from, until: dep }, { place: { k: 'out', x: x + 0.5, y: (i - x) / MW + 0.5, what: 'гуляет' }, until: Math.max(dep + W + 60, back - W) }, { ...base[m] }, ...base.slice(m + 1)];
    this.walks.set(p.id, out);
    return out;
  }
  /** The evening he tells; none: as it was. */
  stays(p: Person): Stay[] | undefined {
    const { k } = this;
    if (p === k.killer) return this.sorry.has(`${p.id}:where`) || this.half.has(p.id) ? this.walked(p, k.claim, k.dep, k.back) : k.claim;
    const l = this.lie(p);
    if (!l) return undefined;
    const claim = l.goer ? l.s.theirs!.claim : l.s.claim, trip = l.goer ? l.s.theirs!.trip : l.s.trip;
    return claim && trip && this.half.has(p.id) ? this.walked(p, claim, trip.dep, trip.back) : claim;
  }
  private masks = new WeakMap<Stay[], Person>();
  /** Himself, where he says he was. */
  private mask(p: Person): Person {
    const st = this.stays(p);
    if (!st) return p;
    let m = this.masks.get(st);
    if (!m) this.masks.set(st, (m = { ...p, stays: st, segs: null }));
    return m;
  }
  /** Changes when he has another evening to tell: he may be asked for it anew. */
  stage(p: Person) { return this.own.has(p.id) ? '+' : this.sorry.has(`${p.id}:where`) || this.half.has(p.id) ? '~' : ''; }

  // ---- what others say of it ----

  /** Who can bear him out, as he and they would have it. */
  witnesses(p: Person, a: number, b: number, now: number): Person[] {
    const other = this.pair(p), as = other && (this.lie(p) || this.lie(other)) ? (q: Person) => (q === other ? this.mask(q) : q) : undefined;
    return witnessesFor(this.city, p, a, b, now, this.stays(p), as).filter((q) => !this.hushed(p, q));
  }
  /** What he would not say of himself: whom he was with, while one of them still keeps it. */
  private hushed(p: Person, q: Person) {
    return (this.k.secrets ?? []).some((s) => {
      const goer = s.theirs ? s.other! : s.p, host = s.theirs ? s.theirs.with : s.other, kind = s.theirs?.kind ?? s.kind;
      return kind === 'affair' && !this.own.has(goer.id) && ((goer === p && host === q) || (goer === q && host === p));
    });
  }
  /** Nobody of her own within earshot. */
  private alone(p: Person) {
    const { city } = this, now = this.ui.h.now(), w = locate(city, p, now);
    return !city.people.some((q) => {
      if (q === p || q.gone || q.home === null || q.home !== p.home) return false;
      const v = locate(city, q, now);
      return v.b === w.b && v.f === w.f && Math.hypot(v.x - w.x, v.y - w.y) < 7 && v.place?.act !== 'sleep';
    });
  }
  /**
   * What he says of another's evening. `clash`: had that one's own words been true, he would have said something else.
   * `whole`: nothing more is to be said of what they are to each other.
   */
  sees(p: Person, s: Person, a: number, b: number, now: number): { text: string; tags: Tag[]; clash: boolean; whole?: boolean } | null {
    const { k, city } = this;
    if (p === k.killer) return null;
    const mine = this.lie(p), other = this.pair(p) === s;
    if (mine && !mine.goer && other) return { text: mine.s.lie, tags: [], clash: false, whole: true };
    for (const x of k.secrets ?? []) {
      const goer = x.theirs ? x.other! : x.p, w = x.proofs.find((q) => q.by === 'word' && q.breaks && !q.saw && q.who === p.id);
      if (goer !== s || p === goer || !w) continue;
      if ((x.theirs?.kind ?? x.kind) === 'affair' && !this.alone(p)) return { text: `Не при всех. Подойдите, когда я буду ${he(p, 'один', 'одна')}.`, tags: [], clash: false, whole: true };
      return { text: w.text, tags: [], clash: true };
    }
    if (this.hushed(p, s)) return null;
    const A = this.mask(p), both = other && (mine || this.lie(s)), real = sawOf(city, A, both ? this.mask(s) : s, a, b, now, k.tk);
    if (!real) return null;
    return { ...real, clash: !both && this.mask(s) !== s && sawOf(city, A, this.mask(s), a, b, now, k.tk)?.text !== real.text };
  }
  /** s is out on what he keeps from his own: they do not know where, and whoever covers for him does not say till it is out. */
  away(p: Person, s: Person, now: number): boolean {
    return (this.k.secrets ?? []).some((x) => {
      const trip = x.theirs ? (x.other === s ? x.theirs.trip : x.p === s ? x.trip : undefined) : x.p === s ? x.trip : undefined;
      return !!trip && trip.dep <= now && now < trip.back && !(this.pair(p) === s && this.own.has(p.id));
    });
  }
  /** What he tells when asked if he saw anything: somebody at a neighbour's, that evening or another day. */
  saw(p: Person): string[] { return this.sights().filter((x) => x.proof.who === p.id).map((x) => x.proof.text); }
  private sights(): { s: Secret; goer: Person; proof: Proof }[] {
    return (this.k.secrets ?? []).flatMap((s) => s.proofs.filter((x) => x.saw).map((proof) => ({ s, goer: s.theirs ? s.other! : s.p, proof })));
  }

  // ---- what he is asked with it in hand ----

  private said(p: Person, what: string) { return this.ui.wasAsked(`${p.id}:${what}`); }
  /** At that time, by his own words, he was under a roof: the recording says otherwise. */
  private under(p: Person, t: number) {
    const segs = realize(this.city, this.mask(p));
    return [t - 60, t, t + 60].every((x) => { const g = segs.find((q) => q.t0 <= x && x < q.t1); return !!g && (g.k === 'iwalk' || (g.k === 'stay' && g.place.k === 'in')); });
  }
  /** The recording of him to ask about: one that argues with his words, else the nearest to the hour of the killing. */
  private shot(p: Person) {
    const { ui, k } = this, s = ui.tapes.subOf(p);
    if (!s || s.state !== 'note' || !s.face) return null;
    const list = s.hits.map((h) => ({ h, clash: this.under(p, h.t) })).sort((x, y) => Number(y.clash) - Number(x.clash) || Math.abs(x.h.t - k.tk) - Math.abs(y.h.t - k.tk));
    return list[0] ? { ...list[0], eye: ui.tapes.eyes[list[0].h.cam] } : null;
  }
  private noteOf(key: string) { return this.ui.notes.find((n) => n.key === key); }
  private words(p: Person) { return this.ui.notes.filter((n) => n.of?.p === p.id); }

  /** The questions his notes give for this man. The same for whoever they fit. */
  asks(p: Person): Ask[] {
    const { ui, k, city } = this, V = k.victim;
    if (!this.on || p === V) return [];
    const out: Ask[] = [], where = this.said(p, 'where:'), flat = this.said(p, 'last'), Vgen = nameIn(V, 'gen');
    if (this.half.has(p.id)) out.push({ key: 'press', text: 'Куда именно вы ходили? Кто это подтвердит?', ask: () => this.give(p, true) ?? this.walk(p) });

    const shot = where ? this.shot(p) : null;
    if (shot) {
      const { h, eye } = shot, at = hhmm(h.t);
      out.push({ key: `shot:${h.cam}-${Math.round(h.t)}`, text: `Вас сняла камера в ${at}, ${eye.name}. Куда вы шли?`, short: `Куда вы шли в ${at}? Вас сняла камера.`, ask: () => this.out(p, h.t) });
    }
    if (where) {
      const w = this.words(p).filter((n) => !this.said(p, `word:${n.id}`)).sort((x, y) => Number(y.of!.clash) - Number(x.of!.clash))[0] ?? this.words(p)[0];
      if (w) out.push({ key: `word:${w.id}`, text: `${w.src} говорит: «${w.of!.text}» Это так?`, short: `Это так? (${w.src} о вас)`, ask: () => (w.of!.clash ? this.out(p, null) : { text: 'Так и было.', tags: [] }) });
      // Someone filmed as he goes into the house where this one lives.
      const b = p.home === null ? -1 : city.units[p.home].b;
      for (const g of ui.tapes.noted) {
        const q = g.p, r = q === p || !g.face || !ui.tapes.named(q) || q.home === null || city.units[q.home].b === b ? null : g.hits.map((x) => ui.tapes.passOf(q, x)).find((x) => x?.into === b);
        if (r) out.push({ key: `guest:${q.id}`, text: `В ${hhmm(r.t)} в ваш дом ${he(q, 'вошёл', 'вошла')} ${q.name}. К вам?`, ask: () => this.guest(p, q) });
      }
    }
    // What he said of those at home with him, and what there is of them since.
    for (const s of city.people) {
      if (s === p || s.home === null || s.home !== p.home || !this.said(p, `about:${s.id}`)) continue;
      const sub = ui.tapes.subOf(s), film = sub?.state === 'note' && sub.face ? sub.hits[0] : null, w = this.words(s).filter((n) => Number(n.key.split(':')[1]) !== p.id && n.of!.clash)[0], own = this.own.has(s.id);
      if (!film && !w && !own) continue;
      out.push({
        key: `kin:${s.id}`, text: film ? `${s.name} на снимке с камеры, ${hhmm(film.t)}. Вы мне всё ${he(s, 'о нём', 'о ней')} рассказали?` : `Мне говорят о ${he(s, 'нём', 'ней')} другое. Вы мне всё рассказали?`,
        short: `Вы всё рассказали? (${s.name})`,
        ask: () => (this.pair(p) === s && this.give(p)) || { text: this.own.has(p.id) && this.pair(p) === s ? 'Теперь всё. Простите.' : 'Всё, что знаю. Мне добавить нечего.', tags: [] },
      });
    }

    if (where && sledgeOn(k)) out.push(...this.sledAsks(p));
    const card = ui.printCard(p.id);
    if (flat && card?.found.length) out.push({
      key: `prints:${card.found.length}`, text: `Ваши отпечатки у ${Vgen}: ${card.found.join(', ')}. Откуда они там?`, short: `Откуда у ${Vgen} ваши отпечатки?`,
      ask: () => (this.part(p)?.s.kind === 'visited' && this.give(p)) || this.touched(p),
    });
    const came = k.secrets!.find((s) => s.kind === 'visited' && s.p === p && s.message);
    if (came && flat && !this.own.has(p.id)) {
      const chat = this.noteOf(`phone:${came.message!.text}`), leaf = this.noteOf(`visit:${p.id}`);
      if (chat || leaf) out.push({
        key: 'letter', text: chat ? `В телефоне ${Vgen} сообщение вам. ${chat.text.slice(chat.text.indexOf('«'))} Это правда?` : `У ${Vgen} записано: ${leaf!.text} Вы приходили?`,
        short: chat ? 'В телефоне сообщение вам. Это правда?' : 'Вы у жертвы записаны. Приходили?', ask: () => this.give(p)!,
      });
    }
    for (const x of this.sights()) {
      // Of someone nobody could name: put to everyone it may be.
      if (!(x.s.kind === 'visited' ? flat : where) || x.proof.who === p.id || p.sex !== x.goer.sex || tallWord(p.height, false) !== tallWord(x.goer.height, false)) continue;
      const n = ui.notes.find((q) => q.key.startsWith(`talk:${x.proof.who}:saw:`) && q.text.includes(x.proof.text));
      if (n) out.push({ key: `like:${x.goer.id}`, text: `${n.src} говорит: «${x.proof.text}» Похоже на вас.`, short: `Соседи описали похожего на вас. Это были вы?`, ask: () => (x.goer === p && this.give(p)) || { text: this.own.has(p.id) && x.goer === p ? `Да, это ${he(p, 'был', 'была')} я. Я же ${he(p, 'рассказал', 'рассказала')}.` : 'Нет, не я. Мало ли похожих.', tags: [] } });
    }
    if ((where || flat) && this.noteOf(`lab:shoes:${p.id}`)?.tags.length) out.push({
      key: 'sole', text: `След у порога ${Vgen} от ваших ботинок.`, ask: () => this.give(p, true) ?? { text: this.own.has(p.id) ? `От моих. Я ${he(p, 'рассказал', 'рассказала')}, как было.` : 'Таких ботинок в городе сотня. Мало ли кто там ходил.', tags: [] },
    });
    if (this.wallet(p) && this.noteOf(`search:${p.id}`)) out.push({ key: 'wallet', text: `Откуда у вас дома кошелёк ${Vgen}?`, ask: () => this.give(p, true) ?? { text: `Я же ${he(p, 'сказал', 'сказала')}. ${he(p, 'Взял', 'Взяла')} и ${he(p, 'ушёл', 'ушла')}.`, tags: [] } });
    // Of his own life, come upon in his home (home.ts): asked of whoever has such a thing.
    const lies = (what: string) => ui.notes.some((n) => n.key.startsWith('look:') && new RegExp(`:(${what}):${p.id}$`).test(n.key));
    if (where && lies('letters|letter|photo|guest')) out.push({ key: 'own:love', text: 'У вас дома письма, снимок, чужие вещи. Кто это?', short: 'Чьи письма и вещи у вас дома?', ask: () => this.owned(p, 'affair') });
    if (where && lies('cards|side')) out.push({ key: 'own:side', text: 'Я кое-что нашёл у вас дома. Чем вы заняты по вечерам?', ask: () => this.owned(p, 'side') });
    if (ui.refused.has(p.id)) out.push({ key: 'why', text: 'Почему отказываетесь?', ask: () => ({ text: whyNot(k, city, p), tags: [] }) });
    const [old] = pastOf(city, p).old;
    if (old && ui.refused.has(p.id)) out.push({
      key: 'base', text: `В базе отдела за вами старое дело. ${oldLine(old)} Поэтому не сдаёте образец?`, short: 'Не сдаёте образец из-за старого дела?',
      ask: () => (this.part(p)?.s.kind === 'police' && this.give(p)) || { text: 'Это давно закрыто и к вашему делу не относится. Мой ответ тот же.', tags: [] },
    });
    return out;
  }
  /** Of a sled: whether he has one; then of the recording with it, and of the one found where he said there was none. */
  private sledAsks(p: Person): Ask[] {
    const { ui, k, city } = this, out: Ask[] = [], has = hasOne(k, city, p, kindIn(k, p)), mine = this.sorry.has(`${p.id}:sled`);
    const own = (): Answer => { this.sorry.add(`${p.id}:sled`); return { text: carpet(kindIn(k, p), p), tags: [] }; };
    out.push({ key: 'sled', text: 'У вас есть санки?', ask: () => ({ text: mine ? `Есть. Я же ${he(p, 'говорил: отвозил', 'говорила: отвозила')} старый ковёр.` : has, tags: [] }) });
    if (ui.notes.some((n) => n.key === `cam:${p.id}` && n.text.includes('санками'))) out.push({ key: 'sledshot', text: 'На записи вы тянете санки. Что вы на них везли?', ask: own });
    if (!mine && this.said(p, 'sled') && !/^Есть/.test(has)) {
      const found = ui.notes.find((n) => tellsOfSled(k, city, n) && n.kind !== 'cam');
      if (found) out.push({ key: 'sledhome', text: found.kind === 'talk' ? `${found.src} говорит, что санки у вас есть. Почему вы сказали «нет»?` : 'Санки стоят у вас дома. Почему вы сказали «нет»?', short: 'Почему вы сказали, что санок нет?', ask: own });
    }
    return out;
  }
  /** The same for an interrogation (grill.ts). */
  sled(p: Person) {
    const { k, city } = this, kind = kindIn(k, p);
    return sledgeOn(k) ? { kind, has: hasOne(k, city, p, kind), owned: this.sorry.has(`${p.id}:sled`), tells: (n: Note) => p === k.killer && tellsOfSled(k, city, n) } : undefined;
  }
  /** Asked of what lies in his home: it is what he hides of that evening, or it is not. */
  private owned(p: Person, kind: 'affair' | 'side'): Answer {
    const l = this.lie(p), mine = l && (l.goer ? l.s.theirs!.kind : l.s.kind) === kind;
    return (mine && this.give(p)) || { text: mine && this.own.has(p.id) ? `Я уже всё ${he(p, 'рассказал', 'рассказала')}.` : 'Это моя личная жизнь. К вашему делу она не относится.', tags: [] };
  }
  /** Her wallet is at his home: who came in after the killer took it. */
  wallet(p: Person) { return !!this.k.secrets?.some((s) => s.kind === 'found' && s.p === p); }

  // ---- what he answers ----

  /** Shown to have been out, at `t` if by a recording. */
  private out(p: Person, t: number | null): Answer {
    const a = he(p, '', 'а');
    if (t !== null && !this.under(p, t)) {
      if (this.stage(p) === '~') return { text: `Я же ${he(p, 'сказал: вышел', 'сказала: вышла')} пройтись.`, tags: [] };
      const next = evening(this.city, p, t, t + 3 * 3600, this.stays(p)).find((e) => e.t0 >= t - 60);
      return { text: `Это я, да. ${!next ? `Просто ${he(p, 'шёл', 'шла')} по улице.` : next.key === 'home' ? `${he(p, 'Возвращался', 'Возвращалась')} домой.` : `${(next.began ?? next.went).replace(/^./, (c) => c.toUpperCase())}.`}`, tags: [] };
    }
    if (p === this.k.killer) return this.sorry.has(`${p.id}:where`) ? { text: `Я уже сказал${a}: выходил${a} пройтись. Больше добавить нечего.`, tags: [] } : this.cool(p) ?? this.walk(p);
    return this.cool(p) ?? this.give(p) ?? { text: `Я уже всё рассказал${a}.`, tags: [] };
  }
  /** The cold own to what is proven and not a word more. */
  private cool(p: Person): Answer | null {
    const l = this.lie(p), went = p === this.k.killer || (l && (l.goer || (l.s.trip && l.s.kind !== 'covers')));
    if (!went || this.half.has(p.id) || kindIn(this.k, p) !== 'cold') return null;
    this.half.add(p.id);
    return { text: `Да, это ${he(p, 'был', 'была')} я. Я ${he(p, 'выходил', 'выходила')}. К вашему делу это не относится.`, tags: [], eve: true };
  }
  private walk(p: Person): Answer {
    this.half.delete(p.id);
    this.sorry.add(`${p.id}:where`);
    return { text: WALKED[kindIn(this.k, p)](p), tags: [], eve: true };
  }
  /** His fingers are there: another day, he says, and which he does not remember. */
  private touched(p: Person): Answer {
    const a = he(p, '', 'а'), l = this.part(p), guilty = p === this.k.killer;
    if (l && this.own.has(p.id)) return { text: l.s.kind === 'found' ? `С того вечера. Я держал${he(p, 'ся', 'ась')} за дверь.` : l.s.kind === 'visited' ? `С того дня. Я же рассказал${a}.` : `Заходил${a} на той неделе, я же говорю.`, tags: [] };
    if (!guilty && l?.s.kind !== 'found') return { text: `Я же говорю: заходил${a} на той неделе. Конечно, что-то осталось.`, tags: [] };
    const again = this.sorry.has(`${p.id}:flat`);
    this.sorry.add(`${p.id}:flat`);
    return { text: again ? `Я же сказал${a}: заходил${a} на днях.` : `Ну, заходил${a} на днях. На минуту. Какой это был день, уже не помню.`, tags: [] };
  }
  /** Whether somebody seen to go in went to him. */
  private guest(p: Person, q: Person): Answer {
    const l = this.lie(p);
    if (l && !l.goer && l.s.theirs?.with === p && l.s.other === q) return this.give(p)!;
    const here = q.stays.some((s) => s.place.k === 'in' && s.place.unit === p.home);
    return { text: here ? `Ко мне. ${he(q, 'Заходил', 'Заходила')} в гости.` : 'Нет, не ко мне.', tags: [] };
  }

  /** The secret itself, in the words of whoever keeps it, and who bears it out. */
  private story(l: Lie): { text: string; who: Person[]; check: string } {
    const { s, goer } = l, { city, ui } = this, P = city.people, name = (q: Person) => `Спросите ${nameIn(q, 'acc')}${q.job && s.kind === 'side' && q.job.b !== null ? `, ${he(q, 'он', 'она')} там работает` : ''}.`;
    if (goer) {
      const { trip, with: w, kind } = s.theirs!, p = s.other!, pl = trip.place, at = pl.k === 'in' ? placeIn(city.buildings[pl.b].name, 'where') : '';
      const text = kind === 'affair' ? `${he(p, 'Я был', 'Я была')} у ${nameIn(w, 'gen')}. Только дома об этом не говорите.`
        : pl.what.startsWith('подрабатывает') ? `${he(p, 'Подрабатывал', 'Подрабатывала')} ${at}. Без бумаг, поэтому и ${he(p, 'молчал', 'молчала')}. Спросите ${nameIn(w, 'acc')}.` : `Карты, ${at}. Дома об этом не знают. Спросите ${nameIn(w, 'acc')}.`;
      return { text, who: [w], check: w.name };
    }
    const heard = s.proofs.find((x) => x.by === 'word' && x.clears), q = heard && P[heard.who!], truth = s.truth.replace(/^(Хорошо|Ладно)\. /, '');
    if (s.kind === 'visited' || s.kind === 'found') {
      return { text: `${truth} ${s.kind === 'visited' ? 'Соседи меня видели, спросите.' : 'Дверь за мной хлопнула, соседи должны были слышать.'}`, who: [], check: q && ui.introduced(q) ? q.name : 'соседи' };
    }
    if (s.kind === 'police') return { text: `${truth}${q ? ` А где ${he(s.p, 'был', 'была')} в тот вечер, скажет ${q.name}.` : ''}`, who: q ? [q] : [], check: q ? q.name : 'записи камер' };
    return { text: `${truth}${s.kind === 'side' ? ` ${name(s.other!)}` : ''}`, who: [s.other!], check: s.other!.name };
  }
  /** He gives it up; null: he has nothing to give, or has done it already. */
  private give(p: Person, pressed = false): Answer | null {
    const l = this.lie(p);
    if (!l || p === this.k.killer) return null;
    const st = this.story(l), kind = kindIn(this.k, p);
    this.own.add(p.id);
    this.half.delete(p.id);
    // Nothing more to be afraid of: he will give a sample, and his «no» is a ground no longer.
    this.ui.refused.delete(p.id);
    // Whom he went out on, or who has lied for him: his words break theirs now.
    const other = l.goer ? l.s.p : l.s.theirs ? l.s.other! : null;
    return {
      text: `${pressed && kind === 'cold' ? '' : BEFORE[kind]}${st.text}`, tags: [], who: st.who, check: st.check, eve: l.s.kind !== 'visited' && l.s.kind !== 'police',
      ...(other && { of: { p: other.id, clash: true, text: st.text } }),
    };
  }

  // ---- across the table (grill.ts) ----

  /** What an interrogation has of it. None: he keeps nothing, or it is the killer. */
  hid(p: Person): Hid | undefined {
    const l = this.lie(p), { k, ui } = this;
    if (!l || p === k.killer) return undefined;
    const { kind } = l.s, text = this.story(l).text, breaks = (n: Note): Topic[] => {
      const out: Topic[] = [];
      if (kind === 'visited') {
        if ((n.key === `lab:sample:${p.id}` && /совпадают с узором/.test(n.text)) || n.key === `visit:${p.id}` || n.key === `phone:${l.s.message?.text}` || this.sights().some((x) => x.goer === p && n.text.includes(x.proof.text))) out.push('flat');
      } else if (kind !== 'police') {
        const goer = l.s.theirs ? l.s.other! : l.s.p;
        if (n.of?.clash && (n.of.p === p.id || n.of.p === goer.id) && Number(n.key.split(':')[1]) !== p.id) out.push('where');
        else if (n.key === `cam:${p.id}` && ui.tapes.subOf(p)?.hits.some((h) => this.under(p, h.t))) out.push('where');
        else if (new RegExp(`^look:.*:(${(l.s.theirs?.kind ?? kind) === 'affair' ? 'letters|letter|photo|guest' : 'cards|side'}):${goer.id}$`).test(n.key) && kind !== 'found') out.push('where');
        else if (goer !== p && n.key === `cam:${goer.id}` && n.seen?.face) out.push('where');
        else if (this.sights().some((x) => x.goer === goer && n.text.includes(x.proof.text))) out.push('where');
        else if (kind === 'found' && ((n.key === `lab:shoes:${p.id}` && n.tags.length) || n.key === `search:${p.id}`)) out.push('where', 'flat');
      }
      return out;
    };
    return { breaks, ...(kind === 'visited' ? { flat: text } : kind === 'police' ? {} : { where: text, ...(kind === 'found' && { flat: text }) }), ...(kind === 'covers' && !l.goer && { more: l.s.lie }) };
  }
  /** Which excuses the killer (or whoever came after him) has given already. */
  excused(p: Person) { return { where: this.stage(p) === '~', flat: this.sorry.has(`${p.id}:flat`) }; }
  /** Caught at the table: it is out. What goes with the line of the record. */
  caught(p: Person, t: Topic): Partial<Note> & { check?: string; tags?: Tag[] } {
    const h = this.hid(p);
    if (!h?.[t as 'where' | 'flat']) return {};
    const l = this.lie(p)!, r = this.give(p, true)!;
    return { of: r.of, eve: r.eve, check: r.check, who: r.who?.map((q) => q.id), tags: l.s.kind === 'found' ? [{ cat: 'opp', about: p.id }] : [] };
  }
}

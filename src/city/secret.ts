/**
 * What the innocent hide. A suspect who did not do it has a life of his own (past.ts), and that evening it may have
 * been in his way: he was with her, at cards, or in the flat itself after the killer had gone. He will say something
 * else, and look guilty. Nothing is made up here: an affair, cards, an old matter with the police are read from his
 * history; only «was there before», «found the body» and «covers for his own» are born of the night, and it is his
 * character, his need and what he was to the dead that choose them.
 *
 * A trip is put into his evening the way the killer's is, so cameras and passers-by see what was. With every secret
 * goes what he says instead (`lie`, `claim`), the truth of it, and the proofs: `breaks` — it cannot be so if his words
 * are true; `clears` — it shows the secret is all there is to it. Each secret has two at least that clear it, all to
 * be found in this very case; one that has not is not taken. How it is told, and when he gives it up: truth.ts.
 */
import { Rng } from '../core/rng';
import { during, homeAt, loreOf, nearScene, shoeSize, tallWord, tellsApart, type Fact, type Motive, type Suspect } from './case';
import { calDate } from './devices';
import { FT, MW, SPEED, guestPlace, isHome, weekday, type Building, type City, type Person, type Place, type Stay, type Unit } from './gen';
import type { Hand } from './hand';
import { findPath, realize, stayAt } from './move';
import { pastOf, sortOf, trystAt, type Old, type Past, type Side } from './past';
import { nameIn, placeIn } from './speech';
import { eyes, onTape, type Eye } from './tape/passes';
import { inWear } from './wear';
import { cap, he, hhmm } from './words';
import { blindOf, type Moved } from './moved';

export type SecretKind = 'affair' | 'visited' | 'found' | 'covers' | 'side' | 'police';
/** cam — a recording; word — somebody's; note — her message or a leaf of hers; print — fingers; sole; lab; base — the department's; home — at his place. */
export type ProofBy = 'cam' | 'word' | 'note' | 'print' | 'sole' | 'lab' | 'base' | 'home';
export interface Proof {
  by: ProofBy; text: string; breaks?: boolean; clears?: boolean;
  /** Whose word. */
  who?: number;
  /** A word said when asked what he saw, of someone he cannot name; none: said of him when asked about him. */
  saw?: true;
  /** Whom the camera has (the one covered for, not always himself), whose camera (`b`: the house, −1 — over a crossing), and when. */
  seen?: { p: number; face: boolean; cam: string; b: number; x: number; y: number; t: number };
}
/** `dep`, `back`: out of his door and in at it again; between `arr` and `leave` he was there. */
export interface Trip { dep: number; arr: number; leave: number; back: number; place: Place }
export interface Secret {
  kind: SecretKind; p: Person;
  /** With whom he was, or whom he covers for. */
  other?: Person;
  trip?: Trip;
  /** The evening he tells: the one he would have had. */
  claim?: Stay[];
  /** The other one's evening, when it was `other` who went out: whom he covers for, or who came to him. `claim`: what that one tells. */
  theirs?: { kind: 'affair' | 'side'; trip: Trip; claim: Stay[]; with: Person };
  lie: string; truth: string; proofs: Proof[];
  /** «Was there before»: her message of it, and the leaf that lies there if the phone does not. */
  message?: { text: string; sticky: string; day: number };
  /** «Found the body»: the neighbour called only after the door had slammed again. */
  call?: number;
}

export interface Night {
  city: City; n: number; V: Person; K: Person; b: Building; u: Unit;
  tk: number; leave: number; call: number; caller: Person;
  heard: Map<number, string>; saw: Map<number, Fact>; suspects: Suspect[]; hand: Hand; stranger: boolean;
  /** Free floor by the body (the building's tiles). */
  spot: { x: number; y: number };
  first: boolean;
  /** How many are to hide something, at least and at most (deck.ts); none: a case from before the cards. */
  want?: [number, number];
  /** It was out in the street: nobody has been in there before, or after. */
  street?: true;
  /** She lies behind a locked door: nobody has come in after. */
  shut?: true;
  /** Where she was left (moved.ts). */
  moved?: Moved;
  /** Nobody did it: there is no one to be told from. */
  own?: true;
}

const COME: Partial<Record<Motive, number>> = { debt: 1, ex: 0.9, partner: 1, heir: 1, work: 0.5, grudge: 0.5, jealous: 0.6, gang: 0.3 };
/** What he came for, and what he took it for when he did. */
const REASON: Record<Motive, (s: Person) => string> = {
  debt: (s) => `${he(s, 'просил', 'просила')} отсрочку`, ex: () => 'говорили о разделе жилья', partner: () => 'говорили о мастерской', heir: (s) => `${he(s, 'просил', 'просила')} денег`,
  work: () => 'говорили о докладной', grudge: (s) => `${he(s, 'хотел', 'хотела')} помириться`, jealous: (s) => `${he(s, 'хотел', 'хотела')} поговорить начистоту`, gang: (s) => `${he(s, 'передал', 'передала')} пару слов от своих`,
};
/** Her message about it, after «В среду ты приходил». */
const REPLY: Record<Motive, string> = {
  debt: 'Отсрочки больше не будет', ex: 'Без звонка больше не приходи', partner: 'Я не передумаю, бумаги не подпишу', heir: 'Ответ прежний, денег не дам',
  work: 'Докладную я не заберу', grudge: 'Мириться я не собираюсь', jealous: 'Больше так не делай', gang: 'Ещё раз придёшь, вызову полицию',
};
const STICKY: Record<Motive, string> = { debt: 'про долг', ex: 'про квартиру', partner: 'бумаги', heir: 'опять деньги', work: 'докладная', grudge: 'поговорить', jealous: 'поговорить', gang: 'не открывать' };
const ON_DAY = ['В понедельник', 'Во вторник', 'В среду', 'В четверг', 'В пятницу', 'В субботу', 'В воскресенье'];
const SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const OLD: Record<Old['what'], string> = { fight: 'драка', theft: 'кража', fraud: 'мошенничество', drugs: 'наркотики', robbery: 'ограбление', murder: 'убийство', mistake: 'задержание по ошибке' };
const END: Record<Old['end'], string> = { cleared: 'невиновность доказана', dropped: 'до суда не дошло', fine: 'штраф', probation: 'условный срок', term: 'срок' };
/** An old matter as the department's base has it. */
export const oldLine = (o: Old) => `${calDate(o.day, 0, true).slice(-4)} год: ${OLD[o.what]}. ${cap(END[o.end])}.`;

const LATE = 20 * 60;

/** One or two of the innocent, the likeliest first: by their history and character, with a little chance in it. The first case has one, «was there before». */
export function secretsOf(k: Night): Secret[] {
  const { city, n } = k, rng = new Rng(city.seed * 4421 + n * 6841 + 29);
  const list = k.suspects.filter((s) => !s.killer).flatMap((s) => wishes(k, s).map((w) => ({ s, ...w, w: w.w * (0.6 + 0.8 * rng.next()) }))).sort((a, b) => b.w - a.w);
  const want = k.want ? rng.int(...k.want) : k.first || rng.next() < 0.45 ? 1 : 2, out: Secret[] = [];
  const net = { eyes: eyes(city, blindOf(k)), busy: new Set<number>([k.K.id, k.V.id]) };
  for (const { s, make } of list) {
    if (out.length >= want) break;
    if (out.some((x) => x.p === s.p) || net.busy.has(s.p.id)) continue;
    const was = new Map<Person, Stay[]>(), t = new Tries(k, rng, net, s, was);
    const got = make(t);
    if (got && !out.some((x) => x.kind === got.kind) && got.proofs.filter((x) => x.clears).length >= 2 && got.proofs.some((x) => x.breaks) && t.apart()) {
      out.push(got);
      // Whoever moved or bears him out stays where he was: the next secret does not take him elsewhere.
      for (const id of [s.p.id, got.other?.id, got.theirs?.with.id, ...got.proofs.map((x) => x.who)]) if (id !== undefined) net.busy.add(id);
      if (got.call) k = { ...k, call: got.call };
    } else for (const [p, stays] of was) { p.stays = stays; p.segs = null; }
  }
  return out;
}

const live = (h: Past, p: Person) => h.affairs.find((a) => a.until === undefined && a.hidden.length > 0 && a.other !== p.id);
const side = (h: Past) => h.sides.find((s) => s.until === undefined);

/**
 * How likely his own life is to get in his way at this hour: an affair with both of them free tonight, cards within
 * reach, an old matter, a need of money. Among those who might have had a reason, the case takes such people first.
 */
export function troubled(city: City, p: Person, tk: number): number {
  const h = pastOf(city, p), a = live(h, p), sd = side(h), home = (q: Person) => homeAt(city, q, tk);
  const out = (q: Person, hq: Past) => { const x = live(hq, q); return (!!x && home(q) && home(city.people[x.other])) || (!!side(hq) && home(q)); };
  if (a && home(p) && home(city.people[a.other])) return 6;
  const kin = p.links.map((l) => ({ l, q: city.people[l.to] })).filter(({ l, q }) => q && !q.gone && q.home === p.home && ['spouse', 'child'].includes(sortOf(l.kind)));
  if (home(p) && kin.some(({ q }) => out(q, pastOf(city, q)))) return 3;
  if (sd && home(p)) return 1.5;
  if (h.need.level >= 2 && home(p)) return 1.5;
  return h.old.length || sd ? 1 : 0.2;
}

/** What he may have to hide, and how likely it is of him. */
function wishes(k: Night, s: Suspect): { w: number; kind: SecretKind; make: (t: Tries) => Secret | null }[] {
  const { city } = k, p = s.p, h = pastOf(city, p), t = p.traits, come = COME[s.motive] ?? 0.4;
  const out: { w: number; kind: SecretKind; make: (t: Tries) => Secret | null }[] = k.street ? [] : [{ w: come * (1.3 - t.nerve), kind: 'visited', make: (x) => x.visited() }];
  if (k.first) return out;
  const a = live(h, p), sd = side(h), old = h.old[h.old.length - 1];
  if (a) out.push({ w: 4 * (1.2 - t.loyal), kind: 'affair', make: (x) => x.affair(a) });
  if (sd) out.push({ w: sd.kind === 'cards' ? 2 + (t.vice === 'gamble' ? 0.8 : 0) : 2 * (0.7 + t.greed), kind: 'side', make: (x) => x.side(sd) });
  if (old) out.push({ w: old.what === 'mistake' ? 3 : 1.6 * (1.3 - t.nerve), kind: 'police', make: (x) => x.police(old) });
  // In need, or of those who take what lies there; and with something to come to her for.
  if (!k.street && !k.shut && (h.need.level || t.greed > 0.55)) out.push({ w: come * (0.5 + 0.6 * h.need.level) * (0.5 + t.greed) * (1.4 - t.loyal), kind: 'found', make: (x) => x.found(h) });
  for (const l of p.links) {
    const q = city.people[l.to];
    if (!q || q.gone || q.home !== p.home || !['spouse', 'child'].includes(sortOf(l.kind))) continue;
    const hq = pastOf(city, q), qa = live(hq, q), qs = side(hq);
    if (qa || qs) out.push({ w: 3 * (0.4 + t.loyal), kind: 'covers', make: (x) => x.covers(q, qa, qs) });
  }
  return out;
}

/** One attempt to put a secret into the evening; `was`: how everyone he moved stood before. */
class Tries {
  private city: City;
  private p: Person;
  private busy: Set<number>;
  constructor(private k: Night, private rng: Rng, private net: { eyes: Eye[]; busy: Set<number> }, private s: Suspect, private was: Map<Person, Stay[]>) {
    this.city = k.city; this.p = s.p; this.busy = net.busy;
  }

  // ---- what each of them is ----

  affair(a: Past['affairs'][number]): Secret | null {
    const { p, city } = this, host = trystAt(city, a) === p.home, q = city.people[a.other], own = (host ? q : p).stays, m = this.meet(host ? q : p, host ? { ...a, other: p.id } : a);
    if (!m) return null;
    const { trip } = m, G = nameIn(q, 'gen'), claim = this.told ?? own, lie = this.stayedIn();
    // She came to him: he was at home, only not alone, and she is the one with a family.
    if (host) return {
      kind: 'affair', p, other: q, theirs: { kind: 'affair', trip, claim, with: p }, lie,
      truth: `${he(p, 'Не один', 'Не одна')}. ${q.name} ${he(q, 'был', 'была')} у меня. У ${he(q, 'него', 'неё')} семья, поэтому я и ${he(p, 'молчал', 'молчала')}.`,
      proofs: [...this.marks(q, trip), this.word(q, `Я ${he(q, 'был', 'была')} у ${nameIn(p, 'gen')}, примерно с ${q15(trip.arr)} до ${q15(trip.leave)}. Дома об этом не знают.`)],
    };
    return {
      kind: 'affair', p, other: q, trip, claim, lie,
      truth: `Хорошо. ${he(p, 'Я был', 'Я была')} у ${G}. Только ${he(p, 'жене', 'мужу')} не говорите.`,
      proofs: [...this.marks(p, trip), this.word(q, `${he(p, 'Он был', 'Она была')} у меня, примерно с ${q15(trip.arr)} до ${q15(trip.leave)}.`)],
    };
  }

  side(s: Side): Secret | null {
    const { p } = this, own = p.stays, work = p.job, m = this.earn(p, s);
    if (!m) return null;
    const { trip, q } = m, claim = this.told ?? own, at = placeIn(this.city.buildings[s.b].name, 'where'), shift = !m.home && work;
    const proofs = [...this.tapes(p, trip), this.word(q, `${he(p, 'Был', 'Была')} здесь, около ${q15(this.k.tk)}.`)];
    return {
      kind: 'side', p, other: q, trip, claim, lie: shift ? `На смене, ${placeIn(work.where, 'where')}.` : this.stayedIn(), proofs,
      truth: s.kind === 'cards' ? `Ладно. Карты, ${at}. Я там давно отыгрываюсь.` : `${he(p, 'Подрабатывал', 'Подрабатывала')} ${at}. Без бумаг, поэтому и ${he(p, 'молчал', 'молчала')}.`,
    };
  }

  police(old: Old): Secret | null {
    const { p, k, city } = this, year = calDate(old.day, 0, true).slice(-4);
    const alibi = this.alibi();
    // Nobody with him: then a camera a long way from the scene at that very time.
    const far = alibi.length ? null : onTape(city, this.net.eyes, p, k.tk - 900, k.tk + 900).find((x) => x.face && Math.hypot(x.eye.x - k.b.door.x, x.eye.y - k.b.door.y) > 45);
    if (!alibi.length && !far) return null;
    return {
      kind: 'police', p, lie: 'Нет. Не хочу, чтобы мои данные где-то лежали. Это моё право.',
      truth: old.what === 'mistake' ? `Один раз уже ${he(p, 'сдал', 'сдала')}. Полгода ${he(p, 'доказывал', 'доказывала')}, что это не я.` : `В ${year} году меня уже забирали. С тех пор я полиции ничего не даю.`,
      proofs: [{ by: 'base', text: oldLine(old), breaks: true, clears: true }, ...alibi, ...(far ? [this.shot(p, far, false)] : [])],
    };
  }

  visited(): Secret | null {
    const { p, k, city, s, rng } = this, V = k.V, day = city.day - rng.int(2, 5), on = ON_DAY[weekday(day + 70)];
    const near = rng.shuffle([...k.heard.keys()].map((id) => city.people[id]).filter((q) => q.age >= 16))[0];
    if (!near) return null;
    const hour = rng.pick([18, 19, 20]), f = p.sex === 'f', first = p.name.split(' ')[0];
    return {
      kind: 'visited', p, lie: he(p, 'Никогда там не был.', 'Никогда там не была.'),
      truth: `${he(p, 'Был', 'Была')}. ${on}, ${REASON[s.motive](p)}. Вы бы сами в таком признались?`,
      message: {
        day, text: `Вчера, ${V.name.split(' ')[0]} → ${p.name}: «${on} ты ${he(p, 'приходил', 'приходила')} ко мне домой. ${REPLY[s.motive]}».`,
        sticky: `${SHORT[weekday(day + 70)]} ${hour}:00\n${first},\n${k.u.kind === 'house' && s.motive === 'ex' ? 'про дом' : STICKY[s.motive]}`,
      },
      proofs: [
        { by: 'print', text: 'Отпечатки пальцев на ручке двери.', breaks: true },
        { by: 'note', text: `${on}: ${REASON[s.motive](p)}.`, breaks: true, clears: true },
        { by: 'word', who: near.id, saw: true, breaks: true, clears: true, text: `${on}, часов в ${hour === 18 ? 'шесть' : hour === 19 ? 'семь' : 'восемь'} вечера, к ${he(V, 'нему', 'ней')} ${f ? 'приходила женщина' : 'приходил мужчина'}: ${tallWord(p.height, f)}, ${inWear(p)}. ${f ? 'Ушла' : 'Ушёл'} минут через двадцать.` },
        ...this.alibi(),
      ],
    };
  }

  found(h: Past): Secret | null {
    const { p, k, city } = this, claim = p.stays, kb = k.b;
    // Two soles by the door are worth something only if they can be told apart.
    if (k.hand.print && p.sex === k.K.sex && shoeSize(p) === shoeSize(k.K)) return null;
    // No wallet, no papers: somebody of the house has to know the name.
    if (![...k.heard.keys()].some((id) => loreOf(city, city.people[id], k.n) < 0.7)) return null;
    const place: Place = { k: 'in', b: kb.id, f: k.u.floor, x: k.spot.x, y: k.spot.y, unit: k.u.id, what: `у ${k.V.name}` };
    const W = this.walk(p, kb);
    for (const gap of this.rng.shuffle([3, 4, 5, 6, 7, 8])) {
      const trip = this.go(p, k.leave + gap * 60 - W, place, this.rng.int(3, 5) * 60, W);
      if (!trip) continue;
      const near = [...k.heard.keys()].map((id) => city.people[id]).filter((q) => homeAt(city, q, trip.leave + 60));
      const call = Math.max(k.call, trip.leave + this.rng.int(2, 5) * 60);
      if (trip.arr < k.leave + 90 || trip.leave > k.leave + LATE || !near.length || !homeAt(city, k.caller, call)) { this.undo(p); continue; }
      const cams = this.tapes(p, trip, call + LATE, k.leave);
      if (!cams.length) { this.undo(p); continue; }
      const again = ` Потом, около ${r5(trip.leave)}, дверь хлопнула ещё раз. Шаги были уже другие.`;
      for (const q of near) k.heard.set(q.id, k.heard.get(q.id)! + again);
      const owe = h.need.level ? 'Деньги мне нужны, вы же знаете. ' : '';
      return {
        kind: 'found', p, trip, claim, call, lie: he(p, 'Дома. Никуда не выходил.', 'Дома. Никуда не выходила.'),
        truth: `Дверь была открыта. ${he(k.V, 'Он уже лежал', 'Она уже лежала')}. ${owe}Я ${he(p, 'взял кошелёк и ушёл', 'взяла кошелёк и ушла')}. Даже не ${he(p, 'позвонил', 'позвонила')} вам.`,
        proofs: [
          ...cams.map((c) => ({ ...c, text: `${c.text} Крик был раньше.` })),
          { by: 'word', who: near[0].id, text: again.trim(), clears: true },
          { by: 'sole', text: `След у порога от ${he(p, 'его', 'её')} обуви.`, breaks: true },
          { by: 'home', text: `Дома кошелёк ${he(k.V, 'погибшего', 'погибшей')}.`, breaks: true },
          { by: 'lab', text: `На том, чем убили, и на теле ${he(p, 'его', 'её')} следов нет.`, clears: true },
        ],
      };
    }
    return null;
  }

  covers(q: Person, a: Past['affairs'][number] | undefined, sd: Side | undefined): Secret | null {
    const { p, k, city } = this;
    // At home the both of them, till he goes out: she knows he was not there.
    if (this.busy.has(q.id) || k.suspects.some((s) => s.p === q) || k.saw.has(q.id) || !homeAt(city, p, k.tk)) return null;
    const claim = q.stays, own = p.stays;
    const m = (a && this.meet(q, a)) || (sd && this.earn(q, sd, true));
    if (!m || !homeAt(city, p, m.trip.dep)) return null;
    const where = m.trip.place.k === 'in' ? city.buildings[m.trip.place.b] : null, H = he(q, 'Он', 'Она');
    // She goes after him as far as she dares, and turns back: that is a trip of hers, and a camera has it too.
    const out = where && this.lookFor(where, m.trip);
    const word = this.word(m.q, `${H} ${he(q, 'был', 'была')} ${m.kind === 'affair' ? 'у меня' : 'здесь'}, около ${q15(k.tk)}.`);
    const as = p.links.find((l) => l.to === q.id)!.kind;
    return {
      kind: 'covers', p, other: q, claim: own, ...(out && { trip: out }), theirs: { kind: m.kind, trip: m.trip, claim: this.told ?? claim, with: m.q },
      lie: `${cap(as)} ${he(q, 'был', 'была')} дома весь вечер. Мы оба были дома.`,
      truth: `${H} ${he(q, 'попросил', 'попросила')} так сказать.${out ? ` Я ${he(p, 'вышел', 'вышла')} ${he(q, 'его', 'её')} искать, ${he(p, 'дошёл', 'дошла')} до угла и ${he(p, 'вернулся', 'вернулась')}.` : ''} Я ${he(p, 'испугался и не спросил', 'испугалась и не спросила')} зачем.`,
      proofs: [...this.marks(q, m.trip), word, ...(out ? this.tapes(p, out) : [])],
    };
  }

  // ---- where they go ----

  /** What he says of the evening: alone, if there is nobody at home to say otherwise. */
  private stayedIn(): string {
    const { p, k, city } = this;
    return city.people.some((o) => o !== p && o.home === p.home && homeAt(city, o, k.tk, false)) ? 'Дома, весь вечер.' : he(p, 'Дома. Один.', 'Дома. Одна.');
  }

  /** To the one he meets: she is at home and awake, and nobody there but those who share the flat and are nothing to him. */
  private meet(p: Person, a: Past['affairs'][number]) {
    const { city, k } = this, q = city.people[a.other], at = trystAt(city, a);
    if (at === null || at === p.home || p.home === null || !p.resident || p.gone || q.home !== at || (q !== this.p && this.taken(q)) || (p !== this.p && this.taken(p)) || city.units[at].b === k.b.id) return null;
    const was = this.already(p, (pl) => pl.k === 'in' && pl.unit === at);
    if (was && homeAt(city, q, k.tk)) return { kind: 'affair' as const, trip: was, q, home: true };
    const alone = (t: Trip) => during(t.arr - 300, t.leave, (x) => homeAt(city, q, x))
      && !city.people.some((o) => o !== q && o !== p && !(o.home === at && !p.links.some((l) => l.to === o.id)) && (o.home === at || o.stays.some((s) => s.place.k === 'in' && s.place.unit === at)) && [t.arr, (t.arr + t.leave) / 2, t.leave].some((x) => { const pl = stayAt(city, o, x); return pl?.k === 'in' && pl.unit === at; }));
    const trip = this.out(p, city.buildings[city.units[at].b], () => guestPlace(city, at, `в гостях у ${q.name}`), alone);
    return trip && { kind: 'affair' as const, trip, q, home: true };
  }

  /** To the cards, or to what he earns on the side: someone there has to know him by sight. `free`: only out of his home. */
  private earn(p: Person, s: Side, free = false) {
    const { city, k } = this, b = city.buildings[s.b];
    if (b.id === k.b.id) return null;
    const here = city.people.filter((q) => q !== p && !this.taken(q) && (q.resident || (q.job?.b ?? null) !== null) && q.stays.some((x) => x.place.k === 'in' && x.place.b === b.id));
    const met: { q?: Person } = {}, times = [k.tk - 600, k.tk, k.tk + 600];
    const seen = here.map((x) => ({ x, at: times.map((t) => stayAt(city, x, t)) })).filter((y) => y.at.every((pl) => pl?.k === 'in' && pl.b === b.id && pl.f === 0 && pl.act !== 'sleep'))
      .sort((x, y) => Number(y.x.job?.b === b.id) - Number(x.x.job?.b === b.id));
    // The barman or the watchman first, then whoever sits there of an evening.
    const free1 = (o: Place & { k: 'in' }) => floorBy(b, o).filter((z) => !city.people.some((y) => y !== p && y.stays.some((x) => x.place.k === 'in' && x.place.b === b.id && x.place.f === 0 && x.place.x === z.x && x.place.y === z.y)))[0];
    let spot: Place | null | undefined;
    const place = (): Place | null => {
      if (spot !== undefined) return spot;
      spot = null;
      for (const c of seen) { const z = free1(c.at[1] as Place & { k: 'in' }); if (z) { met.q = c.x; return (spot = { k: 'in', b: b.id, f: 0, ...z, ...(s.kind === 'cards' ? { what: b.name } : { what: `подрабатывает: ${b.name}`, act: 'work' as const }) }); } }
      return null;
    };
    // He may be there already: so much the better.
    if (s.kind === 'cards' && seen.length) { const was = this.already(p, (pl) => pl.k === 'in' && pl.b === b.id); if (was) return { kind: 'side' as const, trip: was, q: seen[0].x, home: true }; }
    const trip = this.out(p, b, place, () => true, !free);
    return trip && met.q && { kind: 'side' as const, trip, q: met.q, home: this.from === 'home' };
  }

  /** Out to the corner and back while he is away. */
  private lookFor(to: Building, t: Trip): Trip | null {
    const { city, p } = this, door = city.buildings[city.units[p.home!].b].door, path = findPath(city, door, to.door);
    if (path.length < 24) return null;
    const i = path[Math.min(60, Math.floor(path.length * 0.5))], x = i % MW, y = (i - x) / MW, W = Math.min(60, path.length * 0.5) / SPEED + 60;
    for (const late of [15, 25, 35]) {
      const dep = t.dep + late * 60, stand: Place = { k: 'out', x: x + 0.5, y: y + 0.5, what: 'гуляет' };
      if (dep + 2 * W + 600 > t.back) break;
      const out = this.go(p, dep, stand, this.rng.int(3, 6) * 60, W);
      if (out && this.tapes(p, out).length) return out;
      if (out) this.undo(p);
    }
    return null;
  }

  // ---- how they go ----

  private from: 'home' | 'work' = 'home';
  private taken = (q: Person) => this.busy.has(q.id) || this.k.suspects.some((s) => s.p === q) || !!q.gone;
  private walk = (p: Person, b: Building) => findPath(this.city, this.start(p).door, b.door).length / SPEED + 90;
  private start(p: Person): Building { return this.city.buildings[this.from === 'work' ? p.job!.b! : this.city.units[p.home!].b]; }

  /** The evening he tells, when his own had the trip in it already: as if he had stayed in. */
  private told: Stay[] | null = null;
  /** He is there tonight without us, over the hour of the killing. */
  private already(p: Person, is: (pl: Place) => boolean): Trip | null {
    const { city, k } = this, segs = realize(city, p), st = segs.filter((s) => s.k === 'stay'), at = st.findIndex((s) => s.t0 <= k.tk - 300 && k.tk + 300 < s.t1);
    if (at < 1 || !is(st[at].place) || k.saw.has(p.id)) return null;
    const about = (pl: Place) => is(pl) || pl.what.startsWith('курит у входа');
    let i = at, j = at;
    while (i > 0 && about(st[i - 1].place)) i--;
    while (j < st.length - 1 && about(st[j + 1].place)) j++;
    const before = st[i - 1]?.place, after = st[j + 1]?.place, home = (pl?: Place) => pl?.k === 'in' && pl.unit === p.home;
    if (!home(before) || !home(after) || !this.marks(p, { dep: st[i - 1].t1, arr: st[i].t0, leave: st[j].t1, back: st[j + 1].t0, place: st[at].place }).length) return null;
    this.told = [...p.stays.slice(0, i - 1), { place: before, until: st[j + 1].t0 }, ...p.stays.slice(j + 1)];
    return { dep: st[i - 1].t1, arr: st[i].t0, leave: st[j].t1, back: st[j + 1].t0, place: st[at].place };
  }

  /** An evening out over the hour of the killing: from home, or off his shift (`work`) if he is on one. If nothing saw him, it is no use. */
  private out(p: Person, b: Building, place: (arr: number, leave: number) => Place | null, ok: (t: Trip) => boolean, work = false): Trip | null {
    const { k, rng, city } = this;
    for (const from of ['home', 'work'] as const) {
      // Nobody walks out on a ward or a cell block, and the law is not at cards.
      if (from === 'work' && (!work || !p.job || p.job.b === null || p.job.b === b.id || /hospital|police|prison|court|bank/.test(city.buildings[p.job.b].kind))) continue;
      this.from = from;
      const W = this.walk(p, b);
      let tries = 0;
      const plans = rng.shuffle([10, 20, 30, 45, 60, 80].flatMap((early) => [12, 20, 35, 50, 75].map((late) => ({ early, late }))));
      for (const { early, late } of plans) {
        const arr = k.tk - early * 60, leave = k.tk + late * 60, pl = place(arr, leave);
        if (!pl) continue;
        const trip = this.go(p, arr - W, pl, leave - arr, W);
        if (!trip) continue;
        if (trip.arr < k.tk - 120 && trip.leave > k.tk + 600 && ok(trip)) {
          if (this.marks(p, trip).length) return trip;
          // Always the same streets: if nobody and nothing saw him on them, none will.
          tries++;
        }
        this.undo(p);
        if (tries > 2) break;
      }
    }
    this.from = 'home';
    return null;
  }

  /** The trip put into his evening: he was there before it and is there after, as his own evening has him. */
  private go(p: Person, dep: number, place: Place, stay: number, W: number): Trip | null {
    const { city, k } = this, st = p.stays, segs = realize(city, p).filter((s) => s.k === 'stay'), end = dep + 2 * W + stay + 900;
    const b = this.start(p).id;
    const there = (t: number) => { const pl = stayAt(city, p, t); return pl?.k === 'in' && (this.from === 'home' ? pl.unit === p.home : pl.b === b && pl.what.startsWith('на работе')) && (t > dep || pl.act !== 'sleep'); };
    // Whoever met the killer in the street was where he was; and nobody comes to see one who is out.
    if (dep < 20 * 3600 + 600 || k.saw.has(p.id) || !during(dep - 300, end, there)) return null;
    if (this.from === 'home' && city.people.some((q) => q.home !== p.home && q.stays.some((s) => s.place.k === 'in' && s.place.unit === p.home) && !during(dep, end, (t) => { const pl = stayAt(city, q, t); return !(pl?.k === 'in' && pl.unit === p.home); }))) return null;
    const at = (t: number) => segs.findIndex((s) => s.t0 <= t && t < s.t1), j = at(dep), m = at(dep + 2 * W + stay);
    if (j < 0 || m < 0) return null;
    if (!this.was.has(p)) this.was.set(p, st);
    p.stays = [...st.slice(0, j), { place: st[j].place, until: dep }, { place, until: dep + W + stay }, { ...st[m] }, ...st.slice(m + 1)];
    p.segs = null;
    const now = realize(city, p), v = now.findIndex((s) => s.k === 'stay' && s.place === place), h = now.findIndex((s, i) => i > v && s.k === 'stay');
    const trip = { dep, arr: now[v]?.t0, leave: now[v]?.t1, back: now[h]?.t0, place };
    if (v < 1 || h < 0 || trip.back > end) { this.undo(p); return null; }
    return trip;
  }
  private undo(p: Person) { const st = this.was.get(p); if (st) { p.stays = st; p.segs = null; this.was.delete(p); } }

  // ---- what is left of it ----

  /**
   * The recordings of the way there and back: over a crossing, and the door he went in at. His face has to be on one of
   * them: over a crossing, or by that door or his own. `since`: only what is later.
   */
  private tapes(p: Person, t: Trip, till = this.k.call + LATE, since = 0): Proof[] {
    const all = onTape(this.city, this.net.eyes, p, t.dep, Math.min(t.back, till)).filter((x) => x.t >= since);
    const b = t.place.k === 'in' && t.place.b !== this.k.b.id ? t.place.b : -1, own = this.city.units[p.home!].b;
    const over = all.find((x) => x.eye.cross && x.face) ?? all.find((x) => x.eye.cross), door = all.find((x) => x.eye.b === b && b >= 0 && x.into === b);
    const face = [over, door].find((x) => x?.face) ?? all.find((x) => x.face && (x.eye.b === b || x.eye.b === own) && !x.eye.cross);
    if (!over || !face) return [];
    return [...new Set([over, face, ...(door ? [door] : [])])].map((x) => this.shot(p, x));
  }
  /** What there is of his way: the recordings, or, where there is no camera, a neighbour of hers who saw him on the stairs or by the door. */
  private marks(p: Person, t: Trip): Proof[] {
    const got = this.tapes(p, t), { city } = this, at = t.place;
    if (got.length || at.k !== 'in' || at.unit === undefined || at.unit < 0 || !isHome(city.units[at.unit])) return got;
    const door = city.buildings[at.b].door, f = p.sex === 'f';
    const far = (q: Person) => { const u = city.units[q.home!], d = city.buildings[u.b].door; return u.b === at.b ? Math.abs(u.floor - (at.f ?? 0)) : 5 + Math.hypot(d.x - door.x, d.y - door.y); };
    const q = city.people.filter((o) => o !== p && o.resident && o.age >= 16 && o.home !== null && o.home !== at.unit && o.home !== p.home && !this.taken(o) && homeAt(city, o, t.arr) && far(o) < 25).sort((x, y) => far(x) - far(y) || x.id - y.id)[0];
    return q ? [{ ...this.word(q, `Около ${r5(t.arr)} к соседям ${f ? 'пришла женщина' : 'пришёл мужчина'}: ${tallWord(p.height, f)}, ${inWear(p)}. ${city.units[q.home!].b === at.b ? 'Мы разминулись на лестнице' : 'Из окна было видно'}.`), saw: true }] : [];
  }
  private shot(p: Person, x: ReturnType<typeof onTape>[number], breaks = true): Proof {
    return { by: 'cam', breaks, clears: true, text: `${hhmm(x.t)}, ${x.eye.name}: ${p.name}${x.face ? '' : ', со спины'}.`, seen: { face: x.face, p: p.id, cam: x.eye.name, b: x.eye.b, x: x.eye.x, y: x.eye.y, t: x.t } };
  }
  private word = (q: Person, text: string): Proof => ({ by: 'word', who: q.id, text, breaks: true, clears: true });

  /** Whoever was with him when it happened: at home, or where he works. */
  private alibi(): Proof[] {
    const { city, p, k } = this, mine = stayAt(city, p, k.tk);
    if (mine?.k !== 'in' || mine.act === 'sleep') return [];
    const homeish = mine.unit >= 0 && isHome(city.units[mine.unit]);
    const q = city.people.find((o) => o !== p && !this.taken(o) && (o.resident || (o.job?.b ?? null) !== null) && o.stays.some((s) => s.place.k === 'in' && s.place.b === mine.b) && during(k.tk - 600, k.leave, (t) => {
      const a = stayAt(city, p, t), pl = stayAt(city, o, t);
      return a?.k === 'in' && pl?.k === 'in' && pl.b === a.b && pl.act !== 'sleep' && (homeish ? pl.unit === a.unit : pl.f === a.f && Math.hypot(pl.x - a.x, pl.y - a.y) <= 7);
    }));
    return q ? [{ by: 'word', who: q.id, clears: true, text: `Около ${q15(k.tk)} ${he(p, 'он был', 'она была')} ${homeish ? 'дома, мы оба были дома' : 'здесь'}.` }] : [];
  }

  /** Whoever moved can still be told from the killer: he may have been led past the scene. */
  apart(): boolean {
    if (this.k.own) return true;
    const { city, k } = this, near = nearScene(city, k.b, k.tk);
    return [this.p, ...this.was.keys()].every((q) => tellsApart(city, k.K, q, { near, saw: k.saw.size > 0, stranger: k.stranger, hand: k.hand }).length > 0);
  }
}

const q15 = (t: number) => hhmm(Math.round(t / 900) * 900);
const r5 = (t: number) => hhmm(Math.round(t / 300) * 300);
/** Free floor of the ground floor by whoever stands at `o`, the nearest first: where he can be seen from there (the building's tiles). */
function floorBy(b: Building, o: { x: number; y: number }): { x: number; y: number; unit: number }[] {
  const fl = b.floors[0], w = b.w, out: { x: number; y: number; unit: number; d: number }[] = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = Math.hypot(x - o.x, y - o.y), room = fl.rooms[fl.room[i]];
    if (fl.t[i] === FT.FLOOR && !fl.solid[i] && room && room.type !== 'bathroom' && d >= 1.5 && d <= 6) out.push({ x, y, unit: room.unit, d });
  }
  return out.sort((a, c) => a.d - c.d).map(({ x, y, unit }) => ({ x, y, unit }));
}

/**
 * One who was missing is dead (hidden.ts): how the detective gets to it, and what there is to do from there. The trail
 * ends at a door, and whoever lives there says he came, talked and left. Something of the evening says otherwise: his
 * money, his telephone or his own front door go on after he had gone in and before anybody saw him come out. Named to
 * Harris over the radio, two such notes make it a murder, and the case goes the way of any other: a warrant, a search,
 * the technicians. The body lies in one of the town's woods, and a patrol combs whichever it is sent to: the cameras
 * have the sled going off, or he who did it says where. The case can go to the court without it, but then a fourth
 * question is asked, and no answer may be weak.
 *
 * It all begins alike where he only went away (lost.ts): there no two notes are against each other.
 *
 * Draft wording.
 */
import type { CaseUI, Host } from './caseui';
import type { Clue, Note } from './case';
import type { Choice, Dialogue } from './dialogue';
import { T, type City, type Person } from './gen';
import { MESSAGE } from './lost';
import { groveOf, grovesOf, type Dead, type Grove } from './hidden';
import { cap, he, hhmm } from './words';

export interface HuntSave { tried: string[]; run: { id: string; at: number } | null }
/** How long a patrol walks through one of them. */
export const COMB = 40 * 60;

export class Hunt {
  tried = new Set<string>();
  run: HuntSave['run'] = null;
  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  private get L() { return this.ui.k.lost!; }
  private get dead() { return this.ui.k.lost?.dead; }
  /** It has been called a murder. */
  get on() { return !!this.dead && this.ui.ruling.ruled === 'murder'; }
  get body() { return this.ui.k.clues.find((c) => c.kind === 'body'); }
  /** Where he was found. */
  get name() { return groveOf(this.h.city, this.dead!).name; }
  get found() { return !!this.dead && !!this.body; }

  // ---- telling Harris ----

  /** Something to call about: the door is known, and nobody there has shown him alive. */
  get wanted() { const S = this.ui.search; return S.on && !this.ui.closed && this.ui.ruling.missing && !this.ui.ruling.ruled && (S.traced || this.ui.rescue.called || this.ui.rescue.knocked) && !S.found && !S.open; }
  /** Why the two cannot both be; `no`: what is wrong with them; null: they have nothing to do with each other. */
  weigh(a: Note, b: Note): { yes: string } | { no: string } | null {
    const { L } = this, { ui } = this, V = ui.k.victim, K = L.host, S = ui.search, who = he(V, 'он', 'она');
    const own = (n: Note) => n.key.startsWith(`talk:${K.id}:`);
    const inn = (n: Note) => (n.key === `cam:${V.id}` && S.filmed) || L.saw.some((id) => n.key.startsWith(`talk:${id}:seen:`) || n.key.startsWith(`talk:${id}:here:`)) || (!!this.dead && n.key.startsWith(`talk:${K.id}:here:`));
    // What went on, and when.
    const later = (n: Note): [number, string] | null => n.key === 'bank:statement' ? [L.atm, `с ${he(V, 'его', 'её')} счёта снимают деньги`]
      : n.key === 'lost:phone' ? [L.off.t, `на улице выключают ${he(V, 'его', 'её')} телефон`]
      : !this.dead ? null
      : n.key.startsWith('talk:') && n.text.includes(AGAIN) ? [this.dead.in, `кто-то открывает ${he(V, 'его', 'её')} дверь ключом`]
      : n.key === `cam:${K.id}` && /с сумкой/.test(n.text) ? [this.dead.from, `${he(V, 'его', 'её')} сумку несёт по улице ${he(K, 'другой человек', 'другая женщина')}`]
      : n.key === `cam:${K.id}` && /санками/.test(n.text) ? [this.dead.lie.out, 'из этого дома вывозят гружёные санки'] : null;
    const i = inn(a) ? a : inn(b) ? b : null, o = i === a ? b : a, l = later(o);
    if (!i) return null;
    if (own(o) && !own(i)) return { no: 'Значит, тебе соврали. Но врут и тогда, когда прячут друга. Что ещё?' };
    if (!l || l[0] <= L.there) return null;
    if (!ui.tapes.town) return { no: `${cap(who)} ${he(V, 'мог', 'могла')} и выйти. Сначала возьми записи с камер, потом говори.` };
    return { yes: `В ${hhmm(L.there)} ${who} ${he(V, 'вошёл', 'вошла')} в этот дом, и обратно ${he(V, 'его', 'её')} ни одна камера не видела. А в ${hhmm(l[0])} ${l[1]}. Значит, это ${he(V, 'был не он', 'была не она')}.` };
  }
  /** Harris has agreed. */
  begin() { this.retag(); }
  /** What the notes were only told of before now stands against somebody. */
  retag() {
    if (!this.on && this.ui.rescue.saved === null) return;
    const { L } = this, K = L.host.id, add = (n: Note, cat: 'motive' | 'opp') => { if (!n.tags.some((t) => t.cat === cat && t.about === K)) n.tags = [...n.tags, { cat, about: K }]; if (!n.who?.includes(K)) n.who = [...(n.who ?? []), K]; };
    for (const n of this.ui.notes) {
      if (n.key === 'paper:why' || n.key.startsWith(`talk:${K}:row:`)) add(n, 'motive');
      // Kept in a flat that is nobody's: whoever saw them on the stairs cannot say who the other was.
      else if (!L.held && (n.key.startsWith(`talk:${K}:here:`) || L.saw.some((id) => n.key.startsWith(`talk:${id}:here:`) || n.key.startsWith(`talk:${id}:seen:`)))) add(n, 'opp');
    }
  }

  // ---- looking for him ----

  get groves() { return grovesOf(this.h.city); }
  /** He who did it has said where. */
  get told(): Grove | null { const K = this.L.host.id; return this.on && this.ui.notes.some((n) => n.key === `talk:${K}:confess` || n.key === `confess:${K}`) ? groveOf(this.h.city, this.dead!) : null; }
  /** The sled is on a recording that is in his notes. */
  get sledSeen() { return !!this.dead && this.ui.notes.some((n) => n.key === `cam:${this.L.host.id}` && n.text.includes('санками')); }
  get due() { return this.on && !this.found && !this.run && !this.ui.closed; }
  /** Which one it is, he says; she sends them. */
  ask(back: () => void) {
    const { ui } = this, sure = this.told, rows: Choice[] = this.groves.filter((g) => !this.tried.has(g.id)).map((g) => ({
      text: g.name, ...(sure?.id === g.id && { mark: { text: 'из признания', cls: 'ok' as const } }), run: () => this.send(g),
    }));
    this.dlg.choose(ui.dispatcher, `Свободна одна машина, это четверо с фонарями и собака. На одно место уйдёт минут сорок. Куда их?`, rows, back, 'Назад', {});
  }
  private send(g: Grove) {
    this.run = { id: g.id, at: this.h.now() + COMB };
    this.ui.renderBoard();
    this.dlg.show([{ who: this.ui.dispatcher, text: `${g.name}. Выехали. Закончат к ${hhmm(this.run.at)}, я сообщу.` }]);
  }
  tick(now: number) {
    if (this.dead) this.dead.sled = !!this.L.held || this.sledSeen || this.ui.notes.some((n) => n.key.includes(':sledge:'));
    const { run, ui } = this;
    if (!run || now < run.at || ui.closed) return;
    this.run = null;
    const g = this.groves.find((x) => x.id === run.id)!;
    if (g.id !== groveOf(this.h.city, this.dead!).id) {
      this.tried.add(g.id);
      ui.note('scene', 'Патруль', `${g.name}: прочесали, никого.`, [], `comb:${g.id}`);
      ui.ring(ui.dispatcher, `Диспетчер. ${g.name}: прошли всё, под каждым деревом. Нашли варежку и чужие лыжи. Людей там нет.`);
    } else { this.lay(g); }
    ui.renderBoard();
  }
  private lay(g: Grove) {
    const { ui } = this, { lie } = this.dead!, V = ui.k.victim;
    const at = (kind: Clue['kind'], x: number, y: number, name: string): Clue => ({ kind, b: -1, f: 0, x, y, name, seen: false, taken: false, takeable: false, sent: false });
    ui.k.clues.push(at('patrol', lie.cop.x, lie.cop.y, 'Патрульный'), at('body', lie.x, lie.y, V.name));
    ui.note('scene', 'Патруль', `${g.name}: под снегом нашли тело. По снимку это ${V.name}.`, [], 'lost:body');
    ui.ring(ui.dispatcher, `Диспетчер. ${g.name}. Собака нашла тело, под деревом, под снегом. По снимку это ${V.name}. Патрульный стоит рядом и никого не подпускает. Мне жаль, детектив.`);
  }

  save(): HuntSave { return { tried: [...this.tried], run: this.run }; }
  load(s: HuntSave | undefined) { if (s) { this.tried = new Set(s.tried); this.run = s.run; } this.retag(); }
}

/** In the words of whoever heard the door a second time. */
export const AGAIN = 'дверь открыли ключом';
/** What the patrolman by him says. */
export const copSays = (d: Dead, V: Person, name: string, fresh = false) => fresh ? `${name}. Прочесали с собакой, она и нашла. Лежит под деревом, снегом сверху присыпали руками. От дороги колея и одни следы, туда и обратно. Мы ничего не трогали.` : `${name}. Прочесали с собакой, она и нашла. ${he(V, 'Лежал', 'Лежала')} под деревом, снега сверху на ладонь. Следов вокруг нет, всё занесло${d.lie.sled ? ', но под снегом колея: сюда что-то тащили' : ''}. Мы ничего не трогали.`;
export const FROZEN = (V: Person, fresh = false) => fresh ? `${he(V, 'Он', 'Она')} в пальто и ботинках. Карманы пустые: ни кошелька, ни телефона, ни ключей. На запястьях следы верёвки. Тело ещё не промёрзло: ${he(V, 'лежал', 'лежала')} здесь несколько часов. Крови на снегу почти нет.` : `${he(V, 'Он', 'Она')} в пальто и ботинках. Карманы пустые: ни кошелька, ни телефона, ни ключей. Тело промёрзло, ${he(V, 'лежал', 'лежала')} здесь не первую ночь. Крови на снегу нет.`;
/** The laboratory's word on the boards. */
export const stainSays = (V: Person, K: Person) => `Пол, взят дома: ${K.name}. Сверху чисто, мыли с хлоркой, а в щелях и под досками кровь. ДНК совпадает с зубной щёткой, это ${V.name}. Доски пропитаны насквозь, вытекло не меньше двух литров. После такого не живут.`;
/** The same out of a flat where nobody lives: it tells who died there, and not by whose hand. */
export const emptySays = (V: Person) => `Половицы из пустой квартиры. Сверху вымыто с хлоркой, а в щелях и под досками кровь, свежая. ДНК совпадает с зубной щёткой, это ${V.name}. Вытекло не меньше двух литров. После такого не живут.`;
export const boardsSay = (old: boolean) => `Половицы здесь светлее, чем вокруг, и пахнут хлоркой.${old ? ' Мыли одно это место.' : ''} В щелях осталось что-то тёмное.`;

/** The boards that were scrubbed, seen from above. */
export function drawStain(g: CanvasRenderingContext2D, s: Dead['stain'], vx: number, vy: number) {
  const x = Math.round(s.x * T - vx), y = Math.round(s.y * T - vy);
  g.fillStyle = 'rgba(255,240,214,.13)'; g.fillRect(x - 9, y - 5, 18, 11); g.fillRect(x - 6, y - 7, 13, 15);
  g.fillStyle = 'rgba(70,14,10,.45)'; for (const [dx, dy, w] of [[-6, -3, 8], [-2, 1, 7], [-7, 4, 6]]) g.fillRect(x + dx, y + dy, w, 1);
}

/**
 * Where in his home the things of the case are. The home itself is as his life has made it (home.ts); here what he
 * wore that evening, the gun, the knife and the dead one's wallet are laid in it, each where a man of his nature
 * would put it: the scared one stuffs it in the wash, the sly one finds the cistern or the space behind the books, the cold one
 * cleans it and puts it back, the hot one hides nothing, the gang's man keeps it under the pillow. An innocent
 * may have had his coat in the wash that week too: the place alone proves nothing.
 *
 * Dice of its own, by the town, the case and the home: the same at every visit. Draft wording.
 */
import { Rng } from '../core/rng';
import { shoeSize, spelt, type Case, type Surface } from './case';
import { footprint, placeOn, SURFACES, type Item, type ItemArt, type Take } from './devices';
import type { City, Person } from './gen';
import { kindIn, type Kind } from './grill';
import type { HomeSpot } from './home';
import { phoneOf } from './order';
import { boardsSay } from './hunt';
import { sledgeSpot } from './sledge';
import { writerOf } from './staged';
import { WEAR } from './wear';
import { cap, he } from './words';

type Small = 'gun' | 'blade' | 'wallet' | 'loot' | 'keys';
/** Their pictures are drawn large, to be held up; lying about they are to the scale of the rest. */
const PIC: Record<Small, { art: ItemArt; k: number; name: string }> = { gun: { art: 'pistol', k: 0.45, name: 'Пистолет' }, blade: { art: 'blade', k: 0.42, name: 'Складной нож' }, wallet: { art: 'wallet', k: 1, name: 'Кошелёк' }, loot: { art: 'watch', k: 0.36, name: 'Часы' }, keys: { art: 'keys', k: 0.42, name: 'Ключи' } };
/** The first of these the home has; the rest of its furniture after them. */
const WHERE: Record<Kind, Surface[]> = {
  soft: ['washer', 'hamper', 'bin', 'bed', 'sofa'], sly: ['toilet', 'shelf'], cold: ['sideboard', 'night', 'desk', 'coffee'],
  hot: ['coffee', 'sideboard', 'kitchen', 'night', 'desk'], gang: ['bed', 'sofa', 'night', 'sideboard'],
};
const REST: Surface[] = ['sideboard', 'night', 'desk', 'coffee', 'kitchen', 'bed', 'sofa', 'toilet', 'basin', 'washer', 'bin', 'coats', 'wardrobe'];
const AT: Partial<Record<Surface, string>> = {
  washer: 'Лежал в барабане стиральной машины', hamper: 'Лежал в корзине, под бельём', bin: 'Лежал в мусоре, под пакетом', toilet: 'Лежал в бачке, под водой', shelf: 'Стоял за книгами',
  bed: 'Лежал под подушкой', sofa: 'Лежал между подушками дивана',
};
const OPEN = 'Лежал на виду';
/** What people write down for themselves. */
const LEAVES = ['оплатить счета\nпозвонить в сервис\nкупить лампочки', 'масло поменять\nсвечи\nспросить про шины', 'отдать книгу\nкупить соль\nпочта до шести'];
/** A phone is not hidden: it lies where he left it. */
const PHONE: Surface[] = ['night', 'coffee', 'desk', 'sideboard', 'kitchen', 'sofa', 'bed'];

/** `guns`: those of the household whose gun is to be compared with the case from the scene. */
export function hideIn(k: Case, city: City, unit: number, spots: HomeSpot[], guns: Person[]): void {
  const old = spelt(k), stain0 = boardsSay(old);
  const P = city.people, rng = new Rng(`hide ${city.seed} ${k.n} ${unit}`);
  const all = city.units[unit].residents.map((id) => P[id]).filter((p) => !p.gone), spot = (s: Surface) => spots.find((x) => x.surf === s);
  const every = () => spots.flatMap((s) => s.items.map((it) => ({ s, it })));

  for (const p of all) {
    // What he wore: one coat, one pair of shoes.
    let coat = every().find((x) => x.it.ev?.key.endsWith(`:wear:${p.id}`));
    if (!coat) { const it = made(p, `w-${p.genome.clothes in WEAR ? p.genome.clothes : 'coat'}` as ItemArt, 'wear', `${cap(p.coatName)}, ${p.name}`, 'В карманах только мелочь.', unit); it.dye = p.coat; coat = { s: force(rng, spots, it), it }; }
    let shoes = every().find((x) => x.it.ev?.key.endsWith(`:shoes:${p.id}`)) ?? every().find((x) => x.it.ev?.key.endsWith(`:foot:${p.id}`));
    if (!shoes) { const it = made(p, p.sex === 'f' ? 's-flats' : 's-brogues', 'shoes', `Обувь, ${p.name}`, `Размер ${shoeSize(p)}. Подошвы сухие.`, unit); shoes = { s: byFoot(rng, spots, it), it }; }
    take(coat.it, 'coat', p); take(shoes.it, 'shoes', p);

    const guilty = p === k.killer, sus = k.suspects.some((s) => s.p === p);
    if (!guilty && !(sus && rng.chance(0.3))) continue;
    const kind = kindIn(k, p);
    if (kind === 'soft') {
      const w = spot('washer') ?? spot('hamper');
      if (w) { move(coat, w); lay(coat.it, w, 0.62, 28); say(coat.it, `Мокрое, свёрнуто комом.${old ? ' Стирали одну эту вещь.' : ''}`); }
      else say(coat.it, old ? 'Ещё сырое. Недавно стирали.' : 'Ещё сырое.');
    } else if (kind === 'sly') {
      const w = coat.s.surf === 'coats' ? spots.find((s) => s.surf === 'wardrobe' && s.of.includes(p.id)) ?? spot('wardrobe') : undefined;
      if (w) { const it = coat.it; move(coat, w); w.items.pop(); w.items.unshift(it); it.x = 212 - footprint(it.art)[0]; it.y = 43; }
      say(coat.it, w ? 'Висит в глубине, за остальными. На вешалке в прихожей его крючок пуст.' : 'Вывернуто подкладкой наружу.');
      say(shoes.it, `Размер ${shoeSize(p)}. Подошвы вымыты.`);
    } else if (kind === 'cold') {
      say(coat.it, 'Вычищено, пахнет растворителем. Висит ровно, плечо к плечу.');
      say(shoes.it, `Размер ${shoeSize(p)}. Начищены, подошвы вымыты щёткой.`);
    }
  }

  const put = (p: Person, what: Small, text: string) => {
    const kind = kindIn(k, p), pic = what === 'loot' && k.loot!.worn.art === 'ring' ? { art: 'ring' as ItemArt, k: 0.36, name: 'Кольцо' } : PIC[what], likely = kind === 'sly' ? rng.shuffle(WHERE.sly.slice()) : WHERE[kind];
    const it: Item = { art: pic.art, name: pic.name, x: 0, y: 0, k: pic.k, ev: { key: what === 'wallet' ? `search:${p.id}` : `look:${unit}:${what}:${p.id}`, title: 'Осмотр жилья', text: '', tags: [], take: { kind: what, pid: p.id } } };
    let at: HomeSpot | undefined;
    for (const surf of [...likely, ...REST]) { at = spots.find((s) => s.surf === surf && (!s.of.length || s.of.includes(p.id)) && small(rng, s, it)); if (at) break; }
    at ??= force(rng, spots, it);
    let where = at.surf in AT && !(kind === 'cold' && at.surf === 'bed') ? AT[at.surf]! : OPEN;
    if (what === 'loot') where = where.replace(/^Лежал/, k.loot!.worn.art === 'watch' ? 'Лежали' : 'Лежало').replace(/^Стоял/, k.loot!.worn.art === 'watch' ? 'Лежали' : 'Лежало');
    if (what === 'keys') where = where.replace(/^Лежал/, 'Лежали').replace(/^Стоял/, 'Лежали');
    it.said = `${text} ${where}.`;
    it.ev!.text = `${what === 'wallet' ? `${p.name}: дома кошелёк с документами ${k.lost ? he(k.victim, 'пропавшего', 'пропавшей') : he(k.victim, 'погибшего', 'погибшей')}.` : what === 'loot' ? text : `${pic.name}: ${p.name}. ${text}`} ${where}.`;
    if (what === 'wallet') it.open = 'wallet';
    else it.shot = { art: pic.art as 'pistol' | 'blade' | 'watch' | 'ring' | 'keys', name: pic.name, text: `${it.said}` };
  };
  for (const p of all) {
    const cold = kindIn(k, p) === 'cold';
    if (guns.includes(p)) put(p, 'gun', `Девятый калибр${old ? ', как у гильзы с места' : ''}. ${cold ? 'Вычищен и смазан.' : 'Стреляли из него недавно или нет, по виду не скажешь.'}`);
    if (p === k.killer && k.hand.way === 'blade') put(p, 'blade', `Клинок узкий, у острия зазубрина. ${cold ? 'Вычищен и сложен.' : 'Вымыт наспех.'}`);
    // The one thing he could not bring himself to sell.
    if (p === k.killer && k.loot) put(p, 'loot', `${cap(k.loot.worn.name)}. На обороте инициалы: ${k.victim.name.split(' ').map((x) => x[0]).join('. ')}.`);
    // He locked up after himself, and has not got rid of them yet.
    if (p === k.killer && k.staged) put(p, 'keys', `Связка: два ключа и кожаный брелок. Дома ${he(p, 'у него', 'у неё')} замки другие.`);
    if (k.secrets?.some((s) => s.kind === 'found' && s.p === p)) put(p, 'wallet', `Документы ${he(k.victim, 'погибшего', 'погибшей')}. Денег нет.`);
  }
  // Of one he has hidden: his papers, and the boards where it was done.
  const dead = k.lost?.dead;
  // Of one he has kept elsewhere only the papers are here.
  if (k.lost?.held && all.includes(k.killer)) put(k.killer, 'wallet', `Документы ${he(k.victim, 'пропавшего', 'пропавшей')}. Карта на месте, денег нет.`);
  else if (dead && all.includes(k.killer)) {
    const K = k.killer, { stain } = dead, b = city.buildings[stain.b], fl = b.floors[stain.f], room = fl.rooms[fl.room[Math.floor(stain.y - b.y) * b.w + Math.floor(stain.x - b.x)]];
    put(K, 'wallet', `Документы ${he(k.victim, 'пропавшего', 'пропавшей')}. Карта на месте, денег нет.`);
    const it: Item = { art: 'stain', name: 'Светлое пятно', x: 0, y: 0, said: stain0, shot: { art: 'stain', name: 'Пол', text: stain0 }, ev: { key: `look:${unit}:stain:${K.id}`, title: 'Осмотр жилья', text: `Пол: ${K.name}. ${stain0}`, tags: [], take: { kind: 'stain', pid: K.id } } };
    spots.push({ id: `${unit}:floor0`, surf: 'floor', name: FLOOR[room?.type ?? ''] ?? 'Пол', items: [it], b: stain.b, f: stain.f, x: stain.x, y: stain.y, hw: 0.4, hh: 0.4, near: 1.3, of: [], bare: 'Доски сняты, под ними перекрытие.' });
  }
  // Everybody has something written by hand at home: with whose the note is to be compared.
  if (k.staged) for (const p of all) if (k.suspects.some((s) => s.p === p)) {
    const body = rng.pick(LEAVES), name = 'Листок, исписанный от руки', text = `${p.name}, от руки: «${body.replace(/\n/g, ', ')}».`;
    const it: Item = { art: 'note', name, x: 0, y: 0, doc: { paper: 'note', hand: true, writer: writerOf(k, p), body }, ev: { key: `look:${unit}:script:${p.id}`, title: 'Осмотр жилья', text, tags: [], take: { kind: 'script', pid: p.id } } };
    if (!PHONE.some((surf) => { const s = spots.find((x) => x.surf === surf && (!x.of.length || x.of.includes(p.id))); return !!s && small(rng, s, it); })) force(rng, spots, it);
  }
  // The phones of the gang, last: the rest lies as it lay before there were any.
  if (k.street) for (const p of all) if (p.gang === k.street.gang) {
    const mobile = phoneOf(k, city, p), it: Item = { art: 'phonelie', name: 'Телефон', x: 0, y: 0, k: 1, ev: mobile.ev, mobile };
    if (!PHONE.some((surf) => { const s = spots.find((x) => x.surf === surf && (!x.of.length || x.of.includes(p.id))); return !!s && small(rng, s, it); })) force(rng, spots, it);
  }
  // A sled, where there is one: whose it is taken for, he who is asked about most of those at home.
  const by = all.find((p) => p === k.killer) ?? all.find((p) => k.suspects.some((s) => s.p === p)) ?? all[0], sled = by && sledgeSpot(k, city, unit, by);
  if (sled) spots.push(sled);
}

const FLOOR: Record<string, string> = { living: 'Пол в гостиной', kitchen: 'Пол на кухне', bedroom: 'Пол в спальне', hall: 'Пол в прихожей', dining: 'Пол в столовой', study: 'Пол в кабинете' };
const made = (p: Person, art: ItemArt, key: string, name: string, text: string, unit: number): Item => ({ art, name, x: 0, y: 0, ev: { key: `look:${unit}:any:${key}:${p.id}`, title: 'Осмотр жилья', text: `${name}. ${text}`, tags: [] }, said: text });
function take(it: Item, kind: Take['kind'], p: Person) { it.ev!.take = { kind, pid: p.id }; }
function say(it: Item, text: string) {
  // What is felt in the pocket is felt there still.
  const more = it.box ? ' Во внутреннем кармане что-то твёрдое.' : '';
  it.said = text + more;
  it.ev!.text = `${it.name}. ${text}${more}`;
}
function move(x: { s: HomeSpot; it: Item }, to: HomeSpot) {
  x.s.items.splice(x.s.items.indexOf(x.it), 1);
  to.items.push(x.it);
  x.s = to;
}
/** In the middle of what can hold things. */
function lay(it: Item, s: HomeSpot, k: number, rot: number) {
  const a = SURFACES[s.surf].area, [w, h] = footprint(it.art, k, rot), [x0, x1] = s.flip ? [256 - a[2], 256 - a[0]] : [a[0], a[2]];
  Object.assign(it, { k, rot, x: Math.round((x0 + x1 - w) / 2), y: Math.round((a[1] + a[3] - h) / 2) });
}
/** Between the books: where a sheet can be tucked in, and its foot on the board. */
const GAPS: [number, number][] = [[112, 27], [189, 27], [124, 89], [142, 149]];
function small(rng: Rng, s: HomeSpot, it: Item): boolean {
  const { k = 1 } = it, own = SURFACES[s.surf];
  if (s.surf === 'toilet') {
    if (s.items.some((o) => o.inside)) return false;
    // The cistern's own middle, among its works.
    const kk = k * 0.62, [w, h] = footprint(it.art, kk);
    // The knife low, on the water: higher it is lost against the arm of the float.
    Object.assign(it, { k: kk, rot: 0, inside: true, x: it.art === 'blade' ? 90 : 122 - (w >> 1), y: it.art === 'blade' ? 21 : Math.max(5, 16 - (h >> 1)) });
    s.items.push(it);
    return true;
  }
  if (s.surf === 'shelf') {
    const gap = GAPS.find(([x, y]) => !s.items.some((o) => Math.abs(o.x - x) < 14 && Math.abs(o.y - y) < 40));
    if (!gap) return false;
    const kk = it.art === 'blade' ? 0.22 : it.art === 'pistol' ? 0.27 : 0.8, rot = it.art === 'wallet' ? 0 : 90, [w, h] = footprint(it.art, kk, rot);
    Object.assign(it, { k: kk, rot, x: gap[0] + ((20 - w) >> 1), y: gap[1] + 33 - h });
    s.items.push(it);
    return true;
  }
  if (s.surf === 'washer' || s.surf === 'hamper') {
    lay(it, s, k * (own.k ?? 1), 20);
    // Beside what is in there already, not upon its middle.
    if (s.items.length) it.y += 12;
    s.items.push(it);
    return true;
  }
  if (s.surf === 'coats' || s.surf === 'wardrobe' || s.surf === 'basin') return false;
  // A bed is seen whole: there it would be a speck.
  return placeOn(rng, s, it, k * Math.max(own.k ?? 1, 0.6));
}
/** There is always somewhere: over what lies there, if need be. */
function force(rng: Rng, spots: HomeSpot[], it: Item): HomeSpot {
  for (const surf of ['bed', 'sofa', ...REST] as Surface[]) { const s = spots.find((x) => x.surf === surf); if (s && placeOn(rng, s, it)) return s; }
  const s = spots.find((x) => ['bed', 'sofa', 'coffee', 'kitchen', 'sideboard'].includes(x.surf)) ?? spots[0];
  lay(it, s, 0.6, 0);
  s.items.push(it);
  return s;
}
/** Shoes with no rack and no wardrobe to stand in: on the floor by the bed or the sofa. */
function byFoot(rng: Rng, spots: HomeSpot[], it: Item): HomeSpot {
  const s = spots.find((x) => x.surf === 'bed') ?? spots.find((x) => x.surf === 'sofa');
  if (!s) return force(rng, spots, it);
  const n = s.items.filter((o) => o.ev?.key.includes(':any:shoes:')).length;
  Object.assign(it, s.surf === 'bed' ? { x: 228, y: 120 + n * 22 } : { x: 100 + n * 34, y: 116 });
  s.items.push(it);
  return s;
}

/**
 * What people wear over everything else: its name, how it reads from afar, what its cloth leaves on a
 * weapon, and who puts it on. One home for the words: the witnesses, the lab, the board and the facts lit
 * in a text all take them from here.
 */
import { Rng } from '../core/rng';
import type { Genome } from '../render/faceGen';
import { WEATHER } from './season';

export type Wear = Extract<Genome['clothes'], 'coat' | 'hoodie' | 'zip' | 'bomber' | 'denim' | 'parka' | 'puffer' | 'flannel' | 'cardigan'>;
type Gender = 'n' | 'f' | 'm';
type Cloth = 'wool' | 'cotton' | 'denim' | 'nylon';

interface Garment {
  /** «худи», and after «в»: «худи». */
  name: string; at: string; g: Gender;
  /** What a passer-by makes of it across the road, after «в тёмн…». */
  far: string;
  cloth: Cloth;
  /** Has a hood to put up. */
  hood?: boolean;
  /** How often it is worn: the young, the middle-aged, the old. */
  often: [number, number, number];
  /** The same for a snowy night: only what is warm goes out in it. */
  snow?: [number, number, number];
  /** Worn under it, at home or in a bar, when it snows. */
  under?: boolean;
}
export const WEAR: Record<Wear, Garment> = {
  hoodie: { name: 'худи', at: 'худи', g: 'n', far: 'ой кофте', cloth: 'cotton', hood: true, often: [5, 2, 0.3], under: true },
  zip: { name: 'толстовка', at: 'толстовке', g: 'f', far: 'ой кофте', cloth: 'cotton', hood: true, often: [4, 3, 1], under: true },
  bomber: { name: 'бомбер', at: 'бомбере', g: 'm', far: 'ой куртке', cloth: 'nylon', often: [5, 3, 1], snow: [3, 1.5, 0.3] },
  denim: { name: 'джинсовка', at: 'джинсовке', g: 'f', far: 'ой куртке', cloth: 'denim', often: [6, 4, 1.5] },
  parka: { name: 'парка', at: 'парке', g: 'f', far: 'ой куртке', cloth: 'nylon', hood: true, often: [2, 3, 3], snow: [4, 4, 4] },
  puffer: { name: 'пуховик', at: 'пуховике', g: 'm', far: 'ой куртке', cloth: 'nylon', often: [3, 3, 3], snow: [5, 4.5, 4] },
  flannel: { name: 'рубашка в клетку', at: 'рубашке в клетку', g: 'f', far: 'ой рубашке', cloth: 'cotton', often: [3, 4, 3], under: true },
  cardigan: { name: 'кардиган', at: 'кардигане', g: 'm', far: 'ой кофте', cloth: 'wool', often: [1, 3, 5], under: true },
  coat: { name: 'пальто', at: 'пальто', g: 'n', far: 'ом пальто', cloth: 'wool', often: [1.5, 3.5, 6], snow: [0.7, 1.5, 2.7] },
};
export const WEARS = Object.keys(WEAR) as Wear[];

/** The face generator's clothes colours, in its order, as stems: «син» + «ее». */
const COLOURS: [stem: string, soft?: boolean][] = [['син', true], ['бордов'], ['зелён'], ['серо-бежев'], ['чёрн'], ['лилов'], ['коричнев'], ['сер'], ['винн']];
/** Every colour there is, as `fibreColour` and `colourWord` say it. */
export const COLOUR_WORDS = COLOURS.map(([stem, soft]): [string, string] => [stem + (soft ? 'ие' : 'ые'), stem + (soft ? 'яя' : 'ая')]);
const END: Record<Gender, [string, string]> = { n: ['ое', 'ее'], f: ['ая', 'яя'], m: ['ый', 'ий'] };
/** Jeans come in blue, grey, black and sand; no lilac ones. */
const JEANS = [0, 3, 4, 7];

/** «бордовое худи», «синяя джинсовка». */
export function wearName(w: Wear, cloth: number): string {
  const [stem, soft] = COLOURS[cloth];
  return `${stem}${END[WEAR[w].g][soft ? 1 : 0]} ${WEAR[w].name}`;
}

const bandOf = (age: number) => (age < 36 ? 0 : age < 61 ? 1 : 2);
/** One of the list, by the weights; the same one every time for the same `key`. */
function draw(seed: number, key: string, list: Wear[], often: (w: Wear) => number): Wear {
  let r = new Rng(seed).fork(key).next() * list.reduce((s, w) => s + often(w), 0);
  return list.find((w) => (r -= often(w)) < 0) ?? list[list.length - 1];
}
/**
 * What he goes out in: by his age, the weather and what is on his head — a hood needs one on the garment
 * (in the snow the garment comes first and the headwear follows, see winterWear), a hat no sweatshirt.
 */
export function wearFor(seed: number, key: string | number, age: number, hat: string | null, cloth: number, snow = WEATHER === 'snow'): Wear {
  const band = bandOf(age);
  if (snow) return draw(seed, `wear${key}`, WEARS.filter((w) => WEAR[w].snow && (hat !== 'hat' || w !== 'bomber')), (w) => WEAR[w].snow![band]);
  return draw(seed, `wear${key}`, WEARS.filter((w) => (hat === 'hood' ? WEAR[w].hood : hat === 'hat' ? !WEAR[w].hood && w !== 'bomber' : true) && (w !== 'denim' || JEANS.includes(cloth))), (w) => WEAR[w].often[band]);
}
/** What is under the warm things once he is inside; none when he goes about without them. */
export const underFor = (seed: number, key: string | number, age: number, snow = WEATHER === 'snow'): Wear | undefined =>
  (snow ? draw(seed, `under${key}`, WEARS.filter((w) => WEAR[w].under), (w) => WEAR[w].often[bandOf(age)]) : undefined);

type Worn = { coat: string; coatName: string; genome: Genome };
export const wearOf = (p: Worn): Garment => WEAR[p.genome.clothes as Wear] ?? WEAR.coat;

/** A colour's stem and whether it is a soft one: «тёмно-зелёная куртка» → «тёмно-зелён». */
const stemOf = (p: Worn): [string, boolean] => { const w = p.coatName.split(' ')[0]; return [w.slice(0, -2), /(?:ее|яя|ий)$/.test(w)]; };
/** «бордовое худи» → «в бордовом худи», «синяя рубашка в клетку» → «в синей рубашке в клетку». */
export function inWear(p: Worn): string {
  const [stem, soft] = stemOf(p), noun = p.coatName.slice(p.coatName.indexOf(' ') + 1);
  const g = WEARS.map((w) => WEAR[w]).find((x) => x.name === noun) ?? wearOf(p);
  return `в ${stem}${g.g === 'f' ? (soft ? 'ей' : 'ой') : soft ? 'ем' : 'ом'} ${g.at}`;
}
export const light = (p: Worn) => { const n = parseInt(p.coat.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 110; };
/** All that is seen of it from afar: «в тёмной куртке». */
export const wearAfar = (p: Worn) => `в ${light(p) ? 'светл' : 'тёмн'}${wearOf(p).far}`;
/** Fibres of its colour: «бордовые». */
export const fibreColour = (p: Worn) => { const [stem, soft] = stemOf(p); return stem + (soft ? 'ие' : 'ые'); };
/** The colour said of clothes in general: «бордовая» (одежда). */
export const colourWord = (p: Worn) => { const [stem, soft] = stemOf(p); return stem + (soft ? 'яя' : 'ая'); };

/** What the lab says of the threads, and which clothes shed such ones. */
export const FIBRES: Record<Cloth, { of: string; from: string }> = {
  wool: { of: 'шерсть', from: 'от пальто или кардигана' },
  cotton: { of: 'хлопок', from: 'от худи, толстовки или рубашки' },
  denim: { of: 'плотный джинсовый хлопок', from: 'от джинсовки' },
  nylon: { of: 'нейлон', from: 'от куртки: бомбера, парки или пуховика' },
};
export const clothOf = (p: Worn) => wearOf(p).cloth;

/** Every form the clothes take in the texts, for the facts lit in a line. «Парке» only after a feminine word: «в городском парке» is a park. */
export const WEAR_RE = '[а-яё-]+(?:(?:ое|ее|ом|ем) (?:пальто|худи)|(?:ый|ий|ом|ем) (?:бомбере?|пуховике?|кардигане?)|(?:ая|яя|ой|ей) (?:рубашк[ае] в клетку|(?:толстовк|джинсовк|парк|рубашк|кофт|куртк)[ае]))';

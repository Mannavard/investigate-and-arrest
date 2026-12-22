/**
 * The face library: one entry per drawn head. The features drawn into a head can't be swapped, so they are
 * written down here, in the genome's own words; a genome may only take a head whose card agrees with it.
 */
import { describe, type Genome } from '../../src/render/faceGen';

export interface Card {
  id: string;
  sex: 'm' | 'f';
  ages: number[];
  body: 'm' | 's' | 'f';
  /** The face phrase of describe(), '' when it has none. */
  shape: '' | 'широкое лицо, тяжёлый подбородок' | 'худое узкое лицо' | 'вытянутое лицо' | 'круглое лицо';
  nose: '' | 'нос с горбинкой' | 'широкий нос';
  brows: boolean;
  ears: '' | 'большие уши' | 'оттопыренные уши' | 'большие оттопыренные уши';
}

const c = (id: string, sex: 'm' | 'f', ages: number[], body: Card['body'], shape: Card['shape'], nose: Card['nose'], brows: boolean, ears: Card['ears']): Card =>
  ({ id, sex, ages, body, shape, nose, brows, ears });

export const FACES: Card[] = [
  c('a_docker-0', 'm', [1], 'm', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
  c('a_docker-1', 'm', [1, 2], 'm', 'широкое лицо, тяжёлый подбородок', '', true, ''),
  c('a_docker-2', 'm', [0, 1], 'm', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
  c('a_docker-3', 'm', [1], 'm', 'широкое лицо, тяжёлый подбородок', '', true, ''),
  c('b_widow-0', 'f', [2], 'f', 'вытянутое лицо', '', false, 'большие уши'),
  c('b_widow-1', 'f', [2], 'f', 'худое узкое лицо', '', false, 'большие уши'),
  c('b_widow-2', 'f', [2], 'f', '', '', false, 'большие уши'),
  c('b_widow-3', 'f', [2], 'f', 'вытянутое лицо', '', true, 'большие уши'),
  c('c_clerk-0', 'm', [0, 1], 's', 'худое узкое лицо', 'нос с горбинкой', true, 'большие оттопыренные уши'),
  c('c_clerk-1', 'm', [0, 1], 's', 'вытянутое лицо', '', false, 'большие оттопыренные уши'),
  c('c_clerk-2', 'm', [0, 1], 's', 'худое узкое лицо', '', true, 'большие оттопыренные уши'),
  c('c_clerk-3', 'm', [0, 1], 's', 'худое узкое лицо', 'широкий нос', true, 'большие оттопыренные уши'),
  c('d_barmaid-2', 'f', [0, 1], 'f', '', '', false, ''),
  c('e_young-0', 'f', [0], 'f', '', '', false, ''),
  c('e_young-1', 'f', [0], 'f', '', '', true, ''),
  c('f_mid-0', 'f', [1], 'f', 'худое узкое лицо', '', false, ''),
  c('g_oldman-0', 'm', [2], 's', 'вытянутое лицо', 'нос с горбинкой', true, 'большие уши'),
  c('g_oldman-3', 'm', [2], 's', 'вытянутое лицо', 'нос с горбинкой', false, 'большие уши'),
  c('k_f2', 'f', [0], 'f', 'худое узкое лицо', '', true, ''),
  c('k_f4', 'f', [1], 'f', 'круглое лицо', '', false, ''),
  c('k_f5', 'f', [1], 'f', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
  c('k_f6', 'f', [1], 'f', 'худое узкое лицо', '', false, ''),
  c('k_m1', 'm', [0], 's', '', '', false, ''),
  c('k_m2', 'm', [0, 1], 's', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
  c('k_m3', 'm', [1], 'm', 'круглое лицо', '', false, ''),
  c('k_m4', 'm', [1, 2], 'm', 'вытянутое лицо', 'широкий нос', true, ''),
  c('l_f1', 'f', [0], 'f', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
  c('l_f2', 'f', [0], 'f', 'худое узкое лицо', '', false, ''),
  c('l_f3', 'f', [0, 1], 'f', '', '', false, ''),
  c('l_f4', 'f', [0, 1], 'f', 'вытянутое лицо', 'нос с горбинкой', true, ''),
  c('l_f5', 'f', [1], 'f', 'круглое лицо', 'широкий нос', false, ''),
  c('l_f6', 'f', [1], 'f', 'худое узкое лицо', '', true, ''),
  c('l_f7', 'f', [1], 'f', 'круглое лицо', '', false, ''),
  c('l_f8', 'f', [2], 'f', 'круглое лицо', '', false, ''),
  c('l_f0', 'f', [2], 'f', '', '', false, ''),
  c('l_m1', 'm', [0], 's', 'худое узкое лицо', '', false, ''),
  c('l_m2', 'm', [0, 1], 's', '', '', false, ''),
  c('l_m4', 'm', [1], 's', 'худое узкое лицо', '', true, ''),
  c('l_m5', 'm', [1], 's', 'круглое лицо', '', false, ''),
  c('l_m6', 'm', [0, 1], 'm', 'широкое лицо, тяжёлый подбородок', '', false, ''),
  c('l_m7', 'm', [0], 'm', 'круглое лицо', 'широкий нос', true, ''),
  c('l_m9', 'm', [2], 's', 'круглое лицо', 'широкий нос', false, ''),
  c('l_m0', 'm', [2], 's', 'широкое лицо, тяжёлый подбородок', 'широкий нос', true, ''),
];

const SHAPES = ['широкое лицо, тяжёлый подбородок', 'худое узкое лицо', 'вытянутое лицо', 'круглое лицо'];
const NOSES = ['нос с горбинкой', 'широкий нос'];

/** What describe() says about the features that are part of a drawn head. */
export function headWords(g: Genome) {
  const d = describe(g);
  return {
    shape: d.find((w) => SHAPES.includes(w)) ?? '',
    nose: d.find((w) => NOSES.includes(w)) ?? '',
    brows: d.includes('густые брови'),
    ears: d.find((w) => w.endsWith(' уши')) ?? '',
  };
}

/** Disagreements between a genome's testimony and a head's card; empty — the head may be used. */
export function mismatches(g: Genome, f: Card): string[] {
  const w = headWords(g);
  const out: string[] = [];
  if (g.sex !== f.sex) out.push('пол');
  if (!f.ages.includes(g.age)) out.push('возраст');
  if (w.shape !== f.shape) out.push('форма лица');
  if (w.nose !== f.nose) out.push('нос');
  if (w.brows !== f.brows) out.push('брови');
  if (w.ears !== f.ears) out.push('уши');
  return out;
}

/** The other way round, as the game would do it: write the head's features into the genome, so the words follow the picture. */
export function wear(g: Genome, f: Card): Genome {
  const [jaw, hw] = ({ 'широкое лицо, тяжёлый подбородок': ['square', 8], 'худое узкое лицо': ['narrow', 6], 'вытянутое лицо': ['long', 6], 'круглое лицо': ['round', 7], '': ['round', 6] } as const)[f.shape];
  return {
    ...g, sex: f.sex, age: f.ages.includes(g.age) ? g.age : f.ages[0] as Genome['age'], jaw, hw,
    nose: f.nose === 'широкий нос' ? 'wide' : f.nose ? 'hook' : 'small', brow: f.brows ? 'thick' : 'thin',
    ear: f.ears.startsWith('большие') ? 2 : 1, earOut: f.ears.includes('оттопыренные'),
  };
}

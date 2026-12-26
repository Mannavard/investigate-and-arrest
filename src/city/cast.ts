/**
 * The lasting characters: the same name and face in every town. Put together from the townspeople's own portrait
 * parts, so they are drawn as everyone is; no one in the town may look just like one of them (`likeCast`).
 */
import { FACE_PALETTES, makeGenome, type Genome } from '../render/faceGen';
import { FACES, wear } from '../render/portrait/faces';
import type { Look } from './paint';

export type CastId = 'gus' | 'harris' | 'pros' | 'medic' | 'lab' | 'disp';
export interface Member { name: string; genome: Genome }

function member(name: string, face: string, genes: Partial<Genome> & Pick<Genome, 'sex' | 'age'>): Member {
  const plain: Partial<Genome> = { scar: false, mole: null, freckles: false, lipstick: false, earring: false, facial: 'none', glasses: 'none' };
  const g = { ...makeGenome(`cast-${name}`, genes), ...plain, ...genes };
  return { name, genome: { ...wear(g, FACES.find((f) => f.id === face)!), face } };
}

export const CAST: Record<CastId, Member> = {
  /** The partner on his last case (docs/mentor.md). */
  gus: member('Гас Мэллори', 'a_docker-1', { sex: 'm', age: 2, skin: 0, hair: 'receding', hairColor: 6, facial: 'beard', iris: 2, clothes: 'coat', cloth: 6 }),
  harris: member('Полковник Харрис', 'l_m0', { sex: 'm', age: 2, skin: 1, hair: 'buzz', hairColor: 6, iris: 4, clothes: 'tie', cloth: 0 }),
  pros: member('Прокурор Торн', 'l_m5', { sex: 'm', age: 1, skin: 2, hair: 'slick', hairColor: 0, facial: 'goatee', iris: 0, clothes: 'tie', cloth: 4 }),
  medic: member('Доктор Крейн', 'l_f0', { sex: 'f', age: 2, skin: 3, hair: 'curlyF', hairColor: 6, iris: 1, clothes: 'blouse', cloth: 0, uniform: 'lab' }),
  lab: member('Майлз Картер', 'l_m2', { sex: 'm', age: 0, skin: 3, hair: 'curly', hairColor: 0, iris: 0, clothes: 'shirt', cloth: 0, uniform: 'lab' }),
  /** The voice that gives every call; on shift all night. */
  disp: member('Дорис Уэйд', 'l_f5', { sex: 'f', age: 1, skin: 3, hair: 'bun', hairColor: 0, iris: 1, clothes: 'shirt', cloth: 0, uniform: 'police' }),
};

/** One of them to a glance: the same head, skin and hair. */
export const likeCast = (g: Genome) => Object.values(CAST).some(({ genome: c }) => c.face === g.face && c.skin === g.skin && c.hair === g.hair && c.hairColor === g.hairColor);

/** One of them from above, in the colours of the portrait. */
export function castLook(id: CastId): Look {
  const g = CAST[id].genome, { SKIN, HAIR, CLOTH } = FACE_PALETTES;
  return { coat: CLOTH[g.cloth], hair: HAIR[g.hairColor].c[1], skin: SKIN[g.skin][1], hat: null, hatColor: '#000', umbrella: null };
}

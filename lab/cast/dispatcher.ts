/** Takes on the dispatcher, for lab/cast.html and lab/radio.html. None is chosen yet. */
import { makeGenome, type Genome } from '../../src/render/faceGen';
import { bust } from '../../src/render/portrait/bust';
import { FACES, wear } from '../../src/render/portrait/faces';

export type Take = [face: string, words: string, genes: Partial<Genome>];
export const DISPATCHER = {
  id: 'dispatcher', name: 'Дорис Уэйд', who: 'Диспетчер, лет сорок. Спокойная, с сухим юмором, всю ночь на смене. Имя рабочее.',
  all: { sex: 'f', age: 1, skin: 0, iris: 1, clothes: 'cardigan', cloth: 5 } as Partial<Genome>,
  takes: [
    ['l_f7', 'рыжее каре с чёлкой, зелёные глаза', { hair: 'bob', hairColor: 3, iris: 3, cloth: 2 }],
    ['l_f5', 'чёрный пучок, тёмная кожа', { hair: 'bun', hairColor: 0, skin: 3, earring: true, cloth: 8 }],
    ['l_f6', 'волны с проседью, квадратные очки', { hair: 'wavy', hairColor: 8, glasses: 'square', iris: 4, cloth: 5 }],
    ['f_mid-0', 'светлая короткая стрижка', { hair: 'pixie', hairColor: 5, earring: true, iris: 2, cloth: 0 }],
    ['d_barmaid-2', 'длинные тёмные волосы, смуглая', { hair: 'long', hairColor: 1, skin: 2, cloth: 6 }],
    ['k_f4', 'рыжие кудри, круглые очки, веснушки', { hair: 'curlyF', hairColor: 4, glasses: 'round', freckles: true, iris: 3, cloth: 2 }],
  ] as Take[],
};

/** The bare bust of a take, with no wall behind it. */
export function dispatcherFace(i: number): HTMLCanvasElement {
  const [id, , genes] = DISPATCHER.takes[i], card = FACES.find((f) => f.id === id)!;
  const plain: Partial<Genome> = { scar: false, mole: null, freckles: false, lipstick: false, earring: false, facial: 'none', glasses: 'none' };
  const g = { ...makeGenome('cast-dispatcher', { sex: 'f', age: 1 }), ...plain, ...DISPATCHER.all, ...genes };
  return bust({ ...wear(g, card), face: id }, card);
}

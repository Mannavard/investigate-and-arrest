/**
 * Who gives a swab and his fingers when asked, and who does not. It follows from the man: the one who has had to do
 * with the police, the hot one, one of a gang, and whoever hides that he was there. So a refusal is something to ask
 * about, not an answer. The killer refuses too, but for one who wiped it all or never took his gloves off, and knows
 * that there is nothing of him to compare: he gives it with a smile.
 *
 * The words are the same for whoever says them: neither the refusal nor the reason tells the killer from the rest.
 *
 * Draft wording.
 */
import { Rng } from '../core/rng';
import type { Case } from './case';
import type { City, Person } from './gen';
import { kindIn, type Kind } from './grill';
import { pastOf } from './past';
import { latents } from './prints';
import { he } from './words';

/** What of him there is at the scene that a sample would be matched by: skin, a cup, his fingers. */
export const traced = (k: Case, city: City) => !!k.street || !!k.staged || k.hand.nails || k.hand.guest === 'cups' || latents(k, city).some((l) => l.pid === k.killer.id);

/** On a sample that was laid beside nothing but fingers, and matched none: it clears nobody. */
export const NO_DNA = 'ДНК с места для сравнения нет.';

/** How little an innocent is inclined to it: from `NO` on he refuses. */
const NO = 0.6;
function reluctance(k: Case, city: City, p: Person): number {
  const kind = k.secrets!.find((s) => s.p === p)?.kind;
  if (kind === 'found' || kind === 'police') return 1;
  return 0.7 * p.traits.temper + (kindIn(k, p) === 'hot' ? 0.1 : 0) + (p.gang !== undefined ? 0.4 : 0) + (pastOf(city, p).old.length ? 0.35 : 0) + (kind === 'visited' ? 0.3 : 0);
}

/** `open`: his secret is out, there is nothing more to be afraid of. */
export function refuses(k: Case, city: City, p: Person, open = false): boolean {
  // A case from before there were secrets goes on as it began.
  if (!k.secrets) return p === k.killer || new Rng(city.seed * 13 + p.id * 101 + k.n).next() < 0.15;
  if (p === k.killer) return !((k.hand.wiped || k.hand.gloves) && !traced(k, city));
  return !open && reluctance(k, city, p) >= NO;
}

const NOT: string[] = ['Нет. Не хочу, чтобы мои данные где-то лежали. Это моё право.', 'С какой стати? Без адвоката ничего сдавать не буду.', 'Нет. Меня ни в чём не обвиняют, это моё право.'];
export const refusal = (k: Case, p: Person) => k.secrets?.find((s) => s.kind === 'police' && s.p === p)?.lie ?? new Rng(p.id * 31 + k.n).pick(NOT);

const WHY: Record<Kind, string> = {
  soft: 'Я… просто боюсь. Вдруг там что-то перепутают. Такое же бывает.',
  hot: 'Потому что вы пришли ко мне как к убийце! Вот почему!',
  sly: 'Из осторожности. Сегодня это образец, завтра строчка в чужой папке. Принесите бумагу, тогда поговорим.',
  cold: 'Закон разрешает отказаться. Я отказываюсь.',
  gang: 'У нас полиции ничего не дают. Даже который час.',
};
/** Why not: what there is in his life for it, or else his nature. */
export const whyNot = (k: Case, city: City, p: Person): string =>
  p.gang === undefined && pastOf(city, p).old.length ? `Я с полицией уже ${he(p, 'имел', 'имела')} дело. Больше ничего ${he(p, 'сам', 'сама')} не отдам.` : WHY[kindIn(k, p)];

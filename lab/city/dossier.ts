/**
 * The department's dossier: what the player has learned about the people of the district, and from whom.
 * The city knows everything (gen.ts, the world's log); the dossier only what reached him — a name when
 * they meet, the base's record once he has a name, the rest from what people say about themselves and
 * about each other. It outlives the case: the next one starts with what the department already knows.
 *
 * Every line has its source, so a lie or a rumour stays one: «со слов Тессы Вендт», «сам», «база отдела».
 */
import type { World } from './world';

export interface DosLine { text: string; src: string; n: number }
export interface Dos {
  /** Single facts, by field: name, age, address, work, … — the newest word wins. */
  f: Record<string, DosLine>;
  /** What he is to others, by the other's id. */
  links: Record<number, DosLine>;
  /** What was told of him, and the evenings he gave account of. */
  told: DosLine[];
}

export function dossier(w: World, id: number): Dos {
  w.dossier ??= {};
  return (w.dossier[id] ??= { f: {}, links: {}, told: [] });
}

/** Has he a dossier at all (met, or named by someone)? */
export const hasDos = (w: World, id: number) => !!w.dossier?.[id]?.f.name;

export function learnField(w: World, id: number, field: string, line: DosLine) {
  const d = dossier(w, id);
  // A record is not overwritten by hearsay; anything else takes the newer word.
  if (d.f[field]?.src === 'база отдела' && line.src !== 'база отдела') return;
  d.f[field] = line;
}

export function learnLink(w: World, id: number, other: number, line: DosLine) {
  dossier(w, id).links[other] = line;
}

export function learnTold(w: World, id: number, line: DosLine) {
  const d = dossier(w, id);
  if (!d.told.some((x) => x.text === line.text && x.src === line.src)) d.told.push(line);
}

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
export const hasDos = (w: Pick<World, 'dossier'>, id: number) => !!w.dossier?.[id]?.f.name;
/** Does the detective know whose face it is: the name came from the man himself, not from a letter or a witness. */
export const metSelf = (w: Pick<World, 'dossier'>, id: number) => /^(знакомство|сам|сама)$/.test(w.dossier?.[id]?.f.name?.src ?? '');

export function learnField(w: World, id: number, field: string, line: DosLine) {
  const d = dossier(w, id);
  // A record is not overwritten by hearsay; anything else takes the newer word.
  if (d.f[field]?.src === 'база отдела' && line.src !== 'база отдела') return;
  d.f[field] = line;
}

export function learnLink(w: World, id: number, other: number, line: DosLine) {
  dossier(w, id).links[other] = line;
}

/**
 * What he was to her, as far as anyone has said: the other end of the tie when he owned up to it, his own word
 * for her when he said less than the truth. Null: nobody has said.
 */
export function tieSaid(w: Pick<World, 'dossier'>, V: Tied, p: Tied): string | null {
  const hers = w.dossier?.[V.id]?.links[p.id]?.text;
  if (hers) return hers;
  const his = w.dossier?.[p.id]?.links[V.id]?.text;
  if (!his) return null;
  const back = p.links.find((l) => l.to === V.id)?.kind === his && V.links.find((l) => l.to === p.id)?.kind;
  return back || (/^в лицо/.test(his) ? 'знакомы в лицо' : `жертва — ${his}`);
}
interface Tied { id: number; links: { to: number; kind: string }[] }

/** What he does, as he or a paper said it, without the place and the hours: «диспетчер». */
export function workSaid(w: Pick<World, 'dossier'>, id: number): string | null {
  const t = w.dossier?.[id]?.f.work?.text.split(/[,.]/)[0];
  return t ? t[0].toLowerCase() + t.slice(1) : null;
}

export function learnTold(w: World, id: number, line: DosLine) {
  const d = dossier(w, id);
  if (!d.told.some((x) => x.text === line.text && x.src === line.src)) d.told.push(line);
}

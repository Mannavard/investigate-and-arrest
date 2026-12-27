import type { Case } from '../../../src/city/case';
import type { City } from '../../../src/city/gen';

Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
(globalThis as { location?: unknown }).location ??= { search: '' };
const { things } = await import('../../../src/city/devices');
const { latents } = await import('../../../src/city/prints');

/** All there is in a case, down to the words, as one short number: the same number, the same case. */
export function digest(city: City, k: Case): string {
  const ids = new Set<unknown>(city.people), flat = (_: string, v: unknown): unknown => (ids.has(v) ? `#${(v as { id: number }).id}` : v instanceof Map ? [...v] : v);
  const { unit, b, ...rest } = k, ties = [k.victim, ...k.suspects.map((s) => s.p)].map((p) => p.links), ways = [k.killer, ...k.suspects.map((s) => s.p)].map((p) => p.stays);
  const text = JSON.stringify([unit.id, b.id, rest, ties, ways, things(k, city), latents(k, city)], flat);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

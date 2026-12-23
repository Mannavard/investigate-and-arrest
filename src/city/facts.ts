/**
 * The facts in a line: names, places, hours, a stranger's looks, things. Each is lit in its own colour
 * wherever the line shows (the talk, a close-up, the board's notes) and can be taken to the player's
 * wall as a card of its own. It only finds and names them: what they mean is the player's.
 */
import { homeAddress, streetLabel, type City, type Person } from './gen';
import { nameForms } from './speech';

export type FactKind = 'who' | 'place' | 'time' | 'look' | 'thing';
export interface Fact {
  /** The wall's key: `v` and `p<id>` — a person whose card there is already; `f…` — a card of the fact's own. */
  key: string;
  kind: FactKind;
  text: string;
  /** Whose words, and the sentence it stood in. */
  src: string;
  said: string;
}
/** A stretch of a line, [a, b), that is a fact. */
export interface Span { a: number; b: number; fact: Fact }
export interface Context {
  src: string;
  /** The person this name means here; null — nobody he can tell yet (a namesake, a stranger, the dead without a name). */
  who: (name: string) => Person | null;
  victim: Person;
  /** The house a bare «кв. 2» is in. */
  b: number;
}

export const FACT_NAME: Record<FactKind, string> = { who: 'ИМЯ', place: 'МЕСТО', time: 'ВРЕМЯ', look: 'ПРИМЕТА', thing: 'ДЕТАЛЬ' };

const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const oneOf = (list: Iterable<string>) => [...new Set(list)].sort((a, b) => b.length - a.length).map(quote).join('|') || '(?!)';
const HM = '\\d{1,2}:\\d{2}(?!\\d)';
const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';

interface Lexicon { re: RegExp; places: Map<string, string>; /** A name in any case, small letters → the name. */ names: Map<string, string> }
const made = new WeakMap<City, Lexicon>();
/** The city's own words, made once: its people, its addresses, its houses with a name. */
function lexicon(city: City): Lexicon {
  const had = made.get(city);
  if (had) return had;
  /** What is written → the place's one name; an ambiguous one (two firms «Атлас») is no place. */
  const places = new Map<string, string>(), twice = new Set<string>();
  const put = (written: string, name: string) => {
    const w = written.toLowerCase();
    if (places.has(w) && places.get(w) !== name) twice.add(w); else places.set(w, name);
  };
  for (const b of city.buildings) {
    put(b.address, b.address);
    if (b.name === b.address) continue;
    put(b.name, b.name);
    const q = /«[^»]+»/.exec(b.name)?.[0];
    if (q) put(q, b.name);
  }
  for (const u of city.units) if (u.label) { const a = homeAddress(city, u); put(a, a); }
  for (const s of [...city.streetsH, ...city.streetsV]) put(streetLabel(s), streetLabel(s));
  for (const w of twice) places.delete(w);
  // First names and last ones apart: together, in every case, they would be thousands.
  const names = new Map<string, string>(), firsts = new Set<string>(), lasts = new Set<string>();
  for (const p of new Map(city.people.map((x) => [x.name, x])).values())
    for (const [i, f] of nameForms(p).entries()) {
      const w = f.toLowerCase(), sp = w.indexOf(' ');
      if (i === 0 || !names.has(w)) names.set(w, p.name);
      firsts.add(w.slice(0, sp)); lasts.add(w.slice(sp + 1));
    }
  const re = new RegExp([
    `(?<time>(?:${L}(?:с|между|до|около|после|к) )?(?<!\\d)${HM}(?:(?:\\s?[–—-]\\s?| до | и )${HM})?)`,
    `(?<place>(?<![\\p{L}\\d])(?:${oneOf(places.keys())}|кв\\. \\d+)(?![\\p{L}\\d]))`,
    `(?<who>${L}(?:${oneOf(firsts)}) (?:${oneOf(lasts)})${R})`,
    `(?<look>${L}(?:[а-яё-]+(?:ое|ее|ом|ем) пальто|[а-яё-]+(?:ая|ой) куртк[аеу]|(?:не)?высок(?:ий|ая)|среднего роста|в капюшоне|в шляпе|в кепке|в вязаной шапке|без шапки|под [а-яё-]+ зонтом)${R}|~\\d{3} см)`,
    `(?<thing>${L}(?:узор [A-Z]|кухонный нож|бронзовая статуэтка|\\d[\\d ]* долларов)${R})`,
  ].join('|'), 'giu');
  const lx = { re, places, names };
  made.set(city, lx);
  return lx;
}

/** The sentence around [a, b): «кв. 1» does not end one. */
function sentence(text: string, a: number, b: number) {
  let from = 0, to = text.length;
  for (const m of text.matchAll(/[.!?…]»?\s+(?=[\p{Lu}«—])|\n/gu)) {
    const end = m.index + m[0].length;
    if (end <= a) from = end;
    else if (m.index >= b) { to = end; break; }
  }
  return text.slice(from, to).trim();
}

/** Every fact in the line, in order. */
export function spansOf(city: City, text: string, cx: Context): Span[] {
  const { re, places, names } = lexicon(city);
  const out: Span[] = [];
  for (const m of text.matchAll(re)) {
    const g = m.groups!, word = m[0], a = m.index, b = a + word.length;
    const kind = (['time', 'place', 'who', 'look', 'thing'] as const).find((k) => g[k] !== undefined)!;
    let key: string, name = word;
    if (kind === 'who') {
      // Named in whatever case: the fact is the name itself.
      const full = names.get(word.toLowerCase());
      if (!full) continue;
      name = full;
      const p = cx.who(name);
      key = p === cx.victim ? 'v' : p ? `p${p.id}` : `fwho:${name}`;
    } else if (kind === 'place') {
      if (/^кв\./i.test(word)) {
        const u = city.units.find((x) => x.b === cx.b && x.label === word.toLowerCase());
        if (!u) continue;
        name = homeAddress(city, u);
      } else name = places.get(word.toLowerCase())!;
      key = `fplace:${name}`;
    } else {
      // The same hour, or the same coat, from two people are two facts to set side by side.
      name = word.toLowerCase();
      key = kind === 'thing' ? `fthing:${name}` : `f${kind}:${cx.src}:${name}`;
      if (/^узор/.test(name)) name = `узор ${word.slice(-1)}`;
    }
    out.push({ a, b, fact: { key, kind, text: name[0].toUpperCase() + name.slice(1), src: cx.src, said: sentence(text, a, b) } });
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** The line as HTML with its facts lit; `shown` — how much of it is typed out so far (the rest laid out unseen). */
export function litHtml(text: string, spans: Span[], taken: (f: Fact) => boolean, shown = text.length): string {
  const part = (a: number, b: number) => {
    const n = Math.max(a, Math.min(b, shown));
    return esc(text.slice(a, n)) + (n < b ? `<span class="hid">${esc(text.slice(n, b))}</span>` : '');
  };
  let at = 0, html = '';
  spans.forEach((s, i) => {
    html += part(at, s.a);
    html += `<span class="fx ${s.fact.kind}${s.a >= shown ? ' hid' : ''}${taken(s.fact) ? ' on' : ''}" data-i="${i}">${part(s.a, s.b)}</span>`;
    at = s.b;
  });
  return html + part(at, text.length);
}

/** One colour a kind: on the dark plates, and in ink on the board's paper. */
export const FACT_CSS = `
.fx { --c: #f7cb7c; color: var(--c); cursor: pointer; text-decoration: underline dotted 1px; text-underline-offset: 3px; }
.fx.place { --c: #86cfc4; } .fx.time { --c: #f2a06c; } .fx.look { --c: #d9a4d0; } .fx.thing { --c: #b3cf83; }
.fx:hover { background: color-mix(in srgb, var(--c) 28%, transparent); }
.fx.on { text-decoration-style: solid; text-decoration-thickness: 2px; }
.fx.hid { visibility: hidden; }
#board .fx, .factc .big { --c: #8a4a00; font-weight: 600; }
#board .fx.place, .factc.place .big { --c: #11605c; } #board .fx.time, .factc.time .big { --c: #a8330f; }
#board .fx.look, .factc.look .big { --c: #7a2a72; } #board .fx.thing, .factc.thing .big { --c: #46600f; }
#board .bits .fx { --c: #f7cb7c; } #board .bits .fx.place { --c: #86cfc4; } #board .bits .fx.time { --c: #f2a06c; } #board .bits .fx.look { --c: #d9a4d0; } #board .bits .fx.thing { --c: #b3cf83; }
`;

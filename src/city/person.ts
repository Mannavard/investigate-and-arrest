/** A person's card: what the department knows of him, line by line, each with where it is from. */
import { faceCanvas } from '../render/faceGen';
import { onWall } from '../render/portrait/backdrop';
import { row, type Card } from './card';
import { metSelf, type DosLine } from './dossier';
import { ACT_TEXT, T0, dressed, faceAt, headName, homeAddress, lookAt, underName, wornOn, type City, type Person } from './gen';
import { locate, realize } from './move';
import { pastLines } from './pasttext';
import { lifeOf } from './story';
import { hhmm } from './words';
import { world as theWorld } from './world';

/** Debug only: everything the city's log holds about him. */
function lifeHtml(city: City, p: Person) {
  const w = theWorld();
  const lines = lifeOf(city, w.events, w.cases, p);
  if (!lines.length) return '';
  const rows = lines.map((l) => `<li><span class="t">день ${l.day}</span> ${l.text}${l.private ? '' : ' <span class="dim">· в документах</span>'}</li>`).join('');
  return `<h4>Журнал города (отладка)</h4><ul>${rows}</ul>`;
}

const srcTag = (l: DosLine) => `<span class="dim"> · ${l.src}</span>`;
/**
 * The department's dossier on him: only what the player has learned, each line with its source. What he
 * sees with his own eyes (height, coat) is always there; the rest only once the man has given his name: till
 * then nothing says that this face is the one a letter or a witness spoke of.
 */
function dossierHtml(city: City, p: Person, look: Person, under: string | null) {
  const w = theWorld();
  const d = w.dossier?.[p.id];
  let h = row('На глаз', `~${Math.round(p.height / 5) * 5} см, ${under ? `${under}; для улицы — ` : ''}${look.coatName}${headName(look) ? `, ${headName(look)}` : ''}${p.dog ? ', с собакой' : ''}`);
  if (!metSelf(w, p.id)) return h;
  const f = d?.f ?? {};
  if (f.age) h += row('Возраст', `${f.age.text}${srcTag(f.age)}`);
  if (f.address) h += row('Адрес', `${f.address.text}${srcTag(f.address)}`);
  if (f.work) h += row('Работа', `${f.work.text}${srcTag(f.work)}`);
  // The base's records: what happened to him that some paper has (a job, a move, a hospital, a jail, a divorce).
  const rec = lifeOf(city, w.events, w.cases, p).filter((l) => !l.private).slice(-4);
  const base = [...(f.old ? [f.old.text] : []), ...rec.map((l) => l.text)];
  if (base.length) h += `<h4>В базе отдела</h4><ul>${base.map((l) => `<li>${l}</li>`).join('')}</ul>`;
  // Ties: what he said of others, and what others said he is to them.
  const ties: string[] = [];
  for (const [id, l] of Object.entries(d?.links ?? {})) ties.push(`<li>${city.people[Number(id)].name} — ${l.text}${srcTag(l)}</li>`);
  for (const [id, o] of Object.entries(w.dossier ?? {})) {
    const l = o.links[p.id];
    if (l && Number(id) !== p.id && !d?.links[Number(id)]) ties.push(`<li>${city.people[Number(id)].name}: «${l.text}»${srcTag(l)}</li>`);
  }
  if (ties.length) h += `<h4>Связи</h4><ul>${ties.join('')}</ul>`;
  // What was said of him, case by case.
  const byCase = new Map<number, DosLine[]>();
  for (const l of d?.told ?? []) byCase.set(l.n, [...(byCase.get(l.n) ?? []), l]);
  for (const [n, ls] of [...byCase].sort((a, b) => a[0] - b[0])) {
    const c = w.cases.find((x) => x.n === n);
    const head = `Дело ${n}${c ? `: ${city.people[c.victim].name}` : ''}`;
    h += `<h4>${head}</h4><ul>${ls.map((l) => `<li>${l.text.replace(/^Вечер дела:/, '<span class="dim">$&</span>')}${srcTag(l)}</li>`).join('')}</ul>`;
  }
  return h;
}

/** Opens the card on someone. `debug` (the lab): everything about him, not only what the detective has learned. */
export function showPerson(card: Card, city: City, p: Person, gameT: number, debug: boolean) {
  const inside = locate(city, p, gameT).b >= 0;
  const photo = onWall(faceCanvas(faceAt(p, gameT, inside), undefined, true, inside ? undefined : wornOn(p, gameT)));
  if (!debug) {
    // He sees a face and what a person wears; the rest is the department's dossier.
    const known = metSelf(theWorld(), p.id);
    card.show({ photo, known, name: known ? p.name : p.sex === 'm' ? 'Незнакомец' : 'Незнакомка', sub: known ? theWorld().dossier?.[p.id]?.f.name?.src : undefined, html: dossierHtml(city, p, lookAt(p, gameT), inside ? underName(p, gameT) : null) });
    return;
  }
  const segs = realize(city, p);
  const home = p.home !== null ? city.units[p.home] : null;
  // Merge stays that read the same (two rooms of one bar, say).
  const stays: { t0: number; t1: number; what: string }[] = [];
  for (const s of segs) {
    if (s.k !== 'stay') continue;
    if (s.place.k === 'edge' && s.t1 === Infinity && s.t0 > gameT + 3600 * 8) continue;
    const prevStay = stays[stays.length - 1];
    if (prevStay && prevStay.what === s.place.what) prevStay.t1 = s.t1;
    else stays.push({ t0: s.t0, t1: s.t1, what: s.place.what });
  }
  const rows = stays.map((s) => {
    const now = gameT >= s.t0 && gameT < s.t1 ? ' class="now"' : '';
    return `<li${now}><span class="t">${hhmm(Math.max(s.t0, T0))}–${s.t1 === Infinity ? '…' : hhmm(s.t1)}</span> ${s.what}</li>`;
  }).join('');
  const w = locate(city, p, gameT);
  const nowText = w.place ? w.place.what : w.b < 0 ? 'идёт по улице' : `идёт: ${city.buildings[w.b].name}`;
  const work = p.job
    ? `${p.job.title}, ${p.job.where}${p.status === 'работает' ? `, смена ${hhmm(p.job.from)}–${hhmm(p.job.to)}` : ''}`
    : p.status;
  const links = p.links.map((l) => `<span class="link" data-id="${l.to}">${city.people[l.to].name}</span> <span class="dim">— ${l.kind}</span>`).join('<br>');
  const info = card.show({ photo, known: true, name: p.name, sub: `${p.age}`, html: row('Работа', work) + row('Живёт', home ? homeAddress(city, home) : 'не в районе')
    + row('На вид', `рост ${p.height}, ${p.coatName}${dressed(p).umbrella ? `, ${p.umbrellaName}` : ''}${p.dog ? ', собака' : ''}`)
    + (p.habits.length ? row('Дома обычно', p.habits.map((h) => ACT_TEXT[h]).join(', ')) : '')
    + row('Сейчас', nowText)
    + `<h4>История (отладка)</h4><ul>${pastLines(city, p).map((l) => `<li>${l}</li>`).join('')}</ul>`
    + (links ? `<h4>Связи</h4>${links}` : '')
    + lifeHtml(city, p)
    + `<h4>День</h4><ul>${rows}</ul>` });
  for (const el of info.querySelectorAll<HTMLElement>('.link')) el.addEventListener('click', () => showPerson(card, city, city.people[Number(el.dataset.id)], gameT, debug));
}

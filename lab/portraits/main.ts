import { describe, EYE_WORDS, makeGenome, paintedFace, uniformNoun, type Genome, type Uniform } from '../../src/render/faceGen';
import { bust, loadLayers } from '../../src/render/portrait/bust';
import { FACES, mismatches, wear, type Card } from '../../src/render/portrait/faces';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const copy = (c: HTMLCanvasElement, cls: string) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.className = cls; n.getContext('2d')!.drawImage(c, 0, 0); return n; };

await loadLayers();

// ---- 12 people straight from makeGenome: the first seeds whose testimony fits a drawn head ----
const WANT = ['a_docker-0', 'e_young-1', 'g_oldman-0', 'd_barmaid-2', 'c_clerk-1', 'b_widow-2', 'a_docker-3', 'f_mid-0', 'c_clerk-3', 'b_widow-0', 'a_docker-1', 'e_young-0'];
const found = new Map<string, Genome>();
let tried = 0;
let covered = 0;
const SAMPLE = 5000;
for (let i = 1; i <= 80000 && (found.size < WANT.length || i <= SAMPLE); i++) {
  const g = makeGenome(`житель-${i}`);
  const fits = FACES.filter((f) => !mismatches(g, f).length);
  if (i <= SAMPLE && fits.length) covered++;
  const f = fits.find((x) => WANT.includes(x.id) && !found.has(x.id));
  if (f) { found.set(f.id, g); tried = i; }
}
for (const id of WANT) {
  const g = found.get(id);
  const card = FACES.find((f) => f.id === id)!;
  const box = el('article');
  if (!g) { box.append(el('div', 'bad', `${id}: нет подходящего генома`)); $('people').append(box); continue; }
  const pair = el('div', 'pair');
  const now = paintedFace(g, undefined, true);
  const next = bust(g, card);
  const small = el('div', 'small');
  small.append(el('span', '', 'сейчас'), copy(now, 'old1'), copy(now, 'old'));
  const small2 = el('div', 'small');
  small2.append(el('span', '', 'новый'), copy(next, 'new1'));
  pair.append(small, small2, copy(next, 'new'));
  box.append(pair, el('p', 'words', `${g.seed}: ${describe(g).join(', ')}`));
  $('people').append(box);
}

// ---- the same four heads, three people each -----------------------------------------------------
const outfit = (seed: string, f: Card) => wear(makeGenome(seed, { sex: f.sex, age: f.ages[0] as 0 | 1 | 2 }), f);
const HEAD4 = ['a_docker-0', 'b_widow-1', 'c_clerk-0', 'd_barmaid-2'];
/** People who share a head must differ in hair, its colour, the skin and the clothes. */
const three = (f: Card) => {
  const got: Genome[] = [];
  for (let i = 1; got.length < 3 && i < 4000; i++) {
    const g = outfit(`близнец-${f.id}-${i}`, f);
    const beards = f.sex === 'm' ? got.every((o) => o.facial !== g.facial) : true;
    if (beards && got.every((o) => o.hair !== g.hair && (o.hairColor !== g.hairColor || f.ages[0] === 2) && o.skin !== g.skin && o.clothes !== g.clothes)) got.push(g);
  }
  return got.map((g) => ({ g, f }));
};
const twins = HEAD4.flatMap((id) => three(FACES.find((f) => f.id === id)!));
const order = [0, 3, 6, 9, 4, 1, 10, 7, 8, 11, 2, 5];
const captions: HTMLElement[] = [];
for (const k of order) {
  const { g, f } = twins[k];
  const fig = el('figure');
  const cap = el('figcaption');
  cap.dataset.face = `лицо ${HEAD4.indexOf(f.id) + 1}`;
  captions.push(cap);
  fig.append(bust(g, f), cap);
  $('twins').append(fig);
}
$('reveal').onclick = () => {
  const on = $('reveal').getAttribute('aria-pressed') !== 'true';
  $('reveal').setAttribute('aria-pressed', String(on));
  $('reveal').textContent = on ? 'Скрыть' : 'Показать, у кого одно лицо';
  for (const c of captions) c.textContent = on ? c.dataset.face! : '';
};

// ---- work clothes ---------------------------------------------------------------------------------
const UNIFORMS: [Uniform, boolean][] = [['police', true], ['police', false], ['guard', false], ['doctor', false], ['nurse', false], ['chef', true],
  ['chef', false], ['waiter', false], ['worker', false], ['hivis', false], ['judge', false], ['apron', false], ['inmate', false]];
UNIFORMS.forEach(([uniform, cap], i) => (['m', 'f', 's'] as const).forEach((body, k) => {
  const pool = FACES.filter((f) => f.body === body && f.ages[0] < 2);
  const f = pool[(i * 3 + k) % pool.length];
  const g = { ...outfit(`форма-${uniform}-${cap}-${body}`, f), uniform, cap };
  const fig = el('figure');
  fig.title = describe(g).join(', ');
  fig.append(bust(g, f), el('figcaption', '', uniformNoun(uniform) + (cap ? (uniform === 'police' ? ', фуражка' : ', колпак') : '')));
  $('uniforms').append(fig);
}));

// ---- every head once, all else equal --------------------------------------------------------------
for (const f of FACES) {
  const g = { ...outfit(`библиотека-${f.id}`, f), skin: 1, clothes: 'tee' as const, cloth: 7, glasses: 'none' as const, facial: 'none' as const, scar: false, mole: null, freckles: false, lipstick: false, iris: FACES.indexOf(f) % 5 };
  const fig = el('figure');
  fig.title = f.id;
  fig.append(bust(g, f), el('figcaption', '', `${f.id}: ${EYE_WORDS[g.iris]}`));
  $('library').append(fig);
}

// ---- a crowd ------------------------------------------------------------------------------------
let round = 0;
const crowd = () => {
  $('crowd').replaceChildren();
  for (let i = 0; i < 24; i++) {
    const g0 = makeGenome(`толпа-${round}-${i}`);
    const pool = FACES.filter((f) => f.sex === g0.sex && f.ages.includes(g0.age));
    const f = pool[(i * 7 + round) % pool.length];
    const g = wear(g0, f);
    const fig = el('figure');
    fig.title = describe(g).join(', ');
    fig.append(bust(g, f));
    $('crowd').append(fig);
  }
  round++;
};
$('again').onclick = crowd;
crowd();
$('cover').textContent = `Без записи черт обратно ${FACES.length} лиц подходят к ${(100 * covered / SAMPLE).toFixed(1)} % случайных геномов. Двенадцать человек вверху нашлись за ${tried} попыток.`;

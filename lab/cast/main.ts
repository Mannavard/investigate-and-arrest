/** Takes on the lasting characters, put together from the townspeople's own parts. Those chosen are in src/city/cast.ts. */
import { makeGenome, type Genome } from '../../src/render/faceGen';
import { onWall } from '../../src/render/portrait/backdrop';
import { bust, loadLayers } from '../../src/render/portrait/bust';
import { CAST as LASTING } from '../../src/city/cast';
import { FACES, wear } from '../../src/render/portrait/faces';
import { DISPATCHER } from './dispatcher';

await loadLayers();

type Take = [face: string, words: string, genes: Partial<Genome>];
interface Part { id: string; name: string; who: string; all: Partial<Genome>; takes: Take[] }

const CAST: Part[] = [
  DISPATCHER,
  { id: 'gus', name: 'Гас Мэллори', who: 'Наставник, 61 год. Последнее дело перед отставкой, усталый и насмешливый.', all: { sex: 'm', age: 2, skin: 0, hairColor: 6, iris: 2, clothes: 'coat', cloth: 6 }, takes: [
    ['g_oldman-0', 'залысины, усы, плащ', { hair: 'receding', facial: 'moustache' }],
    ['g_oldman-0', 'зачёс, усы, круглые очки', { hair: 'slick', facial: 'moustache', glasses: 'round' }],
    ['g_oldman-3', 'короткие волосы, щетина', { hair: 'short', facial: 'stubble', cloth: 3 }],
    ['k_m4', 'пробор, усы, смуглее', { hair: 'part', facial: 'moustache', skin: 1, iris: 1 }],
    ['a_docker-1', 'залысины, борода', { hair: 'receding', facial: 'beard' }],
    ['l_m9', 'лысый, усы, круглые очки', { hair: 'bald', facial: 'moustache', glasses: 'round', skin: 1, iris: 1 }],
  ] },
  { id: 'harris', name: 'Полковник Харрис', who: 'Начальник. Строгий, собранный, всегда при галстуке.', all: { sex: 'm', age: 2, skin: 1, hairColor: 6, iris: 4, clothes: 'tie', cloth: 0 }, takes: [
    ['l_m0', 'ёжик, гладко выбрит', { hair: 'buzz' }],
    ['a_docker-1', 'зачёс назад, гладко выбрит', { hair: 'slick', skin: 0 }],
    ['a_docker-1', 'ёжик, белые волосы, шрам', { hair: 'buzz', hairColor: 7, scar: true }],
    ['k_m4', 'короткие волосы, тёмная кожа', { hair: 'short', skin: 3, iris: 0 }],
    ['l_m0', 'лысый, усы, тёмная кожа', { hair: 'bald', facial: 'moustache', skin: 4, iris: 0 }],
    ['k_m4', 'пробор, квадратные очки', { hair: 'part', glasses: 'square', skin: 0 }],
  ] },
  { id: 'pros', name: 'Прокурор Торн', who: 'Сухой, придирчивый, верит только бумагам.', all: { sex: 'm', age: 1, skin: 0, hairColor: 8, iris: 4, clothes: 'tie', cloth: 4 }, takes: [
    ['c_clerk-0', 'зачёс, круглые очки', { hair: 'slick', glasses: 'round' }],
    ['l_m4', 'пробор, гладко выбрит', { hair: 'part', hairColor: 0, iris: 2 }],
    ['c_clerk-2', 'залысины, квадратные очки', { hair: 'receding', glasses: 'square', skin: 1, iris: 1 }],
    ['l_m5', 'зачёс, эспаньолка, смуглый', { hair: 'slick', facial: 'goatee', skin: 2, hairColor: 0, iris: 0 }],
  ] },
  { id: 'medic', name: 'Доктор Крейн', who: 'Судмедэксперт. Точный, спокойный человек с сухим юмором, ко всему привык.', all: { sex: 'f', age: 1, skin: 0, hairColor: 1, iris: 4, uniform: 'doctor' }, takes: [
    ['b_widow-1', 'пожилая, белое каре, квадратные очки', { age: 2, hair: 'bob', hairColor: 7, glasses: 'square', iris: 2 }],
    ['b_widow-3', 'пожилая, короткая седая стрижка', { age: 2, hair: 'pixie', hairColor: 6, skin: 1, earring: true }],
    ['l_f0', 'пожилая, седые волны, тёмная кожа', { age: 2, hair: 'curlyF', hairColor: 6, skin: 3, iris: 1 }],
    ['l_f4', 'чёрное каре, нос с горбинкой', { hair: 'bob', hairColor: 0, skin: 1, iris: 3 }],
    ['l_f3', 'короткая стрижка, квадратные очки', { hair: 'pixie', hairColor: 0, glasses: 'square', earring: true }],
    ['d_barmaid-2', 'каштановый пучок, смуглая', { hair: 'bun', hairColor: 3, skin: 2, iris: 1 }],
    ['g_oldman-3', 'мужчина, залысины, круглые очки', { sex: 'm', age: 2, hair: 'receding', hairColor: 7, glasses: 'round', iris: 2 }],
    ['c_clerk-3', 'мужчина, проседь, эспаньолка', { sex: 'm', hair: 'slick', hairColor: 8, facial: 'goatee', skin: 1, iris: 3 }],
  ] },
  { id: 'lab', name: 'Тео Финч', who: 'Лаборант. Молодой, быстрый, живёт на кофе.', all: { sex: 'm', age: 0, skin: 0, hairColor: 2, iris: 1, uniform: 'doctor' }, takes: [
    ['l_m1', 'кудрявый, круглые очки', { hair: 'curly', glasses: 'round' }],
    ['c_clerk-1', 'рыжий хохолок, веснушки', { hair: 'quiff', hairColor: 4, freckles: true, iris: 3 }],
    ['k_m1', 'длинные волосы, квадратные очки', { hair: 'longM', hairColor: 0, glasses: 'square', skin: 1 }],
    ['l_m2', 'кудрявый, тёмная кожа', { hair: 'curly', hairColor: 0, skin: 3, iris: 0 }],
  ] },
];

const genome = (p: Part, [face, , genes]: Take): Genome => {
  const plain: Partial<Genome> = { scar: false, mole: null, freckles: false, lipstick: false, earring: false, facial: 'none', glasses: 'none' };
  const card = FACES.find((f) => f.id === face)!;
  return { ...wear({ ...makeGenome(`cast-${p.id}`, { sex: p.all.sex, age: p.all.age }), ...plain, ...p.all, ...genes }, card), face };
};

const face = (p: Part, t: Take) => onWall(bust(genome(p, t), FACES.find((f) => f.id === t[0])!));
const host = document.getElementById('cast')!;
const add = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; host.append(e); return e; };

add('h2', 'В игре');
const team = add('div', '', 'row');
for (const m of Object.values(LASTING)) {
  const f = document.createElement('div'), n = document.createElement('b');
  f.className = 'v still'; n.textContent = m.name;
  f.append(onWall(bust(m.genome, FACES.find((x) => x.id === m.genome.face)!)), n);
  team.append(f);
}

for (const p of CAST) {
  add('h2', `${p.name}: варианты`);
  const row = add('div', '', 'row');
  p.takes.forEach((t, i) => {
    const f = document.createElement('div'), n = document.createElement('b'), w = document.createElement('span');
    f.className = 'v still'; n.textContent = String(i + 1); w.textContent = t[1];
    f.append(face(p, t), n, w);
    row.append(f);
  });
}

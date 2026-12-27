/**
 * Lab: the talks of step 5б (docs/roadmap-cases.md), on one real case: city 7, a shooting by the bar. The town, the case,
 * the people and the window are the game's own; only the lines are written here, to be read before there is any code.
 * Who stood where, who lives with whom and what sort of man each is: all as the city has it.
 * ?who=felix|gabriel|rafael|eliza, &at=out (before others), alone (his price paid), early / wrong (see TALKS).
 */
import type { CaseUI, Host } from '../../src/city/caseui';
import type { Choice, Dialogue } from '../../src/city/dialogue';
import { Ending } from '../../src/city/ending';
import { FT, type Person, type Place } from '../../src/city/gen';
import { pavement } from '../../src/city/meeting';
import { locate, realize } from '../../src/city/move';

type Line = [ask: string, answer: string];
/** `hello`: his first words; `lines`: asked one after another; `where`: the street or the bar as it was, his home, the chair at the station. */
interface Talk { tab: string; where: 'there' | 'home' | 'station'; hello: string; lines: Line[] }
interface Man { name: string; sub: string; tab: string; talks: Record<string, Talk> }

const TALKS: Record<string, Man> = {
  felix: { name: 'Феликс Лоран', sub: 'пекарь, пекарня «Колос»', tab: 'Феликс', talks: {
    out: { tab: 'При своих', where: 'there', hello: 'Чего?', lines: [
      ['Видели или слышали что-нибудь?', 'Темно было.'],
      ['Вы стояли в двух шагах от неё.', 'Темно было, говорю. Габриэль, скажи ему, что темно было.'],
      ['Может, поговорим не здесь?', 'Дома? У нас с Габриэлем один дом. И пекарня одна. Хотите поговорить — вызывайте в Отдел, бумагой. Чтобы все видели, что я не сам.'],
    ] },
    alone: { tab: 'В Отделе, один', where: 'station', hello: 'Дверь закрыта? Точно?', lines: [
      ['Закрыта. Что вы видели?', 'Она вышла из-за угла. Зелёная куртка, шапка, всё как у них. Встала шагах в восьми и смотрит. Я ещё подумал: мелкая какая. И тут три хлопка.'],
      ['Вы её узнали?', 'Лея Келлер. Мы их всех в лицо знаем, а они нас. В этом-то и беда.'],
      ['Почему сразу не сказали?', 'При Габриэле? Он бы кивнул, а утром спросил, о чём мы с вами так хорошо поговорили. Нам в четыре тесто ставить. Вдвоём.'],
    ] },
  } },
  gabriel: { name: 'Габриэль Сторм', sub: 'пекарь, пекарня «Колос»', tab: 'Габриэль', talks: {
    out: { tab: 'При своих', where: 'there', hello: 'Ну?', lines: [
      ['Видели или слышали что-нибудь?', 'Какие выстрелы? Я думал, петарды.'],
      ['На снегу лежит ваша подруга.', 'Наша. Вот мы сами и разберёмся. А вы ленту караульте, хорошая лента.'],
      ['Вы боитесь.', 'Сегодня Ирен. Завтра тот, кто с вами болтал у всех на глазах. Я не боюсь, я считать умею.'],
    ] },
    early: { tab: 'В Отделе, рано', where: 'station', hello: 'Бумага ваша пришла. Я пришёл. Что ещё?', lines: [
      ['Здесь вас никто не слышит.', 'А мне всё равно, слышит или нет. Я своих не сдаю и чужих не сдаю. Петарды.'],
      ['Кто стрелял, вам тоже всё равно?', 'Нет. Но пока они гуляют по Портовой, а вы сидите тут, я ничего не видел. Посадите хоть одного, тогда зовите.'],
    ] },
    alone: { tab: 'Лея задержана', where: 'station', hello: 'Говорят, вы кого-то взяли.', lines: [
      ['Лея Келлер в камере.', 'Значит, взяли. Хорошо. Она выстрелила и не побежала. Секунд пять стояла и смотрела на меня. Ирен уже лежит, а эта решает, надо ли ещё.'],
      ['Это точно была она?', 'Лея Келлер. Я на неё смотрел дольше, чем хотел.'],
      ['Повторите это в суде?', 'Повторю. Пока она сидит, повторю сколько надо. Это за Ирен.'],
    ] },
    wrong: { tab: 'Взяли не того', where: 'station', hello: 'Говорят, вы кого-то взяли.', lines: [
      ['Эрик Беллами в камере.', 'Эрик? Длинный такой? Поздравляю. Хоть один по улице не ходит.'],
      ['Стрелял не он?', 'Я этого не говорил. Но та, что стреляла, на голову ниже. Ищите дальше, детектив. Только этого подержите, мне так спокойнее.'],
    ] },
  } },
  rafael: { name: 'Рафаэль Делакруа', sub: 'водитель автобуса, автобусный парк', tab: 'Рафаэль', talks: {
    out: { tab: 'В баре', where: 'there', hello: 'Слушаю.', lines: [
      ['Видели или слышали что-нибудь?', 'Какие выстрелы? Я думал, петарды.'],
      ['Вы курили у двери. Это десять шагов.', 'Я вожу автобус. По этой улице, по расписанию. Угадайте, кто ещё знает моё расписание. Половина этого бара.'],
      ['Тогда в другом месте?', 'Адрес у вас найдётся. Дома я разговорчивее. И кофе там лучше.'],
    ] },
    alone: { tab: 'Дома', where: 'home', hello: 'Проходите. Ева спит, так что вполголоса.', lines: [
      ['Что вы видели на самом деле?', 'Девчонку. Невысокая, зелёная куртка, шапка. Вышла из-за угла и встала, будто автобус ждёт. Потом три выстрела, и обратно за угол, бегом.'],
      ['Лицо разглядели?', 'Нет. Фонарь у самого бара, а она до света не дошла. Но что не парень, это точно. Я на людей весь день в зеркало смотрю, привык.'],
      ['Почему в баре молчали?', 'Потому что я туда ещё вернусь. А они там уже сидят.'],
    ] },
  } },
  eliza: { name: 'Элиза Остин', sub: 'повар, ресторан «Гавань»', tab: 'Элиза', talks: {
    out: { tab: 'В баре', where: 'there', hello: 'Да? Это надолго?', lines: [
      ['Видели или слышали что-нибудь?', 'Какие выстрелы? Я думала, петарды.'],
      ['Вы курили у двери в эту минуту.', 'Курила. Смотрела в телефон. Можно я пойду? У меня дочь дома одна.'],
      ['Вам кто-то угрожал?', 'Нет. Никто. Не надо так громко. Вы сейчас уедете, а мне мимо них домой идти.'],
    ] },
    early: { tab: 'Дома, без охраны', where: 'home', hello: 'Вас кто-нибудь видел на лестнице?', lines: [
      ['Нет. Расскажите, что было у бара.', 'Муж в ночную, дома я и Зоя. Вы спросите и уйдёте. А дверь у нас одна.'],
      ['А если у двери будет патрульный?', 'До утра? Настоящий, в форме? Тогда приходите вместе с ним. При нём поговорим.'],
    ] },
    alone: { tab: 'Дома, под охраной', where: 'home', hello: 'Он правда будет стоять до утра?', lines: [
      ['Правда. Что вы видели?', 'Она вышла из-за угла. Девушка, вся в зелёном, ростом чуть ниже меня. Я ещё подумала: холодно ей, наверное, руку из кармана не вынимает. А потом вынула.'],
      ['Лицо видели?', 'Нет, темно там. Я и смотреть больше не стала. Убежала она туда же, за угол.'],
      ['Кто ещё это видел?', 'Рафаэль, водитель. Рядом стоял, курил. Спросите его дома, он не из пугливых. Это я из пугливых.'],
    ] },
  } },
};

const url = new URL(location.href), q = url.searchParams, SEED = '7';
const who = q.get('who') ?? 'felix', man = TALKS[who] ?? TALKS.felix, at = man.talks[q.get('at') ?? 'out'] ? q.get('at') ?? 'out' : 'out', talk = man.talks[at];
for (const [k, v] of Object.entries({ seed: SEED, intro: '0', case: '2', kind: 'gang', start: 'police', time: talk.where === 'there' ? '24.05' : '24.6' })) q.set(k, v);
history.replaceState(null, '', url);
// The player's own town and case are put back as the page is left.
const KEEP = ['city.game', 'city.case.meta', 'city.garage', `city.world.${SEED}`], kept = KEEP.map((k) => localStorage.getItem(k));
addEventListener('pagehide', () => KEEP.forEach((k, i) => { const v = kept[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }));
localStorage.removeItem(`city.world.${SEED}`);

const bar = document.getElementById('mock')!;
const group = (label: string, opts: [string, string][], now: string, go: (v: string) => Record<string, string>) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) {
    const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(v === now));
    b.addEventListener('click', () => { const u = new URL(location.pathname, location.origin); for (const [a, x] of Object.entries(go(v))) u.searchParams.set(a, x); location.href = u.href; });
    d.append(b);
  }
  bar.append(d);
};
group('Свидетель', Object.entries(TALKS).map(([k, m]) => [k, m.tab]), who, (v) => ({ who: v, at: 'out' }));
group('Разговор', Object.entries(man.talks).map(([k, t]) => [k, t.tab]), at, (v) => ({ who, at: v }));

let frames = 0;
const was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  if (++frames === 5) setUp((this as unknown as { ui: CaseUI }).ui);
};
await import('../../src/city/main');

type Seat = { b: number; f: number; x: number; y: number; side: 'N' | 'S' | 'W' | 'E' };

function setUp(ui: CaseUI) {
  const { h, k } = ui, { city, det } = h as Host, inner = ui as unknown as { calls: unknown[]; dlg: Dialogue };
  const p: Person = k.street!.hush.map((id) => city.people[id]).find((x) => x.name === man.name)!;
  inner.calls.length = 0; inner.dlg.close();
  ui.route = null;
  if (talk.where === 'station') {
    const room = (ui.ending as unknown as { seats(): { suspect: Seat; mine: Seat } }).seats(), B = ui.police, s = room.suspect;
    p.segs = [{ k: 'stay', place: { k: 'in', b: B.id, f: s.f, x: s.x, y: s.y, unit: -1, what: 'в Отделе', pose: 'sit', side: s.side } as Place, t0: -Infinity, t1: Infinity }];
    Object.assign(det, { b: B.id, f: room.mine.f, x: B.x + room.mine.x + 0.5, y: B.y + room.mine.y + 0.5, half: false });
  } else {
    const now = h.now(), own = realize(city, p).filter((s) => s.k === 'stay');
    const stay = own.find((s) => s.t0 <= now && now < s.t1 && talk.where === 'there') ?? own.find((s) => s.k === 'stay' && s.place.k === 'in' && s.place.unit === p.home && !['sleep', 'bath', 'toilet'].includes(s.place.act ?? '') && !/спит|ванн|туалет/.test(s.place.what))!;
    p.segs = [{ ...stay, t0: -Infinity, t1: Infinity }];
    const w = locate(city, p, now), b = w.b >= 0 ? city.buildings[w.b] : null;
    const free = (x: number, y: number) => {
      if (!b) return pavement(city, x, y);
      const fl = b.floors[w.f], i = Math.floor(y - b.y) * b.w + Math.floor(x - b.x);
      return fl.t[i] === FT.FLOOR && !fl.solid[i] && fl.room[i] === fl.room[Math.floor(w.y - b.y) * b.w + Math.floor(w.x - b.x)];
    };
    const spot = [[-1.5, 0], [1.5, 0], [0, 1.4], [0, -1.4], [-1, 1], [1, 1], [-1, -1], [1, -1], [2, 1], [-2, 1], [2, 0], [-2, 0]].map(([dx, dy]) => ({ x: w.x + dx, y: w.y + dy })).find((s) => free(s.x, s.y)) ?? { x: w.x, y: w.y + 1 };
    Object.assign(det, { b: w.b, f: w.f, x: spot.x, y: spot.y, dx: Math.sign(w.x - spot.x), dy: Math.sign(w.y - spot.y), half: false });
  }
  ui.meet(p);
  const speaker = Object.assign(ui.speakerOf(p), { sub: man.sub, nameless: false, name: p.name }), done = new Set<number>();
  const menu = (line: string, asked?: string) => {
    const rows: Choice[] = talk.lines.map(([ask, answer], i) => ({ text: ask, done: done.has(i), run: () => { done.add(i); menu(answer, ask); } }));
    inner.dlg.choose(speaker, line, rows, () => inner.dlg.close(), undefined, asked ? { asked } : null);
  };
  menu(talk.hello);
  Object.assign(window, { lab: { ui, p, dlg: inner.dlg, say: (i: number) => { done.add(i); menu(talk.lines[i][1], talk.lines[i][0]); } } });
  document.body.dataset.ready = '1';
}

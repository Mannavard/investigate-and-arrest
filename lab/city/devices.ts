/**
 * What the victim left: the papers on the desk, the phone, the laptop. Built from the case (each
 * suspect's paper and message) with the ordinary things of a life round them — a till receipt, a
 * bill, a delivery text, the bank's mail — so the player looks through a desk, not a list of clues.
 * Where each suspect's paper lies depends on what it is: a lawyer's letter comes by post, a
 * complaint to the police was typed on the laptop, a threat was pushed under the door.
 * Pictures and screens are drawn by closeup.ts; this is only what is in them.
 */

import { hhmm, type Case, type Motive, type Tag } from './case';
import { Rng } from '../../src/core/rng';
import type { Person } from './gen';

/** What reaches the board once it is looked at. The key keeps a thing from being noted twice. */
export interface Ev { key: string; title: string; text: string; tags: Tag[] }

/** A paper as it is printed or written: its look, its letterhead, the words. */
export interface Doc {
  paper: 'a4' | 'a4stamp' | 'note' | 'sticky' | 'receipt';
  hand?: boolean;
  caps?: boolean;
  /** A letterhead: the firm's name, a line under it, its colour and a mark (one or two letters). */
  head?: { name: string; sub: string; color: string; mark: string };
  /** Small lines at the top right: the date, a number. */
  meta?: string[];
  to?: string;
  title?: string;
  body: string;
  sign?: string;
  /** A till receipt's rows: what and how much. */
  rows?: [string, string][];
}

export type DeskArt = 'a4' | 'a4stamp' | 'note' | 'sticky' | 'receipt' | 'envelope' | 'laptopc';
export interface DeskItem { art: DeskArt; name: string; x: number; y: number; doc?: Doc; laptop?: boolean; ev?: Ev }

export interface Msg { out: boolean; day: string; time: string; text: string }
export interface Chat { name: string; color: string; msgs: Msg[]; sms?: boolean; ev?: Ev[] }

export interface PcFile { name: string; size: string; date: string; doc: Doc; ev?: Ev }
export interface Mail { box: 'in' | 'sent'; who: string; addr: string; subject: string; date: string; body: string; ev?: Ev }
export interface Pc { user: string; password: string; hint: string; files: PcFile[]; mail: Mail[] }

export interface Things { desk: DeskItem[]; pc: Pc; chats: Chat[]; battery: number }

const he = (p: Person, m: string, f: string) => (p.sex === 'm' ? m : f);
const first = (p: Person) => p.name.split(' ')[0];
const last = (p: Person) => p.name.split(' ').slice(1).join(' ') || p.name;

const LAWYERS = ['Хейл и Морган', 'Ривера и партнёры', 'Бюро Остина Грея'];
const BANKS = [{ name: 'Северный банк', mark: 'СБ', color: '#1f6f8b' }, { name: 'Банк «Гавань»', mark: 'Г', color: '#2c4c86' }];
const NOTARIES = ['Р. Ланге', 'М. Сандерс', 'Э. Новак'];
const SHOPS = ['Маркет «Угол»', 'Супермаркет «Квартал»', 'Лавка «24 часа»'];
const GOODS: [string, number][] = [['Молоко 1 л', 1.29], ['Хлеб ржаной', 0.99], ['Кофе молотый', 6.49], ['Яблоки 1 кг', 2.1], ['Сыр', 4.35], ['Яйца 10 шт', 2.79], ['Вода 1,5 л', 0.89], ['Сигареты', 7.2], ['Батарейки AA', 3.99], ['Чай чёрный', 2.49]];
const PASSWORDS = ['sunny', 'lucky', 'tango', 'oliver', 'monaco', 'coffee', 'harbor', 'violet'];
const money = (n: number) => n.toFixed(2).replace('.', ',');

/**
 * Everything at the scene for the desk, the laptop and the phone. `now` — the game clock (for
 * «сегодня»); the same case always gives the same desk.
 */
const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function things(k: Case): Things {
  const V = k.victim;
  const rng = new Rng(k.n * 7717 + V.id * 31);
  const home = k.house ? 'дом' : 'квартиру';
  const homeGen = k.house ? 'дома' : 'квартиры';
  const date = (back: number) => { const d = rng.int(1, 27); const m = back > 20 ? 10 : 11; return `${String(d).padStart(2, '0')}.${m}`; };
  const desk: DeskItem[] = [];
  const files: PcFile[] = [];
  const mail: Mail[] = [];
  const evOf = (i: number): Ev => ({ key: `paper:${k.papers[i].title}`, title: k.papers[i].title, text: k.papers[i].text, tags: k.papers[i].tags });

  // ---- each suspect's paper, where it would be ----
  k.suspects.forEach((s, i) => {
    const p = s.p;
    const ev = evOf(i);
    const text = k.papers[i].text;
    const quote = (text.match(/«(.+)»/)?.[1] ?? text).replace(/([^.!?…])$/, '$1.');
    const m: Motive = s.motive;
    if (m === 'debt') {
      desk.push({ art: 'note', name: 'Листок из блокнота', x: 0, y: 0, ev, doc: {
        paper: 'note', hand: true, title: 'Расписка',
        body: `Я, ${p.name}, ${he(p, 'получил', 'получила')} в долг 9 000 долларов. Обязуюсь вернуть до 1 ноября.`, sign: last(p) } });
    } else if (m === 'work') {
      const where = V.job?.where ?? 'работа';
      mail.push({ box: 'sent', who: 'Руководство', addr: `office@${slug(where)}.com`, subject: 'Недостача на складе', date: `${date(5)}, 09:14`, ev,
        body: `Добрый день.\n\nПри проверке на складе выявлена недостача. Ответственный за участок — ${p.name}. Прошу провести служебную проверку.\n\n${V.name}\n${where}` });
    } else if (m === 'ex') {
      const firm = rng.pick(LAWYERS);
      desk.push({ art: 'envelope', name: 'Конверт', x: 0, y: 0, ev, doc: {
        paper: 'a4', head: { name: `Адвокатское бюро «${firm}»`, sub: 'семейное право · раздел имущества', color: '#7a2433', mark: firm[0] },
        meta: [`№ ${rng.int(100, 900)}/С`, date(3)], to: V.name, title: 'Уведомление',
        body: `Сообщаем, что ${he(p, 'наш клиент', 'наша клиентка')}, ${p.name}, оспаривает раздел ${homeGen} после развода и требует признать за собой долю.\n\nСудебное заседание назначено через две недели. Просим явиться лично или через представителя.`,
        sign: `${firm.split(' ')[0]}, адвокат` } });
    } else if (m === 'heir') {
      desk.push({ art: 'a4stamp', name: 'Документ с печатью', x: 0, y: 0, ev, doc: {
        paper: 'a4stamp', meta: ['Копия', date(40)], title: 'Завещание',
        body: `Я, ${V.name}, настоящим распоряжаюсь своим имуществом на случай смерти.\n\nНаследник: ${p.name}.\nИмущество: ${home} и все сбережения.\n\nЗаверено нотариусом ${rng.pick(NOTARIES)}.` } });
    } else if (m === 'partner') {
      const bank = rng.pick(BANKS);
      const deal = text.split(/\s*Рядом — письмо банка/)[0];
      files.push({ name: 'Договор_товарищества_скан.pdf', size: '1,8 МБ', date: date(60), ev, doc: {
        paper: 'a4stamp', title: 'Договор товарищества', meta: [date(60)], body: deal } });
      desk.push({ art: 'envelope', name: 'Конверт', x: 0, y: 0, ev, doc: {
        paper: 'a4', head: { name: bank.name, sub: 'отдел по работе с проблемной задолженностью', color: bank.color, mark: bank.mark },
        meta: [date(2)], to: V.name, title: 'Уведомление о просрочке',
        body: `Платёж по кредиту автомастерской просрочен на 47 дней. Совладельцы: ${V.name}, ${p.name}.\n\nЕсли долг не будет погашен в течение 14 дней, банк обратится в суд.` } });
    } else if (m === 'grudge') {
      files.push({ name: 'Заявление_участковому.docx', size: '24 КБ', date: date(7), ev, doc: {
        paper: 'a4', meta: ['Участковому уполномоченному', `Заявитель: ${V.name}`], title: 'Заявление',
        body: upFirst(text.replace(new RegExp(`^${esc(V.name)}:\\s*`), '').replace(/\s*Ответа нет\.?$/, '')) + `\n\n${date(7)}` } });
    } else if (m === 'jealous') {
      desk.push({ art: 'note', name: 'Листок из блокнота', x: 0, y: 0, ev, doc: { paper: 'note', hand: true, body: quote } });
    } else if (m === 'gang') {
      desk.push({ art: 'note', name: 'Листок', x: 0, y: 0, ev, doc: { paper: 'note', hand: true, caps: true, body: quote } });
    }
  });

  // ---- the ordinary things ----
  const pw = `${rng.pick(PASSWORDS)}${rng.int(10, 99)}`;
  const shop = rng.pick(SHOPS);
  const bought = rng.shuffle(GOODS.slice()).slice(0, rng.int(3, 6));
  const total = bought.reduce((a, [, v]) => a + v, 0);
  desk.push({ art: 'receipt', name: 'Чек', x: 0, y: 0, doc: {
    paper: 'receipt', head: { name: shop, sub: `касса ${rng.int(1, 4)} · вчера ${rng.int(17, 21)}:${String(rng.int(0, 59)).padStart(2, '0')}`, color: '#333', mark: '' },
    rows: [...bought.map(([n, v]) => [n, money(v)] as [string, string]), ['ИТОГО', money(total)]], body: 'Спасибо за покупку!' } });
  desk.push({ art: 'sticky', name: 'Стикер', x: 0, y: 0, doc: { paper: 'sticky', hand: true, body: rng.chance(0.5) ? `ноут\n${pw}` : `пароль\n${pw}` } });
  if (!desk.some((d) => d.art === 'envelope')) {
    desk.push({ art: 'envelope', name: 'Конверт', x: 0, y: 0, doc: {
      paper: 'a4', head: { name: 'Городские сети', sub: 'электроэнергия · водоснабжение', color: '#2c6e49', mark: 'ГС' },
      meta: [`Лицевой счёт ${rng.int(100000, 999999)}`, date(4)], to: V.name, title: 'Счёт за ноябрь',
      body: `Электроэнергия: ${money(rng.int(3000, 7000) / 100)} $\nВодоснабжение: ${money(rng.int(1500, 3000) / 100)} $\n\nОплатить до 25 числа.` } });
  }
  desk.push({ art: 'laptopc', name: 'Ноутбук', x: 0, y: 0, laptop: true });
  lay(desk);

  // ---- the laptop's own life ----
  if (V.job) files.push({ name: 'Резюме.docx', size: '31 КБ', date: date(90), doc: { paper: 'a4', title: V.name, meta: [`${V.age} лет`], body: `Опыт работы: ${V.job.title}, ${V.job.where}.\n\nНавыки: ответственность, работа в команде, водительские права категории B.` } });
  files.push({ name: 'Список_покупок.txt', size: '1 КБ', date: date(1), doc: { paper: 'a4', body: rng.shuffle(GOODS.map(([n]) => n.replace(/ \d.*$/, '').toLowerCase())).slice(0, 5).join('\n') } });
  files.push({ name: 'Отпуск_план.docx', size: '18 КБ', date: date(30), doc: { paper: 'a4', title: 'Отпуск', body: `Море, две недели в июле.\nБилеты — заранее, до марта.\nОтложить: ${rng.int(8, 20) * 100} $ в месяц.` } });
  const bank = rng.pick(BANKS);
  mail.push(
    { box: 'in', who: bank.name, addr: 'noreply@bank.com', subject: 'Выписка по карте за месяц', date: `${date(2)}, 07:02`, body: `Здравствуйте, ${first(V)}!\n\nВыписка по вашей карте готова. Расходы за месяц: ${money(rng.int(60000, 180000) / 100)} $.\n\nЭто письмо отправлено автоматически.` },
    { box: 'in', who: 'Доставка «Быстро»', addr: 'orders@bystro.com', subject: `Заказ №${rng.int(10000, 99999)} в пути`, date: `вчера, 12:${String(rng.int(10, 59))}`, body: 'Ваш заказ передан курьеру. Ожидайте доставку сегодня с 18:00 до 21:00.' },
    { box: 'in', who: 'Городская библиотека', addr: 'info@library.city', subject: 'Напоминание о возврате книги', date: `${date(6)}, 10:30`, body: 'Срок возврата книги истекает через три дня. Продлить можно на сайте или по телефону.' },
  );
  mail.sort((a, b) => (a.date < b.date ? 1 : -1));
  const pc: Pc = { user: V.name, password: pw, hint: 'жёлтый листок', files, mail };

  // ---- the phone ----
  const chats: Chat[] = [];
  const COLORS = ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2', '#f79646', '#4bacc6'];
  const timeBefore = (day: string) => (day === 'Сегодня' ? hhmm(Math.max(8 * 3600, k.tk - rng.int(40, 400) * 60)) : hhmm(rng.int(10 * 60, 22 * 60) * 60));
  for (const m of k.phone) {
    const r = m.text.match(/^(\S+), (.+?): «(.+)»\.?$/);
    if (!r) continue;
    const [, day, who, words] = r;
    const outTo = who.split(' → ')[1];
    const name = outTo ?? (who === 'номер скрыт' ? 'Неизвестный номер' : who);
    const ev: Ev = { key: `phone:${m.text}`, title: 'Телефон', text: m.text, tags: m.tags };
    let c = chats.find((x) => x.name === name);
    if (!c) { c = { name, color: COLORS[chats.length % COLORS.length], msgs: [], ev: [] }; chats.push(c); }
    c.msgs.push({ out: !!outTo, day, time: timeBefore(day), text: words });
    c.ev!.push(ev);
  }
  chats.push(
    { name: bank.name, color: bank.color, sms: true, msgs: [{ out: false, day: 'Вчера', time: `${rng.int(17, 21)}:${String(rng.int(10, 59))}`, text: `Покупка ${money(total)} $ ${shop.replace(/[«»]/g, '').toUpperCase()}. Баланс ${money(rng.int(20000, 300000) / 100)} $` }] },
    { name: 'Доставка «Быстро»', color: '#e07b39', sms: true, msgs: [{ out: false, day: 'Вчера', time: '12:40', text: 'Курьер привезёт заказ сегодня с 18:00 до 21:00.' }] },
  );
  if (V.job) chats.push({ name: `Работа · ${V.job.where.replace(/[«»]/g, '')}`, color: '#4bacc6', msgs: [
    { out: false, day: 'Вчера', time: '17:55', text: 'Завтра планёрка в 9:00, не опаздываем.' },
    { out: true, day: 'Вчера', time: '18:02', text: 'Ок 👍' },
  ] });
  // Newest first, as a phone lists them.
  const order = (c: Chat) => { const l = c.msgs[c.msgs.length - 1]; return (l.day === 'Сегодня' ? 1 : 0) * 1e5 + parseInt(l.time) * 60 + parseInt(l.time.slice(3)); };
  chats.sort((a, b) => order(b) - order(a));
  for (const c of chats) c.msgs.sort((a, b) => (a.day === b.day ? (a.time < b.time ? -1 : 1) : a.day === 'Вчера' ? -1 : 1));

  return { desk, pc, chats, battery: rng.int(9, 64) };
}

/**
 * Where things lie on the desk (art px of the 256×192 desk): sheets in a loose pile on the left,
 * the post at the top right, the laptop at the bottom right, small things on top of the rest.
 */
function lay(desk: DeskItem[]) {
  const SLOTS: Record<DeskArt, [number, number][]> = {
    a4: [[30, 38], [98, 14], [64, 60]],
    a4stamp: [[98, 14], [30, 38], [64, 60]],
    note: [[18, 104], [64, 120], [76, 52]],
    envelope: [[168, 18], [150, 56]],
    receipt: [[229, 74]],
    sticky: [[104, 124]],
    laptopc: [[128, 104]],
  };
  const used = new Set<string>();
  const order: DeskArt[] = ['laptopc', 'a4', 'a4stamp', 'envelope', 'note', 'receipt', 'sticky'];
  desk.sort((a, b) => order.indexOf(a.art) - order.indexOf(b.art));
  for (const d of desk) {
    const kind = d.art === 'a4stamp' ? 'a4' : d.art;
    const slots = SLOTS[d.art].filter(([x, y]) => !used.has(`${kind}${x},${y}`));
    const [x, y] = slots[0] ?? SLOTS[d.art][0];
    used.add(`${kind}${x},${y}`);
    d.x = x; d.y = y;
  }
}

function slug(s: string) {
  const T: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
  return s.toLowerCase().replace(/[«»"]/g, '').split('').map((c) => T[c] ?? (/[a-z0-9]/.test(c) ? c : c === ' ' ? '-' : '')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'mail';
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

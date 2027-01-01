/**
 * The open questions of the case as things to do: what, why, and where. The board's «Дело» shows the one he
 * works on as a card with a way there, the list under the case's plate (quests.ts) those he keeps in sight.
 *
 * A task says no more than the notes do: who called is named only once the patrolman has said it.
 */
import { cap, he, hhmm } from './words';
import { homeAddress } from './gen';
import { bodiless } from './prosecutor';
import type { CaseUI } from './caseui';
import { neighbourSaid, type BoardTab, type Question } from './board';

export interface Task {
  title: string; why: string;
  /** Where it is done; `route` is the label the way goes by (CaseUI.toggleWay). */
  where?: { text: string; route: string };
  /** Or the tab it is done in. */
  tab?: { text: string; to: BoardTab };
}

const decide: Task = { title: 'Реши, кто это сделал', why: 'Сравни подозреваемых и задержи того, на ком всё сходится.', tab: { text: 'подозреваемые', to: 'people' } };
/** Someone can be taken in, or those who are to do it are on their way. */
function taking(ui: CaseUI): Task | null {
  const K = ui.takedown, p = K.due;
  if (p) return { title: K.state === 'группа едет' ? 'Встреть группу задержания' : 'Группа ждёт тебя', why: `Без тебя не начнут. ${cap(he(p, 'его', 'её'))} берут там, куда вызвана группа.`, where: p.home === null ? undefined : { text: p.name, route: `p${p.id}` } };
  if (K.busy || !K.ripe.length) return null;
  return { title: 'Реши, кого задержать', why: 'Основания есть. Узнай, нет ли у человека оружия, и вызови по рации тех, кто нужен: патруль или SWAT.', tab: { text: 'подозреваемые', to: 'people' } };
}

export function taskOf(ui: CaseUI, q: Question): Task {
  const k = ui.k;
  // Where she was killed, if she was found elsewhere: all but the body and the tracks is there (moved.ts).
  const park = { text: k.address, route: 'scene' }, scene = k.moved && !['patrol', 'what', 'sled', 'crew', 'name', 'place'].includes(q.id) ? { text: ui.trace.address, route: 'flat' } : park;
  const her = { text: 'лаборатория в Отделе', route: 'medic' };
  const [id, about] = q.id.split(':');
  const homeOf = (pid: number) => {
    const p = ui.h.city.people[pid];
    return p.home === null ? undefined : { text: homeAddress(ui.h.city, ui.h.city.units[p.home]), route: `p${pid}` };
  };
  if (k.lost && (ui.ruling.missing || LOST.has(q.id))) return lostTask(ui, id, homeOf);
  switch (id) {
    case 'gus': return { title: 'Поговори с Мэллори', why: 'Он ждёт тебя у входа.', where: { text: k.address, route: 'gus' } };
    case 'patrol': return { title: 'Поговори с патрульным', why: 'Он приехал первым. Узнай, кто вызвал полицию и что он застал.', where: scene };
    case 'what': return ui.forensics.cleared && !k.clues.find((c) => c.kind === 'body')!.seen ? { title: 'Поговори с доктором Крейн', why: 'Тело увезли до осмотра. Она скажет, как и когда это случилось.', where: her } : { title: 'Осмотри тело', why: 'Узнай, как это случилось и давно ли.', where: scene };
    case 'sled': return { title: 'Осмотри следы на снегу', why: 'Крови почти нет, а рядом следы. Посмотри, что здесь тащили и откуда.', where: scene };
    case 'place': {
      const T = ui.trace, tapes = ui.tapes, s = tapes.followed, [door] = tapes.leads.map((b) => ui.h.city.buildings[b]);
      if (T.house) return { title: 'Узнай, в какой квартире убили', why: `Санки вывезли из этого дома. Поговори с жильцами и покажи снимок ${he(k.victim, 'погибшего', 'погибшей')}.`, where: { text: k.b.address, route: `b${k.b.id}` } };
      if (s && door) return { title: 'Узнай, откуда везли тело', why: 'Дальше видно только с камер у дверей. Их записи дают на месте, у входа.', where: { text: door.address, route: `b${door.id}` } };
      if (tapes.town) return { title: 'Узнай, откуда везли тело', why: 'Найди на записях человека с гружёными санками и иди по камерам назад, до двери.', tab: { text: 'камеры', to: 'cams' } };
      return { title: 'Узнай, откуда везли тело', why: `Санки тянули по улице, их видели камеры. Записи попроси у диспетчера.${T.tagDue ? ' Или спроси про бирку прачечной.' : ''}` };
    }
    case 'name': if (k.moved) return ui.trace.waits ? { title: 'Дождись ответа прачечной', why: `Хозяйка листает журнал. Обещали к ${ui.trace.hint?.match(/\d+:\d+/)?.[0] ?? 'утру'}. Пока займись камерами.` }
        : { title: `Узнай, кто ${he(k.victim, 'погибший', 'погибшая')}`, why: ui.trace.known ? 'Поищи дома документы или загляни в компьютер. Имя знают и соседи.' : `Документов нет, но на одежде бирка прачечной с номером. Вызови диспетчера по рации.`, ...(ui.trace.known && { where: { text: ui.trace.address, route: 'flat' } }) };
      if (k.street) return { title: `Узнай, кто ${he(k.victim, 'погибший', 'погибшая')}`, why: `Осмотри вещи из карманов. Имя знает и ${he(k.victim, 'его', 'её')} компания у входа.`, where: scene };
      return { title: `Узнай, кто ${he(k.victim, 'погибший', 'погибшая')}`, why: 'Поищи документы или загляни в компьютер. Имя могут знать и соседи.', where: scene };
    case 'farewell': return { title: 'Прочитай записку', why: 'Патрульный сказал, она где-то рядом. Посмотри на столах.', where: scene };
    case 'ruling': return { title: 'Реши, что это было', why: 'Сверь записи между собой. Потом вызови Харриса по рации: самоубийство или убийство.' };
    case 'again': return { title: 'Проверь своё решение', why: `Чужих следов не нашли. Если ${he(k.victim, 'он всё-таки сам', 'она всё-таки сама')}, вызови Харриса по рации.` };
    case 'weapon': if (k.staged) return { title: 'Осмотри пистолет', why: 'Он лежит рядом с телом.', where: scene };
      if (k.hand.way === 'gun') return { title: 'Найди, чем убили', why: k.street ? 'Осмотри снег дальше по тротуару: стреляли оттуда.' : 'Осмотри пол рядом с телом.', where: scene };
      return { title: 'Осмотри орудие убийства', why: k.moved ? 'Оно должно быть рядом с кровью.' : 'Оно должно быть рядом с телом.', where: scene };
    case 'guest': if (k.street) return { title: 'Узнай, куда ушёл стрелок', why: 'От гильз по снегу идут следы. Посмотри, куда они ведут.', where: scene };
      return { title: 'Найди, что оставил гость', why: 'Посмотри на посуду и на пол у порога.', where: scene };
    case 'door': if (k.staged) return { title: 'Осмотри входную дверь', why: 'Она была заперта. Посмотри, как она закрывается.', where: scene };
      return { title: 'Осмотри входную дверь', why: 'Узнай, как убийца попал внутрь.', where: scene };
    case 'missing': return { title: 'Составь список пропавшего', why: 'Ищи, что осталось от вещей: след в пыли, пустую коробку, талон, снимок.', where: scene };
    case 'sale': return ui.missing.waits ? { title: 'Дождись ответа о вещах', why: 'Список у оператора и у патрулей. Они позвонят, а пока займись остальным.' } : { title: 'Передай список пропавшего', why: 'Вызови диспетчера по рации: телефон поищет оператор, остальное патрули.' };
    case 'buyer': { const q = ui.missing.buyer!; return { title: `Поговори со скупщиком: ${q.name}`, why: 'Он знает, кто принёс вещи. Номер с коробки, прокурор или твоё слово развяжут ему язык.', where: homeOf(q.id) }; }
    case 'prints': return { title: 'Проверь отпечатки пальцев', why: 'Пройдись сканером по двери, посуде и мебели: по всему, за что берутся рукой.', where: scene };
    case 'motive': return q.hint ? { title: 'Дочитай бумаги и переписку', why: 'Одно имя уже есть, но прочитано ещё не всё. Проверь ящики, телефон, пол у тела и мусор.', where: scene } : { title: 'Найди, у кого был повод', why: 'Прочитай записки, бумаги и переписку в телефоне. Загляни и в мусор.', where: scene };
    case 'heard': {
      // One who found the body heard nothing: the nearest of those who did.
      const ids = [...k.heard.keys()], c = k.moved ? ui.h.city.people[ids.find((id) => ui.notes.some((n) => n.key?.startsWith(`talk:${id}:saw`))) ?? ids[0]] : k.caller;
      if (!ui.notes.some((n) => n.key === 'patrol')) return { title: 'Поговори с соседями', why: 'Узнай, что и во сколько они слышали.', where: scene };
      return { title: `Поговори с ${he(c, 'соседом', 'соседкой')}: ${c.name}`, why: k.moved ? he(c, 'Он был дома весь вечер. Узнай, что и во сколько он слышал.', 'Она была дома весь вечер. Узнай, что и во сколько она слышала.') : he(c, 'Он вызвал полицию. Узнай, что и во сколько он слышал.', 'Она вызвала полицию. Узнай, что и во сколько она слышала.'), where: homeOf(c.id) };
    }
    case 'mum': {
      const p = about && ui.h.city.people[Number(about)], w = p && ui.silence.waits.find((x) => x.p === p);
      if (!p || !w) return { title: 'Разговори тех, кто видел стрелка', why: 'При своих они молчат. Спроси по одному.' };
      const title = `Поговори наедине: ${p.name}`;
      return w.at === 'guard' ? { title, why: 'У двери патрульный, теперь не так страшно. Спроси ещё раз.', where: homeOf(p.id) }
        : { title, why: `${cap(he(p, 'он', 'она'))} ждёт в Отделе. Своих рядом нет.`, where: { text: 'допросная в Отделе', route: 'ask' } };
    }
    case 'crew2': return { title: 'Вызови криминалистов в дом', why: 'Дом осмотрен. Вызови их по рации: они заберут улики.' };
    case 'crew': return k.moved ? { title: 'Вызови криминалистов', why: 'Они заберут тело и снимут следы на снегу. Вызови их по рации.' } : { title: 'Вызови криминалистов', why: 'Место осмотрено. Вызови их по рации: они заберут улики и тело.' };
    case 'cams': return { title: 'Запроси записи с камер', why: 'Город снимает каждый перекрёсток. Вызови диспетчера по рации: записи за вечер пришлют сразу.' };
    case 'faces': return k.moved ? { title: 'Найди, кто вёз санки', why: `Начни с камер возле ${/^Парк/.test(k.address) ? 'парка' : 'рощи'}. Смерть между ${hhmm(ui.win[0])} и ${hhmm(ui.win[1])}, а санки везли позже. Сними лицо и запиши в заметки.`, tab: { text: 'камеры', to: 'cams' } } : { title: k.street ? 'Найди, кто ходил рядом с местом' : 'Найди, кто ходил рядом с домом', why: `${neighbourSaid(ui) ? 'Соседи назвали время, с него и начни.' : `Смерть между ${hhmm(ui.win[0])} и ${hhmm(ui.win[1])}, с этих часов и начни.`} Сними лица тех, кто шёл ${k.street ? 'туда или оттуда' : 'к дому или от него'}, и оставь в заметках.`, tab: { text: 'камеры', to: 'cams' } };
    case 'way': {
      const s = ui.tapes.followed, [door] = ui.tapes.leads.map((b) => ui.h.city.buildings[b]);
      const title = s ? `Проследи, куда ${he(s.p, 'ушёл незнакомец', 'ушла незнакомка')} с записи` : 'Проследи, куда ушёл человек с записи';
      if (s && door) return { title, why: 'Дальше видно только с камер у дверей. Их записи дают на месте, у входа.', where: { text: door.address, route: `b${door.id}` } };
      return { title, why: 'Веди от камеры к камере, пока не увидишь дверь.', tab: { text: 'камеры', to: 'cams' } };
    }
    case 'house': {
      const s = ui.tapes.followed, b = s && ui.tapes.houseOf(s);
      return b ? { title: `Узнай, кто живёт: ${b.address}`, why: `${he(s!.p, 'Незнакомец с записи вошёл', 'Незнакомка с записи вошла')} сюда. Поговори с жильцами: снимок у тебя с собой.`, where: { text: b.address, route: `b${b.id}` } } : decide;
    }
    case 'lab': return { title: 'Поговори с Майлзом Картером', why: 'Он исследовал улики и покажет, что нашёл.', where: { text: her.text, route: 'lab' } };
    case 'autopsy': return { title: 'Поговори с доктором Крейн', why: 'Вскрытие закончено. Точное время она назовёт только лично.', where: her };
    case 'look': return { title: 'Узнай, как выглядит убийца', why: ui.k.street ? 'Кто там стоял, при своих промолчит. Спроси по одному, а приметы сверь с записями камер.' : 'Кто-то из соседей мог его видеть. Сверь их слова с записями камер и отметь приметы.', tab: { text: 'приметы', to: 'people' } };
    case 'where': {
      const p = ui.h.city.people[Number(about)];
      return { title: `Проверь, где в это время ${he(p, 'был', 'была')} ${p.name}`, why: ui.autopsy.alibi(p).stale ? `Время уточнилось: между ${hhmm(ui.win[0])} и ${hhmm(ui.win[1])}. Прежние слова его не покрывают, спроси заново.` : 'Спроси и сверь с камерами. На слово не верь.', where: homeOf(p.id) };
    }
    case 'proof': return proof(ui, homeOf);
    case 'trial': { const t = ui.ending.trial; return { title: t ? `Суд ${ui.ending.day(t.at)} в ${hhmm(t.at)}` : 'Приговор', why: 'Приходить не обязательно: приговор сообщат.', where: { text: ui.courthouse.address, route: 'hall' } }; }
    case 'ask': return { title: `Допроси ${he(ui.arrested!, 'задержанного', 'задержанную')}`, why: 'Отведи из камеры в допросную. Сначала дай высказаться, потом показывай улики.', where: { text: ui.police.address, route: ui.ending.whereIs(ui.arrested!) === 'в допросной' ? 'ask' : 'cell' } };
    case 'court': return { title: 'Передай дело прокурору', why: bodiless(ui.k) ? `Торн задаст четыре вопроса: зачем, был ли там, чем докажешь и откуда видно, что ${he(ui.k.victim, 'он мёртв', 'она мертва')}. Слабых ответов он не примет.` : 'Торн задаст три вопроса: зачем, был ли там и чем докажешь. Он сразу скажет, устоит ли дело.', where: { text: ui.courthouse.name, route: 'pros' } };
    case 'who': return taking(ui) ?? decide;
    default: return decide;
  }
}

/** What a quest that is done is called: the last thing it asked for. */
export function doneTitle(ui: CaseUI, q: Question): string {
  const id = q.id.split(':')[0];
  return id === 'proof' ? 'Добудь улику для суда' : taskOf(ui, q).title;
}

/** What is asked of one who was missing, and nowhere else (hunt.ts too). */
const LOST = new Set(['asker', 'home', 'seen', 'phone', 'bank', 'cams', 'where', 'hide', 'tell', 'odd', 'ruling', 'motive', 'cams2', 'grove', 'what', 'crew', 'call', 'paper', 'free', 'safe']);
type Where = NonNullable<Task['where']>;
function lostTask(ui: CaseUI, id: string, homeOf: (pid: number) => Where | undefined): Task {
  const { k, search: S } = ui, L = k.lost!, V = k.victim, him = he(V, 'его', 'её'), office = { text: 'Отдел, первый этаж', route: 'office' };
  switch (id) {
    case 'asker': return { title: 'Поговори с тем, кто ждёт в Отделе', why: 'Ждут внизу, у входа. Узнай, кто пропал и когда.', where: office };
    case 'call': return { title: 'Узнай, кто звонил', why: `${L.asker.name}: вчера был звонок с закрытого номера, и ответ был слишком короткий. Спроси ещё раз.`, where: office };
    case 'paper': return { title: 'Возьми ордер на вход', why: ui.rescue.doorKnown ? 'Торн подпишет сразу. Потом группа.' : 'Торну нужен номер квартиры. Поговори с жильцами или постучи в двери сам.', where: ui.rescue.doorKnown ? { text: ui.courthouse.name, route: 'pros' } : { text: ui.h.city.buildings[L.b.id].address, route: `b${L.b.id}` } };
    case 'free': return { title: `Освободи ${he(V, 'его', 'её')}`, why: ui.takedown.busy ? 'Группа в пути или уже у дома. Без тебя не войдут.' : `Вызови группу по рации и встреть её у дома.${ui.rescue.called ? ' Срок в шесть утра.' : ''}`, where: { text: ui.h.city.buildings[L.b.id].address, route: `b${L.b.id}` } };
    case 'safe': return { title: `Скажи, что ${he(V, 'он жив', 'она жива')}`, why: `${L.asker.name} ждёт в Отделе и ещё ничего не знает.`, where: office };
    case 'home': return { title: `Осмотри дом: ${V.name}`, why: 'Ключ у тебя есть. Посмотри, что взято, что осталось и что лежит на столах.', where: { text: k.address, route: 'scene' } };
    case 'seen': return { title: `Узнай, кто видел ${him} последним`, why: 'Поговори с соседями, с коллегами и с друзьями. Всем один вопрос.', where: { text: k.address, route: 'scene' } };
    case 'phone': return { title: 'Узнай, что с телефоном', why: 'Диспетчер соединит с оператором связи. Он знает, когда и где телефон замолчал.' };
    case 'bank': return { title: 'Запроси выписку из банка', why: 'Деньги оставляют след. Запрос по карте справа, под местами.' };
    case 'cams': return { title: 'Запроси записи с камер', why: 'Нужен позавчерашний вечер. Записи попроси у диспетчера.' };
    case 'where': return { title: `Узнай, куда ${he(V, 'он ушёл', 'она ушла')}`, why: `Найди ${him} на записях и веди от камеры к камере, до двери.`, tab: { text: 'камеры', to: 'cams' } };
    case 'hide': return { title: `Узнай, к кому ${he(V, 'он пришёл', 'она пришла')}`, why: 'Дом известен. Поговори с жильцами и покажи, что ты знаешь.', where: S.flatKnown || S.open ? homeOf(L.host.id) : { text: ui.h.city.buildings[L.b.id].address, route: `b${L.b.id}` } };
    case 'odd': return { title: 'Доложи Харрису, что не сходится', why: `Сравни час, когда ${he(V, 'он вошёл', 'она вошла')}, со всем, что было позже: банк, телефон, соседи, камеры. Нужны две записи.` };
    case 'ruling': return { title: 'Доложи Харрису, что не сходится', why: 'Харрис согласился: это убийство.' };
    case 'motive': return { title: 'Узнай, у кого был повод', why: `Бумаги ${he(V, 'пропавшего', 'пропавшей')} и ${he(V, 'его', 'её')} знакомые. Долги и ссоры оставляют след.`, where: { text: k.address, route: 'scene' } };
    case 'cams2': return { title: 'Узнай, кто вышел из того дома', why: `${he(V, 'Он вошёл', 'Она вошла')} в ${ui.clock(L.there)}. Посмотри на камерах, кто вышел после и с чем.`, tab: { text: 'камеры', to: 'cams' } };
    case 'grove': return ui.hunt.run ? { title: 'Дождись патруля', why: `Прочёсывают. Закончат к ${ui.clock(ui.hunt.run.at)}.` } : { title: 'Найди тело', why: ui.hunt.told ? 'Место названо. Отправь туда патруль по рации.' : ui.rescue.late ? `Санки ушли от подъезда ${ui.rescue.way}. Отправь патруль в рощу или парк с той стороны.` : ui.hunt.sledSeen ? 'Камеры показали, куда ушли санки. Отправь туда патруль по рации.' : 'Патруль прочешет рощу или парк, если скажешь по рации, какой. Камеры подскажут.' };
    case 'what': return { title: 'Осмотри тело', why: 'Патрульный ждёт рядом.', where: { text: ui.hunt.name, route: 'body' } };
    case 'crew': return { title: 'Вызови криминалистов к телу', why: 'Они отвезут его доктору Крейн. Вызов по рации.' };
    default: return { title: `Вернись в Отдел: ${L.asker.name}`, why: `${he(V, 'Он просил', 'Она просила')} не говорить адрес. Что сказать, решать тебе.`, where: office };
  }
}
/** What will stand in court: a sample, or the things out of his home by a warrant. */
function proof(ui: CaseUI, homeOf: (pid: number) => Where | undefined): Task {
  const own = ui.k.clues.filter((c) => c.kind === 'sample' || c.kind === 'coat' || c.kind === 'shoes' || c.kind === 'gun' || c.kind === 'blade' || c.kind === 'keys' || c.kind === 'script' || c.kind === 'sledge' || c.kind === 'stain');
  const open = [...ui.warrants].find((id) => !ui.searched.has(id)), unit = open === undefined ? null : ui.h.city.people[open].home;
  if (open !== undefined && unit !== null) {
    const p = ui.h.city.people[open], marked = ui.markedIn(unit).filter((c) => c.seen).length, F = ui.forensics.atHome(unit), title = `Осмотри жильё: ${p.name}`, where = homeOf(open);
    if (F) return { title: 'Криминалисты забирают улики', why: `${F === 'work' ? 'Пакуют отмеченное' : 'Едут за отмеченным'} и отвезут в лабораторию. Опись будет в записях.`, where };
    if (marked) return { title, why: `Отмечено вещей: ${marked}. Закончишь осмотр — вызови криминалистов по рации.`, where };
    return { title, why: `Ордер подписан, ${ui.posts.lack(p) ? 'дверь держит патруль. Поговори с патрульным, он впустит' : 'патрульный впустит'}. Ищи ${ui.sought}: могли и спрятать.`, where };
  }
  if (ui.forensics.waiting.length) return { title: 'Вызови криминалистов за образцами', why: 'Образцы опечатаны и ждут там, где взяты. Их сравнят со следами с места.' };
  const busy = own.filter((c) => !c.sent || ui.labReady(c));
  const at = busy.map((c) => ui.labReady(c)).filter((x): x is number => x !== null).sort((a, b) => a - b)[0];
  if (busy.length) return { title: 'Добудь улику для суда', why: `Образцы в лаборатории${at ? `, позвонят к ${ui.clock(at)}` : ''}. Пока возьми образец у кого-нибудь ещё.`, tab: { text: 'подозреваемые', to: 'people' } };
  return { title: 'Добудь улику для суда', why: ui.k.street ? 'Возьми отпечатки пальцев у тех, кого назвала лаборатория. Откажется — это уже основание. Для обыска прокурору нужны два.' : 'Попроси у подозреваемого образец ДНК. Откажется — спроси почему: это ещё не вина. Для обыска прокурору нужны два основания.', tab: { text: 'подозреваемые', to: 'people' } };
}

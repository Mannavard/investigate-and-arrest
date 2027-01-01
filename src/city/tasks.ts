/**
 * The quests he is shown (board.ts) as things to do: what, why, and where. The board's «Дело» has the one he is on as
 * a card with a way there, the list under the case's plate (quests.ts) those he keeps in sight.
 *
 * A task says who waits for him and what means he has. It never says where to look, whom to suspect or what a find
 * means: that is the game, and it is his. Whoever is stuck asks Gus (advice.ts).
 */
import { cap, he, hhmm } from './words';
import { homeAddress } from './gen';
import { bodiless } from './prosecutor';
import type { CaseUI } from './caseui';
import type { BoardTab, Question } from './board';

export interface Task {
  title: string; why: string;
  /** Where it is done; `route` is the label the way goes by (CaseUI.toggleWay). */
  where?: { text: string; route: string };
  /** Or the tab it is done in. */
  tab?: { text: string; to: BoardTab };
}

/** Those who are to take him in are on their way, or wait. */
function taking(ui: CaseUI): Task {
  const K = ui.takedown, p = K.due!;
  return { title: K.state === 'группа едет' ? 'Встреть группу задержания' : 'Группа ждёт тебя', why: `Без тебя не начнут. ${cap(he(p, 'его', 'её'))} берут там, куда вызвана группа.`, where: p.home === null ? undefined : { text: p.name, route: `p${p.id}` } };
}

export function taskOf(ui: CaseUI, q: Question): Task {
  const k = ui.k;
  const scene = { text: k.address, route: 'scene' };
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
    case 'what': return { title: 'Поговори с доктором Крейн', why: 'Тело увезли до осмотра. Она скажет, как и когда это случилось.', where: her };
    case 'scene': return { title: 'Осмотри место преступления', why: 'Что здесь важно, решаешь ты. Закончишь — вызови криминалистов по рации: они заберут улики и тело.', where: scene };
    case 'rooms': return { title: 'Осмотри дом, где убили', why: 'Закончишь — вызови криминалистов по рации.', where: { text: ui.trace.address, route: 'flat' } };
    // The means he has, all of them, and not which to take.
    case 'solve': return { title: ui.ruling.quiet ? 'Выясни, что случилось' : 'Выясни, кто это сделал', why: 'С чего начать, решаешь ты. Люди говорят сами, записи с камер дают по рации, образцы сравнивает лаборатория, обыск разрешает прокурор. Сопоставить найденное можно на доске.', tab: { text: 'доска', to: 'wall' } };
    case 'buyer': { const q = ui.missing.buyer!; return { title: `Поговори со скупщиком: ${q.name}`, why: 'Вещи нашлись у него.', where: homeOf(q.id) }; }
    case 'mum': {
      const p = about && ui.h.city.people[Number(about)], w = p && ui.silence.waits.find((x) => x.p === p);
      if (!p || !w) return { title: 'Разговори тех, кто видел стрелка', why: 'При своих они молчат. Спроси по одному.' };
      const title = `Поговори наедине: ${p.name}`;
      return w.at === 'guard' ? { title, why: 'У двери патрульный, теперь не так страшно. Спроси ещё раз.', where: homeOf(p.id) }
        : { title, why: `${cap(he(p, 'он', 'она'))} ждёт в Отделе. Своих рядом нет.`, where: { text: 'допросная в Отделе', route: 'ask' } };
    }
    case 'ruling': return { title: 'Реши, что это было', why: 'Сверь записи между собой. Потом вызови Харриса по рации: самоубийство или убийство.' };
    case 'again': return { title: 'Проверь своё решение', why: `Чужих следов не нашли. Если ${he(k.victim, 'он всё-таки сам', 'она всё-таки сама')}, вызови Харриса по рации.` };
    case 'lab': return { title: 'Поговори с Майлзом Картером', why: 'Он исследовал улики и покажет, что нашёл.', where: { text: her.text, route: 'lab' } };
    case 'autopsy': return { title: 'Поговори с доктором Крейн', why: 'Вскрытие закончено. Точное время она назовёт только лично.', where: her };
    case 'trial': { const t = ui.ending.trial; return { title: t ? `Суд ${ui.ending.day(t.at)} в ${hhmm(t.at)}` : 'Приговор', why: 'Приходить не обязательно: приговор сообщат.', where: { text: ui.courthouse.address, route: 'hall' } }; }
    case 'ask': return { title: `Допроси ${he(ui.arrested!, 'задержанного', 'задержанную')}`, why: 'Отведи из камеры в допросную.', where: { text: ui.police.address, route: ui.ending.whereIs(ui.arrested!) === 'в допросной' ? 'ask' : 'cell' } };
    case 'court': return { title: 'Передай дело прокурору', why: bodiless(ui.k) ? `Торн задаст четыре вопроса: зачем, был ли там, чем докажешь и откуда видно, что ${he(ui.k.victim, 'он мёртв', 'она мертва')}. Слабых ответов он не примет.` : 'Торн задаст три вопроса: зачем, был ли там и чем докажешь. Он сразу скажет, устоит ли дело.', where: { text: ui.courthouse.name, route: 'pros' } };
    default: return taking(ui);
  }
}

/** What is asked of one who was missing, and nowhere else (hunt.ts too). */
const LOST = new Set(['asker', 'find', 'tell', 'ruling', 'what', 'crew', 'paper', 'free', 'safe']);
type Where = NonNullable<Task['where']>;
function lostTask(ui: CaseUI, id: string, homeOf: (pid: number) => Where | undefined): Task {
  const { k, search: S } = ui, L = k.lost!, V = k.victim, him = he(V, 'его', 'её'), office = { text: 'Отдел, первый этаж', route: 'office' };
  switch (id) {
    case 'asker': return { title: 'Поговори с тем, кто ждёт в Отделе', why: 'Ждут внизу, у входа. Узнай, кто пропал и когда.', where: office };
    case 'find': return { title: `Узнай, где ${he(V, 'он', 'она')}`, why: 'Ключ от дома у тебя. Оператор связи и городские камеры отвечают по рации, выписку даёт банк. Если записи спорят между собой, доложи об этом Харрису.', where: { text: k.address, route: 'scene' } };
    case 'paper': return { title: 'Возьми ордер на вход', why: ui.rescue.doorKnown ? 'Торн подпишет сразу. Потом группа.' : 'Торну нужен номер квартиры. Поговори с жильцами или постучи в двери сам.', where: ui.rescue.doorKnown ? { text: ui.courthouse.name, route: 'pros' } : { text: ui.h.city.buildings[L.b.id].address, route: `b${L.b.id}` } };
    case 'free': return { title: `Освободи ${he(V, 'его', 'её')}`, why: ui.takedown.busy ? 'Группа в пути или уже у дома. Без тебя не войдут.' : `Вызови группу по рации и встреть её у дома.${ui.rescue.called ? ' Срок в шесть утра.' : ''}`, where: { text: ui.h.city.buildings[L.b.id].address, route: `b${L.b.id}` } };
    case 'safe': return { title: `Скажи, что ${he(V, 'он жив', 'она жива')}`, why: `${L.asker.name} ждёт в Отделе и ещё ничего не знает.`, where: office };
    case 'ruling': return { title: 'Доложи Харрису, что не сходится', why: 'Харрис согласился: это убийство.' };
    case 'what': return { title: 'Осмотри тело', why: 'Патрульный ждёт рядом.', where: { text: ui.hunt.name, route: 'body' } };
    case 'crew': return { title: 'Вызови криминалистов к телу', why: 'Они отвезут его доктору Крейн. Вызов по рации.' };
    default: return { title: `Вернись в Отдел: ${L.asker.name}`, why: `${he(V, 'Он просил', 'Она просила')} не говорить адрес. Что сказать, решать тебе.`, where: office };
  }
}

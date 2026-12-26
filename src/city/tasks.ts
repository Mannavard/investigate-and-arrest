/**
 * The open questions of the case as things to do: what, why, and where. The board's «Дело» shows the one he
 * works on as a card with a way there, the list under the case's plate (quests.ts) those he keeps in sight.
 *
 * A task says no more than the notes do: who called is named only once the patrolman has said it.
 */
import type { Clue } from './case';
import { cap, he, hhmm } from './words';
import { homeAddress } from './gen';
import type { CaseUI } from './caseui';
import type { BoardTab, Question } from './board';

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
  const scene = { text: k.address, route: 'scene' };
  const her = { text: 'лаборатория в Отделе', route: 'medic' };
  const [id, about] = q.id.split(':');
  const homeOf = (pid: number) => {
    const p = ui.h.city.people[pid];
    return p.home === null ? undefined : { text: homeAddress(ui.h.city, ui.h.city.units[p.home]), route: `p${pid}` };
  };
  switch (id) {
    case 'gus': return { title: 'Поговори с Мэллори', why: 'Он ждёт тебя у входа.', where: { text: k.address, route: 'gus' } };
    case 'what': return ui.forensics.cleared && !k.clues.find((c) => c.kind === 'body')!.seen ? { title: 'Поговори с доктором Крейн', why: 'Тело увезли до осмотра. Она видела его и скажет, как и когда это случилось.', where: her } : { title: 'Осмотри тело', why: 'Патрульный на месте. Узнай, как и когда это случилось.', where: scene };
    case 'door': return { title: 'Осмотри входную дверь', why: 'Узнай, как убийца попал внутрь.', where: scene };
    case 'motive': return { title: 'Найди, у кого был повод', why: 'Посмотри бумаги и телефон на месте преступления.', where: scene };
    case 'heard': {
      const c = k.caller;
      if (!ui.notes.some((n) => n.key === 'patrol')) return { title: 'Поговори с соседями', why: 'Узнай, что и во сколько они слышали.', where: scene };
      return { title: `Поговори с ${he(c, 'соседом', 'соседкой')}: ${c.name}`, why: he(c, 'Он вызвал полицию. Узнай, что и во сколько он слышал.', 'Она вызвала полицию. Узнай, что и во сколько она слышала.'), where: homeOf(c.id) };
    }
    case 'lab': return traces(ui, scene);
    case 'autopsy': {
      const { ready, told, waits } = ui.autopsy;
      return told === null && !waits ? { title: 'Дождись вскрытия', why: `Доктор Крейн закончит к ${ui.clock(ready!)}. Пока поговори с соседями.` }
        : { title: 'Поговори с доктором Крейн', why: 'Вскрытие закончено. Точное время она назовёт только лично.', where: her };
    }
    case 'look': return { title: 'Узнай, как выглядит убийца', why: 'Расспроси соседей, посмотри камеры и отметь приметы.', tab: { text: 'приметы', to: 'people' } };
    case 'where': {
      const p = ui.h.city.people[Number(about)];
      return { title: `Проверь, где в это время ${he(p, 'был', 'была')} ${p.name}`, why: ui.autopsy.alibi(p).stale ? `Время уточнилось: между ${hhmm(ui.win[0])} и ${hhmm(ui.win[1])}. Прежние слова его не покрывают, спроси заново.` : 'Спроси и сверь с камерами. На слово не верь.', where: homeOf(p.id) };
    }
    case 'proof': return proof(ui, homeOf);
    case 'trial': { const t = ui.ending.trial; return { title: t ? `Суд ${ui.ending.day(t.at)} в ${hhmm(t.at)}` : 'Приговор', why: 'Приходить не обязательно: приговор сообщат.', where: { text: ui.courthouse.address, route: 'hall' } }; }
    case 'ask': return { title: `Допроси ${he(ui.arrested!, 'задержанного', 'задержанную')}`, why: 'Отведи из камеры в допросную. Сначала дай высказаться, потом показывай улики.', where: { text: ui.police.address, route: ui.ending.whereIs(ui.arrested!) === 'в допросной' ? 'ask' : 'cell' } };
    case 'court': return { title: 'Передай дело прокурору', why: 'Торн задаст три вопроса: зачем, был ли там и чем докажешь. Он сразу скажет, устоит ли дело.', where: { text: ui.courthouse.name, route: 'pros' } };
    case 'who': return taking(ui) ?? decide;
    default: return decide;
  }
}

/** What a quest that is done is called: the last thing it asked for. */
export function doneTitle(ui: CaseUI, q: Question): string {
  const id = q.id.split(':')[0];
  return id === 'lab' ? 'Вызови криминалистов' : id === 'proof' ? 'Добудь улику для суда' : taskOf(ui, q).title;
}

type Where = NonNullable<Task['where']>;
const waiting = (ui: CaseUI, list: Clue[]): Task => {
  const at = list.map((c) => ui.labReady(c)).filter(Boolean).sort((a, b) => a! - b!)[0];
  return { title: 'Дождись лаборатории', why: at ? `Ответ будет к ${ui.clock(at)}. Пока займись другим.` : 'Ответ скоро будет. Пока займись другим.' };
};

/** What was left at the scene: nobody called for it, the technicians on their way or at work, or at the lab. */
function traces(ui: CaseUI, scene: Where): Task {
  const F = ui.forensics;
  if (F.sceneDue) return { title: 'Вызови криминалистов', why: 'Осмотри, что считаешь нужным, и зови по рации. Улики они заберут в лабораторию, тело в Отдел.' };
  if (F.atScene) return { title: 'Дай криминалистам поработать', why: F.atScene === 'drive' ? 'Фургон в пути. Пока займись другим.' : 'Они на месте: снимают, собирают, пакуют. Ждать их не обязательно.', where: scene };
  return waiting(ui, ui.k.clues.filter((c) => c.takeable));
}

/** What will stand in court: a sample, or the things out of his home by a warrant. */
function proof(ui: CaseUI, homeOf: (pid: number) => Where | undefined): Task {
  const own = ui.k.clues.filter((c) => c.kind === 'sample' || c.kind === 'coat' || c.kind === 'shoes');
  if (ui.forensics.waiting.length) return { title: 'Вызови криминалистов за образцами', why: 'Образцы опечатаны и ждут там, где взяты. Их сравнят со следами с места.' };
  if (own.some((c) => !c.sent)) return { title: 'Дождись лаборатории', why: 'Образцы уже везут. Пока займись другим.' };
  const out = own.filter((c) => ui.labReady(c));
  if (out.length) return waiting(ui, out);
  const open = [...ui.warrants].find((id) => !ui.searched.has(id));
  if (open !== undefined) return { title: `Обыщи дом: ${ui.h.city.people[open].name}`, why: 'Ордер подписан. Ищи одежду и обувь.', where: homeOf(open) };
  return { title: 'Добудь улику для суда', why: 'Попроси у подозреваемого образец ДНК. Откажется — проси у прокурора ордер.', tab: { text: 'подозреваемые', to: 'people' } };
}

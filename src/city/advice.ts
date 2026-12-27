/**
 * What Gus says when he is asked for help: three steps on what the case is stuck at now — which way to think, what
 * has not been looked into, where to go and what to do there. He knows only what the detective does: he goes by
 * the notes, never by who did it, and never says whether a suspicion is right. The table: docs/mentor-hints.md.
 */
import { currentQ, questions } from './board';
import { camBy } from './cams';
import type { CaseUI } from './caseui';
import { homeAddress } from './gen';
import { he, hhmm } from './words';

/** `id`: what he is stuck at; asked again of the same, the talk goes on from where it stopped. `way`: CaseUI.toggleWay's label. */
export interface Advice { id: string; steps: string[]; way?: string }

export function adviceOf(ui: CaseUI): Advice {
  const { k, forensics: F } = ui, people = ui.h.city.people;
  const cur = currentQ(ui), [q, about] = (cur?.id ?? '').split(':');
  const homeOf = (id: number) => { const h = people[id].home; return h === null ? null : homeAddress(ui.h.city, ui.h.city.units[h]); };
  const at = (id: number) => { const h = homeOf(id); return h ? `${people[id].name}, ${h}` : people[id].name; };
  const night = `с ${hhmm(ui.win[0])} до ${hhmm(ui.win[1])}`;
  const wait = (t: number | null): Advice => ({ id: 'wait', steps: [`Образец в лаборатории, напарник, наука думает.${t ? ` Обещали позвонить к ${hhmm(t)}.` : ''} Не сиди у телефона: поговори с теми, кого ещё не спрашивал.`] });
  const ready = (list: typeof k.clues) => list.map((c) => ui.labReady(c)).filter((t): t is number => t !== null).sort((a, b) => a - b)[0] ?? null;

  const patrol: Advice = { id: 'patrol', way: 'scene', steps: [
    'Ты там не первый, напарник. Кое-кто заждался и мечтает, чтобы его спросили.',
    'Патрульный. Он принял вызов и всё видел до тебя: кто звонил, во сколько, что было внутри.',
    `${k.address}. Подойди к патрульному и дай ему выговориться. Блокнот держи наготове.`] };
  const body: Advice = { id: 'body', way: 'scene', steps: [
    'Начни с того, кто уже никуда не торопится. Остальное подождёт.',
    'Я про тело. Пока не знаешь, как и во сколько, спрашивать людей не о чем. Разве что про погоду.',
    `${k.address}. Осмотри тело и прикинь, давно ли. От этого и пляши.`] };
  /** On to a sample, a search, the lab: what will stand in court. */
  const proof = (): Advice | null => {
    const own = k.clues.filter((c) => c.kind === 'sample' || c.kind === 'coat' || c.kind === 'shoes' || c.kind === 'gun' || c.kind === 'blade');
    if (F.waiting.length) return { id: 'proof:held', steps: [
      'Ты ничего не забыл, напарник? Я серьёзно.',
      'Образец взят и опечатан, а сравнивают его в лаборатории. Сам он не дойдёт, я проверял.',
      'Возьми рацию и отправь за ним криминалистов. Пусть сверят со следами с места.'] };
    if (own.some((c) => !c.sent)) return wait(null);
    const out = own.filter((c) => ui.labReady(c) !== null);
    if (out.length) return wait(ready(out));
    const open = [...ui.warrants].find((id) => !ui.searched.has(id));
    if (open !== undefined) return { id: `search:${open}`, way: `p${open}`, steps: [
      'Бумага подписана. Чего ждём, хорошей погоды?',
      'Вещи выбрасывают не сразу: жалко. Но выбрасывают, так что я бы не тянул.',
      `${at(open)}. Обыщи жильё, опечатай одежду и обувь, а везут пусть криминалисты.`] };
    const no = [...ui.refused].find((id) => !ui.warrants.has(id) && !own.some((c) => c.pid === id));
    if (no !== undefined) return { id: `refused:${no}`, way: 'pros', steps: [
      'Тебе сказали «нет». Это тоже ответ. Но на стену его не повесишь.',
      'Не даёт по-хорошему — есть закон. Только Торну мало твоих честных глаз, ему подавай две причины.',
      `Иди к Торну и проси обыск: ${people[no].name}. Мотив, был рядом в то время, отказ от образца. Любые два.`] };
    const tried = own.filter((c) => c.sent && c.pid !== undefined).map((c) => c.pid!);
    // Only those a note has given a reason, as he has read it himself.
    const reasons = [...new Set(ui.notes.flatMap((n) => n.tags.filter((t) => t.cat === 'motive').map((t) => t.about)))].filter((id) => id !== k.victim.id && !tried.includes(id));
    if (reasons.length) {
      const [p] = reasons, more = tried.length > 0;
      return { id: `sample:${tried.length}`, way: `p${p}`, steps: [
        more ? 'Мимо? Не кисни. Минус один — тоже арифметика.' : 'Подходит — ещё не значит виновен. Мне вот каждый второй смокинг подходит, а толку.',
        more ? 'Кто ещё остался и что о нём не проверено? Со следами сравнили не всех.' : 'Разговорами тут не возьмёшь. Нужно то, что не умеет врать, и сдают это добровольно. Или не сдают.',
        `Попроси образец ДНК у каждого, у кого был повод, и пусть его сверят со следами. Начать можно отсюда: ${at(p)}.`] };
    }
    if (tried.length) return { id: 'nobody', steps: [
      'А может, ты копаешь не там? Я так однажды полдачи перекопал, а труба была у соседа.',
      'Ты перебираешь тех, кто знал жертву. А дверь открывают не только знакомым.',
      `Забудь пока про мотивы. Возьми записи камер ${night} и смотри, кто проходит под твои приметы.`] };
    return null;
  };
  const last: Advice = { id: 'last', steps: [
    'Перечитай всё с начала. Так, будто записи вёл болван, а ты его проверяешь.',
    'Ищи, где чьи-то слова не сходятся со временем. Там и трещина.',
    `Положи рядом три вещи: время смерти, ${night}, слова каждого и записи камер. Кто-то врёт.`] };

  switch (q) {
    case 'patrol': return patrol;
    case 'what': if (F.cleared) return { id: 'body:gone', way: 'medic', steps: [
      'Тело-то уехало. А с ним и та, кто его видела.',
      'Крейн. Она всё запишет: как, чем и во сколько. Но по рации не скажет, она у нас старой школы.',
      'Отдел, третий этаж, лаборатория. Поговори с доктором Крейн.'] };
      return body;
    case 'name': return { id: 'name', way: 'scene', steps: [
      'Пока у тебя не жертва, а тело без имени. Невежливо как-то.',
      'Без имени не спросишь, кто желал зла. А имя человек держит при себе или на столе.',
      `${k.address}. Поищи кошелёк и загляни в компьютер. Не выйдет — спроси соседей.`] };
    case 'weapon': return { id: 'weapon', way: 'scene', steps: [
      'Человек умер не сам. Не хочешь узнать, кто ему помог? Я пока про предмет.',
      'То, чем это сделали, часто бросают там же. А если унесли, что-то от него всё равно остаётся.',
      `${k.address}. Осмотри само тело и то, что лежит на полу рядом.`] };
    case 'guest': return { id: 'guest', way: 'scene', steps: [
      'Гость ушёл, а что-то от него осталось. Так всегда бывает, спроси мою бывшую.',
      'Он либо сидел за столом, либо топтался у порога. И там, и там пачкают.',
      `${k.address}. Осмотри посуду на столе и у мойки, и пол у входной двери.`] };
    case 'prints': return { id: 'prints', way: 'scene', steps: [
      'Глазами ты всё посмотрел. А есть вещи, которых глазом не видно.',
      'Пальчики, напарник. Люди хватаются за всё подряд, особенно когда нервничают.',
      `${k.address}. Осмотри входную дверь вблизи, включи сканер и подержи его над следом. Потом так же мебель у тела.`] };
    case 'door': return { id: 'door', way: 'scene', steps: [
      'Покойник в доме есть, а гостя нет. Как он туда попал, не думал?',
      'Да про дверь я, напарник. Одни ломают, у других ключ, третьи звонят, как приличные люди. И каждый оставляет замок по-своему.',
      `Ладно, говорю медленно, как прокурору. ${k.address}, входная дверь. Осмотри замок. Близко, носом.`] };
    case 'motive': return { id: 'motive', way: 'scene', steps: [
      `Как ${he(k.victim, 'он умер', 'она умерла')}, ты знаешь. А ${he(k.victim, 'жил', 'жила')} как?`,
      'Ссорятся из-за денег, работы и любви. И почти всегда кто-нибудь об этом пишет. Люди удивительно неосторожны с бумагой.',
      `${k.address}. Перебери бумаги, телефон и компьютер. Все ящики, а не только верхний.`] };
    case 'crew': return { id: 'crew', steps: [
      'Там всё так и лежит? Подумай, кого не хватает на этой вечеринке. Я подожду.',
      'Гость трогал вещи, а глазами с них много не возьмёшь. Пусть посмотрят те, у кого есть микроскоп и нет личной жизни.',
      `Вызывай по рации криминалистов на ${k.address}. Улики они увезут сами, тело тоже. А ты пока к соседям.`] };
    case 'heard': {
      if (!ui.notes.some((n) => n.key === 'patrol')) return patrol;
      const c = k.caller;
      return { id: 'heard', way: `p${c.id}`, steps: [
        'Тихих убийств почти не бывает. Кому-то за стенкой точно не спалось.',
        'Нас же кто-то вызвал. Не из любви к полиции: значит, что-то слышал.',
        `${at(c.id)}. Спроси, что было слышно, а главное, во сколько.`] };
    }
    case 'cams': { const c = camBy(ui.h.city, k.b); return { id: 'cams', way: 'cam', steps: [
      'Есть свидетель, который не спит, не пьёт и не врёт. Догадался?',
      'Камеры, напарник. Висят на стенах и пишут улицу всю ночь.',
      `${c ? `Ближайшая здесь: ${c.name}. ` : ''}Подойди к входной двери этого дома и забери запись ${night}.`] }; }
    case 'lab': return { id: 'lab', way: 'lab', steps: [
      'Один молодой человек сидит с твоими чашками и скучает. Ну, или с чем ты там ему прислал.',
      'Картер закончил с уликами. По рации он тоже может, но тогда не увидит твоё лицо.',
      'Отдел, третий этаж, лаборатория. Поговори с Картером.'] };
    case 'autopsy': return { id: 'autopsy', way: 'medic', steps: [
      'Одна дама тебя заждалась. Не в том смысле, не радуйся.',
      'Время смерти у тебя пока на глаз. А за час по этому городу можно трижды сходить туда и обратно. Крейн уже знает точнее.',
      'Отдел, третий этаж, лаборатория. Крейн назовёт точное время, а ты приложи его к каждому алиби.'] };
    case 'look': return { id: 'look', steps: [
      'Наш гость пришёл и ушёл. По улице, не по воздуху.',
      'А на улице прохожие и камеры. Рост, одежда, что на голове: кто-нибудь да запомнил.',
      `Обойди соседей и спроси, кого они видели. Потом сверь с записями камер, ${night}. Две приметы — уже портрет.`] };
    case 'where': {
      const p = people[Number(about)];
      return { id: `where:${about}`, way: `p${about}`, steps: [
        'Повод ты нашёл. Поздравляю, повод есть у половины города.',
        'Кое-кто с поводом ещё не рассказал, где был тем вечером. Мне было бы любопытно.',
        `${at(p.id)}. Спроси, где ${he(p, 'он был', 'она была')} ${night} и кто это подтвердит. И сверь с камерами.`] };
    }
    case 'who':
      if (ui.takedown.ripe.length && !ui.takedown.busy) return { id: 'take', steps: [
        'Бумаг у тебя на наручники хватает. Вопрос, что у человека в кармане.',
        'Прочти, что о нём есть в базе, и спроси тех, кто живёт рядом. Одно совпадение — случайность, два — пистолет.',
        'Открой карточку, посчитай признаки. Один или ни одного — зови патруль. Два и больше — SWAT, и сам не геройствуй.'] };
      return proof() ?? last;
    case 'proof': return proof() ?? last;
    case 'ask': return { id: 'ask', way: 'cell', steps: [
      'Задержать — полдела. Поговорить-то не хочешь?',
      'Дай наврать до конца, не перебивай. Карты на стол — потом.',
      'Отдел, камеры. Веди в допросную и спрашивай. Сначала слушай, улики показывай после.'] };
    case 'court': return { id: 'court', way: 'pros', steps: [
      'Теперь убеди того, кто нашего красавца в глаза не видел.',
      'Торн спросит три вещи: зачем, мог ли и чем докажешь. На каждую по одной записи, и чтобы речь шла именно о нём.',
      'Иди к Торну и ответь на его три вопроса. Слабое он вернёт, и ты ничего не потеряешь, кроме настроения.'] };
    default: {
      // Everything asked is answered, or he went for a later question: the first one still open.
      const open = questions(ui).find((x) => x.a === null);
      return open || cur ? last : { ...last, id: 'done' };
    }
  }
}

/**
 * Looking for one who is missing (lost.ts): what each has to say of him, what the operator knows, how he is found and what
 * the detective does about it. Everybody is asked the same: when he saw him last, and why he might have gone. His friend
 * says he has not seen him, till he is shown that somebody has: the camera by his door, or a neighbour on the stairs. Then
 * he opens. The missing one asks to tell nobody where he is, and what to tell the one who waits is for the detective to say:
 * the address, or only that he is alive. Neither is the right one, and nothing tells the detective so; the city's record keeps it.
 *
 * Draft wording.
 */
import type { Answer, CaseUI, Host } from './caseui';
import { learnField } from './dossier';
import { homeAddress, type Person } from './gen';
import { quarter } from './lastday';
import { AGAIN } from './hunt';
import { MESSAGE, whyHeard, whySays } from './lost';
import { callSays, silentSays } from './rescue';
import { nameIn, placeIn } from './speech';
import { cap, he, hhmm } from './words';
import { world } from './world';

export type Told = 'address' | 'alive';
export interface SearchSave { key: boolean; found: boolean; done?: { told: Told; at: number; from: number; up: boolean } }
type Ask = { key: string; text: string; short?: string; ask: () => Answer };

const just = (text: string, link?: Answer['link']): Answer => ({ text, tags: [], ...(link && { link }) });
const about = (t: number) => hhmm(quarter(t));

export class Search {
  /** The spare key is his; he has seen him with his own eyes. */
  key = false;
  found = false;
  done: NonNullable<SearchSave['done']> | null = null;
  constructor(private ui: CaseUI, private h: Host) {}

  get on() { return !!this.ui.k.lost; }
  private get L() { return this.ui.k.lost!; }
  private get V() { return this.ui.k.victim; }
  has(start: string) { return this.ui.notes.some((n) => n.key.startsWith(start)); }
  /** Whoever waits at the station has told what it is about. */
  get begun() { return this.has(`talk:${this.L.asker.id}:lost:`); }
  /** What this one answered to a question, if it was asked. */
  said(p: Person, key: string) { return this.ui.notes.find((n) => n.key.startsWith(`talk:${p.id}:${key}:`)) ?? null; }

  // ---- where the trail ends ----

  /** He is on a recording, going in at that door, and it is in the notes. */
  get filmed() { const s = this.ui.tapes.subOf(this.V); return !!s && s.state === 'note' && s.home === this.L.b.id; }
  /** Somebody saw him come to that very door. */
  private get met() { return this.L.saw.some((id) => this.has(`talk:${id}:seen:`) || this.has(`talk:${id}:here:`)); }
  /** The house is known. */
  get traced() { return this.filmed || this.met; }
  /** Whom to ask there: known by name only from a neighbour. */
  get flatKnown() { return this.met; }

  // ---- what is asked ----

  /** Whom he sees in the doorway or across a table. */
  hello(p: Person): string | null {
    if (!this.on || this.ui.closed) return null;
    const { V, L } = this;
    if (p === V && L.held) return this.ui.rescue.byHand();
    if (p === V) { this.find(); return `Вы из полиции. ${cap(L.asker.name.split(' ')[0])} ${he(L.asker, 'заявил', 'заявила')}, да? Я так и ${he(V, 'думал', 'думала')}.`; }
    if (p !== L.asker) return null;
    return this.ui.hunt.on ? this.said(p, 'news') ? 'Вы нашли, кто это сделал?' : 'У вас такое лицо… Говорите сразу.' : this.ui.rescue.wantsTalk ? 'Хорошо, что вы вернулись. Закройте дверь.' : this.found ? 'Вы что-то узнали? По лицу вижу, узнали.' : this.begun ? 'Есть новости?' : `Вы детектив? Мне сказали ждать вас. Я по поводу ${nameIn(V, 'gen')}.`;
  }

  /** Whoever answers is among the people of the case, though he gave his name in an earlier one. */
  asks(p: Person): Ask[] { return this.list(p).map((q) => ({ ...q, ask: () => { this.ui.meet(p); return q.ask(); } })); }
  private list(p: Person): Ask[] {
    const { V, L, ui } = this, him = he(V, 'его', 'её'), a = he(p, '', 'а');
    if (p === V && L.held) return [
      { key: 'how', text: 'Как вы там оказались?', ask: () => just(`${he(L.host, 'Подошёл', 'Подошла')} у подъезда. Сказал${he(L.host, '', 'а')}: пойдём за деньгами. В кармане что-то держал${he(L.host, '', 'а')}, я не ${he(V, 'стал', 'стала')} проверять что. Телефон ${he(L.host, 'забрал и выключил', 'забрала и выключила')} по дороге.`) },
      { key: 'ok', text: 'Вы целы?', ask: () => just(`Руки ноют, и согреться не могу. А так цел${he(V, '', 'а')}. Я в стену бил${he(V, '', 'а')} ногами, когда слышал${he(V, '', 'а')} шаги. Думал${he(V, '', 'а')}, никто не поймёт.`) },
      { key: 'court', text: 'Повторите это в суде?', ask: () => just(`Да. Хоть завтра. ${he(V, 'Я два дня придумывал', 'Я два дня придумывала')}, что скажу.`) },
    ];
    if (p === V) return [
      { key: 'left', text: 'Почему вы ушли?', ask: () => just(whySays(this.h.city, ui.k)) },
      { key: 'plan', text: 'Вас ищут. Почему никому не сказали?', ask: () => just(`Скажешь одному, через час знают все. Телефон я ${he(V, 'выключил', 'выключила')} ${he(V, 'сам', 'сама')}, ещё на улице. Деньги ${he(V, 'снял', 'сняла')}, чтобы картой не платить.`) },
      { key: 'plea', text: `${L.asker.name} ждёт в Отделе. Что передать?`, ask: () => just(`Не говорите, где я. ${he(L.asker, 'Он', 'Она')} не со зла, но проговорится. Мне нужна неделя. Прошу вас.`) },
    ];
    if (p === L.asker) return this.asker();
    if (!this.begun) return [];
    const out: Ask[] = [{ key: 'seen', text: `${V.name} не отвечает двое суток, вот снимок. Когда вы видели ${him} в последний раз?`, short: `Вот снимок. Когда вы видели ${him} в последний раз?`, ask: () => this.seen(p) }];
    if (V.links.some((l) => l.to === p.id) || p === L.work?.mate) out.push({ key: 'why', text: `Почему ${he(V, 'он мог', 'она могла')} уйти?`, ask: () => just(this.guess(p)) });
    // Of everybody in that house alike: it is the detective who does not know yet whose door it was.
    if (this.traced && p.home !== null && this.h.city.units[p.home].b === L.b.id) out.push({
      key: 'here', text: `Позавчера в ${this.filmed ? hhmm(L.there) : about(L.there)} ${he(V, 'он вошёл', 'она вошла')} в этот дом. К кому?`, ask: () => this.whose(p),
    });
    if (p.job || p.status) out.push({ key: 'job', text: 'Чем вы занимаетесь?', ask: () => ({ ...just(p.job ? `Я ${p.job.title}, работаю ${placeIn(p.job.where, 'where')}.` : `${cap(p.status)}. Дома сижу.`), self: { work: p.job ? `${cap(p.job.title)}, ${p.job.where}.` : `${cap(p.status)}.` } }) });
    if (p === L.about) out.push({ key: 'row', text: `Что у вас с ${nameIn(V, 'ins')}?`, ask: () => just(L.why === 'debt' ? `${he(V, 'Он мне должен', 'Она мне должна')}. Сказал${a}, приду в пятницу. Приду, постою, уйду. Что я, бить ${him} буду?` : `Поругались. Записку написал${a}, было. Больше ничего.`) });
    return out;
  }

  private asker(): Ask[] {
    const { V, L, ui } = this, p = L.asker, a = he(p, '', 'а'), him = he(V, 'ему', 'ей'), out: Ask[] = [];
    if (!this.begun) return [{
      key: 'lost', text: 'Что случилось?', ask: () => {
        ui.identify(false, p);
        this.take();
        return just(`${V.name}, ${he(V, 'мой', 'моя')} ${L.bond}. Позавчера в ${hhmm(L.phoned)} мы говорили по телефону. Голос обычный. С тех пор телефон выключен, дверь не открывают. Вот снимок. И запасной ключ: ${he(V, 'он сам', 'она сама')} мне дал${he(V, '', 'а')}, поливать цветы. ${he(p, 'Войти один я не смог', 'Войти одна я не смогла')}.`, { a: p, b: V, kind: L.bond });
      },
    }];
    if (ui.hunt.on) out.push({ key: ui.hunt.found ? 'news:body' : 'news', text: ui.hunt.found ? `Мы нашли ${nameIn(V, 'acc')}. ${he(V, 'Он мёртв', 'Она мертва')}. Мне жаль.` : `Мы думаем, что ${he(V, 'его', 'её')} убили. Мне жаль.`, ask: () => just(ui.hunt.found ? `Я ${he(p, 'понял', 'поняла')} ещё вчера. Просто надеял${he(p, 'ся', 'ась')}… Можно мне ${he(V, 'его', 'её')} увидеть? Нет. Лучше не надо.` : `Думаете? Значит, не нашли? Тогда я ещё подожду. Можно, я подожду здесь?`) });
    if (this.ui.rescue.saved !== null) {
      out.push({ key: 'safe', text: `${he(V, 'Он жив', 'Она жива')}. Мы ${he(V, 'его', 'её')} нашли.`, ask: () => just(`${he(V, 'Жив', 'Жива')}?.. Подождите. Скажите ещё раз. Я сейчас сяду. Спасибо. Спасибо вам. Можно мне к ${he(V, 'нему', 'ней')}?`) });
      return out;
    }
    if (this.found && !this.done) out.push({ key: 'tell', text: `Мы нашли ${nameIn(V, 'acc')}.`, ask: () => ({ ...just(`Где ${he(V, 'он', 'она')}? ${he(V, 'Живой', 'Живая')}?`) }) });
    if (this.found && !this.done && this.said(p, 'tell')) {
      out.length = 0;
      out.push({ key: 'say:address', text: `${he(V, 'Он жив', 'Она жива')}. ${cap(homeAddress(this.h.city, L.unit))}, у ${nameIn(L.host, 'gen')}.`, ask: () => { this.close('address'); return { ...just(`У ${nameIn(L.host, 'gen')}?.. И трубку выключил${he(V, '', 'а')}. Ладно. Спасибо вам. Я прямо сейчас туда.`), end: true }; } });
      out.push({ key: 'say:alive', text: `${he(V, 'Он жив', 'Она жива')} и ${he(V, 'здоров', 'здорова')}. Где, просил${he(V, '', 'а')} не говорить.`, ask: () => { this.close('alive'); return { ...just(`${he(V, 'Жив', 'Жива')}… Не говорить? Мне? Я двое суток не ${he(p, 'спал', 'спала')}. Ну, хорошо. Передайте, что цветы я полью.`), end: true }; } });
      return out;
    }
    out.push({ key: 'msg', text: `${he(V, 'Он вам', 'Она вам')} что-нибудь ${he(V, 'писал', 'писала')} после того разговора?`, ask: () => just(L.sent ? `Одно сообщение, в ${hhmm(L.sent)}: ${MESSAGE(V)} И больше ничего. ${he(V, 'Он', 'Она')} мне так сухо никогда не ${he(V, 'писал', 'писала')}. Я ${he(p, 'перезвонил', 'перезвонила')} сразу, а телефон уже выключен.` : 'Нет. Ни слова.') });
    // Looked at only if it is asked for; the first answer is the same whatever it was.
    const at = hhmm(L.rang.t);
    if (!this.ui.hunt.on) {
      if (this.ui.rescue.wantsTalk) out.unshift({ key: 'called', text: 'Вы хотели что-то рассказать?', ask: () => just(callSays(V, L.host, p, L.sum * 10)) });
      else if (!this.said(p, 'call')) out.push({ key: 'call', text: 'Дайте посмотреть ваш телефон.', ask: () => just(`Вот. Это всё я ${him} ${he(p, 'звонил', 'звонила')}, гудков нет. А это вчера, в ${at}, ${L.rang.min} мин. Номер закрыт.`) });
      else if (!this.said(p, 'rang')) out.push({ key: 'rang', text: `Кто звонил вчера в ${at}?`, ask: () => just('Никто. Ошиблись номером.') });
      else out.push({ key: 'called', text: `Ошибались ${L.rang.min} минуты? Кто это был?`.replace('5 минуты', '5 минут'), ask: () => just(L.held ? callSays(V, L.host, p, L.sum * 10) : silentSays(V, p)) });
    }
    const near = this.friends();
    out.push({ key: 'friends', text: `С кем ${he(V, 'он близок', 'она близка')}?`, ask: () => ({ text: near.length ? `${near.map(({ q, kind }) => `${q.name}, ${kind}`).join('. ')}. Я ${near.length > 1 ? 'всем звонил' : 'туда звонил'}${a}, ${near.length > 1 ? 'никто' : 'там'} ${he(V, 'его', 'её')} не ${near.length > 1 ? 'видел' : 'видели'}.` : 'Да ни с кем особенно. На работе разве что.', tags: [], who: near.map((x) => x.q) }) });
    out.push({ key: 'why', text: `${he(V, 'Он мог', 'Она могла')} уехать ${he(V, 'сам', 'сама')}?`, ask: () => just(`Не сказав ни слова? Нет. Хотя… ${whyHeard(ui.k)} Может, это ничего не значит.`) });
    if (L.work) out.push({ key: 'work', text: `Где ${he(V, 'он', 'она')} работает?`, ask: () => { learnField(world(), V.id, 'work', { text: `${cap(V.job!.title)}, ${V.job!.where}.`, src: `со слов: ${p.name}`, n: ui.k.n }); return { text: `${cap(V.job!.title)}, ${V.job!.where}. Там ${he(V, 'его', 'её')} тоже ждут. ${L.work!.mate.name} ${he(L.work!.mate, 'был', 'была')} с ${he(V, 'ним', 'ней')} на смене позавчера.`, tags: [], who: [L.work!.mate] }; } });
    out.push({ key: 'habit', text: `У ${he(V, 'него', 'неё')} есть машина или дом за городом?`, ask: () => just(`Нет. И ехать ${him} особенно некуда. ${he(V, 'Он', 'Она')} и в отпуск никуда не ездил${he(V, '', 'а')}.`) });
    return out;
  }
  /** Those he is close to, as the one who asks knows them: the host is one of them, in no place of his own. */
  private friends() {
    const { V, L } = this, P = this.h.city.people;
    const near = V.links.map((l) => ({ q: P[l.to], kind: l.kind })).filter(({ q, kind }) => q.resident && !q.gone && q.home !== null && q !== L.asker && (q === L.host || q !== L.about) && q.home !== V.home && ((q === L.host && !L.dead && !L.held) || !/долж|кредитор|ссор|враг/.test(kind)));
    const some = near.filter(({ q }) => q !== L.host).slice(0, 2), host = near.find(({ q }) => q === L.host);
    return [...some, ...(host ? [host] : [])].sort((x, y) => x.q.name.localeCompare(y.q.name));
  }

  /** When he saw him last: what there is of it in the evening before last, and nothing more. */
  private seen(p: Person): Answer {
    const { V, L } = this, a = he(p, '', 'а'), him = he(V, 'его', 'её'), gone = he(V, 'он', 'она');
    if (L.saw.includes(p.id) && L.held) return just(`Позавчера, на нашей лестнице, около ${about(L.there)}. ${he(V, 'Шёл', 'Шла')} не ${he(V, 'один', 'одна')}, рядом ${he(L.host, 'мужчина', 'женщина')}, ${L.host.coatName}. Вошли в ${L.unit.label}. Я ещё ${he(p, 'удивился', 'удивилась')}: там никто не живёт.`);
    if (p === L.host) return just(`Давно. Недели две назад, наверное. А что, ${gone} не дома?`);
    if (p === L.work?.mate) return just(`Позавчера, на работе. ${he(V, 'Отработал', 'Отработала')} до ${about(L.work.b)}, как обычно, и ${he(V, 'ушёл', 'ушла')}. С тех пор ${he(V, 'его', 'её')} тут не было.`);
    if (L.saw.includes(p.id)) return { text: `Позавчера, на нашей лестнице, около ${about(L.there)}. ${L.dead || L.bare ? 'Без вещей.' : 'С сумкой.'} ${he(V, 'Позвонил', 'Позвонила')} в дверь, где живёт ${L.host.name}. Больше не видел${a}.`, tags: [], who: [L.host] };
    if (L.heard.includes(p.id)) return just(`Позавчера вечером ${gone} ${he(V, 'был', 'была')} дома, у ${he(V, 'него', 'неё')} работал телевизор. Около ${about(L.go)} хлопнула дверь${L.dead && !L.held ? `. А около ${about(L.dead.in)} ${AGAIN}, минут пять ${he(V, 'он ходил', 'она ходила')} по комнатам и опять ${he(V, 'ушёл', 'ушла')}. С тех пор тихо.` : ', и всё. С тех пор тихо.'}`);
    if (p === L.about) return just(`Сам${a} ${him} ищу. Не застал${a}.`);
    const l = p.links.find((x) => x.to === V.id);
    return just(l ? /сосед/.test(l.kind) ? `На той неделе, у подъезда. Поздоровались.` : 'Дней пять назад, мельком.' : `Не знаю такого человека.`);
  }
  private guess(p: Person): string {
    const { V, L } = this, kind = V.links.find((l) => l.to === p.id)?.kind ?? '';
    if (p === L.host) return 'Понятия не имею. У меня не спрашивали.';
    if (p === L.about) return 'От меня, может. Совесть заела.';
    if (/друг|подруга|любовни|^(брат|сестра|отец|мать|сын|дочь)/.test(kind)) return whyHeard(this.ui.k);
    return `Не знаю. ${p === L.work?.mate || /коллега/.test(kind) ? 'На работе' : 'На людях'} ${he(V, 'был как все', 'была как все')}, про своё молчал${he(V, '', 'а')}.`;
  }
  private whose(p: Person): Answer {
    const { V, L } = this, a = he(p, '', 'а');
    if (L.held) return just(L.saw.includes(p.id) ? `В ${L.unit.label}, ${L.unit.floor + 1} этаж. Только там никто не живёт, давно пусто. А вечером туда опять кто-то поднимался, с пакетом. И в стену стучат.` : `Не ко мне. Я никого не видел${a}. Поспрашивайте по этажам.`);
    if (p === L.host && L.dead) return just(`Ко мне. Я ${he(p, 'думал', 'думала')}, вы про другое, вот и не ${he(p, 'сказал', 'сказала')}. ${he(V, 'Зашёл', 'Зашла')}, поговорили ${L.why === 'debt' ? 'про деньги' : 'про старое'}, и ${he(V, 'он ушёл', 'она ушла')}. Минут двадцать ${he(V, 'посидел', 'посидела')}, не больше. Куда потом, не ${he(V, 'сказал', 'сказала')}.`);
    if (p === L.host) return just(`Тише, пожалуйста. Да, ${he(V, 'он', 'она')} у меня. ${he(V, 'Просил', 'Просила')} никому не говорить, я и не говорю. ${he(V, 'Он', 'Она')} ничего не ${he(V, 'сделал', 'сделала')}. Проходите.`);
    if (L.saw.includes(p.id)) return { text: `${L.unit.kind === 'house' ? 'В соседний дом' : cap(`${L.unit.label}, ${L.unit.floor + 1} этаж`)}. Там живёт ${L.host.name}.`, tags: [], who: [L.host] };
    return just(`Не ко мне. Я никого не видел${a}. Поспрашивайте по этажам.`);
  }
  /** Whoever lives there owns that he was there, and no more (hidden.ts). */
  get denied() { return this.on && !!this.L.dead && !this.L.held && this.has(`talk:${this.L.host.id}:here:`); }
  /** The door is known, and nobody lives behind it. */
  get empty() { return this.on && !!this.L.held && (this.met || this.ui.rescue.knocked); }
  /** His friend has let the detective in. */
  get open() { return this.on && !this.L.dead && !this.L.held && this.has(`talk:${this.L.host.id}:here:`); }

  // ---- what follows from it ----

  private take() { this.key = true; this.h.giveKey?.(this.ui.k.unit.id); }
  private find() {
    if (this.found) return;
    this.found = true;
    const { V, L } = this;
    this.ui.meet(V);
    this.ui.note('scene', 'Найден'.concat(he(V, '', 'а')), `${V.name} ${he(V, 'жив', 'жива')}. ${homeAddress(this.h.city, L.unit)}, у ${nameIn(L.host, 'gen')}.`, [], 'lost:found', [L.host]);
  }
  /** The operator of his telephone, asked for over the radio. */
  get operatorDue() { return this.on && this.begun && !this.ui.closed && !this.has('lost:phone'); }
  operator(): string {
    const { V, L } = this, text = `Последний разговор в ${hhmm(L.phoned)}. В ${hhmm(L.off.t)} телефон выключили с кнопки, ${L.off.street}. Больше в сети не появлялся.`;
    this.ui.note('paper', 'Оператор связи', text, [], 'lost:phone');
    return `Оператор ответил. ${text} ${he(V, 'Сам', 'Сама')} или нет, они не знают.`;
  }

  private close(told: Told) {
    const { V, L, ui } = this;
    this.done = { told, at: this.h.now(), from: ui.foundLost(told), up: true };
    ui.note('scene', 'Решение', told === 'address' ? `${L.asker.name} знает адрес. Дело закрыто.` : `${L.asker.name} знает, что ${V.name} ${he(V, 'жив', 'жива')}. Где, я не сказал. Дело закрыто.`, [], 'lost:told');
  }

  save(): SearchSave { return { key: this.key, found: this.found, ...(this.done && { done: this.done }) }; }
  load(s: SearchSave | undefined) {
    if (!s) return;
    this.found = s.found; this.done = s.done ?? null;
    if (s.key) this.take();
  }
}

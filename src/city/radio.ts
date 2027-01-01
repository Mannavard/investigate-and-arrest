/**
 * The detective's own radio (R): who can be called now. It is of use only when there is somebody to call and a
 * reason to: till then the key does nothing and is not taught. Gus is on it when he is not at hand — sent off, or
 * left behind at the scene — and from the second case on, retired, by telephone. Through the dispatcher the
 * technicians are called (forensics.ts), the city's recordings asked for (tape/box.ts) and those who take a man in (takedown.ts); she gives the call in every case herself.
 */
import type { CaseUI } from './caseui';
import type { Choice, Dialogue, Speaker } from './dialogue';
import { Gus } from './gus';
import { cap, he, hhmm } from './words';

/** What the night has been like, a new one each time she is asked. */
const NIGHT = [
  'Двое пьяных, кот на дереве и ваш покойник. Хлопот пока больше всего с котом.',
  'Тихо. Я это сказала вслух, так что ждите.',
  'Звонили спросить, который час. Я ответила. Обслуживаем все слои населения.',
  'Кофе кончился в полночь. Вот это я понимаю, преступление.',
];

export class Radio {
  private night = 0;
  /** The set with nobody on the line. */
  private readonly idle: Speaker = { name: 'Кого вызвать?', radio: true };
  constructor(private ui: CaseUI, private dlg: Dialogue, readonly gus: Gus) {}

  /** There is someone to call, and something to call about. */
  get ready() { return !this.ui.closed && (this.gus.away || this.ui.forensics.wanted || this.ui.trace.tagDue || this.ui.takedown.wanted || this.ui.tapes.wanted || this.ui.missing.wanted || this.ui.ruling.wanted || this.ui.ruling.again || this.ui.search.operatorDue || this.ui.hunt.due || this.ui.rescue.due); }
  /** Out in his hand, at the list of whom to call. */
  get out() { return this.dlg.speaker === this.idle; }

  /** The call that begins every case. */
  opening(): string {
    const { k } = this.ui;
    if (k.lost) return `Диспетчер. Вас ждут в Отделе. ${he(k.lost.asker, 'Пришёл человек', 'Пришла женщина')}, говорит, пропал ${he(k.victim, 'знакомый', 'близкий человек')}. Выезжать пока некуда, так что просто спуститесь.`;
    const what = `Диспетчер. ${k.moved ? `Прохожий нашёл ${he(k.victim, 'мёртвого мужчину', 'мёртвую женщину')} под деревом. ${k.address}` : k.street ? `Стрельба на улице, есть убитый: ${k.address}, у входа` : k.staged ? `Соседи слышали хлопок, дверь заперта, внутри ${he(k.victim, 'мёртвый мужчина', 'мёртвая женщина')}. Похоже, ${he(k.victim, 'сам', 'сама')}. ${k.address}` : `Убийство: ${k.address}`}, звонок в ${hhmm(k.call)}. На месте патрульный.`;
    return `${what} ${k.moved ? ['Кофе советую взять с собой.', 'Говорят, тело без пальто. В такую-то погоду.', 'Вечер был слишком тихий, я так и знала.'][k.n % 3] : k.n === 1 ? 'Мэллори ждёт вас у входа. Уже два раза спросил, есть ли у вас часы.' : ['Кофе советую взять с собой.', 'Соседи не спят, так что будить никого не придётся.', 'Вечер был слишком тихий, я так и знала.'][k.n % 3]}`;
  }

  open() {
    const { gus } = this, K = this.ui.takedown, F = this.ui.forensics, n = F.waiting.length, rows: Choice[] = [
      ...(this.ui.ruling.wanted ? [{ text: this.ui.harris.name, mark: { text: this.ui.k.lost ? 'Доложить, что не сходится' : 'Доложить, что это было', cls: 'dim' as const }, run: () => this.ui.ruling.ask() }] : []),
      ...(this.ui.ruling.again ? [{ text: this.ui.harris.name, mark: { text: 'Изменить решение', cls: 'dim' as const }, run: () => this.ui.ruling.reconsider() }] : []),
      ...(F.wanted ? [{ text: 'Криминалисты', mark: { text: F.sceneDue ? 'Вызвать на место' : F.flatDue ? 'Вызвать в дом' : `Забрать улики: ${n}`, cls: 'dim' as const }, run: () => this.crew() }] : []),
      ...(this.ui.hunt.due ? [{ text: 'Патруль с собакой', mark: { text: this.ui.hunt.tried.size ? 'Прочесать другое место' : 'Прочесать рощу или парк', cls: 'dim' as const }, run: () => this.ui.hunt.ask(() => this.open()) }] : []),
      ...(this.ui.rescue.due ? [{ text: 'Группа задержания', mark: { text: 'Освободить человека', cls: 'dim' as const }, run: () => this.ui.rescue.send() }] : []),
      ...(K.wanted ? [{ text: 'Группа задержания', mark: { text: K.due ? cap(K.state) : 'Вызвать', cls: 'dim' as const }, run: () => K.whom(() => this.open()) }] : []),
      ...(this.ui.trace.tagDue ? [{ text: 'Бирка прачечной', mark: { text: 'Узнать, чья', cls: 'dim' as const }, run: () => this.sent(this.ui.trace.ask()) }] : []),
      ...(this.ui.search.operatorDue ? [{ text: 'Оператор связи', mark: { text: 'Узнать про телефон', cls: 'dim' as const }, run: () => this.sent(this.ui.search.operator()) }] : []),
      ...(this.ui.tapes.wanted ? [{ text: 'Городские камеры', mark: { text: 'Запросить записи', cls: 'dim' as const }, run: () => this.cameras() }] : []),
      ...(this.ui.missing.wanted ? [{ text: 'Список пропавшего', mark: { text: this.ui.missing.any ? 'Дополнить' : `Передать: ${this.ui.missing.list.length}`, cls: 'dim' as const }, run: () => this.sent(this.ui.missing.send()) }] : []),
      ...(gus.away ? [{ text: 'Гас Мэллори', mark: { text: gus.retired ? 'Позвонить на пенсию' : 'Спросить совета', cls: 'dim' as const }, run: () => gus.advise() }] : []),
      { text: 'Диспетчер', mark: { text: 'Уточнить вызов', cls: 'dim' }, run: () => this.dispatch('Диспетчер. Слушаю вас, детектив.') },
    ];
    this.dlg.choose(this.idle, null, rows, () => this.shut(), 'Убрать рацию');
  }
  shut() { this.dlg.close(); }

  /** The city's recordings: there at once, and on the screen as soon as she has done. */
  private cameras() {
    // Gus has his say now: once the recordings are on the screen he would have to wait till they are off it.
    const { ui } = this, { tapes } = ui, gus = ui.mentor?.brief('faces', ui.told) ?? [];
    tapes.take();
    ui.renderBoard();
    this.dlg.show([
      { who: ui.dispatcher, text: ui.k.lost ? 'Перекрёстки за позавчера, с восьми вечера до двух ночи. Ещё не стёрли, вам повезло. Отправила.' : 'Перекрёстки, с восьми вечера до вашего приезда. Отправила. Там полгорода гуляет, так что заварите чай.' },
      { who: ui.dispatcher, text: 'То, что снимают у дверей, у нас не хранится. Такие записи у хозяев домов, за ними ногами.' },
      ...gus,
    ], () => { this.dlg.close(); tapes.open(); });
  }

  /** The technicians: to the scene, or for what has been left for them. */
  private crew() {
    const F = this.ui.forensics, n = F.waiting.length, picks = () => { F.callPicks(); this.sent('Отправила. Заберут и отвезут в лабораторию.'); };
    // Two places: whichever of them they have not been to.
    if (this.ui.k.moved && F.flatDue) {
      const { trace } = this.ui, home = () => { F.callFlat(); this.sent('Фургон выезжает. Второй адрес за ночь, они уже считают сверхурочные.'); };
      if (!F.sceneDue && !n) { home(); return; }
      this.dlg.choose(this.ui.dispatcher, 'Криминалисты свободны. Куда их?', [
        ...(F.sceneDue ? [{ text: `Где нашли тело: ${this.ui.k.address}.`, run: () => this.scene() }] : []),
        { text: `В дом: ${trace.address}.`, run: home },
        ...(n ? [{ text: `Забрать улики: ${n}.`, run: picks }] : []),
      ], () => this.open(), 'Назад', {});
      return;
    }
    if (!F.sceneDue) {
      // Once they have been, the man at the door goes too.
      if (F.waiting.some((c) => c.wait?.unit !== undefined)) this.dlg.choose(this.ui.dispatcher, 'Заберут всё, что вы отметили, и пост у двери снимем. Осмотр закончен?', [{ text: 'Закончен. Пусть едут.', run: picks }, { text: 'Ещё посмотрю.', run: () => this.shut() }], () => this.open(), 'Назад', {});
      else picks();
      return;
    }
    if (!n) { this.scene(); return; }
    this.dlg.choose(this.ui.dispatcher, 'Криминалисты свободны. Куда их?', [
      { text: 'На место преступления.', run: () => this.scene() },
      { text: `Забрать улики: ${n}.`, run: picks },
      { text: 'И туда, и туда.', run: () => this.scene(() => F.callPicks()) },
    ], () => this.open(), 'Назад', {});
  }
  private scene(also: () => void = () => {}) {
    const { ui } = this, go = () => { ui.forensics.callScene(); also(); this.sent('Фургон выезжает. Снимут, упакуют, увезут. Ничего не двигайте, они обидчивые.'); };
    // The body not looked at yet: she asks once more.
    if (ui.k.clues.find((c) => c.kind === 'body')!.seen) { go(); return; }
    this.dlg.choose(ui.dispatcher, 'Уверены? Они увезут тело, а вы, как я понимаю, его ещё не смотрели.', [
      { text: 'Уверен. Пусть едут.', run: go },
      { text: 'Рано. Сначала осмотрю.', run: () => this.shut() },
    ], () => this.open(), 'Назад', {});
  }
  private sent(text: string) { this.ui.renderBoard(); this.dlg.show([{ who: this.ui.dispatcher, text }]); }

  private dispatch(line: string) {
    const { k } = this.ui, who: Speaker = this.ui.dispatcher;
    this.dlg.choose(who, line, [
      { text: 'Повторите вызов.', run: () => this.dispatch(k.lost ? `Вас ждёт ${k.lost.asker.name}, внизу у входа. Пришл${he(k.lost.asker, 'и', 'и')} в ${hhmm(k.call)}.`.replace('Пришли', he(k.lost.asker, 'Пришёл', 'Пришла')) : `${k.address}, звонок в ${hhmm(k.call)}. Адрес с тех пор не переехал.`) },
      { text: 'Как ночь?', run: () => this.dispatch(NIGHT[this.night++ % NIGHT.length]) },
    ], () => this.open(), 'Назад', {});
  }
}

/**
 * The detective's own radio (R): who can be called now. It is of use only when there is somebody to call and a
 * reason to: till then the key does nothing and is not taught. Gus is on it when he is not at hand — sent off, or
 * left behind at the scene — and from the second case on, retired, by telephone. The dispatcher gives the call in
 * every case herself.
 */
import type { CaseUI } from './caseui';
import type { Choice, Dialogue, Speaker } from './dialogue';
import { Gus } from './gus';
import { hhmm } from './words';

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
  get ready() { return !this.ui.closed && this.gus.away; }
  /** Out in his hand, at the list of whom to call. */
  get out() { return this.dlg.speaker === this.idle; }

  /** The call that begins every case. */
  opening(): string {
    const { k } = this.ui, what = `Диспетчер. Убийство: ${k.address}, звонок в ${hhmm(k.call)}. На месте патрульный.`;
    return `${what} ${k.n === 1 ? 'Мэллори ждёт вас у входа. Уже два раза спросил, есть ли у вас часы.' : ['Кофе советую взять с собой.', 'Соседи не спят, так что будить никого не придётся.', 'Вечер был слишком тихий, я так и знала.'][k.n % 3]}`;
  }

  open() {
    const { gus } = this, rows: Choice[] = [
      { text: 'Гас Мэллори', mark: { text: gus.retired ? 'Позвонить на пенсию' : 'Спросить совета', cls: 'dim' }, run: () => gus.advise() },
      { text: 'Диспетчер', mark: { text: 'Уточнить вызов', cls: 'dim' }, run: () => this.dispatch('Диспетчер. Слушаю вас, детектив.') },
    ];
    this.dlg.choose(this.idle, null, rows, () => this.shut(), 'Убрать рацию');
  }
  shut() { this.dlg.close(); }

  private dispatch(line: string) {
    const { k } = this.ui, who: Speaker = this.ui.dispatcher;
    this.dlg.choose(who, line, [
      { text: 'Повторите вызов.', run: () => this.dispatch(`${k.address}, звонок в ${hhmm(k.call)}. Адрес с тех пор не переехал.`) },
      { text: 'Как ночь?', run: () => this.dispatch(NIGHT[this.night++ % NIGHT.length]) },
    ], () => this.open(), 'Назад', {});
  }
}

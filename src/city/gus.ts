/**
 * Gus asked for help, by whoever is stuck: one talk, three steps deep (advice.ts). In the first case he is spoken
 * with where he stands or over the radio; after it he is retired and answers the telephone.
 */
import { faceCanvas } from '../render/faceGen';
import { adviceOf, type Advice } from './advice';
import type { CaseUI } from './caseui';
import { CAST } from './cast';
import type { Dialogue, Speaker } from './dialogue';

/** Called more than this often within an hour of the town's, he has something to say of it. */
const OFTEN = 3;
const HELLO = 'Ага, звонит! А я поспорил сам с собой, что до утра продержишься. Ну, слушай.';
const AGAIN = ['Опять я? Харрис тебе ещё не предлагал меня усыновить?', 'Слушай, давай я просто буду дышать в трубку, а ты работай.', 'На этот раз с тебя пончик.'];

export class Gus {
  private times: number[] = [];
  private teased = 0;
  private voice: Speaker | null = null;
  /** `said`: what of the case has been said (it is kept in the save): `adv:<what he is stuck at>:<step>`. */
  constructor(private ui: CaseUI, private dlg: Dialogue, private said: () => Set<string>) {}

  /** After his last case. */
  get retired() { return !this.ui.mentor; }
  /** Worth calling: the case is begun, and he is not where he can be spoken to. */
  get away() {
    const m = this.ui.mentor, begun = !!this.ui.k.clues.find((c) => c.kind === 'body')?.seen;
    return m ? (m.stage === 'gone' ? !m.at : m.stage === 'with' && begun && !m.near) : begun;
  }
  who(): Speaker {
    return this.ui.mentor?.who() ?? (this.voice ??= { name: CAST.gus.name, sub: 'на пенсии, по телефону', face: faceCanvas(CAST.gus.genome, '#2a2440', true) });
  }

  /** «I am stuck»: on from where they stopped, or from the first step if it is something new. */
  advise() {
    const said = this.said(), a = adviceOf(this.ui), now = this.ui.h.now();
    const step = Math.min(a.steps.length - 1, [0, 1, 2].filter((i) => said.has(`adv:${a.id}:${i}`)).length);
    let before = '';
    if (!said.has('adv:hello') && !this.ui.mentor?.near) { said.add('adv:hello'); before = HELLO; }
    this.times = [...this.times.filter((t) => now - t < 3600), now];
    if (!before && this.times.length > OFTEN) { before = AGAIN[this.teased++ % AGAIN.length]; this.times = []; }
    // The last step already given: the same again.
    else if (!before && a.steps.length > 1 && said.has(`adv:${a.id}:${a.steps.length - 1}`)) before = 'Записывай, а то я старый, могу и забыть.';
    this.step(a, step, before);
  }

  private step(a: Advice, i: number, before = '') {
    this.said().add(`adv:${a.id}:${i}`);
    const end = i >= a.steps.length - 1;
    // Told where to go outright: the way is laid too.
    if (end && a.way && this.ui.route?.label !== a.way) this.ui.toggleWay(a.way);
    const bye = { text: 'Понял, спасибо.', run: () => this.dlg.close() };
    this.dlg.choose(this.who(), before ? `${before} ${a.steps[i]}` : a.steps[i],
      end ? [bye] : [{ text: i ? 'Гас, скажи прямо, что делать.' : 'Гас, всё равно не понимаю, о чём ты.', run: () => this.step(a, i + 1) }, bye],
      () => this.dlg.close(), 'Закончить разговор', {});
  }
}

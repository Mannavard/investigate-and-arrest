/**
 * Майлз Картер, the laboratory's man: he stands by his bench at the station. What was sent him from the scene he
 * tells of in person, all of it at once; the dispatcher passes on that he has done. What comes later — a swab to
 * compare, what the technicians found themselves — he rings about (caseui.ts).
 */
import type { CaseUI, Host } from './caseui';
import type { Clue } from './case';
import { labSpot } from './crew';
import type { Dialogue } from './dialogue';
import type { Spot } from './meeting';
import { hhmm } from './words';

/** Told of only face to face. */
export const inPerson = (c: Clue) => c.takeable && !c.late;

export class Expert {
  private spot: Spot | null | undefined;
  /** `said`: what of the case has been said (it is kept in the save): `lab:rung`. */
  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host, private said: () => Set<string>) {}

  get at(): Spot | null {
    if (this.spot === undefined) {
      const b = this.ui.police, s = labSpot(this.h.city, b);
      this.spot = s && { b: b.id, f: s.f, x: b.x + s.x + 0.5, y: b.y + s.y + 0.5 };
    }
    return this.spot;
  }
  private get mine() { return this.ui.lab.filter((j) => inPerson(j.c)); }
  /** He has something to tell, and the detective has not been. */
  get waits() { return this.mine.some((j) => this.h.now() >= j.ready); }

  tick() {
    if (!this.waits || this.said().has('lab:rung')) return;
    this.said().add('lab:rung');
    const { det } = this.h, d = this.at, near = d && det.b === d.b && det.f === d.f && Math.hypot(det.x - d.x, det.y - d.y) < 8;
    if (near) this.ui.ring(this.ui.labMan, 'Детектив, готово! Подходите, тут интересно.');
    else this.ui.ring(this.ui.dispatcher, 'Диспетчер. Картер закончил с вашими уликами, ждёт в лаборатории, третий этаж Отдела. Говорит, такое надо показывать, а не пересказывать.');
    this.ui.renderBoard();
  }

  talk() {
    const { ui } = this, who = ui.labMan, now = this.h.now();
    const ready = this.mine.filter((j) => now >= j.ready), left = ui.lab.filter((j) => now < j.ready).map((j) => j.ready).sort((a, b) => a - b)[0];
    if (ready.length) {
      const pages = ready.map((j) => ui.answer(j));
      ui.renderBoard();
      this.dlg.show([{ who, text: 'Вот, смотрите сами. Я всё разложил по порядку.' }, ...pages.map((p) => ({ ...p, who })), { who, text: ui.k.staged?.own ? 'Чужого я здесь не нашёл. Принесёте образец, сравню, но сравнивать почти не с чем.' : 'По следам я скажу, какой он. А кто он, скажет только образец: принесёте, сравню.' }]);
      return;
    }
    if (left !== undefined) { this.dlg.choose(who, `Ещё работаю. Закончу к ${hhmm(left)}. Можете подождать здесь, стул вон там.`, waitHere(this.dlg, this.h, left), () => this.dlg.close()); return; }
    const told = ui.notes.some((n) => n.kind === 'lab'), F = ui.forensics;
    // He has looked at everything there and come here himself: the finds lie where they were till somebody is sent.
    if (F.sceneDue || F.flatOpen || F.waiting.length) {
      const seen = F.waiting.length || ui.k.clues.some((c) => c.takeable && c.seen);
      this.dlg.choose(who, seen ? 'Вы там всё осмотрели, я слышал. Только сюда ничего не доехало: улики так и лежат на месте. Их привозят криминалисты, а криминалистов вызывают.' : 'С вашего места мне пока ничего не привезли. Осмотрите там всё и зовите криминалистов, я никуда не денусь.', [
        ...(seen ? [{ text: 'Вызову их сейчас.', run: () => ui.radio.crew() }] : []),
        { text: told ? 'Понял. Остальное у меня в записях.' : 'Понял.', run: () => this.dlg.close() },
      ], () => this.dlg.close());
      return;
    }
    this.dlg.show([{ who, text: told ? 'Нового пока нет. Всё, что нашёл, у вас в записях.' : 'По вашему делу мне пока ничего не привезли. Пришлёте улики — займусь сразу.' }]);
  }
}

/** Rather than stand about: the time goes by quickly till they have done. */
export const waitHere = (dlg: Dialogue, h: Host, till: number) => [
  { text: 'Я подожду здесь.', run: () => { dlg.close(); h.advance(Math.max(0, till - h.now()) + 5); } },
  { text: 'Зайду позже.', run: () => dlg.close() },
];

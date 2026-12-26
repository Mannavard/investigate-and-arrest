/**
 * The examiner and the hour of death. By the body she gives it roughly; she goes with the body to the station, works
 * there for an hour of the town's, and what she has found — the hour as near as it can be told, the cause, what was
 * under the nails — she says only to his face, by her table. Till he has come the case goes by the rough hours
 * (CaseUI.win); an alibi given for those may no longer do.
 */
import type { CaseUI, Host } from './caseui';
import { evening, type Clue, type Note } from './case';
import { doctorSpot } from './crew';
import type { Dialogue, Page } from './dialogue';
import type { Person } from './gen';
import { examinerSpot, type Spot } from './meeting';
import { he, hhmm } from './words';

/** On the scene so long after the call; at work on the body so long, game s. */
const COMES = 900, WORK = 3600;

/** `ready`: when she is done, null — not begun; `told`: when he heard it from her, null — not yet; `rung`: the dispatcher has passed on that she waits. */
export interface AutopsySave { ready: number | null; told: number | null; rung: boolean }

export class Autopsy {
  ready: number | null = null;
  told: number | null = null;
  private rung = false;
  private readonly scene: Spot | null;
  private table: Spot | null | undefined;

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) { this.scene = examinerSpot(ui.k); }

  // ---- where she is ----

  /** Her place at the station. */
  private get desk(): Spot | null {
    if (this.table === undefined) {
      const b = this.ui.police, s = doctorSpot(this.h.city, b);
      this.table = s && { b: b.id, f: s.f, x: b.x + s.x + 0.5, y: b.y + s.y + 0.5 };
    }
    return this.table;
  }
  /** Where she stands; null — not come yet, or on her way with the body (then she is among the technicians: forensics.ts). */
  get at(): Spot | null {
    if (this.ready !== null) return this.desk;
    return !this.ui.forensics.cleared && this.h.now() >= this.ui.k.call + COMES ? this.scene : null;
  }
  /** Where to go for her: once the body is on its way, that is the station. */
  get way(): Spot | null { return this.ui.forensics.cleared ? this.desk : this.scene; }
  /** She has something for him, and he has not been. */
  get waits() { return this.told === null && this.ready !== null && this.h.now() >= this.ready; }

  // ---- her work ----

  /** The body is on her table, and she by it. */
  begin(t: number) { this.ready ??= t + WORK; }
  tick() {
    if (this.rung || !this.waits) return;
    this.rung = true;
    const { det } = this.h, d = this.desk;
    if (d && det.b === d.b && det.f === d.f && Math.hypot(det.x - d.x, det.y - d.y) < 8) this.ui.ring(this.ui.medic, 'Детектив, я закончила. Подойдите, кричать через стол не буду.');
    else this.ui.ring(this.ui.dispatcher, 'Диспетчер. Доктор Крейн закончила и ждёт вас в Отделе, лаборатория на третьем этаже. По рации не расскажет. Говорит, покойники любят, когда о них лично.');
    this.ui.renderBoard();
  }

  // ---- what she says ----

  get rough() { const [a, b] = this.ui.k.rough; return `между ${hhmm(a)} и ${hhmm(b)}`; }
  private get exact() { const [a, b] = this.ui.k.win; return `между ${hhmm(a)} и ${hhmm(b)}`; }

  /** Spoken to, wherever she stands. */
  talk() {
    const { ui } = this, { k } = ui, body = k.clues.find((c) => c.kind === 'body')!, who = ui.medic;
    if (this.waits) { this.tell(); return; }
    if (!body.seen) { ui.examine(body); return; }
    const text = this.told !== null ? `Повторю: ${this.exact}. ${k.cause}. Остальное сделает лаборатория.`
      : this.ready !== null ? `Ещё рано. Приходите к ${hhmm(this.ready)}, и я назову время точнее. А пока ${this.rough}, и ни минутой уже.`
      : `Повторю: ${this.rough}. Точнее скажу после вскрытия. Пусть ${he(k.victim, 'его', 'её')} сначала довезут до моего стола.`;
    this.dlg.show([{ who, src: 'Судмедэксперт', text }]);
  }

  /** What the autopsy has shown: onto the board, and what was under the nails to the laboratory. */
  private tell() {
    const { ui } = this, { k } = ui, V = k.victim, who = ui.medic, src = 'Судмедэксперт';
    const fought = `${he(V, 'он сопротивлялся', 'она сопротивлялась')}`;
    const pages: Page[] = [];
    // He has not seen the body at all: she begins with what it looks like.
    const body = k.clues.find((c) => c.kind === 'body')!;
    if (!body.seen) pages.push(...ui.bodyPages(body, false));
    this.told = this.h.now();
    ui.note('scene', src, `Вскрытие. ${k.cause}, от этого и смерть. Наступила ${this.exact}.`, [], 'autopsy');
    pages.push(
      { who, src, text: `Пришли сами, это правильно. Время теперь точнее: смерть наступила ${this.exact}.` },
      { who, src, text: `${k.cause}. От этого и ${he(V, 'умер', 'умерла')}, быстро. Других причин я искала и не нашла.` },
    );
    if (!k.clues.some((c) => c.kind === 'nails')) {
      const K = k.killer;
      const nails: Clue = { kind: 'nails', b: -1, f: 0, x: 0, y: 0, name: 'соскоб из-под ногтей', seen: true, taken: true, takeable: false, sent: false,
        lab: { text: `Соскоб из-под ногтей погибше${he(V, 'го', 'й')}: чужая кожа. ДНК — ${he(K, 'мужчина', 'женщина')}, в базе не числится. Пригодна для сравнения с образцом.`, tags: [] } };
      k.clues.push(nails);
      ui.toLab([nails], this.told);
      ui.note('scene', src, `Под ногтями — чужая кожа: ${fought}. Соскоб отправлен в лабораторию на ДНК.`, [], 'nails');
      pages.push({ who, src, text: `И под ногтями чужая кожа: ${fought}. Соскоб уже в лаборатории. Будет ДНК, а с кем сравнить, это к вам.` });
    }
    pages.push({ who, src, text: 'Алиби теперь считайте от этого времени. Кому-то станет легче, кому-то нет.' });
    ui.renderBoard();
    this.dlg.show(pages);
  }

  // ---- alibis and the hour ----

  /** What he last said of where he was. `stale`: he spoke of the rough hours, and in the exact ones, by his own words, he was not in one place all along; `covers`: he was. */
  alibi(p: Person): { note: Note | null; stale: boolean; covers: boolean } {
    const { ui } = this, { k } = ui;
    const note = ui.notes.filter((n) => n.kind === 'talk' && n.key.startsWith(`talk:${p.id}:where:`)).pop() ?? null;
    if (!note || this.told === null || note.t >= this.told) return { note, stale: false, covers: false };
    const whole = evening(this.h.city, p, k.win[0], k.win[1], p === k.killer ? k.claim : undefined).length === 1;
    return { note, stale: !whole, covers: whole };
  }

  // ---- saves ----

  save(): AutopsySave { return { ready: this.ready, told: this.told, rung: this.rung }; }
  /** None: a save from when she gave the exact hour by the body. What he has heard he keeps. */
  load(s: AutopsySave | undefined) {
    if (s) { Object.assign(this, s); return; }
    const { forensics, k } = this.ui;
    if (forensics.laid || (forensics.cleared && !forensics.out)) this.ready = this.h.now() + WORK;
    if (k.clues.some((c) => c.kind === 'body' && c.seen)) { this.told = 0; this.rung = true; }
  }
}

/**
 * The examiner and the hour of death. She works at the station and never comes to the scene: there the detective
 * judges the hour himself, roughly. The body on her table, she works for an hour of the town's, and what she has found — the hour as near as it can be told, the cause, what was
 * under the nails — she says only to his face, by her table. Till he has come the case goes by the rough hours
 * (CaseUI.win); an alibi given for those may no longer do.
 */
import { ownWound } from './own';
import type { CaseUI, Host } from './caseui';
import { evening, type Clue, type Note } from './case';
import { doctorSpot } from './crew';
import type { Dialogue, Page } from './dialogue';
import { waitHere } from './expert';
import type { Person } from './gen';
import { woundOf } from './hand';
import type { Spot } from './meeting';
import { dustSays } from './sledge';
import { he, hhmm } from './words';

/** At work on the body so long, game s. */
const WORK = 3600;

/** `ready`: when she is done, null — not begun; `told`: when he heard it from her, null — not yet; `rung`: the dispatcher has passed on that she waits. */
export interface AutopsySave { ready: number | null; told: number | null; rung: boolean }

export class Autopsy {
  ready: number | null = null;
  told: number | null = null;
  private rung = false;
  private table: Spot | null | undefined;

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  // ---- where she is ----

  /** Where she stands: by her table at the station. */
  get at(): Spot | null {
    if (this.table === undefined) {
      const b = this.ui.police, s = doctorSpot(this.h.city, b);
      this.table = s && { b: b.id, f: s.f, x: b.x + s.x + 0.5, y: b.y + s.y + 0.5 };
    }
    return this.table;
  }
  /** She has something for him, and he has not been. */
  get waits() { return this.told === null && this.ready !== null && this.h.now() >= this.ready; }

  // ---- her work ----

  /** The body is on her table, and she by it. */
  begin(t: number) { this.ready ??= t + WORK; }
  tick() {
    if (this.rung || !this.waits) return;
    this.rung = true;
    const { det } = this.h, d = this.at;
    if (d && det.b === d.b && det.f === d.f && Math.hypot(det.x - d.x, det.y - d.y) < 8) this.ui.ring(this.ui.medic, 'Детектив, я закончила. Подойдите, кричать через стол не буду.');
    else this.ui.ring(this.ui.dispatcher, 'Диспетчер. Доктор Крейн закончила и ждёт вас в Отделе, лаборатория на третьем этаже. По рации не расскажет. Говорит, покойники любят, когда о них лично.');
    this.ui.renderBoard();
  }

  // ---- what she says ----

  get rough() { const [a, b] = this.ui.k.rough; return `между ${hhmm(a)} и ${hhmm(b)}`; }
  private get exact() { const [a, b] = this.ui.k.win; return `${this.ui.k.lost?.held ? 'сегодня утром, ' : this.ui.k.lost ? 'позавчера, ' : ''}между ${hhmm(a)} и ${hhmm(b)}`; }

  /** Spoken to, wherever she stands. */
  talk() {
    const { ui } = this, { k } = ui, body = k.clues.find((c) => c.kind === 'body')!, who = ui.medic;
    if (k.lost && ui.ruling.missing) { this.dlg.show([{ who, src: 'Судмедэксперт', text: `Вы ищете живого человека. Пусть он ко мне и не попадёт.` }]); return; }
    if (!body) { this.dlg.show([{ who, src: 'Судмедэксперт', text: 'Без тела мне сказать нечего. Найдите, и я расскажу всё, что смогу.' }]); return; }
    if (this.waits) { this.tell(); return; }
    if (this.told !== null) { this.dlg.show([{ who, src: 'Судмедэксперт', text: `Повторю: ${this.exact}. ${k.cause}. Остальное сделает лаборатория.` }]); return; }
    if (this.ready !== null) {
      // Taken away before he looked at it: what is to be seen at a glance she shows him.
      if (!body.seen) { ui.examine(body); return; }
      this.dlg.choose(who, `Ещё рано. Закончу к ${hhmm(this.ready)} и назову время точно. Гадать я не люблю.`, waitHere(this.dlg, this.h, this.ready), () => this.dlg.close());
      return;
    }
    const text = ui.forensics.cleared ? `${he(k.victim, 'Его', 'Её')} ещё везут. Как только ${he(k.victim, 'он окажется', 'она окажется')} на столе, я начну.`
      : `Мой пациент пока у вас, а не у меня. Пусть ${he(k.victim, 'его', 'её')} привезут криминалисты, тогда и поговорим.`;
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
    const own = !!k.staged?.own, wound = own ? ownWound(V) : woundOf(k.hand, !!k.street, !!k.staged);
    if (wound) { ui.note('scene', src, wound, [], 'wound'); pages.push({ who, src, text: wound }); }
    if (k.moved || k.lost) {
      const t = k.lost ? `${he(V, 'Умер', 'Умерла')} не там, где ${he(V, 'лежал', 'лежала')}. Крови ${he(V, 'потерял', 'потеряла')} много, а на снегу её нет. ${he(V, 'Его', 'Её')} привезли уже ${he(V, 'мёртвым', 'мёртвой')}, ${k.lost.held ? 'почти сразу' : 'через час или около того'}.` : `${he(V, 'Умер', 'Умерла')} не там, где ${he(V, 'его нашли', 'её нашли')}. Крови ${he(V, 'потерял', 'потеряла')} много, а на снегу её нет. Полчаса ${he(V, 'пролежал', 'пролежала')} на ровном полу, потом ${he(V, 'его', 'её')} перевезли.`;
      ui.note('scene', src, t, [], 'moved');
      pages.push({ who, src, text: t });
      const dust = dustSays(k, ui.h.city);
      if (dust) { ui.note('scene', src, dust, [], 'dust:back'); pages.push({ who, src, text: dust }); }
    }
    if (!k.hand.nails) {
      ui.note('scene', src, `Под ногтями чисто: ${he(V, 'он', 'она')} не ${he(V, 'сопротивлялся', 'сопротивлялась')}.`, [], 'nails');
      pages.push({ who, src, text: `Под ногтями чисто. ${he(V, 'Он не сопротивлялся', 'Она не сопротивлялась')}: ${he(V, 'не успел', 'не успела')} или не ${he(V, 'ждал', 'ждала')}.` });
    } else if (!k.clues.some((c) => c.kind === 'nails')) {
      const K = k.killer;
      const nails: Clue = { kind: 'nails', b: -1, f: 0, x: 0, y: 0, name: 'соскоб из-под ногтей', seen: true, taken: true, takeable: false, sent: false,
        lab: { text: `Соскоб из-под ногтей погибше${he(V, 'го', 'й')}: чужая кожа. ДНК — ${he(K, 'мужчина', 'женщина')}, в базе не числится. Пригодна для сравнения с образцом.`, tags: [] } };
      k.clues.push(nails);
      ui.toLab([nails], this.told);
      ui.note('scene', src, `Под ногтями — чужая кожа: ${fought}. Соскоб отправлен в лабораторию на ДНК.`, [], 'nails');
      pages.push({ who, src, text: `И под ногтями чужая кожа: ${fought}. Соскоб уже в лаборатории. Будет ДНК, а с кем сравнить, это к вам.` });
    }
    pages.push({ who, src, text: own ? 'Чужих следов на теле нет. Я напишу как есть, а что с этим делать, решайте с полковником.' : 'Алиби теперь считайте от этого времени. Кому-то станет легче, кому-то нет.' });
    ui.renderBoard();
    this.dlg.show(pages);
  }

  // ---- alibis and the hour ----

  /** What he last said of where he was. `stale`: he spoke of the rough hours, and in the exact ones, by his own words, he was not in one place all along; `covers`: he was. */
  alibi(p: Person): { note: Note | null; stale: boolean; covers: boolean } {
    const { ui } = this, { k } = ui;
    const note = ui.notes.filter((n) => n.kind === 'talk' && (n.key.startsWith(`talk:${p.id}:where:`) || (n.eve && n.key.startsWith(`talk:${p.id}:`)))).pop() ?? null;
    if (!note || this.told === null || note.t >= this.told) return { note, stale: false, covers: false };
    const whole = evening(this.h.city, p, k.win[0], k.win[1], ui.truth.stays(p)).length === 1;
    return { note, stale: !whole, covers: whole };
  }

  // ---- saves ----

  save(): AutopsySave { return { ready: this.ready, told: this.told, rung: this.rung }; }
  /** None: a save from when she stood by the body and gave the exact hour there. What he has heard he keeps. */
  load(s: AutopsySave | undefined) {
    if (s) { Object.assign(this, s); return; }
    const { forensics, k } = this.ui;
    if (forensics.laid || (forensics.cleared && !forensics.out)) this.ready = this.h.now() + WORK;
    if (k.clues.some((c) => c.kind === 'body' && c.seen)) { this.told = 0; this.rung = true; }
  }
}

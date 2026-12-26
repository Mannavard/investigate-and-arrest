/**
 * Gus goes: by his own desk at the station, next to the detective's, his things in a box. He says goodbye, hands over
 * his notebook, takes the box and walks to the bureau's door; there he turns round once more, and is gone down the stairs.
 */
import { castLook } from './cast';
import type { Dialogue, Speaker } from './dialogue';
import type { Ctx } from './engine/draw';
import { FT, T, type Building } from './gen';
import { indoorPath, unpack } from './move';
import { drawPerson } from './paint';
import { showGift } from './gusbook';

const LOOK = castLook('gus');
/** Tiles a second: slower than on the case, he has something in his hands and nowhere to hurry. */
const PACE = 1.7;
const FIRST = {
  with: 'Ну вот и всё. Признаюсь: я всю дорогу делал умное лицо, а ответа не знал. Тридцать лет так работаю, никто не заметил.',
  called: 'Позвал всё-таки. Я снял трубку с первого гудка и сделал вид, что спал. Тридцать лет стажа, а обрадовался, как стажёр.',
  alone: 'Ни разу не позвал, паршивец. Я весь вечер сидел и обижался. А потом сидел и гордился.',
};
type Pt = { x: number; y: number; f: number };

export class Farewell {
  at: Pt;
  private box: Pt;
  private dir = { x: 0, y: 1 };
  private phase = 0;
  private way: Pt[] = [];
  private then: (() => void) | null = null;
  private stage: 'waits' | 'talk' | 'goes' | 'gone' = 'waits';

  constructor(private b: Building, private dlg: Dialogue, private det: { x: number; y: number; b: number; f: number },
    private how: () => keyof typeof FIRST, private who: () => Speaker, private sfx: () => void,
    /** The notebook is his now; Gus has said the last word and goes. */
    private given: () => void, private done: () => void) {
    const f = b.floors.findIndex((q) => q.furn.some((p) => p.kind === 'mydesk')), fl = b.floors[f];
    const mine = fl.furn.find((p) => p.kind === 'mydesk')!;
    // The next one along the same partition is his.
    const his = fl.furn.find((p) => p.kind.startsWith('cubicle') && p.y === mine.y && Math.abs(p.x - mine.x) === 3)!;
    const out = his.side === 'N' ? 1 : -1;
    const free = (x: number, y: number) => { const i = y * b.w + x; return fl.t[i] === FT.FLOOR && !fl.solid[i] && !fl.furn.some((q) => q.kind === 'chair' && q.x === x && q.y === y) && !!indoorPath(b, 'door', { f, x, y }); };
    const near = (x: number, y: number) => {
      let best = { x, y }, d = Infinity;
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
        const e = Math.hypot(i - x, j - y);
        if (e < d && free(i, j)) { d = e; best = { x: i, y: j }; }
      }
      return { x: b.x + best.x + 0.5, y: b.y + best.y + 0.5, f };
    };
    this.at = near(his.x + 1, his.y + out * 2);
    this.box = { x: b.x + his.x + 1.5, y: b.y + his.y + 0.55, f };
  }

  /** Still by his desk, to be said goodbye to. */
  get waits() { return this.stage === 'waits'; }
  get gone() { return this.stage === 'gone'; }
  get reach() {
    const d = Math.hypot(this.at.x - this.det.x, this.at.y - this.det.y);
    return this.stage === 'waits' && this.det.b === this.b.id && this.det.f === this.at.f && d < 1.7 ? { x: this.at.x, y: this.at.y, d } : null;
  }

  tick(dt: number) {
    const a = this.at, to = this.way[0];
    if (this.stage === 'gone') return;
    if (!to) { if (this.det.f === a.f && this.det.b === this.b.id) this.dir = { x: this.det.x - a.x, y: this.det.y - a.y }; return; }
    const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), v = PACE * dt;
    if (d <= v || to.f !== a.f) {
      Object.assign(a, to);
      this.way.shift();
      if (!this.way.length) { const f = this.then; this.then = null; f?.(); }
      return;
    }
    this.dir = { x: dx, y: dy };
    a.x += (dx / d) * v; a.y += (dy / d) * v;
    this.phase += v * Math.PI;
  }

  draw(g: Ctx, vx: number, vy: number, b: number, f: number) {
    if (b !== this.b.id || this.stage === 'gone') return;
    const carried = this.stage === 'goes', a = this.at, n = Math.hypot(this.dir.x, this.dir.y) || 1;
    const man = () => { if (f === a.f) drawPerson(g, a.x * T - vx, a.y * T - vy, LOOK, this.dir.x, this.dir.y, this.phase, this.way.length > 0); };
    const box = (x: number, y: number) => drawBox(g, Math.round(x * T - vx), Math.round(y * T - vy));
    if (!carried) { if (f === this.box.f) box(this.box.x, this.box.y); man(); return; }
    man();
    if (f === a.f) box(a.x + (this.dir.x / n) * 0.55, a.y + (this.dir.y / n) * 0.55);
  }

  talk() {
    if (this.stage !== 'waits') return;
    this.stage = 'talk';
    const who = this.who(), say = (lines: string[], then: () => void) => this.dlg.show(lines.map((text) => ({ who, text })), then, then);
    const reply = (text: string) => () => say([text], give);
    const give = () => {
      let hide = () => {};
      this.sfx();
      this.given();
      say(['Держи. Тридцать лет моих каракулей, три пятна кофе и одно лучше не спрашивай. В конце есть чистые страницы. Они твои.'], () => {
        hide();
        say(['Жетон забрали, голову оставили, сказали, не их размер. Застрянешь — зови. Рыба подождёт, она тоже никуда не торопится.'], () => this.leave());
      });
      hide = showGift(this.dlg.low);
    };
    const ask = () => this.dlg.choose(who, 'Коробку видел? Тридцать лет, а влезло в одну. И та из-под бумаги для принтера.', [
      { text: 'Мне будет тебя не хватать.', run: reply('Так. Ещё слово, и я останусь, а Харрис уже заказал торт. Не порти человеку праздник.') },
      { text: 'Ты хоть рыбу ловить умеешь?', run: reply('Понятия не имею. Но сидеть часами и ждать, пока кто-нибудь проболтается, — это ровно моя специальность.') },
      { text: 'Пожать ему руку.', run: reply('Вот. Правильно. А то начнутся речи, потом слёзы, потом Харрис. По порядку от плохого к худшему.') },
    ], give, 'Промолчать');
    say([FIRST[this.how()]], ask);
  }

  private path(to: Pt | 'door') {
    const { b, at } = this, loc = (p: Pt) => ({ f: p.f, x: Math.floor(p.x - b.x), y: Math.floor(p.y - b.y) });
    return [...(indoorPath(b, loc(at), to === 'door' ? 'door' : loc(to)) ?? [])].map((n) => { const q = unpack(b, n); return { x: b.x + q.x + 0.5, y: b.y + q.y + 0.5, f: q.f }; });
  }
  private leave() {
    const { b } = this;
    this.stage = 'goes';
    this.sfx();
    const all = this.path('door').slice(1), type = (p: Pt) => { const fl = b.floors[p.f], r = fl.room[Math.floor(p.y - b.y) * b.w + Math.floor(p.x - b.x)]; return r >= 0 ? fl.rooms[r].type : ''; };
    const cut = Math.max(1, all.findIndex((p) => type(p) !== 'bureau'));
    const off = () => { this.way = all.slice(cut); this.then = () => { this.stage = 'gone'; }; this.done(); };
    this.way = all.slice(0, cut);
    // At the door he turns round; the dialogue has to wait till he does.
    this.then = () => window.setTimeout(() => this.dlg.show([{ who: this.who(), text: 'Удачи, детектив.' }], off, off), 500);
  }
}

/** Thirty years in one box: a rod across it, a plant, a mug, a frame. */
function drawBox(g: Ctx, x: number, y: number) {
  const r = (c: string, dx: number, dy: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
  r('#15121f', -5, -3, 10, 7);
  r('#a8794a', -4, -2, 8, 5); r('#c89a62', -4, -2, 8, 1); r('#7a5230', -4, 2, 8, 1); r('#3a2618', -3, -1, 6, 3);
  r('#5aa04a', -3, -2, 2, 2); r('#7cc468', -3, -2, 1, 1); r('#f0ece0', 0, -1, 2, 2); r('#4a2a16', 0, -1, 1, 1); r('#a8c8e0', 2, 0, 1, 1);
  for (let i = 0; i < 10; i++) r(i % 4 ? '#d8b070' : '#6a4428', -5 + i, 3 - Math.round(i * 0.7), 1, 1);
}

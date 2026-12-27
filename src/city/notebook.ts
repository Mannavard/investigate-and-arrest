/**
 * The detective's notebook (F1): how the work is done, a spread for each part of it, to look into when
 * it is needed. It opens over anything — the street, a close-up, the board — and the town waits.
 * It says only how to work, never anything of the case in hand.
 *
 * The book is drawn here in pixels, its paper in the colours of the board's notebook page
 * (board/notebook.png); everything is measured in art px, `--u` screen px each, a whole number.
 */
import { addCss } from './ui/dom';
import '../styles/fonts.css';

// ---- what is written in it ------------------------------------------------------------------------

/** `[E]` in a line is a key. `n`: numbered in order; else each line is ticked with a dash. */
interface Block { h: string; n?: boolean; li: string[] }
interface Spread { tab: string; colour: string; pages: [Block[], Block[]] }

const SPREADS: Spread[] = [
  {
    tab: 'Порядок', colour: '#b8433f',
    pages: [
      [{ h: 'Порядок работы', n: true, li: [
        'Выслушать патрульного.',
        'Осмотреть тело: причина и время смерти.',
        'Узнать, кто погибший.',
        'Осмотреть орудие, дверь, вещи; снять отпечатки.',
        'Вызвать криминалистов.',
        'Опросить соседей, забрать записи камер.',
        'Зайти в Отдел: лаборатория и вскрытие.',
        'Проверить, кто где был.',
        'Задержать и доказать.',
        'Передать дело прокурору.',
      ] }],
      [{ h: 'Под рукой', li: [
        '[E] — осмотреть, поговорить, открыть.',
        '[F] — всё, что можно сделать с тем, что рядом.',
        '[B] — доска: вопросы дела, люди, записи.',
        '[TAB] — карта. Щелчок ставит метку.',
        '[T] — фонарь.',
      ] }, { h: 'Если застрял', li: [
        'Открой доску: первый вопрос без ответа и есть следующий шаг.',
        'Маршрут до нужного места — там же, во вкладке «Дело».',
        '[R] — рация: криминалисты, диспетчер и совет Гаса, если его нет рядом.',
      ] }],
    ],
  },
  {
    tab: 'Осмотр', colour: '#c98a35',
    pages: [
      [{ h: 'Тело', li: [
        'Время смерти на месте видно только примерно. Точное даст вскрытие, от него считай все алиби.',
        'За ним иди к судмедэксперту сам: лаборатория в Отделе.',
        'Под ногтями бывает чужая кожа: это покажет вскрытие.',
        'После осмотра сними отпечатки: [F] у тела. Так отличишь свои следы от чужих.',
      ] }, { h: 'Кто это', li: [
        'Имя — в кошельке или на странице в компьютере.',
        'Зная имя, запроси выписку из банка: доска, вкладка «Дело».',
      ] }],
      [{ h: 'Место', li: [
        'Дверь: взломана или открыли сами?',
        'Посуда: был ли гость?',
        'Порог: нет ли следа обуви?',
        'Орудие: своё или принесли?',
      ] }, { h: 'Вещи', li: [
        'Обойди всю мебель: бумаги, телефон, компьютер, кошелёк.',
        'Загляни в мусорное ведро и под крышку бачка.',
        'Ищи ссоры, долги, угрозы. Это мотив.',
      ] }],
    ],
  },
  {
    tab: 'Улики', colour: '#6f8f45',
    pages: [
      [{ h: 'Отпечатки', li: [
        'Открой предмет крупно и включи сканер: [Q].',
        'Наведи на след и держи левую кнопку мыши, пока не считается.',
        'У каждого узора своя буква. Одна буква — один человек.',
        'Отпечаток говорит, кто трогал, но не когда.',
      ] }, { h: 'Криминалисты', li: [
        'Осмотрел улику — у неё встал номерок.',
        '[R] — вызови их: увезут улики и тело.',
        'Что ты пропустил, найдут сами, но ответ придёт позже.',
      ] }],
      [{ h: 'Лаборатория', li: [
        'Улики ещё раз покажут в Отделе, в хранилище на третьем этаже.',
        'За ответом по уликам с места зайди сам: Отдел, третий этаж. Про образцы позвонят.',
        'По следам с места скажут, какой он, но не кто он.',
        'Имя даёт только сравнение с образцом.',
      ] }, { h: 'Образец', li: [
        'Попроси в разговоре. Согласится — вызови за образцом криминалистов.',
        'Отказ — ещё не вина: спроси почему. Прокурор его учтёт.',
        'Не совпало — ещё не алиби: следов могли не оставить.',
      ] }],
    ],
  },
  {
    tab: 'Люди', colour: '#4f7f9c',
    pages: [
      [{ h: 'Опрос', li: [
        'Начни с того, кто вызвал полицию.',
        'Где был в то время? Кто подтвердит?',
        'Что видел, что слышал?',
        'Кто желал погибшему зла?',
        'Спрашивай и о других: «Спросить о человеке».',
      ] }, { h: 'Верить ли', li: [
        'Убийца лжёт о своём вечере.',
        'Сверяй слова с камерами и с теми, на кого он ссылается.',
      ] }],
      [{ h: 'Приметы', li: [
        'Пол, рост, одежда: отмечай на доске, вкладка «Подозреваемые».',
        'Сравни с ними каждого и реши, кто не подходит.',
        'Свидетель мог встретить его на улице. Спрашивай прохожих.',
      ] }, { h: 'Мотив', li: [
        'Долг, развод, наследство, работа, ревность, старая ссора.',
        'Мотив бывает и у невиновного.',
        'Мотива нет ни у кого? Мог быть чужой.',
      ] }],
    ],
  },
  {
    tab: 'Камеры', colour: '#7a5a96',
    pages: [
      [{ h: 'Записи', li: [
        'Запись берут у входа в дом с камерой: [F] у двери.',
        'Начни с камер возле места преступления.',
        'Все записи — на доске, вкладка «Камеры».',
        'Поставь время: около часа до и после смерти.',
        'Ищи по приметам: одежда, рост, зонт.',
      ] }],
      [{ h: 'Что искать', li: [
        'Кто шёл к дому и кто от него.',
        'Кто был на улице, а говорит, что сидел дома.',
        'Щёлкни по строке — она попадёт в записи дела.',
        'Кадр рядом с местом в то самое время — это «возможность» для суда.',
      ] }, { h: 'Твоя доска', li: [
        'Всё сказанное и найденное ждёт на вкладке «Доска», в ящике внизу.',
        'Щёлкни по имени, месту или часу — приколешь. Тяни нить от булавки к булавке.',
        'Рисуй маркером, пиши на стикерах, ставь метки. [F] — вся доска, [TAB] — весь экран.',
      ] }],
    ],
  },
  {
    tab: 'Суд', colour: '#8a5a3c',
    pages: [
      [{ h: 'Обыск', li: [
        'Ордер даёт прокурор в суде.',
        'Нужны два основания из трёх: мотив, был рядом в то время, отказ сдать образец.',
        'По ордеру дверь держит патруль. Поговори с патрульным и осмотри мебель: [E].',
        'Нужное отметится само. Заберут криминалисты, вызови их по рации.',
      ] }, { h: 'Задержание', li: [
        '[F] рядом с человеком — «Задержать».',
        'Может сбежать, полезть в драку или достать оружие.',
        'У задержанного образец берут без согласия.',
      ] }],
      [{ h: 'Прокурор', li: [
        'Он задаст три вопроса. На каждый — одна запись:',
        'Зачем это было нужно.',
        'Чем докажешь, что он был там.',
        'Что связывает его с ударом: ДНК, одежда, обувь.',
      ] }, { h: 'Перед судом', li: [
        'Прокурор сразу скажет, какой ответ слабый.',
        'Слабое дело он вернёт: ты ничего не теряешь.',
        'Крепкие ответы — срок и награда больше.',
      ] }],
    ],
  },
];

// ---- the book, drawn ------------------------------------------------------------------------------

/** The open book and, sticking out on its right, the tabs (art px). */
const BW = 316, BH = 206, TAB_W = 40;
/** A page: where it starts, its size; the first ruled line and the step between lines. */
const PW = 146, PH = 194, PY = 5, LX = 9, RX = BW - 9 - PW;
const RULE0 = 27, STEP = 8;

function drawBook(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = BW; c.height = BH;
  const g = c.getContext('2d')!;
  const r = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  /** The same speckle every time: 0..1 for a pixel. */
  const nz = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

  // The leather: ink outline with stepped corners, lit from above on the left, worn at the edges.
  r(2, 0, BW - 4, BH, '#120c0a'); r(0, 2, BW, BH - 4, '#120c0a'); r(1, 1, BW - 2, BH - 2, '#120c0a');
  r(2, 1, BW - 4, BH - 2, '#4a2c1f'); r(1, 2, BW - 2, BH - 4, '#4a2c1f');
  r(3, 1, BW - 6, 1, '#7a4c33'); r(1, 3, 1, BH - 6, '#6a412c');
  r(3, BH - 2, BW - 6, 1, '#2c1812'); r(BW - 2, 3, 1, BH - 6, '#2c1812');
  for (let y = 2; y < BH - 2; y++) for (let x = 2; x < BW - 2; x++) { const n = nz(x, y); if (n > 0.93) r(x, y, 1, 1, '#573627'); else if (n < 0.07) r(x, y, 1, 1, '#3d2319'); }

  for (const left of [true, false]) {
    const x0 = left ? LX : RX;
    const out = left ? -1 : 1;
    // The sheets under this one, a pixel further out each, and the shadow they lie in.
    r(x0 + (left ? -4 : 2), PY + 3, PW + 2, PH, '#24130e');
    for (let i = 3; i >= 1; i--) r(x0 + out * i, PY + i, PW, PH - 1, i % 2 ? '#b99b7b' : '#ddc5a0');
    r(x0, PY, PW, PH, '#f2e6ca');
    for (let y = PY; y < PY + PH; y++) for (let x = x0; x < x0 + PW; x++) { const n = nz(x + 7, y + 3); if (n > 0.9) r(x, y, 1, 1, '#f6e9ca'); else if (n < 0.05) r(x, y, 1, 1, '#eee1c5'); }
    // Ruled, with the margin in red.
    for (let y = RULE0; y < PY + PH - 6; y += STEP) r(x0, y, PW, 1, '#c9d5df');
    r(x0 + 15, PY, 1, PH, '#e3b3a2');
    // The outer corners worn off, the edge darker.
    const ox = left ? x0 : x0 + PW - 1;
    r(ox, PY, 1, PH, '#ddc5a0'); r(x0, PY + PH - 1, PW, 1, '#ddc5a0'); r(x0, PY, PW, 1, '#fbf1d8');
    r(ox, PY, 1, 1, '#b99b7b'); r(ox, PY + PH - 1, 1, 1, '#b99b7b');
    // The page turns down into the fold.
    const fold = ['#c4ab8a', '#ccb594', '#d6c19f', '#dfcdac', '#e8d8b9', '#eee1c5'];
    fold.forEach((col, i) => {
      const x = left ? x0 + PW - 1 - i : x0 + i;
      for (let y = PY; y < PY + PH; y++) if (i < 4 || (y + i) % 2) r(x, y, 1, 1, col);
    });
  }
  // A ring from a cup on the right page, broken where the cup stood uneven.
  g.globalAlpha = 0.2;
  for (let a = 0; a < 400; a++) {
    const t = (a / 400) * Math.PI * 2;
    if (t > 3.6 && t < 4.3) continue;
    for (const rad of t < 2.4 ? [17, 18] : [17]) r(Math.round(RX + 116 + Math.cos(t) * rad), Math.round(PY + 166 + Math.sin(t) * rad), 1, 1, '#a8703c');
  }
  g.globalAlpha = 1;
  // The wire: a hole punched in each page and a ring of steel between.
  const mid = BW / 2;
  for (let y = PY + 8; y < PY + PH - 6; y += 10) {
    r(mid - 9, y, 3, 3, '#3a241a'); r(mid + 6, y, 3, 3, '#3a241a');
    r(mid - 8, y - 1, 16, 4, '#1a1418');
    r(mid - 7, y, 14, 2, '#8e979b'); r(mid - 6, y, 11, 1, '#dceaef'); r(mid - 2, y, 4, 1, '#ffffff');
  }
  return c;
}

const CSS = `
#notebook { position: fixed; inset: 0; z-index: 45; background: rgba(7,6,26,.72); display: flex; align-items: center; justify-content: center; }
#notebook[hidden] { display: none; }
body:has(#notebook:not([hidden])) #hint { opacity: 0 !important; transition: none; }
#notebook .book { position: relative; width: calc(${BW + TAB_W} * var(--u)); height: calc(${BH} * var(--u)); flex: none; }
#notebook .art { position: absolute; left: 0; top: 0; width: calc(${BW} * var(--u)); height: calc(${BH} * var(--u)); image-rendering: pixelated; filter: drop-shadow(0 calc(3 * var(--u)) calc(4 * var(--u)) rgba(0,0,0,.6)); }
#notebook .page { position: absolute; top: calc(${RULE0 - STEP * 2 + 1} * var(--u)); width: calc(${PW - 25} * var(--u)); color: #2b2a3c; font: calc(4.4 * var(--u))/calc(${STEP} * var(--u)) 'Head', monospace; }
#notebook .page.l { left: calc(${LX + 4} * var(--u)); }
#notebook .page.r { left: calc(${RX + 4} * var(--u)); }
#notebook .page h3 { margin: 0 0 0 calc(14 * var(--u)); font: calc(5.2 * var(--u))/calc(${STEP * 2} * var(--u)) 'Head', monospace; color: #a01020; letter-spacing: 1px; }
#notebook .page h3:not(:first-child) { margin-top: calc(${STEP} * var(--u)); }
#notebook .page p { margin: 0; padding-left: calc(14 * var(--u)); position: relative; }
#notebook .page p .m { position: absolute; left: 0; width: calc(9 * var(--u)); text-align: right; color: #8a5a00; }
#notebook .key { display: inline-block; line-height: calc(6 * var(--u)); padding: 0 calc(2 * var(--u)); margin: 0 1px; color: #000; background: #fbfbfb; box-shadow: 0 0 0 1px #2b2a3c, 0 3px 0 0 #2b2a3c; }
#notebook button { font-family: 'Head', monospace; border: 0; cursor: pointer; }
#notebook .tab { position: absolute; left: calc(${BW - 3} * var(--u)); width: calc(${TAB_W - 3} * var(--u)); height: calc(16 * var(--u)); padding: 0 0 0 calc(4 * var(--u)); text-align: left; font-size: calc(3.9 * var(--u)); color: #fff6e0; background: var(--c); box-shadow: inset 0 var(--u) 0 rgba(255,255,255,.25), inset 0 calc(-1 * var(--u)) 0 rgba(0,0,0,.3), var(--u) var(--u) 0 #120c0a; filter: brightness(.62); }
#notebook .tab:hover { filter: brightness(.85); }
#notebook .tab.on { filter: none; width: calc(${TAB_W} * var(--u)); }
#notebook .turn { position: absolute; bottom: calc(8 * var(--u)); width: calc(14 * var(--u)); height: calc(10 * var(--u)); padding: 0; background: none; color: #8a5a00; font-size: calc(10 * var(--u)); line-height: 1; }
#notebook .turn:hover { color: #a01020; }
#notebook .turn[hidden] { display: none; }
#notebook .turn.back { left: calc(${LX + 2} * var(--u)); }
#notebook .turn.next { left: calc(${RX + PW - 16} * var(--u)); }
`;

export class Notebook {
  /** A page turned, for the ear. */
  sfx: (n: 'paper') => void = () => {};
  private el: HTMLDivElement;
  private pages: [HTMLDivElement, HTMLDivElement];
  private tabs: HTMLButtonElement[];
  private back: HTMLButtonElement;
  private next: HTMLButtonElement;
  /** The spread it was left open at. */
  private at = 0;

  constructor() {
    addCss(CSS);
    this.el = document.createElement('div');
    this.el.id = 'notebook';
    this.el.hidden = true;
    const book = document.createElement('div');
    book.className = 'book';
    const art = drawBook();
    art.className = 'art';
    const button = (cls: string, text: string, run: () => void) => {
      const b = document.createElement('button');
      b.className = cls;
      b.textContent = text;
      b.addEventListener('click', () => { b.blur(); run(); });
      return b;
    };
    this.tabs = SPREADS.map((s, i) => {
      const b = button('tab', s.tab, () => this.go(i));
      b.style.top = `calc(${12 + i * 20} * var(--u))`;
      b.style.setProperty('--c', s.colour);
      return b;
    });
    this.pages = [document.createElement('div'), document.createElement('div')];
    this.pages[0].className = 'page l';
    this.pages[1].className = 'page r';
    this.back = button('turn back', '←', () => this.go(this.at - 1));
    this.next = button('turn next', '→', () => this.go(this.at + 1));
    this.back.setAttribute('aria-label', 'Назад');
    this.next.setAttribute('aria-label', 'Дальше');
    book.append(...this.tabs, art, ...this.pages, this.back, this.next);
    this.el.append(book);
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.toggle(false); });
    // The wheel zooms the town: not through the book.
    this.el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    document.body.append(this.el);
    addEventListener('resize', () => this.fit());
    this.fit();
    this.draw();
  }

  get open() { return !this.el.hidden; }

  toggle(on = this.el.hidden) {
    if (on === this.open) return;
    // A field on the board or a password half typed: the keys are the book's now.
    if (on && document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.el.hidden = !on;
    this.sfx('paper');
  }

  /** Keys while it is open. True if the key means something here. */
  key(code: string): boolean {
    if (code === 'Escape') this.toggle(false);
    else if (code === 'ArrowRight' || code === 'KeyD') this.go(this.at + 1);
    else if (code === 'ArrowLeft' || code === 'KeyA') this.go(this.at - 1);
    else if (/^Digit[1-9]$/.test(code)) this.go(Number(code.slice(5)) - 1);
    else return code === 'Tab';
    return true;
  }

  private go(i: number) {
    if (i < 0 || i >= SPREADS.length || i === this.at) return;
    this.at = i;
    this.sfx('paper');
    this.draw();
  }

  /** The largest whole number of screen px to an art px that fits the window. */
  private fit() {
    const u = Math.max(2, Math.floor(Math.min((innerWidth - 16) / (BW + TAB_W), (innerHeight - 16) / BH)));
    this.el.style.setProperty('--u', `${u}px`);
  }

  private draw() {
    const html = (blocks: Block[]) => blocks.map((b) => `<h3>${b.h}</h3>${b.li.map((t, i) =>
      `<p><span class="m">${b.n ? i + 1 : '–'}</span>${t.replace(/\[(\w+)\]/g, '<span class="key">$1</span>')}</p>`).join('')}`).join('');
    const s = SPREADS[this.at];
    this.pages.forEach((p, i) => { p.innerHTML = html(s.pages[i]); });
    this.tabs.forEach((t, i) => t.classList.toggle('on', i === this.at));
    this.back.hidden = this.at === 0;
    this.next.hidden = this.at === SPREADS.length - 1;
  }
}

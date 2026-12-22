/**
 * Lab (dev only): every piece of furniture the city draws indoors, each in a little room of its own,
 * painted by the city's own floor painter at the game's zoom. For judging at a glance whether a piece
 * reads as what it is. `?z=` zoom (default 3, the city's), `?only=` a group name, `?k=a,b` some kinds.
 */
import type { Side } from '../../src/core/types';
import { FT, T, type Building, type Floor, type Furn, type Kind, type RoomType } from '../../src/city/gen';
import { paintFloor } from '../../src/city/paint';

interface Entry { kind: string; look?: string; room: RoomType; bk?: Kind; w: number; d: number; name: string; side?: Side; v?: number }
const E = (kind: string, room: RoomType, w: number, d: number, name: string, extra: Partial<Entry> = {}): Entry => ({ kind, room, w, d, name, ...extra });

const GROUPS: [string, Entry[]][] = [
  ['Гостиная', [
    E('sofa', 'living', 3, 1, 'диван'), E('armchair', 'living', 1, 1, 'кресло'), E('coffee', 'living', 2, 1, 'журнальный столик'),
    E('tv', 'living', 2, 1, 'телевизор на тумбе'), E('bookshelf', 'living', 2, 1, 'книжный шкаф'), E('rug', 'living', 3, 2, 'ковёр'), E('rug', 'living', 2, 2, 'ковёр 2×2', { look: 'rug22' }), E('rug', 'living', 4, 3, 'большой ковёр', { look: 'rugbig' }),
    E('rug', 'living', 3, 1, 'дорожка', { look: 'runner' }), E('rug', 'living', 2, 2, 'круглый ковёр', { look: 'roundrug' }),
    E('plant', 'living', 1, 1, 'растение в горшке'), E('lamp', 'living', 1, 1, 'торшер'), E('fireplace', 'living', 2, 1, 'камин'),
    E('piano', 'living', 2, 1, 'пианино'), E('aquarium', 'living', 2, 1, 'аквариум'), E('radiator', 'living', 2, 1, 'батарея'),
    E('sideboard', 'living', 2, 1, 'сервант'), E('stereo', 'living', 1, 1, 'проигрыватель'), E('phonetable', 'living', 1, 1, 'столик с телефоном'),
    E('dining', 'living', 2, 2, 'обеденный стол'), E('clock', 'living', 1, 1, 'напольные часы'), E('cat', 'living', 1, 1, 'лежанка с котом'),
  ]],
  ['Спальня и детская', [
    E('bed', 'bedroom', 2, 3, 'кровать'), E('nightstand', 'bedroom', 1, 1, 'тумбочка'), E('wardrobe', 'bedroom', 2, 1, 'платяной шкаф'),
    E('dresser', 'bedroom', 2, 1, 'комод'), E('mirror', 'bedroom', 1, 1, 'зеркало'), E('closet', 'bedroom', 3, 1, 'гардероб'),
    E('chest', 'bedroom', 2, 1, 'сундук'), E('laundry', 'bedroom', 1, 1, 'куча белья'), E('toys', 'bedroom', 1, 1, 'игрушки'),
    E('single', 'bedroom', 1, 2, 'односпальная кровать'), E('crib', 'bedroom', 1, 1, 'детская кроватка'), E('ironing', 'bedroom', 2, 1, 'гладильная доска'),
    E('vanitytable', 'bedroom', 2, 1, 'туалетный столик'), E('hamper', 'bedroom', 1, 1, 'корзина для белья'),
  ]],
  ['Кухня', [
    E('fridge', 'kitchen', 1, 1, 'холодильник'), E('counter', 'kitchen', 1, 1, 'столешница'), E('sink', 'kitchen', 1, 1, 'мойка'),
    E('stove', 'kitchen', 1, 1, 'плита'), E('table', 'kitchen', 2, 2, 'стол со скатертью'), E('chair', 'kitchen', 1, 1, 'стул'),
    E('bin', 'kitchen', 1, 1, 'мусорное ведро'), E('jars', 'kitchen', 2, 1, 'полка с банками'),
    E('dishwasher', 'kitchen', 1, 1, 'посудомойка'), E('micro', 'kitchen', 1, 1, 'столешница с микроволновкой'), E('kettle', 'kitchen', 1, 1, 'столешница с чайником'),
  ]],
  ['Ванная', [
    E('toilet', 'bathroom', 1, 1, 'унитаз'), E('basin', 'bathroom', 1, 1, 'раковина'), E('shower', 'bathroom', 1, 1, 'душ'),
    E('bathtub', 'bathroom', 2, 1, 'ванна'), E('washer', 'bathroom', 1, 1, 'стиральная машина'), E('bucket', 'bathroom', 1, 1, 'ведро со шваброй'),
    E('towels', 'bathroom', 1, 1, 'полотенцесушитель'), E('cabinet', 'bathroom', 1, 1, 'шкафчик'),
  ]],
  ['Прихожая, кладовка, кабинет', [
    E('coats', 'hall', 1, 1, 'вешалка с пальто'), E('shoes', 'hall', 2, 1, 'обувь'), E('umbrella', 'hall', 1, 1, 'зонты'),
    E('screen', 'hall', 1, 1, 'ширма'), E('bike', 'hall', 2, 1, 'велосипед'), E('hallbench', 'hall', 2, 1, 'скамья в прихожей'),
    E('boxes', 'storage', 2, 1, 'коробки'), E('pipes', 'storage', 2, 1, 'трубы'), E('boiler', 'storage', 1, 1, 'бойлер'),
    E('desk', 'studio', 2, 1, 'письменный стол'), E('desk', 'study', 2, 2, 'стол с компьютером', { look: 'pcdesk' }), E('ladder', 'storage', 1, 1, 'стремянка'), E('cellar', 'storage', 1, 1, 'люк в подпол'),
    E('stairs', 'hall', 1, 3, 'лестница'), E('furs', 'hall', 2, 1, 'шкаф с шубами'), E('toolbench', 'storage', 2, 1, 'верстак'),
  ]],
  ['Бар, кафе, ресторан, закусочная', [
    E('stool', 'bar', 1, 1, 'барный стул', { bk: 'bar' }), E('booth', 'diner', 2, 1, 'диванчик', { bk: 'diner' }),
    E('dtable', 'diner', 2, 2, 'стол закусочной', { bk: 'diner' }), E('btable', 'bar', 2, 2, 'барный стол', { bk: 'bar' }),
    E('rtable', 'restaurant', 2, 2, 'стол ресторана', { bk: 'restaurant' }), E('table2', 'restaurant', 1, 1, 'столик на двоих', { bk: 'restaurant' }),
    E('pool', 'bar', 2, 3, 'бильярд', { bk: 'bar' }), E('jukebox', 'bar', 1, 1, 'музыкальный автомат', { bk: 'bar' }),
    E('podium', 'restaurant', 1, 1, 'стойка метрдотеля', { bk: 'restaurant' }), E('register', 'diner', 1, 1, 'касса', { bk: 'diner' }),
    E('backbar', 'bar', 1, 1, 'полки с бутылками', { bk: 'bar' }), E('till', 'bar', 1, 1, 'касса бара', { bk: 'bar' }),
    E('espresso', 'cafe', 1, 1, 'кофемашина', { bk: 'cafe' }), E('piecase', 'diner', 1, 1, 'витрина с пирогами', { bk: 'diner' }),
    E('taps', 'bar', 1, 1, 'пивные краны', { bk: 'bar' }), E('barcounter', 'bar', 1, 1, 'барная стойка', { bk: 'bar' }),
    E('dcounter', 'diner', 1, 1, 'стойка закусочной', { bk: 'diner' }), E('rchair', 'restaurant', 1, 1, 'стул ресторана', { bk: 'restaurant' }),
    E('range', 'kitchen', 1, 1, 'проф. плита', { bk: 'restaurant' }), E('ssink', 'kitchen', 1, 1, 'проф. мойка', { bk: 'restaurant' }),
    E('cfridge', 'kitchen', 1, 1, 'проф. холодильник', { bk: 'restaurant' }), E('prep', 'kitchen', 1, 1, 'разделочный стол', { bk: 'restaurant' }),
    E('darts', 'bar', 1, 1, 'дартс', { bk: 'bar' }), E('arcade', 'bar', 1, 1, 'игровой автомат', { bk: 'bar' }),
    E('winerack', 'restaurant', 2, 1, 'винный стеллаж', { bk: 'restaurant' }), E('coatstand', 'restaurant', 1, 1, 'стойка-вешалка', { bk: 'restaurant' }),
    E('menuboard', 'cafe', 2, 1, 'меловое меню', { bk: 'cafe' }), E('cakestand', 'cafe', 1, 1, 'витрина с выпечкой', { bk: 'cafe' }),
  ]],
  ['Магазин, рынок, вокзал, прачечная', [
    E('cooler', 'shop', 1, 1, 'холодильник с напитками', { bk: 'shop' }), E('gondola', 'shop', 2, 1, 'стеллаж с товаром', { bk: 'shop' }),
    E('checkout', 'shop', 1, 1, 'касса магазина', { bk: 'shop' }), E('rack', 'mall', 2, 1, 'витрина в торговом центре', { bk: 'mall' }),
    E('kiosk', 'mall', 2, 2, 'киоск', { bk: 'mall' }), E('stall', 'market', 2, 2, 'прилавок рынка', { bk: 'market' }),
    E('crates', 'market', 1, 1, 'ящики', { bk: 'market' }), E('crates2', 'storage', 2, 1, 'пластиковые ящики', { bk: 'restaurant' }),
    E('shelving', 'storage', 2, 1, 'стеллаж склада', { bk: 'office' }), E('sbench', 'station', 3, 1, 'скамья вокзала', { bk: 'bus' }),
    E('timetable', 'station', 3, 1, 'табло', { bk: 'bus' }), E('vending', 'station', 1, 1, 'автомат с напитками', { bk: 'bus' }),
    E('ticket', 'station', 1, 1, 'билетная касса', { bk: 'bus' }), E('mbench', 'mall', 2, 1, 'скамья ТЦ', { bk: 'mall' }),
    E('magrack', 'shop', 1, 1, 'стойка с газетами', { bk: 'shop' }), E('atm', 'shop', 1, 1, 'банкомат', { bk: 'shop' }),
    E('dryer', 'laundry', 1, 1, 'сушильная машина', { bk: 'laundry' }), E('folding', 'laundry', 2, 1, 'стол для белья', { bk: 'laundry' }),
    E('cart', 'laundry', 1, 1, 'тележка для белья', { bk: 'laundry' }), E('washer', 'laundry', 1, 1, 'стиралка прачечной', { bk: 'laundry' }),
  ]],
  ['Офис, больница, полиция, суд, туалеты', [
    E('odesk', 'office', 2, 1, 'офисный стол', { bk: 'office' }), E('filing', 'office', 2, 1, 'картотека', { bk: 'office' }),
    E('ochair', 'office', 1, 1, 'офисное кресло', { bk: 'office' }), E('printer', 'office', 1, 1, 'принтер', { bk: 'office' }),
    E('coffee', 'office', 1, 1, 'кофейный уголок', { bk: 'office', look: 'coffee' }), E('water', 'office', 1, 1, 'кулер', { bk: 'office' }),
    E('board', 'precinct', 3, 1, 'доска', { bk: 'police' }), E('pdesk', 'precinct', 2, 1, 'стол полицейского', { bk: 'police' }),
    E('fdesk', 'precinct', 1, 1, 'дежурный за стойкой', { bk: 'police' }), E('scounter', 'precinct', 1, 1, 'стойка приёма', { bk: 'police' }),
    E('gate', 'precinct', 1, 1, 'калитка', { bk: 'police' }), E('mat', 'precinct', 1, 1, 'коврик у двери', { bk: 'police' }),
    E('cot', 'cells', 2, 1, 'нары', { bk: 'police' }), E('steelwc', 'cells', 1, 1, 'унитаз с умывальником', { bk: 'police' }), E('celltable', 'cell', 1, 1, 'стол с табуретом в камере', { bk: 'prison' }),
    E('bars', 'cells', 1, 1, 'решётка', { bk: 'police' }), E('bardoor', 'cells', 1, 1, 'дверь камеры', { bk: 'police' }),
    E('itable', 'interview', 2, 1, 'стол допроса', { bk: 'police' }), E('camera', 'interview', 1, 1, 'камера', { bk: 'police' }),
    E('hbed', 'ward', 1, 2, 'больничная койка', { bk: 'hospital' }), E('gurney', 'reception', 2, 1, 'каталка', { bk: 'hospital' }),
    E('medcab', 'ward', 1, 1, 'аптечка', { bk: 'hospital' }), E('wbench', 'reception', 3, 1, 'скамья ожидания', { bk: 'hospital' }),
    E('cross', 'reception', 1, 1, 'знак креста', { bk: 'hospital' }), E('ivstand', 'ward', 1, 1, 'капельница', { bk: 'hospital' }),
    E('wardscreen', 'ward', 2, 1, 'ширма в палате', { bk: 'hospital' }),
    E('judge', 'courtroom', 4, 1, 'стол судьи', { bk: 'court' }), E('witness', 'courtroom', 1, 1, 'место свидетеля', { bk: 'court' }),
    E('ctable', 'courtroom', 3, 1, 'стол сторон', { bk: 'court' }), E('pew', 'courtroom', 3, 1, 'скамья для публики', { bk: 'court' }),
    E('rail', 'courtroom', 1, 1, 'барьер', { bk: 'court' }), E('arch', 'lobby', 1, 1, 'рамка металлоискателя', { bk: 'court' }),
    E('xray', 'lobby', 3, 1, 'интроскоп', { bk: 'court' }), E('flag', 'courtroom', 1, 1, 'флаг', { bk: 'court' }),
    E('wcstall', 'wc', 1, 1, 'кабинка', { bk: 'office' }), E('urinal', 'wc', 1, 1, 'писсуар', { bk: 'office' }),
    E('vanity', 'wc', 1, 1, 'раковина с зеркалом', { bk: 'office' }), E('wctoilet', 'wc', 1, 1, 'унитаз служебный', { bk: 'office' }),
    E('wcbasin', 'wc', 1, 1, 'раковина служебная', { bk: 'office' }),
    E('meeting', 'office', 2, 2, 'стол переговоров', { bk: 'office' }), E('safe', 'office', 1, 1, 'сейф', { bk: 'office' }),
    E('lockers', 'office', 2, 1, 'шкафчики', { bk: 'office' }), E('freezer', 'shop', 2, 1, 'морозильный ларь', { bk: 'shop' }),
    E('baskets', 'shop', 1, 1, 'корзины для покупок', { bk: 'shop' }), E('wheelchair', 'ward', 1, 1, 'кресло-каталка', { bk: 'hospital' }),
  ]],
  ['Участок: детективы, улики, лаборатория, оружейная', [
    ...([['cubicle', 'bureau', 3, 1, 'место детектива'], ['cubicle2', 'bureau', 3, 1, 'место детектива 2'], ['cubicle3', 'bureau', 3, 1, 'место детектива 3'], ['mydesk', 'bureau', 3, 1, 'свой стол'],
      ['cubside', 'bureau', 1, 1, 'перегородка с тумбой'], ['caseboard', 'bureau', 4, 1, 'доска расследования'], ['chiefdesk', 'chief', 3, 1, 'стол шефа'], ['glasswall', 'chief', 2, 1, 'стеклянная стена'],
      ['mirrorglass', 'interview', 3, 1, 'зеркало допросной'], ['obsdesk', 'observe', 3, 1, 'пульт записи'], ['folders', 'storage', 5, 1, 'архив дел'], ['citymap', 'briefing', 3, 1, 'карта района'],
      ['wanted', 'precinct', 2, 1, 'розыск'], ['heightwall', 'precinct', 2, 1, 'ростомер'], ['gunrack', 'armoury', 3, 1, 'стойка с оружием'], ['ammobox', 'armoury', 2, 1, 'патроны'],
      ['guncounter', 'armoury', 1, 1, 'выдача оружия'], ['vests', 'armoury', 1, 1, 'бронежилеты'], ['lockbench', 'locker', 2, 1, 'скамья раздевалки'], ['labbench', 'crimelab', 4, 1, 'лабораторный стол'],
      ['fumehood', 'crimelab', 2, 1, 'вытяжной шкаф'], ['drycab', 'crimelab', 1, 1, 'сушка улик'], ['examtable', 'crimelab', 2, 2, 'стол осмотра'], ['labpc', 'crimelab', 2, 1, 'анализатор'],
      ['watertank', 'ballistics', 2, 1, 'бак для отстрела'], ['compmicro', 'ballistics', 2, 1, 'сравнительный микроскоп'], ['gunbench', 'ballistics', 3, 1, 'стол оружейника'], ['evlockers', 'evidence', 3, 1, 'ячейки для улик'],
      ['evcounter', 'evidence', 2, 1, 'приём улик'], ['evcounter2', 'evidence', 2, 1, 'приём улик 2'], ['evrack', 'evidence', 4, 1, 'стеллаж улик'], ['evrack2', 'evidence', 3, 1, 'стеллаж улик 2']] as [string, RoomType, number, number, string][])
      .map(([k, room, w, d, name]) => E(k, room, w, d, name, { bk: 'police' })),
  ]],
];

const q = new URLSearchParams(location.search);
const Z = Number(q.get('z') ?? 3);
const only = q.get('only');
const kinds = q.get('k')?.split(',');
const variants = Number(q.get('v') ?? 1);

/** A building of one room, walls all round, the piece against the north wall in the middle. */
function roomWith(e: Entry, v: number): Building {
  const W = e.w + 4;
  const H = e.d + 3;
  const t = new Uint8Array(W * H).fill(FT.WALL);
  const room = new Int16Array(W * H).fill(-1);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { t[y * W + x] = FT.FLOOR; room[y * W + x] = 0; }
  const x = 2;
  const furn: Furn[] = [{ kind: e.kind, look: e.look, x, y: 1, w: e.w, h: e.d, side: e.side ?? 'N', blocks: true, v } as Furn];
  const f: Floor = { t, room, rooms: [{ x: 1, y: 1, w: W - 2, h: H - 2, type: e.room, unit: v }], furn, solid: new Uint8Array(W * H) };
  return {
    id: 1, x: 0, y: 0, w: W, h: H, front: 'S', kind: e.bk ?? 'flat', floors: [f], door: { x: 0, y: 0 }, stairs: [], stair: null,
    name: '', address: '', sign: null, roof: '#333', open: null, units: [],
  };
}

const root = document.getElementById('root')!;
// Picked by kind: all in one row, in the order asked, no group headings.
const groups: [string, Entry[]][] = kinds
  ? [['', kinds.flatMap((k) => GROUPS.flatMap(([, l]) => l).filter((e) => (e.look ?? e.kind) === k).slice(0, 1))]]
  : GROUPS;
for (const [title, list] of groups) {
  if (only && !title.toLowerCase().includes(only.toLowerCase())) continue;
  const shown = list;
  if (!shown.length) continue;
  if (title) {
    const h = document.createElement('h2');
    h.textContent = title;
    root.append(h);
  }
  const grid = document.createElement('div');
  grid.className = 'grid';
  root.append(grid);
  for (const e of shown)
    for (let v = 0; v < variants; v++) {
      const b = roomWith(e, v);
      const src = paintFloor(b, 0);
      const c = document.createElement('canvas');
      c.width = src.width * Z;
      c.height = src.height * Z;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, c.width, c.height);
      const cell = document.createElement('div');
      cell.className = 'cell';
      const s = document.createElement('span');
      s.textContent = variants > 1 ? `${e.name} ${v + 1}` : e.name;
      cell.append(c, s);
      grid.append(cell);
    }
}
void T;

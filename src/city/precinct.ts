/**
 * The police station's upper floors, drawn to a plan (docs/blueprint-precinct.md): the detectives on the
 * second, the property room, the crime laboratory and the armoury on the third. The station is always
 * 16 × 24 with its corridor at column 7 (gen.ts layPoliceBlock), so the plans are laid as drawn.
 * Canonical: the street at the bottom; gen.ts turns them over for a station that faces north.
 *
 * `#` a wall, `w` a window, `+` a door, `S` the stairs, a letter: the room it stands for in `rooms`.
 */
import type { Side } from '../core/types';
import type { RoomType } from './gen';

/** kind, x, y, where its back is, w, h; `floor`: lies or hangs, never in the way. */
export type Piece = [kind: string, x: number, y: number, side: Side, w?: number, h?: number, floor?: boolean];
export interface StationFloor { plan: string[]; rooms: Record<string, RoomType>; pieces: Piece[] }

/** Four cubicles, two and two back to back, from (x, y): the chair rows are y and y + 3. `out`: the side their backs are to. */
const pod = (x: number, y: number, out: 'W' | 'E', mine = false): Piece[] => {
  const p: Piece[] = [];
  [x, x + 3].forEach((cx, i) => {
    const wing = out === 'W' ? cx : cx + 2;
    const looks = ['cubicle', 'cubicle2', 'cubicle3'];
    const n = (out === 'W' ? 0 : 2) + i;
    p.push(['chair', cx + 1, y, 'N'], ['cubside', wing, y, out], [looks[n % 3], cx, y + 1, 'S', 3, 1]);
    p.push([mine && i === 1 ? 'mydesk' : looks[(n + 1) % 3], cx, y + 2, 'N', 3, 1], ['cubside', wing, y + 3, out], ['chair', cx + 1, y + 3, 'S']);
  });
  return p;
};

/** The detectives: the bureau with its cubicles and case board, the chief, briefings, interviews. */
const DETECTIVES: StationFloor = {
  plan: [
    '################',
    '#IIIII#SS#FFFFF#',
    '#IIIII#SS#FFFFF#',
    '#IIIII#SS#FFFFF#',
    '#IIIII+HH+FFFFF#',
    '#######HH#######',
    '#OOOOO#HH#WW#VV#',
    '#OOOOO+HH#WW#VV#',
    '#OOOOO#HH#WW#VV#',
    '########+#+###+#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBB#',
    '###+####+#######',
    '#CCCCC#RRRRRRRR#',
    '#CCCCC#RRRRRRRR#',
    '#CCCCC#RRRRRRRR#',
    '#CCCCC#RRRRRRRR#',
    '#CCCCC#RRRRRRRR#',
    '################',
  ],
  rooms: { I: 'interview', O: 'observe', F: 'storage', W: 'wc', V: 'wc', H: 'hall', B: 'bureau', C: 'chief', R: 'briefing' },
  pieces: [
    // Interviews: the suspect faces the glass, the detectives have their backs to it.
    ['itable', 3, 2, 'N', 2, 1], ['chair', 3, 1, 'N'], ['chair', 3, 3, 'S'], ['chair', 4, 3, 'S'],
    ['camera', 1, 1, 'N', 1, 1, true], ['mirrorglass', 2, 5, 'S', 3, 1, true],
    // Behind the glass: the recording desk, two to watch.
    ['obsdesk', 2, 6, 'N', 3, 1], ['chair', 2, 7, 'S'], ['chair', 4, 7, 'S'], ['filing', 1, 6, 'W'],
    // Closed and cold cases.
    ['folders', 10, 1, 'N', 5, 1], ['folders', 12, 4, 'S', 3, 1], ['boxes', 14, 2, 'E'],
    // The bureau.
    ['filing', 1, 10, 'N'], ['caseboard', 2, 10, 'N', 4, 1], ['printer', 6, 10, 'N'],
    ['water', 11, 10, 'N'], ['coffeept', 12, 10, 'N'], ['plant', 13, 10, 'N'],
    ...pod(1, 12, 'W', true), ...pod(9, 12, 'E'),
    ['coatstand', 14, 16, 'E'], ['filing', 1, 16, 'W'],
    // The chief, behind glass, his back to the street.
    ['glasswall', 1, 17, 'N', 2, 1, true], ['glasswall', 4, 17, 'N', 2, 1, true],
    ['rug', 2, 19, 'N', 3, 2, true], ['chiefdesk', 2, 20, 'N', 3, 1], ['chair', 3, 21, 'S'], ['chair', 2, 19, 'N'], ['chair', 4, 19, 'N'],
    ['bookshelf', 5, 19, 'E', 1, 2], ['flag', 1, 22, 'S'], ['plant', 5, 22, 'S'], ['safe', 5, 21, 'E'],
    // Briefings: rows of chairs facing the lectern and the board, the district on the wall.
    ['citymap', 10, 18, 'N', 3, 1, true], ['board', 14, 19, 'E', 1, 3], ['podium', 12, 20, 'N'],
    ...[19, 20, 21, 22].flatMap((y): Piece[] => [['chair', 8, y, 'W'], ['chair', 10, y, 'W']]), ['flag', 14, 22, 'S'],
  ],
};

/** The third: property room, crime laboratory, firearms bench, armoury, lockers, the staff's kitchen. */
const SUPPORT: StationFloor = {
  plan: [
    '################',
    '#AAAAA#SS#KKKKK#',
    '#AAAAA##S#KKKKK#',
    '#AAAAA##S#KKKKK#',
    '#AAAAA+HH+KKKKK#',
    '#######HH#######',
    '#WWWWW#HH#LLLLL#',
    '#WWWWW+HH+LLLLL#',
    '#WWWWW#HH#LLLLL#',
    '#######HH#######',
    '#XXXXX#HH#EEEEE#',
    '#XXXXX#HH+EEEEE#',
    '#XXXXX+HH#EEEEE#',
    '#XXXXX#HH#EEEEE#',
    '#XXXXX#HH#EEEEE#',
    '#XXXXX#HH#EEEEE#',
    '#XXXXX#HH#EEEEE#',
    '###+###HH#EEEEE#',
    '#GGGGG#HH#EEEEE#',
    '#GGGGG#HH#EEEEE#',
    '#GGGGG+HH#EEEEE#',
    '#GGGGG#HH#EEEEE#',
    '#GGGGG#HH#EEEEE#',
    '################',
  ],
  rooms: { A: 'armoury', K: 'breakroom', W: 'wc', L: 'locker', H: 'hall', X: 'crimelab', G: 'ballistics', E: 'evidence' },
  pieces: [
    // The armoury: weapons handed over the counter, everything else behind the bars.
    ['gunrack', 1, 1, 'N', 3, 1], ['gunrack', 1, 2, 'W', 1, 2], ['ammobox', 1, 4, 'S', 2, 1],
    ['bars', 4, 1, 'E'], ['guncounter', 4, 2, 'W'], ['bars', 4, 3, 'E'], ['bardoor', 4, 4, 'E', 1, 1, true], ['vests', 5, 1, 'N'], ['camera', 5, 1, 'E', 1, 1, true],
    // The staff's kitchen.
    ['counter', 10, 1, 'N'], ['sink', 11, 1, 'N'], ['micro', 12, 1, 'N'], ['fridge', 13, 1, 'N'], ['vending', 14, 1, 'N'],
    ['chair', 11, 3, 'W'], ['table2', 12, 3, 'N'], ['chair', 13, 3, 'E'], ['plant', 14, 4, 'S'],
    // Lockers down both walls, a bench between.
    ['lockers', 10, 6, 'N', 5, 1], ['lockers', 11, 8, 'S', 4, 1], ['lockbench', 13, 7, 'N', 2, 1],
    // The laboratory: benches by the windows, the hood and the drying cabinet, the table under its lamp.
    ['fumehood', 1, 10, 'N', 2, 1], ['drycab', 3, 10, 'N'], ['drycab', 4, 10, 'N'], ['ssink', 5, 10, 'N'],
    ['labbench', 1, 12, 'W', 1, 4], ['examtable', 3, 13, 'N', 2, 2], ['labpc', 5, 14, 'E', 1, 2], ['medcab', 5, 16, 'E'],
    // Firearms: the water tank a bullet is fired into, the comparison microscope, the bench of guns and casings.
    ['watertank', 1, 18, 'N', 2, 1], ['filing', 5, 18, 'E'], ['compmicro', 1, 20, 'W', 1, 2], ['chair', 2, 20, 'E'], ['gunbench', 1, 22, 'S', 3, 1],
    // Property: handed in over the counter, the cage behind it, the racks behind that.
    ['evlockers', 11, 10, 'N', 3, 1], ['camera', 14, 10, 'E', 1, 1, true],
    ['evcounter', 10, 12, 'S', 2, 1], ['evcounter2', 12, 12, 'S', 2, 1], ['bardoor', 14, 12, 'N', 1, 1, true],
    ['chair', 11, 13, 'S'], ['filing', 10, 13, 'W'],
    ['bars', 10, 14, 'S', 3, 1], ['bardoor', 13, 14, 'S', 1, 1, true], ['bars', 14, 14, 'S'],
    ['evrack', 10, 16, 'W', 1, 4], ['evrack2', 10, 20, 'W', 1, 3], ['evrack2', 14, 15, 'E', 1, 4], ['evrack', 14, 19, 'E', 1, 4],
    ['evrack', 12, 16, 'W', 1, 5], ['safe', 12, 22, 'S'],
    // The corridor.
    ['wbench', 7, 14, 'W', 1, 2], ['plant', 7, 21, 'W'], ['water', 8, 18, 'E'], ['wanted', 7, 17, 'W', 1, 2, true],
  ],
};

/**
 * The police garage at the far end of the station's car park: a lift, a patrol car ready by the gate, one
 * with its bonnet up; the bench, tyres and air along the back, a WC. The gate opens onto the drive between
 * the rows of bays (columns 4–8 of the park), the staff door beside it.
 */
export const GARAGE: StationFloor & { gate: { x0: number; x1: number }; door: number } = {
  plan: [
    '##############',
    '#GGGGGGGGG#WW#',
    '#GGGGGGGGG#WW#',
    '#GGGGGGGGG##+#',
    '#GGGGGGGGGGGG#',
    'wGGGGGGGGGGGGw',
    '#GGGGGGGGGGGG#',
    'wGGGGGGGGGGGGw',
    '#GGGGGGGGGGGG#',
    '#GGGGGGGGGGGG#',
    '#GGGGGGGGGGGG#',
    '###+######w#w#',
  ],
  rooms: { G: 'garage', W: 'wc' },
  gate: { x0: 5, x1: 8 },
  door: 3,
  pieces: [
    ['oilstain', 6, 8, 'N', 2, 2, true], ['oilstain', 4, 3, 'N', 2, 2, true],
    ['glift', 2, 4, 'N', 2, 4], ['gpatrol', 6, 5, 'S', 2, 4], ['gopen', 10, 5, 'N', 2, 4],
    ['workbench', 1, 1, 'N', 3, 1], ['toolwall', 1, 1, 'N', 3, 1, true], ['toolchest', 4, 1, 'N'], ['tyrerack', 5, 1, 'N', 3, 1], ['compressor', 8, 1, 'N'], ['oildrums', 9, 1, 'N'],
    ['hoist', 9, 5, 'N'], ['toolchest', 4, 8, 'E'], ['gshelf', 1, 9, 'W', 1, 2], ['tyres', 9, 10, 'S'],
    ['chair', 11, 9, 'N'], ['desk', 11, 10, 'S', 2, 1],
  ],
};

/** By level; the ground floor (the public area, the squad room, custody) is laid by gen.ts. */
export const STATION: Record<number, StationFloor> = { 1: DETECTIVES, 2: SUPPORT };

/** What the ground floor gets on top of its set (canonical, as above). */
export const GROUND_EXTRAS: Piece[] = [
  ['wanted', 11, 22, 'S', 2, 1, true], ['vending', 4, 22, 'S'], ['flag', 14, 15, 'E'], ['lockers', 14, 12, 'E', 1, 3], ['heightwall', 1, 13, 'W', 1, 2, true],
];

/** The rooms' names, for the line that says where he is. */
export const STATION_ROOMS: Partial<Record<RoomType, string>> = {
  precinct: 'дежурная часть', cells: 'камеры', interview: 'допросная', observe: 'комната наблюдения', bureau: 'отдел детективов', chief: 'кабинет шефа',
  briefing: 'комната инструктажа', evidence: 'хранилище улик', crimelab: 'лаборатория', ballistics: 'баллистика', armoury: 'оружейная',
  locker: 'раздевалка', breakroom: 'комната отдыха', storage: 'архив',
};

/**
 * Who is on duty upstairs, round the clock in two shifts: the title (a uniform goes with some, see
 * JOB_UNIFORMS), the floor, his tile in the plan and the side his back is to. `day`: by day only.
 * `rounds`: gets up now and then, to the case board or for a coffee.
 */
export interface Post { he: string; she: string; f: number; x: number; y: number; side: Side; sit: boolean; act: 'pc' | 'work' | 'serve'; day?: boolean; rounds?: boolean }
const detective = (x: number, y: number, side: Side): Post => ({ he: 'детектив', she: 'детектив', f: 1, x, y, side, sit: true, act: 'pc', rounds: true });
export const POSTS: Post[] = [
  detective(2, 12, 'N'), detective(5, 12, 'N'), detective(10, 15, 'S'), detective(13, 12, 'N'),
  { he: 'начальник отдела', she: 'начальница отдела', f: 1, x: 3, y: 21, side: 'S', sit: true, act: 'pc', day: true },
  { he: 'полицейский, хранилище улик', she: 'полицейская, хранилище улик', f: 2, x: 11, y: 13, side: 'S', sit: true, act: 'serve' },
  { he: 'судмедэксперт', she: 'судмедэксперт', f: 2, x: 2, y: 13, side: 'E', sit: false, act: 'work' },
  { he: 'судмедэксперт, баллистика', she: 'судмедэксперт, баллистика', f: 2, x: 2, y: 20, side: 'E', sit: true, act: 'work' },
  { he: 'полицейский, оружейная', she: 'полицейская, оружейная', f: 2, x: 3, y: 2, side: 'W', sit: false, act: 'serve' },
];
/** The mechanics: one at the lift round the clock, by day another under the open bonnet. */
export const GARAGE_POSTS: Post[] = [
  { he: 'механик', she: 'механик', f: 0, x: 4, y: 6, side: 'E', sit: false, act: 'work' },
  { he: 'механик', she: 'механик', f: 0, x: 10, y: 4, side: 'N', sit: false, act: 'work', day: true },
];
/** Where a detective goes when he gets up: the case board, the coffee. */
export const ROUNDS: { x: number; y: number; side: Side }[] = [{ x: 3, y: 11, side: 'S' }, { x: 4, y: 11, side: 'S' }, { x: 12, y: 11, side: 'S' }, { x: 11, y: 11, side: 'S' }];

/** What the detective himself uses (floor, piece, what E does there). */
export type StationUse = 'desk' | 'board' | 'evidence';
export const USES: Record<string, StationUse> = { mydesk: 'desk', caseboard: 'board', evcounter: 'evidence', evcounter2: 'evidence' };

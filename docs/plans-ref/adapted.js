// Real plans adapted to our grid: a tile is 1.2 m, a wall is a whole tile, every room walkable.
// Outer walls included. `#` wall, `=` window, `+` door, `D` garage door, `G` the common stair hall
// (outside the flat), letters rooms: H hall, L living, E dining, K kitchen, B C D M bedrooms,
// W V bathrooms, S studio room, R garage, ^ stairs. Street at the bottom.
export const ROOM = { H: 'hall', L: 'living', E: 'dining', K: 'kitchen', B: 'bedroom', C: 'bedroom', N: 'bedroom', M: 'bedroom', O: 'study', W: 'bathroom', V: 'bathroom', S: 'studio', R: 'garage', '^': 'stairs' };

export const ADAPTED = [
  {
    id: 'studio', title: 'Студия, около 40 м²', from: 'типовая студия из дома с коридором (около 15% квартир в городском доме): комната, кухня-ниша у входа, ванная',
    lines: [
      '#==##==##',
      '#SSSSSSS#',
      '=SSSSSSS#',
      '#SSSSSSS#',
      '#SSSSSSS#',
      '#####+###',
      '#KKK+HHH+G',
      '=KKK#HHH#',
      '#KKK##+##',
      '#KKK#WWW#',
      '#####WWW#',
      '#########',
    ],
  },
  {
    id: 'one-bed', title: '1 спальня (Unit A)', from: 'квартира A из дома на 4 квартиры на этаже',
    lines: [
      '#=##=##=##==#',
      '#BBBB#WW#KKK#',
      '=BBBB#WW#KKK#',
      '#BBBB#WW#KKK#',
      '#BBBB#WW#KKK#',
      '###+###+##+##',
      '#HHHHHHHHHHH+G',
      '#HHHHHHHHHHH#G',
      '#######+#####',
      '#LLLLLLLLLLL#',
      '=LLLLLLLLLLL=',
      '#LLLLLLLLLLL#',
      '#LLLLLLLLLLL#',
      '##==##==##==#',
    ],
  },
  {
    id: 'two-bed', title: '2 спальни (Unit B / D)', from: 'квартиры B и D',
    lines: [
      '#=##=##=##==##',
      '#BBBB#WW#KKKK#',
      '=BBBB#WW#KKKK#',
      '#BBBB#WW#KKKK#',
      '#BBBB#WW#KKKK#',
      '###+###+##+###',
      '#HHHHHHHHHHHH+G',
      '#HHHHHHHHHHHH#G',
      '###+####+#####',
      '#CCCC#LLLLLLL#',
      '=CCCC#LLLLLLL=',
      '#CCCC#LLLLLLL#',
      '#CCCC#LLLLLLL#',
      '##=###==##==##',
    ],
  },
  {
    id: 'three-bed', title: '2 спальни, кабинет, 2 ванные (Unit C)', from: 'квартира C',
    lines: [
      '#=##=##=##=###==##',
      '#BBBB#WW#KKK#OOOO#',
      '=BBBB#WW#KKK#OOOO=',
      '#BBBB#WW#KKK#OOOO#',
      '#BBBB#WW#KKK#OOOO#',
      '###+###+##+###+###',
      '#HHHHHHHHHHHHHHHH+G',
      '#HHHHHHHHHHHHHHHH#G',
      '###+#####+#####+##',
      '#CCCC#LLLLLLL#VVV#',
      '=CCCC#LLLLLLL#VVV#',
      '#CCCC#LLLLLLL#VVV#',
      '#CCCC#LLLLLLL#VVV#',
      '##=###==##==######',
    ],
  },
  {
    id: 'ranch', title: 'Одноэтажный дом, 3 спальни, гараж на 2 машины', from: 'одноэтажный дом 16 × 18 м: хозяйская спальня с ванной, кухня у гаража, гостиная по центру, детские спальни в другом крыле',
    lines: [
      '#==##==###==####==##===#',
      '#MMMMMM#LLLLLLL#HH#CCCC#',
      '=MMMMMM#LLLLLLL#HH+CCCC=',
      '#MMMMMM+LLLLLLL+HH#CCCC#',
      '##+#####LLLLLLL#HH#CCCC#',
      '#VV#####LLLLLLL#HH######',
      '#VV#KKK#LLLLLLL#HH+WWWW#',
      '=VV#KKK+LLLLLLL#HH#WWWW=',
      '####KKK######+##HH######',
      '#####+##EEEE#HH#HH#BBBB#',
      '#RRRRRR#EEEE#HH#HH#BBBB#',
      '#RRRRRR#EEEE+HH+HH+BBBB=',
      '#RRRRRR#EEEE#HH#HH#BBBB#',
      '#RRRRRR#EEEE#HH#HH#BBBB#',
      '#DDDDDD##=###+######==##',
    ],
  },
];

/** Checks a plan: rectangle rooms, every room reached from the front door, bathrooms and bedrooms one door. */
export function check(p) {
  const L = p.lines, H = L.length, W = Math.max(...L.map((l) => l.length));
  const at = (x, y) => (L[y] ?? '')[x] ?? ' ';
  const errs = [];
  // Rooms: each letter's connected tiles must be a rectangle.
  const seen = new Set();
  const rooms = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = at(x, y);
    if (!ROOM[ch] || ch === 'G' || seen.has(`${x},${y}`)) continue;
    const q = [[x, y]], tiles = [];
    seen.add(`${x},${y}`);
    while (q.length) {
      const [a, b] = q.pop(); tiles.push([a, b]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${a + dx},${b + dy}`;
        if (!seen.has(k) && at(a + dx, b + dy) === ch) { seen.add(k); q.push([a + dx, b + dy]); }
      }
    }
    const xs = tiles.map((t) => t[0]), ys = tiles.map((t) => t[1]);
    const r = { ch, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
    if (r.w * r.h !== tiles.length) errs.push(`${ch} at ${r.x},${r.y} is not a rectangle`);
    rooms.push(r);
  }
  const roomAt = (x, y) => rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  // Doors: what each joins.
  const doors = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y) !== '+') continue;
    const pairs = [[[x - 1, y], [x + 1, y]], [[x, y - 1], [x, y + 1]]];
    for (const [[a, b], [c, d]] of pairs) {
      const r1 = roomAt(a, b), r2 = roomAt(c, d);
      const out1 = at(a, b) === 'G' || at(a, b) === ' ' || b < 0 || b >= H || a < 0, out2 = at(c, d) === 'G' || at(c, d) === ' ' || d >= H || c >= W;
      if ((r1 || out1) && (r2 || out2) && (r1 || r2)) doors.push({ a: r1 ?? 'out', b: r2 ?? 'out' });
    }
  }
  // Reach from outside.
  const reached = new Set(['out']);
  for (let k = 0; k < 20; k++) for (const d of doors) {
    if (reached.has(d.a)) reached.add(d.b);
    if (reached.has(d.b)) reached.add(d.a);
  }
  for (const r of rooms) if (r.ch !== '^' && !reached.has(r)) errs.push(`${r.ch} at ${r.x},${r.y} cannot be reached`);
  for (const r of rooms) {
    // A bedroom's own bathroom (en suite) does not count as a second way through it.
    const n = doors.filter((d) => (d.a === r || d.b === r) && !(ROOM[r.ch] === 'bedroom' && ROOM[(d.a === r ? d.b : d.a).ch] === 'bathroom')).length;
    const t = ROOM[r.ch];
    if ((t === 'bathroom' || (t === 'bedroom')) && n !== 1) errs.push(`${r.ch} at ${r.x},${r.y} has ${n} doors`);
    const min = { bedroom: [3, 3], bathroom: [2, 2], kitchen: [2, 3], living: [4, 3], studio: [4, 4], garage: [5, 4] }[t];
    if (min && !((r.w >= min[0] && r.h >= min[1]) || (r.w >= min[1] && r.h >= min[0]))) errs.push(`${r.ch} at ${r.x},${r.y} is too small (${r.w}×${r.h})`);
  }
  return { errs, rooms, w: W, h: H };
}

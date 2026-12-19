/**
 * Lab (dev only): the one mark for "E acts on this" — whatever it is (a person, an animal, a door, a car, a
 * clue). A pale chevron with a dark edge, bobbing a little over the thing; nothing else marks a target.
 */
type Ctx = CanvasRenderingContext2D;

const ROWS = [
  '.xxxxxxx.',
  'xoooooooх',
  '.xoooooх.',
  '..xooox..',
  '...xox...',
  '....x....',
].map((r) => r.replace(/х/g, 'x'));

/** The mark over a target; (sx, sy) is the screen point its tip points at. */
export function drawMark(S: Ctx, sx: number, sy: number, realT: number) {
  const X = Math.round(sx) - 4;
  const Y = Math.round(sy) - ROWS.length - 2 - Math.round((Math.sin(realT * 5) + 1) * 1.5);
  ROWS.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    S.fillStyle = c === 'x' ? 'rgba(30,18,6,0.85)' : '#ffe2a8';
    S.fillRect(X + x, Y + y, 1, 1);
  }));
}

/**
 * Where a hand takes hold on each close-up picture: the outline of the thing touched (art px of the
 * picture as drawn unmirrored), which way a fingertip lies on it, and the board's word for it.
 *
 * A print lies on its thing as a finger would: along a lever or a pipe, across a table's edge, any way on
 * a knob — and never past the thing's outline onto the door or the floor beside it (the outline clips it).
 * Fabric keeps nothing: no sofa, bed, armchair, coats or hamper.
 */

export interface Touch {
  /** The thing's outline (art px), clockwise or not. */
  poly: [number, number][];
  /** The fingertip's long axis, degrees from +x (screen y down): along an edge or a bar; null: any way (a knob, a cup). */
  a: number | null;
  /** Across a rounded thing (a lever, a pipe) the print is seen foreshortened: its width times this. */
  sq: number;
  word: string;
}

const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ellipse = (cx: number, cy: number, rx: number, ry: number, tilt = 0, n = 20): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2, c = Math.cos(tilt), s = Math.sin(tilt);
    const x = Math.cos(t) * rx, y = Math.sin(t) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c] as [number, number];
  });
const T = (poly: [number, number][], a: number | null, word: string, sq = 1): Touch => ({ poly, a, sq, word });

export const TOUCH: Record<string, Touch[]> = {
  desk: [T(rect(40, 152, 220, 184), 0, 'край письменного стола')],
  coffee: [T(rect(40, 110, 210, 126), 0, 'край журнального столика')],
  night: [T(rect(104, 96, 196, 107), 0, 'тумбочка'), T(rect(140, 115, 157, 121), 0, 'ручка ящика тумбочки', 0.8)],
  kitchen: [
    T(rect(32, 140, 228, 154), 0, 'край обеденного стола'),
    T(rect(46, 160, 96, 170), 0, 'спинка стула', 0.8), T(rect(158, 160, 210, 170), 0, 'спинка стула', 0.8),
    T([...ellipse(208, 22, 7, 7)], null, 'солонка'),
  ],
  shelf: [T(rect(24, 59, 236, 65), 0, 'полка книжного шкафа'), T(rect(24, 123, 236, 129), 0, 'полка книжного шкафа')],
  sideboard: [T(rect(26, 80, 234, 95), 0, 'крышка комода'), T(rect(72, 110, 92, 116), 0, 'ручка ящика комода', 0.8), T(rect(184, 110, 204, 116), 0, 'ручка ящика комода', 0.8)],
  stove: [
    T(rect(80, 134, 166, 152), null, 'ручки плиты'),
    T([[33, 77], [37, 83], [64, 56], [60, 51]], -46, 'ручка сковороды', 0.7),
  ],
  sink: [
    T([...rect(114, 14, 124, 52)], 90, 'кран мойки', 0.75), T(rect(124, 14, 146, 26), 0, 'кран мойки', 0.75),
    T(rect(90, 122, 170, 128), 0, 'край мойки'),
  ],
  fridge: [T(rect(183, 16, 188, 176), 90, 'дверца холодильника')],
  bin: [T([[116, 4], [140, 2], [170, 12], [200, 36], [208, 58], [196, 62], [170, 52], [140, 36], [118, 16]], 32, 'крышка ведра')],
  bathtub: [T(rect(218, 66, 254, 82), 0, 'кран ванны', 0.75), T(rect(40, 147, 220, 155), 0, 'бортик ванны')],
  shower: [T(ellipse(209, 58, 9, 8), null, 'лейка душа'), T(rect(6, 12, 16, 176), 90, 'стекло душа')],
  basin: [T(rect(106, 14, 122, 58), 90, 'кран раковины', 0.75), T(rect(60, 118, 172, 126), 0, 'край раковины')],
  toilet: [T(ellipse(121, 14, 6, 4), null, 'кнопка смыва'), T(rect(92, 54, 150, 64), 0, 'крышка унитаза')],
  washer: [T(ellipse(128, 30, 7, 7), null, 'переключатель машинки'), T(ellipse(68, 100, 25, 45), null, 'дверца машинки')],
  wardrobe: [T(rect(2, 70, 16, 112), 90, 'дверца шкафа'), T(rect(240, 70, 254, 112), 90, 'дверца шкафа')],
  door: [
    T([[45, 141], [60, 137], [90, 132], [112, 128], [124, 126], [124, 139], [110, 142], [90, 145], [60, 149], [45, 151]], -12, 'ручка двери', 0.8),
    T([[116, 40], [124, 40], [156, 56], [156, 62], [146, 66], [118, 52]], 25, 'ключ в замке', 0.8),
  ],
  cups: [T([...ellipse(147, 91, 16, 15)], null, 'вторая чашка')],
};

/**
 * How wide a fingertip's print is on each picture, art px: the picture's own scale, from the real size of
 * what is in it (a basin about 50 cm across, a cup 8 cm, a door handle 13 cm long), a print about 1.6 cm wide.
 */
export const FINGER_PX: Record<string, number> = {
  door: 9, cups: 6, bin: 5, stove: 5, fridge: 4, shower: 4.3, basin: 3.6, sink: 3.6, washer: 3.7, shelf: 3.7,
  wardrobe: 3.4, toilet: 3.3, night: 3.2, desk: 3, coffee: 3, kitchen: 3, sideboard: 3, bathtub: 3,
};

export function inPoly(poly: [number, number][], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The fingertips a print can be: whole prints made in Pixellab (lab/city/prints/*.png, white ridges on clear). */
export const FINGERS = [...Array.from({ length: 16 }, (_, i) => `one-${i}`), ...Array.from({ length: 16 }, (_, i) => `arch-${i}`)];

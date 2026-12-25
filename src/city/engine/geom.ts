/**
 * Engine: plane geometry for bodies on the map. World px throughout.
 * A body's own frame: x along it (nose +), y to its right (screen y is down, so «right» of a heading
 * (ux, uy) is (−uy, ux)).
 */

export type Pt = { x: number; y: number };

/** A point given in a body's own frame (centre x, y, angle a), in the world. */
export function toWorld(x: number, y: number, a: number, lx: number, ly: number): Pt {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: x + lx * c - ly * s, y: y + lx * s + ly * c };
}

/** A world point in a body's own frame. */
export function toLocal(x: number, y: number, a: number, p: Pt): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  const dx = p.x - x, dy = p.y - y;
  return [dx * c + dy * s, -dx * s + dy * c];
}

/** Do two turned boxes (centre, angle, half length, half width) overlap? Separating axes. */
export function boxesMeet(ax: number, ay: number, aa: number, ahl: number, ahw: number, bx: number, by: number, ba: number, bhl: number, bhw: number): boolean {
  // Too far apart whichever way they are turned: most pairs asked about are.
  const far = Math.hypot(ahl, ahw) + Math.hypot(bhl, bhw);
  if ((bx - ax) ** 2 + (by - ay) ** 2 > far * far) return false;
  for (const t of [aa, aa + Math.PI / 2, ba, ba + Math.PI / 2]) {
    const ux = Math.cos(t), uy = Math.sin(t);
    const ext = (hl: number, hw: number, a: number) => hl * Math.abs(Math.cos(a - t)) + hw * Math.abs(Math.sin(a - t));
    if (Math.abs((bx - ax) * ux + (by - ay) * uy) > ext(ahl, ahw, aa) + ext(bhl, bhw, ba)) return false;
  }
  return true;
}

/** Ease in and out with zero slope and zero curvature at both ends (smootherstep), and its slope. */
export const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
export const easeSlope = (t: number) => 30 * t * t * (1 - t) * (1 - t);

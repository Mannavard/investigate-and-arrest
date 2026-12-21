/**
 * Engine: collision shapes and the exact (narrow-phase) tests between them. A shape is placed by a
 * pose (centre x, y and angle a); a box is oriented (half length along its angle, half width across).
 */
import { boxesMeet } from './geom';

export type Shape = { k: 'circle'; r: number } | { k: 'box'; hl: number; hw: number };
export interface Pose { x: number; y: number; a: number }

export const circle = (r: number): Shape => ({ k: 'circle', r });
export const box = (hl: number, hw: number): Shape => ({ k: 'box', hl, hw });

/** The upright bounding box: [minX, minY, maxX, maxY]. */
export function aabb(s: Shape, p: Pose): [number, number, number, number] {
  if (s.k === 'circle') return [p.x - s.r, p.y - s.r, p.x + s.r, p.y + s.r];
  const c = Math.abs(Math.cos(p.a)), n = Math.abs(Math.sin(p.a));
  const ex = c * s.hl + n * s.hw;
  const ey = n * s.hl + c * s.hw;
  return [p.x - ex, p.y - ey, p.x + ex, p.y + ey];
}

/** Circle against an oriented box: the circle's centre in the box's frame, clamped to it. */
function circleBox(cx: number, cy: number, r: number, b: Pose, hl: number, hw: number): boolean {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const dx = cx - b.x, dy = cy - b.y;
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  const qx = Math.max(-hl, Math.min(hl, lx));
  const qy = Math.max(-hw, Math.min(hw, ly));
  return (lx - qx) ** 2 + (ly - qy) ** 2 < r * r;
}

/** Do the two placed shapes overlap? `pad` grows the first one (a safety margin). */
export function overlap(sa: Shape, pa: Pose, sb: Shape, pb: Pose, pad = 0): boolean {
  if (sa.k === 'circle' && sb.k === 'circle') return (pa.x - pb.x) ** 2 + (pa.y - pb.y) ** 2 < (sa.r + pad + sb.r) ** 2;
  if (sa.k === 'circle' && sb.k === 'box') return circleBox(pa.x, pa.y, sa.r + pad, pb, sb.hl, sb.hw);
  if (sa.k === 'box' && sb.k === 'circle') return circleBox(pb.x, pb.y, sb.r, pa, sa.hl + pad, sa.hw + pad);
  const A = sa as { hl: number; hw: number }, B = sb as { hl: number; hw: number };
  return boxesMeet(pa.x, pa.y, pa.a, A.hl + pad, A.hw + pad, pb.x, pb.y, pb.a, B.hl, B.hw);
}

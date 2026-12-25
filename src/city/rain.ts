/** The autumn rain: drops across the view, splashes where they land, rings on the puddles. */
import type { Ctx } from './engine/draw';
import type { City } from './gen';

interface Mark { x: number; y: number; t: number }

export class Rain {
  private drops = Array.from({ length: 420 }, (_, i) => ({ x: (i * 97.3) % 2000, y: (i * 61.7) % 1400, v: 380 + (i % 7) * 30, l: 3 + (i % 3) }));
  private splashes: Mark[] = [];
  private ripples: Mark[] = [];
  constructor(private city: City) {}

  /** `roofed`: a point (world px) the rain does not reach. */
  draw(S: Ctx, dt: number, vx: number, vy: number, sw: number, sh: number, roofed: (x: number, y: number) => boolean) {
    const { drops, splashes, ripples, city } = this;
    S.fillStyle = 'rgba(165,185,225,0.32)';
    for (const d of drops) {
      d.y += d.v * dt;
      d.x -= d.v * 0.22 * dt;
      if (d.y > sh + 10) d.y -= sh + 20;
      if (d.x < -10) d.x += sw + 20;
      if (d.y > sh + 10 || d.x > sw + 10) continue;
      const sx = d.x % (sw + 20);
      if (roofed(sx + vx, d.y + vy)) continue;
      for (let k = 0; k < d.l; k++) S.fillRect(Math.round(sx + k * 0.22), Math.round(d.y - k), 1, 1);
    }
    for (let k = 0; k < 5; k++) splashes.push({ x: Math.random() * sw + vx, y: Math.random() * sh + vy, t: 0 });
    S.fillStyle = 'rgba(170,190,230,0.28)';
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.t += dt;
      if (s.t > 0.22) { splashes.splice(i, 1); continue; }
      if (roofed(s.x, s.y)) continue;
      const r = 1 + Math.round(s.t * 10);
      const x = Math.round(s.x - vx);
      const y = Math.round(s.y - vy);
      S.fillRect(x - r, y, 1, 1); S.fillRect(x + r, y, 1, 1); S.fillRect(x, y - r, 1, 1); S.fillRect(x, y + r, 1, 1);
    }
    if (Math.random() < 0.6) {
      const p = city.puddles[Math.floor(Math.random() * city.puddles.length)];
      ripples.push({ x: p.x + (Math.random() - 0.5) * p.rx, y: p.y + (Math.random() - 0.5) * p.ry, t: 0 });
    }
    S.strokeStyle = 'rgba(160,180,225,0.28)';
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.t += dt;
      if (r.t > 0.7) { ripples.splice(i, 1); continue; }
      if (r.x + 10 <= vx || r.y + 10 <= vy || r.x - 10 >= vx + sw || r.y - 10 >= vy + sh) continue;
      S.beginPath();
      S.ellipse(Math.round(r.x - vx) + 0.5, Math.round(r.y - vy) + 0.5, 1 + r.t * 7, 0.5 + r.t * 3.5, 0, 0, Math.PI * 2);
      S.stroke();
    }
  }
}

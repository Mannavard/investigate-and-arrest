/** The light of the day: what the sky lays over the town at each hour. */
import { mix } from './engine/draw';
import { WINTER } from './season';

/** Sky over the hours: [hour, multiply colour, darkness 0 day … 1 night]. Late dusk, an overcast rainy day. */
const SKY: [number, string, number][] = [
  [0, '#2e3256', 1], [5, '#2e3256', 1], [6, '#5a4e74', 0.8], [7, '#a89aa4', 0.45], [8.5, '#d8d6dc', 0.1],
  [12, '#e6e6ea', 0], [16.5, '#dcd8dc', 0.05], [18.5, '#c09080', 0.35], [19.5, '#6a4e70', 0.7], [20.5, '#3a3a62', 0.92], [21.5, '#2e3256', 1], [24, '#2e3256', 1],
];
// A snowy night is lighter: the snow gives back what little light there is. Winter days are short and grey.
if (WINTER) for (const s of SKY) if (s[1] === '#2e3256') s[1] = '#383e6c';

export class Sky {
  color = '#2e3256';
  /** 0 day … 1 night. */
  dark = 1;

  /** `t`: game seconds. */
  at(t: number) {
    const h = (t / 3600) % 24;
    let i = 0;
    while (SKY[i + 1][0] <= h) i++;
    const [h0, c0, d0] = SKY[i];
    const [h1, c1, d1] = SKY[i + 1];
    const k = (h - h0) / (h1 - h0);
    this.color = mix(c0, c1, k);
    this.dark = d0 + (d1 - d0) * k;
  }
}

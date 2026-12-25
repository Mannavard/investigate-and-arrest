/** Small words and numbers said the same way everywhere: his or her form, the clock, the weekday, which way. */

/** The form for a man or for a woman. */
export const he = (p: { sex: 'm' | 'f' }, m: string, f: string) => (p.sex === 'm' ? m : f);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
/** Game seconds as «21:40». */
export const hhmm = (t: number) => { const m = Math.floor(t / 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const WD_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
/** The way someone goes, as a camera's log puts it. */
export const way = (dx: number, dy: number) => (Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'на север' : 'на юг') : dx < 0 ? 'на запад' : 'на восток');

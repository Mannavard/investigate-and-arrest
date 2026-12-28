/** 3×5 pixel font for neon signs. */
const G: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', H: '101101111101101', I: '111010010010111',
  K: '101110100110101', L: '100100100100111', M: '101111101101101', N: '101111111101101',
  O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110',
  T: '111010010010010', U: '101101101101111', Y: '101101010010010',
  '0': '111101101101111', '1': '010110010010111', '3': '110001010001110', '5': '111100110001110', '6': '011100111101111', '8': '111101111101111', '9': '111101111001110',
  '2': '110001010100111', '4': '101101111001001', '7': '111001010010010', '/': '001001010100100', ' ': '000000000000000',
};

/** Width in px of `text` at scale 1. */
export const textWidth = (text: string) => text.length * 4 - 1;

/**
 * Draws `text` with its top-left at (x, y). `skip(i)` hides a letter (a dead tube in the sign).
 */
export function pixelText(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, skip?: (i: number) => boolean) {
  g.fillStyle = color;
  [...text].forEach((ch, i) => {
    if (skip?.(i)) return;
    const bits = G[ch] ?? G[' '];
    for (let k = 0; k < 15; k++) if (bits[k] === '1') g.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
  });
}

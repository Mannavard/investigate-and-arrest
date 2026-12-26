/** Lab: the newspaper's portrait as it was and as it is, on the darkest faces of a town and on others. */
import { faceAt, generateCity } from '../../src/city/gen';
import { print } from '../../src/city/newspaper';
import { faceCanvas } from '../../src/render/faceGen';
import { loadLayers } from '../../src/render/portrait/bust';

await loadLayers();
const city = generateCity(21), t = document.getElementById('t')!;
const all = city.people.filter((p) => p.age > 20).slice(0, 260).map((p) => {
  const face = faceCanvas(faceAt(p, 12 * 3600, true), undefined, true), d = face.getContext('2d')!.getImageData(50, 44, 28, 26).data, v: number[] = [];
  for (let i = 0; i < d.length; i += 4) v.push(d[i] * 0.35 + d[i + 1] * 0.5 + d[i + 2] * 0.15);
  return { p, face, skin: v.sort((a, b) => a - b)[v.length >> 1] };
}).sort((a, b) => a.skin - b.skin);
const vera = all.find((q) => q.p.name === 'Вера Шайн');
const rows = [[...(vera ? [vera] : []), ...[0, 6, 12].map((i) => all[i])], [18, 44, 150, 240].map((i) => all[i])];
for (const who of rows) for (const [name, draw] of [['Портрет', (f: HTMLCanvasElement) => f], ['В газете', print]] as const) {
  const tr = document.createElement('tr'), th = document.createElement('th');
  th.textContent = name;
  tr.append(th);
  for (const q of who) { const td = document.createElement('td'); td.append(draw(q.face)); tr.append(td); }
  t.append(tr);
}

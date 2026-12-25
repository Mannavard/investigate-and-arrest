// Draws a beard, a goatee and a moustache on every man's own head: src/facial/<kind>_<head>.png.
// Run from the project's root: node lab/portraits/src/beards.mjs [filter] [seed]   (a file that exists is kept)
import fs from 'fs'; import { open, rpc } from './px.mjs';
const D = 'lab/portraits/src/';
const G = 'drawn only in pure saturated chroma-key green (4 flat tones of green, dark green at the lower edge)';
const keep = ' The face under it does not change: the same eyes, nose, mouth, ears, jaw outline, neck, clothes, bald head, position and size, the same crisp pixels, one-pixel dark outline, light from above. No green anywhere else.';
const W = {
  beard: `Give this man a short, trimmed full beard, ${G}. It grows on THIS face: it starts narrow in front of the middle of each ear, runs down along the edge of the cheek, widens over the jaw and covers the whole chin, following the outline of his jaw exactly, no wider than the jaw and at most two pixels lower than the chin. Clean natural cheek line sloping from the ear to the corner of the moustache; the moustache lies between the nose and the upper lip and joins the beard at the corners of the mouth; both lips stay visible with a small patch of hair under the lower lip. Short strands of hair, darker at the jaw, lighter on the chin and moustache.`,
  goatee: `Give this man a neat short goatee, ${G}: a moustache between the nose and the upper lip and, apart from it, a small full tuft of beard that covers only the chin; no thin lines beside the mouth. The cheeks and the sides of the jaw are clean-shaven. Both lips stay visible. It follows the shape of his own mouth and chin and is no lower than the chin.`,
  moustache: `Give this man a natural thick moustache, ${G}, between the nose and the upper lip, only slightly wider than his mouth, its ends turning down a little at the corners of the mouth. Everything else is clean-shaven. The lower lip stays visible.`,
};
// the prompt above left these a ring of bare skin round the mouth
const SOFT = `Give this man a short, soft, even full beard, ${G}. It covers the lower cheeks, the whole jaw and the chin as one solid mass, following the outline of his jaw exactly and no lower than the chin. The moustache is thick and lies directly on the upper lip, the beard comes right up to the corners of the mouth and right under the lower lip: no ring of bare skin around the mouth, only the lips themselves stay visible. The upper edge slopes naturally from in front of the ear to the moustache.`;
const soft = ['k_m1', 'k_m2', 'k_m3', 'l_m0', 'l_m2', 'l_m6', 'a_docker-1', 'c_clerk-1', 'c_clerk-2', 'c_clerk-3'];
const men = fs.readdirSync(D + 'heads').map((f) => f.slice(0, -4)).filter((n) => /^[acg]|^[kl]_m/.test(n));
const todo = Object.keys(W).flatMap((w) => men.map((m) => [w, m])).filter(([w, m]) => !fs.existsSync(`${D}facial/${w}_${m}.png`) && (!process.argv[2] || `${w}_${m}`.match(process.argv[2])));
fs.mkdirSync(D + 'facial', { recursive: true });
await open();
const T = (r) => r.content.filter((c) => c.text).map((c) => c.text).join(' ');
async function one([w, m]) {
  const r = await rpc('tools/call', { name: 'edit_image_pro_flash', arguments: { description: (w === 'beard' && soft.includes(m) ? SOFT : W[w]) + keep, image_base64: fs.readFileSync(`${D}heads/${m}.png`).toString('base64'), no_background: true, seed: +(process.argv[3] || 70) } });
  const id = T(r).match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0];
  if (!id) return console.log(w, m, T(r).slice(0, 300));
  for (let i = 0; i < 60; i++) {
    await new Promise((s) => setTimeout(s, 2500));
    const g = await rpc('tools/call', { name: 'get_image', arguments: { job_id: id } });
    const im = g.content.find((c) => c.type === 'image');
    if (im) return fs.writeFileSync(`${D}facial/${w}_${m}.png`, Buffer.from(im.data, 'base64'));
    if (/status: *(failed|error|cancel)/i.test(T(g))) return console.log(w, m, T(g).slice(0, 300));
  }
  console.log(w, m, 'timeout', id);
}
await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) await one(todo.shift()).catch((e) => console.log(String(e).slice(0, 200))); }));
console.log('done');

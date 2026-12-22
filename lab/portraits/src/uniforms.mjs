import fs from 'fs';import {open,rpc} from './px.mjs';
const G='drawn in pure saturated chroma-key green (4 flat tones, dark outline)';
const keep=' The bald head, face, ears, neck, position, size and pixel style stay exactly the same: dark one-pixel outline, flat tones, light from above, crisp pixels. No letters, no text, no logos.';
const W={
police:`a modern police officer's uniform shirt buttoned to the throat with a pointed collar, shoulder straps and two chest pockets, all ${G}; a plain black necktie; one small plain gold shield badge on the chest at the right of the picture`,
guard:`a security guard's work shirt with a collar, top button open, two chest pockets, all ${G}; one small plain light-grey blank name patch on the chest at the right of the picture`,
doctor:`a doctor's open coat with lapels, all ${G}, over a pale blue shirt with a dark blue tie; a black stethoscope with a silver end hangs around the neck over the coat`,
nurse:`medical scrubs: a loose V-neck top with a chest pocket, all ${G}, bare neck; a white pen in the pocket`,
chef:`a double-breasted chef's jacket with a low stand-up collar, all ${G}, with two columns of dark grey buttons`,
waiter:`a buttoned waistcoat ${G} over a plain white shirt with white sleeves and white collar, and a small black bow tie`,
worker:`a sturdy work jacket with a collar, a front zip and chest pockets, all ${G}, slightly open at the throat`,
hivis:`a sleeveless safety vest ${G} with wide light-grey reflective stripes, vertical over the shoulders and one across the chest, over a plain dark grey sweatshirt with dark grey sleeves`,
judge:`a judge's wide robe with soft vertical folds, all ${G}, closed at the neck, with two short white cloth bands hanging under the chin`,
apron:`a plain round-neck shirt ${G}, and over it a bib apron with neck straps drawn in pure saturated red (3 flat tones, dark outline)`,
inmate:`a prison jumpsuit with a shallow V-neck and one chest pocket, all ${G}, with a white undershirt showing in the neck`};
const B={m:'bald/a_docker-3.png',f:'bald/d_barmaid-2.png',s:'bald/c_clerk-0.png'};const jobs=[];
for(const[b,f]of Object.entries(B))for(const[w,t]of Object.entries(W))jobs.push([`cloth_${b}_${w}`,f,`Change only the clothes: the person now wears ${t}.`+keep]);
for(const b of['m','f']){
jobs.push([`hat_${b}_police`,B[b],`Put a modern police officer's peaked cap on the head: flat wide crown and band ${G}, a short glossy black peak in front, a small plain gold badge in the middle. It sits low, straight across the forehead just above the eyebrows, ears uncovered. Clothes stay the same, with no green.`+keep]);
jobs.push([`hat_${b}_chef`,B[b],`Put a short white chef's hat on the head, only the hat ${G}: a straight band around the forehead and a low soft pleated puff, not tall, at most a third of the head's height. It sits low on the forehead above the eyebrows, ears uncovered. Clothes stay the same, with no green.`+keep]);}
const todo=jobs.filter(([o])=>!fs.existsSync(`uni/${o}.png`)&&(!process.argv[2]||o.match(process.argv[2])));
await open();const T=r=>r.content.filter(c=>c.text).map(c=>c.text).join(' ');
async function one([o,f,d]){const r=await rpc('tools/call',{name:'edit_image_pro_flash',arguments:{description:d,image_base64:fs.readFileSync(f).toString('base64'),no_background:true,seed:+(process.argv[3]||60)}});const id=T(r).match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0];if(!id)return console.log(o,T(r).slice(0,300));
for(let i=0;i<50;i++){await new Promise(s=>setTimeout(s,2500));const g=await rpc('tools/call',{name:'get_image',arguments:{job_id:id}});const im=g.content.find(c=>c.type==='image');if(im){fs.writeFileSync(`uni/${o}.png`,Buffer.from(im.data,'base64'));return}if(/status: *(failed|error|cancel)/i.test(T(g)))return console.log(o,T(g).slice(0,300))}console.log(o,'timeout',id)}
await Promise.all(Array.from({length:9},async()=>{while(todo.length)await one(todo.shift()).catch(e=>console.log(String(e).slice(0,200)))}));console.log('done')

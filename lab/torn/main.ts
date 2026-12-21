/** The torn-paper close-up on its own: a bin with scraps in it, to piece them back together. */
import { Closeup } from '../../src/city/closeup';
import type { Doc, Ev, Things } from '../../src/city/devices';

const eye = new Closeup();
const ev: Ev = { key: 'torn-lab', title: 'Обрывки', text: 'проверка', tags: [] };
const DOCS: Record<string, Doc> = {
  note: { paper: 'note', hand: true, body: 'Я знаю, где ты была в пятницу. Не думай, что это сойдёт тебе с рук.' },
  a4: { paper: 'a4', hand: true, meta: ['Участковому уполномоченному', 'Заявитель: Мария Ларсен'], title: 'Заявление',
    body: 'Прошу принять меры к соседу из кв. 12: третью неделю угрожает мне и портит дверь.\n\n12.12' },
};
function open(kind: string, torn = true) {
  const t: Things = {
    spots: [{ surf: 'bin', i: 0, name: 'Мусорное ведро', items: [{ art: torn ? 'torn' : 'note', torn, name: 'Обрывки бумаги', ev, doc: DOCS[kind], x: 108, y: 72 }] }],
    pc: null, phone: null, wallet: null, ident: ev,
    bank: { name: 'Банк', mark: 'Б', color: '#446', last4: '0000', statement: [], balance: 0 },
  };
  eye.spot(t, 0, '21:40', (e) => console.info('seen', e.key));
}
addEventListener('keydown', (e) => { if (eye.open && eye.key(e.code)) e.preventDefault(); });
document.getElementById('note')!.onclick = () => open('note');
document.getElementById('a4')!.onclick = () => open('a4');
const q = new URLSearchParams(location.search);
open(q.get('doc') ?? 'note', q.get('whole') === null);

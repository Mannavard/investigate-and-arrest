/** The card of one the detective works with, clicked on in the town: who that is, in a few words. */
import { faceCanvas, makeGenome } from '../render/faceGen';
import { onWall } from '../render/portrait/backdrop';
import type { CardOf } from './card';
import { CAST } from './cast';

/** Those of the case who stand in the town and are not of its people. */
export type Standing = 'gus' | 'medic' | 'lab' | 'pros' | 'cop';

const ABOUT: Record<Standing, { sub: string; text: string[] }> = {
  gus: { sub: 'напарник', text: [
    'Детектив отдела убийств, 61 год. Тридцать лет на службе, и это его последнее дело: дальше пенсия и удочка.',
    'Шутит почти всегда. Поэтому, когда говорит серьёзно, лучше слушать.',
    'Всё записывает от руки в старый блокнот.'] },
  medic: { sub: 'судмедэксперт', text: [
    'Работает в Отделе, на место не выезжает. После вскрытия скажет, когда и отчего человек умер.',
    'Точная, спокойная, ко всему привыкла. Юмор у неё сухой, как её отчёты.'] },
  lab: { sub: 'лаборатория', text: [
    'Исследует улики: кровь, волокна, следы, отпечатки. Скажет, каким был человек, а с образцом — и кто он.',
    'Самый молодой в Отделе. Любит, когда приходят посмотреть, а не звонят.'] },
  pros: { sub: 'дежурный прокурор', text: [
    'Всю ночь сидит у себя в суде и верит только бумагам.',
    'Обыск подпишет, если назвать две причины. Дело примет, когда поймёт, зачем человек это сделал, мог ли и чем это доказать.'] },
  cop: { sub: 'на дежурстве', text: [
    'Приехал по вызову первым и видел всё таким, каким его нашли.',
    'Знает, кто звонил и во сколько.'] },
};

/** `seed`: the town's, for the patrolman's face: the one he has in a talk. */
export function castCard(who: Standing, seed: number): CardOf {
  const genome = who === 'cop' ? { ...makeGenome(`cop${seed}`, { sex: 'm', age: 1 }), uniform: 'police' as const, cap: true } : CAST[who].genome;
  return {
    photo: onWall(faceCanvas(genome, undefined, true)), known: who !== 'cop', name: who === 'cop' ? 'Патрульный' : CAST[who].name,
    sub: ABOUT[who].sub, html: `<ul>${ABOUT[who].text.map((t) => `<li>${t}</li>`).join('')}</ul>`,
  };
}

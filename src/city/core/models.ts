/**
 * Core: the car models the city drives — what each is (length, speed, pull, seats, how much it stands
 * out) and what it costs at the used-car lot. Pictures: paint.ts (drawCarAt). Every car body is the same
 * box to the world (bodies.ts CAR); a model only looks longer or shorter by a few px.
 *
 * Makes are made up: no real brands.
 */

export type ModelId = 'compact' | 'sedan' | 'wagon' | 'coupe' | 'pickup' | 'van' | 'suv' | 'luxury' | 'truck' | 'ambulance' | 'police' | 'hyper' | 'roadster' | 'plow';

export interface CarModel {
  id: ModelId;
  /** Make and model, as the lot's card says it. */
  name: string;
  /** What kind of car, in a word. */
  kind: string;
  /** Half its length and width as drawn (px). */
  hl: number;
  hw: number;
  /** Top speed and pull (px / game s, px / game s²) when he drives it. */
  vmax: number;
  accel: number;
  seats: number;
  /** 1 … 5: how much it catches the eye (a tail on a suspect, a stake-out). */
  loud: number;
  /** At the lot, used. */
  price: number;
  /** One line for the card. */
  blurb: string;
  /** How often the street has one. */
  share: number;
  /** A service car (police, ambulance, a shop's truck): on the street, never at the lot. Its own colour ('' — any). */
  service?: { color: string };
  /** The colours it comes in, if not the street's (a dream car comes in loud ones). */
  colors?: string[];
}

export const MODELS: Record<ModelId, CarModel> = {
  compact: { id: 'compact', name: 'Ориол Пикколо', kind: 'хэтчбек', hl: 19, hw: 9, vmax: 125, accel: 55, seats: 4, loud: 1, price: 4200, share: 3,
    blurb: 'Маленькая, встаёт куда угодно. Мотор устал, но заводится с первого раза.' },
  sedan: { id: 'sedan', name: 'Мерида Сто двадцать', kind: 'седан', hl: 22, hw: 10, vmax: 145, accel: 66, seats: 5, loud: 1, price: 7800, share: 3,
    blurb: 'Такие тут у каждого второго. На ней никто не оглянется.' },
  wagon: { id: 'wagon', name: 'Ларсен Турист', kind: 'универсал', hl: 23, hw: 10, vmax: 135, accel: 58, seats: 5, loud: 2, price: 8600, share: 2,
    blurb: 'Большой багажник, мягкий ход. Пахнет собакой прежнего хозяина.' },
  van: { id: 'van', name: 'Бертон Курьер', kind: 'фургон', hl: 23, hw: 10, vmax: 115, accel: 44, seats: 2, loud: 2, price: 9400, share: 1,
    blurb: 'Глухой кузов, внутри не видно, кто сидит. Медленный и шумный.' },
  pickup: { id: 'pickup', name: 'Бертон Ранчер', kind: 'пикап', hl: 23, hw: 10, vmax: 135, accel: 62, seats: 3, loud: 3, price: 11200, share: 1,
    blurb: 'Открытый кузов, высокая посадка. В городе таких немного.' },
  suv: { id: 'suv', name: 'Норд Трапер', kind: 'внедорожник', hl: 22, hw: 10, vmax: 150, accel: 70, seats: 5, loud: 3, price: 15900, share: 2,
    blurb: 'Тяжёлый, высокий, бордюр ему не помеха.' },
  coupe: { id: 'coupe', name: 'Кестрел GT', kind: 'купе', hl: 22, hw: 9, vmax: 210, accel: 125, seats: 2, loud: 5, price: 22500, share: 0.4,
    blurb: 'Быстрая и громкая. Её запомнит каждый, мимо кого она проедет.' },
  luxury: { id: 'luxury', name: 'Вега Империал', kind: 'представительский седан', hl: 24, hw: 10, vmax: 165, accel: 80, seats: 5, loud: 4, price: 31000, share: 0.3,
    blurb: 'Длинный, тихий, кожаный салон. Так ездят судьи и те, кого они судят.' },
  hyper: { id: 'hyper', name: 'Кестрел Фурия', kind: 'суперкар', hl: 23, hw: 10, vmax: 270, accel: 190, seats: 2, loud: 5, price: 68000, share: 0.08,
    colors: ['#8ad02a', '#f07818', '#d81c2a', '#f0c818', '#7a2ab8', '#eceaf4'],
    blurb: 'Мотор за спиной, двери вверх, ноль до сотни быстрее, чем успеешь испугаться. На неё оборачивается вся улица.' },
  roadster: { id: 'roadster', name: 'Аурелия Спайдер', kind: 'родстер', hl: 22, hw: 9, vmax: 225, accel: 140, seats: 2, loud: 5, price: 46000, share: 0.1,
    colors: ['#1e5a3a', '#b81c24', '#e8dcc0', '#2a4a7a', '#c0c4cc'],
    blurb: 'Длинный капот, кожа цвета коньяка, крыши нет вовсе. Ночью по набережной — лучше не придумать.' },
  truck: { id: 'truck', name: 'Бертон Карго', kind: 'грузовичок', hl: 24, hw: 10, vmax: 100, accel: 38, seats: 2, loud: 2, price: 0, share: 0.8,
    blurb: 'Развозит товар по магазинам.', service: { color: '' } },
  ambulance: { id: 'ambulance', name: 'Скорая помощь', kind: 'скорая', hl: 24, hw: 10, vmax: 130, accel: 55, seats: 3, loud: 5, price: 0, share: 0.25,
    blurb: '', service: { color: '#e8e6e0' } },
  police: { id: 'police', name: 'Патрульная', kind: 'полиция', hl: 22, hw: 10, vmax: 150, accel: 75, seats: 5, loud: 5, price: 0, share: 0.45,
    blurb: '', service: { color: '#1e2a4a' } },
  /** Winter only: the city's plow, a blade in front, salt in the back; the town puts some on the streets (winter.ts). */
  plow: { id: 'plow', name: 'Снегоуборщик', kind: 'снегоуборочная', hl: 21, hw: 10, vmax: 60, accel: 30, seats: 2, loud: 4, price: 0, share: 0,
    blurb: '', service: { color: '#e0861c' } },
};
export const MODEL_IDS = Object.keys(MODELS) as ModelId[];
/** Dream cars: the lot keeps them up front, under a lamp. */
export const DREAM = (id: ModelId) => id === 'hyper' || id === 'roadster';
/** What the lot sells. */
export const SALE_IDS = MODEL_IDS.filter((id) => !MODELS[id].service);
/** The technicians' van: white, a blue band down each side (paint.ts). */
export const CRIME_VAN = '#e8ecf1';
/** The armed squad's van: black (paint.ts). */
export const SWAT_VAN = '#1b1e24';
/** Has a light bar on the roof. */
export const flashes = (id: ModelId) => id === 'police' || id === 'ambulance';

/** A model for a car of the street, chosen by a number that stays the same for it (a hash, an index). */
export function modelFor(n: number): ModelId {
  const sum = MODEL_IDS.reduce((s, id) => s + MODELS[id].share, 0);
  let r = ((Math.imul(n | 0, 2654435761) >>> 0) / 4294967296) * sum;
  for (const id of MODEL_IDS) { r -= MODELS[id].share; if (r < 0) return id; }
  return 'sedan';
}

/** Colours a used car comes in (the street's palette and a few brighter ones). */
export const SALE_COLORS = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#4a3a2a', '#7a7468', '#1e1e22', '#8a2a2a', '#2a5a6a', '#b8b4a8'];

/** The price as the lot writes it. */
export const money = (n: number) => `$${Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ')}`;

import type { Door, GameMap, Prop } from './types';
import { RNG } from './core';
import { tileIndex } from './art';

const T = tileIndex;

export const CITY_W = 220;
export const CITY_H = 160;

export interface BuildingDef {
  id: string;
  name: string;
  style: string;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  interior: string | null;
  sign: string;
  lit: boolean;
}

export interface DistrictDef {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  danger: number;
}

export const DISTRICTS: DistrictDef[] = [
  { id: 'residential', name: 'Жилой район «Ханами»', x: 0, y: 0, w: 62, h: 52, color: '#4a6b4a', danger: 0.05 },
  { id: 'park', name: 'Парк «Сакура-но-Мори»', x: 68, y: 0, w: 80, h: 52, color: '#3a6b3a', danger: 0.02 },
  { id: 'school', name: 'Школа «Тэйто»', x: 108, y: 0, w: 40, h: 52, color: '#6b6b7a', danger: 0.03 },
  { id: 'university', name: 'Университет «Тэйто»', x: 154, y: 0, w: 66, h: 52, color: '#5a6b8a', danger: 0.04 },
  { id: 'shopping', name: 'Торговая улица «Кагэ»', x: 0, y: 58, w: 62, h: 46, color: '#8a5a6a', danger: 0.08 },
  { id: 'downtown', name: 'Центр «Рэйн»', x: 68, y: 58, w: 80, h: 46, color: '#5a6a8a', danger: 0.06 },
  { id: 'night', name: 'Ночной квартал «Акарэн»', x: 154, y: 58, w: 66, h: 46, color: '#8a3a6a', danger: 0.35 },
  { id: 'abandoned', name: 'Заброшенный квартал «Куру»', x: 0, y: 110, w: 68, h: 50, color: '#5a5048', danger: 0.5 },
  { id: 'market', name: 'Рынок «Асахи»', x: 68, y: 110, w: 80, h: 50, color: '#8a7a4a', danger: 0.12 },
  { id: 'ruins', name: 'Старый собор', x: 154, y: 110, w: 66, h: 50, color: '#4a4050', danger: 0.45 },
];

export const BUILDINGS: BuildingDef[] = [
  // residential
  { id: 'home_bld', name: 'Дом 4-бис', style: 'apartment', x: 6, y: 8, w: 10, h: 7, doorX: 5, interior: 'home', sign: '4-БИС', lit: true },
  { id: 'apt2', name: 'Дом 7', style: 'apartment', x: 22, y: 6, w: 12, h: 8, doorX: 6, interior: null, sign: '7', lit: true },
  { id: 'apt3', name: 'Дом 12', style: 'apartment', x: 38, y: 8, w: 10, h: 7, doorX: 5, interior: null, sign: '12', lit: true },
  { id: 'apt4', name: 'Дом 21', style: 'apartment', x: 6, y: 28, w: 10, h: 7, doorX: 5, interior: null, sign: '21', lit: true },
  { id: 'apt5', name: 'Дом 33', style: 'apartment', x: 22, y: 26, w: 12, h: 8, doorX: 6, interior: null, sign: '33', lit: true },
  { id: 'apt6', name: 'Дом 45', style: 'apartment', x: 38, y: 28, w: 10, h: 7, doorX: 5, interior: null, sign: '45', lit: true },
  { id: 'house1', name: 'Домик у парка', style: 'house', x: 4, y: 40, w: 8, h: 5, doorX: 4, interior: null, sign: 'ХАНА', lit: true },
  { id: 'house2', name: 'Домик у парка', style: 'house', x: 16, y: 40, w: 8, h: 5, doorX: 4, interior: null, sign: 'КАЭДЭ', lit: true },
  { id: 'house3', name: 'Домик у парка', style: 'house', x: 30, y: 40, w: 8, h: 5, doorX: 4, interior: null, sign: 'ЮКИ', lit: true },
  { id: 'house4', name: 'Домик «Момидзи»', style: 'house', x: 48, y: 6, w: 9, h: 6, doorX: 4, interior: null, sign: 'МОМИДЗИ', lit: true },
  { id: 'house5', name: 'Домик «Каэдэ»', style: 'house', x: 48, y: 20, w: 9, h: 6, doorX: 4, interior: null, sign: 'КАЭДЭ', lit: true },
  { id: 'house6', name: 'Домик «Аои»', style: 'house', x: 48, y: 34, w: 9, h: 6, doorX: 4, interior: null, sign: 'АОИ', lit: true },
  { id: 'bakery', name: 'Пекарня «Пан»', style: 'cafe', x: 14, y: 18, w: 7, h: 5, doorX: 3, interior: 'ramen', sign: 'ПЕКАРНЯ', lit: true },
  { id: 'florist', name: 'Цветы «Хана»', style: 'shop', x: 26, y: 18, w: 7, h: 5, doorX: 3, interior: 'store', sign: 'ЦВЕТЫ', lit: true },
  // park / school
  { id: 'station1', name: 'Станция «Ханами»', style: 'station', x: 84, y: 40, w: 14, h: 7, doorX: 7, interior: 'station', sign: 'МЕТЕЛКА', lit: true },
  { id: 'teahouse', name: 'Чайный дом', style: 'cafe', x: 100, y: 40, w: 10, h: 6, doorX: 5, interior: 'cafe', sign: 'ЧАЙ', lit: true },
  { id: 'conservatory', name: 'Оранжерея', style: 'shop', x: 100, y: 6, w: 10, h: 6, doorX: 5, interior: 'store', sign: 'ОРАНЖЕРЕЯ', lit: true },
  { id: 'school', name: 'Школа «Тэйто»', style: 'school', x: 112, y: 6, w: 16, h: 10, doorX: 8, interior: 'school', sign: 'ШКОЛА ТЭЙТО', lit: true },
  { id: 'gym', name: 'Спортзал', style: 'school', x: 130, y: 22, w: 14, h: 8, doorX: 7, interior: null, sign: 'СПОРТ', lit: true },
  { id: 'bookstore', name: 'Книжный «Мидори»', style: 'shop', x: 114, y: 32, w: 9, h: 5, doorX: 4, interior: 'store', sign: 'КНИГИ', lit: true },
  { id: 'cafeteria', name: 'Столовая', style: 'cafe', x: 130, y: 34, w: 10, h: 6, doorX: 5, interior: 'ramen', sign: 'СТОЛОВАЯ', lit: true },
  // university
  { id: 'uni', name: 'Университет «Тэйто»', style: 'office', x: 160, y: 6, w: 24, h: 12, doorX: 12, interior: 'university', sign: 'УНИВЕРСИТЕТ', lit: true },
  { id: 'library', name: 'Библиотека', style: 'office', x: 190, y: 24, w: 16, h: 8, doorX: 8, interior: 'library', sign: 'БИБЛИОТЕКА', lit: true },
  { id: 'dorm', name: 'Общежитие', style: 'dorm', x: 158, y: 30, w: 14, h: 8, doorX: 7, interior: 'dorm', sign: 'ОБЩЕЖИТИЕ', lit: true },
  { id: 'campuscafe', name: 'Кампус-кафе', style: 'cafe', x: 176, y: 40, w: 12, h: 6, doorX: 6, interior: 'cafe', sign: 'КАМПУС', lit: true },
  // shopping
  { id: 'cafe', name: 'Кафе «Акари»', style: 'cafe', x: 4, y: 62, w: 12, h: 7, doorX: 6, interior: 'cafe', sign: 'КАФЕ АКАРИ', lit: true },
  { id: 'clothing', name: '«Кагэ-Мод»', style: 'shop', x: 20, y: 62, w: 12, h: 7, doorX: 6, interior: 'clothing', sign: 'КАГЭ-МОД', lit: true },
  { id: 'store', name: 'Магазин 24/7', style: 'shop', x: 36, y: 62, w: 10, h: 6, doorX: 5, interior: 'store', sign: '24/7', lit: true },
  { id: 'mall', name: 'ТЦ «Юмэ-Плаза»', style: 'mall', x: 4, y: 80, w: 22, h: 12, doorX: 11, interior: 'mall', sign: 'ЮМЭ-ПЛАЗА', lit: true },
  { id: 'ramen', name: 'Рамен-я', style: 'cafe', x: 30, y: 80, w: 10, h: 6, doorX: 5, interior: 'ramen', sign: 'РАМЕН', lit: true },
  { id: 'arcade', name: 'Арка-центр', style: 'club', x: 42, y: 80, w: 12, h: 7, doorX: 6, interior: 'arcade', sign: 'АРКА', lit: true },
  { id: 'salon', name: 'Салон «Кагэ»', style: 'shop', x: 48, y: 62, w: 8, h: 5, doorX: 4, interior: 'clothing', sign: 'САЛОН', lit: true },
  { id: 'bookshop', name: 'Книги «Сора»', style: 'shop', x: 48, y: 68, w: 8, h: 5, doorX: 4, interior: 'store', sign: 'КНИГИ', lit: true },
  { id: 'flowershop', name: 'Цветочная лавка', style: 'shop', x: 48, y: 74, w: 8, h: 5, doorX: 4, interior: 'store', sign: 'ЦВЕТЫ', lit: true },
  // downtown
  { id: 'hospital', name: 'Больница «Сэйко»', style: 'hospital', x: 72, y: 62, w: 18, h: 10, doorX: 9, interior: 'hospital', sign: 'БОЛЬНИЦА', lit: true },
  { id: 'police', name: 'Полицейский участок', style: 'police', x: 96, y: 62, w: 16, h: 9, doorX: 8, interior: 'police', sign: 'ПОЛИЦИЯ', lit: true },
  { id: 'cityhall', name: 'Башня «Рэйн»', style: 'office', x: 116, y: 62, w: 22, h: 14, doorX: 11, interior: 'office', sign: 'РЭЙН', lit: true },
  { id: 'lab', name: 'Лаборатория «Геном»', style: 'lab', x: 72, y: 88, w: 14, h: 8, doorX: 7, interior: 'lab', sign: 'ГЕНОМ', lit: true },
  { id: 'bank', name: 'Банк «Карасу»', style: 'office', x: 90, y: 88, w: 14, h: 8, doorX: 7, interior: 'bank', sign: 'БАНК', lit: true },
  { id: 'restaurant', name: 'Ресторан «Юки»', style: 'cafe', x: 110, y: 92, w: 12, h: 6, doorX: 6, interior: 'ramen', sign: 'РЕСТОРАН', lit: true },
  // night
  { id: 'club', name: 'Клуб «Акарэн»', style: 'club', x: 158, y: 62, w: 18, h: 10, doorX: 9, interior: 'club', sign: 'АКАРЭН', lit: true },
  { id: 'bar', name: 'Бар «Падший ангел»', style: 'club', x: 180, y: 62, w: 12, h: 7, doorX: 6, interior: 'bar', sign: 'ПАДШИЙ', lit: true },
  { id: 'casino', name: 'Казино «Лотос»', style: 'club', x: 196, y: 62, w: 14, h: 8, doorX: 7, interior: 'arcade', sign: 'ЛОТОС', lit: true },
  { id: 'hotel', name: 'Отель «Луна»', style: 'apartment', x: 196, y: 86, w: 16, h: 10, doorX: 8, interior: 'hotel', sign: 'ЛУНА', lit: true },
  { id: 'karaoke', name: 'Караоке «Ута»', style: 'club', x: 180, y: 74, w: 10, h: 6, doorX: 5, interior: 'arcade', sign: 'КАРАОКЕ', lit: true },
  // abandoned
  { id: 'warehouse', name: 'Склад №9', style: 'abandoned', x: 6, y: 114, w: 22, h: 12, doorX: 11, interior: 'warehouse', sign: 'СКЛАД 9', lit: false },
  { id: 'factory', name: 'Старый завод', style: 'abandoned', x: 34, y: 114, w: 20, h: 14, doorX: 10, interior: 'factory', sign: 'ЗАВОД', lit: false },
  // market
  { id: 'apartment_new', name: 'Доходный дом «Асахи»', style: 'apartment', x: 72, y: 132, w: 16, h: 10, doorX: 8, interior: 'apartment2', sign: 'АСАХИ', lit: true },
  { id: 'market_hall', name: 'Рынок «Асахи»', style: 'warehouse', x: 96, y: 114, w: 18, h: 10, doorX: 9, interior: 'mall', sign: 'РЫНОК', lit: true },
  { id: 'teahouse2', name: 'Чайная «Асахи»', style: 'cafe', x: 112, y: 120, w: 12, h: 6, doorX: 6, interior: 'cafe', sign: 'ЧАЙНАЯ', lit: true },
  { id: 'grocer', name: 'Овощная лавка', style: 'shop', x: 112, y: 132, w: 12, h: 6, doorX: 6, interior: 'store', sign: 'ОВОЩИ', lit: true },
  // ruins
  { id: 'ruins', name: 'Старый собор', style: 'abandoned', x: 170, y: 120, w: 18, h: 12, doorX: 9, interior: 'ruins', sign: 'СОБОР', lit: false },
  { id: 'chapel', name: 'Часовня', style: 'abandoned', x: 158, y: 112, w: 8, h: 5, doorX: 4, interior: null, sign: 'ЧАСОВНЯ', lit: false },
];

export const INTERIOR_SIZES: Record<string, [number, number]> = {
  home: [18, 12],
  cafe: [22, 14],
  ramen: [18, 12],
  clothing: [20, 13],
  store: [20, 13],
  mall: [30, 20],
  arcade: [20, 13],
  hospital: [26, 16],
  police: [22, 14],
  office: [24, 15],
  lab: [22, 14],
  bank: [20, 13],
  school: [26, 16],
  university: [26, 16],
  library: [24, 15],
  dorm: [20, 13],
  club: [26, 16],
  bar: [20, 13],
  hotel: [22, 14],
  warehouse: [26, 16],
  factory: [26, 16],
  sewer: [30, 18],
  apartment2: [18, 12],
  ruins: [26, 16],
  hideout: [24, 15],
  station: [22, 13],
  gym: [20, 13],
};

function blankMap(id: string, name: string, w: number, h: number): GameMap {
  const m: GameMap = {
    id,
    name,
    w,
    h,
    tiles: new Uint8Array(w * h),
    solid: new Uint8Array(w * h),
    props: [],
    doors: [],
    npcs: [],
    ambient: 'indoor',
    light: 1,
    music: 'indoor',
    spawn: { x: Math.floor(w / 2), y: h - 2 },
    outdoor: false,
  };
  return m;
}

export function setTile(m: GameMap, x: number, y: number, t: number): void {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return;
  m.tiles[y * m.w + x] = t;
}
export function getTile(m: GameMap, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 0;
  return m.tiles[y * m.w + x];
}
export function setSolid(m: GameMap, x: number, y: number, v = 1): void {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return;
  m.solid[y * m.w + x] = v;
}
export function isSolid(m: GameMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true;
  return m.solid[y * m.w + x] === 1;
}

export function addProp(m: GameMap, p: Prop): Prop {
  m.props.push(p);
  if (p.solid) {
    const w = p.w || 1;
    const h = p.h || 1;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        setSolid(m, p.x + xx, p.y + yy, 1);
      }
    }
  }
  return p;
}

// ---------------- INTERIORS ----------------
const FLOOR: Record<string, number> = {
  home: T('wood'),
  apartment2: T('wood'),
  dorm: T('wood'),
  cafe: T('wood'),
  ramen: T('wood'),
  bar: T('wood'),
  clothing: T('tileFloor'),
  store: T('tileFloor'),
  mall: T('tileFloor'),
  arcade: T('tileFloor'),
  hospital: T('hospitalFloor'),
  police: T('tileFloor'),
  office: T('carpet'),
  bank: T('tileFloor'),
  school: T('wood'),
  university: T('carpet'),
  library: T('wood'),
  club: T('danceFloor'),
  hotel: T('carpet'),
  lab: T('metal'),
  warehouse: T('concrete'),
  factory: T('metal'),
  sewer: T('sewer'),
  ruins: T('dirt'),
  hideout: T('concrete'),
  station: T('tileFloor'),
  gym: T('wood'),
};

export function makeInterior(kind: string, name: string, cityDoor: { x: number; y: number }): GameMap {
  const [w, h] = INTERIOR_SIZES[kind] || [20, 14];
  const m = blankMap(kind, name, w, h);
  const floor = FLOOR[kind] ?? T('wood');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(m, x, y, floor);
      setSolid(m, x, y, 0);
    }
  }
  // walls
  for (let x = 0; x < w; x++) {
    setSolid(m, x, 0, 1);
    setSolid(m, x, h - 1, 1);
  }
  for (let y = 0; y < h; y++) {
    setSolid(m, 0, y, 1);
    setSolid(m, w - 1, y, 1);
  }
  // wall visuals: dark border tiles
  for (let x = 0; x < w; x++) {
    setTile(m, x, 0, T('wall'));
    setTile(m, x, h - 1, T('wall'));
  }
  for (let y = 0; y < h; y++) {
    setTile(m, 0, y, T('wall'));
    setTile(m, w - 1, y, T('wall'));
  }
  // exit door
  const dx = Math.floor(w / 2);
  setSolid(m, dx, h - 1, 0);
  setTile(m, dx, h - 1, T('wood'));
  m.doors.push({ x: dx, y: h - 1, to: 'city', tx: cityDoor.x, ty: cityDoor.y + 1, label: 'Выйти на улицу' });
  m.props.push({ kind: 'doorFrame', x: dx, y: h - 1, w: 1, h: 1, layer: 'ground' });
  m.spawn = { x: dx, y: h - 2 };

  const P = (kindP: string, x: number, y: number, pw = 1, ph = 1, extra: Partial<Prop> = {}) =>
    addProp(m, { kind: kindP, x, y, w: pw, h: ph, ...extra });

  // staff NPCs living in this interior
  const STAFF: Record<string, [string, number, number][]> = {
    cafe: [['Бариста', 4, 4], ['Официант', 9, 9]],
    ramen: [['Повар', 4, 4], ['Официант', 11, 9]],
    store: [['Продавец', 9, 9], ['Кассир', 4, 5]],
    clothing: [['Продавщица', 9, 9], ['Стилист', 5, 6]],
    mall: [['Продавщица', 6, 9], ['Консультант', 16, 9], ['Охранник', 3, 15]],
    arcade: [['Оператор', 3, 9]],
    bar: [['Бармен', 5, 2], ['Официантка', 10, 6]],
    club: [['Бармен', 5, 2], ['Охранник', 3, 15]],
    bank: [['Операционист', 8, 3], ['Охранник', 2, 12]],
    office: [['Секретарь', 11, 2], ['Менеджер', 6, 10]],
    hospital: [['Медсестра', 9, 2], ['Врач', 12, 10]],
    police: [['Дежурный', 9, 3], ['Офицер', 12, 9]],
    station: [['Кассир', 6, 3]],
    library: [['Библиотекарь', 10, 2]],
    university: [['Преподаватель', 10, 3]],
    school: [['Учитель', 11, 3]],
    lab: [['Учёный', 10, 3]],
    hotel: [['Администратор', 9, 3]],
    warehouse: [['Завскладом', 12, 4]],
    factory: [['Смотритель', 12, 5]],
    gym: [['Тренер', 10, 4]],
    dorm: [['Комендант', 10, 3]],
  };
  for (const [nm, sx, sy] of STAFF[kind] || []) {
    m.npcs.push({ id: nm, x: sx, y: sy });
  }

  switch (kind) {
    case 'home':
      P('bed', 2, 2, 2, 2, { solid: true });
      P('wardrobe', 5, 2, 2, 2, { solid: true });
      P('desk', 9, 2, 2, 1, { solid: true });
      P('tv', 10, 1, 2, 1);
      P('sofa', 13, 3, 2, 2, { solid: true });
      P('table', 12, 7, 2, 1, { solid: true });
      P('chair', 11, 7);
      P('chair', 14, 7);
      P('chair', 12, 8);
      P('fridge', 2, 9, 1, 2, { solid: true });
      P('stove', 4, 9, 1, 1, { solid: true });
      P('sink', 6, 9, 1, 1, { solid: true });
      P('plant', 16, 9);
      P('plant', 16, 2);
      P('rug', 9, 6, 4, 3);
      P('bookshelf', 16, 4, 2, 2, { solid: true });
      P('window', 4, 0, 2, 1);
      P('window', 12, 0, 2, 1);
      P('floorLamp', 15, 6);
      P('plant', 2, 6);
      break;
    case 'apartment2':
      P('bed', 2, 2, 2, 2, { solid: true });
      P('wardrobe', 5, 2, 2, 2, { solid: true });
      P('sofa', 9, 3, 2, 2, { solid: true });
      P('tv', 10, 1, 2, 1);
      P('table', 11, 7, 2, 1, { solid: true });
      P('chair', 10, 8);
      P('chair', 13, 8);
      P('fridge', 2, 9, 1, 2, { solid: true });
      P('stove', 4, 9, 1, 1, { solid: true });
      P('plant', 15, 9);
      P('rug', 9, 6, 4, 3);
      P('bookshelf', 16, 4, 2, 2, { solid: true });
      P('window', 4, 0, 2, 1);
      P('window', 12, 0, 2, 1);
      P('floorLamp', 15, 6);
      P('plant', 2, 6);
      break;
    case 'dorm':
      for (let i = 0; i < 3; i++) {
        P('bed', 2 + i * 5, 2, 2, 2, { solid: true });
        P('wardrobe', 2 + i * 5, 7, 2, 2, { solid: true });
      }
      P('desk', 15, 2, 2, 1, { solid: true });
      P('plant', 17, 10);
      break;
    case 'cafe':
    case 'ramen':
      P('counter', 3, 3, 6, 1, { solid: true });
      P('shelf', 10, 2, 4, 1, { solid: true });
      P('shelf', 15, 2, 4, 1, { solid: true });
      for (let i = 0; i < 4; i++) {
        P('table', 3 + i * 4, 8, 1, 1, { solid: true });
        P('chair', 2 + i * 4, 8);
        P('chair', 4 + i * 4, 8);
      }
      P('plant', 1, 10);
      P('plant', w - 2, 10);
      P('vending', w - 3, 2, 1, 2, { solid: true, color: '#c85a3a' });
      break;
    case 'bar':
      P('bar', 3, 3, 8, 1, { solid: true });
      for (let i = 0; i < 4; i++) P('chair', 4 + i * 2, 5);
      P('table', 3, 8, 2, 1, { solid: true });
      P('table', 12, 8, 2, 1, { solid: true });
      P('chair', 2, 8);
      P('chair', 5, 8);
      P('chair', 11, 8);
      P('chair', 14, 8);
      P('sign', w - 2, 2, 1, 4, { text: 'БАР', color: '#ff3ea5', variant: 1 });
      break;
    case 'clothing':
      P('counter', 8, 10, 4, 1, { solid: true });
      P('shelf', 2, 2, 4, 2, { solid: true });
      P('shelf', 8, 2, 4, 2, { solid: true });
      P('shelf', 14, 2, 4, 2, { solid: true });
      P('chair', 4, 6);
      P('chair', 10, 6);
      P('chair', 16, 6);
      P('plant', 1, 11);
      P('plant', w - 2, 11);
      break;
    case 'store':
      P('counter', 8, 10, 4, 1, { solid: true });
      P('shelf', 2, 3, 3, 2, { solid: true });
      P('shelf', 7, 3, 3, 2, { solid: true });
      P('shelf', 12, 3, 3, 2, { solid: true });
      P('shelf', 2, 7, 3, 1, { solid: true });
      P('shelf', 7, 7, 3, 1, { solid: true });
      P('shelf', 12, 7, 3, 1, { solid: true });
      P('vending', w - 3, 2, 1, 2, { solid: true, color: '#3a8ac8' });
      break;
    case 'mall':
      P('fountain', Math.floor(w / 2) - 2, 4, 3, 3, { solid: true });
      for (let i = 0; i < 3; i++) {
        P('shelf', 2 + i * 5, 10, 4, 2, { solid: true });
        P('counter', 2 + i * 5, 14, 4, 1, { solid: true });
      }
      P('bench', 6, 7, 2, 1);
      P('bench', 16, 7, 2, 1);
      P('plant', 1, 12);
      P('plant', w - 2, 12);
      P('sign', 4, 1, 3, 1, { text: 'ЮМЭ', color: '#ff8ac0' });
      break;
    case 'arcade':
      for (let i = 0; i < 5; i++) P('arcade', 2 + i * 3, 2, 1, 2, { solid: true, color: ['#5a2a8a', '#2a5a8a', '#8a2a5a', '#2a8a6a', '#8a6a2a'][i] });
      P('arcade', 2, 8, 1, 2, { solid: true, color: '#8a2a2a' });
      P('arcade', 6, 8, 1, 2, { solid: true, color: '#2a6a8a' });
      P('sign', w - 3, 1, 2, 1, { text: 'АРКА', color: '#4bd9d0' });
      break;
    case 'hospital':
      P('reception', 8, 3, 6, 1, { solid: true });
      for (let i = 0; i < 3; i++) {
        P('hospitalBed', 2 + i * 5, 7, 2, 2, { solid: true });
        P('hospitalBed', 12 + i * 4, 7, 2, 2, { solid: true });
      }
      P('locker', w - 3, 3, 1, 2, { solid: true });
      P('plant', 1, 12);
      P('plant', w - 2, 12);
      P('sign', 9, 1, 4, 1, { text: 'ПРИЁМ', color: '#7ae0ff' });
      break;
    case 'police':
      P('reception', 8, 4, 5, 1, { solid: true });
      P('desk', 2, 8, 2, 1, { solid: true });
      P('desk', 8, 8, 2, 1, { solid: true });
      P('desk', 14, 8, 2, 1, { solid: true });
      P('locker', w - 3, 2, 1, 2, { solid: true });
      P('plant', 1, 11);
      break;
    case 'office':
      P('reception', 9, 3, 6, 1, { solid: true });
      for (let i = 0; i < 4; i++) {
        P('desk', 3 + i * 4, 8, 2, 1, { solid: true });
        P('chair', 3 + i * 4, 9);
        P('desk', 3 + i * 4, 12, 2, 1, { solid: true });
        P('chair', 3 + i * 4, 13);
      }
      P('plant', 1, 11);
      P('plant', w - 2, 11);
      break;
    case 'bank':
      P('reception', 7, 4, 6, 1, { solid: true });
      P('desk', 3, 9, 2, 1, { solid: true });
      P('desk', 9, 9, 2, 1, { solid: true });
      P('chair', 3, 10);
      P('chair', 9, 10);
      P('plant', 1, 11);
      break;
    case 'school':
      P('blackboard', 9, 2, 6, 1, { solid: true });
      P('desk', 11, 4, 2, 1, { solid: true });
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4; i++) {
          P('schoolDesk', 3 + i * 4, 7 + row * 3, 1, 1, { solid: true });
        }
      }
      P('locker', w - 3, 2, 1, 2, { solid: true });
      P('plant', 1, 13);
      break;
    case 'university':
      P('blackboard', 9, 2, 6, 1, { solid: true });
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4; i++) {
          P('schoolDesk', 3 + i * 4, 7 + row * 3, 1, 1, { solid: true });
          P('chair', 3 + i * 4, 8 + row * 3);
        }
      }
      P('shelf', 1, 11, 3, 2, { solid: true });
      P('plant', w - 2, 13);
      break;
    case 'library':
      for (let i = 0; i < 4; i++) P('shelf', 2 + i * 5, 3, 4, 2, { solid: true });
      for (let i = 0; i < 3; i++) {
        P('table', 4 + i * 6, 9, 2, 1, { solid: true });
        P('chair', 3 + i * 6, 9);
        P('chair', 6 + i * 6, 9);
      }
      P('plant', 1, 12);
      break;
    case 'club':
      P('dancefloor', 8, 8, 8, 5);
      P('bar', 3, 3, 7, 1, { solid: true });
      for (let i = 0; i < 4; i++) P('chair', 4 + i * 2, 5);
      P('sign', 2, 1, 2, 1, { text: 'АКАРЭН', color: '#ff3ea5' });
      P('sign', w - 4, 1, 2, 1, { text: 'DJ', color: '#4bd9d0' });
      P('arcade', w - 3, 10, 1, 2, { solid: true, color: '#8a2a8a' });
      break;
    case 'hotel':
      P('reception', 8, 3, 6, 1, { solid: true });
      P('sofa', 3, 8, 2, 2, { solid: true });
      P('sofa', 16, 8, 2, 2, { solid: true });
      P('plant', 1, 11);
      P('plant', w - 2, 11);
      P('sign', 9, 1, 4, 1, { text: 'ЛУНА', color: '#ffe08a' });
      break;
    case 'lab':
      for (let i = 0; i < 3; i++) P('tank', 2 + i * 4, 2, 2, 2, { solid: true });
      P('desk', 9, 8, 2, 1, { solid: true });
      P('desk', 14, 8, 2, 1, { solid: true });
      P('shelf', 1, 11, 3, 1, { solid: true });
      P('sign', 9, 1, 4, 1, { text: 'ГЕНОМ', color: '#7affc0' });
      break;
    case 'warehouse':
      for (let i = 0; i < 8; i++) {
        P('crate', 2 + (i % 4) * 3, 3 + Math.floor(i / 4) * 3, 1, 1, { solid: true });
      }
      for (let i = 0; i < 5; i++) P('barrel', 14 + (i % 3) * 2, 4 + Math.floor(i / 3) * 3, 1, 1, { solid: true });
      P('shelf', 2, 10, 5, 1, { solid: true });
      P('shelf', 10, 10, 5, 1, { solid: true });
      P('graffiti', 18, 2, 2, 2);
      break;
    case 'factory':
      for (let i = 0; i < 6; i++) P('crate', 2 + (i % 3) * 3, 3 + Math.floor(i / 3) * 3, 1, 1, { solid: true });
      for (let i = 0; i < 4; i++) P('barrel', 12 + i * 2, 3, 1, 1, { solid: true });
      P('tank', 3, 9, 2, 2, { solid: true });
      P('tank', 7, 9, 2, 2, { solid: true });
      P('graffiti', 16, 2, 2, 2);
      break;
    case 'sewer':
      P('puddle', 4, 6, 2, 1);
      P('puddle', 18, 10, 2, 1);
      P('crate', 3, 3, 1, 1, { solid: true });
      P('barrel', 22, 4, 1, 1, { solid: true });
      P('graffiti', 12, 2, 2, 2);
      P('sign', 2, 9, 1, 4, { text: 'ВЫХОД', color: '#7affc0', variant: 1 });
      break;
    case 'ruins':
      P('statue', 11, 4, 2, 2, { solid: true });
      for (let i = 0; i < 6; i++) P('crate', 2 + (i % 3) * 2, 8 + Math.floor(i / 3) * 3, 1, 1, { solid: true });
      P('graffiti', 3, 2, 2, 2);
      P('graffiti', 20, 2, 2, 2);
      P('sign', 12, 1, 2, 1, { text: 'СОБОР', color: '#c8b070' });
      break;
    case 'hideout':
      P('bed', 2, 3, 2, 2, { solid: true });
      P('bed', 2, 7, 2, 2, { solid: true });
      P('crate', 8, 3, 1, 1, { solid: true });
      P('crate', 10, 3, 1, 1, { solid: true });
      P('barrel', 14, 3, 1, 1, { solid: true });
      P('table', 8, 9, 2, 1, { solid: true });
      P('chair', 7, 9);
      P('chair', 10, 9);
      P('sign', 12, 1, 2, 1, { text: 'УБЕЖИЩЕ', color: '#ff5c7a' });
      break;
    case 'station':
      P('metroGate', 7, 8, 2, 1, { solid: false });
      P('metroGate', 12, 8, 2, 1);
      P('bench', 4, 5, 2, 1);
      P('bench', 14, 5, 2, 1);
      P('vending', 2, 2, 1, 2, { solid: true, color: '#3a8ac8' });
      P('sign', 9, 1, 4, 1, { text: 'МЕТЕЛКА', color: '#ffe08a' });
      break;
    default:
      break;
  }

  // ambient lamps indoors
  for (let x = 3; x < w - 2; x += 6) {
    m.props.push({ kind: 'ceilingLamp', x, y: 2, w: 1, h: 1 });
  }
  return m;
}

// ---------------- CITY ----------------
export function buildCity(seed: number): GameMap {
  const r = new RNG(seed);
  const m = blankMap('city', 'Карасу-Сити', CITY_W, CITY_H);
  m.ambient = 'city';
  m.outdoor = true;
  m.light = 1;
  m.music = 'day';
  m.spawn = { x: 11, y: 16 };

  const grass = T('grass');
  const sak = T('sakuraGrass');
  const walk = T('sidewalk');
  const road = T('road');
  const dashH = T('roadDashH');
  const dashV = T('roadDashV');
  const cw = T('crosswalk');
  const cwH = T('crosswalkH');
  const dirt = T('dirt');
  const gravel = T('gravel');
  const water = T('water');

  // ground base
  for (let y = 0; y < CITY_H; y++) {
    for (let x = 0; x < CITY_W; x++) {
      setTile(m, x, y, grass);
    }
  }
  // park ground
  for (let y = 2; y < 50; y++) {
    for (let x = 70; x < 106; x++) {
      setTile(m, x, y, r.chance(0.4) ? sak : grass);
    }
  }
  // roads
  const hRoad = (yy: number) => {
    for (let x = 0; x < CITY_W; x++) {
      for (let y = yy; y < yy + 6; y++) setTile(m, x, y, y === yy + 2 || y === yy + 3 ? dashH : road);
    }
  };
  const vRoad = (xx: number) => {
    for (let y = 0; y < CITY_H; y++) {
      for (let x = xx; x < xx + 6; x++) setTile(m, x, y, x === xx + 2 || x === xx + 3 ? dashV : road);
    }
  };
  hRoad(52);
  hRoad(104);
  vRoad(62);
  vRoad(148);

  // sidewalks
  const hWalk = (yy: number, xx0 = 0, xx1 = CITY_W) => {
    for (let x = xx0; x < xx1; x++) {
      setTile(m, x, yy, walk);
      setTile(m, x, yy + 1, walk);
    }
  };
  const vWalk = (xx: number, yy0 = 0, yy1 = CITY_H) => {
    for (let y = yy0; y < yy1; y++) {
      setTile(m, xx, y, walk);
      setTile(m, xx + 1, y, walk);
    }
  };
  hWalk(50);
  hWalk(58);
  hWalk(102);
  hWalk(110);
  vWalk(60);
  vWalk(68);
  vWalk(146);
  vWalk(154);

  // crosswalks at intersections
  for (const cy of [50, 58, 102, 110]) {
    for (let x = 62; x < 68; x++) {
      setTile(m, x, cy, cw);
      setTile(m, x, cy + 1, cw);
      setTile(m, x + 86, cy, cw);
      setTile(m, x + 86, cy + 1, cw);
    }
  }
  for (const cx of [60, 68, 146, 154]) {
    for (let y = 52; y < 58; y++) {
      setTile(m, cx, y, cwH);
      setTile(m, cx + 1, y, cwH);
      setTile(m, cx, y + 52, cwH);
      setTile(m, cx + 1, y + 52, cwH);
    }
  }

  // park paths & pond
  for (let x = 74; x < 104; x++) setTile(m, x, 26, walk);
  for (let y = 6; y < 46; y++) setTile(m, 88, y, walk);
  for (let y = 8; y < 20; y++) {
    for (let x = 72; x < 84; x++) {
      setTile(m, x, y, water);
      setSolid(m, x, y, 1);
    }
  }
  // paved plaza in shopping & night districts
  for (const d of [DISTRICTS[4], DISTRICTS[6], DISTRICTS[5]]) {
    for (let y = d.y + 2; y < d.y + d.h - 2; y++) {
      for (let x = d.x + 2; x < d.x + d.w - 2; x++) {
        if (isSolid(m, x, y)) continue;
        const t = getTile(m, x, y);
        if (t === grass || t === sak) setTile(m, x, y, walk);
      }
    }
  }
  // dirt in abandoned
  for (let y = 112; y < 158; y++) {
    for (let x = 2; x < 60; x++) {
      if (r.chance(0.5)) setTile(m, x, y, r.chance(0.5) ? dirt : gravel);
    }
  }
  // ruins ground
  for (let y = 112; y < 156; y++) {
    for (let x = 156; x < 216; x++) {
      if (r.chance(0.35)) setTile(m, x, y, dirt);
    }
  }

  // buildings
  for (const b of BUILDINGS) {
    const prop: Prop = {
      kind: 'building',
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      solid: false,
      layer: 'ground',
      style: b.style,
      text: b.sign,
      lit: b.lit,
      doorX: b.doorX,
      variant: Math.floor(r.next() * 4),
    };
    m.props.push(prop);
    for (let yy = 0; yy < b.h; yy++) {
      for (let xx = 0; xx < b.w; xx++) {
        if (yy === b.h - 1 && xx === b.doorX) continue;
        setSolid(m, b.x + xx, b.y + yy, 1);
      }
    }
    const doorTile = { x: b.x + b.doorX, y: b.y + b.h - 1 };
    // sidewalk apron in front of the building
    for (let xx = b.x; xx < b.x + b.w; xx++) {
      const ty2 = b.y + b.h;
      const t2 = getTile(m, xx, ty2);
      if ((t2 === grass || t2 === sak || t2 === dirt) && !isSolid(m, xx, ty2)) setTile(m, xx, ty2, walk);
    }
    // hedges beside residential houses
    if (b.style === 'house') {
      for (const side of [-1, 1]) {
        const hx = side < 0 ? b.x - 1 : b.x + b.w;
        for (let yy = b.y + 1; yy < b.y + b.h; yy++) {
          if (!isSolid(m, hx, yy) && (getTile(m, hx, yy) === grass || getTile(m, hx, yy) === sak)) {
            addProp(m, { kind: 'fence', x: hx, y: yy, w: 1, h: 1, solid: true, layer: 'over' });
          }
        }
      }
    }
    if (b.interior) {
      m.doors.push({
        x: doorTile.x,
        y: doorTile.y,
        to: 'b:' + b.id,
        tx: Math.floor((INTERIOR_SIZES[b.interior]?.[0] || 20) / 2),
        ty: (INTERIOR_SIZES[b.interior]?.[1] || 14) - 2,
        label: b.name,
      });
      // sidewalk path to door
      setTile(m, doorTile.x, doorTile.y + 1, walk);
      setTile(m, doorTile.x, doorTile.y + 2, walk);
    }
  }

  // special door
  m.doors.push({ x: 10, y: 140, to: 'sewer', tx: 15, ty: 16, label: 'Вход в канализацию' });

  // props: trees in park & streets
  const treeSpots: [number, number][] = [];
  for (let i = 0; i < 60; i++) {
    const x = r.int(70, 104);
    const y = r.int(3, 48);
    if (isSolid(m, x, y) || getTile(m, x, y) === walk || getTile(m, x, y) === water) continue;
    treeSpots.push([x, y]);
  }
  for (let i = 0; i < 26; i++) {
    const x = r.int(2, 58);
    const y = r.int(2, 48);
    if (isSolid(m, x, y) || getTile(m, x, y) !== grass) continue;
    treeSpots.push([x, y]);
  }
  for (let i = 0; i < 20; i++) {
    const x = r.int(156, 216);
    const y = r.int(2, 48);
    if (isSolid(m, x, y) || getTile(m, x, y) !== grass) continue;
    treeSpots.push([x, y]);
  }
  for (const [x, y] of treeSpots) {
    addProp(m, { kind: 'tree', x, y, w: 1, h: 1, solid: true, layer: 'over', variant: r.chance(0.35) ? 1 : r.chance(0.5) ? 0 : 2 });
  }
  // bushes
  for (let i = 0; i < 50; i++) {
    const x = r.int(2, 214);
    const y = r.int(2, 156);
    if (isSolid(m, x, y)) continue;
    const t = getTile(m, x, y);
    if (t !== grass && t !== sak) continue;
    addProp(m, { kind: 'bush', x, y, w: 1, h: 1, solid: false, variant: r.int(0, 2) });
  }

  // street lamps
  for (let x = 4; x < CITY_W; x += 9) {
    for (const y of [50, 58, 102, 110]) {
      if (isSolid(m, x, y) || isSolid(m, x, y + 1)) continue;
      if (getTile(m, x, y) !== walk) continue;
      addProp(m, { kind: 'lamp', x, y, w: 1, h: 1, solid: false, lit: true });
    }
  }
  for (let y = 4; y < CITY_H; y += 9) {
    for (const x of [60, 68, 146, 154]) {
      if (isSolid(m, x, y) || getTile(m, x, y) !== walk) continue;
      addProp(m, { kind: 'lamp', x, y, w: 1, h: 1, solid: false, lit: true });
    }
  }

  // street furniture
  for (let i = 0; i < 40; i++) {
    const x = r.int(2, 216);
    const y = r.int(2, 156);
    if (isSolid(m, x, y)) continue;
    const t = getTile(m, x, y);
    if (t !== walk && t !== grass) continue;
    const kinds = ['bench', 'hydrant', 'trash', 'planter', 'vending', 'manhole', 'puddle'];
    const k = r.pick(kinds);
    if (k === 'bench' && isSolid(m, x + 1, y)) continue;
    addProp(m, {
      kind: k,
      x,
      y,
      w: k === 'bench' ? 2 : 1,
      h: 1,
      solid: k === 'vending' || k === 'bench' || k === 'planter',
      variant: r.int(0, 2),
      color: k === 'vending' ? r.pick(['#c83a4a', '#3a8ac8', '#4aa86a']) : undefined,
    });
  }
  // dense street furniture on paved plazas
  for (let i = 0; i < 90; i++) {
    const x = r.int(2, 216);
    const y = r.int(2, 156);
    if (isSolid(m, x, y) || getTile(m, x, y) !== walk) continue;
    const d = districtAt(x, y);
    if (d.id !== 'shopping' && d.id !== 'downtown' && d.id !== 'night') continue;
    const k = r.pick(['planter', 'bench', 'vending', 'manhole', 'puddle', 'trash', 'hydrant']);
    if (k === 'bench' && isSolid(m, x + 1, y)) continue;
    addProp(m, {
      kind: k,
      x,
      y,
      w: k === 'bench' ? 2 : 1,
      h: 1,
      solid: k === 'vending' || k === 'bench' || k === 'planter',
      color: k === 'vending' ? r.pick(['#c83a4a', '#3a8ac8', '#4aa86a', '#c8a03a']) : undefined,
    });
  }
  // shopping street neon
  for (const [x, y, t, c] of [
    [4, 68, 'АКАРИ', '#ffb03a'],
    [20, 68, 'МОД', '#ff5c9a'],
    [36, 66, '24/7', '#7ad0ff'],
    [48, 66, 'КНИГИ', '#8ae07a'],
    [72, 66, 'СЭЙКО', '#ff6a6a'],
    [96, 66, 'CCG', '#9ab0ff'],
    [116, 66, 'РЭЙН', '#c0a0ff'],
    [180, 66, 'УТА', '#4bd9d0'],
  ] as [number, number, string, string][]) {
    if (!isSolid(m, x, y)) addProp(m, { kind: 'sign', x, y, w: 1, h: 1, text: t, color: c, variant: 1, lit: true });
  }
  // parked cars
  for (let i = 0; i < 16; i++) {
    const y = r.pick([52, 57, 104, 109]);
    const x = r.int(4, 210);
    if (getTile(m, x, y) !== road || getTile(m, x + 1, y) !== road) continue;
    addProp(m, {
      kind: 'car',
      x,
      y,
      w: 2,
      h: 1,
      solid: true,
      color: r.pick(['#3a5a9a', '#8a2a3a', '#c8c8d0', '#2a4a3a', '#5a3a6a', '#c8a03a']),
    });
  }
  // street trees along sidewalks
  for (let x = 6; x < CITY_W - 4; x += 11) {
    for (const y of [59, 103]) {
      if (getTile(m, x, y) === walk && !isSolid(m, x, y)) {
        addProp(m, { kind: 'tree', x, y, w: 1, h: 1, solid: true, layer: 'over', variant: r.chance(0.3) ? 1 : 0 });
      }
    }
  }
  // park props
  addProp(m, { kind: 'fountain', x: 85, y: 28, w: 4, h: 3, solid: true });
  addProp(m, { kind: 'statue', x: 92, y: 20, w: 2, h: 2, solid: true });
  for (const [x, y] of [
    [78, 30],
    [80, 32],
    [96, 30],
    [98, 32],
    [84, 36],
    [92, 36],
  ]) {
    addProp(m, { kind: 'bench', x, y, w: 2, h: 1, solid: true });
  }
  for (const [x, y] of [
    [74, 24],
    [100, 24],
    [74, 40],
    [100, 40],
  ]) {
    addProp(m, { kind: 'plant', x, y, w: 1, h: 1 });
  }

  // market stalls
  for (let i = 0; i < 5; i++) {
    const x = 72 + i * 8;
    if (isSolid(m, x, 116)) continue;
    addProp(m, { kind: 'counter', x, y: 116, w: 3, h: 1, solid: true });
    addProp(m, { kind: 'awning', x: x - 1, y: 114, w: 5, h: 1, color: ['#d94b5a', '#4a8ad9', '#d9a44b'][i % 3] });
  }

  // night district neon signs
  addProp(m, { kind: 'sign', x: 156, y: 63, w: 1, h: 1, text: 'АКАРЭН', color: '#ff3ea5', variant: 1, lit: true });
  addProp(m, { kind: 'sign', x: 177, y: 63, w: 1, h: 1, text: 'БАР', color: '#4bd9d0', variant: 1, lit: true });
  addProp(m, { kind: 'sign', x: 193, y: 63, w: 1, h: 1, text: 'ЛОТОС', color: '#ffe08a', variant: 1, lit: true });
  addProp(m, { kind: 'sign', x: 212, y: 80, w: 1, h: 1, text: 'ОТЕЛЬ', color: '#ff5c7a', variant: 1, lit: true });
  addProp(m, { kind: 'sign', x: 156, y: 74, w: 1, h: 1, text: '24/7', color: '#7ad0ff', variant: 1, lit: true });
  addProp(m, { kind: 'vending', x: 156, y: 70, w: 1, h: 1, solid: true, color: '#c83a4a' });
  addProp(m, { kind: 'graffiti', x: 175, y: 74, w: 2, h: 2 });
  addProp(m, { kind: 'trash', x: 193, y: 72, w: 1, h: 1 });
  addProp(m, { kind: 'trash', x: 194, y: 72, w: 1, h: 1 });

  // abandoned props
  for (let i = 0; i < 14; i++) {
    const x = r.int(3, 58);
    const y = r.int(112, 156);
    if (isSolid(m, x, y)) continue;
    addProp(m, { kind: r.pick(['crate', 'barrel', 'trash', 'graffiti']), x, y, w: 1, h: 1, solid: r.chance(0.4) });
  }
  addProp(m, { kind: 'stairs', x: 10, y: 140, w: 1, h: 1, solid: false });

  // construction in SE
  for (let i = 0; i < 10; i++) {
    const x = r.int(156, 214);
    const y = r.int(140, 156);
    if (isSolid(m, x, y)) continue;
    addProp(m, { kind: 'crate', x, y, w: 1, h: 1, solid: true });
  }
  addProp(m, { kind: 'fence', x: 156, y: 138, w: 10, h: 1, solid: true });

  // traffic lights
  for (const [x, y] of [
    [60, 50],
    [68, 50],
    [60, 58],
    [68, 58],
    [146, 50],
    [154, 50],
  ]) {
    if (!isSolid(m, x, y)) addProp(m, { kind: 'trafficLight', x, y, w: 1, h: 1, solid: false });
  }

  return m;
}

// ---------------- WORLD ASSEMBLY ----------------
export interface World {
  maps: Record<string, GameMap>;
  buildings: BuildingDef[];
}

export function buildWorld(seed: number): World {
  const maps: Record<string, GameMap> = {};
  const city = buildCity(seed);
  maps.city = city;

  const doorLookup: Record<string, { x: number; y: number }> = {};
  for (const b of BUILDINGS) {
    doorLookup[b.id] = { x: b.x + b.doorX, y: b.y + b.h - 1 };
  }

  for (const b of BUILDINGS) {
    if (!b.interior) continue;
    const key = 'b:' + b.id;
    if (maps[key]) continue;
    const d = doorLookup[b.id];
    const m = makeInterior(b.interior, b.name, d);
    m.id = key;
    m.base = b.interior;
    maps[key] = m;
    if (!maps[b.interior]) maps[b.interior] = m;
  }
  // special maps
  maps.sewer = makeInterior('sewer', 'Канализация', { x: 10, y: 140 });
  maps.sewer.danger = 0.65;
  maps.hideout = makeInterior('hideout', 'Убежище гулей', { x: 44, y: 128 });
  maps.hideout.danger = 0.35;
  maps.ruins.danger = 0.75;
  maps.warehouse.danger = 0.25;
  maps.factory.danger = 0.3;
  // hideout only connects to the sewer
  maps.hideout.doors = maps.hideout.doors.filter((d) => d.to !== 'city');
  maps.sewer.doors.push({ x: 26, y: 2, to: 'hideout', tx: 12, ty: 13, label: 'Тайная дверь' });
  maps.hideout.doors.push({ x: 12, y: 14, to: 'sewer', tx: 25, ty: 3, label: 'В канализацию' });

  return { maps, buildings: BUILDINGS };
}

export function districtAt(x: number, y: number): DistrictDef {
  for (const d of DISTRICTS) {
    if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return d;
  }
  return DISTRICTS[0];
}

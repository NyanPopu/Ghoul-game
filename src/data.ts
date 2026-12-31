import {professions,type Profile} from './professions';
// ─── Мир: регионы, фракции, черты, профессии, недвижимость ──────────────────
import type { Property, RaceId, Stats } from './types';

export const REGIONS: { id: string; name: string; desc: string; danger: number; wealth: number; factionKey: string | null; secrets: string[] }[] = [
  { id: 'northwood', name: 'Нортвуд', desc: 'Тихий город у края древнего леса. Люди не подозревают, что лес смотрит в ответ.', danger: 25, wealth: 50, factionKey: 'hunters', secrets: ['Под ратушей — вход в катакомбы.', 'Лесничий знает больше, чем говорит.'] },
  { id: 'blackforest', name: 'Чёрный лес', desc: 'Территория древних существ. Свет сюда не добирается.', danger: 70, wealth: 40, factionKey: 'ancients', secrets: ['В центре леса стоит древний алтарь.', 'Здесь помнят каждое имя.'] },
  { id: 'bloodquarter', name: 'Кровавый квартал', desc: 'Район вампиров: дворцы, вечные тусовки и Совет древних.', danger: 55, wealth: 85, factionKey: 'council', secrets: ['Совет древних заседает под часами.', 'Кланы не забывают долгов.'] },
  { id: 'evermore', name: 'Академия Эвермор', desc: 'Школа магии: башни, библиотеки и строгие экзамены.', danger: 35, wealth: 70, factionKey: 'academy', secrets: ['Запретная секция закрыта на века.', 'Один из преподавателей не живой.'] },
  { id: 'forgotten', name: 'Забытый мир', desc: 'Измерение древних существ. Время течёт иначе.', danger: 85, wealth: 60, factionKey: 'ancients', secrets: ['Здесь растут деревья из воспоминаний.', 'Граница мира — стена из тумана.'] },
  { id: 'underground', name: 'Подземное королевство', desc: 'Владения демонов: троны, договоры и политика Бездны.', danger: 75, wealth: 90, factionKey: 'infernal', secrets: ['Престол стоит на заключённом договоре.', 'Имена правителей меняются каждую эпоху.'] },
  { id: 'silvercoast', name: 'Серебряное побережье', desc: 'Берег, где по ночам поют сирены. Днём — пристань и рынок.', danger: 45, wealth: 65, factionKey: 'tide', secrets: ['Под пристанью — вход в подводный город.', 'Штормы здесь предупреждают о войнах.'] },
  { id: 'oldtown', name: 'Старый город', desc: 'Территория людей: гильдии, охотники, тайные общества и рынки.', danger: 30, wealth: 75, factionKey: 'hunters', secrets: ['Гильдия охотников хранит список всех известных существ.', 'На старом рынке продают артефакты без вопросов.'] },
];

export const REGION_IDS = REGIONS.map((r) => r.id);

/** Исторические эпохи: технологии, отношение к сверхъестественному, экономика. */
export interface EraDef {
  id: string;
  name: string;
  start: number;
  desc: string;
  tech: number;          // множитель оплаты труда
  suspicionBase: number; // базовое подозрение к нечеловекам
  bankRate: number;      // годовая ставка по вкладу
  flavor: string;
}

export const ERAS: EraDef[] = [
  { id: 'medieval', name: 'Средневековье', start: 1200, desc: 'Крепости, костры и вера в чудеса. Нечеловеков боятся и ловят.', tech: 1, suspicionBase: 45, bankRate: 0.02, flavor: 'Факелы, ярмарки и тайные обряды в лесах.' },
  { id: 'xviii', name: 'XVIII век', start: 1700, desc: 'Просвещение и салоны: магия уходит в кабинеты учёных.', tech: 1.3, suspicionBase: 35, bankRate: 0.03, flavor: 'Перья, парики и первые научные трактаты о нечеловеках.' },
  { id: 'xix', name: 'XIX век', start: 1800, desc: 'Пар и железо. Охотники вооружены как никогда.', tech: 1.7, suspicionBase: 40, bankRate: 0.035, flavor: 'Паровозы, газовые фонари и бульварные газеты.' },
  { id: 'xx', name: 'XX век', start: 1900, desc: 'Век войны и тайных служб: Завеса создана.', tech: 2.4, suspicionBase: 30, bankRate: 0.04, flavor: 'Радио, кинематограф и всемирные заговоры.' },
  { id: 'modern', name: 'Современность', start: 2000, desc: 'Смартфоны и камеры. Скрываться сложнее, но знания доступны.', tech: 3.2, suspicionBase: 25, bankRate: 0.045, flavor: 'Сети, блоги и подпольные форумы ордена.' },
  { id: 'future', name: 'Будущее', start: 2100, desc: 'Колонии, ИИ и магические технологии. Сверхъестественное стало наукой.', tech: 4.5, suspicionBase: 15, bankRate: 0.05, flavor: 'Орбитальные станции и лаборатории, где магию измеряют приборами.' },
];

export function eraOfYear(year: number): EraDef {
  let cur = ERAS[0];
  for (const e of ERAS) if (year >= e.start) cur = e;
  return cur;
}

export function regionName(id: string): string {
  return REGIONS.find((r) => r.id === id)?.name ?? id;
}

export const FACTION_DEFS: { key: string; name: string; type: string; ideology: string; region: string; ranks: string[] }[] = [
  { key: 'hunters', name: 'Орден охотников', type: 'орден', ideology: 'Защита людей от ночных созданий.', region: 'oldtown', ranks: ['Новобранец', 'Охотник', 'Ветеран', 'Мастер', 'Владыка охоты'] },
  { key: 'council', name: 'Совет древних вампиров', type: 'совет', ideology: 'Власть древней крови и тайна клана.', region: 'bloodquarter', ranks: ['Новорождённый', 'Слуга клана', 'Советник', 'Древний', 'Первый среди равных'] },
  { key: 'pack', name: 'Великая стая', type: 'стая', ideology: 'Сила, верность и воля к стае.', region: 'blackforest', ranks: ['Щенок', 'Волк', 'Бета', 'Альфа', 'Старейшина'] },
  { key: 'coven', name: 'Ковен Эвермор', type: 'ковен', ideology: 'Знание и власть магии.', region: 'evermore', ranks: ['Ученица', 'Практикующая', 'Мастер', 'Совет ковена', 'Верховная'] },
  { key: 'infernal', name: 'Двор Бездны', type: 'иерархия', ideology: 'Договоры и порядок Бездны.', region: 'underground', ranks: ['Младший', 'Служитель', 'Князь', 'Архидемон', 'Владыка'] },
  { key: 'tide', name: 'Морской двор', type: 'двор', ideology: 'Глубина, песни и власть приливов.', region: 'silvercoast', ranks: ['Ребёнок глубин', 'Певица', 'Хранительница', 'Королева'] },
  { key: 'academy', name: 'Академия Эвермор', type: 'академия', ideology: 'Наука и магия ради будущего.', region: 'evermore', ranks: ['Студент', 'Магистр', 'Профессор', 'Ректор'] },
  { key: 'ancients', name: 'Древние', type: 'тайное общество', ideology: 'Помнят прошлое и хранят забытое.', region: 'forgotten', ranks: ['Посвящённый', 'Хранитель', 'Древний', 'Голос забвения'] },
  { key: 'veil', name: 'Завеса', type: 'тайное общество', ideology: 'Мир людей не должен знать правду.', region: 'northwood', ranks: ['Агент', 'Куратор', 'Маска', 'Первая маска'] },
  { key: 'court', name: 'Двор фей', type: 'двор', ideology: 'Равновесие светлого и тёмного дворов.', region: 'forgotten', ranks: ['Малая фея', 'Герольд', 'Совет двора', 'Корона'] },
];

export interface PropertyDef extends Property {}

/** Призвания: долгий путь мастерства — 45 лет работы до вершины. */
export const CALLINGS: Record<string, { icon: string; name: string; stat: string; great: string }> = {
  science: { icon: '🔬', name: 'Учёный', stat: 'intelligence', great: 'выдающийся учёный' },
  art: { icon: '🎨', name: 'Художник', stat: 'beauty', great: 'выдающийся художник' },
  words: { icon: '📜', name: 'Писатель', stat: 'intelligence', great: 'великий писатель' },
  music: { icon: '🎵', name: 'Музыкант', stat: 'influence', great: 'великий музыкант' },
};

/** Способы начать отношения: свои у каждой эпохи, есть бесплатные и платные. */
export interface DateMethod {
  id: string;
  icon: string;
  name: string;
  cost: number;
  /** индекс эпохи от (включительно) */
  eraFrom: number;
  /** индекс эпохи до (включительно), если не задан — до конца времён */
  eraTo?: number;
  /** базовый шанс успеха 0..1 */
  base: number;
  /** ключевой стат, улучшающий шанс (+стат/400) */
  stat?: string;
}

export const DATE_METHODS: DateMethod[] = [
  // Средневековье
  { id: 'song', icon: '🎵', name: 'Песнь под окном', cost: 0, eraFrom: 0, eraTo: 0, base: 0.3, stat: 'beauty' },
  { id: 'match', icon: '💍', name: 'Сватовство через старейшин', cost: 2000, eraFrom: 0, eraTo: 0, base: 0.5, stat: 'influence' },
  { id: 'tournament', icon: '⚔️', name: 'Турнир в честь дамы', cost: 5000, eraFrom: 0, eraTo: 0, base: 0.35, stat: 'strength' },
  // Новое время (XVIII–XIX)
  { id: 'ball', icon: '🩰', name: 'Бал-свидание', cost: 1500, eraFrom: 1, eraTo: 2, base: 0.4, stat: 'beauty' },
  { id: 'paper', icon: '📜', name: 'Объявление в газете', cost: 500, eraFrom: 1, eraTo: 2, base: 0.45 },
  { id: 'friends', icon: '🤝', name: 'Через друзей', cost: 0, eraFrom: 1, base: 0.4 },
  // XX век и дальше
  { id: 'club', icon: '🪩', name: 'Вечеринка в клубе', cost: 800, eraFrom: 3, base: 0.4, stat: 'beauty' },
  { id: 'app', icon: '📱', name: 'Знакомство в сети', cost: 300, eraFrom: 3, base: 0.45, stat: 'intelligence' },
];

// Игровые периоды продаж и цены. После снятия с продажи остаётся вторичный рынок.
const models:[string,string,number,number,number,number,Property['rarity']][]=[
  ['modelt', 'Ford Model T', 1908, 1927, 8500, 4, 'rare'],
  ['gaz21', 'ГАЗ-21 «Волга»', 1956, 1970, 18000, 5, 'rare'],
  ['mustang', 'Ford Mustang', 1965, 2045, 57000, 4, 'unusual'],
  ['911', 'Porsche 911', 1965, 2055, 155000, 4, 'rare'],
  ['corolla', 'Toyota Corolla', 1967, 2040, 22000, 5, 'ordinary'],
  ['vaz2101', 'ВАЗ-2101 «Жигули»', 1970, 1983, 6500, 5, 'unusual'],
  ['golf', 'Volkswagen Golf', 1975, 2035, 26500, 5, 'ordinary'],
  ['niva', 'LADA Niva', 1977, 2035, 14500, 4, 'unusual'],
  ['gclass', 'Mercedes-Benz G-Class', 1980, 2050, 170000, 5, 'rare'],
  ['m5', 'BMW M5', 1985, 2050, 119000, 5, 'rare'],
  ['f40', 'Ferrari F40', 1987, 1992, 380000, 2, 'legendary'],
  ['mx5', 'Mazda MX-5', 1990, 2035, 32000, 2, 'unusual'],
  ['supra', 'Toyota Supra A80', 1993, 2002, 52000, 4, 'rare'],
  ['r34', 'Nissan Skyline GT-R R34', 1999, 2002, 78000, 4, 'legendary'],
  ['x5', 'BMW X5', 2000, 2040, 72000, 5, 'unusual'],
  ['veyron', 'Bugatti Veyron', 2005, 2015, 1200000, 2, 'legendary'],
  ['r8', 'Audi R8', 2007, 2024, 165000, 2, 'rare'],
  ['gtr', 'Nissan GT-R', 2008, 2025, 115000, 4, 'rare'],
  ['granta', 'LADA Granta', 2012, 2032, 10800, 5, 'ordinary'],
  ['models', 'Tesla Model S', 2012, 2030, 82000, 5, 'unusual'],
  ['huracan', 'Lamborghini Huracán', 2014, 2024, 255000, 2, 'rare'],
  ['vesta', 'LADA Vesta', 2015, 2040, 17500, 5, 'ordinary'],
  ['model3', 'Tesla Model 3', 2017, 2040, 39800, 5, 'ordinary'],
  ['urus', 'Lamborghini Urus', 2018, 2045, 245000, 5, 'rare'],
  ['taycan', 'Porsche Taycan', 2020, 2050, 109000, 4, 'rare'],
  ['cybertruck', 'Tesla Cybertruck', 2024, 2045, 95000, 5, 'unusual'],
];
const cars:PropertyDef[]=models.map(([key,name,availableFrom,availableTo,price,seats,rarity])=>({
 id:'v_auto_'+key,name,availableFrom,availableTo,price,seats,rarity,
 region:'__global__',income:0,kind:'vehicle',icon:price>=110000?'🏎️':'🚗'
}));

export const PROPERTY_CATALOG: Record<string, PropertyDef[]> = {
  northwood: [
    { id: 'n_house', name: 'Дом у леса', region: 'northwood', price: 40000, income: 0, kind: 'house' },
    { id: 'n_cottage', name: 'Изба', region: 'northwood', price: 15000, income: 0, kind: 'house' },
    { id: 'n_flat', name: 'Квартира над магазином', region: 'northwood', price: 25000, income: 300, kind: 'flat' },
    { id: 'n_mill', name: 'Старая мельница', region: 'northwood', price: 30000, income: 400, kind: 'house', desc: 'Тихий дом с водяным колесом.' },
    { id: 'n_grove', name: 'Тихая роща', region: 'northwood', price: 22000, income: 0, kind: 'shrine', desc: 'Место силы леса.', effect: { stat: 'stability', per: 0.4, label: 'стабильность' } },
  ],
  oldtown: [
    { id: 'o_tower', rarity: 'rare', name: 'Башня гильдии', region: 'oldtown', price: 90000, income: 800, kind: 'estate' },
    { id: 'o_house', name: 'Каменный дом', region: 'oldtown', price: 60000, income: 0, kind: 'house' },
    { id: 'o_shop', name: 'Лавка на рынке', region: 'oldtown', price: 45000, income: 1200, kind: 'estate' },
    { id: 'o_pent', name: 'Верхний этаж гильдии', region: 'oldtown', price: 120000, income: 1000, kind: 'estate', desc: 'Вид на весь Старый город.' },
    { id: 'o_range', name: 'Стрельбище', region: 'oldtown', price: 40000, income: 200, kind: 'estate', desc: 'Тир гильдии охотников.', effect: { stat: 'strength', per: 0.4, label: 'сила' } },
  ],
  bloodquarter: [
    { id: 'b_palace', rarity: 'rare', name: 'Ночной дворец', region: 'bloodquarter', price: 250000, income: 3000, kind: 'estate' },
    { id: 'b_mansion', name: 'Особняк клана', region: 'bloodquarter', price: 120000, income: 1500, kind: 'estate' },
    { id: 'b_cellar', name: 'Крипта', region: 'bloodquarter', price: 35000, income: 0, kind: 'lair' },
    { id: 'b_tower', name: 'Башня клана', region: 'bloodquarter', price: 180000, income: 2000, kind: 'estate', desc: 'Ночная сторожевая башня.' },
    { id: 'b_vault', name: 'Хранилище клана', region: 'bloodquarter', price: 90000, income: 600, kind: 'lair', desc: 'Сейф от всех глаз.', effect: { stat: 'suspicion', per: -0.4, label: 'меньше подозрений' } },
  ],
  evermore: [
    { id: 'e_tower', name: 'Студенческая башня', region: 'evermore', price: 70000, income: 0, kind: 'tower' },
    { id: 'e_lab', name: 'Лаборатория магии', region: 'evermore', price: 110000, income: 900, kind: 'lab' },
    { id: 'e_library', name: 'Личная библиотека', region: 'evermore', price: 90000, income: 500, kind: 'tower', desc: 'Пять этажей заклинаний.', effect: { stat: 'intelligence', per: 0.5, label: 'интеллект' } },
    { id: 'e_garden', name: 'Сад чудесных растений', region: 'evermore', price: 60000, income: 300, kind: 'shrine', desc: 'Здесь растёт магия.', effect: { stat: 'magic', per: 0.4, label: 'магия' } },
  ],
  blackforest: [
    { id: 'bf_lair', name: 'Волчье логово', region: 'blackforest', price: 55000, income: 0, kind: 'lair' },
    { id: 'bf_den', name: 'Логово стаи', region: 'blackforest', price: 80000, income: 400, kind: 'lair' },
    { id: 'bf_roots', name: 'Дом среди корней', region: 'blackforest', price: 45000, income: 300, kind: 'house', desc: 'Древо вросло в стены.' },
    { id: 'bf_altar', name: 'Лесной алтарь', region: 'blackforest', price: 70000, income: 0, kind: 'shrine', desc: 'Дар древних.', effect: { stat: 'selfControl', per: 0.5, label: 'контроль' } },
  ],
  silvercoast: [
    { id: 's_dome', name: 'Подводный купол', region: 'silvercoast', price: 130000, income: 1200, kind: 'estate' },
    { id: 's_house', name: 'Дом на берегу', region: 'silvercoast', price: 65000, income: 500, kind: 'house' },
    { id: 's_lighthouse', name: 'Маяк', region: 'silvercoast', price: 75000, income: 800, kind: 'tower', desc: 'Огонь виден с моря.' },
    { id: 's_pearl', name: 'Жемчужная ферма', region: 'silvercoast', price: 100000, income: 1400, kind: 'estate', desc: 'Сирены платят за тишину.' },
  ],
  underground: [
    { id: 'u_throne', name: 'Зал тронов (аренда)', region: 'underground', price: 300000, income: 5000, kind: 'estate' },
    { id: 'u_cell', name: 'Келья слуг', region: 'underground', price: 20000, income: 0, kind: 'flat' },
    { id: 'u_forge', name: 'Кузня Бездны', region: 'underground', price: 140000, income: 1600, kind: 'lab', desc: 'Огненное ремесло.', effect: { stat: 'strength', per: 0.4, label: 'сила' } },
    { id: 'u_archive', name: 'Архив договоров', region: 'underground', price: 80000, income: 400, kind: 'tower', desc: 'Здесь записано всё.', effect: { stat: 'influence', per: 0.4, label: 'влияние' } },
  ],
  forgotten: [
    { id: 'f_shrine', rarity: 'rare', name: 'Древнее святилище', region: 'forgotten', price: 95000, income: 700, kind: 'shrine' },
    { id: 'f_ruin', rarity: 'rare', name: 'Руины башни', region: 'forgotten', price: 30000, income: 0, kind: 'tower' },
    { id: 'f_obelisk', rarity: 'rare', name: 'Обелиск памяти', region: 'forgotten', price: 60000, income: 400, kind: 'shrine', desc: 'Помнит каждое имя.', effect: { stat: 'selfControl', per: 0.4, label: 'контроль' } },
    { id: 'f_garden', name: 'Сад из воспоминаний', region: 'forgotten', price: 85000, income: 300, kind: 'shrine', desc: 'Цветы из чужих снов.', effect: { stat: 'magic', per: 0.5, label: 'магия' } },
  ],
  // покупки, доступные в любом регионе
  __global__: [
    { id: 'hoard', name: 'Древнее драконье логово', region: '__global__', price: 180000, income: 500, kind: 'lair', rarity: 'legendary', eventOnly: true, effect: { stat: 'strength', per: 0.4, label: 'сила' } },
    { id: 'shrine', name: 'Святилище хранителя', region: '__global__', price: 90000, income: 300, kind: 'shrine', rarity: 'rare', eventOnly: true, effect: { stat: 'magic', per: 0.4, label: 'магия' } },
    { id: 'v_carriage', name: 'Карета', region: '__global__', price: 8000, income: 0, kind: 'vehicle', icon: '🐎', eraFrom: 0, eraTo: 2, availableFrom: 1200, availableTo: 1899, rarity: 'unusual', desc: 'Деревянная карета с упряжью.' },
    { id: 'v_wagon', name: 'Повозка', region: '__global__', price: 2000, income: 0, kind: 'vehicle', icon: '🛞', eraFrom: 0, eraTo: 0, availableFrom: 1200, availableTo: 1699, desc: 'Простая дорожная повозка.' },
    { id: 'v_broom', name: 'Летающая метла', region: '__global__', price: 20000, income: 0, kind: 'vehicle', icon: '🧹', eraFrom: 0, eraTo: 1, availableFrom: 1200, availableTo: 1799, rarity: 'rare', desc: 'Зачарованное изделие старой школы полёта.' },
    { id: 'v_horse', name: 'Скакун', region: '__global__', price: 4000, income: 0, kind: 'vehicle', icon: '🏇', eraFrom: 0, eraTo: 2, availableFrom: 1200, availableTo: 1899, desc: 'Живой конь; не становится антиквариатом, срок службы 25 лет.' },
    { id: 'v_ship', name: 'Ветроход', region: '__global__', price: 70000, income: 0, kind: 'vehicle', icon: '⛵', eraFrom: 0, eraTo: 2, availableFrom: 1200, availableTo: 1899, rarity: 'unusual', desc: 'Парусный корабль.' },
    { id: 'v_coach', name: 'Почтовый экипаж', region: '__global__', price: 11000, income: 0, kind: 'vehicle', icon: '🐎', eraFrom: 1, eraTo: 2, availableFrom: 1700, availableTo: 1899, rarity: 'unusual' },
    { id: 'v_steam', name: 'Паровой катер', region: '__global__', price: 52000, income: 0, kind: 'vehicle', icon: '🚢', eraFrom: 2, eraTo: 3, availableFrom: 1820, availableTo: 1920, rarity: 'rare' },
    { id: 'v_bicycle', name: 'Старинный велосипед', region: '__global__', price: 3500, income: 0, kind: 'vehicle', icon: '🚲', eraFrom: 2, eraTo: 3, availableFrom: 1860, availableTo: 1999, rarity: 'unusual' },
    { id: 'v_bike', name: 'Мотоцикл XX века', region: '__global__', price: 30000, income: 0, kind: 'vehicle', icon: '🏍️', eraFrom: 3, eraTo: 3, availableFrom: 1900, availableTo: 1999, rarity: 'unusual' },
    { id: 'v_car', name: 'Автомобиль XX века', region: '__global__', price: 60000, income: 0, kind: 'vehicle', icon: '🚗', eraFrom: 3, eraTo: 3, availableFrom: 1900, availableTo: 1999, rarity: 'unusual' },
    { id: 'v_modern_car', name: 'Современный автомобиль', region: '__global__', price: 42000, income: 0, kind: 'vehicle', icon: '🚗', eraFrom: 4, eraTo: 5, availableFrom: 2000, availableTo: 2149 },
    ...cars,
    { id: 'v_modern_bike', name: 'Современный мотоцикл', region: '__global__', price: 18000, income: 0, kind: 'vehicle', icon: '🏍️', eraFrom: 4, eraTo: 5, availableFrom: 2000, availableTo: 2149 },
    { id: 'v_city_bike', name: 'Городской велосипед', region: '__global__', price: 1200, income: 0, kind: 'vehicle', icon: '🚲', eraFrom: 4, availableFrom: 2000 },
    { id: 'v_electric', name: 'Электромобиль', region: '__global__', price: 62000, income: 0, kind: 'vehicle', icon: '🔋', eraFrom: 4, availableFrom: 2010 },
    { id: 'v_dragonship', name: 'Драконий корабль', region: '__global__', price: 200000, income: 0, kind: 'vehicle', icon: '🐉', eraFrom: 4, availableFrom: 2000, rarity: 'legendary', desc: 'Магический корабль нового поколения.' },
    { id: 'v_drone', name: 'Личный лётный дрон', region: '__global__', price: 45000, income: 0, kind: 'vehicle', icon: '🚁', eraFrom: 4, availableFrom: 2040 },
    { id: 'v_aether', name: 'Антигравитационный экипаж', region: '__global__', price: 130000, income: 0, kind: 'vehicle', icon: '🛸', eraFrom: 5, availableFrom: 2100 },
    { id: 'v_portal', name: 'Переносной портальный модуль', region: '__global__', price: 480000, income: 0, kind: 'vehicle', icon: '🌀', eraFrom: 5, availableFrom: 2150, rarity: 'rare' },
    { id: 'c_portrait', name: 'Портрет предка', region: '__global__', price: 15000, income: 0, kind: 'collection', rarity: 'unusual', desc: 'Глядит одобрительно.', effect: { stat: 'reputation', per: 0.3, label: 'репутация' } },
    { id: 'c_trophies', name: 'Витрина трофеев', region: '__global__', price: 35000, income: 0, kind: 'collection', rarity: 'unusual', desc: 'Гости молчат.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_library', name: 'Библиотека редкостей', region: '__global__', price: 45000, income: 200, kind: 'collection', rarity: 'rare', desc: 'Редкие фолианты.', effect: { stat: 'intelligence', per: 0.4, label: 'интеллект' } },
    { id: 'c_relics', name: 'Сундук реликвий', region: '__global__', price: 90000, income: 300, kind: 'collection', rarity: 'legendary', desc: 'Тёплое сияние.', effect: { stat: 'selfControl', per: 0.3, label: 'контроль' } },
    // ── предметы эпох (покупаются только в свою эпоху) ──
    { id: 'c_axe', name: 'Клинок предков', region: '__global__', price: 12000, income: 0, kind: 'collection', icon: '⚔️', eraFrom: 0, eraTo: 0, availableFrom: 1200, availableTo: 1699, rarity: 'rare', desc: 'Кован для потомков.', effect: { stat: 'strength', per: 0.3, label: 'сила' } },
    { id: 'c_spellbook', name: 'Книга заклинаний', region: '__global__', price: 25000, income: 0, kind: 'collection', icon: '📖', eraFrom: 0, eraTo: 0, availableFrom: 1200, availableTo: 1699, rarity: 'legendary', desc: 'Буквы иногда шевелятся.', effect: { stat: 'magic', per: 0.4, label: 'магия' } },
    { id: 'c_armor', name: 'Кольчуга героя', region: '__global__', price: 18000, income: 0, kind: 'collection', icon: '🛡️', eraFrom: 0, eraTo: 0, availableFrom: 1200, availableTo: 1699, rarity: 'rare', desc: 'Пахнет подвигом.', effect: { stat: 'health', per: 0.2, label: 'здоровье' } },
    { id: 'c_wig', name: 'Парик и лента', region: '__global__', price: 9000, income: 0, kind: 'collection', icon: '🎩', eraFrom: 1, eraTo: 1, availableFrom: 1700, availableTo: 1799, rarity: 'unusual', desc: 'Мода Просвещения.', effect: { stat: 'beauty', per: 0.3, label: 'красота' } },
    { id: 'c_cabinet', name: 'Кабинет учёного', region: '__global__', price: 30000, income: 150, kind: 'collection', icon: '🔬', eraFrom: 1, eraTo: 1, availableFrom: 1700, availableTo: 1799, rarity: 'rare', desc: 'Перья, склянки и трактаты.', effect: { stat: 'intelligence', per: 0.4, label: 'интеллект' } },
    { id: 'c_camera', name: 'Фотоаппарат', region: '__global__', price: 12000, income: 0, kind: 'collection', icon: '📷', eraFrom: 2, eraTo: 2, availableFrom: 1840, availableTo: 1899, rarity: 'rare', desc: 'Свет ловит правду.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_loco', name: 'Модель паровоза', region: '__global__', price: 15000, income: 0, kind: 'collection', icon: '🚂', eraFrom: 2, eraTo: 2, availableFrom: 1820, availableTo: 1899, rarity: 'unusual', desc: 'Пар и железо на столе.', effect: { stat: 'intelligence', per: 0.2, label: 'интеллект' } },
    { id: 'c_radio', name: 'Домашнее радио', region: '__global__', price: 6000, income: 0, kind: 'collection', icon: '📻', eraFrom: 3, eraTo: 3, availableFrom: 1920, availableTo: 1999, rarity: 'unusual', desc: 'Голоса эфира.', effect: { stat: 'stability', per: 0.3, label: 'стабильность' } },
    { id: 'c_vinyl', name: 'Виниловая коллекция', region: '__global__', price: 10000, income: 0, kind: 'collection', icon: '🎵', eraFrom: 3, eraTo: 3, availableFrom: 1950, availableTo: 1999, rarity: 'rare', desc: 'Трещание пластинок.', effect: { stat: 'reputation', per: 0.3, label: 'репутация' } },
    { id: 'c_smart', name: 'Флагманский смартфон', region: '__global__', price: 8000, income: 0, kind: 'collection', icon: '📱', eraFrom: 4, eraTo: 4, availableFrom: 2007, availableTo: 2099, rarity: 'ordinary', desc: 'Весь мир в кармане.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_pc', name: 'Игровой ПК', region: '__global__', price: 15000, income: 0, kind: 'collection', icon: '💻', eraFrom: 4, eraTo: 4, availableFrom: 2000, availableTo: 2099, rarity: 'ordinary', desc: 'Кадры и стратегии.', effect: { stat: 'intelligence', per: 0.3, label: 'интеллект' } },
    { id: 'c_neural', name: 'Нейроинтерфейс', region: '__global__', price: 60000, income: 0, kind: 'collection', icon: '🧠', eraFrom: 5, availableFrom: 2100, rarity: 'ordinary', desc: 'Мысли как провода.', effect: { stat: 'intelligence', per: 0.5, label: 'интеллект' } },
    { id: 'c_storm', name: 'Синтезатор стихий', region: '__global__', price: 80000, income: 0, kind: 'collection', icon: '⚡', eraFrom: 5, availableFrom: 2120, rarity: 'rare', desc: 'Магия, измеряемая приборами.', effect: { stat: 'magic', per: 0.5, label: 'магия' } },
  ],
};

export const TRAITS: Record<string, { name: string; desc: string; good?: boolean }> = {
  brave: { name: 'Храбрый', desc: 'Не отступает перед опасностью.', good: true },
  coward: { name: 'Трусливый', desc: 'Избегает риска; теряет влияние.', good: false },
  kind: { name: 'Добрый', desc: 'Часто помогает, +доверие.', good: true },
  cruel: { name: 'Жестокий', desc: 'Жертвы не прощают; +репутация среди злых.', good: false },
  clever: { name: 'Хитрый', desc: '+интеллект в интригах.', good: true },
  honest: { name: 'Честный', desc: '+доверие, −деньги в сделках.', good: true },
  ambitious: { name: 'Амбициозный', desc: 'Быстрее растёт в ранге.', good: true },
  lazy: { name: 'Ленивый', desc: 'Медленнее растёт мастерство.', good: false },
  loyal: { name: 'Верный', desc: '+преданность в отношениях.', good: true },
  greedy: { name: 'Жадный', desc: '+доход, −щедрость.', good: false },
  curious: { name: 'Любознательный', desc: 'Частее находит тайны.', good: true },
  stubborn: { name: 'Упрямый', desc: 'Держит слово, трудно договориться.', good: false },
  charming: { name: 'Обаятельный', desc: '+симпатия при знакомстве.', good: true },
  paranoid: { name: 'Параноик', desc: 'Осторожен; меньше попадает в ловушки.', good: false },
  poetic: { name: 'Поэтичный', desc: 'Глубокие разговоры, +искусство.', good: true },
  wild: { name: 'Дикий', desc: '+сила в звериных ситуациях.', good: false },
};

export const TRAIT_KEYS = Object.keys(TRAITS);

export interface JobDef {
  profile?: Profile;
  id: string;
  name: string;
  desc: string;
  minLevel: number; // min stats level
  stat: string;
  pay: number;
  firstYear?: number;
  lastYear?: number;
  successor?: string;
  races?: RaceId[];
  repReq?: { axis: 'people' | 'creatures' | 'politics' | 'family' | 'criminal' | 'academic'; min: number; label: string };
}

type Local=[string,string,keyof Stats,string,string,string];
export const local:Record<string,Local>={
 northwood:['Лесничий','Найти безопасную тропу для лесорубов','endurance','Лесопилка','Следы у реки привели к заброшенному мосту. Дорога снова открыта.','hunter'],
 blackforest:['Следопыт стаи','Сопроводить караван через чащу','agility','Питомник лунных трав','Волчьи метки вывели караван из тумана.','warrior'],
 bloodquarter:['Советник клана','Примирить два ночных дома','influence','Ночной салон','Дома обменялись фамильными печатями.','diplomat'],
 evermore:['Магический исследователь','Расшифровать дневник ректора','intelligence','Лавка заклинаний','В дневнике сохранился план старого крыла академии.','teacher'],
 forgotten:['Хранитель артефактов','Восстановить разрушенную печать','magic','Мастерская реликвий','Печать удержала разлом между мирами.','archivist'],
 underground:['Нотариус Бездны','Найти подвох в договоре','intelligence','Палата договоров','Вписанное между строк имя исчезло из договора.','smuggler'],
 silvercoast:['Капитан приливов','Вывести лодки из шторма','strength','Верфь','На рассвете все лодки вернулись в порт.','merchant'],
 oldtown:['Судья гильдии','Проверить спорную родословную','intelligence','Типография','Забытый наследник получил ключ от дома.','scribe']
};

export const JOBS: JobDef[] = [
  ...professions,
  ...Object.entries(local).map(([region,[name,,stat]])=>({id:'local_'+region,name,stat,desc:'Местная должность. За пределами региона оклад снижается на четверть.',minLevel:2,pay:8800})),
  { id: 'guard', name: 'Страж', desc: 'Охрана ворот и порядка.', minLevel: 1, stat: 'strength', pay: 3600 },
  { id: 'apprentice', name: 'Ученик', desc: 'Подмастерье в мастерской.', minLevel: 1, stat: 'intelligence', pay: 2100 },
  { id: 'scribe', name: 'Переписчик', desc: 'Хроники и письма.', minLevel: 1, stat: 'intelligence', pay: 3000 },
  { id: 'healer', name: 'Целитель', desc: 'Зелья и лечение ран.', minLevel: 2, stat: 'magic', pay: 5400, races: ['witch', 'human', 'kitsune', 'fairy', 'siren', 'fallen', 'hybrid'] },
  { id: 'hunter', name: 'Охотник на чудовищ', desc: 'Рискованная, но оплачиваемая работа.', minLevel: 2, stat: 'strength', pay: 7800, races: ['human', 'werewolf', 'hybrid'] },
  { id: 'teacher', name: 'Преподаватель магии', desc: 'Обучение в Академии Эвермор.', minLevel: 3, stat: 'intelligence', pay: 9600, races: ['witch', 'human', 'kitsune', 'fairy', 'dragon', 'lich', 'hybrid'], repReq: { axis: 'academic', min: 50, label: 'академическая репутация 50+' } },
  { id: 'diplomat', name: 'Дипломат', desc: 'Переговоры между фракциями.', minLevel: 3, stat: 'influence', pay: 10500, repReq: { axis: 'politics', min: 45, label: 'политический вес 45+' } },
  { id: 'archivist', name: 'Архивариус', desc: 'Хранитель знаний и тайн.', minLevel: 2, stat: 'intelligence', pay: 6600 },
  { id: 'smuggler', name: 'Контрабандист', desc: 'Тайные грузы через границы.', minLevel: 2, stat: 'agility', pay: 12000, repReq: { axis: 'criminal', min: 35, label: 'криминальный авторитет 35+' } },
  { id: 'alchemist', name: 'Алхимик', desc: 'Зелья, реактивы, редкости.', minLevel: 3, stat: 'magic', pay: 11400, races: ['witch', 'human', 'lich', 'kitsune', 'hybrid'] },
  { id: 'warrior', name: 'Воин клана', desc: 'Служба стае или клану.', minLevel: 2, stat: 'strength', pay: 7200 },
  { id: 'merchant', name: 'Торговец', desc: 'Рынок, караваны, барыши.', minLevel: 2, stat: 'intelligence', pay: 9000 },
  { id: 'spymaster', name: 'Шпион', desc: 'Тайны чужих фракций.', minLevel: 3, stat: 'agility', pay: 12600 },
  { id: 'relay_rider', name: 'Курьер почтовой станции', desc: 'Доставка писем между дорожными станциями.', minLevel: 1, stat: 'endurance', pay: 3300, firstYear: 1200, lastYear: 1899, successor: 'postal_dispatcher' },
  { id: 'print_compositor', name: 'Наборщик печатни', desc: 'Ручной набор объявлений, газет и книг.', minLevel: 1, stat: 'intelligence', pay: 4200, firstYear: 1700, lastYear: 1999, successor: 'digital_archivist' },
  { id: 'telegraphist', name: 'Телеграфист', desc: 'Передача сообщений между станциями.', minLevel: 1, stat: 'intelligence', pay: 4900, firstYear: 1850, lastYear: 1999, successor: 'digital_archivist' },
  { id: 'postal_dispatcher', name: 'Почтовый диспетчер', desc: 'Распределение посылок и маршрутов.', minLevel: 1, stat: 'endurance', pay: 5100, firstYear: 1900, lastYear: 2099, successor: 'portal_coordinator' },
  { id: 'digital_archivist', name: 'Редактор цифрового архива', desc: 'Оцифровка рукописей и ведение каталога.', minLevel: 1, stat: 'intelligence', pay: 6300, firstYear: 2000 },
  { id: 'portal_coordinator', name: 'Диспетчер портальной сети', desc: 'Координация рейсов через портальные узлы.', minLevel: 1, stat: 'endurance', pay: 7500, firstYear: 2100 },
  { id: 'weather_cartographer', name: 'Картограф стихий', desc: 'Прогноз потоков магической энергии.', minLevel: 2, stat: 'magic', pay: 9000, firstYear: 2120 },
  { id: 'artist', name: 'Артист', desc: 'Сцена, слава и восторженные поклонники.', minLevel: 1, stat: 'beauty', pay: 7500 },
];

export function jobInYear(job: JobDef, year: number): boolean {
  return year >= (job.firstYear ?? -Infinity) && year <= (job.lastYear ?? Infinity);
}

export const SCHOOLS = [
  { id: 'town_school', name: 'Нортвудская школа', region: 'northwood', cost: 0, years: 6 },
  { id: 'oldtown_gym', name: 'Гимназия Старого города', region: 'oldtown', cost: 3000, years: 6 },
  { id: 'evermore', name: 'Академия Эвермор', region: 'evermore', cost: 25000, years: 8 },
  { id: 'university', name: 'Университет Стального города', region: 'oldtown', cost: 15000, years: 4 },
];

export const FEARS = [
  'потерять близких', 'быть раскрытым', 'одинота', 'смерть', 'война', 'магия',
  'предательство', 'бедность', 'забвение', 'собственная ярость', 'глубина', 'огонь',
];

export const DESIRES = [
  'признание рода', 'богатство', 'знание', 'спокойствие', 'власть', 'любовь',
  'бессмертие', 'месть', 'семья', 'приключения', 'искупление', 'свобода',
];

export const MOTTOES = [
  'Кровь не выбирает, но помнит.',
  'Тьма — лишь другая форма света.',
  'Мы строим то, что переживёт века.',
  'Сила без чести — просто ярость.',
  'Пока дышим — помним.',
  'Мир держится на тех, кто хранит тайны.',
  'Первый шаг в бездну делают вместе.',
  'Наследие важнее жизни.',
  'Голос рода громче единого крика.',
  'Терпение — оружие долгожителей.',
];

export const CRESTS = ['🐺', '🧛', '🌙', '🔥', '❄️', '🦊', '🐉', '⚓', '⚔️', '🔮', '👑', '🌿', '💀', '⚡', '🦉', '🌹'];

export const PETS = [
  { id: 'cat', name: 'Кот', price: 500, desc: 'Тёплый и независимый.' },
  { id: 'dog', name: 'Пёс', price: 800, desc: 'Верный друг.' },
  { id: 'raven', name: 'Ворон', price: 2000, desc: 'Умный и мистический.' },
  { id: 'serpent', name: 'Змей', price: 5000, desc: 'Тихий и опасный.' },
  { id: 'phoenix', name: 'Феникс', price: 90000, desc: 'Легенда живёт рядом.' },
];

// ─── Артефакты мира ─────────────────────────────────────────────────────────
export interface ArtifactTemplate { name: string; kind: string; power: number; origin: string }

export const ARTIFACT_CATALOG: ArtifactTemplate[] = [
  { name: 'Клинок Полночи', kind: 'weapon', power: 7, origin: 'Кован во время войны рас' },
  { name: 'Посох Тихого Прилива', kind: 'weapon', power: 6, origin: 'Найден в подводном городе' },
  { name: 'Оберег Пепельного Рассвета', kind: 'amulet', power: 7, origin: 'Создан для охотников на вампиров' },
  { name: 'Амулет Тихого Сердца', kind: 'amulet', power: 6, origin: 'Дар ведьмы из Нортвуда' },
  { name: 'Том Забытых Имён', kind: 'book', power: 7, origin: 'Вырезан из кости дракона' },
  { name: 'Гримуар Полуночи', kind: 'book', power: 6, origin: 'Хранится в запретной секции Эвермор' },
  { name: 'Корона Бездны', kind: 'crown', power: 8, origin: 'Носили демоны-правители' },
  { name: 'Диадема Совета', kind: 'crown', power: 6, origin: 'Символ власти Кровавого квартала' },
  { name: 'Кольцо Двойной Луны', kind: 'ring', power: 6, origin: 'Принадлежало предводителю оборотней' },
  { name: 'Перстень Прилива', kind: 'ring', power: 5, origin: 'Сияет при полнолунии' },
  { name: 'Маска Багрового Бала', kind: 'mask', power: 7, origin: 'Владелец исчезает каждую годовщину' },
  { name: 'Лицо Стонущего', kind: 'mask', power: 6, origin: 'Сшит из теней Чёрного леса' },
  { name: 'Щит Старого Города', kind: 'weapon', power: 5, origin: 'Стоял у ворот гильдии' },
  { name: 'Сердце Забытого Мира', kind: 'amulet', power: 8, origin: 'Бьётся в такт чужому времени' },
];

/** Годовой эффект артефакта по роду. */
export const ARTIFACT_EFFECTS: Record<string, { stat: string; per: number; label: string }[]> = {
  weapon: [
    { stat: 'strength', per: 0.14, label: 'сила растёт' },
    { stat: 'reputation', per: 0.08, label: 'боевая слава' },
  ],
  amulet: [
    { stat: 'selfControl', per: 0.12, label: 'контроль' },
    { stat: 'suspicion', per: -0.1, label: 'меньше подозрений' },
  ],
  book: [
    { stat: 'intelligence', per: 0.12, label: 'интеллект' },
    { stat: 'magic', per: 0.08, label: 'магия' },
  ],
  crown: [
    { stat: 'influence', per: 0.12, label: 'влияние' },
    { stat: 'reputation', per: 0.08, label: 'статус' },
  ],
  ring: [
    { stat: 'stability', per: 0.1, label: 'стабильность' },
    { stat: 'health', per: 0.06, label: 'здоровье' },
  ],
  mask: [
    { stat: 'agility', per: 0.12, label: 'ловкость' },
    { stat: 'suspicion', per: -0.12, label: 'маскировка' },
  ],
};

export function artifactEffectText(kind: string, power: number): string {
  if(kind==='родовая печать')return 'В «Активностях» · до −12 подозрений раз в год за 8 энергии';
  const list = ARTIFACT_EFFECTS[kind];
  if (!list) return 'таинственная сила';
  return list.map((e) => `${e.label} +${Math.abs(e.per * power).toFixed(1)}/год`).join(' · ');
}

/** Все предложения недвижимости по id. */
export const PROPERTY_BY_ID: Map<string, PropertyDef> = new Map(
  Object.values(PROPERTY_CATALOG).flat().map((x) => [x.id, x]),
);

export function propertyEffectText(def: PropertyDef): string {
  if (def.effect) {
    const sign = def.effect.per > 0 ? '+' : '−';
    return `${def.effect.label} ${sign}${Math.abs(def.effect.per)}/год`;
  }
  return def.desc ?? '';
}

// ─── Болезни ────────────────────────────────────────────────────────────────
export interface IllnessDef {
  id: string;
  name: string;
  sev: number;      // базовая тяжесть
  drain: number;    // урона здоровью в год
  cure: number;     // базовый шанс лечения
  price: number;    // цена лечения в лечебнице
  freq: number;     // вес при заражении
  magical?: boolean;
  minAge?: number;
}

export const ILLNESSES: IllnessDef[] = [
  { id: 'flu', name: 'Грипп', sev: 8, drain: 1, cure: 0.8, price: 500, freq: 30 },
  { id: 'fever', name: 'Лихорадка', sev: 16, drain: 2.2, cure: 0.65, price: 1400, freq: 16 },
  { id: 'infection', name: 'Раневая инфекция', sev: 14, drain: 2, cure: 0.7, price: 1200, freq: 13 },
  { id: 'anemia', name: 'Анемия', sev: 11, drain: 1.4, cure: 0.72, price: 900, freq: 12 },
  { id: 'consumption', name: 'Чахотка', sev: 22, drain: 3, cure: 0.5, price: 2600, freq: 8 },
  { id: 'plague', name: 'Чума', sev: 36, drain: 5, cure: 0.4, price: 5000, freq: 3 },
  { id: 'curse_fever', name: 'Проклятая лихорадка', sev: 26, drain: 3.4, cure: 0.45, price: 3500, freq: 6, magical: true },
  { id: 'rot', name: 'Гниль', sev: 30, drain: 4, cure: 0.45, price: 3000, freq: 5, magical: true },
  { id: 'madness', name: 'Чары забвения', sev: 22, drain: 2, cure: 0.5, price: 3000, freq: 5, magical: true },
  { id: 'oldage', name: 'Старческая слабость', sev: 18, drain: 1.8, cure: 0.3, price: 2000, freq: 9, minAge: 60 },
];

export function illnessById(id: string): IllnessDef | undefined {
  return ILLNESSES.find((x) => x.id === id);
}

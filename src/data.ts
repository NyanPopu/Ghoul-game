// ─── Мир: регионы, фракции, черты, профессии, недвижимость ──────────────────
import type { Property, RaceId } from './types';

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
export interface BusinessDef {
  id: string;
  icon: string;
  name: string;
  eraFrom?: number;
  cost: number;
  income: number;
  desc: string;
}

/** Своё дело: пассивный доход, растущий с вложениями; доступно с эпохи eraFrom. */
export const BUSINESSES: BusinessDef[] = [
  { id: 'b_alchemy', icon: '🧪', name: 'Лавка зелий', eraFrom: 0, cost: 8000, income: 450, desc: 'Зелья, травы и мелкие обереги' },
  { id: 'b_tavern', icon: '🍺', name: 'Трактир', eraFrom: 0, cost: 15000, income: 800, desc: 'Еда, напитки и слухи' },
  { id: 'b_forge', icon: '🔨', name: 'Мастерская', eraFrom: 0, cost: 22000, income: 1100, desc: 'Ремонт, поделки, оружие на заказ' },
  { id: 'b_print', icon: '📰', name: 'Типография', eraFrom: 1, cost: 40000, income: 1900, desc: 'Газеты, книги, афиши' },
  { id: 'b_rail', icon: '🚉', name: 'Грузовые перевозки', eraFrom: 2, cost: 75000, income: 3200, desc: 'Железная дорога и обозы' },
  { id: 'b_factory', icon: '🏭', name: 'Фабрика', eraFrom: 3, cost: 150000, income: 5600, desc: 'Массовое производство' },
  { id: 'b_corp', icon: '🌐', name: 'Корпорация', eraFrom: 4, cost: 350000, income: 12500, desc: 'Холдинг, акции, отделы' },
  { id: 'b_neuro', icon: '🧠', name: 'Нейробизнес', eraFrom: 5, cost: 700000, income: 26000, desc: 'Данные, импланты, сны' },
];
export const BUSINESS_BY_ID: Record<string, BusinessDef> = Object.fromEntries(BUSINESSES.map((b) => [b.id, b]));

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

export const PROPERTY_CATALOG: Record<string, PropertyDef[]> = {
  northwood: [
    { id: 'n_house', name: 'Дом у леса', region: 'northwood', price: 40000, income: 0, kind: 'house' },
    { id: 'n_cottage', name: 'Изба', region: 'northwood', price: 15000, income: 0, kind: 'house' },
    { id: 'n_flat', name: 'Квартира над магазином', region: 'northwood', price: 25000, income: 300, kind: 'flat' },
    { id: 'n_mill', name: 'Старая мельница', region: 'northwood', price: 30000, income: 400, kind: 'house', desc: 'Тихий дом с водяным колесом.' },
    { id: 'n_grove', name: 'Тихая роща', region: 'northwood', price: 22000, income: 0, kind: 'shrine', desc: 'Место силы леса.', effect: { stat: 'stability', per: 0.4, label: 'стабильность' } },
  ],
  oldtown: [
    { id: 'o_tower', name: 'Башня гильдии', region: 'oldtown', price: 90000, income: 800, kind: 'estate' },
    { id: 'o_house', name: 'Каменный дом', region: 'oldtown', price: 60000, income: 0, kind: 'house' },
    { id: 'o_shop', name: 'Лавка на рынке', region: 'oldtown', price: 45000, income: 1200, kind: 'estate' },
    { id: 'o_pent', name: 'Верхний этаж гильдии', region: 'oldtown', price: 120000, income: 1000, kind: 'estate', desc: 'Вид на весь Старый город.' },
    { id: 'o_range', name: 'Стрельбище', region: 'oldtown', price: 40000, income: 200, kind: 'estate', desc: 'Тир гильдии охотников.', effect: { stat: 'strength', per: 0.4, label: 'сила' } },
  ],
  bloodquarter: [
    { id: 'b_palace', name: 'Ночной дворец', region: 'bloodquarter', price: 250000, income: 3000, kind: 'estate' },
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
    { id: 'f_shrine', name: 'Древнее святилище', region: 'forgotten', price: 95000, income: 700, kind: 'shrine' },
    { id: 'f_ruin', name: 'Руины башни', region: 'forgotten', price: 30000, income: 0, kind: 'tower' },
    { id: 'f_obelisk', name: 'Обелиск памяти', region: 'forgotten', price: 60000, income: 400, kind: 'shrine', desc: 'Помнит каждое имя.', effect: { stat: 'selfControl', per: 0.4, label: 'контроль' } },
    { id: 'f_garden', name: 'Сад из воспоминаний', region: 'forgotten', price: 85000, income: 300, kind: 'shrine', desc: 'Цветы из чужих снов.', effect: { stat: 'magic', per: 0.5, label: 'магия' } },
  ],
  // покупки, доступные в любом регионе
  __global__: [
    { id: 'v_carriage', name: 'Карета', region: '__global__', price: 8000, income: 0, kind: 'vehicle', icon: '🐎', desc: 'Путешествия дешевле (−$400).' },
    { id: 'v_broom', name: 'Летающая метла', region: '__global__', price: 20000, income: 0, kind: 'vehicle', icon: '🧹', desc: 'Быстрые перелёты (−$400).' },
    { id: 'v_bike', name: 'Мотоцикл', region: '__global__', price: 30000, income: 0, kind: 'vehicle', icon: '🏍️', eraFrom: 3, desc: 'Дорога без лошадей (−$400). Доступен с XX века.' },
    { id: 'v_ship', name: 'Ветроход', region: '__global__', price: 70000, income: 0, kind: 'vehicle', icon: '⛵', desc: 'Свой корабль (−$400).' },
    { id: 'v_dragonship', name: 'Драконий корабль', region: '__global__', price: 200000, income: 0, kind: 'vehicle', icon: '🐉', eraFrom: 4, desc: 'Летает и плавает (−$400). Доступен в Современности.' },
    { id: 'c_portrait', name: 'Портрет предка', region: '__global__', price: 15000, income: 0, kind: 'collection', desc: 'Глядит одобрительно.', effect: { stat: 'reputation', per: 0.3, label: 'репутация' } },
    { id: 'c_trophies', name: 'Витрина трофеев', region: '__global__', price: 35000, income: 0, kind: 'collection', desc: 'Гости молчат.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_library', name: 'Библиотека редкостей', region: '__global__', price: 45000, income: 200, kind: 'collection', desc: 'Редкие фолианты.', effect: { stat: 'intelligence', per: 0.4, label: 'интеллект' } },
    { id: 'c_relics', name: 'Сундук реликвий', region: '__global__', price: 90000, income: 300, kind: 'collection', desc: 'Тёплое сияние.', effect: { stat: 'selfControl', per: 0.3, label: 'контроль' } },
    // ── транспорт эпох ──
    { id: 'v_horse', name: 'Скакун', region: '__global__', price: 4000, income: 0, kind: 'vehicle', icon: '🏇', eraFrom: 0, desc: 'Быстрый конь (−$400).' },
    { id: 'v_bicycle', name: 'Велосипед', region: '__global__', price: 3500, income: 0, kind: 'vehicle', icon: '🚲', eraFrom: 2, desc: 'Ноги — двигатель прогресса (−$400). С XIX века.' },
    { id: 'v_car', name: 'Автомобиль', region: '__global__', price: 60000, income: 0, kind: 'vehicle', icon: '🚗', eraFrom: 3, desc: 'Дорога без лошадей (−$400). С XX века.' },
    { id: 'v_drone', name: 'Дрон', region: '__global__', price: 45000, income: 0, kind: 'vehicle', icon: '🚁', eraFrom: 4, desc: 'Глаз в небе и быстрый перелёт (−$400). Современность.' },
    // ── предметы эпох (покупаются только в свою эпоху) ──
    { id: 'c_axe', name: 'Клинок предков', region: '__global__', price: 12000, income: 0, kind: 'collection', icon: '⚔️', eraFrom: 0, eraTo: 0, desc: 'Кован для потомков.', effect: { stat: 'strength', per: 0.3, label: 'сила' } },
    { id: 'c_spellbook', name: 'Книга заклинаний', region: '__global__', price: 25000, income: 0, kind: 'collection', icon: '📖', eraFrom: 0, eraTo: 0, desc: 'Буквы иногда шевелятся.', effect: { stat: 'magic', per: 0.4, label: 'магия' } },
    { id: 'c_armor', name: 'Кольчуга героя', region: '__global__', price: 18000, income: 0, kind: 'collection', icon: '🛡️', eraFrom: 0, eraTo: 0, desc: 'Пахнет подвигом.', effect: { stat: 'health', per: 0.2, label: 'здоровье' } },
    { id: 'c_wig', name: 'Парик и лента', region: '__global__', price: 9000, income: 0, kind: 'collection', icon: '🎩', eraFrom: 1, eraTo: 1, desc: 'Мода Просвещения.', effect: { stat: 'beauty', per: 0.3, label: 'красота' } },
    { id: 'c_cabinet', name: 'Кабинет учёного', region: '__global__', price: 30000, income: 150, kind: 'collection', icon: '🔬', eraFrom: 1, eraTo: 1, desc: 'Перья, склянки и трактаты.', effect: { stat: 'intelligence', per: 0.4, label: 'интеллект' } },
    { id: 'c_camera', name: 'Фотоаппарат', region: '__global__', price: 12000, income: 0, kind: 'collection', icon: '📷', eraFrom: 2, eraTo: 2, desc: 'Свет ловит правду.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_loco', name: 'Модель паровоза', region: '__global__', price: 15000, income: 0, kind: 'collection', icon: '🚂', eraFrom: 2, eraTo: 2, desc: 'Пар и железо на столе.', effect: { stat: 'intelligence', per: 0.2, label: 'интеллект' } },
    { id: 'c_radio', name: 'Домашнее радио', region: '__global__', price: 6000, income: 0, kind: 'collection', icon: '📻', eraFrom: 3, eraTo: 3, desc: 'Голоса эфира.', effect: { stat: 'stability', per: 0.3, label: 'стабильность' } },
    { id: 'c_vinyl', name: 'Виниловая коллекция', region: '__global__', price: 10000, income: 0, kind: 'collection', icon: '🎵', eraFrom: 3, eraTo: 3, desc: 'Трещание пластинок.', effect: { stat: 'reputation', per: 0.3, label: 'репутация' } },
    { id: 'c_smart', name: 'Флагманский смартфон', region: '__global__', price: 8000, income: 0, kind: 'collection', icon: '📱', eraFrom: 4, eraTo: 4, desc: 'Весь мир в кармане.', effect: { stat: 'influence', per: 0.3, label: 'влияние' } },
    { id: 'c_pc', name: 'Игровой ПК', region: '__global__', price: 15000, income: 0, kind: 'collection', icon: '💻', eraFrom: 4, eraTo: 4, desc: 'Кадры и стратегии.', effect: { stat: 'intelligence', per: 0.3, label: 'интеллект' } },
    { id: 'c_neural', name: 'Нейроинтерфейс', region: '__global__', price: 60000, income: 0, kind: 'collection', icon: '🧠', eraFrom: 5, eraTo: 5, desc: 'Мысли как провода.', effect: { stat: 'intelligence', per: 0.5, label: 'интеллект' } },
    { id: 'c_storm', name: 'Синтезатор стихий', region: '__global__', price: 80000, income: 0, kind: 'collection', icon: '⚡', eraFrom: 5, eraTo: 5, desc: 'Магия, измеряемая приборами.', effect: { stat: 'magic', per: 0.5, label: 'магия' } },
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
  id: string;
  name: string;
  desc: string;
  minLevel: number; // min stats level
  stat: string;
  pay: number;
  races?: RaceId[];
  repReq?: { axis: 'people' | 'creatures' | 'politics' | 'family' | 'criminal' | 'academic'; min: number; label: string };
}

export const JOBS: JobDef[] = [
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
  { id: 'artist', name: 'Артист', desc: 'Сцена, слава и восторженные поклонники.', minLevel: 1, stat: 'beauty', pay: 7500 },
];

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
  { id: 'cat', name: 'Кот', price: 500, life: 18, desc: 'Тёплый и независимый.' },
  { id: 'dog', name: 'Пёс', price: 800, life: 16, desc: 'Верный друг, отпугнет банду.' },
  { id: 'raven', name: 'Ворон', price: 2000, life: 35, desc: 'Умный и мистический.' },
  { id: 'serpent', name: 'Змей', price: 5000, life: 50, desc: 'Тихий и опасный.' },
  { id: 'phoenix', name: 'Феникс', price: 90000, life: 0, desc: 'Не стареет: каждые 30 лет возрождается из пепла.' },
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
  { id: 'madness', name: 'Безумие', sev: 22, drain: 2, cure: 0.5, price: 3000, freq: 5, magical: true },
  { id: 'oldage', name: 'Старческая слабость', sev: 18, drain: 1.8, cure: 0.3, price: 2000, freq: 9, minAge: 60 },
];

export function illnessById(id: string): IllnessDef | undefined {
  return ILLNESSES.find((x) => x.id === id);
}

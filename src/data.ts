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
  flavor: string;
}

export const ERAS: EraDef[] = [
  { id: 'medieval', name: 'Средневековье', start: 1200, desc: 'Крепости, костры и вера в чудеса. Нечеловеков боятся и ловят.', tech: 1, suspicionBase: 45, flavor: 'Факелы, ярмарки и тайные обряды в лесах.' },
  { id: 'xviii', name: 'XVIII век', start: 1700, desc: 'Просвещение и салоны: магия уходит в кабинеты учёных.', tech: 1.3, suspicionBase: 35, flavor: 'Перья, парики и первые научные трактаты о нечеловеках.' },
  { id: 'xix', name: 'XIX век', start: 1800, desc: 'Пар и железо. Охотники вооружены как никогда.', tech: 1.7, suspicionBase: 40, flavor: 'Паровозы, газовые фонари и бульварные газеты.' },
  { id: 'xx', name: 'XX век', start: 1900, desc: 'Век войны и тайных служб: Завеса создана.', tech: 2.4, suspicionBase: 30, flavor: 'Радио, кинематограф и всемирные заговоры.' },
  { id: 'modern', name: 'Современность', start: 2000, desc: 'Смартфоны и камеры. Скрываться сложнее, но знания доступны.', tech: 3.2, suspicionBase: 25, flavor: 'Сети, блоги и подпольные форумы ордена.' },
  { id: 'future', name: 'Будущее', start: 2100, desc: 'Колонии, ИИ и магические технологии. Сверхъестественное стало наукой.', tech: 4.5, suspicionBase: 15, flavor: 'Орбитальные станции и лаборатории, где магию измеряют приборами.' },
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

export const PROPERTY_CATALOG: Record<string, PropertyDef[]> = {
  northwood: [
    { id: 'n_house', name: 'Дом у леса', region: 'northwood', price: 40000, income: 0, kind: 'house' },
    { id: 'n_cottage', name: 'Изба', region: 'northwood', price: 15000, income: 0, kind: 'house' },
    { id: 'n_flat', name: 'Квартира над магазином', region: 'northwood', price: 25000, income: 300, kind: 'flat' },
  ],
  oldtown: [
    { id: 'o_tower', name: 'Башня гильдии', region: 'oldtown', price: 90000, income: 800, kind: 'estate' },
    { id: 'o_house', name: 'Каменный дом', region: 'oldtown', price: 60000, income: 0, kind: 'house' },
    { id: 'o_shop', name: 'Лавка на рынке', region: 'oldtown', price: 45000, income: 1200, kind: 'estate' },
  ],
  bloodquarter: [
    { id: 'b_palace', name: 'Ночной дворец', region: 'bloodquarter', price: 250000, income: 3000, kind: 'estate' },
    { id: 'b_mansion', name: 'Особняк клана', region: 'bloodquarter', price: 120000, income: 1500, kind: 'estate' },
    { id: 'b_cellar', name: 'Крипта', region: 'bloodquarter', price: 35000, income: 0, kind: 'lair' },
  ],
  evermore: [
    { id: 'e_tower', name: 'Студенческая башня', region: 'evermore', price: 70000, income: 0, kind: 'tower' },
    { id: 'e_lab', name: 'Лаборатория магии', region: 'evermore', price: 110000, income: 900, kind: 'lab' },
  ],
  blackforest: [
    { id: 'bf_lair', name: 'Волчье логово', region: 'blackforest', price: 55000, income: 0, kind: 'lair' },
    { id: 'bf_den', name: 'Логово стаи', region: 'blackforest', price: 80000, income: 400, kind: 'lair' },
  ],
  silvercoast: [
    { id: 's_dome', name: 'Подводный купол', region: 'silvercoast', price: 130000, income: 1200, kind: 'estate' },
    { id: 's_house', name: 'Дом на берегу', region: 'silvercoast', price: 65000, income: 500, kind: 'house' },
  ],
  underground: [
    { id: 'u_throne', name: 'Зал тронов (аренда)', region: 'underground', price: 300000, income: 5000, kind: 'estate' },
    { id: 'u_cell', name: 'Келья слуг', region: 'underground', price: 20000, income: 0, kind: 'flat' },
  ],
  forgotten: [
    { id: 'f_shrine', name: 'Древнее святилище', region: 'forgotten', price: 95000, income: 700, kind: 'shrine' },
    { id: 'f_ruin', name: 'Руины башни', region: 'forgotten', price: 30000, income: 0, kind: 'tower' },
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
  { id: 'guard', name: 'Страж', desc: 'Охрана ворот и порядка.', minLevel: 1, stat: 'strength', pay: 1200 },
  { id: 'apprentice', name: 'Ученик', desc: 'Подмастерье в мастерской.', minLevel: 1, stat: 'intelligence', pay: 700 },
  { id: 'scribe', name: 'Переписчик', desc: 'Хроники и письма.', minLevel: 1, stat: 'intelligence', pay: 1000 },
  { id: 'healer', name: 'Целитель', desc: 'Зелья и лечение ран.', minLevel: 2, stat: 'magic', pay: 1800, races: ['witch', 'human', 'kitsune', 'fairy', 'siren', 'fallen', 'hybrid'] },
  { id: 'hunter', name: 'Охотник на чудовищ', desc: 'Рискованная, но оплачиваемая работа.', minLevel: 2, stat: 'strength', pay: 2600, races: ['human', 'werewolf', 'hybrid'] },
  { id: 'teacher', name: 'Преподаватель магии', desc: 'Обучение в Академии Эвермор.', minLevel: 3, stat: 'intelligence', pay: 3200, races: ['witch', 'human', 'kitsune', 'fairy', 'dragon', 'lich', 'hybrid'], repReq: { axis: 'academic', min: 50, label: 'академическая репутация 50+' } },
  { id: 'diplomat', name: 'Дипломат', desc: 'Переговоры между фракциями.', minLevel: 3, stat: 'influence', pay: 3500, repReq: { axis: 'politics', min: 45, label: 'политический вес 45+' } },
  { id: 'archivist', name: 'Архивариус', desc: 'Хранитель знаний и тайн.', minLevel: 2, stat: 'intelligence', pay: 2200 },
  { id: 'smuggler', name: 'Контрабандист', desc: 'Тайные грузы через границы.', minLevel: 2, stat: 'agility', pay: 4000, repReq: { axis: 'criminal', min: 35, label: 'криминальный авторитет 35+' } },
  { id: 'alchemist', name: 'Алхимик', desc: 'Зелья, реактивы, редкости.', minLevel: 3, stat: 'magic', pay: 3800, races: ['witch', 'human', 'lich', 'kitsune', 'hybrid'] },
  { id: 'warrior', name: 'Воин клана', desc: 'Служба стае или клану.', minLevel: 2, stat: 'strength', pay: 2400 },
  { id: 'merchant', name: 'Торговец', desc: 'Рынок, караваны, барыши.', minLevel: 2, stat: 'intelligence', pay: 3000 },
  { id: 'spymaster', name: 'Шпион', desc: 'Тайны чужих фракций.', minLevel: 3, stat: 'agility', pay: 4200 },
  { id: 'artist', name: 'Артист', desc: 'Сцена, слава и восторженные поклонники.', minLevel: 1, stat: 'beauty', pay: 2500 },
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
  const list = ARTIFACT_EFFECTS[kind];
  if (!list) return 'таинственная сила';
  return list.map((e) => `${e.label} +${Math.abs(e.per * power).toFixed(1)}/год`).join(' · ');
}

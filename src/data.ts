import type { GameState, KaguneState, Look } from './types';

// ---------------- ITEMS ----------------
export interface ItemDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  sell: number;
  kind: 'food' | 'drink' | 'clothing' | 'weapon' | 'quest' | 'misc';
  effects?: { hunger?: number; energy?: number; mood?: number; health?: number; stress?: number };
  outfit?: number;
  outfitColor?: string;
  weaponDmg?: number;
  quest?: boolean;
}

export const ITEMS: Record<string, ItemDef> = {
  ramen: { id: 'ramen', name: 'Рамен', desc: 'Горячий рамен с лапшой и яйцом. Восстанавливает силы.', price: 450, sell: 180, kind: 'food', effects: { hunger: 45, energy: 12, mood: 6 } },
  onigiri: { id: 'onigiri', name: 'Онигири', desc: 'Рисовый колобок с лососем.', price: 180, sell: 60, kind: 'food', effects: { hunger: 24, energy: 4 } },
  sandwich: { id: 'sandwich', name: 'Сэндвич', desc: 'Свежий сэндвич из магазина.', price: 320, sell: 100, kind: 'food', effects: { hunger: 34, energy: 6 } },
  cake: { id: 'cake', name: 'Чизкейк', desc: 'Кусочек счастья из кафе «Акари».', price: 550, sell: 180, kind: 'food', effects: { hunger: 22, mood: 16, energy: 8 } },
  coffee: { id: 'coffee', name: 'Кофе', desc: 'Горячий кофе. Бодрит и согревает.', price: 350, sell: 100, kind: 'drink', effects: { energy: 28, mood: 6, hunger: 6 } },
  water: { id: 'water', name: 'Вода', desc: 'Обычная бутылка воды.', price: 80, sell: 20, kind: 'drink', effects: { hunger: 10, energy: 4 } },
  energy_drink: { id: 'energy_drink', name: 'Энергетик', desc: 'Заряжает, но нервы не железные.', price: 400, sell: 120, kind: 'drink', effects: { energy: 42, stress: 6 } },
  medicine: { id: 'medicine', name: 'Лекарство', desc: 'Восстанавливает здоровье.', price: 800, sell: 300, kind: 'misc', effects: { health: 45 } },
  bandage: { id: 'bandage', name: 'Бинт', desc: 'Перевязка для небольших ран.', price: 250, sell: 80, kind: 'misc', effects: { health: 16 } },
  clothes_hoodie: { id: 'clothes_hoodie', name: 'Худи «Пепел»', desc: 'Стильное серое худи. Меняет внешность.', price: 2400, sell: 900, kind: 'clothing', outfit: 0, outfitColor: '#3a3a44' },
  clothes_jacket: { id: 'clothes_jacket', name: 'Куртка «Ворон»', desc: 'Чёрная куртка с воротником.', price: 3200, sell: 1200, kind: 'clothing', outfit: 1, outfitColor: '#1a1a22' },
  clothes_coat: { id: 'clothes_coat', name: 'Пальто «Зима»', desc: 'Длинное бежевое пальто.', price: 4800, sell: 1800, kind: 'clothing', outfit: 3, outfitColor: '#8a7a62' },
  clothes_school: { id: 'clothes_school', name: 'Школьная форма', desc: 'Форма школы «Тэйто».', price: 2200, sell: 800, kind: 'clothing', outfit: 2, outfitColor: '#2a3a5a' },
  clothes_kimono: { id: 'clothes_kimono', name: 'Кимоно', desc: 'Традиционное кимоно с узором.', price: 6800, sell: 2500, kind: 'clothing', outfit: 5, outfitColor: '#8a3a5a' },
  clothes_tshirt: { id: 'clothes_tshirt', name: 'Футболка «Неон»', desc: 'Яркая футболка для ночного города.', price: 1500, sell: 500, kind: 'clothing', outfit: 4, outfitColor: '#2a8a8a' },
  mask_half: { id: 'mask_half', name: 'Маска «Клык»', desc: 'Скрывает лицо. Гули называют её «Клык».', price: 3500, sell: 1200, kind: 'clothing', outfit: -1, outfitColor: '#111' },
  pipe: { id: 'pipe', name: 'Стальная труба', desc: 'Простое, но эффективное оружие.', price: 1200, sell: 400, kind: 'weapon', weaponDmg: 9 },
  knife: { id: 'knife', name: 'Складной нож', desc: 'Быстрый и тихий.', price: 900, sell: 300, kind: 'weapon', weaponDmg: 7 },
  quinque: { id: 'quinque', name: 'Куинкэ «Акация»', desc: 'Оружие следователя из клеток гуля.', price: 0, sell: 0, kind: 'weapon', weaponDmg: 26, quest: true },
  rc_cell: { id: 'rc_cell', name: 'RC-клетки', desc: 'Сгусток клеток гуля. Нужен для пробуждения.', price: 0, sell: 0, kind: 'quest', quest: true },
  key_card: { id: 'key_card', name: 'Карта доступа', desc: 'Карта в лабораторию «Геном».', price: 0, sell: 0, kind: 'quest', quest: true },
  photo: { id: 'photo', name: 'Старая фотография', desc: 'На ней — ты и человек, которого не помнишь.', price: 0, sell: 0, kind: 'quest', quest: true },
  journal: { id: 'journal', name: 'Дневник Рэна', desc: 'Записи о гулях и исчезновениях.', price: 0, sell: 0, kind: 'quest', quest: true },
  umbrella: { id: 'umbrella', name: 'Зонт', desc: 'Дождь в Карасу-Сити — обычное дело.', price: 700, sell: 200, kind: 'misc' },
  charm: { id: 'charm', name: 'Оберег', desc: 'Снижает стресс. Сделан в храме.', price: 1500, sell: 500, kind: 'misc', effects: { stress: -12 } },
};

export const SHOPS: Record<string, { name: string; items: string[]; map: string; x: number; y: number }> = {
  cafe: { name: 'Кафе «Акари»', items: ['coffee', 'cake', 'sandwich', 'water'], map: 'cafe', x: 10, y: 6 },
  store: { name: 'Магазин 24/7', items: ['onigiri', 'sandwich', 'water', 'energy_drink', 'bandage', 'medicine'], map: 'store', x: 10, y: 9 },
  clothing: { name: '«Кагэ-Мод»', items: ['clothes_hoodie', 'clothes_jacket', 'clothes_coat', 'clothes_school', 'clothes_kimono', 'clothes_tshirt', 'mask_half'], map: 'clothing', x: 10, y: 9 },
  mall: { name: '«Юмэ-Плаза»', items: ['clothes_hoodie', 'clothes_jacket', 'clothes_tshirt', 'umbrella', 'charm'], map: 'mall', x: 10, y: 13 },
  blackmarket: { name: 'Тайный продавец', items: ['knife', 'pipe', 'mask_half', 'rc_cell'], map: 'sewer', x: 20, y: 12 },
};

// ---------------- JOBS ----------------
export interface JobDef {
  id: string;
  name: string;
  desc: string;
  map: string;
  x: number;
  y: number;
  req: { stat?: string; level?: number };
  pay: number;
  hours: number;
  skill: string;
  skillGain: number;
  titles: string[];
  ghoulOnly?: boolean;
}

export const JOBS: Record<string, JobDef> = {
  barista: {
    id: 'barista',
    name: 'Бариста в «Акари»',
    desc: 'Готовь кофе, запоминай постоянных гостей. Хидео ценит аккуратность.',
    map: 'cafe',
    x: 11,
    y: 7,
    req: { stat: 'charisma', level: 1 },
    pay: 1150,
    hours: 5,
    skill: 'charisma',
    skillGain: 1,
    titles: ['Стажёр', 'Бариста', 'Старший бариста', 'Управляющий'],
  },
  clerk: {
    id: 'clerk',
    name: 'Продавец 24/7',
    desc: 'Ночные смены, шумные покупатели и бесконечные сканеры.',
    map: 'store',
    x: 10,
    y: 8,
    req: {},
    pay: 950,
    hours: 5,
    skill: 'charisma',
    skillGain: 1,
    titles: ['Кассир', 'Продавец', 'Старший смены'],
  },
  courier: {
    id: 'courier',
    name: 'Курьер',
    desc: 'Доставляй заказы по всему городу. Хорошая физическая форма приветствуется.',
    map: 'mall',
    x: 14,
    y: 15,
    req: { stat: 'strength', level: 2 },
    pay: 1400,
    hours: 4,
    skill: 'strength',
    skillGain: 1,
    titles: ['Новичок', 'Курьер', 'Курьер-ветеран'],
  },
  office: {
    id: 'office',
    name: 'Ассистент в «Рэйн»',
    desc: 'Офисная работа в башне «Рэйн». Документы, звонки, карьера.',
    map: 'office',
    x: 12,
    y: 6,
    req: { stat: 'intellect', level: 3 },
    pay: 2100,
    hours: 6,
    skill: 'intellect',
    skillGain: 1,
    titles: ['Стажёр', 'Ассистент', 'Менеджер', 'Директор'],
  },
  lab: {
    id: 'lab',
    name: 'Лаборант «Геном»',
    desc: 'Исследования RC-клеток. Здесь не задают лишних вопросов.',
    map: 'lab',
    x: 11,
    y: 7,
    req: { stat: 'intellect', level: 5 },
    pay: 2800,
    hours: 6,
    skill: 'intellect',
    skillGain: 2,
    titles: ['Лаборант', 'Исследователь', 'Старший исследователь'],
  },
  hunter: {
    id: 'hunter',
    name: 'Охотник за головами',
    desc: 'Ночная работа. Оплата сдельная, риски — тоже.',
    map: 'night',
    x: 168,
    y: 73,
    req: { stat: 'combat', level: 4 },
    pay: 3200,
    hours: 4,
    skill: 'combat',
    skillGain: 2,
    titles: ['Новичок', 'Охотник', 'Ветеран'],
    ghoulOnly: false,
  },
};

// ---------------- QUESTS ----------------
export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  objectives: string[];
  chapter: number;
  reward?: { money?: number; skill?: string; amount?: number };
  branch?: 'human' | 'ghoul' | 'both';
}

export const QUESTS: Record<string, QuestDef> = {
  q_intro: {
    id: 'q_intro',
    title: 'Первые дни в Карасу-Сити',
    desc: 'Город встречает дождём и запахом кофе. Пора устроиться в жизни.',
    objectives: ['Познакомься с Юки в кафе «Акари»', 'Устройся на работу', 'Купи что-нибудь в магазине'],
    chapter: 0,
    reward: { money: 1500, skill: 'charisma', amount: 1 },
  },
  q_shadows: {
    id: 'q_shadows',
    title: 'Тени в переулке',
    desc: 'Ночью в квартале «Акарэн» что-то происходит. Слухи о гулях становятся слишком настойчивыми.',
    objectives: ['Поговори с Реном вечером', 'Отправляйся в ночной квартал после 19:00'],
    chapter: 1,
    reward: { money: 1000 },
  },
  q_missing: {
    id: 'q_missing',
    title: 'Исчезновения',
    desc: 'В городе пропадают люди. Детектив Каэдэ Моримото просит помощи.',
    objectives: ['Поговори с Каэдэ в полицейском участке', 'Обыщи склад №9 в заброшенном квартале'],
    chapter: 2,
    reward: { money: 2500, skill: 'observation', amount: 2 },
  },
  q_truth: {
    id: 'q_truth',
    title: 'Правда',
    desc: 'То, что ты видел, нельзя развидеть. Наступает момент выбора.',
    objectives: ['Поговори с Хидео в кафе', 'Прими решение'],
    chapter: 3,
    reward: { money: 3000 },
  },
  q_ghoul_1: {
    id: 'q_ghoul_1',
    title: 'Пробуждение',
    desc: 'Кагуне — часть тебя. Нужно научиться контролировать голод и силу.',
    objectives: ['Поговори с Мирой в убежище', 'Выбери тип кагуне', 'Добудь RC-клетки'],
    chapter: 4,
    branch: 'ghoul',
    reward: { skill: 'ghoulPower', amount: 2 },
  },
  q_ghoul_2: {
    id: 'q_ghoul_2',
    title: 'Свои среди чужих',
    desc: 'Гули не доверяют новичкам. Докажи, что достоин места среди них.',
    objectives: ['Выполни поручение Миры', 'Повышай репутацию среди гулей'],
    chapter: 5,
    branch: 'ghoul',
    reward: { money: 4000 },
  },
  q_ghoul_3: {
    id: 'q_ghoul_3',
    title: 'Пожиратель',
    desc: 'Тот, кто стоит за исчезновениями, прячется в старом соборе.',
    objectives: ['Найди вход в собор', 'Победи Пожирателя'],
    chapter: 6,
    branch: 'ghoul',
    reward: { money: 12000, skill: 'ghoulPower', amount: 3 },
  },
  q_human_1: {
    id: 'q_human_1',
    title: 'Курсант',
    desc: 'Каэдэ предлагает вступить в отряд по борьбе с гулями. Обучение начинается.',
    objectives: ['Пройди обучение у Каэдэ', 'Повышай боевые навыки', 'Получи куинкэ'],
    chapter: 4,
    branch: 'human',
    reward: { skill: 'combat', amount: 3 },
  },
  q_human_2: {
    id: 'q_human_2',
    title: 'Расследование',
    desc: 'Следы ведут в канализацию. Гули собираются там не просто так.',
    objectives: ['Обыщи канализацию', 'Найди улики'],
    chapter: 5,
    branch: 'human',
    reward: { money: 4000 },
  },
  q_human_3: {
    id: 'q_human_3',
    title: 'Штурм',
    desc: 'Убежище гулей найдено. Каэдэ ждёт приказа. Что скажешь ты?',
    objectives: ['Доберись до убежища', 'Реши судьбу гулей'],
    chapter: 6,
    branch: 'human',
    reward: { money: 12000, skill: 'combat', amount: 3 },
  },
  q_ren_secret: {
    id: 'q_ren_secret',
    title: 'Секрет Рэна',
    desc: 'Рен скрывает что-то важное. Доверие — единственный способ узнать правду.',
    objectives: ['Стань другом Рэна', 'Узнай его тайну'],
    chapter: 2,
    reward: { skill: 'charisma', amount: 2 },
  },
  q_peace: {
    id: 'q_peace',
    title: 'Третий путь',
    desc: 'Между людьми и гулями есть мост. Хидео знает, как его построить.',
    objectives: ['Поговори с Хидео о мире', 'Заслужи доверие обеих сторон'],
    chapter: 5,
    reward: { money: 8000 },
  },
};

// ---------------- NPC ----------------
export interface ScheduleEntry {
  from: number;
  to: number;
  map: string;
  x: number;
  y: number;
  label: string;
}

export interface NpcDef {
  id: string;
  name: string;
  surname: string;
  age: number;
  gender: 'm' | 'f';
  role: string;
  bio: string;
  personality: string;
  secret: string;
  color: string;
  look: Look;
  schedule: ScheduleEntry[];
  phone: boolean;
  affectionBase: number;
  questGiver?: string;
}

export const NPCS: Record<string, NpcDef> = {
  ren: {
    id: 'ren',
    name: 'Рен',
    surname: 'Амамия',
    age: 19,
    gender: 'm',
    role: 'Студент и лучший друг',
    bio: 'Рен живёт в соседнем доме и учится на историка. Всегда улыбается, но lately всё чаще пропадает по вечерам. Знает город лучше всех.',
    personality: 'Лёгкий, насмешливый, скрытный. Не любит говорить о семье и о том, где проводит ночи.',
    secret: 'Рен — гуль. Он скрывает это от тебя, потому что боится потерять единственного друга.',
    color: '#4a7ac8',
    look: { gender: 'm', hair: 1, hairColor: '#2c1d16', eyeColor: '#3a6b9a', outfit: 0, outfitColor: '#2a3a5a', accessory: 0, build: 1, height: 2, skin: '#e8b48c' },
    schedule: [
      { from: 8 * 60, to: 14 * 60, map: 'university', x: 12, y: 4, label: 'Пары в университете' },
      { from: 14 * 60, to: 18 * 60, map: 'cafe', x: 14, y: 8, label: 'Кафе «Акари»' },
      { from: 18 * 60, to: 22 * 60, map: 'city', x: 44, y: 59, label: 'Торговая улица' },
      { from: 22 * 60, to: 8 * 60, map: 'hideout', x: 14, y: 9, label: 'Где-то в ночи' },
    ],
    phone: true,
    affectionBase: 45,
  },
  yuki: {
    id: 'yuki',
    name: 'Юки',
    surname: 'Тачибана',
    age: 20,
    gender: 'f',
    role: 'Бариста в кафе «Акари»',
    bio: 'Юки работает в кафе с шестнадцати лет. Учится на дизайнера, рисует на салфетках и знает всех посетителей в лицо.',
    personality: 'Тёплая, наблюдательная, упрямая. Не выносит, когда врют ей в лицо.',
    secret: 'Юки видела, как её брат исчез в переулке. Она ищет его до сих пор и подозревает, что дело не в людях.',
    color: '#d97a9a',
    look: { gender: 'f', hair: 2, hairColor: '#5a3423', eyeColor: '#7a2f5a', outfit: 0, outfitColor: '#8a3a2a', accessory: 1, build: 0, height: 1, skin: '#f2c8a0' },
    schedule: [
      { from: 8 * 60, to: 16 * 60, map: 'cafe', x: 10, y: 5, label: 'Смена в кафе' },
      { from: 16 * 60, to: 20 * 60, map: 'city', x: 10, y: 70, label: 'Улица у кафе' },
      { from: 20 * 60, to: 8 * 60, map: 'city', x: 24, y: 16, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 40,
  },
  hideo: {
    id: 'hideo',
    name: 'Хидео',
    surname: 'Сасаки',
    age: 42,
    gender: 'm',
    role: 'Владелец кафе «Акари»',
    bio: 'Хидео открыл «Акари» пятнадцать лет назад. Здесь всегда тихо, кофе горький, а по вечерам собираются те, кому некуда идти.',
    personality: 'Спокойный, ироничный, усталый. Говорит загадками, но никогда не лжёт.',
    secret: 'Хидео — бывший гул, отказавшийся от охоты. Он знает о тебе больше, чем показывает, и хочет предотвратить войну.',
    color: '#c8a03a',
    look: { gender: 'm', hair: 3, hairColor: '#8a8a8a', eyeColor: '#2f4b8a', outfit: 3, outfitColor: '#3a3a44', accessory: 1, build: 2, height: 2, skin: '#d9a878' },
    schedule: [
      { from: 7 * 60, to: 20 * 60, map: 'cafe', x: 6, y: 2, label: 'Кафе «Акари»' },
      { from: 20 * 60, to: 7 * 60, map: 'hideout', x: 8, y: 8, label: 'Тихое место' },
    ],
    phone: true,
    affectionBase: 30,
  },
  kaede: {
    id: 'kaede',
    name: 'Каэдэ',
    surname: 'Моримото',
    age: 27,
    gender: 'f',
    role: 'Следователь по особым делам',
    bio: 'Каэдэ работает в отделе по борьбе с гулями. Она умна, упряма и потеряла напарника в прошлом году. Не доверяет никому, кроме фактов.',
    personality: 'Холодная снаружи, принципиальная внутри. Ценит смелость и честность.',
    secret: 'Каэдэ знает, что отдел использует её в тёмных experimentах, и ищёт способ остановить это изнутри.',
    color: '#5a8ad9',
    look: { gender: 'f', hair: 5, hairColor: '#141019', eyeColor: '#2f4b8a', outfit: 3, outfitColor: '#2a3a5a', accessory: 0, build: 1, height: 2, skin: '#e0b088' },
    schedule: [
      { from: 8 * 60, to: 17 * 60, map: 'police', x: 10, y: 6, label: 'Полицейский участок' },
      { from: 17 * 60, to: 21 * 60, map: 'city', x: 104, y: 72, label: 'Центр города' },
      { from: 21 * 60, to: 8 * 60, map: 'city', x: 130, y: 72, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 25,
  },
  mira: {
    id: 'mira',
    name: 'Мира',
    surname: 'Кагами',
    age: 26,
    gender: 'f',
    role: 'Лидер гулей «Падшие»',
    bio: 'Мира держит в руках ночной квартал. Гулы уважают её за силу, люди боятся имени. Она не жестока без причины — но причины находятся быстро.',
    personality: 'Сильная, расчётливая, неожиданно честная. Не терпит предателей.',
    secret: 'Мира была человеком. Её обратили насильно, и она до сих пор не решила, кто она теперь.',
    color: '#c83a5a',
    look: { gender: 'f', hair: 4, hairColor: '#d94b6a', eyeColor: '#b03a3a', outfit: 1, outfitColor: '#2a2030', accessory: 2, build: 1, height: 2, skin: '#e8b48c' },
    schedule: [
      { from: 0, to: 12 * 60, map: 'hideout', x: 12, y: 6, label: 'Убежище' },
      { from: 18 * 60, to: 24 * 60, map: 'club', x: 6, y: 5, label: 'Клуб «Акарэн»' },
    ],
    phone: true,
    affectionBase: 10,
  },
  sora: {
    id: 'sora',
    name: 'Сора',
    surname: '',
    age: 24,
    gender: 'f',
    role: 'Информатор',
    bio: 'Сора знает все слухи города. Продаёт информацию за деньги, но иногда делает исключение. Никто не знает, откуда она берёт факты.',
    personality: 'Нервная, острая на язык, жадная до сплетен.',
    secret: 'Сора работает на обе стороны сразу. Её настоящее имя неизвестно даже ей самой.',
    color: '#4bd9d0',
    look: { gender: 'f', hair: 7, hairColor: '#4b7bd9', eyeColor: '#2f6b4a', outfit: 4, outfitColor: '#2a8a8a', accessory: 5, build: 0, height: 1, skin: '#f2c8a0' },
    schedule: [
      { from: 14 * 60, to: 20 * 60, map: 'city', x: 170, y: 60, label: 'Ночной квартал' },
      { from: 20 * 60, to: 4 * 60, map: 'bar', x: 16, y: 6, label: 'Бар «Падший ангел»' },
    ],
    phone: true,
    affectionBase: 15,
  },
  kaito: {
    id: 'kaito',
    name: 'Кайто',
    surname: 'Оку',
    age: 21,
    gender: 'm',
    role: 'Хулиган из «Куру»',
    bio: 'Кайто вырос на заброшенных улицах. Работает на любого, кто заплатит, но в глубине души хочет выбраться.',
    personality: 'Дерзкий, импульсивный, верный, если заслужить.',
    secret: 'Кайто знает, где находится убежище гулей, и продаёт эту информацию тем, кто предложит больше.',
    color: '#8a6a2a',
    look: { gender: 'm', hair: 1, hairColor: '#c99a4b', eyeColor: '#8a8a8a', outfit: 1, outfitColor: '#5a2a3a', accessory: 3, build: 1, height: 1, skin: '#c89060' },
    schedule: [
      { from: 12 * 60, to: 20 * 60, map: 'city', x: 30, y: 118, label: 'Заброшенный квартал' },
      { from: 20 * 60, to: 4 * 60, map: 'bar', x: 4, y: 8, label: 'Бар «Падший ангел»' },
    ],
    phone: false,
    affectionBase: 0,
  },
  rei: {
    id: 'rei',
    name: 'Рэй',
    surname: 'Фудзивара',
    age: 31,
    gender: 'f',
    role: 'Врач-исследователь',
    bio: 'Рэй работает в лаборатории «Геном». Она изучает RC-клетки и верит, что гули и люди могут сосуществовать. Её методы вызывают вопросы.',
    personality: 'Сосредоточенная, отстранённая, добрая в мелочах.',
    secret: 'Рэй ставила эксперименты на людях и гулях. Она пытается искупить вину, но не знает как.',
    color: '#5aa86a',
    look: { gender: 'f', hair: 2, hairColor: '#2c1d16', eyeColor: '#2f6b4a', outfit: 3, outfitColor: '#e8e0d0', accessory: 1, build: 0, height: 2, skin: '#f2c8a0' },
    schedule: [
      { from: 9 * 60, to: 18 * 60, map: 'lab', x: 11, y: 7, label: 'Лаборатория «Геном»' },
      { from: 18 * 60, to: 22 * 60, map: 'hospital', x: 12, y: 5, label: 'Больница' },
      { from: 22 * 60, to: 9 * 60, map: 'city', x: 80, y: 74, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 20,
  },
  aoi: {
    id: 'aoi',
    name: 'Аои',
    surname: 'Морита',
    age: 17,
    gender: 'f',
    role: 'Школьница',
    bio: 'Аои учится в школе «Тэйто» и подрабатывает в библиотеке. Любит городские легенды и собирает истории о гулях.',
    personality: 'Любопытная, смелая, немного наивная.',
    secret: 'Аои видела гуля и рассказала об этом в полиции. Ей никто не поверил, но она не остановилась.',
    color: '#e0a0b8',
    look: { gender: 'f', hair: 6, hairColor: '#5a3423', eyeColor: '#6b4a2f', outfit: 2, outfitColor: '#2a3a5a', accessory: 0, build: 0, height: 0, skin: '#f7d6b8' },
    schedule: [
      { from: 8 * 60, to: 15 * 60, map: 'school', x: 12, y: 10, label: 'Школа' },
      { from: 15 * 60, to: 19 * 60, map: 'library', x: 10, y: 5, label: 'Библиотека' },
      { from: 19 * 60, to: 8 * 60, map: 'city', x: 20, y: 40, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 20,
  },
  daichi: {
    id: 'daichi',
    name: 'Дайчи',
    surname: 'Куро',
    age: 35,
    gender: 'm',
    role: 'Профессор университета',
    bio: 'Дайчи преподаёт историю и любит рассказывать о старом Карасу-Сити. Его лекции собирают полные аудитории.',
    personality: 'Добродушный, рассеянный, увлечённый.',
    secret: 'Дайчи коллекционирует документы о гулях и знает больше, чем говорит. Он подозревает, что гули живут среди людей веками.',
    color: '#7a6a9a',
    look: { gender: 'm', hair: 3, hairColor: '#3a3a44', eyeColor: '#2f4b8a', outfit: 3, outfitColor: '#4a4a5a', accessory: 1, build: 2, height: 1, skin: '#d9a878' },
    schedule: [
      { from: 9 * 60, to: 17 * 60, map: 'university', x: 12, y: 4, label: 'Университет' },
      { from: 17 * 60, to: 21 * 60, map: 'library', x: 10, y: 10, label: 'Библиотека' },
      { from: 21 * 60, to: 9 * 60, map: 'city', x: 160, y: 20, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 15,
  },
  nana: {
    id: 'nana',
    name: 'Нана',
    surname: 'Хосино',
    age: 22,
    gender: 'f',
    role: 'Продавщица «Кагэ-Мод»',
    bio: 'Нана следит за трендами и знает, что носить в этом сезоне. Работает в магазине одежды и мечтает открыть своё ателье.',
    personality: 'Живая, дружелюбная, немного болтливая.',
    secret: 'Нана видела, как её постоянный клиент — гуль — скрывался от охотников, и не выдал его.',
    color: '#e08a5a',
    look: { gender: 'f', hair: 5, hairColor: '#8a5a2b', eyeColor: '#6b4a2f', outfit: 4, outfitColor: '#e8e0d0', accessory: 4, build: 1, height: 1, skin: '#f2c8a0' },
    schedule: [
      { from: 10 * 60, to: 19 * 60, map: 'clothing', x: 10, y: 9, label: '«Кагэ-Мод»' },
      { from: 19 * 60, to: 23 * 60, map: 'city', x: 26, y: 70, label: 'Торговая улица' },
      { from: 23 * 60, to: 10 * 60, map: 'city', x: 40, y: 20, label: 'Дом' },
    ],
    phone: true,
    affectionBase: 25,
  },
  gorou: {
    id: 'gorou',
    name: 'Горо',
    surname: 'Дзин',
    age: 48,
    gender: 'm',
    role: 'Владелец клуба «Акарэн»',
    bio: 'Горо держит самый громкий клуб ночного квартала. Он знает всех, и все должны ему. Говорят, он не человек.',
    personality: 'Холодный, вежливый, опасный.',
    secret: 'Горо — гул, который отказался от охоты и кормится только RC-клетками из лаборатории. Он покровительствует Мире.',
    color: '#8a3a5a',
    look: { gender: 'm', hair: 4, hairColor: '#141019', eyeColor: '#b03a3a', outfit: 5, outfitColor: '#1a1a22', accessory: 0, build: 2, height: 3, skin: '#c89060' },
    schedule: [
      { from: 18 * 60, to: 6 * 60, map: 'club', x: 6, y: 2, label: 'Клуб «Акарэн»' },
      { from: 6 * 60, to: 18 * 60, map: 'hideout', x: 20, y: 4, label: 'Убежище' },
    ],
    phone: false,
    affectionBase: 5,
  },
};

// ---------------- AMBIENT NPC ----------------
export const AMBIENT_LINES: string[] = [
  'Говорят, ночью в «Акарэн» лучше не ходить в одиночку.',
  'Я снова видел, как кто-то исчез в переулке за клубом.',
  'Дождь не прекращается третью неделю. Странный год.',
  'Ты слышал про гулей? Нет? Ну и ладно. Не буду портить тебе вечер.',
  'Кафе «Акари» — лучшее место в городе. Только не спрашивай владельца о прошлом.',
  'В полицейском участке снова дежурство. Что-то случилось.',
  'Цены на рамен выросли. Всё из-за перевозок с севера.',
  'Мой брат пропал месяц назад. Полиция бездействует.',
  'Говорят, в старом соборе видели свет. Но туда лучше не соваться.',
  'Ночная смена — лучшее время, чтобы остаться незамеченным.',
  'Я не верю в гулей. Это просто городские страшилки.',
  'У университета сегодня собрание. Что-то про пропавших студентов.',
];

// ---------------- STORY ----------------
export interface ChapterDef {
  n: number;
  title: string;
  text: string;
  day: number;
}

export const CHAPTERS: ChapterDef[] = [
  { n: 0, title: 'Пролог: Дождливый город', text: 'Карасу-Сити встречает тебя запахом мокрого асфальта и кофе. Вперёд — целая жизнь.', day: 1 },
  { n: 1, title: 'Глава I. Тени', text: 'Ночью город меняется. И не все, кто выходит на улицу, — люди.', day: 3 },
  { n: 2, title: 'Глава II. Исчезновения', text: 'Слишком много людей пропадает без следа. Слишком много молчания вокруг.', day: 5 },
  { n: 3, title: 'Глава III. Выбор', text: 'Одна жизнь. Два пути. И только ты решаешь, кем стать.', day: 7 },
  { n: 4, title: 'Глава IV. Две стороны', text: 'Мир не делится на чёрное и белое. Но каждому приходится выбрать цвет.', day: 10 },
  { n: 5, title: 'Глава V. Трещины', text: 'Доверие — редкая валюта. Сегодня кто-то заплатит ею сполна.', day: 13 },
  { n: 6, title: 'Глава VI. Финал', text: 'Всё, что ты сделал, приводит тебя сюда. Один город. Одна жизнь. Два пути.', day: 16 },
];

export interface EndingDef {
  id: string;
  title: string;
  text: string;
  tone: 'good' | 'neutral' | 'bad' | 'secret';
}

export const ENDINGS: Record<string, EndingDef> = {
  ending_normal: {
    id: 'ending_normal',
    title: 'Обычная жизнь',
    text: 'Ты остался собой. Работа, друзья, дождь за окном. Город так и не узнал, что могло бы случиться. Но ты знаешь — и этого достаточно.',
    tone: 'neutral',
  },
  ending_career: {
    id: 'ending_career',
    title: 'Вершина',
    text: 'Ты построил карьеру, о которой другие только мечтают. В «Рэйн» о тебе говорят с уважением, а в «Акари» наливают кофе без заказа. Человек, который всего добился сам.',
    tone: 'good',
  },
  ending_hero: {
    id: 'ending_hero',
    title: 'Защитник',
    text: 'Ты встал между людьми и монстрами — и не отступил. Каэдэ называет тебя напарником. Говорят, в отделе теперь рассказывают о тебе новичкам.',
    tone: 'good',
  },
  ending_ghoul_boss: {
    id: 'ending_ghoul_boss',
    title: 'Король ночи',
    text: 'Ночной квартал склоняется перед тобой. Ты получил силу, свободу и цену, которую платят только один раз. Город принадлежит тебе — но по ночам ты слышишь, как он боится.',
    tone: 'bad',
  },
  ending_ghoul_peace: {
    id: 'ending_ghoul_peace',
    title: 'Мост',
    text: 'Ты нашёл способ жить между двумя мирами. Люди и гули не полюбили друг друга — но перестали убивать. Хидео говорит, что это и есть победа.',
    tone: 'good',
  },
  ending_exile: {
    id: 'ending_exile',
    title: 'Изгой',
    text: 'Ни те, ни другие не приняли тебя. Ты уходишь из Карасу-Сити с одним рюкзаком и именем, которое никто не произносит вслух.',
    tone: 'bad',
  },
  ending_secret: {
    id: 'ending_secret',
    title: 'Секрет: Третья сторона',
    text: 'Ты не выбрал ни людей, ни гулей. Ты выбрал город — весь, целиком, с его страхами и надеждами. В архивах отдела появится новая папка с твоим именем. А в «Акари» на стене появится твоя фотография. Хидео улыбнётся и скажет: «Я знал, что ты справишься».',
    tone: 'secret',
  },
};

export const KAGUNE_TYPES = [
  { id: 'ukaku', name: 'Укаку', desc: 'Крылья из RC-клеток. Скорость, дальние атаки, слабая защита.', color: '#ff4a6a', style: 'Скорость и дистанция' },
  { id: 'koukaku', name: 'Коукаку', desc: 'Тяжёлый щит-клинок. Медленно, но удар пробивает почти всё.', color: '#c8c8d8', style: 'Защита и мощь' },
  { id: 'rinkaku', name: 'Ринкаку', desc: 'Четыре подвижных щупальца. Универсальный стиль и комбинации.', color: '#ff2a4a', style: 'Комбинации и контроль' },
  { id: 'bikaku', name: 'Бикаку', desc: 'Мощный хвост. Баланс дальности, скорости и урона.', color: '#ff6a3a', style: 'Баланс и прорыв' },
] as const;

export const GHoul_SKILLS: Record<string, { name: string; desc: string; cost: number; req: number; type: 'active' | 'passive' }[]> = {
  ukaku: [
    { name: 'Осколочный залп', desc: 'Выстрел 5 осколками перед собой.', cost: 1, req: 1, type: 'active' },
    { name: 'Крылья', desc: 'Ускорение и dodge-запас.', cost: 1, req: 2, type: 'passive' },
    { name: 'Шквал', desc: 'Волна осколков по кругу.', cost: 2, req: 3, type: 'active' },
  ],
  koukaku: [
    { name: 'Щит', desc: 'Блокирует 70% урона 3 секунды.', cost: 1, req: 1, type: 'active' },
    { name: 'Тяжёлый клинок', desc: 'Мощный удар по площади.', cost: 1, req: 2, type: 'active' },
    { name: 'Броня', desc: 'Постоянно -20% получаемого урона.', cost: 2, req: 3, type: 'passive' },
  ],
  rinkaku: [
    { name: 'Хлыст', desc: 'Дальний удар щупальцами.', cost: 1, req: 1, type: 'active' },
    { name: 'Кольцо', desc: 'Круговой удар вокруг себя.', cost: 1, req: 2, type: 'active' },
    { name: 'Регенерация', desc: 'Медленное восстановление HP.', cost: 2, req: 3, type: 'passive' },
  ],
  bikaku: [
    { name: 'Удар хвостом', desc: 'Быстрый удар в широком секторе.', cost: 1, req: 1, type: 'active' },
    { name: 'Рывок', desc: 'Бросок вперёд сквозь врагов.', cost: 1, req: 2, type: 'active' },
    { name: 'Шипы', desc: 'Урон по области позади.', cost: 2, req: 3, type: 'active' },
  ],
};

export function initialKagune(): KaguneState {
  return { type: null, awakened: false, level: 0, points: 0, skills: {}, hunger: 100, exposed: 0, mask: false };
}

export function isGhoul(s: GameState): boolean {
  return !!s.ghoul.awakened && !!s.ghoul.type;
}

export const SKILL_NAMES: Record<string, string> = {
  strength: 'Сила',
  intellect: 'Интеллект',
  charisma: 'Харизма',
  observation: 'Наблюдательность',
  combat: 'Боевой навык',
  ghoulPower: 'Сила гуля',
};

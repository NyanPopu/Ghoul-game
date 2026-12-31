// ─── 15 рас: потребности, эволюции, способности, слабости ───────────────────
import type { RaceId } from './types';

export interface AbilityDef {
  id: string;
  name: string;
  desc: string;
  unlockLevel: number; // ранг, с которого доступна
  cost: { gauge?: string; amount: number };
  cooldownYears: number;
}

export interface GaugeDef {
  id: string;
  name: string;
  desc: string;
}

export interface RaceDef {
  id: RaceId;
  name: string;
  adj: string;
  icon: string;
  desc: string;
  startStats: Partial<Record<string, number>>;
  gauges: GaugeDef[];
  gaugeStart: Record<string, number>;
  growth: Record<string, number>; // прирост потребностей/шкал за год
  stages: string[];
  abilities: AbilityDef[];
  weaknesses: string[];
  perks: string[];
}

export const RACES: Record<RaceId, RaceDef> = {
  human: {
    id: 'human',
    name: 'Человек',
    adj: 'человек',
    icon: '🚶',
    desc: 'Обычные люди — сильны адаптивностью, числом и упорством.',
    startStats: { strength: 40, agility: 40, endurance: 45, magic: 0, health: 85 },
    gauges: [],
    gaugeStart: {},
    growth: { needs: 1 },
    stages: ['Человек'],
    abilities: [],
    weaknesses: ['Без магии и сверхсил.'],
    perks: ['Лучшее образование и профессии.', 'Растут быстро, умирают старыми.'],
  },
  vampire: {
    id: 'vampire',
    name: 'Вампир',
    adj: 'вампир',
    icon: '🧛',
    desc: 'Древние живые мертвецы: жажда крови, ночная сила и вечная молодость.',
    startStats: { health: 95, strength: 75, agility: 70, magic: 35, selfControl: 55, suspicion: 40, beauty: 70 },
    gauges: [
      { id: 'thirst', name: 'Жажда крови', desc: 'Растёт с каждым годом. Без погашения — потеря контроля.' },
      { id: 'blood', name: 'Сила крови', desc: 'Накапливается от погашения жажды; питает способности.' },
      { id: 'sunResist', name: 'Сопротивление солнцу', desc: 'Определяет, выживет ли на рассвете.' },
    ],
    gaugeStart: { thirst: 15, blood: 30, sunResist: 25 },
    growth: { thirst: 6 },
    stages: ['Новорождённый', 'Молодой', 'Высший', 'Древний', 'Прародитель', 'Первородный', 'Кровавый император', 'Бог ночи'],
    abilities: [
      { id: 'bloodPower', name: 'Сила крови', desc: 'Жажда −50, сила крови +20.', unlockLevel: 0, cost: { gauge: 'thirst', amount: 0 }, cooldownYears: 2 },
      { id: 'mindControl', name: 'Влияние на разум', desc: 'Успех даёт 12 доверия и 4 влияния. При сопротивлении −8 доверия и +10 подозрений.', unlockLevel: 2, cost: { gauge: 'blood', amount: 15 }, cooldownYears: 3 },
      { id: 'bloodBond', name: 'Кровная связь', desc: 'Доверие и преданность обоих +20.', unlockLevel: 3, cost: { gauge: 'blood', amount: 25 }, cooldownYears: 10 },
      { id: 'mistForm', name: 'Форма тумана', desc: 'Побег из заключения, подозрения −40.', unlockLevel: 4, cost: { gauge: 'blood', amount: 35 }, cooldownYears: 5 },
    ],
    weaknesses: ['Не стареют — нужно менять документы и личность.', 'Солнце: при низком сопротивлении погиб.', 'Жажда ломает самоконтроль.'],
    perks: ['Ночное зрение, регенерация, бессмертие.', 'Клан и Совет древних.'],
  },
  werewolf: {
    id: 'werewolf',
    name: 'Оборотень',
    adj: 'оборотень',
    icon: '🐺',
    desc: 'Звериная природа, стая и лунная энергия.',
    startStats: { strength: 85, agility: 75, endurance: 80, magic: 15, health: 90, selfControl: 45 },
    gauges: [
      { id: 'control', name: 'Контроль превращения', desc: 'Падает во время стресса и в полнолуние.' },
      { id: 'pack', name: 'Связь со стаей', desc: 'Даёт силу и защиту; потеря связи ослабляет.' },
      { id: 'moon', name: 'Лунная энергия', desc: 'Накапливается к полнолунию, открывает превращение.' },
    ],
    gaugeStart: { control: 60, pack: 30, moon: 10 },
    growth: { control: -3, moon: 12 },
    stages: ['Пробуждённый', 'Молодой', 'Опытный', 'Бета', 'Альфа', 'Старейшина стаи', 'Древний волк', 'Первозданный волк'],
    abilities: [
      { id: 'transform', name: 'Превращение', desc: 'Звериная форма повышает силу на 4.', unlockLevel: 0, cost: { gauge: 'moon', amount: 30 }, cooldownYears: 1 },
      { id: 'sense', name: 'Чувство опасности', desc: 'Контроль +10, подозрения −12.', unlockLevel: 1, cost: { gauge: 'moon', amount: 10 }, cooldownYears: 2 },
      { id: 'packCall', name: 'Зов стаи', desc: 'Связь со стаей +15.', unlockLevel: 3, cost: { gauge: 'moon', amount: 20 }, cooldownYears: 5 },
      { id: 'wolfKing', name: 'Король волков', desc: 'Возглавить стаю.', unlockLevel: 5, cost: { gauge: 'moon', amount: 50 }, cooldownYears: 20 },
    ],
    weaknesses: ['Полнолуние теряет контроль.', 'Разрыв со стаей ослабляет.', 'Магия подавляет зверя.'],
    perks: ['Сила, скорость, регенерация.', 'Стая защищает и кормит.'],
  },
  banshee: {
    id: 'banshee',
    name: 'Банши',
    adj: 'банши',
    icon: '😱',
    desc: 'Предвестница смерти: голос, видения и связь с потусторонним.',
    startStats: { health: 65, intelligence: 55, magic: 45, beauty: 65, stability: 40, selfControl: 55 },
    gauges: [
      { id: 'sens', name: 'Чувствительность к смерти', desc: 'Растёт с годами; даёт предчувствия.' },
      { id: 'voice', name: 'Сила голоса', desc: 'Оружие и инструмент предупреждений.' },
      { id: 'afterlife', name: 'Связь с потусторонним', desc: 'Позволяет слышать умерших.' },
    ],
    gaugeStart: { sens: 25, voice: 35, afterlife: 15 },
    growth: { sens: 5, afterlife: 3 },
    stages: ['Пробуждённая', 'Голос предвестия', 'Провидица', 'Хранительница судеб', 'Древняя банши', 'Владыка предчувствий', 'Голос вечности'],
    abilities: [
      { id: 'deathSense', name: 'Предчувствие смерти', desc: 'Здоровье знакомого +12, доверие +8. В одиночестве устойчивость +5.', unlockLevel: 0, cost: { gauge: 'sens', amount: 15 }, cooldownYears: 2 },
      { id: 'wail', name: 'Крик', desc: 'Крик над городом повышает репутацию на 4.', unlockLevel: 2, cost: { gauge: 'voice', amount: 25 }, cooldownYears: 3 },
      { id: 'ghostTalk', name: 'Разговор с духами', desc: 'Узнать тайну умерших.', unlockLevel: 3, cost: { gauge: 'afterlife', amount: 30 }, cooldownYears: 5 },
    ],
    weaknesses: ['Сильные эмоции усиливают видения.', 'Неконтролируемые предчувствия мешают жизни.', 'Связь с мёртвыми истощает.'],
    perks: ['Может спасти близкого предупреждением.', 'Видит прошлое и будущее.'],
  },
  wendigo: {
    id: 'wendigo',
    name: 'Вендиго',
    adj: 'вендиго',
    icon: '❄️',
    desc: 'Проклятый охотник голода: сила, холод и вечный голод.',
    startStats: { health: 85, strength: 80, endurance: 75, magic: 25, humanity: 50, selfControl: 40 },
    gauges: [
      { id: 'hunger', name: 'Голод', desc: 'Постоянно растёт. Высокий голод усиливает силу, но ломает разум.' },
      { id: 'essence', name: 'Сила сущности', desc: 'Энергия проклятия; тратится на способности.' },
      { id: 'humanityG', name: 'Человечность', desc: 'Падает при голоде; критически низкая — потеря личности.' },
    ],
    gaugeStart: { hunger: 20, essence: 40, humanityG: 60 },
    growth: { hunger: 8, essence: 2, humanityG: -2 },
    stages: ['Проклятый', 'Пробуждённый', 'Охотник зимы', 'Древний', 'Повелитель голода', 'Дух вечной зимы'],
    abilities: [
      { id: 'fear', name: 'Ощущение страха', desc: 'Чувство страха повышает влияние на 3.', unlockLevel: 0, cost: { gauge: 'essence', amount: 12 }, cooldownYears: 2 },
      { id: 'coldForm', name: 'Холодная сущность', desc: 'Выносливость +4, голод −12. Зимой или в Нортвуде +9 и −30.', unlockLevel: 2, cost: { gauge: 'essence', amount: 20 }, cooldownYears: 3 },
      { id: 'humanity', name: 'Звон гуманности', desc: 'Человечность сущности +25, личная +15.', unlockLevel: 0, cost: { gauge: 'essence', amount: 25 }, cooldownYears: 2 },
    ],
    weaknesses: ['Вечный голод.', 'Риск потери контроля и личности.', 'Проклятие неизвестного происхождения.'],
    perks: ['Огромная сила и выносливость.', 'Не чувствует холода.'],
  },
  demon: {
    id: 'demon',
    name: 'Демон',
    adj: 'демон',
    icon: '😈',
    desc: 'Существа Бездны: договоры, ранги и демоническая энергия.',
    startStats: { health: 90, strength: 70, agility: 65, magic: 60, cruelty: 55, influence: 35, suspicion: 45 },
    gauges: [
      { id: 'demonPower', name: 'Демоническая энергия', desc: 'Источник всех способностей.' },
      { id: 'pact', name: 'Всего договоров', desc: 'Каждый договор — сила и обязательства.' },
      { id: 'authority', name: 'Авторитет', desc: 'Позиция в иерархии Бездны.' },
    ],
    gaugeStart: { demonPower: 50, pact: 0, authority: 10 },
    growth: { demonPower: 3, authority: 2 },
    stages: ['Младший', 'Демон-служитель', 'Высший', 'Князь демонов', 'Архидемон', 'Повелитель бездны', 'Владыка преисподней'],
    abilities: [
      { id: 'contract', name: 'Договор', desc: 'Аванс $8 000. Через три года нужно вернуть $5 000.', unlockLevel: 0, cost: { gauge: 'demonPower', amount: 10 }, cooldownYears: 1 },
      { id: 'illusionD', name: 'Иллюзии Бездны', desc: 'Подозрения −22, ловкость +3.', unlockLevel: 1, cost: { gauge: 'demonPower', amount: 15 }, cooldownYears: 2 },
      { id: 'shadowStep', name: 'Шаг в тени', desc: 'Переезд между Подземным королевством и Старым городом.', unlockLevel: 3, cost: { gauge: 'demonPower', amount: 30 }, cooldownYears: 3 },
      { id: 'hellArmada', name: 'Призыв легиона', desc: 'Защита на 3 года, влияние +12, мощь фракции +25.', unlockLevel: 5, cost: { gauge: 'demonPower', amount: 60 }, cooldownYears: 10 },
    ],
    weaknesses: ['Договоры связывают навсегда.', 'Печати слабят.', 'Соперники за престол.'],
    perks: ['Быстрый рост силы.', 'Политика Бездны и дворы.'],
  },
  witch: {
    id: 'witch',
    name: 'Ведьма',
    adj: 'ведьма',
    icon: '🔮',
    desc: 'Магическая практика: школы, заклинания, фамильяры и ковен.',
    startStats: { health: 70, intelligence: 65, magic: 55, beauty: 50, suspicion: 30 },
    gauges: [
      { id: 'mana', name: 'Магический резерв', desc: 'Тратится на заклинания, восстанавливается медленно.' },
      { id: 'mastery', name: 'Мастерство', desc: 'Растёт от практики и знаний.' },
      { id: 'covenRep', name: 'Репутация в ковене', desc: 'Определяет поддержку и ранг.' },
    ],
    gaugeStart: { mana: 70, mastery: 15, covenRep: 30 },
    growth: { mana: 15, mastery: 4 },
    stages: ['Пробуждённая', 'Ученица', 'Практикующая', 'Мастер магии', 'Верховная ведьма', 'Архимаг', 'Первородная ведьма'],
    abilities: [
      { id: 'spell', name: 'Заклинание', desc: 'Магия +3 и эффект выбранной школы.', unlockLevel: 0, cost: { gauge: 'mana', amount: 15 }, cooldownYears: 0 },
      { id: 'potion', name: 'Зелье', desc: 'Продать зелье за $1 500.', unlockLevel: 1, cost: { gauge: 'mana', amount: 12 }, cooldownYears: 1 },
      { id: 'familiar', name: 'Фамильяр', desc: 'Дух-помощник с личностью.', unlockLevel: 2, cost: { gauge: 'mana', amount: 40 }, cooldownYears: 10 },
      { id: 'ritual', name: 'Древний ритуал', desc: 'Здоровье −15, магия +12, авторитет в ковене +15, защита на четыре года.', unlockLevel: 4, cost: { gauge: 'mana', amount: 60 }, cooldownYears: 8 },
    ],
    weaknesses: ['Истощение резерва.', 'Ошибки ритуалов.', 'Потеря концентрации.'],
    perks: ['Школы магии и академия.', 'Фамильяр и книга заклинаний.'],
  },
  siren: {
    id: 'siren',
    name: 'Сирена',
    adj: 'сирена',
    icon: '🧜',
    desc: 'Голос океана: вода, песни и глубинные формы.',
    startStats: { health: 80, agility: 70, magic: 50, beauty: 75, stability: 55 },
    gauges: [
      { id: 'waterPower', name: 'Водная энергия', desc: 'Сила, когда рядом вода.' },
      { id: 'song', name: 'Сила голоса', desc: 'Меняет настроение и волю слушателей.' },
      { id: 'depth', name: 'Глубина трансформации', desc: 'Уровень обретённой морской формы.' },
    ],
    gaugeStart: { waterPower: 55, song: 40, depth: 10 },
    growth: { waterPower: 3, song: 4, depth: 3 },
    stages: ['Морской ребёнок', 'Юная сирена', 'Певица глубин', 'Хранительница океана', 'Морская королева', 'Древняя сирена', 'Владыка морей'],
    abilities: [
      { id: 'songCharm', name: 'Песня очарования', desc: 'Симпатия +20, настроение +15. При сопротивлении подозрения +4.', unlockLevel: 0, cost: { gauge: 'song', amount: 20 }, cooldownYears: 2 },
      { id: 'waterControl', name: 'Владычество вод', desc: 'Глубина +15, энергия +30, подозрения −8.', unlockLevel: 2, cost: { gauge: 'waterPower', amount: 25 }, cooldownYears: 3 },
      { id: 'seaForm', name: 'Морская форма', desc: 'Переносит на побережье. Водная энергия +30, доход $600 в год три года. Выбор облика в «Приливах».', unlockLevel: 1, cost: { gauge: 'depth', amount: 25 }, cooldownYears: 5 },
    ],
    weaknesses: ['Вдали от воды слабеют линии.', 'Потеря контроля над голосом.', 'Истощение.'],
    perks: ['Морские города и кланы.', 'Чувство штормов.'],
  },
  dragon: {
    id: 'dragon',
    name: 'Дракон',
    adj: 'дракон',
    icon: '🐉',
    desc: 'Древние стихии: медленное взросление, сокровищница и логово.',
    startStats: { health: 95, strength: 90, endurance: 90, magic: 55, beauty: 55, suspicion: 50, influence: 25 },
    gauges: [
      { id: 'dragonEnergy', name: 'Драконья энергия', desc: 'Питает стихийные способности.' },
      { id: 'scale', name: 'Сила чешуи', desc: 'Защита тела и формы.' },
      { id: 'element', name: 'Стихия', desc: 'Стихия крови; наследуется с мутациями.' },
    ],
    gaugeStart: { dragonEnergy: 60, scale: 50, element: 40 },
    growth: { dragonEnergy: 4, scale: 3 },
    stages: ['Драконья кровь', 'Пробуждённый', 'Молодой', 'Древний', 'Прародитель', 'Драконий король', 'Первородный дракон'],
    abilities: [
      { id: 'dragonForm', name: 'Драконья форма', desc: 'Сила +6. До конца года доступен перелёт в «Тени над перевалом».', unlockLevel: 1, cost: { gauge: 'dragonEnergy', amount: 40 }, cooldownYears: 3 },
      { id: 'breath', name: 'Стихийное дыхание', desc: 'Контроль +10 и эффект каждой унаследованной стихии.', unlockLevel: 2, cost: { gauge: 'dragonEnergy', amount: 25 }, cooldownYears: 2 },
      { id: 'treasure', name: 'Чутьё сокровищ', desc: 'Шанс 50% найти свободный артефакт, пока они есть.', unlockLevel: 0, cost: { gauge: 'dragonEnergy', amount: 10 }, cooldownYears: 5 },
    ],
    weaknesses: ['Медленно растут.', 'Сложно маскироваться.', 'Конфликт форм.'],
    perks: ['Логово, сокровищница и владения.', 'Долголетие и стихия по наследству.'],
  },
  lich: {
    id: 'lich',
    name: 'Лич',
    adj: 'лич',
    icon: '💀',
    desc: 'Некромант, связавший сознание с якорем — филактерией.',
    startStats: { health: 45, intelligence: 75, magic: 60, selfControl: 70, suspicion: 55, beauty: 20 },
    gauges: [
      { id: 'anchor', name: 'Прочность якоря', desc: 'Жизнь лича зависит от филактерии.' },
      { id: 'necroPower', name: 'Некромантическая энергия', desc: 'Ресурс магии смерти.' },
      { id: 'mind', name: 'Стабильность разума', desc: 'Низкая — потеря памяти и личности.' },
    ],
    gaugeStart: { anchor: 80, necroPower: 50, mind: 75 },
    growth: { anchor: -1, necroPower: 3, mind: -2 },
    stages: ['Некромант', 'Посвящённый', 'Пробуждённый лич', 'Древний лич', 'Архилич', 'Владыка мёртвых', 'Первородный бессмертный'],
    abilities: [
      { id: 'raise', name: 'Призыв духов', desc: 'Интеллект +2.', unlockLevel: 1, cost: { gauge: 'necroPower', amount: 20 }, cooldownYears: 3 },
      { id: 'soulStore', name: 'Хранение знаний', desc: 'Новый том, память +30. Наследнику +6 интеллекта.', unlockLevel: 2, cost: { gauge: 'necroPower', amount: 25 }, cooldownYears: 10 },
      { id: 'anchorRepair', name: 'Укрепить якорь', desc: 'Прочность якоря +30.', unlockLevel: 0, cost: { gauge: 'necroPower', amount: 30 }, cooldownYears: 4 },
    ],
    weaknesses: ['Зависимость от якоря.', 'Печати и запретная магия.', 'Разрыв связи с разумом.'],
    perks: ['Бессмертие при целом якоре.', 'Архивы и библиотеки поколений.'],
  },
  kitsune: {
    id: 'kitsune',
    name: 'Кицунэ',
    adj: 'кицунэ',
    icon: '🦊',
    desc: 'Лисьи духи: хвосты, иллюзии, мудрость и святилища.',
    startStats: { health: 75, intelligence: 70, agility: 80, magic: 55, beauty: 70, selfControl: 60 },
    gauges: [
      { id: 'spirit', name: 'Духовная энергия', desc: 'Питает иллюзии и формы.' },
      { id: 'tails', name: 'Сила хвостов', desc: 'Каждый хвост требует мудрости и силы духа.' },
      { id: 'wisdom', name: 'Мудрость', desc: 'Открывает новые способности.' },
    ],
    gaugeStart: { spirit: 60, tails: 1, wisdom: 30 },
    growth: { spirit: 5, wisdom: 5 },
    stages: ['Молодая', 'Духовная лиса', 'Трёххвостая', 'Пятихвостая', 'Семихвостая', 'Девятихвостая', 'Небесная кицунэ'],
    abilities: [
      { id: 'foxForm', name: 'Лисья форма', desc: 'Ловкость +3.', unlockLevel: 0, cost: { gauge: 'spirit', amount: 12 }, cooldownYears: 1 },
      { id: 'illusionK', name: 'Иллюзия', desc: 'Двойник скрывает следы от одного до четырёх лет. При разоблачении подозрения +9.', unlockLevel: 1, cost: { gauge: 'spirit', amount: 20 }, cooldownYears: 2 },
      { id: 'spiritFire', name: 'Духовный огонь', desc: 'Устойчивость +14, мудрость +8, магия по числу хвостов.', unlockLevel: 3, cost: { gauge: 'spirit', amount: 30 }, cooldownYears: 3 },
      { id: 'newTail', name: 'Новый хвост', desc: 'Хвост, +8 магии и +1 уровень.', unlockLevel: 1, cost: { gauge: 'spirit', amount: 55 }, cooldownYears: 15 },
    ],
    weaknesses: ['Истощение духа.', 'Потеря контроля над иллюзиями.', 'Раскрытие личности.'],
    perks: ['Иллюзии и магические двойники.', 'Святилища и духовные кланы.'],
  },
  arachne: {
    id: 'arachne',
    name: 'Арахна',
    adj: 'арахна',
    icon: '🕷️',
    desc: 'Ткачихи: паутина, ловушки, колонии и инстинкты.',
    startStats: { health: 75, agility: 85, strength: 55, intelligence: 55, magic: 35, suspicion: 35 },
    gauges: [
      { id: 'web', name: 'Контроль паутины', desc: 'Ресурс конструкций и ловушек.' },
      { id: 'venom', name: 'Сила яда', desc: 'Токсичность и редкие типы яда.' },
      { id: 'vibration', name: 'Чувствительность', desc: 'Чувствует вибрации и присутствие.' },
    ],
    gaugeStart: { web: 60, venom: 30, vibration: 50 },
    growth: { web: 4, venom: 3, vibration: 3 },
    stages: ['Пробуждённая', 'Плетущая', 'Хранительница логова', 'Матриарх', 'Королева пауков', 'Древняя арахна', 'Первородная ткачиха'],
    abilities: [
      { id: 'buildWeb', name: 'Построить паутину', desc: 'Чувствительность +15, защита от двух лет. С 12 лет проявляется узор нити.', unlockLevel: 0, cost: { gauge: 'web', amount: 20 }, cooldownYears: 1 },
      { id: 'venomBite', name: 'Яд', desc: 'Ослабляет противника.', unlockLevel: 1, cost: { gauge: 'venom', amount: 15 }, cooldownYears: 2 },
      { id: 'hideNest', name: 'Тайник', desc: 'Убежище в регионе. Подозрения −20 и ещё −6 ежегодно, пока ты здесь.', unlockLevel: 2, cost: { gauge: 'web', amount: 25 }, cooldownYears: 4 },
    ],
    weaknesses: ['Расход паутины на крупные конструкции.', 'Социальное отторжение.', 'Потеря контроля.'],
    perks: ['Логово, сеть убежищ, колония.', 'Наследование типа паутины.'],
  },
  fallen: {
    id: 'fallen',
    name: 'Падший ангел',
    adj: 'падший ангел',
    icon: '😇',
    desc: 'Изгнанные с небес: свет и тьма, крылья и искупление.',
    startStats: { health: 85, intelligence: 65, magic: 65, beauty: 80, stability: 45, suspicion: 45, influence: 30 },
    gauges: [
      { id: 'holy', name: 'Небесная энергия', desc: 'Остатки силы небес.' },
      { id: 'dark', name: 'Тёмная энергия', desc: 'Сила, полученная в изгнании.' },
      { id: 'balance', name: 'Баланс', desc: 'Равновесие света и тьмы в душе.' },
    ],
    gaugeStart: { holy: 55, dark: 25, balance: 55 },
    growth: { holy: -1, dark: 4, balance: 0 },
    stages: ['Изгнанник', 'Падший ангел', 'Крылатый странник', 'Владыка сумрака', 'Архангел падения', 'Первородный падший'],
    abilities: [
      { id: 'heal', name: 'Исцеление', desc: 'Своё здоровье +25.', unlockLevel: 1, cost: { gauge: 'holy', amount: 25 }, cooldownYears: 2 },
      { id: 'shadowM', name: 'Теневая магия', desc: 'Подозрения −18, влияние +5, человечность −3.', unlockLevel: 0, cost: { gauge: 'dark', amount: 15 }, cooldownYears: 2 },
      { id: 'redeem', name: 'Путь искупления', desc: 'Небесная энергия +22, человечность +8.', unlockLevel: 0, cost: { gauge: 'dark', amount: 20 }, cooldownYears: 3 },
      { id: 'wingForm', name: 'Крылья света', desc: 'Ловкость +4.', unlockLevel: 2, cost: { gauge: 'holy', amount: 30 }, cooldownYears: 4 },
    ],
    weaknesses: ['Внутренний конфликт света и тьмы.', 'Печати.', 'Нарушение баланса.'],
    perks: ['Полёт, световая и теневая магия.', 'Память о падении.'],
  },
  ghost: {
    id: 'ghost',
    name: 'Призрак',
    adj: 'призрак',
    icon: '👻',
    desc: 'Дух, привязанный к месту, предмету или незавершённому делу.',
    startStats: { health: 30, intelligence: 55, magic: 45, agility: 75, stability: 50, beauty: 40 },
    gauges: [
      { id: 'ether', name: 'Духовная энергия', desc: 'Присутствие в мире живых.' },
      { id: 'anchor', name: 'Привязанность', desc: 'Причина оставаться; потеря — исчезновение.' },
      { id: 'calm', name: 'Спокойствие', desc: 'Успокоенный дух становится сильнее.' },
    ],
    gaugeStart: { ether: 60, anchor: 55, calm: 40 },
    growth: { ether: -2, calm: 4 },
    stages: ['Неприкаянный дух', 'Призрак', 'Осознанный дух', 'Хранитель рода', 'Древний дух', 'Повелитель призраков', 'Дух вечности'],
    abilities: [
      { id: 'invis', name: 'Невидимость', desc: 'Подозрения −6.', unlockLevel: 0, cost: { gauge: 'ether', amount: 12 }, cooldownYears: 1 },
      { id: 'haunt', name: 'Навещать потомков', desc: 'Наследнику +65 опыта и +5 интеллекта. Привязанность +20.', unlockLevel: 2, cost: { gauge: 'ether', amount: 25 }, cooldownYears: 5 },
      { id: 'dream', name: 'Сны', desc: 'Поднять настроение знакомому и укрепить доверие.', unlockLevel: 1, cost: { gauge: 'ether', amount: 20 }, cooldownYears: 3 },
    ],
    weaknesses: ['Потеря энергии.', 'Забывание жизни.', 'Привязанность удерживает.'],
    perks: ['Посещение прошлых мест.', 'Хранение тайн рода.'],
  },
  fairy: {
    id: 'fairy',
    name: 'Фея',
    adj: 'фея',
    icon: '🧚',
    desc: 'Дворы и королевства: природная магия, договоры и сады.',
    startStats: { health: 70, agility: 80, magic: 60, beauty: 75, stability: 55, selfControl: 55 },
    gauges: [
      { id: 'nature', name: 'Природная энергия', desc: 'Сила садов и лесов.' },
      { id: 'fairyDust', name: 'Волшебная пыльца', desc: 'Катализатор чар.' },
      { id: 'courtRep', name: 'Авторитет при дворе', desc: 'Положение в светлом или тёмном дворе.' },
    ],
    gaugeStart: { nature: 60, fairyDust: 45, courtRep: 25 },
    growth: { nature: 4, fairyDust: 3, courtRep: 2 },
    stages: ['Малая фея', 'Волшебная фея', 'Хранительница природы', 'Дворцовая фея', 'Королева фей', 'Древняя фея', 'Первородная хранительница'],
    abilities: [
      { id: 'fairyForm', name: 'Крылья', desc: 'Ловкость +3.', unlockLevel: 0, cost: { gauge: 'fairyDust', amount: 12 }, cooldownYears: 1 },
      { id: 'plantGrow', name: 'Власть над растениями', desc: 'Настроение +8.', unlockLevel: 1, cost: { gauge: 'nature', amount: 20 }, cooldownYears: 2 },
      { id: 'faeBless', name: 'Защитные чары', desc: 'Три года защиты для себя и родных.', unlockLevel: 2, cost: { gauge: 'fairyDust', amount: 30 }, cooldownYears: 5 },
      { id: 'courtClaim', name: 'Трон двора', desc: 'Возглавить Двор фей. Влияние +20.', unlockLevel: 4, cost: { gauge: 'courtRep', amount: 60 }, cooldownYears: 20 },
    ],
    weaknesses: ['Истощение вне природы.', 'Строгие договоры.', 'Нарушение равновесия дворов.'],
    perks: ['Сады, владения и проходы в Фейри.', 'Наследование типа крыльев.'],
  },
  hybrid: {
    id: 'hybrid',
    name: 'Гибрид',
    adj: 'гибрид',
    icon: '🧬',
    desc: 'Две природы в одном теле: нестабильность и редкая сила.',
    startStats: { health: 75, intelligence: 55, magic: 40, stability: 40, selfControl: 45, suspicion: 45 },
    gauges: [
      { id: 'stabilityG', name: 'Стабильность', desc: 'Совместимость двух природ.' },
      { id: 'first', name: 'Сила первой природы', desc: 'Основная линия.' },
      { id: 'second', name: 'Сила второй природы', desc: 'Вторая линия; может пробудиться позже.' },
    ],
    gaugeStart: { stabilityG: 45, first: 50, second: 15 },
    growth: { stabilityG: 3, first: 4, second: 4 },
    stages: ['Неустойчивый', 'Пробуждённый', 'Стабильный', 'Совершенный', 'Древний', 'Первородное существо'],
    abilities: [
      { id: 'dualNature', name: 'Двойная природа', desc: 'Магия +5 и сила +3.', unlockLevel: 1, cost: { gauge: 'stabilityG', amount: 20 }, cooldownYears: 3 },
      { id: 'awakenSecond', name: 'Пробуждение второй природы', desc: 'Открывает второй дар, стабильность +25, магия +6.', unlockLevel: 2, cost: { gauge: 'second', amount: 40 }, cooldownYears: 15 },
    ],
    weaknesses: ['Конфликт природ.', 'Социальное отторжение.', 'Неустойчивость.'],
    perks: ['Наследует дары двух рас.', 'Редкие мутации и тайные сочетания.'],
  },
};

export const RACE_LIST: RaceId[] = [
  'human', 'vampire', 'werewolf', 'banshee', 'wendigo', 'demon', 'witch', 'siren', 'dragon',
  'lich', 'kitsune', 'arachne', 'fallen', 'ghost', 'fairy', 'hybrid',
];

export const RACE_START: RaceId[] = ['human', 'vampire', 'werewolf', 'banshee', 'wendigo'];

/** Закрытые расы открываются условиями. */
export const RACE_LOCKS: Partial<Record<RaceId, string>> = {
  demon: 'Демон · накопить $50 000 или заключить договор.',
  witch: 'Ведьма · магия 60 или учёба в Эверморе.',
  siren: 'Сирена · красота 70 на Серебряном побережье.',
  dragon: 'Дракон · достичь четвёртой стадии любой расы.',
  lich: 'Лич · собрать 3 артефакта или развить интеллект до 85.',
  kitsune: 'Кицунэ · интеллект 75 и самоконтроль 70.',
  arachne: 'Арахна · ловкость 80 и сила 55.',
  fallen: 'Падший ангел · человечность 85 и магия 55.',
  ghost: 'Призрак · завершить жизнь героя.',
  fairy: 'Фея · магия 65 и красота 75.',
  hybrid: 'Гибрид · стать родителем гибрида или продолжить за него.',
};

export function raceOf(id: RaceId): RaceDef {
  return RACES[id];
}

/** Секретные формы: открываются сочетанием условий, не выбираются в меню. */
export interface SecretForm {
  name: string;
  desc: string;
  conditions: string[];
  check: (p: {
    rank: number; money: number; age: number; artifacts: number;
    gauges: Record<string, number>; stats: Record<string, number>;
    factionRank: number; traits: string[]; children: number;
  }) => boolean;
  effect: Record<string, number>;
}

export const SECRET_FORMS: Partial<Record<RaceId, SecretForm>> = {
  vampire: {
    name: 'Древняя кровь', desc: 'Кровь первых проклятых возвращается в жилах.',
    conditions: ['ранг Древний+', 'жажда ≤5 и кровь ≥95', '3 артефакта'],
    check: (p) => p.rank >= 3 && (p.gauges.thirst ?? 100) <= 5 && (p.gauges.blood ?? 0) >= 95 && p.artifacts >= 3,
    effect: { magic: 10, influence: 10, strength: 8 },
  },
  werewolf: {
    name: 'Лунный первородный', desc: 'Зверь первой луны признал тебя своим.',
    conditions: ['ранг Альфа+', 'контроль 90+', 'связь со стаей 80+'],
    check: (p) => p.rank >= 4 && (p.gauges.control ?? 0) >= 90 && (p.gauges.pack ?? 0) >= 80,
    effect: { strength: 12, endurance: 10 },
  },
  banshee: {
    name: 'Банши судьбы', desc: 'Голос судеб услышал твой и ответил.',
    conditions: ['ранг Хранительница+', 'чувствительность 90+', 'интеллект 75+'],
    check: (p) => p.rank >= 3 && (p.gauges.sens ?? 0) >= 90 && p.stats.intelligence >= 75,
    effect: { magic: 12, stability: 8 },
  },
  wendigo: {
    name: 'Освобождённый вендиго', desc: 'Голод познал власть того, кто ест его самого.',
    conditions: ['ранг Охотник зимы+', 'голод 90+', 'человечность 60+'],
    check: (p) => p.rank >= 2 && (p.gauges.hunger ?? 0) >= 90 && (p.gauges.humanityG ?? 0) >= 60,
    effect: { strength: 12, selfControl: 10 },
  },
  demon: {
    name: 'Первородный демон', desc: 'Печать Бездны приняла тебя как своего.',
    conditions: ['ранг Князь+', '3 договора', 'авторитет 80+'],
    check: (p) => p.rank >= 3 && (p.gauges.pact ?? 0) >= 3 && (p.gauges.authority ?? 0) >= 80,
    effect: { influence: 15, magic: 10 },
  },
  witch: {
    name: 'Абсолютная хранительница магии', desc: 'Все школы магии зазвучали одним голосом.',
    conditions: ['ранг Архимаг+', 'резерв 95+', 'мастерство 90+'],
    check: (p) => p.rank >= 5 && (p.gauges.mana ?? 0) >= 95 && (p.gauges.mastery ?? 0) >= 90,
    effect: { magic: 15, intelligence: 8 },
  },
  siren: {
    name: 'Голос бездны', desc: 'Песня, от которой дрожат приливы.',
    conditions: ['ранг Королева+', 'голос 95+', 'водная энергия 90+'],
    check: (p) => p.rank >= 4 && (p.gauges.song ?? 0) >= 95 && (p.gauges.waterPower ?? 0) >= 90,
    effect: { magic: 12, beauty: 8 },
  },
  dragon: {
    name: 'Абсолют стихий', desc: 'Все стихии признали тебя наследником.',
    conditions: ['ранг Прародитель+', 'энергия 95+', 'чешуя 90+'],
    check: (p) => p.rank >= 4 && (p.gauges.dragonEnergy ?? 0) >= 95 && (p.gauges.scale ?? 0) >= 90,
    effect: { strength: 15, magic: 12 },
  },
  lich: {
    name: 'Лич вечности', desc: 'Якорь стал частью самого времени.',
    conditions: ['ранг Древний лич+', 'якорь 95+', 'разум 90+'],
    check: (p) => p.rank >= 3 && (p.gauges.anchor ?? 0) >= 95 && (p.gauges.mind ?? 0) >= 90,
    effect: { intelligence: 15, magic: 10 },
  },
  kitsune: {
    name: 'Лиса тысячи духов', desc: 'Девять хвостов слились в один свет.',
    conditions: ['ранг Девятихвостая+', 'дух 95+', 'мудрость 90+'],
    check: (p) => p.rank >= 5 && (p.gauges.spirit ?? 0) >= 95 && (p.gauges.wisdom ?? 0) >= 90,
    effect: { magic: 15, intelligence: 10 },
  },
  arachne: {
    name: 'Ткачиха миров', desc: 'Паутина плетётся уже между мирами.',
    conditions: ['ранг Королева+', 'паутина 95+', 'ловкость 85+'],
    check: (p) => p.rank >= 4 && (p.gauges.web ?? 0) >= 95 && p.stats.agility >= 85,
    effect: { agility: 12, strength: 8 },
  },
  fallen: {
    name: 'Ангел равновесия', desc: 'Свет и тьма заключили мир внутри тебя.',
    conditions: ['ранг Архангел+', 'баланс 90+', 'небесная+тёмная 150 суммарно'],
    check: (p) => p.rank >= 4 && (p.gauges.balance ?? 0) >= 90 && ((p.gauges.holy ?? 0) + (p.gauges.dark ?? 0)) >= 150,
    effect: { magic: 12, humanity: 10 },
  },
  ghost: {
    name: 'Семейный хранитель', desc: 'Дух прочно встал на стражу рода.',
    conditions: ['ранг Хранитель рода+', 'привязанность 90+', 'энергия 80+'],
    check: (p) => p.rank >= 3 && (p.gauges.anchor ?? 0) >= 90 && (p.gauges.ether ?? 0) >= 80,
    effect: { magic: 10, stability: 15 },
  },
  fairy: {
    name: 'Абсолютная фея', desc: 'Волшебная пыльца засияла всеми цветами.',
    conditions: ['ранг Королева фей+', 'природа 95+', 'авторитет двора 90+'],
    check: (p) => p.rank >= 4 && (p.gauges.nature ?? 0) >= 95 && (p.gauges.courtRep ?? 0) >= 90,
    effect: { magic: 12, beauty: 10 },
  },
  hybrid: {
    name: 'Наследник двух миров', desc: 'Обе природы наконец заговорили как одно целое.',
    conditions: ['ранг Совершенный+', 'стабильность 90+', 'вторая природа 80+'],
    check: (p) => p.rank >= 3 && (p.gauges.stabilityG ?? 0) >= 90 && (p.gauges.second ?? 0) >= 80,
    effect: { magic: 10, strength: 10, stability: 10 },
  },
  human: {
    name: 'Легенда человечества', desc: 'О тебе будут петь через века.',
    conditions: ['репутация 95+', 'влияние 80+', '100 лет'],
    check: (p) => p.stats.reputation >= 95 && p.stats.influence >= 80 && p.age >= 100,
    effect: { influence: 15, reputation: 5 },
  },
};

export function gaugeName(race: RaceId, gaugeId: string): string {
  return RACES[race].gauges.find((g) => g.id === gaugeId)?.name ?? gaugeId;
}

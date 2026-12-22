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
    stages: ['Новорождённый', 'Молодой вампир', 'Высший', 'Древний', 'Прародитель', 'Первородный', 'Бог ночи'],
    abilities: [
      { id: 'bloodPower', name: 'Сила крови', desc: 'Моментально унять жажду и усилиться на год.', unlockLevel: 0, cost: { gauge: 'thirst', amount: 0 }, cooldownYears: 2 },
      { id: 'mindControl', name: 'Влияние на разум', desc: '+влияние, −доверие к тебе.', unlockLevel: 2, cost: { gauge: 'blood', amount: 15 }, cooldownYears: 3 },
      { id: 'bloodBond', name: 'Кровная связь', desc: 'Создать вечную связь с близким.', unlockLevel: 3, cost: { gauge: 'blood', amount: 25 }, cooldownYears: 10 },
      { id: 'mistForm', name: 'Форма тумана', desc: 'Скрытность и побег от любой опасности.', unlockLevel: 4, cost: { gauge: 'blood', amount: 35 }, cooldownYears: 5 },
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
    stages: ['Пробуждённый', 'Молодой', 'Опытный', 'Бета', 'Альфа', 'Старейшина', 'Первозданный волк'],
    abilities: [
      { id: 'transform', name: 'Превращение', desc: 'Звериная форма: +сила на год.', unlockLevel: 0, cost: { gauge: 'moon', amount: 30 }, cooldownYears: 1 },
      { id: 'sense', name: 'Чувство опасности', desc: 'Чувствует угрозу и обман.', unlockLevel: 1, cost: { gauge: 'moon', amount: 10 }, cooldownYears: 2 },
      { id: 'packCall', name: 'Зов стаи', desc: 'Призывает стаю на помощь, +связь.', unlockLevel: 3, cost: { gauge: 'moon', amount: 20 }, cooldownYears: 5 },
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
    stages: ['Пробуждённая', 'Голос предвестия', 'Провидица', 'Хранительница судеб', 'Древняя банши', 'Голос вечности'],
    abilities: [
      { id: 'deathSense', name: 'Предчувствие смерти', desc: 'Узнать о гибели близкого заранее.', unlockLevel: 0, cost: { gauge: 'sens', amount: 15 }, cooldownYears: 2 },
      { id: 'wail', name: 'Крик', desc: 'Пугает врагов, меняет исход конфликта.', unlockLevel: 2, cost: { gauge: 'voice', amount: 25 }, cooldownYears: 3 },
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
      { id: 'fear', name: 'Ощущение страха', desc: 'Подавляет волю противников.', unlockLevel: 0, cost: { gauge: 'essence', amount: 12 }, cooldownYears: 2 },
      { id: 'coldForm', name: 'Холодная сущность', desc: 'Усиление в морозы и на севере.', unlockLevel: 2, cost: { gauge: 'essence', amount: 20 }, cooldownYears: 3 },
      { id: 'humanity', name: 'Звон гуманности', desc: 'Вернуть часть человечности ценой силы.', unlockLevel: 0, cost: { gauge: 'essence', amount: 25 }, cooldownYears: 2 },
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
      { id: 'pact', name: 'Активные договоры', desc: 'Каждый договор — сила и обязательства.' },
      { id: 'authority', name: 'Авторитет', desc: 'Позиция в иерархии Бездны.' },
    ],
    gaugeStart: { demonPower: 50, pact: 0, authority: 10 },
    growth: { demonPower: 3, authority: 2 },
    stages: ['Младший', 'Демон-служитель', 'Высший', 'Князь демонов', 'Архидемон', 'Повелитель бездны', 'Владыка преисподней'],
    abilities: [
      { id: 'contract', name: 'Договор', desc: 'Заключить сделку: деньги/сила с ценой.', unlockLevel: 0, cost: { gauge: 'demonPower', amount: 10 }, cooldownYears: 1 },
      { id: 'illusionD', name: 'Иллюзии Бездны', desc: 'Обман восприятия, +тактика.', unlockLevel: 1, cost: { gauge: 'demonPower', amount: 15 }, cooldownYears: 2 },
      { id: 'shadowStep', name: 'Шаг в тени', desc: 'Мгновенное перемещение.', unlockLevel: 3, cost: { gauge: 'demonPower', amount: 30 }, cooldownYears: 3 },
      { id: 'hellArmada', name: 'Призыв легиона', desc: 'Мощнейший союз.', unlockLevel: 5, cost: { gauge: 'demonPower', amount: 60 }, cooldownYears: 10 },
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
      { id: 'spell', name: 'Заклинание', desc: 'Стихийная магия по ситуации.', unlockLevel: 0, cost: { gauge: 'mana', amount: 15 }, cooldownYears: 0 },
      { id: 'potion', name: 'Зелье', desc: 'Создать зелье для продажи или помощи.', unlockLevel: 1, cost: { gauge: 'mana', amount: 12 }, cooldownYears: 1 },
      { id: 'familiar', name: 'Фамильяр', desc: 'Дух-помощник с личностью.', unlockLevel: 2, cost: { gauge: 'mana', amount: 40 }, cooldownYears: 10 },
      { id: 'ritual', name: 'Древний ритуал', desc: 'Мощнейший обряд с ценой.', unlockLevel: 4, cost: { gauge: 'mana', amount: 60 }, cooldownYears: 8 },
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
    stages: ['Морской ребёнок', 'Юная сирена', 'Певица глубин', 'Хранительница океана', 'Морская королева', 'Владыка морей'],
    abilities: [
      { id: 'songCharm', name: 'Песня очарования', desc: '+симпатия к тебе у слушателя.', unlockLevel: 0, cost: { gauge: 'song', amount: 20 }, cooldownYears: 2 },
      { id: 'waterControl', name: 'Владычество вод', desc: 'Природная сила воды в руках.', unlockLevel: 2, cost: { gauge: 'waterPower', amount: 25 }, cooldownYears: 3 },
      { id: 'seaForm', name: 'Морская форма', desc: 'Подводное дыхание и плавание.', unlockLevel: 1, cost: { gauge: 'depth', amount: 25 }, cooldownYears: 5 },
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
      { id: 'dragonForm', name: 'Драконья форма', desc: 'Полный облик дракона.', unlockLevel: 1, cost: { gauge: 'dragonEnergy', amount: 40 }, cooldownYears: 3 },
      { id: 'breath', name: 'Стихийное дыхание', desc: 'Огонь, лёд, молния по крови.', unlockLevel: 2, cost: { gauge: 'dragonEnergy', amount: 25 }, cooldownYears: 2 },
      { id: 'treasure', name: 'Чутьё сокровищ', desc: 'Находка сокровищ и артефактов.', unlockLevel: 0, cost: { gauge: 'dragonEnergy', amount: 10 }, cooldownYears: 5 },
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
      { id: 'raise', name: 'Призыв духов', desc: 'Помощь мёртвых в делах.', unlockLevel: 1, cost: { gauge: 'necroPower', amount: 20 }, cooldownYears: 3 },
      { id: 'soulStore', name: 'Хранение знаний', desc: 'Перенести знания в архив навсегда.', unlockLevel: 2, cost: { gauge: 'necroPower', amount: 25 }, cooldownYears: 10 },
      { id: 'anchorRepair', name: 'Укрепить якорь', desc: 'Починить филактерию.', unlockLevel: 0, cost: { gauge: 'necroPower', amount: 30 }, cooldownYears: 4 },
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
      { id: 'foxForm', name: 'Лисья форма', desc: 'Трансформация и скрытность.', unlockLevel: 0, cost: { gauge: 'spirit', amount: 12 }, cooldownYears: 1 },
      { id: 'illusionK', name: 'Иллюзия', desc: 'Обман чувств, распознаётся не сразу.', unlockLevel: 1, cost: { gauge: 'spirit', amount: 20 }, cooldownYears: 2 },
      { id: 'spiritFire', name: 'Духовный огонь', desc: 'Священное пламя против тьмы.', unlockLevel: 3, cost: { gauge: 'spirit', amount: 30 }, cooldownYears: 3 },
      { id: 'newTail', name: 'Новый хвост', desc: 'Раз в ранг: рост силы навсегда.', unlockLevel: 2, cost: { gauge: 'spirit', amount: 55 }, cooldownYears: 15 },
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
    stages: ['Пробуждённая', 'Плетущая', 'Хранительница логова', 'Матриарх', 'Королева пауков', 'Первородная ткачиха'],
    abilities: [
      { id: 'buildWeb', name: 'Построить паутину', desc: 'Укрытие и ловушки.', unlockLevel: 0, cost: { gauge: 'web', amount: 20 }, cooldownYears: 1 },
      { id: 'venomBite', name: 'Яд', desc: 'Ослабляет противника.', unlockLevel: 1, cost: { gauge: 'venom', amount: 15 }, cooldownYears: 2 },
      { id: 'hideNest', name: 'Тайник', desc: 'Спрятать себя и сокровища.', unlockLevel: 2, cost: { gauge: 'web', amount: 25 }, cooldownYears: 4 },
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
      { id: 'heal', name: 'Исцеление', desc: 'Восстановить здоровье близким.', unlockLevel: 1, cost: { gauge: 'holy', amount: 25 }, cooldownYears: 2 },
      { id: 'shadowM', name: 'Теневая магия', desc: 'Скрыться и внушить.', unlockLevel: 0, cost: { gauge: 'dark', amount: 15 }, cooldownYears: 2 },
      { id: 'redeem', name: 'Путь искупления', desc: '+баланс, −тёмная энергия.', unlockLevel: 0, cost: { gauge: 'dark', amount: 20 }, cooldownYears: 3 },
      { id: 'wingForm', name: 'Крылья света', desc: 'Полёт и ускорение.', unlockLevel: 2, cost: { gauge: 'holy', amount: 30 }, cooldownYears: 4 },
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
      { id: 'invis', name: 'Невидимость', desc: 'Незаметное наблюдение.', unlockLevel: 0, cost: { gauge: 'ether', amount: 12 }, cooldownYears: 1 },
      { id: 'haunt', name: 'Навещать потомков', desc: 'Передать знание потомку.', unlockLevel: 2, cost: { gauge: 'ether', amount: 25 }, cooldownYears: 5 },
      { id: 'dream', name: 'Сны', desc: 'Войти в сон и оставить знак.', unlockLevel: 1, cost: { gauge: 'ether', amount: 20 }, cooldownYears: 3 },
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
    stages: ['Малая фея', 'Волшебная фея', 'Хранительница природы', 'Дворцовая фея', 'Королева фей', 'Первородная хранительница'],
    abilities: [
      { id: 'fairyForm', name: 'Крылья', desc: 'Полёт и лёгкость.', unlockLevel: 0, cost: { gauge: 'fairyDust', amount: 12 }, cooldownYears: 1 },
      { id: 'plantGrow', name: 'Власть над растениями', desc: 'Урожай, целебные травы.', unlockLevel: 1, cost: { gauge: 'nature', amount: 20 }, cooldownYears: 2 },
      { id: 'faeBless', name: 'Защитные чары', desc: 'Барьер для семьи.', unlockLevel: 2, cost: { gauge: 'fairyDust', amount: 30 }, cooldownYears: 5 },
      { id: 'courtClaim', name: 'Трон двора', desc: 'Наследование власти двора.', unlockLevel: 4, cost: { gauge: 'courtRep', amount: 60 }, cooldownYears: 20 },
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
      { id: 'dualNature', name: 'Двойная природа', desc: 'Использовать оба дара разом.', unlockLevel: 1, cost: { gauge: 'stabilityG', amount: 20 }, cooldownYears: 3 },
      { id: 'awakenSecond', name: 'Пробуждение второй природы', desc: 'Открыть второй дар навсегда.', unlockLevel: 2, cost: { gauge: 'second', amount: 40 }, cooldownYears: 15 },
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
  demon: 'Демон: рождение от демона или договор с Бездной.',
  witch: 'Ведьма: ведовская линия в семье или академия.',
  siren: 'Сирена: серебряное побережье и морская кровь.',
  dragon: 'Дракон: древний род с драконьей кровью.',
  lich: 'Лич: найти филактерию.',
  kitsune: 'Кицунэ: духовная линия или святилище.',
  arachne: 'Арахна: логово древних ткачих.',
  fallen: 'Падший ангел: небесная память или печать.',
  ghost: 'Призрак: умереть и найти привязанность.',
  fairy: 'Фея: проход в Фейри или договор двора.',
  hybrid: 'Гибрид: ребёнок двух рас.',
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
    conditions: ['ранг Древний+', 'жажда 0 и кровь 100', '3 артефакта'],
    check: (p) => p.rank >= 3 && (p.gauges.thirst ?? 100) <= 5 && (p.gauges.blood ?? 0) >= 95 && p.artifacts >= 3,
    effect: { magic: 10, influence: 10, strength: 8 },
  },
  werewolf: {
    name: 'Лунный первородный', desc: 'Зверь первой луны признал тебя своим.',
    conditions: ['ранг Старейшина+', 'контроль 90+', 'связь со стаей 80+'],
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

import type { GameState } from './types';
import { isGhoul } from './data';

export type Effect =
  | { kind: 'flag'; key: string; value: number | boolean | string }
  | { kind: 'affinity'; npc: string; amount: number }
  | { kind: 'trust'; npc: string; amount: number }
  | { kind: 'money'; amount: number }
  | { kind: 'item'; id: string; count?: number }
  | { kind: 'stat'; key: string; amount: number }
  | { kind: 'quest'; id: string; status: 'active' | 'done' | 'failed'; stage?: number }
  | { kind: 'heal'; amount?: number }
  | { kind: 'message'; from: string; text: string }
  | { kind: 'openShop'; shop: string }
  | { kind: 'openWork'; job: string }
  | { kind: 'learnKagune'; type: string }
  | { kind: 'teleport'; map: string; x: number; y: number }
  | { kind: 'ending'; id: string }
  | { kind: 'chapter'; n: number }
  | { kind: 'boss'; map: string; x: number; y: number }
  | { kind: 'healAll' }
  | { kind: 'kaguneLevel' }
  | { kind: 'giveQuinque' };

export interface DlgChoice {
  text: string;
  next?: string;
  cond?: (s: GameState) => boolean;
  effects?: Effect[];
}

export interface DlgNode {
  id: string;
  speaker?: string;
  text: string;
  next?: string;
  choices?: DlgChoice[];
  effects?: Effect[];
}

export type Dialogue = DlgNode[];

const N = (id: string, speaker: string, text: string, next?: string, effects?: Effect[]): DlgNode => ({
  id,
  speaker,
  text,
  next,
  effects,
});

const hasFlag = (s: GameState, k: string) => !!s.flags[k];
const q = (s: GameState, id: string) => s.quests[id];
const qStage = (s: GameState, id: string) => (q(s, id)?.stage ?? -1);
const aff = (s: GameState, id: string) => s.relations[id]?.affinity ?? 0;

// ---------------- YUKI ----------------
function yukiDialog(s: GameState): Dialogue {
  if (!s.relations.yuki?.met) {
    return [
      N('y1', 'Юки', 'Привет! Ты новенький в квартале? Я тебя раньше не видела. Хотя... лицо у тебя как у человека, который ищет работу и кофе одновременно.', 'y2', [
        { kind: 'affinity', npc: 'yuki', amount: 5 },
        { kind: 'flag', key: 'metYuki', value: true },
      ]),
      {
        id: 'y2',
        speaker: 'Юки',
        text: 'Что будешь?',
        choices: [
          { text: 'Кофе, пожалуйста. И... может, работу?', next: 'y3', effects: [{ kind: 'affinity', npc: 'yuki', amount: 4 }, { kind: 'quest', id: 'q_intro', status: 'active', stage: 1 }] },
          { text: 'Расскажи, что тут происходит в городе.', next: 'y4', effects: [{ kind: 'affinity', npc: 'yuki', amount: 2 }] },
          { text: 'Просто кофе. Без лишних разговоров.', next: 'y5', effects: [{ kind: 'affinity', npc: 'yuki', amount: -2 }] },
        ],
      },
      N('y3', 'Юки', 'Хидео как раз искал помощника на смены. Скажи, что я отправила. Он ворчит, но добрый. И кофе научит варить так, что ты забудешь, как спал.', 'y6', [
        { kind: 'flag', key: 'jobOfferCafe', value: true },
        { kind: 'message', from: 'Юки', text: 'Если решишь — приходи завтра с утра. Хидео будет за стойкой.' },
      ]),
      N('y4', 'Юки', 'В Карасу-Сити всегда что-то происходит. Люди пропадают, по ночам кто-то кричит, полиция разводит руками. Но днём — кофе, рамен и дождь. Живём как умеем.', 'y6'),
      N('y5', 'Юки', 'Как скажешь. Двести восемьдесят иен. Без лишних разговоров.', 'y6'),
      N('y6', 'Юки', 'Приходи ещё. И... если увидишь в переулках что-то странное — не геройствуй. Просто уходи.', 'y7', [
        { kind: 'message', from: 'Юки', text: 'Добро пожаловать в Карасу-Сити. Не задерживайся ночью на улицах.' },
      ]),
      N('y7', 'Юки', 'Кстати, меня зовут Юки. Тачибана Юки. А тебя как?', 'y8'),
      {
        id: 'y8',
        text: 'Назвать имя?',
        choices: [
          { text: 'Приятно познакомиться, Юки.', next: 'y9', effects: [{ kind: 'affinity', npc: 'yuki', amount: 3 }, { kind: 'trust', npc: 'yuki', amount: 2 }] },
          { text: 'Увидимся.', next: 'y9' },
        ],
      },
      N('y9', 'Юки', 'Запомню. Удачи тебе, новенький.', undefined, [{ kind: 'flag', key: 'metYuki', value: true }]),
    ];
  }
  const lines: Dialogue = [];
  if (q(s, 'q_intro')?.status === 'active' && qStage(s, 'q_intro') < 3) {
    lines.push(N('yq', 'Юки', 'Ну что, как жизнь? Хидео всё ещё ждёт ответа насчёт смены. И не забудь купить что-нибудь в магазине — за углом, 24/7.', undefined, [{ kind: 'quest', id: 'q_intro', status: 'active', stage: 1 }]));
  }
  if (hasFlag(s, 'sawAlley') && !hasFlag(s, 'toldYuki')) {
    lines.push(
      N('ya1', 'Юки', 'Ты какой-то бледный. Что случилось?', 'ya2'),
      {
        id: 'ya2',
        text: 'Рассказать Юки о том, что видел в переулке?',
        choices: [
          {
            text: 'Рассказать правду.',
            next: 'ya3',
            effects: [
              { kind: 'flag', key: 'toldYuki', value: true },
              { kind: 'trust', npc: 'yuki', amount: 12 },
              { kind: 'affinity', npc: 'yuki', amount: 8 },
              { kind: 'quest', id: 'q_ren_secret', status: 'active', stage: 1 },
            ],
          },
          { text: 'Ничего. Просто устал.', next: 'ya4', effects: [{ kind: 'flag', key: 'hidFromYuki', value: true }, { kind: 'affinity', npc: 'yuki', amount: -4 }] },
        ],
      },
      N('ya3', 'Юки', 'Я знала, что не одна это видела. Мой брат пропал в том переулке два года назад. Полиция сказала — сбежал. Но я не верю.', 'ya5', [
        { kind: 'flag', key: 'yukiBrother', value: true },
        { kind: 'message', from: 'Юки', text: 'Спасибо, что не соврал. Это дорогого стоит.' },
      ]),
      N('ya4', 'Юки', 'Ладно. Но если передумаешь — я всегда за стойкой.', undefined),
      N('ya5', 'Юки', 'Если ты что-то найдёшь... про него, про эти переулки — скажи мне. Я не стану мешать. Просто хочу знать правду.', undefined),
    );
  }
  if (hasFlag(s, 'ghoulPath') && aff(s, 'yuki') > 55 && !hasFlag(s, 'yukiKnowsGhoul')) {
    lines.push(
      N('yg1', 'Юки', 'Я долго думала... Ты не такой, как раньше. И дело не в усталости.', 'yg2'),
      {
        id: 'yg2',
        text: 'Сказать Юки правду?',
        choices: [
          { text: 'Я — гул, Юки.', next: 'yg3', effects: [{ kind: 'flag', key: 'yukiKnowsGhoul', value: true }, { kind: 'trust', npc: 'yuki', amount: 20 }, { kind: 'affinity', npc: 'yuki', amount: 10 }] },
          { text: 'Это complicated. Потом.', next: 'yg4', effects: [{ kind: 'affinity', npc: 'yuki', amount: -6 }] },
        ],
      },
      N('yg3', 'Юки', 'Я... я знала. Наверное. Ты пахнешь иначе после дождя. И ты перестал есть рамен.', 'yg5'),
      N('yg4', 'Юки', 'Хорошо. Когда созреешь — я здесь.', undefined),
      N('yg5', 'Юки', 'Я не боюсь тебя. Но я боюсь за тебя. Пожалуйста, не заставляй меня пожалеть о том, что я знаю.', undefined, [
        { kind: 'quest', id: 'q_peace', status: 'active', stage: 1 },
        { kind: 'message', from: 'Юки', text: 'Я доверяю тебе. Не предавай.' },
      ]),
    );
  }
  if (hasFlag(s, 'peacePath') && !hasFlag(s, 'yukiPeace')) {
    lines.push(
      N('yp1', 'Юки', 'Хидео рассказал мне про твой план. Про мост между двумя мирами.', 'yp2'),
      N('yp2', 'Юки', 'Я хочу помочь. Люди должны услышать, что не все гули — монстры. И гули должны увидеть, что не все люди — охотники.', undefined, [
        { kind: 'flag', key: 'yukiPeace', value: true },
        { kind: 'trust', npc: 'yuki', amount: 15 },
        { kind: 'affinity', npc: 'yuki', amount: 15 },
      ]),
    );
  }
  lines.push(N('yend', 'Юки', 'Что-нибудь ещё? Кофе за счёт заведения — если обещаешь не геройствовать в переулках.', undefined, [{ kind: 'openShop', shop: 'cafe' }]));
  return lines;
}

// ---------------- REN ----------------
function renDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.ren?.met) {
    lines.push(
      N('r1', 'Рен', 'О, новенький! Ты из дома напротив, да? Я Рен. Живу через дорогу, учусь на историка и знаю все места, где кормят после полуночи.', 'r2', [
        { kind: 'flag', key: 'metRen', value: true },
        { kind: 'affinity', npc: 'ren', amount: 10 },
      ]),
      N('r2', 'Рен', 'Слушай, если что — обращайся. В этом городе без своего человека тяжело. А я, так уж вышло, свой.', undefined, [
        { kind: 'message', from: 'Рен', text: 'Рядом с домом есть раменная. Скажи, что от меня — дадут добавку.' },
      ]),
    );
    return lines;
  }
  if (q(s, 'q_shadows')?.status === 'active' && qStage(s, 'q_shadows') < 1) {
    lines.push(
      N('rs1', 'Рен', 'Ты слышал? В «Акарэн» снова кто-то пропал. Третий за месяц. И это не считая тех, кого не искали.', 'rs2'),
      N('rs2', 'Рен', 'Не ходи туда ночью. Серьёзно. Там сейчас... неспокойно. Я бы не сказал, что это просто разборки.', 'rs3', [
        { kind: 'quest', id: 'q_shadows', status: 'active', stage: 1 },
      ]),
      {
        id: 'rs3',
        text: 'Рен явно что-то недоговаривает.',
        choices: [
          { text: 'Ты знаешь больше, чем говоришь.', next: 'rs4', effects: [{ kind: 'affinity', npc: 'ren', amount: 5 }, { kind: 'trust', npc: 'ren', amount: 3 }] },
          { text: 'Спасибо за предупреждение.', next: 'rs5' },
        ],
      },
      N('rs4', 'Рен', 'Знаю. Но если я скажу — ты полезешь туда. А мне потом придётся вытаскивать тебя из неприятностей.', 'rs6', [
        { kind: 'flag', key: 'renHesitant', value: true },
        { kind: 'trust', npc: 'ren', amount: 5 },
      ]),
      N('rs5', 'Рен', 'Не говори, что я не предупреждал.', undefined),
      N('rs6', 'Рен', 'Ладно. Хочешь правду — приходи вечером в парк. Без свидетелей.', undefined, [
        { kind: 'message', from: 'Рен', text: 'Вечером, в парке, у фонтана. Приходи один.' },
      ]),
    );
    return lines;
  }
  if (q(s, 'q_ren_secret')?.status === 'active' && qStage(s, 'q_ren_secret') < 2 && aff(s, 'ren') > 50) {
    lines.push(
      N('rs7', 'Рен', 'Ты помнишь, я обещал правду? Время пришло. Но сначала обещай, что не будешь бояться.', 'rs8'),
      {
        id: 'rs8',
        text: 'Рен снимает перчатку. На запястье — тонкие красные линии, как корни.',
        choices: [
          { text: 'Я не боюсь. Говори.', next: 'rs9', effects: [{ kind: 'trust', npc: 'ren', amount: 15 }, { kind: 'affinity', npc: 'ren', amount: 10 }] },
          { text: 'Это же... кагуне?', next: 'rs10', effects: [{ kind: 'trust', npc: 'ren', amount: 10 }, { kind: 'affinity', npc: 'ren', amount: 8 }] },
        ],
      },
      N('rs9', 'Рен', 'Я гул. С самого рождения. И я не ем людей — я пью RC-клетки, которые достаёт Хидео. Это дорого и опасно, но это мой выбор.', 'rs11'),
      N('rs10', 'Рен', 'Да. Укаку. Я не ем людей — пью RC-клетки, которые достаёт Хидео. Это дорого и опасно, но это мой выбор.', 'rs11'),
      N('rs11', 'Рен', 'Теперь ты знаешь. Можешь рассказать полиции. Можешь убежать. Но я надеюсь, что ты поймёшь: не все гули — чудовища.', 'rs12', [
        { kind: 'quest', id: 'q_ren_secret', status: 'done', stage: 2 },
        { kind: 'flag', key: 'renSecretKnown', value: true },
      ]),
      {
        id: 'rs12',
        text: 'Что ответить?',
        choices: [
          { text: 'Я не выдам тебя. Ты — мой друг.', next: 'rs13', effects: [{ kind: 'trust', npc: 'ren', amount: 15 }, { kind: 'affinity', npc: 'ren', amount: 12 }, { kind: 'flag', key: 'renAlly', value: true }] },
          { text: 'Мне нужно время.', next: 'rs14', effects: [{ kind: 'affinity', npc: 'ren', amount: -4 }] },
        ],
      },
      N('rs13', 'Рен', 'Спасибо. Это... больше, чем я заслуживаю.', undefined, [
        { kind: 'message', from: 'Рен', text: 'Спасибо. Если понадобится помощь — я рядом.' },
      ]),
      N('rs14', 'Рен', 'Понимаю. Я подожду.', undefined),
    );
    return lines;
  }
  if (isGhoul(s)) {
    lines.push(N('rg', 'Рен', 'Как ощущения? Кагуне — это не только сила. Это голод. Следи за собой. И за собой тоже.', undefined, [
      { kind: 'message', from: 'Рен', text: 'Голод — не приговор. Помни об этом.' },
    ]));
  } else if (hasFlag(s, 'ccgPath')) {
    lines.push(N('rh', 'Рен', 'Значит, ты теперь с Каэдэ. Я рад за тебя. Правда. Только... не все в отряде такие честные, как она.', undefined));
  } else {
    lines.push(N('rend', 'Рен', 'Город опять шумит. Если соберёшься в ночной квартал — напиши мне. Вдвоём безопаснее.', undefined, [{ kind: 'affinity', npc: 'ren', amount: 2 }]));
  }
  return lines;
}

// ---------------- HIDEO ----------------
function hideoDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.hideo?.met) {
    lines.push(
      N('h1', 'Хидео', 'Кофе? Или работу? Ты смотришь на стойку так, будто хочешь и то, и другое сразу.', 'h2', [
        { kind: 'flag', key: 'metHideo', value: true },
      ]),
      {
        id: 'h2',
        text: 'Хидео вытирает чашку и ждёт.',
        choices: [
          { text: 'Работу. Юки сказала, вам нужен помощник.', next: 'h3', effects: [{ kind: 'affinity', npc: 'hideo', amount: 5 }] },
          { text: 'Просто кофе. Чёрный.', next: 'h4' },
        ],
      },
      N('h3', 'Хидео', 'Юки добрая девочка. Слишком добрая для этого города. Ладно. Смена с десяти до четырёх, оплата ежедневно. Согласен?', 'h5', [
        { kind: 'flag', key: 'jobOfferCafe', value: true },
      ]),
      N('h4', 'Хидео', 'Двести иен. И не задавай вопросов о том, что происходит ночью в квартале «Акарэн». Некоторые ответы стоят дороже кофе.', undefined),
      {
        id: 'h5',
        text: 'Взять работу в кафе?',
        choices: [
          { text: 'Согласен.', next: 'h6', effects: [{ kind: 'openWork', job: 'barista' }, { kind: 'affinity', npc: 'hideo', amount: 5 }] },
          { text: 'Я подумаю.', next: 'h7' },
        ],
      },
      N('h6', 'Хидео', 'Тогда начнём с простого. Запомни: в моём кафе не задают вопросов о тех, кто приходит после заката. И не запоминают лиц.', undefined, [
        { kind: 'message', from: 'Хидео', text: 'Смена с 10:00 до 16:00. Не опаздывай.' },
      ]),
      N('h7', 'Хидео', 'Дверь открыта. Как и раньше.', undefined),
    );
    return lines;
  }
  if (q(s, 'q_truth')?.status === 'active' && qStage(s, 'q_truth') < 1) {
    lines.push(
      N('ht1', 'Хидео', 'Ты ходил на склад. Я вижу это по глазам. И ты хочешь спросить, правда ли всё это.', 'ht2', [
        { kind: 'quest', id: 'q_truth', status: 'active', stage: 1 },
      ]),
      N('ht2', 'Хидео', 'Гули existуют. Они живут рядом, работают, любят, боятся. И едят то, что не принято обсуждать. Большинство — не чудовища. Но некоторые — да.', 'ht3'),
      N('ht3', 'Хидео', 'В этом городе есть те, кто охотится на гулей, и те, кто охотится от их имени. И посередине — такие, как ты. Которые ещё могут выбрать.', 'ht4'),
      {
        id: 'ht4',
        text: 'Хидео ждёт ответа.',
        choices: [
          { text: 'Я хочу знать больше. Как остановить это?', next: 'ht5', effects: [{ kind: 'trust', npc: 'hideo', amount: 10 }] },
          { text: 'Я не хочу быть в этом замешан.', next: 'ht6', effects: [{ kind: 'affinity', npc: 'hideo', amount: -3 }] },
        ],
      },
      N('ht5', 'Хидео', 'Хорошо. Тогда слушай. В лаборатории «Геном» хранят RC-клетки. С их помощью можно стать сильнее — или погибнуть. В старом соборе прячется тот, кто стоит за исчезновениями. А в канализации живут те, кто отказался от охоты.', 'ht7', [
        { kind: 'flag', key: 'hideoTruth', value: true },
        { kind: 'quest', id: 'q_peace', status: 'active', stage: 0 },
        { kind: 'quest', id: 'q_truth', status: 'done', stage: 2 },
      ]),
      N('ht6', 'Хидео', 'Понимаю. Тогда просто живи. И не ходи ночью в «Акарэн».', undefined, [
        { kind: 'quest', id: 'q_truth', status: 'done', stage: 1 },
      ]),
      N('ht7', 'Хидео', 'И ещё. Если решишь идти до конца — не делай этого в одиночку. У каждого пути есть цена.', undefined),
    );
    return lines;
  }
  if (hasFlag(s, 'peacePath')) {
    lines.push(N('hp', 'Хидео', 'Мир — это не договор. Это привычка. Её нужно строить каждый день. Ты уже начал.', undefined, [{ kind: 'affinity', npc: 'hideo', amount: 4 }]));
  }
  if (isGhoul(s)) {
    lines.push(N('hg', 'Хидео', 'Голодно? Держи. Это не человечина, но на время хватит.', undefined, [{ kind: 'item', id: 'rc_cell', count: 1 }, { kind: 'heal', amount: 20 }]));
  }
  lines.push(N('hend', 'Хидео', 'Кофе? Или что-то покрепче?', undefined, [{ kind: 'openShop', shop: 'cafe' }]));
  return lines;
}

// ---------------- KAEDE ----------------
function kaedeDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.kaede?.met) {
    lines.push(
      N('k1', 'Каэдэ', 'Стой. Ты не из моих. И не из тех, кто обычно приходит сюда по доброй воле. Что нужно?', 'k2', [
        { kind: 'flag', key: 'metKaede', value: true },
      ]),
      N('k2', 'Каэдэ', 'Ладно. Раз ты здесь — слушай. В городе исчезают люди. Тринадцать за два месяца. Полиция называет это «побегами». Я называю это работой.', 'k3', [
        { kind: 'quest', id: 'q_missing', status: 'active', stage: 1 },
      ]),
      N('k3', 'Каэдэ', 'Мне нужен кто-то, кто умеет смотреть и не болтать. Пойдёшь на склад №9 в заброшенном квартале. Найдёшь что-нибудь — принесёшь мне. Оплата — по факту.', 'k4'),
      {
        id: 'k4',
        text: 'Согласиться на расследование?',
        choices: [
          { text: 'Я займусь этим.', next: 'k5', effects: [{ kind: 'trust', npc: 'kaede', amount: 10 }, { kind: 'affinity', npc: 'kaede', amount: 5 }] },
          { text: 'А если я откажусь?', next: 'k6' },
        ],
      },
      N('k5', 'Каэдэ', 'Хорошо. Склад №9. И не геройствуй: если увидишь что-то живое — уходи. Я потеряла напарника, который не умел уходить.', undefined, [
        { kind: 'message', from: 'Каэдэ', text: 'Склад №9, заброшенный квартал. Будь осторожен.' },
      ]),
      N('k6', 'Каэдэ', 'Тогда я найду другого. Но учти: когда-нибудь это коснётся и тебя.', undefined),
    );
    return lines;
  }
  if (hasFlag(s, 'sawWarehouse') && !hasFlag(s, 'reportedKaede')) {
    lines.push(
      N('kw1', 'Каэдэ', 'Ты был на складе. Что ты нашёл?', 'kw2'),
      N('kw2', 'Каэдэ', 'Дневник? RC-клетки? Значит, я не ошиблась. Здесь действительно гули.', 'kw3', [
        { kind: 'flag', key: 'reportedKaede', value: true },
        { kind: 'money', amount: 2500 },
        { kind: 'quest', id: 'q_missing', status: 'done', stage: 2 },
      ]),
      N('kw3', 'Каэдэ', 'Теперь у меня к тебе предложение. Я могу научить тебя быть следователем. Это трудно, опасно и неблагодарно. Но кто-то должен защищать тех, кто не может защититься сам.', 'kw4'),
      {
        id: 'kw4',
        text: 'Присоединиться к отряду Каэдэ?',
        choices: [
          { text: 'Я согласен. Научите меня.', next: 'kw5', effects: [{ kind: 'flag', key: 'ccgPath', value: true }, { kind: 'quest', id: 'q_human_1', status: 'active', stage: 1 }, { kind: 'trust', npc: 'kaede', amount: 15 }] },
          { text: 'Мне нужно подумать.', next: 'kw6' },
        ],
      },
      N('kw5', 'Каэдэ', 'Добро пожаловать в отряд. Завтра в шесть утра — площадка за участком. Опоздаешь — будешь бегать до вечера.', undefined, [
        { kind: 'message', from: 'Каэдэ', text: '06:00, площадка за участком. Форма — любая.' },
      ]),
      N('kw6', 'Каэдэ', 'Думай быстрее. Время — единственное, чего у нас нет.', undefined),
    );
    return lines;
  }
  if (hasFlag(s, 'ccgPath')) {
    lines.push(
      N('kc1', 'Каэдэ', 'Как тренировки? Помни: куинкэ — не просто оружие. Это часть тебя. И она голодна до боя.', 'kc2'),
      N('kc2', 'Каэдэ', 'Держи. «Акация». Она была у моего напарника. Теперь пусть послужит тебе.', undefined, [
        { kind: 'giveQuinque' },
        { kind: 'quest', id: 'q_human_1', status: 'done', stage: 3 },
        { kind: 'trust', npc: 'kaede', amount: 10 },
        { kind: 'message', from: 'Каэдэ', text: 'Куинкэ заряжается от твоих клеток. Не давай ей злоупотреблять.' },
      ]),
    );
  }
  lines.push(N('kend', 'Каэдэ', 'Что-нибудь ещё? У меня мало времени.', undefined, [{ kind: 'openWork', job: 'hunter' }]));
  return lines;
}

// ---------------- MIRA ----------------
function miraDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.mira?.met) {
    lines.push(
      N('m1', 'Мира', 'Значит, ты и есть тот, о ком говорит Хидео. Пахнет человеком. Пока что.', 'm2', [
        { kind: 'flag', key: 'metMira', value: true },
      ]),
      N('m2', 'Мира', 'Я не доверяю людям. И гулям доверяю не больше. Но Хидео говорит, что ты можешь быть полезным.', 'm3'),
      {
        id: 'm3',
        text: 'Мира смотрит без улыбки.',
        choices: [
          { text: 'Я не ищу неприятностей.', next: 'm4', effects: [{ kind: 'affinity', npc: 'mira', amount: 3 }] },
          { text: 'Я хочу стать сильнее.', next: 'm5', effects: [{ kind: 'affinity', npc: 'mira', amount: 6 }] },
          { text: 'Ты боишься людей?', next: 'm6', effects: [{ kind: 'affinity', npc: 'mira', amount: -3 }] },
        ],
      },
      N('m4', 'Мира', 'Приятности сами находят людей. Особенно в этом городе.', 'm7'),
      N('m5', 'Мира', 'Сила — это долг. Чем больше силы, тем больше долгов. Готов платить?', 'm7', [
        { kind: 'trust', npc: 'mira', amount: 5 },
      ]),
      N('m6', 'Мира', 'Боюсь. Но страх — плохая причина не смотреть в глаза.', 'm7', [
        { kind: 'affinity', npc: 'mira', amount: 2 },
      ]),
      N('m7', 'Мира', 'Ладно. У меня есть дело. В старом соборе живёт тот, кто ест людей. Не из наших. Дикий. Найди его — и, может, я начну тебе доверять.', undefined, [
        { kind: 'quest', id: 'q_ghoul_2', status: 'active', stage: 1 },
        { kind: 'message', from: 'Мира', text: 'Собор в юго-восточной части. Возьми с собой всё, что есть.' },
      ]),
    );
    return lines;
  }
  if (hasFlag(s, 'ghoulPath') && !s.ghoul.type) {
    lines.push(
      N('mk1', 'Мира', 'Ты ещё не выбрал, кем быть. Кагуне — это не игрушка. Каждый тип — своя жизнь.', 'mk2'),
      N('mk2', 'Мира', 'Укаку — скорость и крылья. Коукаку — щит и мощь. Ринкаку — щупальца и контроль. Бикаку — хвост и баланс. Выбирай.', 'mk3'),
      {
        id: 'mk3',
        text: 'Выбрать тип кагуне',
        choices: [
          { text: 'Укаку — крылья', next: 'mk4', effects: [{ kind: 'learnKagune', type: 'ukaku' }, { kind: 'affinity', npc: 'mira', amount: 8 }] },
          { text: 'Коукаку — щит', next: 'mk5', effects: [{ kind: 'learnKagune', type: 'koukaku' }, { kind: 'affinity', npc: 'mira', amount: 8 }] },
          { text: 'Ринкаку — щупальца', next: 'mk6', effects: [{ kind: 'learnKagune', type: 'rinkaku' }, { kind: 'affinity', npc: 'mira', amount: 8 }] },
          { text: 'Бикаку — хвост', next: 'mk7', effects: [{ kind: 'learnKagune', type: 'bikaku' }, { kind: 'affinity', npc: 'mira', amount: 8 }] },
        ],
      },
      N('mk4', 'Мира', 'Укаку. Хорошо. Лети тихо, бей быстро. И не забывай есть — крылья требуют много сил.', undefined, [{ kind: 'quest', id: 'q_ghoul_1', status: 'done', stage: 3 }, { kind: 'kaguneLevel' }]),
      N('mk5', 'Мира', 'Коукаку. Прочно. Медленно. Но если ты дойдёшь до врага — он уже не уйдёт.', undefined, [{ kind: 'quest', id: 'q_ghoul_1', status: 'done', stage: 3 }, { kind: 'kaguneLevel' }]),
      N('mk6', 'Мира', 'Ринкаку. Четыре щупальца — четыре способа выжить. Учится дольше всех, но и убивает красивее всех.', undefined, [{ kind: 'quest', id: 'q_ghoul_1', status: 'done', stage: 3 }, { kind: 'kaguneLevel' }]),
      N('mk7', 'Мира', 'Бикаку. Хвост — продолжение позвоночника. Держи его в узде, и он не подведёт.', undefined, [{ kind: 'quest', id: 'q_ghoul_1', status: 'done', stage: 3 }, { kind: 'kaguneLevel' }]),
    );
    return lines;
  }
  if (isGhoul(s)) {
    lines.push(N('mg', 'Мира', 'Сила растёт. Но помни: чем сильнее ты становишься, тем больше тебя хотят убить. И тем меньше тех, кто хочет просто поговорить.', undefined, [
      { kind: 'affinity', npc: 'mira', amount: 3 },
    ]));
  }
  lines.push(N('mend', 'Мира', 'Что-то ещё? Говори быстро, у меня мало терпения.', undefined));
  return lines;
}

// ---------------- SORA ----------------
function soraDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.sora?.met) {
    lines.push(
      N('so1', 'Сора', 'Ты пахнешь деньгами. Или неприятностями. В этом городе это одно и то же.', 'so2', [
        { kind: 'flag', key: 'metSora', value: true },
      ]),
      N('so2', 'Сора', 'Информация — мой товар. Хочешь знать, где прячутся гули? Кто в городе играет против всех? Что случилось с братом Юки? Плати.', 'so3'),
      {
        id: 'so3',
        text: 'Купить информацию?',
        choices: [
          { text: 'Где убежище гулей? (1500¥)', next: 'so4', cond: () => (s.player.money ?? 0) >= 1500, effects: [{ kind: 'money', amount: -1500 }, { kind: 'flag', key: 'knowHideout', value: true }] },
          { text: 'Что ты знаешь о Рэне? (1000¥)', next: 'so5', cond: () => (s.player.money ?? 0) >= 1000, effects: [{ kind: 'money', amount: -1000 }, { kind: 'flag', key: 'renHint', value: true }] },
          { text: 'Ничего. Пока.', next: 'so6' },
        ],
      },
      N('so4', 'Сора', 'Канализация. За старым складом есть лестница. Иди по трубам, пока не увидишь свет. Только не говори, что я тебя посылала.', undefined, [
        { kind: 'message', from: 'Сора', text: 'Канализация за складом. Свет в конце туннеля.' },
      ]),
      N('so5', 'Сора', 'Рен? Милый мальчик. Живёт в двух мирах сразу. Спроси его самого — если он тебе доверяет.', undefined, [
        { kind: 'quest', id: 'q_ren_secret', status: 'active', stage: 0 },
      ]),
      N('so6', 'Сора', 'Как хочешь. Информация не сгорает. Пока.', undefined),
    );
    return lines;
  }
  lines.push(N('soend', 'Сора', 'Что-то ещё? У меня нет бесплатных ответов.', undefined));
  return lines;
}

// ---------------- KAITO ----------------
function kaitoDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.kaito?.met) {
    lines.push(
      N('ka1', 'Кайто', 'Чего смотришь? У меня нет денег, если ты за этим.', 'ka2', [
        { kind: 'flag', key: 'metKaito', value: true },
      ]),
      N('ka2', 'Кайто', 'Ладно, ладно. Я знаю этот квартал лучше крыс. Хочешь что-то про склад — говори.', 'ka3'),
      {
        id: 'ka3',
        text: 'Спросить Кайто',
        choices: [
          { text: 'Что в старом соборе?', next: 'ka4', effects: [{ kind: 'affinity', npc: 'kaito', amount: 4 }] },
          { text: 'Где найти Рэна?', next: 'ka5', effects: [{ kind: 'affinity', npc: 'kaito', amount: 2 }] },
          { text: 'Почему ты здесь живёшь?', next: 'ka6', effects: [{ kind: 'affinity', npc: 'kaito', amount: 6 }] },
        ],
      },
      N('ka4', 'Кайто', 'Собор? Там темно даже днём. И оттуда пахнет кровью. Я туда не хожу, и тебе не советую.', undefined, [
        { kind: 'flag', key: 'knowCathedral', value: true },
      ]),
      N('ka5', 'Кайто', 'Рен? Студентик из дома напротив? Он иногда заходит к нам. Но я видел его ночью в переулке. С ним был кто-то ещё. Кто-то большой.', undefined, [
        { kind: 'flag', key: 'renNightHint', value: true },
        { kind: 'quest', id: 'q_ren_secret', status: 'active', stage: 0 },
      ]),
      N('ka6', 'Кайто', 'Потому что здесь никто не спрашивает, кто ты. В «Ханами» смотрят на одежду, в «Акарэн» — на кошелёк. А здесь — только на то,сможешь выжить.', undefined),
    );
    return lines;
  }
  lines.push(N('kaend', 'Кайто', 'Ещё вопросы? Тогда плати или работай на меня.', undefined));
  return lines;
}

// ---------------- REI ----------------
function reiDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.rei?.met) {
    lines.push(
      N('re1', 'Рэй', 'Ты не должен быть здесь. Это закрытая лаборатория.', 're2', [
        { kind: 'flag', key: 'metRei', value: true },
      ]),
      N('re2', 'Рэй', '...Хотя, может, это и к лучшему. Мне нужен кто-то, кто не боится задавать вопросы. Даже если ответы ему не понравятся.', 're3'),
      {
        id: 're3',
        text: 'Что ответить?',
        choices: [
          { text: 'Я не боюсь. Расскажите.', next: 're4', effects: [{ kind: 'affinity', npc: 'rei', amount: 8 }, { kind: 'trust', npc: 'rei', amount: 5 }] },
          { text: 'Я просто заблудился.', next: 're5', effects: [{ kind: 'affinity', npc: 'rei', amount: 1 }] },
        ],
      },
      N('re4', 'Рэй', 'Хорошо. Я изучаю RC-клетки. То, из чего сделаны гули. И то, что может сделать из человека нечто большее — или убить.', 're6', [
        { kind: 'flag', key: 'reiLab', value: true },
        { kind: 'item', id: 'key_card', count: 1 },
        { kind: 'quest', id: 'q_truth', status: 'active', stage: 1 },
      ]),
      N('re5', 'Рэй', 'Заблудился в лаборатории с картой доступа. Оригинально. Ладно, вот карта. И не рассказывай, что я её дала.', undefined, [
        { kind: 'item', id: 'key_card', count: 1 },
      ]),
      N('re6', 'Рэй', 'Если решишься на пробуждение — приходи ко мне. У меня есть то, что поможет. Но помни: обратной дороги не будет.', undefined, [
        { kind: 'message', from: 'Рэй', text: 'Карта доступа у тебя. Используй с умом.' },
      ]),
    );
    return lines;
  }
  if (hasFlag(s, 'ghoulPath') && !s.ghoul.type) {
    lines.push(N('reg', 'Рэй', 'Ты уже чувствуешь голод? Это нормально. RC-клетки перестраивают тело. Тебе нужен кагуне — и сдержанность.', undefined, [
      { kind: 'item', id: 'rc_cell', count: 1 },
    ]));
  }
  lines.push(N('reend', 'Рэй', 'Что-нибудь ещё? Я занята. И, пожалуйста, не трогай колбы.', undefined, [{ kind: 'openWork', job: 'lab' }]));
  return lines;
}

// ---------------- AOI ----------------
function aoiDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.aoi?.met) {
    lines.push(
      N('ao1', 'Аои', 'Привет! Ты новенький? Я Аои. Я знаю все городские легенды — хочешь расскажу про гулей?', 'ao2', [
        { kind: 'flag', key: 'metAoi', value: true },
        { kind: 'affinity', npc: 'aoi', amount: 5 },
      ]),
      N('ao2', 'Аои', 'Говорят, они выглядят как люди. Живут среди нас. Пьют кофе, ходят на работу. А потом... кто-то исчезает.', 'ao3'),
      {
        id: 'ao3',
        text: 'Что ответить?',
        choices: [
          { text: 'Верить в легенды — глупо.', next: 'ao4', effects: [{ kind: 'affinity', npc: 'aoi', amount: -3 }] },
          { text: 'А ты видела кого-нибудь?', next: 'ao5', effects: [{ kind: 'affinity', npc: 'aoi', amount: 6 }] },
        ],
      },
      N('ao4', 'Аои', 'Все так говорят. А потом пропадают.', undefined),
      N('ao5', 'Аои', 'Один раз. Ночью, в переулке за школой. Оно посмотрело на меня и улыбнулось. Я бежала до самого дома.', undefined, [
        { kind: 'flag', key: 'aoiSawGhoul', value: true },
        { kind: 'message', from: 'Аои', text: 'Я не выдумываю. Я правда видела.' },
      ]),
    );
    return lines;
  }
  lines.push(N('aoend', 'Аои', 'Если найдёшь что-то про гулей — расскажи мне? Только не смейся.', undefined, [{ kind: 'affinity', npc: 'aoi', amount: 2 }]));
  return lines;
}

// ---------------- DAICHI ----------------
function daichiDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.daichi?.met) {
    lines.push(
      N('da1', 'Дайчи', 'А, новый студент? Или просто заблудился? В обоих случаях — присаживайся. Я люблю рассказывать.', 'da2', [
        { kind: 'flag', key: 'metDaichi', value: true },
        { kind: 'affinity', npc: 'daichi', amount: 5 },
      ]),
      N('da2', 'Дайчи', 'Карасу-Сити старше, чем кажется. Под современными улицами — слои других эпох. И, если верить архивам, не все жители этих слоёв были людьми.', 'da3', [
        { kind: 'stat', key: 'intellect', amount: 2 },
        { kind: 'flag', key: 'historyLesson', value: true },
      ]),
      N('da3', 'Дайчи', 'Вот, держи. Старая фотография из архива. На ней — собор до пожара. Говорят, под ним есть ход в старые туннели.', undefined, [
        { kind: 'item', id: 'photo', count: 1 },
        { kind: 'message', from: 'Дайчи', text: 'Фотография из архива. Пригодится.' },
      ]),
    );
    return lines;
  }
  lines.push(N('daend', 'Дайчи', 'История — это не про прошлое. Это про то, что мы решаем помнить. Запомни это.', undefined, [
    { kind: 'stat', key: 'intellect', amount: 1 },
  ]));
  return lines;
}

// ---------------- NANA ----------------
function nanaDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.nana?.met) {
    lines.push(
      N('na1', 'Нана', 'О, новое лицо! Заходи, смотри. У нас как раз новая коллекция — «Ночной Карасу».', 'na2', [
        { kind: 'flag', key: 'metNana', value: true },
        { kind: 'affinity', npc: 'nana', amount: 5 },
      ]),
      N('na2', 'Нана', 'Кстати, если хочешь выглядеть как местный — не носи яркое днём и не носи тёмное ночью. Понял? Хорошо.', undefined, [
        { kind: 'openShop', shop: 'clothing' },
      ]),
    );
    return lines;
  }
  lines.push(N('naend', 'Нана', 'Что-нибудь примерить? Или просто поболтать?', undefined, [{ kind: 'openShop', shop: 'clothing' }]));
  return lines;
}

// ---------------- GOROU ----------------
function gorouDialog(s: GameState): Dialogue {
  const lines: Dialogue = [];
  if (!s.relations.gorou?.met) {
    lines.push(
      N('go1', 'Горо', 'Ты рано пришёл. Или поздно. В «Акарэн» время всегда идёт не так, как снаружи.', 'go2', [
        { kind: 'flag', key: 'metGorou', value: true },
      ]),
      N('go2', 'Горо', 'Я не люблю гостей. Но Хидео говорил о тебе. Он редко ошибается в людях.', 'go3'),
      {
        id: 'go3',
        text: 'Горо ждёт.',
        choices: [
          { text: 'Ты гул.', next: 'go4', effects: [{ kind: 'affinity', npc: 'gorou', amount: 5 }, { kind: 'flag', key: 'gorouKnows', value: true }] },
          { text: 'Что здесь происходит?', next: 'go5', effects: [{ kind: 'affinity', npc: 'gorou', amount: 2 }] },
        ],
      },
      N('go4', 'Горо', 'Да. И я не ем людей уже двадцать лет. Хидео поставляет мне RC-клетки. Мы... договорились. Это редкость.', 'go6', [
        { kind: 'trust', npc: 'gorou', amount: 10 },
        { kind: 'flag', key: 'peaceHint', value: true },
      ]),
      N('go5', 'Горо', 'Ночной квартал живёт по своим законам. Люди приходят сюда за забвением. Гули — за едой. Я — за тишиной.', 'go6'),
      N('go6', 'Горо', 'Если хочешь изменить этот город — начни с малого. Один человек, который не стал убивать. Иногда этого достаточно.', undefined, [
        { kind: 'message', from: 'Горо', text: 'Возвращайся. Здесь всегда нальют.' },
      ]),
    );
    return lines;
  }
  lines.push(N('goend', 'Горо', 'Клуб открыт всю ночь. Проблемы — тоже.', undefined));
  return lines;
}

export function npcDialogue(id: string, s: GameState): Dialogue | null {
  switch (id) {
    case 'yuki':
      return yukiDialog(s);
    case 'ren':
      return renDialog(s);
    case 'hideo':
      return hideoDialog(s);
    case 'kaede':
      return kaedeDialog(s);
    case 'mira':
      return miraDialog(s);
    case 'sora':
      return soraDialog(s);
    case 'kaito':
      return kaitoDialog(s);
    case 'rei':
      return reiDialog(s);
    case 'aoi':
      return aoiDialog(s);
    case 'daichi':
      return daichiDialog(s);
    case 'nana':
      return nanaDialog(s);
    case 'gorou':
      return gorouDialog(s);
    default:
      return null;
  }
}

// ---------------- STORY EVENTS ----------------
export function storyDialogue(id: string, s: GameState): Dialogue | null {
  switch (id) {
    case 'ev_alley':
      return [
        N('a1', 'Голос в переулке', 'Помогите... пожалуйста...', 'a2'),
        {
          id: 'a2',
          text: 'В темноте кто-то борется. Из переулка пахнет кровью.',
          choices: [
            {
              text: 'Войти в переулок и помочь.',
              next: 'a3',
              effects: [
                { kind: 'flag', key: 'helpedStranger', value: true },
                { kind: 'flag', key: 'sawAlley', value: true },
                { kind: 'stat', key: 'combat', amount: 1 },
                { kind: 'affinity', npc: 'ren', amount: 5 },
              ],
            },
            { text: 'Пройти мимо. Это не твоё дело.', next: 'a4', effects: [{ kind: 'flag', key: 'ignoredStranger', value: true }, { kind: 'stat', key: 'stress', amount: 8 }] },
          ],
        },
        N('a3', 'Незнакомец', 'Ты... не боишься? Странно. Все боятся. Возьми. Это может спасти тебе жизнь.', 'a5', [
          { kind: 'item', id: 'rc_cell', count: 1 },
          { kind: 'flag', key: 'metDyingGhoul', value: true },
          { kind: 'quest', id: 'q_shadows', status: 'done', stage: 2 },
        ]),
        N('a4', 'Ты', 'Ты идёшь дальше. Крик затихает за спиной. В груди остаётся холодный ком.', undefined, [
          { kind: 'flag', key: 'sawAlley', value: true },
          { kind: 'quest', id: 'q_shadows', status: 'done', stage: 2 },
        ]),
        N('a5', 'Незнакомец', 'Меня зовут Рен. Запомни это имя. И... не говори никому, что видел меня здесь.', undefined, [
          { kind: 'flag', key: 'renAlley', value: true },
          { kind: 'message', from: 'Неизвестный', text: 'Ты помог мне. Я этого не забуду.' },
        ]),
      ];
    case 'ev_warehouse':
      return [
        N('w1', 'Ты', 'Пахнет сыростью и железом. В углу — старый стол, на нём дневник.', 'w2', [
          { kind: 'flag', key: 'sawWarehouse', value: true },
        ]),
        N('w2', 'Ты', '«...опыт №14. RC-клетки прижились. Субъект проявляет агрессию. Профессор доволен. Я — нет.»', 'w3'),
        {
          id: 'w3',
          text: 'Рядом с дневником — контейнер с RC-клетками.',
          choices: [
            { text: 'Взять контейнер.', next: 'w4', effects: [{ kind: 'item', id: 'rc_cell', count: 2 }, { kind: 'flag', key: 'tookCells', value: true }] },
            { text: 'Оставить. Это не моё.', next: 'w5' },
          ],
        },
        N('w4', 'Ты', 'Клетки тёплые. Как будто живые. Ты прячешь контейнер под куртку.', 'w6'),
        N('w5', 'Ты', 'Ты закрываешь дневник и уходишь. Но слова из него остаются в голове.', 'w6'),
        N('w6', 'Ты', 'За дверью — шаги. Кто-то шёл по складу. Нужно уходить.', undefined, [
          { kind: 'quest', id: 'q_truth', status: 'active', stage: 0 },
          { kind: 'flag', key: 'truthAvailable', value: true },
          { kind: 'message', from: 'Каэдэ', text: 'Ты что-то нашёл? Приходи в участок.' },
        ]),
      ];
    case 'ev_truth':
      return [
        N('t1', 'Голос', 'Ты уже знаешь, что город не принадлежит людям. И не принадлежит гулям. Он принадлежит тем, кто готов за него бороться.', 't2'),
        N('t2', 'Голос', 'Но сначала выбери, кем ты будешь бороться. Человеком — с его хитростью и упрямством. Или гулем — с его силой и голодом.', 't3'),
        {
          id: 't3',
          text: 'Сделать выбор',
          choices: [
            {
              text: 'Остаться человеком.',
              next: 't4',
              effects: [
                { kind: 'flag', key: 'humanPath', value: true },
                { kind: 'flag', key: 'pathChosen', value: true },
                { kind: 'quest', id: 'q_human_1', status: 'active', stage: 1 },
                { kind: 'stat', key: 'intellect', amount: 2 },
                { kind: 'stat', key: 'charisma', amount: 2 },
              ],
            },
            {
              text: 'Стать гулем.',
              next: 't5',
              effects: [
                { kind: 'flag', key: 'ghoulPath', value: true },
                { kind: 'flag', key: 'pathChosen', value: true },
                { kind: 'quest', id: 'q_ghoul_1', status: 'active', stage: 1 },
                { kind: 'stat', key: 'ghoulPower', amount: 2 },
                { kind: 'message', from: 'Неизвестный', text: 'Теперь ты слышишь город иначе. Голод — твоя вторая кожа.' },
              ],
            },
            {
              text: 'Я не выбираю. Я найду третий путь.',
              next: 't6',
              cond: () => aff(s, 'hideo') > 35 || aff(s, 'yuki') > 45,
              effects: [
                { kind: 'flag', key: 'peacePath', value: true },
                { kind: 'flag', key: 'pathChosen', value: true },
                { kind: 'quest', id: 'q_peace', status: 'active', stage: 1 },
                { kind: 'flag', key: 'ghoulPath', value: true },
                { kind: 'flag', key: 'pathChosen', value: true },
                { kind: 'stat', key: 'charisma', amount: 3 },
              ],
            },
          ],
        },
        N('t4', 'Голос', 'Человек. Хорошо. Тогда помни: твоя сила — в выборе. Каждый раз, когда ты можешь ударить, но не бьёшь, ты становишься сильнее.', undefined, [
          { kind: 'chapter', n: 4 },
        ]),
        N('t5', 'Голос', 'Гул. Сила уже в тебе. Теперь научись её носить.', undefined, [
          { kind: 'chapter', n: 4 },
        ]),
        N('t6', 'Голос', 'Третий путь. Самый трудный. Хидео будет ждать тебя.', undefined, [
          { kind: 'chapter', n: 4 },
        ]),
      ];
    case 'ev_boss_intro':
      return [
        N('b1', 'Пожиратель', 'Ты пришёл. Я слышал, как ты шёл. Весь город слышал.', 'b2', [
          { kind: 'flag', key: 'bossMet', value: true },
        ]),
        N('b2', 'Пожиратель', 'Люди называют меня чудовищем. Гули — конкурентом. А я просто голоден. Так же, как ты.', 'b3'),
        {
          id: 'b3',
          text: 'Пожиратель поднимается во весь рост.',
          choices: [
            { text: 'Я не такой, как ты.', next: 'b4', effects: [{ kind: 'boss', map: 'ruins', x: 15, y: 10 }] },
            { text: 'Тогда попробуй взять меня.', next: 'b5', effects: [{ kind: 'boss', map: 'ruins', x: 15, y: 10 }] },
          ],
        },
        N('b4', 'Пожиратель', 'Все так говорят. До первого голода.', undefined),
        N('b5', 'Пожиратель', 'Смело. Посмотрим, надолго ли хватит.', undefined),
      ];
    case 'ev_raid':
      return [
        N('ra1', 'Каэдэ', 'Мы нашли вход. За этой дверью — гули. Может быть, невиновные. Может быть, нет.', 'ra2'),
        N('ra2', 'Каэдэ', 'Приказ ясен: зачистить. Но я хочу услышать тебя. Ты видел их глаза. Ты знаешь, что они не просто звери.', 'ra3'),
        {
          id: 'ra3',
          text: 'Что делать?',
          choices: [
            { text: 'Мы не убиваем тех, кто не нападает.', next: 'ra4', effects: [{ kind: 'flag', key: 'sparedGhouls', value: true }, { kind: 'trust', npc: 'kaede', amount: 10 }, { kind: 'stat', key: 'repGhoul', amount: 5 }] },
            { text: 'Приказ есть приказ. Зачистить.', next: 'ra5', effects: [{ kind: 'flag', key: 'killedGhouls', value: true }, { kind: 'stat', key: 'repCCG', amount: 15 }, { kind: 'stat', key: 'stress', amount: 15 }] },
            { text: 'Дай мне поговорить с ними.', next: 'ra6', effects: [{ kind: 'flag', key: 'negotiatedGhouls', value: true }, { kind: 'trust', npc: 'kaede', amount: 5 }] },
          ],
        },
        N('ra4', 'Каэдэ', 'Хорошо. Я нарушу приказ. Если ты ошибаешься — мы оба ответим.', undefined, [
          { kind: 'quest', id: 'q_human_3', status: 'done', stage: 2 },
          { kind: 'flag', key: 'ghoulAlliance', value: true },
        ]),
        N('ra5', 'Каэдэ', 'Да. Так проще. Так всегда проще.', undefined, [
          { kind: 'quest', id: 'q_human_3', status: 'done', stage: 1 },
          { kind: 'flag', key: 'massacre', value: true },
        ]),
        N('ra6', 'Каэдэ', 'У тебя пять минут. Если не выйдет — дверь откроем мы.', undefined, [
          { kind: 'quest', id: 'q_human_3', status: 'done', stage: 3 },
          { kind: 'flag', key: 'negotiatedGhouls', value: true },
        ]),
      ];
    case 'ev_finale':
      return [
        N('f1', 'Хидео', 'Заканчивается не война. Заканчивается человек, который её начал. Ты понял это?', 'f2'),
        N('f2', 'Хидео', 'Город не станет другим за одну ночь. Но сегодня он стал чуть менее одиноким. Это уже немало.', 'f3'),
        {
          id: 'f3',
          text: 'Хидео протягивает чашку кофе.',
          choices: [{ text: 'Спасибо, Хидео.', next: 'f4' }],
        },
        N('f4', 'Хидео', 'Иди. Тебя ждут. И... не забывай есть. Обе части себя.', undefined, [
          { kind: 'flag', key: 'finaleDone', value: true },
        ]),
      ];
    case 'ev_secret':
      return [
        N('s1', 'Архив', 'Папка без номера. Внутри — фотографии людей и гулей, стоящих рядом. На обороте — одна фраза: «Они не враги. Они просто боятся».', 's2', [
          { kind: 'flag', key: 'secretFound', value: true },
        ]),
        N('s2', 'Архив', 'Ты закрываешь папку. Теперь ты знаешь, что город хранил эту тайну дольше, чем живёт.', undefined, [
          { kind: 'stat', key: 'observation', amount: 3 },
        ]),
      ];
    default:
      return null;
  }
}

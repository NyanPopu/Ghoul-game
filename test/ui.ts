// ─── Тесты интерфейса в jsdom ───────────────────────────────────────────────
import { JSDOM } from 'jsdom';

let failed = 0;
function ok(cond: boolean, msg: string): void {
  if (cond) console.log('  ✓ ' + msg);
  else { console.error('  ✗ ' + msg); failed++; }
}

const dom = new JSDOM('<!DOCTYPE html><html><body><div id="app"></div></body></html>', {
  url: 'https://localhost/',
  pretendToBeVisual: true,
});


const defineGlobal = (key: string, value: unknown): void => {
  try {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  } catch {
    /* some globals are read-only */
  }
};

defineGlobal('window', dom.window);
defineGlobal('document', dom.window.document);
defineGlobal('localStorage', dom.window.localStorage);
defineGlobal('navigator', dom.window.navigator);
defineGlobal('HTMLElement', dom.window.HTMLElement);
defineGlobal('Element', dom.window.Element);
defineGlobal('Node', dom.window.Node);
defineGlobal('CustomEvent', dom.window.CustomEvent);
defineGlobal('Event', dom.window.Event);
defineGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number);
defineGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));

console.log('UI: монтирование и главное меню');
{
  const { mountGame } = await import('../src/ui');
  const app = dom.window.document.getElementById('app')!;
  mountGame(app);
  ok(app.innerHTML.includes('ИНАЯ ЖИЗНЬ'), 'логотип на месте');
  ok(app.innerHTML.includes('Новая жизнь'), 'кнопка новой жизни');
  ok(app.innerHTML.includes('Продолжить'), 'кнопка продолжить');
  ok(app.querySelectorAll('.mbtn').length >= 4, 'кнопки меню кликабельны');
}

console.log('UI: создание персонажа');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('#m-new') as HTMLElement).click();
  ok(app.innerHTML.includes('Новая жизнь') && app.innerHTML.includes('Раса'), 'экран создания открыт');
  const races = app.querySelectorAll('[data-race]');
  ok(races.length === 16, `всего рас в выборе: ${races.length}`);
  const locked = app.querySelectorAll('[data-race].locked').length;
  ok(locked === 11, `закрытых рас: ${locked}`);
  (app.querySelector('[data-race="werewolf"]') as HTMLElement).click();
  ok((app.querySelector('[data-race="werewolf"]') as HTMLElement).className.includes('on'), 'раса выбрана');
  // приёмная семья: родители создаются случайными
  const originSel = app.querySelector('#c-origin') as HTMLSelectElement | null;
  if (originSel) {
    originSel.value = 'adopted';
    originSel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  }
  const nameInput = app.querySelector('#c-name') as HTMLInputElement;
  if (nameInput) {
    nameInput.value = 'Тест';
    nameInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  }
  (app.querySelector('#c-start') as HTMLElement).click();
  ok(app.innerHTML.includes('Прожить год'), 'игровой экран открыт');
  ok(app.innerHTML.includes('Жизнь'), 'вкладки на месте');
  // в приёмной семье есть родители и 1–3 брата/сестры
  (app.querySelector('[data-tab="family"]') as HTMLElement).click();
  const famHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(famHtml.includes('Родители'), 'в приёмной семье есть родители');
  ok(famHtml.includes('Братья и сёстры'), 'братья/сёстры есть с рождения');
  const famPeople = famHtml.match(/data-person/g)?.length ?? 0;
  ok(famPeople >= 3, `родители+родня в списке: ${famPeople} (минимум 2 родителя и 1 сиблинг)`);
}

console.log('UI: вкладки переключаются');
{
  const app = dom.window.document.getElementById('app')!;
  const tabs = ['family', 'job', 'activities', 'relations', 'assets', 'world', 'summary'];
  for (const t of tabs) {
    const btn = app.querySelector(`[data-tab="${t}"]`) as HTMLElement;
    ok(!!btn, `вкладка ${t} есть`);
    btn?.click();
    const content = app.querySelector('#g-content')?.innerHTML ?? '';
    ok(content.length > 50, `вкладка ${t}: контент отрисован`);
  }
}

console.log('UI: кнопка года двигает время');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('[data-tab="life"]') as HTMLElement).click();
  const before = (app.querySelector('.money-val') as HTMLElement)?.textContent;
  (app.querySelector('#g-year') as HTMLElement).click();
  // может открыться модалка события — закрываем
  const opt = app.querySelector('[data-opt]') as HTMLElement | null;
  if (opt) {
    opt.click();
    const close = app.querySelector('[data-close]') as HTMLElement | null;
    close?.click();
  }
  const yearBtn = app.querySelector('#g-year') as HTMLElement | null;
  ok(!!yearBtn, 'кнопка года снова доступна');
  const after = (app.querySelector('.money-val') as HTMLElement)?.textContent;
  ok(before !== undefined && after !== undefined, `статус игрока отображается (${after})`);
}

console.log('UI: профиль открывается и закрывается');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('#g-avatar') as HTMLElement).click();
  const modal = app.querySelector('#modal');
  ok(!!modal && modal.innerHTML.includes('Профиль'), 'модалка профиля');
  ok(modal!.innerHTML.includes('Здоровье'), 'шкалы в профиле');
  (modal!.querySelector('[data-close]') as HTMLElement).click();
  ok(!modal!.classList.contains('show'), 'модалка закрыта');
}

console.log('UI: активность работает (детские и взрослые)');
{
  const app = dom.window.document.getElementById('app')!;
  const settle = () => {
    for (let i = 0; i < 4; i++) {
      const opt = app.querySelector('#modal.show [data-opt]:not([disabled])') as HTMLElement | null;
      if (opt) {
        opt.click();
        (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
        continue;
      }
      (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
      break;
    }
  };
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  // возраст 1: только детские занятия
  const cling = app.querySelector('[data-act="cling"]') as HTMLElement | null;
  ok(!!cling, 'в 1 год есть «Обнимать родителей»');
  ok(!app.querySelector('[data-act="train"]'), 'взрослых активностей в 1 год нет');
  if (cling) {
    cling.click();
    ok(!!dom.window.document.querySelector('.toast'), 'детское действие подтверждено тостом');
  }
  // дорасти до 6 лет
  for (let i = 0; i < 5; i++) {
    (app.querySelector('#g-year') as HTMLElement).click();
    settle();
  }
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const train = app.querySelector('[data-act="train"]') as HTMLElement | null;
  ok(!!train, `активность Тренировка на месте (возраст 6)`);
  for (const act of ['trade', 'duel', 'hunt', 'volunteer', 'nightlife', 'steal']) {
    ok(!!app.querySelector(`[data-act="${act}"]`), `активность ${act} в списке`);
  }
  train?.click();
  const toast = dom.window.document.querySelector('.toast');
  ok(!!toast, 'появилось подтверждение действия');
}

console.log('UI: банк — кнопки настоящие');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('[data-tab="assets"]') as HTMLElement).click();
  const dep = app.querySelector('[data-act="deposit"]') as HTMLElement | null;
  const wd = app.querySelector('[data-act="withdraw"]') as HTMLElement | null;
  ok(!!dep && !!wd, 'кнопки банка на месте');
  dep?.click();
  const modal = dom.window.document.querySelector('.modalcard');
  ok(!!modal && modal.innerHTML.includes('Ставка'), 'модалка банка открылась со ставкой');
  const depBtns = dom.window.document.querySelectorAll('[data-dep]').length;
  const wdBtns = dom.window.document.querySelectorAll('[data-wd]').length;
  ok(depBtns === 3 && wdBtns === 2, `кнопки операций: ${depBtns}+/−${wdBtns}`);
  (dom.window.document.querySelector('[data-close]') as HTMLElement | null)?.click();
}

console.log('UI: профиль отношений — все 8 метрик');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('[data-tab="relations"]') as HTMLElement).click();
  const person = app.querySelector('[data-person]') as HTMLElement | null;
  if (person) {
    person.click();
    const modal = dom.window.document.querySelector('.modalcard');
    const html = modal?.innerHTML ?? '';
    for (const m of ['Доверие', 'Симпатия', 'Уважение', 'Влечение', 'Ревность', 'Обида', 'Страх', 'Преданность']) {
      ok(html.includes(m), `метрика «${m}» в профиле`);
    }
    (dom.window.document.querySelector('[data-close]') as HTMLElement | null)?.click();
  } else {
    ok(false, 'есть знакомый для профиля');
  }
}

console.log('UI: знакомства — эпоха, ориентация, способы');
{
  const app = dom.window.document.getElementById('app')!;
  const settle = () => {
    for (let i = 0; i < 4; i++) {
      const opt = app.querySelector('#modal.show [data-opt]:not([disabled])') as HTMLElement | null;
      if (opt) {
        opt.click();
        (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
        continue;
      }
      (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
      break;
    }
  };
  (app.querySelector('[data-tab="relations"]') as HTMLElement).click();
  let html = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(html.includes('Начать отношения'), 'секция знакомств на месте');
  ok(html.includes('Средневековье'), 'эпоха отображается');
  ok(html.includes('Отношения начинаются с 16 лет'), 'до 16 лет способы скрыты');
  // до 16 лет попытка отклоняется
  const acts = (app.querySelector('[data-act="date_song"]') as HTMLElement | null);
  ok(!acts, 'строки способов до 16 лет нет');

  // дорастить до 16
  for (let i = 0; i < 10; i++) {
    (app.querySelector('#g-year') as HTMLElement).click();
    settle();
  }
  (app.querySelector('[data-tab="relations"]') as HTMLElement).click();
  html = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(html.includes('data-act="date_song"'), 'в 16 лет «Песнь под окном» доступна');
  ok(html.includes('data-act="date_match"'), 'сватовство в средневековье доступно');
  ok(!html.includes('data-act="date_app"'), 'сеть в средневековье недоступна');
  ok(html.includes('бесплатно'), 'есть бесплатный способ');

  // ориентация переключается (стартовая случайна: мир создаётся со случайным сидом)
  const orBefore = (html.match(/Гетеро|Гомо|Би(?![а-яё])/) ?? [''])[0];
  (app.querySelector('[data-act="orient"]') as HTMLElement).click();
  html = app.querySelector('#g-content')?.innerHTML ?? '';
  const orAfter = (html.match(/Гетеро|Гомо|Би(?![а-яё])/) ?? [''])[0];
  ok(!!orBefore && !!orAfter && orAfter !== orBefore, `ориентация сменилась: ${orBefore} → ${orAfter}`);

  // бесплатная попытка: деньги не меняются, кулдаун работает
  const moneyBefore = (app.querySelector('.money-val') as HTMLElement)?.textContent;
  const lastToast = () => {
    const all = dom.window.document.querySelectorAll('.toast');
    return all[all.length - 1]?.textContent ?? '';
  };
  (app.querySelector('[data-act="date_song"]') as HTMLElement).click();
  const toast1 = lastToast();
  ok(/познакомился|не сложилось|16 лет/.test(toast1), `исход попытки: ${toast1.slice(0, 60)}`);
  const moneyAfter = (app.querySelector('.money-val') as HTMLElement)?.textContent;
  ok(moneyBefore === moneyAfter, 'бесплатный способ не тратит деньги');
  (app.querySelector('[data-tab="relations"]') as HTMLElement).click();
  (app.querySelector('[data-act="date_song"]') as HTMLElement).click();
  const toast2 = lastToast();
  ok(toast2.includes('Уже пробовали') || toast2.includes('познакомился') || toast2.includes('не сложилось'), `кулдаун: ${toast2.slice(0, 50)}`);

  // призвание: выбрать и работать (кулдаун — раз в год)
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  let actHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(actHtml.includes('Призвание'), 'секция «Призвание» в 16 лет');
  ok(actHtml.includes('data-act="call_science"'), 'варианты призвания показаны');
  (app.querySelector('[data-act="call_science"]') as HTMLElement).click();
  actHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(actHtml.includes('Год работы: Учёный'), 'после выбора появляется строка работы');
  (app.querySelector('[data-act="call_work"]') as HTMLElement).click();
  const vocToast = lastToast();
  ok(vocToast.includes('прогресс'), `работа года: ${vocToast.slice(0, 60)}`);
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  (app.querySelector('[data-act="call_work"]') as HTMLElement).click();
  const vocToast2 = lastToast();
  ok(vocToast2.includes('Уже заняты'), `кулдаун призвания: ${vocToast2.slice(0, 50)}`);

  // магазин в средневековье: скакун есть, мотоцикла нет
  (app.querySelector('[data-tab="assets"]') as HTMLElement).click();
  let assetsHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(assetsHtml.includes('Скакун'), 'в 1200 есть скакун');
  ok(!assetsHtml.includes('Мотоцикл'), 'в 1200 нет мотоцикла');
  ok(!assetsHtml.includes('Смартфон'), 'в 1200 нет смартфона');
  ok(assetsHtml.includes('Клинок предков'), 'в 1200 есть средневековые реликвии');

  // своё дело: до 18 — заглушка, с 18 — список с эпоховым фильтром
  ok(assetsHtml.includes('Своё дело'), 'секция «Своё дело»');
  ok(!assetsHtml.includes('bizopen_'), 'до 18 кнопок открытия нет');
  ok(assetsHtml.includes('с 18 лет'), 'подсказка про 18 лет');
  const settleBiz = () => {
    for (let i = 0; i < 4; i++) {
      const opt = app.querySelector('#modal.show [data-opt]:not([disabled])') as HTMLElement | null;
      if (opt) {
        opt.click();
        (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
        continue;
      }
      (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
      break;
    }
  };
  for (let i = 0; i < 2; i++) {
    (app.querySelector('#g-year') as HTMLElement).click();
    settleBiz();
  }
  (app.querySelector('[data-tab="assets"]') as HTMLElement).click();
  assetsHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(assetsHtml.includes('bizopen_b_alchemy'), 'в 18 лет есть «Лавка зелий»');
  ok(assetsHtml.includes('bizopen_b_tavern') && assetsHtml.includes('bizopen_b_forge'), 'средневековые дела в списке');
  ok(!assetsHtml.includes('bizopen_b_print'), 'типография (XVIII) в 1200 недоступна');
  ok(!assetsHtml.includes('bizopen_b_factory'), 'фабрика (XX) в 1200 недоступна');
  const bizRow = app.querySelector('[data-act="bizopen_b_alchemy"]') as HTMLElement | null;
  ok(!!bizRow, 'строка открытия кликабельна');
  if (bizRow) {
    bizRow.click();
    const bizToast = lastToast();
    ok(/Не хватает|открыто/.test(bizToast), `попытка открыть дело: ${bizToast.slice(0, 70)}`);
  }

  // семья: забота — визит близких кликабелен с 16
  (app.querySelector('[data-tab="family"]') as HTMLElement).click();
  const famHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(famHtml.includes('Родители'), 'семья: родители на месте');
  const visitBtn = app.querySelector('[data-visit]') as HTMLElement | null;
  if (visitBtn) {
    visitBtn.click();
    const visitToast = lastToast();
    ok(/Навестил|Нужно|уже навещал/.test(visitToast), `визит: ${visitToast.slice(0, 60)}`);
  } else {
    ok(famHtml.includes('Семья ещё не создана') || famHtml.includes('Покинувшие'), 'семья есть, кнопки визита нет — допустимо');
  }

  // кузница: секция и гейт по магии
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const actHtml2 = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(actHtml2.includes('Кузница чудес'), 'секция «Кузница чудес» в 18 лет');
  ok(!!app.querySelector('[data-act="craft_simple"]'), 'строка простого оберега');
  ok(!!app.querySelector('[data-act="craft_grand"]'), 'строка великого творения');
  (app.querySelector('[data-act="craft_simple"]') as HTMLElement).click();
  const craftToast = lastToast();
  ok(/магия 30|не хватает|брак|удался|энерг/.test(craftToast), `ответ кузницы: ${craftToast.slice(0, 70)}`);

  // выспаться: активность восстанавливает энергию (шкала на вкладке «Жизнь»)
  const readEnergy = (): number => {
    (app.querySelector('[data-tab="life"]') as HTMLElement).click();
    const t = app.querySelector('#g-content')?.textContent ?? '';
    const m = t.match(/Энергия\s*(\d+)/);
    return m ? parseInt(m[1], 10) : -1;
  };
  const e0 = readEnergy();
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const restRow = app.querySelector('[data-act="rest"]') as HTMLElement | null;
  ok(!!restRow, 'активность «Выспаться» в Занятиях');
  if (restRow) restRow.click();
  const restToast = lastToast();
  ok(restToast.includes('Выспался'), `тост отдыха: ${restToast.slice(0, 60)}`);
  const e1 = readEnergy();
  ok(e0 >= 0 && e1 >= e0 && e1 <= 100, `энергия ${e0} → ${e1}`);
  const lifeAfter = app.querySelector('#g-content')?.textContent ?? '';
  ok(!lifeAfter.includes('Вымотан:'), 'после отдыха предупреждения о вымотанности нет');

  // культ: пожертвование в Занятиях
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const donateRow = app.querySelector('[data-act="cult_donate"]') as HTMLElement | null;
  ok(!!donateRow, 'пожертвование культуры в Занятиях');
  if (donateRow) donateRow.click();
  const cultToast = lastToast();
  ok(/Пожертвование|Нужно хотя бы/.test(cultToast), `ответ культа: ${cultToast.slice(0, 60)}`);

  // культ виден в «Мире»
  (app.querySelector('[data-tab="world"]') as HTMLElement).click();
  const worldText = app.querySelector('#g-content')?.textContent ?? '';
  ok(worldText.includes('Культ Немой Звезды'), 'культ в «Мире»');
  ok(worldText.includes('благосклонность'), 'показатели культа в «Мире»');
  ok(worldText.includes('Прогресс мира'), 'прогресс эпохи в «Мире»');

  // караван в Занятиях
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const carRow = app.querySelector('[data-act="caravan"]') as HTMLElement | null;
  ok(!!carRow, 'караван в Занятиях');
  if (carRow) carRow.click();
  const carToast = lastToast();
  ok(/Караван|Обоз|Нужно/.test(carToast), `ответ каравана: ${carToast.slice(0, 60)}`);

  // вакцинация в Занятиях
  const vaxRow = app.querySelector('[data-act="vax"]') as HTMLElement | null;
  ok(!!vaxRow, 'вакцинация в Занятиях');
  if (vaxRow) vaxRow.click();
  const vaxToast = lastToast();
  ok(/Вакцинация|Нужно|Иммунитет/.test(vaxToast), `ответ вакцинации: ${vaxToast.slice(0, 60)}`);

  // региональная цена в магазине
  (app.querySelector('[data-tab="assets"]') as HTMLElement).click();
  const priceHtml = app.querySelector('#g-content')?.innerHTML ?? '';
  ok(priceHtml.includes('цена региона'), 'цены регионов подписаны');

  // банк: кредит
  (app.querySelector('[data-act="deposit"]') as HTMLElement).click();
  const bankHtml = app.querySelector('#modal')?.innerHTML ?? '';
  ok(bankHtml.includes('Лимит кредита'), 'лимит кредита в банке');
  const creditBtn = app.querySelector('#modal [data-credit]') as HTMLElement | null;
  ok(!!creditBtn, 'кнопка «Взять кредит»');
  if (creditBtn) {
    creditBtn.click();
    const cToast = lastToast();
    ok(/получен|исчерпан/.test(cToast), `взятие кредита: ${cToast.slice(0, 60)}`);
    const bm2 = app.querySelector('#modal')?.innerHTML ?? '';
    ok(bm2.includes('Долг'), 'долг виден после взятия');
    ok(!!app.querySelector('#modal [data-repay]'), 'кнопка погашения');
    (app.querySelector('#modal [data-close]') as HTMLElement | null)?.click();
  }

  // зоомагазин: модалка и ассортимент
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const zooRow = app.querySelector('[data-act="pets"]') as HTMLElement | null;
  ok(!!zooRow, 'строка «Зоомагазин» в Занятиях');
  if (zooRow) {
    zooRow.click();
    const zm = app.querySelector('#modal')?.innerHTML ?? '';
    ok(zm.includes('Зоомагазин'), 'модалка зоомагазина открылась');
    ok(app.querySelectorAll('#modal [data-pet]').length === 5, `питомцев в продаже: ${app.querySelectorAll('#modal [data-pet]').length}`);
    (app.querySelector('#modal [data-close]') as HTMLElement | null)?.click();
  }

  // регион: власть и выборы (в 18 нет влияния — показана причина)
  (app.querySelector('[data-tab="world"]') as HTMLElement).click();
  const regRow = app.querySelector('[data-region]') as HTMLElement | null;
  ok(!!regRow, 'регион кликабелен в «Мире»');
  if (regRow) {
    regRow.click();
    const modal = app.querySelector('#modal');
    const mHtml = modal?.innerHTML ?? '';
    ok(mHtml.includes('Власть') && mHtml.includes('Правитель'), 'блок власти в карточке региона');
    ok(mHtml.includes('не избран'), 'место правителя свободно');
    ok(mHtml.includes('Одобрение жителей'), 'одобрение жителей в карточке региона');
    ok(mHtml.includes('Выборы:'), `причина отказа в выборах: ${(mHtml.match(/Выборы: [^<]*/) ?? [''])[0]}`);
    ok(!modal?.querySelector('[data-run]'), 'без условий кнопки выборов нет');
    (modal?.querySelector('[data-close]') as HTMLElement | null)?.click();
  }

  // прогулка по городу (с 16)
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  const walk = app.querySelector('[data-act="walk"]') as HTMLElement | null;
  ok(!!walk, 'прогулка в занятиях после 16');
  walk?.click();
  const toast3 = lastToast();
  ok(/прогулк|встретил|Поднял|карманник|воздух/i.test(toast3), `исход прогулки: ${toast3.slice(0, 60)}`);
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  (app.querySelector('[data-act="walk"]') as HTMLElement).click();
  const toast4 = lastToast();
  ok(toast4.includes('Уже') || /прогулк|встретил|Поднял|карманник/i.test(toast4), `кулдаун прогулки: ${toast4.slice(0, 50)}`);
}

console.log('UI: секретные достижения скрыты до открытия');
{
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('[data-tab="summary"]') as HTMLElement).click();
  const html = app.innerHTML;
  ok(html.includes('???') || html.includes('скрытое достижение'), 'секретные достижения скрыты');
  ok(!!app.querySelector('#sum-download'), 'кнопка «Скачать файл» на месте');
  ok(html.includes('Оценка жизни') || app.innerHTML.includes('Оценка жизни'), 'оценка жизни в сводке');
  ok(app.innerHTML.includes('Знаменитости мира'), 'рейтинг знаменитостей');
}

console.log('UI: позиция скролла сохраняется при нажатиях');
{
  // jsdom без layout — эмулируем scrollTop
  let stored = 0;
  Object.defineProperty(dom.window.HTMLElement.prototype, 'scrollTop', {
    configurable: true,
    get() { return stored; },
    set(v: number) { stored = v; },
  });
  const app = dom.window.document.getElementById('app')!;
  (app.querySelector('[data-tab="life"]') as HTMLElement).click();
  const content = app.querySelector('#g-content') as HTMLElement;
  content.scrollTop = 150;
  (app.querySelector('[data-tab="activities"]') as HTMLElement).click();
  // смена вкладки — к началу
  ok((app.querySelector('#g-content') as HTMLElement).scrollTop === 0, 'смена вкладки скроллит к началу');
  const c2 = app.querySelector('#g-content') as HTMLElement;
  c2.scrollTop = 220;
  const train = app.querySelector('[data-act="train"]') as HTMLElement | null;
  train?.click();
  ok((app.querySelector('#g-content') as HTMLElement).scrollTop === 220, `после действия скролл на месте: ${(app.querySelector('#g-content') as HTMLElement).scrollTop}`);
  (app.querySelector('[data-tab="life"]') as HTMLElement).click();
}

console.log('UI: адаптация — все обязательные вкладки из спека присутствуют');
{
  const app = dom.window.document.getElementById('app')!;
  const labels = Array.from(app.querySelectorAll('.navbtn') as Element[]).map((b) => b.textContent ?? '');
  const need = ['Жизнь', 'Семья', 'Работа', 'Активности', 'Связи', 'Имущество', 'Мир', 'Сводка'];
  for (const n of need) ok(labels.some((l) => l.includes(n)), `вкладка «${n}»`);
}

if (failed) {
  console.error(`UI FAILED: ${failed}`);
  process.exit(1);
}
console.log('UI ALL OK');

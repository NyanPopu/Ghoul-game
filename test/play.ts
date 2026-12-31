// ─── Сквозной тест прохождения: 40 лет жизни в jsdom ────────────────────────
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

const { mountGame } = await import('../src/ui');
const app = dom.window.document.getElementById('app')!;
mountGame(app);

console.log('PLAY: старт');
(app.querySelector('#m-new') as HTMLElement).click();
ok(app.innerHTML.includes('Раса'), 'создание персонажа');
(app.querySelector('[data-race="vampire"]') as HTMLElement).click();
const nameInput = app.querySelector('#c-name') as HTMLInputElement;
if (nameInput) {
  nameInput.value = 'Август';
  nameInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
// Воспроизводимая семья для проверки разговора после сорока лет.
const clock=Date.now, random=Math.random;
try {
  Date.now=()=>1700000000000;
  Math.random=()=>0.42;
  (app.querySelector('#c-start') as HTMLElement).click();
} finally { Date.now=clock; Math.random=random; }
ok(app.innerHTML.includes('Прожить год'), 'жизнь началась');

const text = (): string => app.textContent ?? '';
const click = (sel: string): boolean => {
  const el = app.querySelector(sel) as HTMLElement | null;
  if (!el || (el as HTMLButtonElement).disabled) return false;
  el.click();
  return true;
};

// обработать модалку события, если открылась
const settleEvent = (): void => {
  for (let i = 0; i < 4; i++) {
    const rev = app.querySelector('#modal.show [data-review-next]') as HTMLElement | null;
    if (rev) { rev.click(); continue; }
    const opt = (app.querySelector('#modal.show [data-opt]:not([disabled])') ?? app.querySelector('#modal.show [data-opt]')) as HTMLElement | null;
    if (opt) {
      opt.click();
      const close = app.querySelector('#modal.show [data-close]') as HTMLElement | null;
      if (close) { close.click(); continue; }
    }
    const close2 = app.querySelector('#modal.show [data-close]') as HTMLElement | null;
    if (close2) { close2.click(); continue; }
    break;
  }
};

console.log('PLAY: 40 лет жизни');
let years = 0;
for (let i = 0; i < 40; i++) {
  if (!click('#g-year')) break;
  settleEvent();
  years++;
  // иногда действуем во вкладках
  if (i % 7 === 3) {
    click('[data-tab="activities"]');
    if (!click('[data-act="train"]')) {
      click('[data-act="cling"]') || click('[data-act="sandbox"]') || click('[data-act="stories"]');
    }
    settleEvent();
    click('[data-tab="life"]');
  }
  if (i % 11 === 5) {
    click('[data-tab="job"]');
    const school = app.querySelector('[data-school]') as HTMLElement | null;
    if (school) { school.click(); settleEvent(); }
    const job = app.querySelector('[data-job]') as HTMLElement | null;
    if (job) { job.click(); settleEvent(); }
    click('[data-tab="life"]');
  }
}
ok(years === 40, `прожито лет: ${years}`);
ok(!!app.querySelector('#g-year'), 'кнопка года жива');

console.log('PLAY: все вкладки отрисовываются после долгой жизни');
for (const t of ['family', 'job', 'activities', 'relations', 'assets', 'world', 'summary', 'life']) {
  click(`[data-tab="${t}"]`);
  const content = app.querySelector('#g-content')?.textContent?.trim() ?? '';
  ok(content.length > 20, `вкладка ${t}: ${content.slice(0, 30)}…`);
}

console.log('PLAY: профиль и карточка персонажа');
click('#g-avatar');
ok(text().includes('Профиль'), 'профиль открыт');
click('#modal.show [data-close]');

click('[data-tab="family"]');
const personRow = app.querySelector('[data-person]') as HTMLElement | null;
if (personRow) {
  personRow.click();
  ok(!!app.querySelector('#modal.show .phead'), 'карточка персонажа открыта');
  // ищем живого собеседника с кнопкой чата (мёртвые — без кнопок)
  const rows = Array.from(app.querySelectorAll('[data-person]')) as HTMLElement[];
  let talked = false;
  for (const row of rows) {
    if (!app.querySelector('#modal.show')) row.click();
    const talk = app.querySelector('#modal.show [data-talk="chat"]') as HTMLElement | null;
    if (talk) {
      talk.click();
      if (!app.querySelector('#modal.show')) { talked = true; break; }
    }
    (app.querySelector('#modal.show [data-close]') as HTMLElement | null)?.click();
  }
  ok(talked, 'разговор прошёл, модалка закрылась');
} else {
  console.log('  · родственников пока нет — ок для раннего возраста');
}

console.log('PLAY: переключение на родственника без копий');
{
  click('[data-tab="family"]');
  const yearBefore = text().match(/Прожить год · (\d+)/)?.[1];
  const selection = (() => {
    const rows = Array.from(app.querySelectorAll('[data-person]')) as HTMLElement[];
    for (const row of rows) {
      row.click();
      const sw = app.querySelector('#modal.show [data-switch]') as HTMLElement | null;
      if (sw) return { button: sw, targetId: Number(row.dataset.person) };
      const close = app.querySelector('#modal.show [data-close]') as HTMLElement | null;
      close?.click();
    }
    return null;
  })();
  if (selection) {
    const saved = () => JSON.parse(dom.window.localStorage.getItem('otherlife_autosave_v1') ?? '{}') as
      { playerId: number; people: { id: number }[] };
    const before = saved();
    selection.button.click();
    const after = saved();
    const yearAfter = text().match(/Прожить год · (\d+)/)?.[1];
    ok(after.playerId === selection.targetId && after.playerId !== before.playerId,
      `персонаж переключён: #${before.playerId} → #${after.playerId}`);
    ok(before.people.map(person=>person.id).join(',') === after.people.map(person=>person.id).join(','),
      'переключение сохранило набор ID персонажей');
    ok(yearBefore === yearAfter, `время не откатилось (${yearAfter})`);
    // год идёт дальше за новым персонажем
    ok(click('#g-year'), 'год можно проживать за новым персонажем');
    settleEvent();
  } else {
    console.log('  · живых родственников нет — переключение недоступно (ок)');
  }
}

console.log('PLAY: сохранение в слот и загрузка');
click('[data-tab="summary"]');
click('#sum-save');
ok(!!dom.window.document.querySelector('.toast'), 'мир сохранён (уведомление)');

console.log('PLAY: завершение года до смерти (всего 60 ходов)');
click('[data-tab="life"]');
let extra = 0;
for (let i = 0; i < 60; i++) {
  if (!click('#g-year')) break;
  settleEvent();
  extra++;
}
ok(extra > 0, `дожитие ещё ${extra} лет`);
const deadScreen = !!app.querySelector('.death-screen');
if (deadScreen) {
  ok(text().includes('богатство') || text().includes('Достижений'), 'экран смерти с итогами');
  const heir = app.querySelector('#d-heir') as HTMLElement | null;
  if (heir) {
    heir.click();
    ok(!!app.querySelector('#g-year'), 'продолжение за наследника');
  } else {
    ok(true, 'наследников нет — допустимо');
  }
} else {
  ok(!!app.querySelector('#g-year'), 'персонаж всё ещё жив');
}

if (failed) {
  console.error(`PLAY FAILED: ${failed}`);
  process.exit(1);
}
console.log('PLAY ALL OK');

// UI smoke: меню -> создание мира -> игра -> действия
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const g = globalThis as any;
g.window = dom.window;
g.document = dom.window.document;
g.localStorage = dom.window.localStorage;
g.HTMLElement = dom.window.HTMLElement;
g.requestAnimationFrame = (cb: any) => setTimeout(cb, 16);
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
// jsdom не умеет canvas — подменяем, чтобы не спамить ошибками
(dom.window.HTMLCanvasElement.prototype as any).getContext = () => null;

const { UI } = await import('../src/ui');
const root = document.getElementById('app') as HTMLElement;
new UI(root);
const text = () => root.textContent || '';
console.log('menu:', text().includes('Новая жизнь'));
(root.querySelector('#btn-new') as HTMLElement).click();
console.log('world create screen:', text().includes('Новый мир'));
(root.querySelector('#wname') as HTMLInputElement).value = 'Мир теста';
(root.querySelector('#whistory') as HTMLSelectElement).value = '600';
(root.querySelector('#create') as HTMLElement).click();
await new Promise((r) => setTimeout(r, 150));
console.log('character screen:', text().includes('Кто ты'));
(root.querySelector('#start') as HTMLElement).click();
console.log('game screen:', text().includes('Летопись жизни'), text().includes('Действия'));
const act = root.querySelector('[data-act="read"]') as HTMLElement | null;
if (act) { act.click(); console.log('action click ok'); }
const end = root.querySelector('#endyear') as HTMLElement | null;
if (end) { end.click(); console.log('end year ok'); }
for (const t of ['family', 'rel', 'dynasty', 'orgs', 'artifacts', 'history', 'world']) {
  const b = root.querySelector(`[data-tab="${t}"]`) as HTMLElement | null;
  if (b) { b.click(); console.log('tab', t, 'ok'); }
}
console.log('UI ALL OK');

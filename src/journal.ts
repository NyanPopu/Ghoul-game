import {known} from './portrait';
import type { Person, World } from './types';
import { RACES } from './races';
import { regionNameOf } from './model';
import { clamp } from './core';

export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function years(age: number): string {
  const d = age % 10;
  return age + ' ' + (age % 100 >= 11 && age % 100 <= 14 ? 'лет' : d === 1 ? 'год' : d >= 2 && d <= 4 ? 'года' : 'лет');
}

export function publicIdentityText(text:string) {
  return text.replace(/^((?:-?\d+: )?Посещение праздника «[^»]+») вместе с [\s\S]*$/u,'$1 вместе со спутником.')
    .replace(/^((?:-?\d+: )?[^·\n]+) · встреча с [\s\S]*$/u,'$1 · встреча со знакомым.')
    .replace(/^((?:-?\d+: )?)Совет двух линий · (?!слабая линия \+\d+, устойчивость \+\d+\.$)[\s\S]*$/u,'$1Семейный совет помог близкому человеку.')
    .replace(/^((?:-?\d+: )?(?:Создано место памяти|Место памяти перенесено)) · [\s\S]*$/u,'$1.')
    .replace(/^Том из архива [\s\S]*$/u,'Том из семейного архива')
    .replace(/(В библиотеку добавлен том №\d+\. Память \+30\.) Знания переданы · [\s\S]*$/u,'$1 Знания переданы наследнику.')
    .replace(/^((?:-?\d+: )?)Получен архив от [\s\S]* · томов (\d+)\.$/u,'$1Получен семейный архив · томов $2.')
    .replace(/^((?:-?\d+: )?Урок у святилища) · [\s\S]*$/u,'$1.')
    .replace(/^((?:-?\d+: )?Урок школы «[^»]+»)(?: · | для )[\s\S]*$/u,'$1.')
    .replace(/^((?:\d+: )?)Новая личина · .*? → .*?\. Подозрения /u,'$1Смена имени. Подозрения ')
    .replace(/^((?:\d+: )?)Документы обновлены на имя .*?\. Подозрения /u,'$1Документы обновлены. Подозрения ');
}

export function diary(w: World, p: Person): string {
  const clean=publicLines(w);
  const entries = new Map<number, string[]>();
  entries.set(w.year, []);
  for (const b of p.bio.slice(-32).reverse()) {
    const lines = entries.get(b.year) ?? [];
    const text=clean(b.text);
    if (!lines.includes(text)) lines.push(text);
    entries.set(b.year, lines);
  }
  const lines = entries.get(w.year)!;
  if (!lines.length) lines.push(w.year === p.born ? 'Здесь начинается моя история.' : 'Тихий год. Можно навестить близких или заняться собой.');
  const blocks = [...entries].slice(0,8).map(([y,items]) =>
    `<article><b>${y} г. · ${years(y-p.born)}</b>${items.map(t=>`<p>${esc(t)}</p>`).join('')}</article>`).join('');
  return `<section class="diary"><header><strong>Мой дневник</strong><span>⌖ ${esc(regionNameOf(w,p.location))}</span></header>${blocks}</section>`;
}

export function vitals(p: Person): string {
  const g = RACES[p.race].gauges[0];
  const meter = (name:string, value:number, color:string) =>
    `<div><span>${esc(name)}</span><b>${Math.round(value)}%</b><i><em style="width:${clamp(value)}%;background:${color}"></em></i></div>`;
  return `<button id="vitals" aria-label="Открыть профиль и характеристики">
    ${meter('Здоровье',p.stats.health,'#17a778')}${meter('Настроение',p.needs.mood,'#eb9b21')}
    ${meter('Энергия',p.needs.energy,'#3283ec')}${g ? meter(g.name,p.gauges[g.id] ?? 0,'#9960db') : meter('Интеллект',p.stats.intelligence,'#9960db')}</button>`;
}

// Силуэт города строится один раз при открытии меню.
export function skyline(): string {
  const trees = Array.from({length:48},(_,i)=>{
    const x=i*14, h=25+(i*31%49)+Math.abs(320-x)/5;
    return `<path d="M${x} 223l15 -${h} 15 ${h}z"/>`;
  }).join('');
  return `<svg class="sky" aria-hidden="true" viewBox="0 0 680 230">
  <circle cx="340" cy="106" r="101" fill="#c6dfff" opacity=".06"/><circle cx="340" cy="106" r="84" fill="#ffe5ae"/>
  <path fill="#667cb5" d="M0 166L130 113 235 167 370 132 440 150 570 94 680 151V230H0Z"/>
  <path fill="#324984" d="M0 134L145 174 199 142 288 179 404 169 548 130 680 162V230H0Z"/>
  <g fill="#13244c"><path d="M220 210V160H251V117H245L266 74 286 117H281V139H299V90H293L320 24 346 90H339V120H355V96H349L368 58 388 96H381V147H397V128H392L411 90 430 128H425V172H460V220Z"/>
  <path d="M320 38V10l32 7-31 7" stroke="#13244c" stroke-width="2"/></g>
  <path stroke="#ffcd75" stroke-width="5" d="M266 123v11m51-36v15m10-15v15m41-7v11m43 19v11m-105 9v9m16-9v9m15-9v9"/>
  <g fill="#0c1937">${trees}<path d="M0 190L220 168 440 192 680 157V230H0Z"/></g></svg>`;
}

// Festival texts in older saves included names as they were on that date.
export function historyText(h:World['history'][number],w:World){
  if(privateRecord(h,w))return 'Подробности известны только посвящённым.';
  if(h.benchRegion&&!h.people.includes(w.playerId??-1))return 'В семье сохранилось письмо с пристани.';
  if(h.type==='Семейная встреча'){
    const [a,b]=h.people.map(id=>w.people.get(id));
    if(!a||!b||h.text!==h.title+' · '+a.name+' '+a.surname+' и '+b.name+' '+b.surname+'.')return historyTitle(h,w)+'.';
  }
  if(h.type==='Праздник')return h.people.length>1?'Совместное посещение праздника.':'Посещение праздника.';
  if(h.type==='Традиции жителей'){
    const guests=h.people.map(id=>w.people.get(id));
    // Keep an unchanged list, but never link a past name to a new one.
    if(guests.every(q=>!!q&&(q.nature?.identity??-Infinity)<h.year)){
      const publicList='Участники · '+guests.map(q=>q!.name+' '+q!.surname).join(', ');
      if(publicList===h.text)return publicList;
    }
    return 'Жителей на празднике · '+h.people.length;
  }
  return aliasFilter(w,h.people)(h.text);
}


// Archived names in free text predate structured people IDs. Redact for display only.
export function aliasFilter(w:World,ids?:number[]){
  const words=new Set<string>();
  const people=ids?ids.map(id=>w.people.get(id)):w.people.values();
  for(const person of people){
    if(!person)continue;
    for(const entry of person.nature?.formerNames??[]){
      words.add(entry.name);
      if(person.surname)words.add(entry.name+' '+person.surname);
    }
  }
  if(!words.size)return (s:string)=>s;
  const alternatives=[...words].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&'));
  const pattern=new RegExp('(^|[^\\p{L}\\p{M}])(?:'+alternatives.join('|')+')(?![\\p{L}\\p{M}])','gu');
  return (s:string)=>s.replace(pattern,'$1[имя скрыто]');
}
export function publicLines(w:World){
  const mask=aliasFilter(w);
  return (s:string)=>mask(publicIdentityText(s));
}
function privateRecord(h:World['history'][number],w:World){
  if(h.bookmark||h.familyNote)return !h.people.includes(w.playerId??-1);
  if(h.testimony||h.hearing||h.title==='Свидетель новой жизни'){
    const owner=h.testimony?.owner??h.hearing?.owner??h.people[0];
    const witness=h.testimony?.witness??h.people[1];
    return w.playerId!==owner&&w.playerId!==witness;
  }
  if(h.type!=='Секрет'&&h.title!=='Солнечные часы')return false;
  const p=w.playerId==null?undefined:w.people.get(w.playerId);
  const subject=w.people.get(h.people[0]);
  return !p||!subject||!known(p,subject);
}
export function historyTitle(h:World['history'][number],w:World){
  return privateRecord(h,w)?'Личная запись':aliasFilter(w,h.people)(h.title);
}

// The shared life log has no actor ID in older worlds. Keep the specific form in the private diary.
export function sharedLines(w:World){
  const clean=publicLines(w);
  return (s:string)=>clean(s).replace(/(?:Секретная форма: |Открыта форма · )[^.\n]*/gu,'Открыта секретная форма');
}
import type {Person} from './types';
import {hashStr} from './core';
import {RACES,RACE_LIST} from './races';

const skin=['#ffe0c0','#f4bd91','#ca855c','#965a42','#603a32'];
const hair=['#251d2c','#62372c','#c26839','#f1c768','#d7d4ee','#565099','#be437a'];
const eyes=['#4f2e26','#3e8176','#458fc7','#9383bc','#b97a23'];
const shirts=['#30598b','#4a877c','#984060','#6552ae','#ae582e'];
const choices={
 skin:['Фарфоровый','Персиковый','Медовый','Бронзовый','Каштановый'],
 style:['Короткая стрижка','Длинные волосы','Косы','Волнистая укладка','Пучок','Без волос'],
 hair:['Чёрные','Каштановые','Рыжие','Светлые','Серебристые','Индиго','Розовые'],
 eyes:['Карие','Зелёные','Голубые','Сиреневые','Янтарные'],
 shirt:['Синий','Зелёный','Бордовый','Фиолетовый','Терракотовый'],
 accessory:['Без аксессуаров','Очки','Веснушки','Серьги'],
};
const labels=['Тон кожи','Причёска','Цвет волос','Глаза','Одежда','Детали'];
const ranges={height:[140,215],weight:[40,180],muscle:[0,100]};
export type Face=Record<keyof typeof choices|keyof typeof ranges,number>&{beard?:number};
export function generate(seed:string):Face{
 const n=(k:string,m:number)=>Math.abs(hashStr(seed+'/'+k))%m;
 return {skin:n('s',5),style:n('h',5),beard:Math.max(0,n('b',8)-4),hair:n('c',7),eyes:n('e',5),shirt:n('t',5),accessory:n('a',4),
 height:153+n('height',46),weight:50+n('weight',66),muscle:10+n('muscle',75)};
}
export function validateFace(f?:Face){
 if(f===undefined)return;
 if(!f||typeof f!=='object'||Array.isArray(f))throw Error('Повреждён портрет');
 if(f.beard!==undefined&&(!Number.isInteger(f.beard)||f.beard<0||f.beard>3))throw Error("Неверный тип бороды");
 for(const k of Object.keys({...choices,...ranges}) as Exclude<keyof Face,'beard'>[]){
  const [min,max]=k in ranges?ranges[k as keyof typeof ranges]:[0,choices[k as keyof typeof choices].length-1];
  if(!Number.isInteger(f[k])||f[k]<min||f[k]>max)throw Error('Неверные параметры внешности');
 }
}
export function face(p:Person){
 const f={...(p.face??generate(p.id+'/'+p.born))};
 const name=p.everyday?.hair??'';
 const i=haircuts(p.gender).includes(name)?haircuts(p.gender).indexOf(name):choices.style.indexOf(name);if(i>=0)f.style=i;
 f.muscle=Math.min(100,Math.max(0,f.muscle+Math.round((p.stats.strength-(p.baseStrength??p.stats.strength))*.5)));
 return f;
}
export function civilian(rng:{chance:(n:number)=>boolean;range:(a:number,b:number)=>number}){
 return rng.chance(.03)?RACE_LIST[rng.range(1,RACE_LIST.length-1)]:'human';
}
export function known(p:Person,q:Person){
 return p.id===q.id||!!p.rels.find(r=>r.with===q.id&&r.confided);
}
export function identity(p:Person,q:Person){return known(p,q)?RACES[q.race].name:'Природа неизвестна'}
export function introduction(p:Person,year:number){
 if(year-p.born<18)return 0;
 const f=face(p);
 return Math.max(-.1,Math.min(.1,((f.height-175)*.25+(f.muscle-45)*.13-(f.weight-78)*.19)/100));
}
export function appeal(p:Person,q:Person,year:number){
 if(year-Math.max(p.born,q.born)<18)return 0;
 const f=face(p),pref=Math.abs(hashStr('pref/'+q.id+'/'+q.born))%10;
 const mass=f.weight-75-(f.height-175)*.65-(f.muscle-40)*.45;
 const tall=Math.max(-4,Math.min(4,(f.height-173)/4));
 const build=Math.max(-7,Math.min(7,mass/5));
 const sport=(f.muscle-45)/8;
 return Math.round(pref<5?tall+sport-build:pref<7?build+2:pref===7?-tall+sport:0);
}
export function reciprocates(p:Person,q:Person,year:number){
 const r=q.rels.find(x=>x.with===p.id);
 return !!r&&r.trust>=20&&r.affection+r.trust*.35+appeal(p,q,year)>=60;
}
export function portrait(p:Person,year:number,size=42){
 return draw(face(p),(p.died??year)-p.born,size,p.gender);
}
type Sex=Person['gender'];
const cuts={
 m:['Полубокс','Боковой пробор','Андеркат','Короткие кудри','Мужской пучок','Под ноль'],
 f:['Пикси','Длинные волосы','Две косы','Волнистый каскад','Высокий пучок','Без волос']
};
const beards=['Гладко','Щетина','Короткая борода','Усы'];
export const haircuts=(sex:Sex)=>cuts[sex]??cuts.f;
const fronts={
 m:[
 'M19 48L18 30Q19 10 38 10L63 10Q83 10 82 32L81 48L76 43L74 28Q50 32 26 28L24 43Z',
 'M19 48Q9 21 29 15Q48 0 69 12Q87 13 81 48L76 44Q77 29 67 22Q51 38 25 33L23 45Z',
 'M19 45V28L14 18L27 19L23 8L39 13Q67 -1 79 15Q85 24 78 43L74 25Q56 38 26 29L23 44Z',
 'M19 47Q11 42 17 33Q9 23 23 20Q21 9 36 12Q45 0 55 10Q68 3 73 17Q87 15 83 30Q91 37 80 46L75 33Q65 37 60 30Q49 38 43 31Q33 40 26 33L23 46Z',
 'M18 45Q8 10 50 9Q89 8 81 46L76 44Q72 25 62 25L50 31L38 25Q27 26 23 45Z',''],
 f:[
 'M18 54Q3 30 24 17Q43 1 66 12Q93 20 80 54L74 45L70 27Q57 39 36 38L44 31Q28 33 18 54Z',
 'M16 66Q6 10 46 9Q90 4 84 68L76 49Q77 30 52 21Q45 36 25 39L22 57Z',
 'M18 49Q9 9 50 10Q91 9 82 49L76 45Q72 34 68 31Q58 35 50 20Q42 35 32 31Q28 34 24 45Z',
 'M16 71Q5 60 12 44Q3 20 29 16Q38 3 54 11Q75 6 80 24Q95 30 85 48Q91 65 80 73L76 44Q74 34 64 24Q56 38 30 37L35 30Q18 38 22 58Z',
 'M17 53Q7 24 27 16Q51 3 73 16Q91 25 83 53L76 43Q72 23 62 24Q51 37 27 34L22 50Z','']
};
function locks(sex:Sex,i:number){
 if(i===4)return '<ellipse cx="50" cy="14" rx="'+(sex==='m'?12:19)+'" ry="14"/>';
 if(sex==='m')return '';
 if(i===1)return '<path d="M12 90Q17 72 14 48Q10 10 50 10Q90 10 86 48Q83 72 88 90Z"/>';
 if(i===2)return [18,82].map(x=>[55,64,73,82].map((y,j)=>'<ellipse cx="'+(x+(j%2?2:-2))+'" cy="'+y+'" rx="'+(8-j*.7)+'" ry="7"/>').join('')+'<circle cx="'+x+'" cy="87" r="4" fill="#ecad65"/>').join('');
 if(i===3)return '<path d="M14 37Q3 48 10 63Q0 77 17 89L82 89Q100 83 90 66Q98 48 83 37Z"/>';
 return '';
}
export function draw(f:Face,age:number,size:number,sex:Sex='f'){
 const s=skin[f.skin],h=age>=65?'#b8b2bc':hair[f.hair],e=eyes[f.eyes],t=shirts[f.shirt];
 const child=age<13,m=sex==='m',style=age<2?0:f.style;
 const width=child?1.03:Math.max(.92,Math.min(1.13,1+(f.weight-75)/540));
 const shoulder=child?29:(m?34:29)+f.muscle*.09+(f.weight-65)*.04;
 const facePath='M20 43Q19 13 50 13Q81 13 80 43'+(child?'Q82 78 50 78Q18 78 20 43Z':m?'L79 59L72 71L60 79H40L28 71L21 59Z':'Q79 67 56 77Q50 80 44 77Q21 67 20 43Z');
 const beard=m&&age>=18?f.beard??0:0;
 const chin='M21 48L26 54Q29 68 42 68Q50 72 58 68Q71 68 74 54L79 48V61L73 73L60 81H40L27 73L21 61Z';
 const y=child?52:49;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" style="display:block;border-radius:50%;flex:none" role="img" aria-label="Портрет" data-sex="${sex}">
 <rect width="100" height="100" fill="#cfe4ee"/><circle cx="75" cy="23" r="47" fill="#e9f4f4"/>
 <g fill="${h}">${locks(sex,style)}</g>
 <path fill="${t}" d="M${50-shoulder} 102Q10 78 50 76Q90 78 ${50+shoulder} 102Z"/>
 <path fill="${s}" d="M40 65V79Q50 93 60 79V65Z"/><path fill="#442338" opacity=".18" d="M40 72L60 71V78Q50 85 40 77Z"/>
 <g transform="translate(50 0) scale(${width} 1) translate(-50 0)">
 ${[20,80].map(x=>`<ellipse cx="${x}" cy="51" rx="6" ry="8" fill="${s}"/>${f.accessory===3?`<circle cx="${x}" cy="60" r="3" fill="#ffd45c"/>`:''}`).join('')}
 <path d="${facePath}" fill="${s}"/>
 ${style===5?'':`<path fill="${h}" d="${fronts[sex][style]}"/><path d="M30 21Q42 13 55 16" stroke="#fff" opacity=".17" stroke-width="4" stroke-linecap="round" fill="none"/>`}
 ${[37,63].map(x=>`<g transform="translate(${x} ${y}) scale(${x===37?1:-1} 1)">
 <path d="${m?'M-8 -9L-4 -11L6 -8':'M-8 -9Q-3 -14 6 -9'}" fill="none" stroke="#402c36" stroke-width="${m&&!child?3.5:2}" stroke-linecap="round"/>
 <ellipse rx="7.5" ry="${m&&!child?5:6.5}" fill="white"/><circle r="${m&&!child?4.8:5.8}" fill="${e}"/><circle r="3.3" fill="#221d32"/><circle cx="-1.7" cy="-2" r="1.6" fill="white"/>
 ${m?'':'<path d="M-10 -6L-7 -1Q0 -10 7 -2Q1 -10 -6 -5Z" fill="#302135"/>'}
 <ellipse cy="9" rx="7" ry="3" fill="#d45756" opacity="${m ? .13 : .3}"/>
 ${f.accessory===1?'<circle r="10.5" fill="none" stroke="#293540" stroke-width="2"/>':f.accessory===2?'<path stroke="#884435" stroke-width="2" d="M-5 9h2M0 11h2M3 8h2"/>':''}</g>`).join('')}
 ${f.accessory===1?`<path d="M48 ${y}h4" stroke="#293540" stroke-width="2"/>`:''}
 <path d="${m&&!child?'M50 53L47 59L53 60':'M48 59q2 2 4 0'}" fill="none" stroke="#713f32" opacity=".6" stroke-width="1.6"/>
 ${beard===1||beard===2?`<path data-beard="${beard}" d="${chin}" fill="${h}" opacity="${beard===1 ? .36 : 1}"/>`:''}
 ${beard===3?`<path data-beard="3" d="M39 65Q45 60 50 62Q55 60 61 65Q55 67 50 64Q45 67 39 65" fill="${h}"/>`:''}
 <path d="M43 66Q50 71 57 66" stroke="${m||child?'#71313b':'#ac3b54'}" stroke-width="${m||child?2:3.5}" stroke-linecap="round" fill="none"/></g></svg>`;
}
export function editor(f:Face,sex:Sex='f'){
 return `<div class="face-editor"><div id="preview">${draw(f,22,120,sex)}</div><button type="button" class="mbtn small" id="shuffle-face">Случайный портрет</button>
 <div class="face-grid">${(Object.keys(choices) as (keyof typeof choices)[]).map((k,i)=>`<label>${labels[i]}<select data-face="${k}">${(k==='style'?haircuts(sex):choices[k]).map((v,n)=>`<option value="${n}" ${n===f[k]?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div>
 <label id="beard-row" ${sex==='m'?'':'hidden'}>Борода и усы · с 18 лет<select data-face="beard">${beards.map((x,i)=>`<option value="${i}" ${(f.beard??0)===i?'selected':''}>${x}</option>`).join('')}</select></label>
 <b>Телосложение во взрослом возрасте</b>
 ${(Object.keys(ranges) as (keyof typeof ranges)[]).map((k,i)=>`<label>${['Рост, см','Вес, кг','Мускулатура, %'][i]} <output>${f[k]}</output><input type="range" min="${ranges[k][0]}" max="${ranges[k][1]}" data-face="${k}" value="${f[k]}"></label>`).join('')}
 <small>У каждого свои вкусы. После 18 лет внешность влияет на первое впечатление. Тренировки силы развивают мускулатуру.</small></div>`;
}
export function measurements(p:Person,year:number){
 const f=face(p);
 return (p.died??year)-p.born>=18?`<p class="mini">${f.height} см · ${f.weight} кг · мускулатура ${f.muscle}%</p>`:'';
}

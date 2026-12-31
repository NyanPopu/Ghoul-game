import {publicLines} from './journal';
import {armistice} from './inkCourt';
import {bestTransport} from './assets';
import {businessView} from './enterpriseView';
import type {World,Person,Region} from './types';
import {local,REGIONS,regionName,PROPERTY_BY_ID} from './data';
import {market,profit} from './markets';
import {score} from './territories';
import {fmtMoney} from './core';
const coords:Record<string,[number,number,string]>={
 northwood:[31,33,'Нортвуд'],blackforest:[21,13,'Чёрный лес'],bloodquarter:[29,71,'Квартал'],
 evermore:[72,29,'Эвермор'],forgotten:[74,9,'Забытый мир'],underground:[67,89,'Подземелье'],
 silvercoast:[80,59,'Побережье'],oldtown:[47,50,'Старый город']
};
const labels:Record<string,string>={intelligence:'Интеллект',magic:'Магия',influence:'Влияние',endurance:'Выносливость',agility:'Ловкость',strength:'Сила'};
type Esc=(text:string)=>string;
export function atlas(w:World,p:Person,esc:Esc){
 const f=w.factions.get(p.factionId??-1);
 const selected=market(w,p.location);
 return `<section class="atlas"><div class="maphead"><b>Атлас владений</b><span>${new Set(p.visited.concat(p.location)).size} / 8 посещено</span></div>
 <div class="terrain">
 <svg viewBox="0 0 400 365" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <pattern id="grid4" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#88e8ff" opacity=".14"/></pattern>
 <pattern id="wood4" width="19" height="23" patternUnits="userSpaceOnUse"><path d="M2 19L9 4L16 19ZM9 15V22" fill="#13504e" stroke="#74c795" stroke-width="1"/></pattern>
 <pattern id="ridge4" width="30" height="21" patternUnits="userSpaceOnUse"><path d="M0 19L12 3L24 19L12 11Z" fill="#b9bbda" opacity=".38"/></pattern>
 <linearGradient id="island4" x2="0.5" y2="1"><stop stop-color="#387866"/><stop offset="1" stop-color="#375479"/></linearGradient>
 </defs>
 <rect width="400" height="365" fill="url(#grid4)"/>
 <g stroke="#85bbbe" stroke-width="2" fill="url(#island4)">
 <path d="M-5 45L36 3L90 18L106 7L197 43L180 82L231 71L247 101L306 69L343 88L333 119L365 137L336 160L337 196L297 213L293 263L210 276L164 305L93 287L53 323L18 287L42 244L12 226L25 191L-10 161Z"/>
 <path d="M230 362L200 319L243 302L290 284L345 319L322 355L271 345Z" fill="#624463"/>
 <path d="M252 5L303 1L332 19L319 46L282 58L240 34Z" fill="#565589"/>
 <path d="M368 204L383 216L364 252L332 264L353 232Z"/>
 </g>
 <path d="M4 50L50 12L114 31L181 46L137 86L80 146L10 125Z" fill="url(#wood4)"/>
 <path d="M149 123L207 83L245 139L293 150L294 178L229 172Z M25 215L63 185L93 203L133 228L39 239Z M216 322L291 298L320 335L247 348Z" fill="url(#ridge4)"/>
 <path d="M180 80Q122 136 180 158T208 212T237 276" fill="none" stroke="#67b6cf" stroke-width="5"/>
 <path d="M84 48L124 120L188 182L288 106L296 33M188 182L116 259L268 325L320 215L188 182" stroke="#f8df99" stroke-width="2" stroke-dasharray="4 5" fill="none"/>
 <path d="M47 336L52 312L57 336L74 340L57 344L52 361L47 344L29 340Z" fill="#ffe5a7"/>
 </svg>
 ${w.regions.map(r=>{
  const [x,y,title]=coords[r.id],{war,owner}=market(w,r.id);
  return `<button data-region="${r.id}" aria-label="${esc(r.name)}" style="left:${x}%;top:${y}%" class="pin ${war?'war':''} ${p.location===r.id?'home':''}">${r.claim?'⚔ ':owner?.id===p.factionId?'⚑ ':''}${title}</button>`;
 }).join('')}</div>
 <div class="mapkey"><span>● Вы здесь</span><span>● Война</span><span>⚑ Ваши земли</span></div>
 <div class="mapfoot"><b>${regionName(p.location)}</b> · ${esc(selected.owner?.name??'Свободные земли')}<br>Доходы ×${selected.factor.toFixed(2)} · Опасность ${selected.r?.danger}/100
 ${f?`<p>${esc(f.name)} · Казна ${fmtMoney(f.treasury??2000)} · Земель ${w.regions.filter(r=>r.factionKey===f.key).length} · Союзов ${f.allies?.length??0}</p>`:''}
 <button data-region="${p.location}">Местное поручение и управление ›</button></div></section>`;
}
export function fare(w:World,p:Person,id:string){
 const [x,y]=coords[p.location]??[47,50],[a,b]=coords[id];
 const car=!!bestTransport(w,p);
 return Math.round((150+Math.hypot(x-a,y-b)*6)*(car?.4:1));
}
export function province(w:World,p:Person,r:Region,esc:Esc){
 const here=p.location===r.id,[job,quest,stat,biz]=local[r.id],{owner:g,war,factor}=market(w,r.id);
 const f=w.factions.get(p.factionId??-1),ally=g&&f?.allies?.includes(g.id);
 const policy=(key:string,name:string)=>`<button class="btn" data-policy="${key}">${name}</button>`;
 const residents=[...w.people.values()].filter(x=>x.died==null&&x.id!==p.id&&x.location===r.id);
 return `<div class="district"><b>${war?'Война · ':''}Региональные доходы ×${factor.toFixed(2)}</b>
 <p>${job} · ${labels[stat]} 45+<br>${biz} · прогноз ${fmtMoney(profit(w,{region:r.id,level:1,since:w.year,profit:0}))}/год</p>
 ${residents.length?'Жители · '+residents.slice(0,4).map(x=>esc(x.name+' '+x.surname)).join(', ')+(residents.length>4?' и ещё '+(residents.length-4):''):''}
 <div class="modal-opts">
 ${!here?`<button class="btn primary" data-move>Переехать · ${fmtMoney(fare(w,p,r.id))}</button>
 <button class="btn" data-visit>Поездка с возвращением · ${fmtMoney(Math.ceil(fare(w,p,r.id)/2))}</button>`:
 `<button class="btn primary" data-commission ${w.year-p.born<12||w.flags['commission_'+p.id]===w.year?'disabled':''}>${quest}<span class="hint">${w.year-p.born<12?'С 12 лет':w.flags['commission_'+p.id]===w.year?'Выполнено в этом году':'−20 энергии · награда зависит от навыка «'+labels[stat]+'»'}</span></button>
 <button class="btn" data-go="job">Работа и учёба</button><button class="btn" data-go="assets">Предприятия и жильё</button>`}
 ${g?`<button class="btn" data-owner="${g.id}">${esc(g.name)} · Открыть</button>`:''}</div>
 ${r.claim?`<p>⚔ Поход · ${esc(w.factions.get(r.claim.by)?.name??'')} · исход в ${r.claim.year+1} г.</p>`:''}
 ${g?`<p>Защита ${score(w,g)+(r.guard??0)} · укрепления ${r.guard??0}</p>`:''}
 ${f&&g&&f.leaderId===p.id?`<b>Совет · ${esc(f.name)}</b><p>Казна ${fmtMoney(f.treasury??2000)} · Сила ${score(w,f)} · одно решение в год</p>
 <div class="modal-opts">${f.decision===w.year?'Совет уже заседал':f===g?
 policy('fortify','Укрепить оборону +25 · из казны $1 200')+policy('invest','Построить рынок · личные $2 500'):
 ally?policy('break','Разорвать союз · репутация −10'):
 (f.atWarWith.includes(g.id)?policy('truce','Заключить мир'):policy('ally','Заключить союз · личные $1 500'))+
 (armistice(w,f.id,g.id)?'Чернильное перемирие · походы запрещены':!r.claim?policy('claim','Начать поход · война · из казны $1 000'):'')}</div>
 <small>Поход решится через год. Стороны получают по 0–25 случайных очков. При равенстве побеждает оборона.</small>`:''}
 ${r.history.slice(-3).map(publicLines(w)).reverse().map(x=>`<p>${esc(x)}</p>`).join('')}</div>`;
}
export function businesses(w:World,p:Person){return businessView(w,p);}
export function courses(w:World,p:Person){
 const age=w.year-p.born;
 if(age<6)return '';
 const studied=w.flags['course_'+p.id]===w.year;
 const key=local[p.location]?.[2]??'intelligence';
 return `<div class="box commerce"><b>Обучение · ${regionName(p.location)}</b>
 ${p.school==='evermore'?'<p>Выпускной экзамен · магия 50+. Сейчас '+p.stats.magic+'</p>':p.school==='university'?'<p>Выпускной экзамен · интеллект 65+. Сейчас '+p.stats.intelligence+'</p>':''}
 ${studied?' · Занятие завершено':p.school?'<button data-course="study">Занятие с наставником · +7 к навыку · −15 энергии</button>':
 age>=12?`<p>Курсы · +7 к навыку, −15 энергии. Один курс в год.</p>${[...new Set([key,'intelligence','magic'])].map(k=>`<button data-course="${k}">${labels[k]} · $750</button>`).join('')}`:'Курсы с 12 лет'}
 </div>`;
}

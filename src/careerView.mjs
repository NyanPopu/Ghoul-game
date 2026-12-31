import {projectView} from './projects.mjs';
import {JOBS,jobInYear,           } from './data.mjs';
import {fmtMoney,clamp} from './core.mjs';
import {workInfo} from './life.mjs';
import {jobGate,pay,payslip} from './markets.mjs';
import {canSick,canParent,sideJobs,skillLabels,interviewChance,secretAccess,ranks,promotionChance,hours} from './careers.mjs';
                                                
const btn=(id       ,label       ,off=false)=>`<button class="mbtn small" data-career="${id}" ${off?'disabled':''}>${label}</button>`;
const meter=(title       ,value       )=>`<div class="kv"><span>${title}</span><b>${value}%</b></div><div class="life-meter"><div style="width:${value}%"></div></div>`;
export function desk(w      ,p       ,j        ){
 const x=workInfo(p);
 if(!x||!j)return '';
 const slip=payslip(w,p,j);
 const d=j.profile,stress=x.stress??10,boss=x.boss??50;
 const block=!!w.pending||(p.jailedUntil??0)>w.year;
 const used=block||x.actionYear===w.year,urgent=d&&x.incident===w.year&&!used;
 return `<section class="box life-panel" data-desk>
 <div class="boxtitle">${d?.place??j.name} · ${ranks[p.careerLevel]}</div>
 <div class="mini">${hours(j,x)} ч/нед. · ${x.night?'Ночь':'День'} · ${fmtMoney(pay(w,p,j))} в год</div>
 ${d?`<details><summary>Расчётный лист · на руки ${fmtMoney(slip.net)}</summary>
 <div class="mini">Начислено ${fmtMoney(slip.gross)} · чаевые +${fmtMoney(slip.tips)} · налог −${fmtMoney(slip.tax)} · взнос −${fmtMoney(slip.saving)}</div>
 <div class="mini">Накоплено ${fmtMoney(p.life?.pensionFund??0)} · прибавка к пенсии ${fmtMoney(Math.floor((p.life?.pensionFund??0)/20))}/год</div></details>`:''}
 ${meter('Руководитель',boss)}${meter('Стресс',stress)}${meter('Удовлетворённость',clamp(Math.round((boss+100-stress+p.needs.mood)/3)))}
 ${projectView(w,p)}
 ${urgent?'<div class="career-news">'+d.incident+' Задание принесёт премию 15% и добавит 16 стресса.</div>':''}
 <div class="row-actions">
 ${d?.key==='adult'?btn('alias',x.alias?'Работать под своим именем':'Псевдоним · −10% оклада',block):''}
 ${d?btn('task',d.task+' · ⚡12',used||p.needs.energy<12):''}
 ${urgent?btn('decline','Отказаться · стресс −10'):''}
 ${btn('boss','Обсудить работу · ⚡12',used||p.needs.energy<12)}
 ${btn('leave','Отпуск · 80% оклада',used)}
 ${canSick(p)?btn('sick','Больничный · 90% оклада',used):''}
 ${canParent(w,p)?btn('parent','Уход за ребёнком · 70% оклада',used):''}
 ${p.careerLevel<5?btn('promote','Просить должность · '+promotionChance(p,x)+'%',block||x.promotion===w.year||x.performance<60):''}
 ${w.year-p.born>=18?btn('night',x.night?'Перейти на день':'Ночная смена · +12%',block||x.leave===w.year):''}
 </div>
 <div class="mini muted">Задание, встреча или отпуск занимают одно рабочее действие. Для повышения нужна результативность 60+. Ночная смена отнимает 8 энергии в год. При стрессе 80+ начинается выгорание.</div></section>`;
}
const available=(w      ,p       )=>JOBS.filter(j=>j.profile&&j.id!==p.job&&jobInYear(j,w.year)&&(j.profile.key!=='secret'||secretAccess(p))&&(j.profile.key!=='adult'||w.year-p.born>=18));
export function listings(w      ,p       ,key='',term='',ready=false,limit=10){
 const search=term.trim().toLowerCase().replaceAll('ё','е');
 const rows=available(w,p).filter(j=>(!key||j.profile .key===key)&&(j.name+' '+j.profile .sector).toLowerCase().replaceAll('ё','е').includes(search))
 .map(j=>({j,gate:jobGate(w,p,j),salary:pay(w,p,j,0)})).filter(a=>!ready||!a.gate)
 .sort((a,b)=>Number(!!a.gate)-Number(!!b.gate)||b.salary-a.salary);
 return `<div class="mini muted">Вакансий · ${rows.length}</div>`+rows.slice(0,limit).map(({j,gate,salary})=>{
  const d=j.profile ,off=!!w.pending||(p.jailedUntil??0)>w.year;
  return `<article class="career-job">
  <strong>${j.name}</strong> · <b>${fmtMoney(salary)}/год</b>
  <div class="mini">${d.place} · ${d.hours} ч/нед. · ${d.age}+ · ${j.firstYear}${j.lastYear?'–'+j.lastYear:'+'}</div>
  <div class="mini">${d.task} · ${skillLabels[j.stat               ]} ${d.skill}+${d.degree?' · Университет':''}${d.license?' · Лицензия':''}</div>
  ${d.key==='adult'?'<div class="mini">18+ · Только добровольно. Псевдоним защищает от подозрений в ночную смену. Можно отказаться от задания.</div>':''}
  ${d.key==='crime'||j.name==='Пират'?'<div class="mini">Риск уголовного дела и заключения.</div>':''}
  ${gate?'<div class="mini muted">🔒 '+gate+'</div>':''}
  ${gate==='Нужна лицензия'?btn('permit:'+j.id,'Получить лицензию · $750 · ⚡10',off||p.money<750||p.needs.energy<10):!gate?`<button class="mbtn small primary" data-apply="${j.id}" ${off||p.life?.interview===w.year?'disabled':''}>Собеседование · ${interviewChance(p,j)}%</button>`:''}
  </article>`;
 }).join('')+(rows.length>limit?'<button class="mbtn small" data-load-jobs>Ещё вакансии</button>':'');
}
export function board(w      ,p       ){
 if(w.year-p.born<16)return '';
 const block=!!w.pending||(p.jailedUntil??0)>w.year;
 const sectors=new Map(available(w,p).map(j=>[j.profile .key,j.profile .sector]));
 return `<section class="box life-panel career-board">
 <div class="boxtitle">Биржа труда · ${w.year}</div>
 <div class="mini">${p.life?.interview===w.year?'Собеседование уже состоялось. Следующее через год.':'Одно собеседование в год. Успешный найм заменяет текущую работу.'}</div>
 ${p.life?.resume?'<div class="mini">✓ Резюме готово · +10 п. п.</div>':btn('resume','Составить резюме · ⚡5',block||p.needs.energy<5)}
 <details><summary>Сезонная подработка · с 16 лет</summary><div class="mini">Раз в год, можно совмещать с учёбой или работой. Стоит 14 энергии.</div><div class="row-actions">${sideJobs.map((s,i)=>s.year<=w.year?btn('side:'+i,s.name+' · '+fmtMoney(s.pay),block||p.needs.energy<14||p.life?.sideYear===w.year):'').join('')}</div></details>
 ${p.school||p.employment?'<div class="mini">Для основного найма нужно закончить учёбу или завершить договор предприятия.</div>':`
 <input type="search" data-job-search placeholder="Найти профессию" aria-label="Найти профессию">
 <select data-sector aria-label="Сфера"><option value="">Все сферы</option>${[...sectors].sort((a,b)=>a[1].localeCompare(b[1],'ru')).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select>
 <label><input type="checkbox" data-ready> Подхожу по требованиям</label>
 <div data-vacancies>${listings(w,p)}</div>`}
 </section>`;
}

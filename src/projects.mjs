                                          
import {JOBS} from './data.mjs';
import {clamp} from './core.mjs';
import {workInfo,noteLife} from './life.mjs';
const clinic={
 title:'Клиника за рекой',
 start:'Паром закрывается до весны. Жители другого берега просят открыть пункт помощи.',
 paths:[
 ['Собрать выездную бригаду','У переправы ждут добровольцы. Как передать им опыт?','Обучить волонтёров','Открыть пункт первой помощи'],
 ['Найти помещение','Старая почта готова принять пациентов. Кому доверить её дальше?','Создать учебный кабинет','Открыть бесплатную приёмную']
 ]};
const studio={
 title:'Голоса старого квартала',
 start:'Театр перед сносом отдаёт архив. Как сохранить его истории?',
 paths:[
 ['Записать воспоминания','Зрители принесли старые письма. Как представить их городу?','Создать архив для студентов','Устроить вечер чтений'],
 ['Собрать труппу','На репетицию пришли бывшие актёры. Как завершить проект?','Провести мастерскую','Дать благотворительный спектакль']
 ]};
                                                                            
function story(job       ){
 const key=JOBS.find(j=>j.id===job)?.profile?.key??'';
 return ['med','care'].includes(key)?clinic:['film','music','fashion'].includes(key)?studio:null;
}
export function projectView(w      ,p       ){
 const x=workInfo(p);if(!x)return '';
 const s=story(x.job);if(!s)return '';
 const a=x.project,path=a&&s.paths[a.route];
 const locked=!!w.pending||(p.jailedUntil??0)>w.year||x.actionYear===w.year||p.needs.energy<12;
 const label=a?.finished&&path?'Итог · '+path[2+a.ending ]:path?path[1]:s.start;
 return '<div class="career-news" data-project><b>'+s.title+'</b><p>'+label+'</p>'+
 (a?.finished?'Завершено в '+a.finished+' г.':a?.started===w.year?'Продолжение в следующем году.':
 '<small>Одно рабочее действие · 12 энергии</small><div class="row-actions">'+[0,1].map(i=>'<button class="mbtn small" data-career="project'+i+'" '+(locked?'disabled':'')+'>'+(path?path[i+2]+(i?' · доверие горожан +12':' · научная репутация +12'):s.paths[i][0]+(i?' · стресс −8':' · результат +10'))+'</button>').join('')+'</div>')+'</div>';
}
export function projectChoice(w      ,p       ,i    ){
 const x=workInfo(p),s=x&&story(x.job),a=x?.project;
 if(!x||!s||a?.finished!==undefined||a?.started===w.year||p.died!=null||w.pending||(p.jailedUntil??0)>w.year||x.actionYear===w.year||p.needs.energy<12)return 'Этап недоступен';
 x.actionYear=w.year;p.needs.energy-=12;(p.life??={}).work=x;
 if(!a){
  x.project={started:w.year,route:i};
  if(i)x.stress=clamp((x.stress??10)-8);else x.performance=clamp(x.performance+10);
  return noteLife(w,p,s.title+' · '+s.paths[i][0]);
 }
 a.finished=w.year;a.ending=i;
 const axis=i?'people':'academic';p.rep[axis]=clamp(p.rep[axis]+12);
 const text=s.paths[a.route][i+2];
 w.history.push({year:w.year,type:'Карьера',title:s.title,text,people:[p.id]});
 return noteLife(w,p,s.title+' · '+text);
}
export function checkProject(p       ,year       ){
 const x=p.life?.work,a=x?.project;if(!x||a===undefined)return;
 if(!a||!story(x.job)||!Number.isInteger(a.started)||a.started<p.born||a.started>year||![0,1].includes(a.route)||
 (a.finished===undefined?a.ending!==undefined:!Number.isInteger(a.finished)||a.finished>year||a.finished<=a.started||![0,1].includes(a.ending )))throw Error('Повреждён рабочий проект');
}

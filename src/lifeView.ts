import {getRel} from './model';
import {illnessById} from './data';
import type {World,Person} from './types';
import {fmtMoney} from './core';
import {sameField,pairBlock,clubs,schedules,workInfo,schoolInfo} from './life';
const btn=(type:string,act:string,label:string,disabled=false)=>'<button class="mbtn small" data-'+type+'="'+act+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
const bar=(label:string,val:number)=>'<div class="kv"><span>'+label+'</span><b>'+Math.round(val)+'/100</b></div><div class="life-meter" aria-label="'+label+'"><div style="width:'+val+'%"></div></div>';
export function workplace(w:World,p:Person) {
 const x=workInfo(p);if(!x)return '';
 const block=!!w.pending||(p.jailedUntil??0)>w.year;
 const used=x.actionYear===w.year||block||p.needs.energy<12;
 const rows=p.life?.contracts,leader=rows?.[rows.length-1]?.leader;
 const coworker=[...w.people.values()].some(q=>q.id!==leader&&q.id!==p.id&&q.died==null&&q.location===p.location&&sameField(p,q)&&(q.jailedUntil??0)<=w.year);
 return '<div class="box life-panel"><div class="boxtitle">Рабочее место</div>'+bar('Результативность',x.performance)+
 '<div class="kv"><span>Надбавка к окладу</span><b>+'+(x.raises*10)+'%</b></div>'+
 '<div class="kv"><span>График</span><b>'+schedules[x.schedule]+'</b></div>'+
 '<div class="row-actions">'+btn('work','normal','Обычный',block||x.schedule==='normal')+btn('work','intense','Сверхурочные',block||x.schedule==='intense')+btn('work','light','Сокращённый',block||x.schedule==='light')+'</div>'+
 '<div class="mini muted">Сверхурочные: +20% дохода, −16 энергии и −8 настроения в год. Сокращённый: −20% дохода, больше отдыха.</div>'+
 (x.warning?'<div class="mini">⚠️ Предупреждение: результативность ниже 20 грозит увольнением.</div>':'')+
 '<div class="row-actions">'+btn('work','effort','Работать усерднее',used)+btn('work','colleague','Пообщаться с коллегой',used||!coworker)+btn('work','raise','Просить прибавку',block||x.raiseYear===w.year||x.raises>=5)+btn('work','quit','Уволиться',block)+'</div>'+
 '<div class="mini muted">Одно рабочее действие в год · 12 энергии. Прибавка: результативность 75+, репутация 35+.</div></div>';
}
type EscapeName=(s:string)=>string;
export function studyRoster(w:World,p:Person,esc:EscapeName){
 if(!p.school)return '';
 const peers=p.rels.flatMap(r=>{
  const q=w.people.get(r.with);
  if(!r.met||!q||q===p||q.died!=null||!getRel(q,p.id)?.met||q.school!==p.school||
     Math.abs(q.born-p.born)>3||w.year-q.born<6)return [];
  return [{q,reason:pairBlock(w,p,q),name:q.name+' '+q.surname,trust:Math.round(r.trust)}];
 }).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||b.trust-a.trust||a.q.id-b.q.id);
 const names=new Map<string,number>();
 for(const {name} of peers)names.set(name,(names.get(name)??0)+1);
 const rows=peers.map(({q,name,reason,trust})=>{
  const label=esc(name)+(names.get(name)!>1?' · №'+q.id:'');
  return '<button class="cardrow" style="width:100%;text-align:left;color:inherit;overflow-wrap:anywhere" data-person="'+q.id+'">'+
   '<span class="cbody"><span class="ctitle">'+label+'</span><br><span class="csub">Возраст '+(w.year-q.born)+' · доверие '+trust+
   '</span><br><span class="mini">'+(reason||'Можно заниматься вместе')+'</span></span><span class="chev">›</span></button>';
 }).join('');
 const pair=p.life?.pair,peer=pair&&w.people.get(pair.peer);
 const result=peer?'<p class="mini" data-study-result>Занятие завершено · '+esc(peer.name+' '+peer.surname)+
  '. Успеваемость '+Math.round(schoolInfo(p)!.grade)+'/100. Следующее занятие в '+(w.year+1)+' году.</p>':'';
 return result+(rows?'<details data-roster><summary>Знакомые по учёбе · '+peers.filter(a=>!a.reason).length+' из '+peers.length+' доступны</summary>'+rows+'</details>':
  '<p class="mini">Знакомых ровесников здесь пока нет. «Учиться вместе» подберёт ученика, если кто-то свободен.</p>');
}
export function schoolLife(w:World,p:Person,esc:EscapeName){
 const x=schoolInfo(p);if(!x)return '';
 const block=!!w.pending||(p.jailedUntil??0)>w.year,used=!!p.life?.pair||x.actionYear===w.year||block||p.needs.energy<12,switched=x.switchYear===w.year||block;
 const classmates=[...w.people.values()].some(q=>!pairBlock(w,p,q,false));
 return '<div class="box life-panel"><div class="boxtitle">Школьная жизнь</div>'+bar('Успеваемость',x.grade)+
 '<div class="mini muted">85+ при выпуске — диплом с отличием и денежная премия. Совместное занятие стоит каждому 12 энергии и даёт до 6 баллов. Выбрать знакомого можно в «Связях».</div>'+
 '<div class="row-actions">'+btn('study-life','prepare','Готовиться к урокам',used)+btn('study-life','classmate','Учиться вместе',used||!classmates)+'</div>'+
 studyRoster(w,p,esc)+
 '<div class="kv"><span>Кружок</span><b>'+(x.club?clubs[x.club].name:'Не выбран')+'</b></div><div class="row-actions">'+Object.entries(clubs).filter(([id])=>id!=='arcane'||p.race!=='human'&&p.stats.magic>=20).map(([id,c])=>btn('study-life',id,c.name,switched||x.club===id)).join('')+btn('study-life','none','Покинуть кружок',switched||!x.club)+'</div>'+
 '<div class="mini muted">Кружок каждый год развивает навык (+3–4), настроение (+3) и расходует 10 энергии. Смена — раз в год.</div></div>';
}
export function credit(w:World,p:Person){
 if(w.year-p.born<18)return '';
 const x=p.life?.loan,block=!!w.pending||(p.jailedUntil??0)>w.year;
 const gate=block||!p.job||!!p.school||p.stats.reputation<25||p.life?.loanYear===w.year;
 return '<div class="box life-panel"><div class="boxtitle">Банк · кредиты</div>'+
 (x?'<div class="kv"><span>Остаток долга</span><b>'+fmtMoney(x.remaining)+'</b></div><div class="kv"><span>Ближайший платёж</span><b>'+fmtMoney(Math.min(x.remaining,x.installment*(1+x.missed)))+'</b></div><div class="kv"><span>Просрочено платежей</span><b>'+x.missed+'</b></div><div class="row-actions">'+btn('loan','repay','Погасить доступными деньгами',block||p.money<=0)+'</div>':
 '<div class="row-actions">'+btn('loan','3000','Кредит $3 000',gate)+btn('loan','10000','Кредит $10 000',gate||p.careerLevel<1||p.stats.reputation<50)+'</div><div class="mini muted">5 годовых платежей, общая надбавка 10%. Требуются работа и репутация 25+. Крупный кредит — карьера 1+, репутация 50+.</div>')+
 '<div class="mini muted">Платежи списываются в конце года из наличных. Просрочка снижает репутацию. После смерти долг погашается из денежных активов, остаток списывается.</div></div>';
}
export function adoption(w:World,p:Person) {
 if(w.year-p.born<18||p.race==='ghost')return '';
 const off=!!w.pending||(p.jailedUntil??0)>w.year||p.money<4000||p.stats.reputation<25||p.stats.health<30||p.life?.adoptionYear===w.year;
 return '<div class="box life-panel"><div class="boxtitle">Приёмная семья</div><div class="mini">Усыновление · $4 000. Ребёнок становится членом рода и наследником, но не получает твою генетическую природу.</div><div class="mini muted">Репутация 25+, здоровье 30+, согласие супруга при наличии. Раз в год.</div><div class="row-actions">'+btn('adopt','0','Принять малыша',off)+btn('adopt','6','Принять школьника',off||w.year-p.born<24)+'</div></div>';
}

export function clinic(w:World,p:Person){
 if(w.year-p.born<6)return '';
 const off=!!w.pending||(p.jailedUntil??0)>w.year;
 return '<div class="box life-panel"><div class="boxtitle">Здоровье · специалисты</div>'+
 '<div class="mini muted">Осмотр снижает риск нового заболевания на 55% в следующем году.</div><div class="row-actions">'+btn('health-life','checkup','Пройти осмотр · $500',off||p.money<500||p.life?.checkupYear===w.year)+'</div>'+
 (p.illnesses.length?p.illnesses.map(ill=>{
  const d=illnessById(ill.id);if(!d)return '';
  return '<div class="kv"><span>'+d.name+'</span><b>Тяжесть '+ill.sev+'</b></div><div class="row-actions">'+btn('health-life',d.id,(d.magical?'Магический специалист':'Врач-специалист')+' · '+fmtMoney(d.price),off||p.money<d.price||p.life?.treatmentYear===w.year)+'</div>';
 }).join(''):'<div class="mini">Других заболеваний для этого специалиста нет.</div>')+
 '<div class="mini muted">Один приём специалиста в год. В Эверморе магическое лечение эффективнее.</div></div>';
}

import type {World,Person,Faction} from './types';
import {ancestors,relatives} from './family';
import {getRel} from './model';
import {clamp} from './core';
import {coastalTide} from './tideChart';
import {esc} from './journal';

const title='Письма с мели';
const court=(w:World)=>[...w.factions.values()].find(f=>f.key==='tide');
const coast=(w:World)=>w.regions.find(r=>r.id==='silvercoast');
type Choice='square'|'door';
type Answer=Choice|'closed'|'lost'|'silent';
type Reply={year:number;kind:Answer;manual:boolean};
type Voyage={year:number;war:boolean;bundles:number};
type End={year:number;gain:number;trust:number};
export type Shoal={court:number;year:number;finder:number;reader:number;reply?:Reply;voyage?:Voyage;end?:End};

function fromCrew(w:World,p:Person,f:Faction){
  const c=f.chart;
  if(c?.pact?.passages.length!==3)return false;
  const ids=ancestors(w,p);ids.add(p.id);
  return ids.has(c.pact.speaker)||c.marks.some(m=>ids.has(m.scout));
}
function family(w:World,p:Person){
  return [...relatives(w,p).values()].map(k=>k.person).filter(q=>q!==p&&q.died==null&&
    w.year-q.born>=16&&q.location==='silvercoast'&&getRel(p,q.id)?.met&&getRel(q,p.id)?.met);
}
function low(w:World){return w.year+(3-coastalTide(w))%3;}
function gate(w:World,p:Person,f:Faction){
  if(w.playerId!==p.id || w.people.get(p.id)!==p || p.died!=null || w.pending ||
     p.race!=='siren' || !fromCrew(w,p,f) || f.shoal || (p.jailedUntil??0)>w.year ||
     w.year-p.born<16)return 'Сейчас сундук недоступен.';
  if(w.year!==low(w))return 'Отлив откроет мель в '+low(w)+' г.';
  if(p.location!=='silvercoast')return 'Вернись на Серебряное побережье.';
  if(p.gauges.waterPower<12||p.needs.energy<6)return 'Нужно 12 водной энергии и 6 сил.';
  return '';
}
function write(w:World,s:Shoal,step:string,text:string){
  w.history.push({year:w.year,type:'Побережье',title,text,people:[],
    shoal:{court:s.court,finder:s.finder,reader:s.reader,opened:s.year,step}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return text;
}
export function findChest(w:World,p:Person,id:number,year:number,reader:number){
  const f=w.factions.get(id);
  if(!f||f.key!=='tide'||!coast(w)||year!==w.year)return 'Отлив уже прошёл.';
  const reason=gate(w,p,f);
  if(reason)return reason;
  const q=family(w,p).find(a=>a.id===reader);
  if(!q)return 'На берегу нужен близкий человек от 16 лет.';
  p.gauges.waterPower-=12;p.needs.energy-=6;
  const s:Shoal={court:f.id,year:w.year,finder:p.id,reader:q.id};
  f.shoal=s;
  return write(w,s,'open','На мели нашли почтовый сундук. Печати сухие, хотя почтовое судно пропало задолго до первого огня.');
}
const replies:Record<Answer,string>={
  square:'На площади прочтут названия затонувших улиц. Рыбаки помогут восстановить старую пристань.',
  door:'Конверты отнесут к порогам домов. Жители покажут, где вода подбирается к подвалам.',
  closed:'На крышке оставили записку «Не трогайте чужие письма». Сундук вернули морю.',
  silent:'Прилив забрал сундук. Из-под крышки на миг потянуло сухой типографской краской.',
  lost:'Сундук останется под старой лестницей. Прочесть письма уже некому.'
};
function answer(w:World,s:Shoal,kind:Answer,manual=false){
  s.reply={year:w.year,kind,manual};
  return write(w,s,'reply',replies[kind]);
}
function available(w:World,p:Person,s:Shoal){
  return !s.reply && w.year===s.year+1 && s.reader===p.id && w.playerId===p.id &&
    w.people.get(p.id)===p && p.died==null && !w.pending;
}
export function readChest(w:World,p:Person,id:number,year:number,reply:string){
  const s=w.factions.get(id)?.shoal;
  if(!s||s.year!==year||!available(w,p,s)||!['square','door','closed'].includes(reply))return 'Письма сейчас недоступны.';
  return answer(w,s,reply as Answer,true);
}
function route(s:Shoal){
  const k=s.reply?.kind;
  return k==='square'||k==='door' ? k : undefined;
}
function voyageText(v:Voyage){
  return (v.war?'Дозор пропустил только одну лодку. ':'Лодки вернулись с отмели. ')+
    'Спасено связок писем · '+v.bundles+'.';
}
function result(s:Shoal,personal=false){
  const e=s.end!;
  return (route(s)==='square'?'В гавань снова заходит почтовое судно. Достаток +':'Улицы больше не заливает в прилив. Опасность −')+
    Number(e.gain.toFixed(2))+'.'+(personal&&e.trust?' Доверие к нашедшему сундук +'+Number(e.trust.toFixed(2))+'.':'');
}
function bundles(f:Faction,k:Choice,war:boolean){
  return (war?1:3)+(f.chart!.pact!.course===(k==='square'?'open':'veil')?1:0);
}
// Первый и второй сильные потоки после находки. Три старые квитанции остаются в лоции.
export function tickShoal(w:World,lines:string[]=[]){
  const f=court(w),s=f?.shoal,r=coast(w);
  if(!f||!s||!r||s.end)return;
  const age=w.year-s.year,p=w.people.get(s.finder)!,q=w.people.get(s.reader)!;
  const tell=(text:string)=>{if(w.playerId===p.id||w.playerId===q.id)lines.push(title+' · '+text);};
  if(!s.reply&&age===1){
    if(q.died!=null)tell(answer(w,s,'lost'));
    else if(q.id===w.playerId)tell('Реши до конца года, кому отдать письма.');
    else {
      const rel=getRel(q,p.id);
      const trust=rel?.met?rel.trust-rel.grudge:0;
      const square=trust+(q.traits.includes('curious')?12:0)>=70 && q.stats.suspicion<55;
      tell(answer(w,s,trust<30?'closed':square?'square':'door'));
    }
    return;
  }
  if(age===2 && !s.reply){tell(answer(w,s,q.died==null?'silent':'lost'));return;}
  const k=route(s);
  if(!k || coastalTide(w)!==2)return;
  if(age===2 && !s.voyage){
    const war=f.atWarWith.length>0;
    s.voyage={year:w.year,war,bundles:bundles(f,k,war)};
    tell(write(w,s,'boat',voyageText(s.voyage)));
  }else if(age===5 && s.voyage){
    const count=s.voyage.bundles;
    const gain=k==='square'?clamp(100-r.wealth,0,count*2):clamp(r.danger,0,count*3);
    if(k==='square')r.wealth+=gain;
    else r.danger-=gain;
    const rel=getRel(q,p.id);
    const trust=p.died==null&&q.died==null&&rel?.met?clamp(100-rel.trust,0,2*count):0;
    if(rel)rel.trust+=trust;
    s.end={year:w.year,gain,trust};
    const text=write(w,s,'harbour',result(s));
    f.history.push(w.year+' · '+text);r.history.push(w.year+' · '+text);
    tell(result(s,true));
  }
}
function next(s:Shoal){
  if(!s.reply)return {date:s.year+1,detail:'Кому доверить письма'};
  if(!route(s)||s.end)return;
  return s.voyage?{date:s.year+5,detail:'Возвращение почты'}:{date:s.year+2,detail:'Лодки у старой мели'};
}
function party(p:Person,s:Shoal){return p.id===s.reader||p.id===s.finder;}
export function shoalDate(w:World,p:Person){
  const s=court(w)?.shoal;
  if(!s||!party(p,s))return;
  const due=next(s);
  if(due)return {...due,title,selector:'#shoal-letter'};
  if((s.end??s.reply)?.year===w.year)return {date:w.year,detail:'Прочесть итог',title,selector:'#shoal-letter'};
}
function forecast(f:Faction){
  const extra=f.chart!.pact!.course==='open'?'площади':'домов';
  return '<p class="mini">В мирное время лодки привезут 3 связки, при войне двора — 1. Курс лоции даёт ещё одну для '+extra+'.</p>';
}
export function shoalPanel(w:World,p:Person){
  const f=court(w);
  if(!f||!fromCrew(w,p,f)||p.race!=='siren')return '';
  if(f.shoal)return '<p class="mini">По следам лоции · '+(next(f.shoal)?'почта в пути':'история почты завершена')+'.</p>';
  const why=gate(w,p,f);
  const people=why?[]:family(w,p);
  return '<section class="box" id="shoal-find"><b>'+title+'</b>'+
    '<p>Третий проход обнажил ребро старого судна. На отливе можно поднять сундук и передать его родным. На берегу нужен знакомый родственник от 16 лет.</p>'+
    (why?'<div class="mini">'+why+'</div>':people.length?
      '<label>Кому доверить почту<select id="shoal-reader">'+people.map(q=>
        '<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('')+
      '</select></label><p class="mini">Один сундук на весь берег. Ответ в '+(w.year+1)+' г. Без доверия родные могут отказаться.</p>'+
      '<button data-shoal-find="'+f.id+'" data-year="'+w.year+'">Поднять сундук · −12 водной энергии, −6 сил</button>':
      '<p class="mini">Пока некому передать письма.</p>')+'</section>';
}
export function shoalInbox(w:World,p:Person){
  const f=court(w),s=f?.shoal;
  if(!f||!s||!party(p,s))return '';
  const due=next(s);
  const action=(key:Answer,label:string)=>'<button data-shoal-read="'+key+'" data-court="'+s.court+'" data-year="'+s.year+'">'+label+'</button>';
  const prompt=available(w,p,s);
  return '<details class="box" id="shoal-letter"'+(prompt?' open':'')+'><summary>'+title+' · '+s.year+' г.</summary>'+
    '<p>На конвертах нет имён. Вместо адресов — рисунки окон и зарубки, до которых доходила вода.</p>'+
    (s.reply?'<p>'+s.reply.year+' г. · '+replies[s.reply.kind]+'</p>':'')+
    (s.voyage?'<p>'+s.voyage.year+' г. · '+voyageText(s.voyage)+'</p>':'')+
    (s.end?'<p>'+s.end.year+' г. · '+result(s,true)+'</p>':'')+
    (prompt?'<p>К вечеру почтовые печати промокнут. Реши до конца года.</p>'+forecast(f)+
      action('square','Прочесть на площади · достаток +2 за связку')+
      action('door','Разнести по домам · опасность −3 за связку')+
      action('closed','Вернуть сундук морю · завершить историю'):
      due?'<p class="mini">'+due.detail+' · '+due.date+' г.</p>':'')+'</details>';
}

export function validateShoal(w:World){
  const fail=()=>{throw Error('Повреждена история почты на мели');};
  const bounded=(v:number,limit:number)=>Number.isFinite(v)&&v>=0&&v<=limit;
  for(const f of w.factions.values()){
    const s=f.shoal;
    if(s===undefined)continue;
    if(!s||f.key!=='tide'||s.court!==f.id||!Number.isSafeInteger(s.year)||s.year>w.year||
       !f.chart?.pact?.passages[2]||s.year<=f.chart.pact.passages[2].year||coastalTide(w,s.year)!==0)return fail();
    const p=w.people.get(s.finder),q=w.people.get(s.reader);
    if(!p||!q||p===q||p.race!=='siren'||!fromCrew(w,p,f)||[p,q].some(x=>
       x.born+16>s.year||(x.died??Infinity)<s.year))return fail();
    const age=w.year-s.year,a=s.reply,v=s.voyage,e=s.end;
    if(a===undefined){
      if(age>=2 || v!==undefined || e!==undefined)return fail();
      continue;
    }
    if(!a||typeof a.kind!=='string'||!Object.prototype.hasOwnProperty.call(replies,a.kind)||typeof a.manual!=='boolean'||a.year>w.year||
       a.year!==s.year+1 && !(a.year===s.year+2&&(a.kind==='silent'||a.kind==='lost')) ||
       (a.kind==='silent'&&(a.manual||a.year!==s.year+2)) ||
       (a.kind==='lost'?a.manual||q.died==null||q.died>a.year:(q.died??Infinity)<a.year))return fail();
    const k=route(s);
    if(!k || age<2){
      if(v!==undefined||e!==undefined)return fail();
      continue;
    }
    if(!v||v.year!==s.year+2||typeof v.war!=='boolean'||v.bundles!==bundles(f,k,v.war))return fail();
    if(age<5?e!==undefined:!e||e.year!==s.year+5||!bounded(e.gain,v.bundles*(k==='square'?2:3))||
       !bounded(e.trust,2*v.bundles))return fail();
  }
}

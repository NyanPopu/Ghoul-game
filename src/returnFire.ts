import type {World,Person} from './types';
import type {FrostTrail} from './frostTrail';
import {clamp} from './core';
import {esc} from './journal';
import {addRel,getRel} from './model';
import {sharePortion} from './frostTrail';
import {cacheGate,localStock} from './winterCache';

const title='Обратная тропа';
const endings={
  shared:'У сторожки снова дым. На этот раз огонь развёл ученик.',
  reserve:'Поделиться не вышло. Без свободной порции у огня не собираются.',
  enough:'В окне горит свет, на столе стоит похлёбка. Проводнику всего хватает.',
  hurt:'Памяти об уроке не хватило, чтобы снова довериться проводнику.',
  apart:'К сторожке вели следы только с одной стороны.',
  lost:'Снег засыпал тропу. У огня осталась одна кружка.',
  kept:'Дверца тайника осталась закрытой.',
  missed:'Оттепель смыла следы до встречи.'
};
type End=keyof typeof endings;
export type ReturnFire={
  year:number;
  end?:{kind:End;year:number;auto:boolean;stored?:number;relief?:number;guideRelief?:number};
};
type Student=Person&{nature:{frost:FrostTrail}};
function trained(p:Person):p is Student{
  return p.nature?.frost?.end?.kind==='learned';
}
function blocked(w:World,p:Student,q:Person):End|undefined{
  const t=p.nature.frost;
  if(p.died!=null||q.died!=null)return 'lost';
  if(p.location!==t.region||q.location!==t.region||!getRel(p,q.id)?.met||!getRel(q,p.id)?.met||
    (p.jailedUntil??0)>w.year||(q.jailedUntil??0)>w.year)return 'apart';
  if(q.needs.hunger<11)return 'enough';
  if(localStock(w,p)<2||cacheGate(w,p,'take'))return 'reserve';
}
function willing(p:Student,q:Person){
  const link=getRel(p,q.id)!;
  return link.trust-link.grudge+(p.nature.frost.path==='meal'?10:0)>=45;
}
function complete(w:World,p:Student,q:Person,kind:End,auto:boolean){
  const t=p.nature.frost,r=p.nature.returnFire!;
  const end:NonNullable<ReturnFire['end']>={year:w.year,kind,auto};
  let message=endings[kind];
  if(kind==='shared'){
    const served=sharePortion(w,p,q);
    if(typeof served==='string')return served;
    Object.assign(end,served);
    message+=' Порция '+served.stored+' г. Голод ученика −'+served.relief+', проводника −'+served.guideRelief+'. Доверие проводника +10.';
  }
  r.end=end;
  w.history.push({year:w.year,type:'Северная тропа',title,text:message,people:[p.id,q.id],
    frost:{start:t.start,region:t.region,step:'return-'+kind,...(end.stored!=null?{stored:end.stored}:{})}});
  return message;
}
export function tickFire(w:World,lines:string[]=[]){
  for(const p of w.people.values()){
    if(!trained(p))continue;
    const t=p.nature.frost,q=w.people.get(t.guide)!;
    advanceSign(w,p,q,lines);
    tickCup(w,p,lines);
    const due=t.end!.year+1;
    const r=p.nature.returnFire;
    if(r?.end||(!r&&w.year!==due))continue;
    let message:string;
    if(r){
      if(w.year!==due+1)continue;
      message=complete(w,p,q,p.died!=null||q.died!=null?'lost':'missed',false);
    }else{
      p.nature.returnFire={year:w.year};
      const reason=blocked(w,p,q);
      if(p.id===w.playerId&&reason!=='lost'){
        lines.push(title+' · До оттепели можно разделить припасы с проводником.');
        continue;
      }
      message=complete(w,p,q,reason??(willing(p,q)?'shared':'hurt'),true);
    }
    if(w.playerId===p.id||w.playerId===q.id)lines.push(title+' · '+message);
  }
}
function canChoose(w:World,p:Student){
  const r=p.nature.returnFire;
  return p.id===w.playerId&&w.people.get(p.id)===p&&p.died==null&&!w.pending&&r?.year===w.year&&!r.end;
}
export function fireChoice(w:World,p:Person,start:number,guide:number,action:string){
  if(!trained(p)||!canChoose(w,p)||p.nature.frost.start!==start||p.nature.frost.guide!==guide||
    (action!=='give'&&action!=='keep'))return 'Решение недоступно.';
  const q=w.people.get(guide)!;
  if(action==='keep')return complete(w,p,q,'kept',false);
  const reason=blocked(w,p,q);
  if(reason)return endings[reason];
  return complete(w,p,q,'shared',false);
}
function firesFor(w:World,person:Person){
  const students:Student[]=[];
  for(const p of w.people.values()){
    if(!trained(p))continue;
    const t=p.nature.frost;
    if(person===p||t.guide===person.id&&p.nature.returnFire?.end)students.push(p);
  }
  return students;
}
export function fireDue(w:World,person:Person){
  for(const p of firesFor(w,person)){
    if(canChoose(w,p))return {date:w.year,detail:'Решить, делиться ли запасами'};
    if(p===person&&p.nature.frost.end!.year===w.year)return {date:w.year+1,detail:'Оставь две свежие порции у сторожки'};
    if(p.nature.returnFire?.end?.year===w.year)return {date:w.year,detail:'Что произошло у сторожки'};
  }
}
export function firePanel(w:World,person:Person){
  const letters=cups(w,person).map(p=>cupPanel(w,p,person));
  for(const p of firesFor(w,person)){
    const t=p.nature.frost,r=p.nature.returnFire;
    if(!r&&w.year!==t.end!.year)continue;
    const q=w.people.get(t.guide)!;
    const button=(act:string,label:string)=>'<button data-fire-choice="'+act+'" data-guide="'+t.guide+'" data-start="'+t.start+'">'+label+'</button>';
    let body='';
    if(r?.end){
      const e=r.end;
      body='<b>'+e.year+' г. · '+(e.auto?'Без участия игрока':'Итог встречи')+'</b><p>'+endings[e.kind]+'</p>';
      if(e.kind==='shared')body+='<small>Порция '+e.stored+' г. · голод ученика −'+e.relief+', проводника −'+e.guideRelief+'. Доверие проводника +10.</small>';
    }else{
      body='<p>На ветке у сторожки две кружки. Теперь твой черёд развести огонь и позвать проводника к столу.</p>'+
        '<small>Нужны две свежие порции в месте урока и одна свободная выдача. Последняя порция остаётся у тебя. Голод проводника от 11.</small>';
      if(canChoose(w,p)){
        const reason=blocked(w,p,q);
        const why=reason==='reserve'?cacheGate(w,p,'take')||'Нужно минимум две свежие порции в тайнике.':reason?endings[reason]:'';
        body+='<p>В местном тайнике · '+localStock(w,p)+'</p>'+
          (reason?'<small>'+why+'</small>':button('give','Разделить порцию · голод обоих до −11, доверие +10'))+
          button('keep','Сберечь запасы');
      }else body+='<b>Встреча в '+(t.end!.year+1)+' г.</b>';
    }
    letters.push('<article><small>Урок '+t.start+' г. · '+(p===person?'у проводника':'с учеником №'+p.id)+'</small>'+body+'</article>'+signView(w,p,person));
  }
  return letters.length?'<details id="return-fire" class="box return-fire"><summary>'+title+'</summary>'+letters.join('')+'</details>':'';
}
export function validateFire(w:World){
  const bad=()=>{throw Error('Повреждены сведения об обратной тропе');};
  for(const p of w.people.values()){
    const cup=p.nature?.cup;
    if(cup!==undefined){if(!trained(p))return bad();checkCup(w,p,cup,bad);}
    const s=p.nature?.lodgeSign;
    if(s!==undefined){if(!trained(p))return bad();checkSign(w,p,s,bad);}
    const r=p.nature?.returnFire;
    if(r===undefined)continue;
    if(!r||!trained(p)||r.year!==p.nature.frost.end!.year+1||r.year>w.year)return bad();
    const t=p.nature.frost,q=w.people.get(t.guide)!;
    const e=r.end;
    if(e===undefined){if(w.year!==r.year)return bad();continue;}
    const death=Math.min(p.died??Infinity,q.died??Infinity);
    if(!e||!Number.isSafeInteger(e.year)||e.year>w.year||e.year<r.year||e.year>r.year+1||
      typeof e.kind!=='string'||!Object.prototype.hasOwnProperty.call(endings,e.kind)||typeof e.auto!=='boolean'||
      (e.kind==='lost'?death>e.year:death<e.year)||
      (e.year>r.year?(e.auto||e.kind!=='lost'&&e.kind!=='missed'):
        e.auto?(e.kind==='kept'||e.kind==='missed'):e.kind!=='kept'&&e.kind!=='shared'))return bad();
    if(e.kind==='shared'){
      if(!Number.isSafeInteger(e.stored)||e.stored!<r.year-2||e.stored!>r.year||e.stored===t.stored||
        !(e.relief!>0&&e.relief!<=11)||!Number.isFinite(e.relief)||e.guideRelief!==11||
        (p.nature.cacheUseYear??-Infinity)<r.year||(p.nature.cacheDepositYear??-Infinity)<e.stored!||
        p.nature.winterCaches?.some(c=>c.stored.includes(e.stored!)))return bad();
    }else if(e.stored!==undefined||e.relief!==undefined||e.guideRelief!==undefined)return bad();
  }
}


const signTitle='Знак у сторожки';
const marks={warning:'У края леса треснул лёд. Проверь каждый шаг.',lesson:'Вырезаны две кружки. За этим столом тебя ждали.'};
const endingsSign={
 read:'Знак прочитан.',away:'Снег скрыл знак до возвращения ученика.',
 blank:'На косяке не осталось зарубки.',lost:'Ученик не вернулся к сторожке.',missed:'Оттепель стёрла знак.'
};
type Mark=keyof typeof marks;
type SignEnd=keyof typeof endingsSign;
export type LodgeSign={year:number;mark?:Mark;auto?:boolean;end?:{kind:SignEnd;year:number;gain:number}};
function here(w:World,p:Student,x:Person){
 return x.died==null&&x.location===p.nature.frost.region&&(x.jailedUntil??0)<=w.year;
}
function signRecord(w:World,p:Student,step:string,text:string){
 const t=p.nature.frost;
 w.history.push({year:w.year,type:'Северная тропа',title:signTitle,text,people:[p.id,t.guide],frost:{start:t.start,region:t.region,step}});
 return text;
}
function write(w:World,p:Student,s:LodgeSign,mark:Mark,auto:boolean){
 s.mark=mark;s.auto=auto;
 return signRecord(w,p,'mark-'+mark,marks[mark]+' Прочесть можно в '+(s.year+1)+' г.');
}
function readText(s:LodgeSign){
 const e=s.end!;
 return endingsSign[e.kind]+(e.kind==='read'?(s.mark==='warning'?' Самоконтроль +':' Человечность +')+Number(e.gain.toFixed(2))+'.':'');
}
function closeSign(w:World,p:Student,s:LodgeSign,kind:SignEnd){
 let gain=0;
 if(kind==='read'){
  const warning=s.mark==='warning',before=warning?p.stats.selfControl:(p.gauges.humanityG??p.stats.humanity);
  const after=clamp(before+(warning?8:6));gain=after-before;
  if(warning)p.stats.selfControl=after;else if(p.gauges.humanityG!=null)p.gauges.humanityG=after;else p.stats.humanity=after;
  p.memories.push(w.year+' · '+marks[s.mark!]);
 }
 s.end={kind,year:w.year,gain};
 return signRecord(w,p,'sign-'+kind,readText(s));
}
function advanceSign(w:World,p:Student,q:Person,lines:string[]){
 const meal=p.nature.returnFire?.end;
 if(meal?.kind!=='shared')return;
 let s=p.nature.lodgeSign;
 if(!s&&w.year===meal.year+1)s=p.nature.lodgeSign={year:w.year};
 if(!s||s.end)return;
 let msg='';
 if(p.died!=null)msg=closeSign(w,p,s,'lost');
 else if(w.year===s.year){
  if(s.mark)return;
  if(q.died!=null)msg=closeSign(w,p,s,'blank');
  else if(q.id===w.playerId)msg='До весны можно оставить знак у места урока.';
  else{
   const r=getRel(q,p.id),danger=w.regions.find(x=>x.id===p.nature.frost.region)!.danger;
   msg=here(w,p,q)&&r&&r.trust-r.grudge>=30?write(w,p,s,danger>=40?'warning':'lesson',true):closeSign(w,p,s,'blank');
  }
 }else if(!s.mark)msg=closeSign(w,p,s,'blank');
 else if(w.year>s.year+1)msg=closeSign(w,p,s,'missed');
 else if(w.playerId===p.id)msg='До весны вернись к месту урока и прочти знак.';
 else msg=closeSign(w,p,s,here(w,p,p)?'read':'away');
 if(msg&&(w.playerId===p.id||w.playerId===q.id))lines.push(signTitle+' · '+msg);
}
export function signChoice(w:World,x:Person,id:number,guide:number,start:number,year:number,act:string){
 const p=w.people.get(id),no='Этот знак сейчас недоступен.';
 if(!p||!trained(p)||p.nature.frost.start!==start||p.nature.frost.guide!==guide||w.year!==year||w.pending||
    w.playerId!==x.id||w.people.get(x.id)!==x||p.died!=null||!here(w,p,x))return no;
 const s=p.nature.lodgeSign;if(!s||s.end)return no;
 if(x.id===guide&&year===s.year&&!s.mark&&(act==='warning'||act==='lesson'))return write(w,p,s,act,false);
 if(x===p&&year===s.year+1&&s.mark&&act==='read')return closeSign(w,p,s,'read');
 return no;
}
export function signDates(w:World,x:Person){
 return firesFor(w,x).flatMap(p=>{
  const s=p.nature.lodgeSign;
  if(!s||s.end&&s.end.year!==w.year)return [];
  return [{date:s.end?.year??s.year+Number(!!s.mark),title:signTitle,detail:'Урок '+p.nature.frost.start+' г. · '+(s.end?'Итог':s.mark?'Чтение':'Решение проводника'),tab:'activities' as const,selector:'#lodge-'+p.id}];
 });
}
function signView(w:World,p:Student,x:Person){
 const s=p.nature.lodgeSign,t=p.nature.frost;if(!s)return '';
 const b=(act:string,label:string)=>'<button data-lodge-act="'+act+'" data-student="'+p.id+'" data-guide="'+t.guide+'" data-start="'+t.start+'" data-year="'+w.year+'">'+label+'</button>';
 const home=esc(w.regions.find(a=>a.id===t.region)!.name);
 let html='<article id="lodge-'+p.id+'"><b>'+signTitle+' · '+home+'</b>';
 if(s.mark&&(x!==p||s.end?.kind==='read'))html+='<p>'+marks[s.mark]+'</p>';
 if(s.end)html+='<p>'+s.end.year+' г. · '+readText(s)+'</p>';
 else if(!s.mark&&x.id===t.guide)html+='<p>До весны оставь послание. Ученик сможет прочесть его через год, даже если припасы закончатся.</p>'+
    (here(w,p,x)&&!w.pending?b('warning','Предупредить · до +8 самоконтроля')+b('lesson','Напомнить об уроке · до +6 человечности'):'Вернись к сторожке на свободе и заверши текущие дела.');
 else if(s.mark&&x===p&&s.year+1===w.year)html+='<p>У старого тайника осталась зарубка. До оттепели её ещё видно.</p>'+
    (here(w,p,p)&&!w.pending?b('read','Прочесть знак'):'Вернись в регион урока и заверши текущие дела.');
 else html+='<p>'+(s.mark?'Чтение в '+(s.year+1)+' г.':'Проводник ещё может оставить знак.')+'</p>';
 return html+'</article>';
}
function checkSign(w:World,p:Student,s:LodgeSign,bad:()=>never){
 const meal=p.nature.returnFire?.end,q=w.people.get(p.nature.frost.guide)!;
 if(!s||meal?.kind!=='shared'||s.year!==meal.year+1||s.year>w.year)return bad();
 const e=s.end;
 if(s.mark!==undefined){
  if(!Object.keys(marks).includes(s.mark)||typeof s.auto!=='boolean'||s.year>Math.min(q.died??Infinity,p.died??Infinity))return bad();
 }else if(s.auto!==undefined)return bad();
 if(e===undefined){if(w.year>s.year+Number(!!s.mark))return bad();return;}
 if(!e||!Object.keys(endingsSign).includes(e.kind)||!Number.isInteger(e.year)||e.year<s.year||e.year>Math.min(w.year,s.year+2)||
   !Number.isFinite(e.gain)||e.gain<0||e.gain>(e.kind==='read'?(s.mark==='warning'?8:6):0)||
   (e.kind==='read'||e.kind==='away')&&(!s.mark||e.year!==s.year+1||e.year>(p.died??Infinity))||
   e.kind==='blank'&&(s.mark||e.year>s.year+1)||e.kind==='missed'&&(!s.mark||e.year!==s.year+2)||
   e.kind==='lost'&&(p.died??Infinity)>e.year)return bad();
}


const cupTitle='Вторая кружка';
const replies={
 carve:'На ручке теперь две звёздочки. У семьи появился свой знак.',
 stay:'«Не уходи, пока не погаснут угли». Они досидели до рассвета.',
 refuse:'Вторая кружка осталась на полке. Решение ребёнка приняли без спора.',
 apart:'За зиму дороги семьи разошлись.',loss:'У огня оставили пустое место.',quiet:'Снег растаял до ответа.'
};
type Reply=keyof typeof replies;
export type Cup={child:number;year:number;end?:{kind:Reply;year:number;auto:boolean;trust:number;fear:number}};
function canJoin(w:World,p:Student,k:Person){
 return p!==k&&p.children.includes(k.id)&&k.parents.includes(p.id)&&w.year-k.born>=6&&here(w,p,k)&&here(w,p,p)&&
   !!getRel(p,k.id)?.met&&!!getRel(k,p.id)?.met;
}
function guests(w:World,p:Student){
 const e=p.nature.lodgeSign?.end;
 if(p.nature.cup||p.id!==w.playerId||w.pending||e?.kind!=='read'||e.year!==w.year)return [];
 return p.children.flatMap(id=>{const k=w.people.get(id);return k&&canJoin(w,p,k)?[k]:[]});
}
function cupText(c:Cup){
 if(!c.end)return 'Ответ у огня в '+(c.year+1)+' г.';
 const e=c.end;
 return replies[e.kind]+(e.trust?' Доверие +'+e.trust+'.':'')+(e.fear?' Страх −'+e.fear+'.':'');
}
function cupLog(w:World,p:Student,c:Cup){
 const t=p.nature.frost,text=cupText(c);
 w.history.push({year:w.year,type:'Семья',title:cupTitle,text,people:[p.id,c.child],
  frost:{region:t.region,start:t.start,step:'cup-'+(c.end?.kind??'ask')}});
 return text;
}
function resolveCup(w:World,p:Student,k:Person,c:Cup,kind:Reply,auto:boolean){
 const link=getRel(k,p.id),trust=link?.trust??0,fear=link?.fear??0;
 if(kind==='carve'||kind==='stay'){
  addRel(k,p,w.year,kind==='carve'?{trust:8}:{trust:3,fear:-12});
  addRel(p,k,w.year,{respect:4});
 }
 c.end={kind,year:w.year,auto,trust:Number(((link?.trust??0)-trust).toFixed(2)),fear:Number((fear-(link?.fear??0)).toFixed(2))};
 for(const a of [k,p])if(a.died==null)a.memories.push(w.year+' · '+replies[kind]);
 return cupLog(w,p,c);
}
function tickCup(w:World,p:Student,lines:string[]){
 const c=p.nature.cup;if(!c||c.end||w.year<=c.year)return;
 const k=w.people.get(c.child)!;
 let kind:Reply;
 if(p.died!=null||k.died!=null)kind='loss';
 else if(w.year>c.year+1)kind='quiet';
 else if(!canJoin(w,p,k))kind='apart';
 else if(w.playerId===k.id){lines.push(cupTitle+' · У огня ждут твоего ответа.');return}
 else{
  const r=getRel(k,p.id)!;
  kind=r.trust-r.grudge<25?'refuse':r.fear>=20||r.trust<55?'stay':'carve';
 }
 const text=resolveCup(w,p,k,c,kind,true);
 if(p.id===w.playerId||k.id===w.playerId)lines.push(cupTitle+' · '+text);
}
export function cupChoice(w:World,x:Person,id:number,child:number,start:number,year:number,act:string){
 const p=w.people.get(id),k=w.people.get(child),no='Сейчас это невозможно.';
 if(!p||!k||!trained(p)||p.nature.frost.start!==start||w.year!==year||w.pending||
    x.id!==w.playerId||w.people.get(x.id)!==x||!canJoin(w,p,k))return no;
 if(act==='ask'&&x===p&&guests(w,p).includes(k)){
  p.nature.cup={child,year};
  return cupLog(w,p,p.nature.cup);
 }
 const c=p.nature.cup;
 if(!c||c.end||c.child!==x.id||k!==x||w.year!==c.year+1||!['carve','stay','refuse'].includes(act))return no;
 return resolveCup(w,p,k,c,act as Reply,false);
}
function cups(w:World,x:Person){
 return [x.id,...x.parents].flatMap(id=>{
  const p=w.people.get(id);
  if(!p||!trained(p))return [];
  const c=p.nature.cup;
  return (x===p?!!c||guests(w,p).length:c?.child===x.id)?[p]:[];
 });
}
export function cupDates(w:World,x:Person){
 return cups(w,x).flatMap(p=>{
  const c=p.nature.cup;
  if(c?.end&&c.end.year!==w.year)return [];
  return [{date:c?.end?.year??(c?c.year+1:w.year),title:cupTitle,detail:c?cupText(c):'Пригласить ребёнка',tab:'activities' as const,selector:'#cup-'+p.id}];
 });
}
function cupPanel(w:World,p:Student,x:Person){
 const c=p.nature.cup,t=p.nature.frost;
 const btn=(id:number,act:string,label:string)=>'<button data-cup-action="'+act+'" data-owner="'+p.id+'" data-child="'+id+'" data-start="'+t.start+'" data-year="'+w.year+'">'+label+'</button>';
 let body='<article id="cup-'+p.id+'"><b>'+cupTitle+' · '+esc(w.regions.find(a=>a.id===t.region)!.name)+'</b>';
 if(!c){
  body+='<p>Выбери одного ребёнка от 6 лет. Следующей зимой вам обоим нужно быть здесь. Припасы останутся в тайнике.</p>'+
    guests(w,p).map(k=>btn(k.id,'ask','Пригласить к огню · №'+k.id)).join('');
 }else{
  body+='<p>Родитель №'+p.id+' · ребёнок №'+c.child+'</p><p>'+cupText(c)+'</p>';
  if(!c.end&&x.id===c.child&&w.year===c.year+1){
   body+=canJoin(w,p,x)&&!w.pending?'<p>На столе лежит гладкая деревянная кружка. Что ты хочешь сделать?</p>'+
    btn(x.id,'carve','Вырезать звёзды · до +8 доверия')+btn(x.id,'stay','Попросить остаться · до −12 страха и +3 доверия')+
    btn(x.id,'refuse','Отказаться без штрафа'):'Для ответа вернитесь к огню до конца года и завершите дела.';
  }
 }
 return body+'</article>';
}
function checkCup(w:World,p:Student,c:Cup,bad:()=>never){
 const k=w.people.get(c?.child),s=p.nature.lodgeSign?.end;
 if(!c||!k||k===p||s?.kind!=='read'||c.year!==s.year||!k.parents.includes(p.id)||!p.children.includes(k.id)||
    c.year<k.born+6||c.year>(k.died??Infinity))return bad();
 const e=c.end;
 if(e===undefined){if(w.year>c.year+1)return bad();return;}
 if(!e||!Object.keys(replies).includes(e.kind)||typeof e.auto!=='boolean'||e.year!==c.year+(e.kind==='quiet'?2:1)||e.year>w.year||
    !Number.isFinite(e.trust)||e.trust<0||e.trust>(e.kind==='carve'?8:e.kind==='stay'?3:0)||
    !Number.isFinite(e.fear)||e.fear<0||e.fear>(e.kind==='stay'?12:0)||
    (e.kind==='loss'?Math.min(p.died??Infinity,k.died??Infinity)>e.year:Math.min(p.died??Infinity,k.died??Infinity)<e.year))return bad();
}

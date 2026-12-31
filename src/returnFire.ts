import type {World,Person} from './types';
import type {FrostTrail} from './frostTrail';
import {getRel} from './model';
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
  const letters:string[]=[];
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
    letters.push('<article><small>Урок '+t.start+' г. · '+(p===person?'у проводника':'с учеником №'+p.id)+'</small>'+body+'</article>');
  }
  return letters.length?'<details id="return-fire" class="box return-fire"><summary>'+title+'</summary>'+letters.join('')+'</details>':'';
}
export function validateFire(w:World){
  const bad=()=>{throw Error('Повреждены сведения об обратной тропе');};
  for(const p of w.people.values()){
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

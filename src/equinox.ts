import {ancestors} from './family';
import {clamp} from './core';
import {esc} from './journal';
import {market} from './markets';
import type {World,Person,Faction} from './types';

type Side='sun'|'moon';
type Plan='grove'|'fair';
type Mark={side:Side;year:number;worker:number;region:string};
type Vote={year:number;region:string;resident?:number;pick:Plan;reason:keyof typeof reasons};
type Effect={region:string;safer:number;richer:number};
type Petition={
  year:number;author:number;wish:Plan;votes:Vote[];
  bridge?:{year:number;weaver:number};
  result?:{year:number;sites:Effect[]};
};
export type Equinox={road?:Road;court:number;marks:Mark[];petition?:Petition};
const names={grove:'Заповедная тропа',fair:'Ночная ярмарка'};
const sides={sun:'Светлый',moon:'Тёмный'};
const reasons={
  danger:'Жители просят укрытия от опасности.',
  war:'На границе неспокойно. Первым делом нужно убежище.',
  peace:'Делегату хочется тишины вдали от толпы.',
  stalls:'В городе пустеют лавки. Здесь ждут купцов.',
  wish:'Предложение двора получило поддержку.'
};
function court(w:World){return [...w.factions.values()].find(f=>f.key==='court')}
function report(w:World,f:Faction,text:string,people:number[]){
  w.history.push({year:w.year,title:'Три весны',type:'Решение двора',text,people,equinoxId:f.id});
  f.history.push(w.year+' · '+text);
}
export function stampOrder(w:World,p:Person,side:Side,region:string){
  const f=court(w);
  if(!f)return;
  const book=f.equinox??={court:f.id,marks:[]};
  if(book.marks.some(m=>m.side===side))return;
  book.marks.push({year:w.year,worker:p.id,side,region});
}
function deny(w:World,p:Person,b:Equinox,bridge:boolean){
  if(w.people.get(p.id)!==p||p.id!==w.playerId||p.race!=='fairy'||p.died!=null||w.pending||
     (p.jailedUntil??-Infinity)>w.year)return 'Совет сейчас недоступен.';
  if(w.year-p.born<16||p.gauges.courtRep<40)return 'Нужны возраст 16+ и авторитет 40.';
  if(!b.marks.some(m=>m.region===p.location))return 'Приезжай в один из двух регионов.';
  if(p.needs.energy<10||p.gauges.fairyDust<(bridge?22:12))return 'Не хватает энергии или пыльцы.';
  return '';
}
const divided=(a:Petition)=>a.votes.length===2&&a.votes[0].pick!==a.votes[1].pick;
export function callEquinox(w:World,p:Person,id:number,year:number,act:string){
  const f=w.factions.get(id),b=f?.equinox,bridge=act==='bridge';
  const unavailable='Заседание уже закрыто.';
  if(!f||f.key!=='court'||b?.court!==id||b.marks.length!==2||year!==w.year)return unavailable;
  const err=deny(w,p,b,bridge);
  if(err)return err;
  const a=b.petition;
  if(act==='lanterns'||act==='walls'){
    if(!a?.result||b.road||w.year-p.born<18||!descendant(w,p,a))return unavailable;
    p.gauges.fairyDust-=12;p.needs.energy-=10;
    b.road={by:p.id,year:w.year,plan:act};
    return roadNote(w,f,b.road,act==='walls'?'Дворы зовут прежних делегатов заложить сторожевые сады.':'Дворы зовут прежних делегатов зажечь путевые фонари.');
  }
  if(bridge){
    if(!a||a.bridge||a.result||!divided(a)||w.year!==a.year+2)return unavailable;
    a.bridge={weaver:p.id,year:w.year};
    p.gauges.fairyDust-=22;
    p.needs.energy-=10;
    const text='Голоса разошлись. Между лесом и площадью сплетён мост из пыльцы.';
    report(w,f,text,[p.id]);
    return text;
  }
  if(a||act!=='grove'&&act!=='fair')return unavailable;
  b.petition={year:w.year,author:p.id,wish:act,votes:[]};
  p.gauges.fairyDust-=12;
  p.needs.energy-=10;
  const text='Первый лист лёг на стол совета. Предложение «'+names[act]+'».';
  report(w,f,text,[p.id]);
  return text;
}
function decide(w:World,a:Petition,region:string):Vote{
  const {r,war}=market(w,region);
  // A locality retains its seat even when the previous witness dies or moves.
  const q=[...w.people.values()].filter(q=>q.id!==w.playerId&&q.id!==a.author&&
    q.location===region&&q.died==null&&w.year-q.born>=16&&q.race!=='ghost'&&
    (q.jailedUntil??-Infinity)<=w.year&&!a.votes.some(v=>v.resident===q.id))
    .sort((x,y)=>y.rep.people-x.rep.people||x.id-y.id)[0];
  const reason=war||r!.claim?'war':r!.danger>=55?'danger':q&&q.stats.stability<40?'peace':r!.wealth<45?'stalls':'wish';
  const pick=reason==='wish'?a.wish:reason==='stalls'?'fair':'grove';
  if(q)q.memories.push(w.year+' · Мой голос на совете за проект «'+names[pick]+'».');
  return {year:w.year,region,pick,reason,...(q?{resident:q.id}:{})};
}
function limits(a:Petition,i:number){
  // If the council splits, each side gets its local choice. A bridge shares both benefits.
  const win=a.votes[i].pick,extra=a.bridge?4:0;
  return {safer:win==='grove'?9:extra,richer:win==='fair'?9:extra};
}
function siteText(w:World,s:Effect){
  return w.regions.find(r=>r.id===s.region)!.name+' · опасность −'+s.safer+', достаток +'+s.richer;
}
export function tickEquinox(w:World,lines:string[]){
  const f=court(w),b=f?.equinox,a=b?.petition;
  if(f&&b?.road&&a?.result)reunion(w,f,a,b.road,lines);
  if(!f||!b||!a||a.result||w.year!==a.year+1+a.votes.length)return;
  let text:string;
  if(a.votes.length<2){
    const vote=decide(w,a,b.marks[a.votes.length].region);
    a.votes.push(vote);
    text=w.regions.find(r=>r.id===vote.region)!.name+' выбирает «'+names[vote.pick]+'». '+reasons[vote.reason];
    if(divided(a))text+=' До смены года феи могут сплести мост.';
    report(w,f,text,vote.resident==null?[]:[vote.resident]);
  }else{
    const sites=a.votes.map((vote,i)=>{
      const r=w.regions.find(item=>item.id===vote.region)!;
      const {danger,wealth}=r,gain=limits(a,i);
      r.danger=clamp(danger-gain.safer);
      r.wealth=clamp(wealth+gain.richer);
      const site={region:r.id,safer:danger-r.danger,richer:r.wealth-wealth};
      r.history.push(w.year+' · '+names[vote.pick]+' · '+siteText(w,site));
      return site;
    });
    a.result={year:w.year,sites};
    text=(a.bridge?'Ночью на мосту зажглись фонари. ':divided(a)?'Каждое место выбрало свой путь. ':'Оба двора договорились. ')+sites.map(s=>siteText(w,s)).join('. ')+'.';
    report(w,f,text,[...new Set([a.author,...(a.bridge?[a.bridge.weaver]:[])])]);
  }
  lines.push('Три весны · '+text);
}
export function equinoxPanel(w:World,p:Person){
  if(p.race!=='fairy')return '';
  const f=court(w);
  if(!f)return '';
  const b=f.equinox,a=b?.petition;
  const region=(id:string)=>esc(w.regions.find(r=>r.id===id)!.name);
  const control=(key:string,label:string)=>'<button data-equinox="'+key+'" data-assembly="'+f.id+'" data-year="'+w.year+'">'+label+'</button>';
  let text='<h3>Три весны</h3><p>Два двора хотят открыть старую дорогу. На что потратить чары?</p>';
  text+='<div class="equinox-sides">'+(['sun','moon'] as const).map(side=>{
    const mark=b?.marks.find(m=>m.side===side);
    return '<div><b>'+sides[side]+'</b><br>'+(mark?region(mark.region)+' · '+mark.year+' г.':'Выполни поручение')+'</div>';
  }).join('')+'</div>';
  if(!b||b.marks.length!==2)text+='<small>Нужно по одному новому поручению каждого двора. Первые две отметки останутся в книге даже после смены героя. Выбери двор в расовой практике.</small>';
  else if(!a){
    const why=deny(w,p,b,false);
    text+='<p>Два года жители будут голосовать по очереди. На третью весну тропа снизит опасность на 9, ярмарка поднимет достаток на 9. У каждого места свой голос.</p><small>Предложение · 12 пыльцы и 10 энергии.</small>'+
      (why?'<p>'+why+'</p>':control('grove','Предложить тропу')+control('fair','Предложить ярмарку'));
  }else{
    text+='<p>'+a.year+' г. · «'+names[a.wish]+'»</p>';
    text+=b.marks.map((m,i)=>{
      const v=a.votes[i];
      return '<article><b>'+(a.year+i+1)+' г. · '+region(m.region)+'</b><br>'+(v?(v.resident==null?'Сход жителей':'Местный делегат')+' · '+names[v.pick]+'. '+reasons[v.reason]:'Ожидается голос жителей.')+'</article>';
    }).join('');
    if(a.result)text+='<b>'+a.result.year+' г. · '+(a.bridge?'Мост из пыльцы':divided(a)?'Две дороги':'Общий путь')+'</b>'+a.result.sites.map(s=>'<p>'+esc(siteText(w,s))+'</p>').join('');
    else{
      text+='<small>Решение вступит в силу в '+(a.year+3)+' г.</small>';
      if(a.bridge)text+='<p>Мост готов. Два места поделятся чарами.</p>';
      else if(divided(a)){
        const why=deny(w,p,b,true);
        text+='<p>Голоса разделились. До конца года можно дать каждой стороне ещё 4 очка от соседнего проекта. Без моста останутся местные решения.</p>'+
          (why?'<small>'+why+'</small>':control('bridge','Сплести мост · 22 пыльцы, 10 энергии'));
      }
    }
  }
  if(b&&a?.result)text+=roadPanel(w,p,b,control);
  return '<section class="equinox">'+text+'</section>';
}
export function validateEquinox(w:World,orderRegion:(side:Side,year:number)=>string){
  const fail=()=>{throw Error('Повреждена книга двух дворов');};
  function valid(id:number,y:number,min:number){
    const p=w.people.get(id);
    return p&&p.race==='fairy'&&Number.isSafeInteger(y)&&y>=p.born+min&&y<=Math.min(w.year,p.died??Infinity);
  }
  for(const f of w.factions.values()){
    const b=f.equinox;
    if(b===undefined)continue;
    if(!b||b.court!==f.id||f.key!=='court'||!Array.isArray(b.marks)||!b.marks.length||b.marks.length>2)return fail();
    let last=-Infinity;
    for(const [i,m] of b.marks.entries()){
      if(!m||!valid(m.worker,m.year,14)||m.year<last||(m.side!=='sun'&&m.side!=='moon')||
        (w.people.get(m.worker)!.nature?.courtOrderYear??m.year)<m.year||
        !w.regions.some(r=>r.id===m.region)||orderRegion(m.side,m.year)!==m.region||
        i&&(m.side===b.marks[0].side||m.year===last&&m.worker===b.marks[0].worker))return fail();
      last=m.year;
    }
    const a=b.petition;
    const t=b.road;
    if(t!==undefined){
      if(!t||!a?.result||!valid(t.by,t.year,18)||t.year<a.result.year||!descendant(w,w.people.get(t.by)!,a)||
         !['lanterns','walls'].includes(t.plan))return fail();
      const elapsed=w.year-t.year;
      if(elapsed<1?t.roll!==undefined:!Array.isArray(t.roll)||t.roll.length!==2||
        t.roll.some((v,i)=>!v||typeof v.war!=='boolean'||!Object.keys(seats).includes(v.seat)||
          (v.seat==='absent')!==(a.votes?.[i]?.resident==null)))return fail();
      if(elapsed<3?t.gains!==undefined:!Array.isArray(t.gains)||t.gains.length!==2||
        t.gains.some(x=>!Number.isFinite(x)||x<0||x>power(t)))return fail();
    }
    if(a===undefined)continue;
    if(!a||b.marks.length!==2||!valid(a.author,a.year,16)||a.year<last||
      a.wish!=='grove'&&a.wish!=='fair'||!Array.isArray(a.votes)||a.votes.length!==Math.min(2,w.year-a.year))return fail();
    for(const [i,v] of a.votes.entries()){
      if(!v||v.year!==a.year+1+i||v.region!==b.marks[i].region||!Object.prototype.hasOwnProperty.call(reasons,v.reason)||
        v.pick!==(v.reason==='wish'?a.wish:v.reason==='stalls'?'fair':'grove'))return fail();
      if(v.resident!==undefined){
        const q=w.people.get(v.resident);
        if(!q||q.id===a.author||q.born+16>v.year||(q.died??Infinity)<v.year||i&&a.votes[0].resident===q.id)return fail();
      }
    }
    const k=a.bridge,end=a.result;
    if(k!==undefined&&(!k||k.year!==a.year+2||!valid(k.weaver,k.year,16)||!divided(a)))return fail();
    if(w.year<a.year+3){if(end!==undefined)return fail();continue;}
    if(!end||end.year!==a.year+3||!Array.isArray(end.sites)||end.sites.length!==2)return fail();
    for(const [i,s] of end.sites.entries()){
      const cap=limits(a,i);
      if(!s||s.region!==b.marks[i].region||!Number.isFinite(s.safer)||!Number.isFinite(s.richer)||
          s.safer<0||s.richer<0||s.safer>cap.safer||s.richer>cap.richer)return fail();
    }
  }
}

type Seat='absent'|'gone'|'away'|'here';
type Roll={seat:Seat;war:boolean};
type Road={by:number;year:number;plan:'lanterns'|'walls';roll?:Roll[];gains?:number[]};
const seats={absent:'место схода пустует',gone:'делегат умер',away:'делегат не приехал',here:'делегат вернулся'};
function descendant(w:World,p:Person,a:Petition){
  const ids=ancestors(w,p);
  return ids.has(a.author)||!!a.bridge&&ids.has(a.bridge.weaver);
}
function roadNote(w:World,f:Faction,t:Road,text:string){
  w.history.push({year:w.year,type:'Решение двора',title:'Обратная дорога',text,people:[t.by],equinoxId:f.id});
  f.history.push(w.year+' · '+text);
  return text;
}
function rollText(t:Road){
  return t.roll!.map((v,i)=>(i?'Второе':'Первое')+' место · '+seats[v.seat]+(v.war?', война':'')).join('. ')+'.';
}
function power(t:Road){
  return 2+t.roll!.reduce((sum,v)=>sum+(v.seat==='here'?(v.war?1:3):0),0);
}
function gainText(t:Road){
  return (t.plan==='walls'?'На крышах выросли сторожевые сады. Защита +':'Фонари указывают безопасный путь. Опасность −')+
    t.gains!.map(x=>Number(x.toFixed(2))).join(t.plan==='walls'?' и +':' и −')+'.';
}
function reunion(w:World,f:Faction,a:Petition,t:Road,lines:string[]){
  if(!t.roll&&w.year===t.year+1){
    t.roll=a.votes.map(v=>{
      const q=v.resident===undefined?undefined:w.people.get(v.resident);
      const seat:Seat=!q?'absent':q.died!=null?'gone':q.location!==v.region||(q.jailedUntil??-Infinity)>w.year?'away':'here';
      if(seat==='here')q!.memories.push(w.year+' · За старым столом снова нашлось место для меня.');
      return {seat,war:market(w,v.region).war};
    });
    lines.push(roadNote(w,f,t,rollText(t)));
  }else if(t.roll&&!t.gains&&w.year===t.year+3){
    const value=power(t);
    t.gains=a.votes.map(v=>{
      const r=market(w,v.region).r!;
      if(t.plan==='walls'){
        const before=r.guard??0;r.guard=clamp(before+value);return r.guard-before;
      }
      const before=r.danger;r.danger=clamp(before-value);return before-r.danger;
    });
    lines.push(roadNote(w,f,t,gainText(t)));
  }
}
function roadPanel(w:World,p:Person,b:Equinox,control:(k:string,l:string)=>string){
  const a=b.petition!,t=b.road;
  const title='<h3>Обратная дорога</h3>';
  if(!t){
    if(!descendant(w,p,a))return title+'<small>После совета созвать прежних делегатов сможет взрослый потомок автора или ткача моста.</small>';
    const why=w.year-p.born<18?'Дождись совершеннолетия.':deny(w,p,b,false);
    return title+'<p>На столе два старых приглашения. Через год вернутся только те делегаты, которые по-прежнему живут на месте. Через три года чары подействуют в обоих регионах.</p>'+
      '<small>12 пыльцы и 10 энергии. Сила чар от 2 до 8. Каждый участник добавит 3, во время войны — 1.</small>'+
      (why?'<p>'+why+'</p>':control('lanterns','Зажечь фонари · снизить опасность')+control('walls','Вырастить сады · усилить защиту'));
  }
  return title+'<b>'+t.year+' г. · '+(t.plan==='walls'?'Сторожевые сады':'Путевые фонари')+'</b>'+
    (t.roll?t.roll.map((s,i)=>'<p>'+esc(market(w,a.votes[i].region).r!.name)+' · '+seats[s.seat]+(s.war?', война':'')+'</p>').join(''):'<p>Перекличка в '+(t.year+1)+' г.</p>')+
    (t.gains?'<b>'+(t.year+3)+' г. · '+gainText(t)+'</b>':'<small>Чары вступят в силу в '+(t.year+3)+' г.'+(t.roll?' · сила '+power(t):'')+'</small>');
}
import type {World,Person,Region} from './types';
import {addRel,getRel} from './model';
import {landingFamily} from './landing';
import {esc} from './journal';

const title='Две скамьи';
const openings={
  peace:'«Тогда мы не смогли договориться. У воды теперь две скамьи. Если готовишь ответ, начни с того, что помнишь иначе».',
  work:'«На пристани осталось две скамьи. Давай запишем, что случилось с рекой, пока ещё можно спросить тех, кто там был».'
};
const endings={
  peace:'До темноты говорили о том, что помнили по-разному. Уходя, сдвинули скамьи вплотную.',
  work:'На спинке скамьи появился ряд насечек. Даже ребёнок теперь разберёт, как высоко стояла вода.',
  letter:'Два письма с разными рассказами легли в один конверт. В обоих нашлось место для другого.',
  apart:'К воде удалось прийти только порознь. На второй скамье осталась записка с обещанием беречь связь.',
  no:'В ответ пришла просьба дать время. Пустую скамью оставили на месте.',
  lost:'Встретиться уже не суждено. В щели между досками остался нетронутый конверт.',
  quiet:'Сезон прошёл. Ветер унёс со скамьи последнее сухое письмо.'
};
const effects={peace:'У обоих обида −20 и доверие +8',work:'У обоих уважение +10 и доверие +6',letter:'У обоих обида −8 и доверие +4',
  apart:'У обоих доверие +2',no:'Отказ принят',lost:'Память осталась в архиве',quiet:'Ответа не было'};
type Choice='meet'|'letter'|'no';
type End=keyof typeof endings;
export type Benches={
  region:string;year:number;from:number;to:number;kind:keyof typeof openings;reason:'key'|'help';
  choice?:Choice;result?:{year:number;kind:End;auto:boolean};
};
const valid=(s:string):s is Choice=>s==='meet'||s==='letter'||s==='no';
const ready=(w:World,p:Person)=>p.died==null&&w.year-p.born>=16&&(p.jailedUntil??-Infinity)<=w.year;
const here=(w:World,p:Person,r:Region)=>ready(w,p)&&p.location===r.id;
function helpers(r:Region){
  const s=r.landing!;
  return new Set([s.work?.by,s.extra?.by,s.reply?.choice==='stay'||s.reply?.choice==='map'?s.kin:undefined]);
}
function invite(w:World,r:Region):Benches|undefined{
  const s=r.landing!,k=r.landingKey;
  const returned=k?.result?.kind==='back'&&w.year===k.result.year+2;
  if(!returned&&w.year!==s.end!.year+3)return;
  const family=landingFamily(w,s);
  if(!returned&&k?.result?.kind==='back'&&family.has(k.guest)&&k.result.year+2>w.year)return;
  const writers=returned?[k!.guest]:[...helpers(r)];
  for(const id of writers){
    if(id===undefined||id===w.playerId||!family.has(id))continue;
    const a=w.people.get(id)!;
    if(!ready(w,a))continue;
    const targets=new Set(returned?[k!.giver]:[s.founder,s.kin,...a.children,...family]);
    for(const to of targets){
      if(to===id||!family.has(to))continue;
      const b=w.people.get(to)!,rel=getRel(a,to);
      if(!ready(w,b)||!rel?.met||!getRel(b,id)?.met||rel.fear>=60||rel.grudge>=75)continue;
      const patience=a.traits.some(t=>t==='loyal'||t==='kind')?10:0;
      if(rel.trust+patience<20)continue;
      const peace=returned||rel.grudge>=20||rel.trust<45;
      return {region:r.id,year:w.year,from:id,to,kind:peace?'peace':'work',reason:returned?'key':'help'};
    }
  }
}
function note(w:World,b:Benches,text:string,lines:string[]){
  const people=[b.from,b.to];
  w.history.push({year:w.year,type:'Семейная память',title,text,people,benchRegion:b.region});
  for(const id of people){
    const p=w.people.get(id)!;
    if(p.died==null){
      p.memories.push(w.year+' · '+text);
      if(p.memories.length>36)p.memories.splice(0,p.memories.length-36);
    }
    if(id===w.playerId)lines.push(title+' · '+text);
  }
}
export function benchAnswer(w:World,p:Person,place:string,stamp:number,writer:number,answer:string){
  const r=w.regions.find(x=>x.id===place),b=r?.benches;
  if(!r||!b||b.year!==w.year||stamp!==w.year||b.choice||b.result||writer!==b.from||
    p.id!==b.to||w.playerId!==p.id||p!==w.people.get(p.id)||!ready(w,p)||w.pending||!valid(answer))
    return 'На это письмо уже нельзя ответить.';
  const a=w.people.get(b.from)!;
  if(a.died!=null||answer==='meet'&&(!here(w,p,r)||!here(w,a,r)))return 'Встреча у воды сейчас невозможна.';
  b.choice=answer;
  return 'Ответ отправлен. Итог в '+(w.year+1)+' г.';
}
function settle(w:World,r:Region,b:Benches,lines:string[]){
  const a=w.people.get(b.from)!,p=w.people.get(b.to)!;
  const rel=getRel(p,a.id);
  const together=here(w,p,r)&&here(w,a,r);
  const auto=!b.choice&&p.id!==w.playerId&&a.died==null&&ready(w,p);
  let answer=b.choice;
  if(auto)answer=!rel?.met||rel.grudge>=60||rel.fear>=55||rel.trust<20?'no':
    together&&rel.trust>=45&&rel.grudge<35?'meet':'letter';
  const kind:End=a.died!=null||p.died!=null?'lost':!answer?'quiet':
    answer==='meet'?(together?b.kind:'apart'):answer;
  b.result={year:w.year,kind,auto};
  const patch=kind==='peace'?{grudge:-20,trust:8}:kind==='work'?{respect:10,trust:6}:
    kind==='letter'?{grudge:-8,trust:4}:kind==='apart'?{trust:2}:undefined;
  if(patch){
    addRel(a,p,w.year,patch);
    addRel(p,a,w.year,patch);
  }
  note(w,b,endings[kind],lines);
}
export function tickBenches(w:World,lines:string[]){
  for(const r of w.regions){
    if(!r.landing?.end)continue;
    if(!r.benches){
      const b=invite(w,r);
      if(!b)continue;
      r.benches=b;
      note(w,b,openings[b.kind],lines);
    }else if(!r.benches.result&&w.year===r.benches.year+1)settle(w,r,r.benches,lines);
  }
}
export function benchPanel(w:World,p:Person,archive=false){
  let html='';
  for(const r of w.regions){
    const b=r.benches;
    if(!b)continue;
    const involved=b.from===p.id||b.to===p.id;
    if(archive?(!b.result||!landingFamily(w,r.landing!).has(p.id)):(!involved||b.result))continue;
    const author=w.people.get(b.from)!;
    const btn=(act:Choice,label:string)=>'<button data-bench="'+act+'" data-place="'+esc(r.id)+'" data-year="'+w.year+'" data-from="'+b.from+'">'+label+'</button>';
    let body='<p>'+b.year+' г. · '+(b.reason==='key'?'После возвращения ключа':'В память о переправе')+'</p>';
    if(involved){
      body+='<small>Отправитель №'+b.from+' · адресат №'+b.to+'</small><blockquote>'+openings[b.kind]+'</blockquote>';
    }
    if(b.result){
      body+='<p>'+b.result.year+' г. · '+endings[b.result.kind]+'</p>';
      if(involved)body+='<small>'+(b.result.auto?'Решение близкого · ':'')+effects[b.result.kind]+'</small>';
    }else if(!b.choice&&p.id===b.to&&ready(w,p)&&author.died==null&&!w.pending){
      body+='<p>До конца года можно ответить. Промолчишь — встреча не состоится.</p>';
      body+=here(w,author,r)&&here(w,p,r)?btn('meet',(b.kind==='peace'?'Поговорить у воды':'Отметить уровень реки')+' · '+effects[b.kind])+
        '<small>В следующем году оба должны быть здесь. При разлуке останется записка.</small>':
        '<small>Личная встреча возможна только вдвоём у пристани.</small>';
      body+=btn('letter','Написать письмо · '+effects.letter)+btn('no','Попросить время');
    }else{
      const answer=b.choice?({meet:'Назначена встреча',letter:'Письмо отправлено',no:'Отказ отправлен'})[b.choice]:'Время на ответ';
      body+='<p>'+answer+' · итог в '+(b.year+1)+' г.</p>';
    }
    html+='<details class="box benches" data-bench-place="'+esc(r.id)+'"'+(archive?'':' open')+'><summary>'+title+' · '+esc(r.name)+'</summary>'+body+'</details>';
  }
  return html;
}

export function validateBenches(w:World){
  const fail=()=>{throw Error('Повреждено письмо у пристани');};
  for(const r of w.regions){
    const b=r.benches;
    if(b===undefined)continue;
    const s=r.landing,k=r.landingKey;
    if(!b||!s?.end||b.region!==r.id||!Number.isSafeInteger(b.year)||b.year>w.year||b.to===b.from||
      (b.kind!=='peace'&&b.kind!=='work')||b.choice!==undefined&&!valid(b.choice))return fail();
    const family=landingFamily(w,s);
    for(const id of [b.from,b.to]){
      const p=w.people.get(id);
      if(!p||!family.has(id)||p.born+16>b.year||(p.died??Infinity)<b.year)return fail();
    }
    if(b.reason==='key'){
      if(k?.result?.kind!=='back'||b.from!==k.guest||b.to!==k.giver||b.year!==k.result.year+2||b.kind!=='peace')return fail();
    }else if(b.reason!=='help'||!helpers(r).has(b.from)||b.year!==s.end.year+3)return fail();
    const e=b.result;
    if(w.year===b.year){if(e!==undefined)return fail();continue;}
    if(!e||e.year!==b.year+1||typeof e.auto!=='boolean'||(e.auto&&b.choice!==undefined)||
      typeof e.kind!=='string'||!Object.prototype.hasOwnProperty.call(endings,e.kind))return fail();
    const death=Math.min(w.people.get(b.from)!.died??Infinity,w.people.get(b.to)!.died??Infinity);
    if(e.kind==='lost'){
      if(death>e.year||e.auto)return fail();
      continue;
    }
    if(death<e.year||e.kind==='quiet'&&(e.auto||b.choice)||e.kind!=='quiet'&&!e.auto&&!b.choice||
      e.kind==='apart'&&b.choice!=='meet'||(e.kind==='work'||e.kind==='peace')&&e.kind!==b.kind||
      b.choice==='meet'&&e.kind!==b.kind&&e.kind!=='apart'||
      (b.choice==='letter'||b.choice==='no')&&e.kind!==b.choice)return fail();
  }
}

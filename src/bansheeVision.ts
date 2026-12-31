import {secondBonus} from './secondVoice';
import {clamp} from './core';
import {getRel} from './model';
import {nature} from './lineage';
import {esc} from './journal';
import type {World, Person} from './types';

type Incident='road'|'faction';
const conclusions={
  silent:'Звон стих. Ты сохранил тайну.',
  fade:'Знак растаял без ответа.',
  separated:'Смена места разорвала связь с видением.',
  loss:'Один из участников не дожил до развязки.',
  quiet:'Срок истёк без происшествия.',
  matched:'Знак сбылся. Доверие +10, страх −5.',
  other:'Опасность оказалась другой. Предупреждение всё равно помогло. Доверие +4.'
};
export type Vision={
  year:number;
  target:number;
  region:string;
  sides?:[number,number];
  examined?:true;
  reaction?:'trust'|'doubt';
  end?:{kind:keyof typeof conclusions;year:number;incident?:Incident; clash?:[number,number]};
};
const symbol=(v:Vision)=>v.sides?'На осколке зеркала проступают две переплетённые тени. Вдали трещит ткань.':
  'На пороге мокрые следы. В луже дрожит отражение сломанного колеса.';
export function visionFor(p:Person,year:number){
  return p.nature?.visions?.find(v=>v.year===year);
}
function recorded(w:World,p:Person,v:Vision,text:string){
  w.history.push({year:w.year,type:'Предчувствие',title:'Звон в стекле',text,people:[p.id,v.target],
    vision:{issued:v.year,region:v.region,...(v.sides?{sides:[...v.sides]}:{})}});
}
function choiceOpen(w:World,p:Person,v:Vision){
  return !v.end&&!v.reaction&&w.playerId===p.id&&w.people.get(p.id)===p&&p.died==null&&
    p.race==='banshee'&&!w.pending&&(p.jailedUntil??0)<=w.year&&v.year===w.year;
}

// Выбираем знак по состоянию мира, не разыгрывая саму опасность заранее.
export function beginVision(w:World,p:Person,q:Person){
  if(visionFor(p,w.year)||!(p.gauges.afterlife>=8))return 'Нужно 8 связи с потусторонним миром и свободное видение.';
  const group=w.factions.get(q.factionId??-1);
  const foe=group?.atWarWith.find(id=>w.factions.get(id)?.atWarWith.includes(group.id));
  const v:Vision={year:w.year,target:q.id,region:q.location};
  if(group&&foe!=null&&w.year-q.born>=16)v.sides=[group.id,foe];
  p.gauges.afterlife-=8;
  (nature(p).visions??=[]).push(v);
  recorded(w,p,v,'В стекле проступил знак.');
  return symbol(v);
}

export function weighVision(w:World,p:Person,id:number,year:number,action:string){
  const v=visionFor(p,year),q=w.people.get(id);
  if(!v||!q||v.target!==id||!choiceOpen(w,p,v))return 'Видение недоступно.';
  if(action==='quiet'){
    v.end={kind:'silent',year:w.year};
    p.stats.suspicion=clamp(p.stats.suspicion-5);
    recorded(w,p,v,'Тайна осталась за стеклом.');
    return 'Подозрения −5. Предупреждение не отправлено.';
  }
  if(action!=='check'||v.examined||!(p.gauges.voice>=12)||p.location!==v.region||
    q.died!=null||q.location!==v.region)return 'Проверить знак сейчас нельзя.';
  v.examined=true;p.gauges.voice-=12;
  return v.sides?'В стекле видны знамёна. Опасность связана с войной.':'Слышен скрип оси. Знак указывает на дорогу.';
}
export function hearWarning(w:World,p:Person,q:Person,v:Vision){
  const link=getRel(q,p.id)!;
  const memory=secondBonus(q,p.id,!!v.examined);
  const score=link.trust+memory+(v.examined?25:0)+(q.traits.some(t=>t==='loyal'||t==='curious')?10:0)
    -(q.traits.some(t=>t==='paranoid'||t==='stubborn')?15:0);
  v.reaction=score>=50?'trust':'doubt';
  if(v.reaction==='doubt'){
    link.fear=clamp(link.fear+4);
    p.stats.suspicion=clamp(p.stats.suspicion+4);
  }else link.trust=clamp(link.trust+3);
  const text=(memory?'Память о письме '+(memory>0?'+':'')+memory+'. ':'')+(v.reaction==='trust'?'К предупреждению прислушались. Доверие +3.':'Слова вызвали сомнения. Страх и подозрения +4.');
  recorded(w,p,v,text);
  return ' '+text;
}

export function sameSides(a?:number[],b?:number[]){
  return !!a&&!!b&&a.length===2&&b.length===2&&a.includes(b[0])&&a.includes(b[1]);
}
export function visionRescue(w:World,p:Person,q:Person,issued:number,incident:Incident,clash?:[number,number]){
  const v=visionFor(p,issued);
  if(!v?.reaction||v.end||v.target!==q.id)return;
  const hit=incident==='road'?!v.sides:sameSides(v.sides,clash);
  v.end={year:w.year,kind:hit?'matched':'other',incident};
  if(clash)v.end.clash=[...clash];
  const link=getRel(q,p.id);
  if(link?.met){
    link.trust=clamp(link.trust+(hit?10:4));
    if(hit)link.fear=clamp(link.fear-5);
  }
  return conclusions[v.end.kind];
}

// До обычного снятия предупреждений видна разница между переездом и спокойным годом.
export function tickVisions(w:World,news:string[]=[]){
  for(const p of w.people.values()){
    const visions=p.nature?.visions;
    if(!visions)continue;
    for(const v of visions.slice(-2)){
      if(v.end||v.year>=w.year)continue;
      const q=w.people.get(v.target)!,warning=q.nature?.warning;
      const kind=!v.reaction?'fade':p.died!=null||q.died!=null?'loss':
        warning?.sourceId!==p.id||warning?.issued!==v.year||q.location!==v.region?'separated':
        w.year===v.year+2?'quiet':undefined;
      if(!kind)continue;
      v.end={kind,year:w.year};
      const doubt=kind==='quiet'&&v.reaction==='doubt'&&!v.examined;
      const link=getRel(q,p.id);
      if(doubt&&link?.met)link.trust=clamp(link.trust-4);
      const text=conclusions[kind]+(doubt&&link?.met?' Недоверие усилилось. Доверие −4.':'');
      recorded(w,p,v,text);
      if(p.id===w.playerId||v.reaction&&q.id===w.playerId)news.push('Звон в стекле · '+text);
    }
  }
}

function clue(w:World,v:Vision){
  if(!v.examined)return '';
  const region=w.regions.find(x=>x.id===v.region);
  return '<p class="vision-clue">'+(v.sides?'Война фракций №'+v.sides.join(' и №')+' · две тени на знамени.':
    'Опасность в дороге из региона «'+esc(region?.name??'')+'» · треснувшее колесо.')+' Проверка даёт +25 к убедительности.</p>';
}
export function visionView(w:World,p:Person,v:Vision){
  const target=w.people.get(v.target);
  const controls=choiceOpen(w,p,v)?'<div class="vision-actions">'+
    (!v.examined?'<button data-vision="check" data-target="'+v.target+'" data-year="'+v.year+'"'+
      (p.gauges.voice<12||p.location!==v.region||target?.location!==v.region||target.died!=null?' disabled':'')+'>Проверить знак · −12 голоса</button>':'')+
    '<button data-vision="quiet" data-target="'+v.target+'" data-year="'+v.year+'">Промолчать · −5 подозрений</button></div>':'';
  return '<div class="vision-glass" data-vision-year="'+v.year+'"><b>Звон в стекле · '+v.year+' г. · №'+v.target+'</b>'+
    '<p>'+symbol(v)+'</p>'+clue(w,v)+controls+
    (v.reaction?'<p>'+(v.reaction==='trust'?'Знакомый поверил.':'Знакомый сомневается.')+'</p>':'')+
    (v.end?'<p>'+v.end.year+' г. · '+conclusions[v.end.kind]+'</p>':v.reaction?'<p>Защита до конца '+(v.year+1)+' года.</p>':
      '<p class="mini">Реши до конца года. Знак показывает риск, а не неизбежное событие. Проверенному знаку легче поверить. Сомнения не отменяют защиту.</p>')+'</div>';
}
export function visionBook(w:World,p:Person){
  const old=p.nature?.visions?.filter(v=>v.year!==w.year);
  if(!old?.length)return '';
  return '<details data-vision-book><summary>Предчувствия прошлых лет · '+old.length+'</summary>'+
    old.slice().reverse().map(v=>visionView(w,p,v)).join('')+'</details>';
}

export function validateVisions(w:World,p:Person){
  const visions=p.nature?.visions;
  if(visions===undefined)return;
  const fail=()=>{throw Error('Повреждено предчувствие банши');};
  const sidesOK=(ids?:number[])=>ids===undefined||Array.isArray(ids)&&ids.length===2&&ids[0]!==ids[1]&&ids.every(id=>w.factions.has(id));
  if(!Array.isArray(visions)||p.race!=='banshee'||visions.length>w.year-p.born+1)return fail();
  let prev=-Infinity;
  for(const v of visions){
    const q=v&&w.people.get(v.target);
    if(!q||q===p||!Number.isSafeInteger(v.year)||v.year<=prev||v.year<Math.max(p.born+14,q.born)||
      v.year>Math.min(w.year,p.died??Infinity,q.died??Infinity)||!sidesOK(v.sides)||
      !w.regions.some(r=>r.id===v.region)||(v.examined!==undefined&&v.examined!==true)||
      (v.reaction!==undefined&&(v.reaction!=='trust'&&v.reaction!=='doubt'||(p.nature?.warningIssuedYear??-Infinity)<v.year)))return fail();
    prev=v.year;
    const r=v.end;
    if(r===undefined){
      if(w.year>v.year+(v.reaction?1:0))return fail();
      continue;
    }
    const warning=q.nature?.warning;
    if(warning?.sourceId===p.id&&warning.issued===v.year)return fail();
    if(!r||!Number.isSafeInteger(r.year)||r.year<v.year||r.year>w.year||r.year>v.year+2||
      typeof r.kind!=='string'||!Object.prototype.hasOwnProperty.call(conclusions,r.kind)||!sidesOK(r.clash))return fail();
    if(r.kind==='matched'||r.kind==='other'){
      const hit=r.incident==='road'?!v.sides:sameSides(v.sides,r.clash);
      if(!v.reaction||r.year>Math.min(v.year+1,p.died??Infinity,q.died??Infinity)||
        (r.incident!=='road'&&r.incident!=='faction')||(r.incident==='road'&&r.clash!==undefined)||
        hit!==(r.kind==='matched'))return fail();
    }else if(r.incident!==undefined||r.clash!==undefined||
      (r.kind==='silent'?v.reaction||r.year!==v.year:r.kind==='fade'?v.reaction||r.year!==v.year+1:
      !v.reaction||r.year===v.year||(r.kind==='quiet'&&r.year!==v.year+2)))return fail();
  }
}

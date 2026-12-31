import type {World, Person} from './types';
import type {Vision} from './bansheeVision';
import {getRel} from './model';

type Reply='trust'|'proof';
type Outcome=Reply|'lost'|'quiet';
export type Reflection={
  seer:number;
  issued:number;
  year:number;
  reply?:Reply;
  end?:{kind:Outcome;year:number;auto:boolean};
};
const title='Второй голос';
const memories={
  matched:'Под чашкой дрожит стекло. В тот раз всё случилось именно так, как мне говорили. Я ещё помню, как вовремя остановился мир.',
  other:'Я ждал беды с одной стороны, а она пришла с другой. И всё же, услышав тот голос, я успел оглянуться.',
  quiet:'За два года на пороге сменились четыре коврика. Той беды так и не случилось. Может, именно потому, что я был начеку?'
};
const answers={
  trust:'«В следующий раз скажи хоть слово. Я услышу». Убедительность следующих предупреждений +20.',
  proof:'«Опиши мне хоть одну примету. Мне нужно знать, чего ждать». С проверкой знака +15, без неё −15.',
  lost:'В конверте осталась только засохшая веточка. Ответ больше не дойдёт.',
  quiet:'Лист остался чистым. Прежнее отношение к предупреждениям сохранилось.'
};
function memory(v?:Vision){
  const k=v?.end?.kind;
  return v?.reaction&&(k==='matched'||k==='other'||k==='quiet')?k:undefined;
}
function source(w:World,row:Reflection){
  return w.people.get(row.seer)?.nature?.visions?.find(v=>v.year===row.issued);
}
function lastAnswer(q:Person,id:number){
  const rows=q.nature?.reflections;
  if(rows)for(let i=rows.length-1;i>=0;i--){
    const r=rows[i];
    if(r.seer===id&&(r.end?.kind==='trust'||r.end?.kind==='proof'))return r;
  }
}
export function secondBonus(q:Person,id:number,checked:boolean){
  const stance=lastAnswer(q,id)?.end?.kind;
  return stance==='trust'?20:stance==='proof'?(checked?15:-15):0;
}
function write(w:World,q:Person,r:Reflection,lines:string[],text:string){
  w.history.push({year:w.year,type:'Письмо',title,text,people:[q.id,r.seer],secondVoice:{seer:r.seer,issued:r.issued}});
  if(w.playerId===q.id||w.playerId===r.seer&&r.end)lines.push(title+' · '+text);
}
function independent(q:Person,r:Reflection,v:Vision):Reply{
  const link=getRel(q,r.seer);
  if(!link?.met)return 'proof';
  const evidence=v.end!.kind==='matched'?25:v.end!.kind==='other'?5:-15;
  return link.trust-link.grudge+evidence+(v.examined?5:0)>=55?'trust':'proof';
}
export function tickSecond(w:World,lines:string[]=[]){
  for(const q of w.people.values()){
    const rows=q.nature?.reflections;
    if(!rows)continue;
    for(let i=rows.length-1;i>=0;i--){
      const r=rows[i];
      if(r.year<w.year-1)break;
      if(r.end||w.year!==r.year+1)continue;
      const lost=q.died!=null||w.people.get(r.seer)?.died!=null;
      const auto=!lost&&!r.reply&&q.id!==w.playerId;
      const kind=lost?'lost':r.reply??(auto?independent(q,r,source(w,r)!):'quiet');
      r.end={year:w.year,kind,auto};
      write(w,q,r,lines,answers[kind]);
    }
  }
  for(const p of w.people.values()){
    if(p.died!=null||!p.nature?.visions?.length)continue;
    // A warning may resolve up to two years after it was issued. Older imports stay historical.
    for(const v of p.nature.visions.slice(-5)){
      if(v.end?.year!==w.year-2||!memory(v))continue;
      const q=w.people.get(v.target);
      if(!q?.nature||q.died!=null||w.year-q.born<14)continue;
      const rows=q.nature.reflections??=[];
      if(rows.some(r=>r.seer===p.id&&r.issued===v.year))continue;
      const r={seer:p.id,issued:v.year,year:w.year};
      rows.push(r);
      write(w,q,r,lines,'Пришло время вспомнить предупреждение '+v.year+' года.');
    }
  }
}
function canReply(w:World,q:Person,r:Reflection){
  return w.playerId===q.id&&q===w.people.get(q.id)&&!w.pending&&q.died==null&&
    w.people.get(r.seer)?.died==null&&r.year===w.year&&!r.reply&&!r.end;
}
export function answerSecond(w:World,q:Person,id:number,issued:number,reply:string){
  const r=q.nature?.reflections?.find(x=>x.seer===id&&x.issued===issued);
  if(!r||!canReply(w,q,r)||reply!=='trust'&&reply!=='proof')return 'Ответ уже недоступен.';
  r.reply=reply;
  return 'Письмо отправлено. Ответ вступит в силу в '+(w.year+1)+' г.';
}
export function secondDue(w:World,q:Person){
  const rows=q.nature?.reflections;
  if(!rows?.length)return;
  if(rows.some(r=>canReply(w,q,r)))return 'До конца года можно ответить на предупреждение';
  if(rows.some(r=>!r.end))return 'Судьба письма решится через год';
  if(rows.some(r=>r.end?.year===w.year))return 'Прочитать развязку письма';
}
export function secondPanel(w:World,q:Person){
  if(q.id!==w.playerId||!q.nature?.reflections?.length)return '';
  const rows=q.nature.reflections.slice().reverse();
  function letter(r:Reflection){
    const v=source(w,r),k=memory(v);
    if(!k)return '';
    const button=(act:Reply,label:string)=>'<button data-second="'+act+'" data-seer="'+r.seer+'" data-issued="'+r.issued+'">'+label+'</button>';
    const active=lastAnswer(q,r.seer)===r&&w.people.get(r.seer)?.died==null;
    const body=r.end?'<b>'+r.end.year+' г. · '+(r.end.auto?'Самостоятельный ответ':r.end.kind==='lost'?'Утрата':r.end.kind==='quiet'?'Молчание':'Личный ответ')+
      (active?' · действует':'')+'</b><p>'+answers[r.end.kind]+'</p>':
      canReply(w,q,r)?'<small>До конца года выбери, как встретишь новые предупреждения от этого человека. Решение начнёт действовать через год.</small>'+
        button('trust','Поверить на слово · +20')+button('proof','Попросить примету · +15 или −15')+
        '<small>Просьба о примете усилит проверенный знак и ослабит непроверенный. На саму защиту это не влияет.</small>':
        '<p>'+(r.reply==='trust'?'Ты готов поверить на слово. ':r.reply==='proof'?'Ты просишь примету. ':'')+'Развязка в '+(r.year+1)+' г.</p>';
    return '<article><small>Предупреждение '+r.issued+' г. · письмо '+r.year+' г.</small><p>'+memories[k]+'</p>'+body+'</article>';
  }
  const limit=Math.max(3,rows.filter(r=>!r.end).length);
  return '<details id="second-voice" class="box second-voice"><summary>'+title+'</summary>'+rows.slice(0,limit).map(letter).join('')+
    (rows.length>limit?'<details><summary>Предыдущие письма · '+(rows.length-limit)+'</summary>'+rows.slice(limit).map(letter).join('')+'</details>':'')+'</details>';
}
export function validateSecond(w:World){
  const bad=()=>{throw Error('Повреждено письмо о предупреждении');};
  for(const q of w.people.values()){
    const rows=q.nature?.reflections;
    if(rows===undefined)continue;
    if(!Array.isArray(rows))return bad();
    const seen=new Set<string>();
    let prior=-Infinity;
    for(const r of rows){
      const p=r&&w.people.get(r.seer),v=r&&source(w,r);
      if(!p||!v||!memory(v)||v.target!==q.id||!Number.isSafeInteger(r.year)||r.year!==v.end!.year+2||
        r.year<Math.max(prior,q.born+14)||r.year>Math.min(w.year,p.died??Infinity,q.died??Infinity)||
        (r.reply!==undefined&&r.reply!=='trust'&&r.reply!=='proof'))return bad();
      const key=r.seer+'/'+r.issued;
      if(seen.has(key))return bad();
      seen.add(key);prior=r.year;
      const end=r.end;
      if(end===undefined){if(w.year!==r.year)return bad();continue;}
      if(!end||end.year!==r.year+1||end.year>w.year||typeof end.auto!=='boolean'||
         !['trust','proof','lost','quiet'].includes(end.kind))return bad();
      const death=Math.min(p.died??Infinity,q.died??Infinity);
      if(end.kind==='lost'?(death>end.year||end.auto):death<end.year||
         (r.reply!==undefined?(end.auto||end.kind!==r.reply):end.auto!==(end.kind!=='quiet')))return bad();
    }
  }
}

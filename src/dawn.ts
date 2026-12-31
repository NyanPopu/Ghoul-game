import {clamp} from './core';
import {getRel} from './model';
import {changeMemorial} from './ghostMemorial';
import {esc} from './journal';
import type {World,Person} from './types';

type End='heard'|'lost'|'released';
export type Dawn={
  letter?:Letter;
  witness:number;since:number;opened:number;region:string;
  reply?:{year:number;child?:number;auto:boolean};
  end?:{year:number;kind:End;region:string};
};
const free=(w:World,q:Person)=>q.died==null&&(q.jailedUntil??-Infinity)<=w.year;
const adultEnough=(w:World,p:Person)=>p.race!=='ghost'&&w.year-p.born>=12;
const active=(w:World,p:Person)=>w.playerId===p.id&&w.people.get(p.id)===p&&!w.pending&&free(w,p);
function invite(w:World,p:Person,g:Person){
  return adultEnough(w,p)&&active(w,p)&&g.race==='ghost'&&g.ghostOf!=null&&
    p.parents.includes(g.ghostOf)&&g.location===p.location&&free(w,g)&&
    g.needs.energy>=8&&g.nature?.memorialActionYear==null&&!g.nature?.memorial;
}
function children(w:World,p:Person){
  return p.children.map(id=>w.people.get(id)).filter((q):q is Person=>
    !!q&&q.race!=='ghost'&&free(w,q)&&q.location===p.location&&
    !!getRel(p,q.id)?.met&&!!getRel(q,p.id)?.met)
    .sort((a,b)=>a.needs.mood-b.needs.mood||a.id-b.id);
}
function together(w:World,g:Person,p:Person,s:Dawn){
  const m=g.nature?.memorial;
  return !!m&&m.witnessId===p.id&&m.since===s.since&&m.region===g.location&&
    m.region===p.location&&free(w,g)&&free(w,p);
}
function answer(w:World,p:Person,s:Dawn,auto:boolean,child?:number){
  s.reply={year:w.year,auto,...(child==null?{}:{child})};
  const text=child==null?'На подоконнике до утра горела свеча.':'На запотевшем стекле проступили первые ноты семейного напева.';
  p.memories.push(w.year+' · '+text);
  return text;
}
export function dawnAction(w:World,p:Person,id:number,year:number,action:string,child?:number){
  const g=w.people.get(id),no='Это окно уже закрылось.';
  if(!g||!active(w,p)||year!==w.year||g.race!=='ghost')return no;
  if((action==='hold'||action==='peace')&&child!=null)return sendLetter(w,p,g,child,action);
  if(action==='invite'&&invite(w,p,g)){
    const msg=changeMemorial(w,g,'bind',p.id);
    return g.nature?.memorial?'Свет зажжён. Возвращайся в следующий год.':msg;
  }
  const s=g.nature?.dawns?.find(row=>row.witness===p.id);
  if(!s||s.end||s.reply||!together(w,g,p,s))return no;
  if(action==='light')return answer(w,p,s,false);
  if(action==='song'&&child!=null&&children(w,p).some(q=>q.id===child))return answer(w,p,s,false,child);
  return no;
}
function finish(w:World,g:Person,s:Dawn,kind:End,lines:string[]){
  if(s.end)return;
  const p=w.people.get(s.witness)!,child=s.reply?.child==null?undefined:w.people.get(s.reply.child);
  s.end={year:w.year,kind,region:g.nature?.memorial?.region??s.region};
  const people=[g.id,p.id];
  if(child)people.push(child.id);
  let text='Рассвет стёр следы со стекла. Окно закрылось.';
  if(kind==='heard'){
    if(child){
      text='За завтраком ребёнок без запинки допел мелодию, которую в доме давно забыли.';
      child.needs.mood=clamp(child.needs.mood+14);
      child.stats.stability=clamp(child.stats.stability+6);
      child.memories.push(w.year+' · Мне знакома мелодия из старого дома.');
      g.gauges.anchor=clamp(g.gauges.anchor+10);
    }else{
      text='Свеча догорела. Впервые за долгие годы у окна стало тепло.';
      p.stats.stability=clamp(p.stats.stability+8);
      g.gauges.calm=clamp(g.gauges.calm+18);
    }
    p.memories.push(w.year+' · '+text);
  }
  w.history.push({year:w.year,type:'Семейная память',title:'Окно на рассвете',text,people});
  if(w.playerId!=null&&people.includes(w.playerId))lines.push(text);
}
export function releaseDawn(w:World,g:Person){
  const s=g.nature?.dawns?.find(row=>!row.end);
  if(s)finish(w,g,s,'released',[]);
}
// Only a real annual visit can start the story or deliver the answer.
// The same pair keeps its original page even if a new place is founded.
export function tickDawns(w:World,lines:string[]){
  for(const g of w.people.values()){
    const n=g.nature,m=n?.memorial;
    for(const old of n?.dawns??[])answerLetter(w,g,old,lines);
    if(!n||!m||!n.memorial||g.race!=='ghost')continue;
    const p=w.people.get(m.witnessId)!;
    let s=n.dawns?.find(row=>row.witness===p.id);
    if(s?.end)continue;
    const child=s?.reply?.child==null?undefined:w.people.get(s.reply.child);
    if(g.died!=null||p.died!=null||child?.died!=null){
      if(s)finish(w,g,s,'lost',lines);
      continue;
    }
    if(m.benefitYear!==w.year||w.year<=(m.movedYear??m.since)||!adultEnough(w,p)||
       !free(w,g)||!free(w,p)||p.location!==m.region||g.location!==m.region)continue;
    if(!s){
      s={witness:p.id,since:m.since,region:m.region,opened:w.year};
      (n.dawns??=[]).push(s);
      if(w.playerId===p.id)lines.push('На стекле проступил вопрос. Ответь в «Активностях» у окна на рассвете.');
    }
    if(!s.reply){
      if(w.playerId===p.id)continue;
      const q=children(w,p)[0];
      const recipient=q&&q.needs.mood<p.needs.mood?q.id:undefined;
      const text=answer(w,p,s,true,recipient);
      if(w.playerId===g.id||w.playerId===recipient)lines.push(text);
    }else if(w.year>s.reply.year&&(!child||free(w,child)&&child.location===m.region)){
      finish(w,g,s,'heard',lines);
    }
  }
}

export function validateDawns(w:World){
  for(const g of w.people.values()){
    const rows=g.nature?.dawns;
    if(rows===undefined)continue;
    const bad=()=>{throw Error('Повреждена история окна на рассвете');};
    if(g.race!=='ghost'||!Array.isArray(rows)||rows.length>w.people.size)bad();
    const seen=new Set<number>(),m=g.nature?.memorial;
    const validRegion=(id:string)=>w.regions.some(r=>r.id===id);
    const date=(year:number,min:number)=>Number.isSafeInteger(year)&&year>=min&&year<=w.year;
    for(const s of rows){
      const p=w.people.get(s?.witness);
      if(!p||seen.has(p.id)||!adultEnough(w,p)||!validRegion(s.region)||
          !date(s.since,Math.max(g.born,p.born))||!date(s.opened,Math.max(s.since+1,p.born+12)))return bad();
      seen.add(p.id);
      const r=s.reply,e=s.end;
      const child=r?.child===undefined?undefined:w.people.get(r.child);
      if(r!==undefined&&(!r||!date(r.year,s.opened)||typeof r.auto!=='boolean'||(r.child!==undefined&&
        (!child||!p.children.includes(child.id)||child.born>r.year||child.race==='ghost'))))bad();
      const l=s.letter;
      if(l!==undefined){
        if(!l||e?.kind!=='heard'||l.by!==author(s)||!['hold','peace'].includes(l.wish)||
          !date(l.year,Math.max(e.year+2,(child??p).born+12)))return bad();
        const a=l.reply;
        if(a===undefined){if(w.year>l.year)return bad();}
        else if(!a||!date(a.year,l.year+1)||a.year!==l.year+1||
          !['stayed','parted','declined','empty'].includes(a.answer)||
          (a.answer==='stayed'&&l.wish!=='hold')||(a.answer==='parted'&&l.wish!=='peace')||
          !Number.isFinite(a.gain)||a.gain<0||a.gain>(a.answer==='stayed'?12:a.answer==='parted'?8:0))return bad();
      }
      const last=r?.year??s.opened;
      const death=Math.min(g.died??Infinity,p.died??Infinity,child?.died??Infinity);
      if(last>death)bad();
      if(e===undefined){
        if(!m||m.witnessId!==p.id||m.since!==s.since)bad();
      }else if(!e||!date(e.year,last)||!validRegion(e.region)||!['heard','released','lost'].includes(e.kind)||
        (e.kind==='heard'&&(!r||e.year<=last||e.year>death))||(e.kind==='lost'&&death>e.year))bad();
    }
  }
}

export function dawnPanel(w:World,p:Person){
  let out='';
  for(const g of w.people.values()){
    if(g.race!=='ghost')continue;
    const button=(key:string,label:string)=>'<button data-dawn="'+key+'" data-spirit="'+g.id+'" data-date="'+w.year+'">'+label+'</button>';
    if(invite(w,p,g)){
      const parent=w.people.get(g.ghostOf!)!;
      out+='<section><b>В память о '+(parent.gender==='m'?'папе':'маме')+' · '+parent.died+' г.</b><p>Зажги свет в память о родителе. Место памяти потребует 8 энергии у того, кто откликнется.</p>'+button('invite','Зажечь свет')+'</section>';
    }
    const place=g.nature?.memorial;
    if(g.died==null&&place?.witnessId===p.id&&!g.nature?.dawns?.some(row=>row.witness===p.id)){
      const name=w.regions.find(row=>row.id===place.region)?.name??place.region;
      out+='<p>В окне горит свет · '+esc(name)+'. С '+Math.max(p.born+12,(place.movedYear??place.since)+1)+' г. проведите здесь год вместе.</p>';
    }
    for(const s of g.nature?.dawns??[]){
      if(p!==g&&p.id!==s.witness&&p.id!==s.reply?.child)continue;
      const r=s.reply,e=s.end,region=(id:string)=>esc(w.regions.find(row=>row.id===id)?.name??id);
      const dest=r?.child?'Напев для ребёнка · настроение +14 и устойчивость +6 ребёнку, привязанность +10 духу.':'Свеча · устойчивость +8 близкому, спокойствие +18 духу.';
      out+='<section data-window-owner="'+g.id+'" data-letter="'+g.id+'-'+s.witness+'"><b>'+s.opened+' г. · '+region(s.region)+'</b><p>«Что оставить в доме, когда я уйду?»</p>';
      if(r)out+='<p>'+r.year+' г. · '+(r.auto?'Выбор близкого. ':'')+(e&&e.kind!=='heard'?r.child?'Напев.':'Свеча.':dest)+'</p>';
      if(e)out+='<small>'+e.year+' г. · '+region(e.region)+' · '+(e.kind==='heard'?'Ответ получен.':e.kind==='released'?'Место отпущено.':'Окно погасло.')+'</small>';
      else if(r)out+='<small>С '+(r.year+1)+' г. соберитесь '+(r.child?'втроём':'вдвоём')+' у места памяти · '+region(g.nature!.memorial!.region)+'.</small>';
      else if(p.id===s.witness&&active(w,p)&&together(w,g,p,s)){
        const kids=children(w,p);
        out+=button('light','Оставить свечу')+'<p class="mini">Спокойствие духа +18, твоя устойчивость +8.</p>';
        if(kids.length)out+='<label>Кому спеть<select>'+kids.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+'</option>').join('')+'</select></label>'+
          button('song','Передать напев')+'<p class="mini">Настроение ребёнка +14, устойчивость +6. Привязанность духа +10.</p>';
        out+='<small>Ответ придёт в следующий совместный год. Для напева нужен и ребёнок. Если отпустить место, окно погаснет.</small>';
      }else out+='<small>У места памяти ждут ответа близкого человека.</small>';
      out+=letterPanel(w,p,g,s)+'</section>';
    }
  }
  return out?'<details id="dawn" class="box"><summary>Окно на рассвете</summary>'+out+'</details>':'';
}


// Просьба всегда привязана к исходной паре и конкретному месту памяти.
// Переезд туда же после повторной привязки не оживляет старую переписку.
type Request='hold'|'peace';
type Reply='stayed'|'parted'|'declined'|'empty';
type Letter={by:number;year:number;wish:Request;reply?:{year:number;answer:Reply;gain:number}};
const author=(s:Dawn)=>s.reply?.child??s.witness;
function samePlace(g:Person,s:Dawn){
  const m=g.nature?.memorial;
  return !!m&&m.witnessId===s.witness&&m.since===s.since&&m.region===s.end?.region&&
    (m.movedYear??m.since)<=s.end.year;
}
function canWrite(w:World,p:Person,g:Person,s:Dawn){
  return author(s)===p.id&&!s.letter&&s.end?.kind==='heard'&&w.year>=s.end.year+2&&
    adultEnough(w,p)&&active(w,p)&&samePlace(g,s)&&g.died==null&&w.people.get(s.witness)?.died==null;
}
function letterText(a:NonNullable<Letter['reply']>){
  const gain=Number(a.gain.toFixed(2));
  switch(a.answer){
    case 'stayed':return 'На стекле изнутри появился отпечаток ладони. Дух остался. Привязанность +'+gain+'.';
    case 'parted':return 'Утром конверт оказался на пороге. На обороте одно слово «Хватит». Место памяти отпущено. Спокойствие +'+gain+'.';
    case 'declined':return '«Я ещё не готов». Восковая печать вернулась целой. Место памяти осталось.';
    case 'empty':return 'Между рамами теперь гуляет ветер. Письмо так и не прочли.';
  }
}
function sendLetter(w:World,p:Person,g:Person,witness:number,wish:Request){
  const s=g.nature?.dawns?.find(row=>row.witness===witness&&canWrite(w,p,g,row));
  if(!s)return 'Эта переписка уже недоступна.';
  if(p.location!==s.end!.region)return 'Приди к старому окну.';
  if(p.needs.energy<6)return 'Понадобится 6 энергии.';
  p.needs.energy-=6;
  s.letter={by:p.id,year:w.year,wish};
  const text=wish==='hold'?'В раме осталось письмо с просьбой задержаться.':'В раме осталось письмо с предложением отпустить дом.';
  p.memories.push(w.year+' · '+text);
  return text;
}
function answerLetter(w:World,g:Person,s:Dawn,lines:string[]){
  const l=s.letter;
  if(!l||l.reply||w.year!==l.year+1)return;
  const writer=w.people.get(l.by)!,witness=w.people.get(s.witness)!;
  let answer:Reply='empty',gain=0;
  if(samePlace(g,s)&&free(w,g)&&witness.died==null&&writer.died==null){
    const a=g.gauges.anchor,b=g.gauges.calm;
    answer='declined';
    if(l.wish==='hold'&&a+15>=b){
      g.gauges.anchor=clamp(a+12);gain=g.gauges.anchor-a;answer='stayed';
    }else if(l.wish==='peace'&&b+15>=a&&g.nature?.memorialActionYear!==w.year){
      changeMemorial(w,g,'release');
      if(!g.nature?.memorial){answer='parted';gain=g.gauges.calm-b;}
    }
  }
  l.reply={answer,gain,year:w.year};
  const text=letterText(l.reply),people=[...new Set([g.id,s.witness,l.by])];
  for(const id of people){
    const q=w.people.get(id)!;
    if(q.died==null)q.memories.push(w.year+' · '+text);
    if(w.playerId===id)lines.push('Последняя просьба · '+text);
  }
  w.history.push({year:w.year,type:'Семейная память',title:'Последняя просьба',text,people});
}
function letterPanel(w:World,p:Person,g:Person,s:Dawn){
  const l=s.letter;
  if(l)return '<b>Последняя просьба · '+l.year+' г.</b><p>'+(l.wish==='hold'?'Остаться у очага.':'Отпустить дом.')+
    '</p><small>'+(l.reply?l.reply.year+' г. · '+letterText(l.reply):'Ответ в '+(l.year+1)+' г.')+'</small>';
  if(!canWrite(w,p,g,s))return '';
  const btn=(key:Request,label:string)=>'<button data-dawn="'+key+'" data-spirit="'+g.id+'" data-date="'+w.year+'" data-witness="'+s.witness+'">'+label+'</button>';
  return '<b>Последняя просьба</b><p>В щели между рамами ты находишь конверт. Адрес написан твоим почерком. Внутри чистый лист.</p>'+
    (p.location!==s.end!.region?'<small>Вернись к окну в регионе «'+esc(w.regions.find(x=>x.id===s.end!.region)?.name)+'».</small>':
      p.needs.energy<6?'<small>Для письма нужно 6 энергии.</small>':
      '<p class="mini">Одно письмо за 6 энергии. Ответ через год. Сильная привязанность мешает прощанию, глубокий покой — возвращению.</p>'+
      btn('hold','Останься · до +12 привязанности')+btn('peace','Отпусти дом · до +8 спокойствия')+
      '<small>Если дух согласится проститься, место памяти перестанет восстанавливать его силы.</small>');
}

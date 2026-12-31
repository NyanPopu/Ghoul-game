import {ancestryGifts,nature} from './lineage';
import {validateCouncil,type CouncilRecord} from './hybridCouncil';
import {getRel} from './model';
import {esc} from './journal';
import type {World,Person,RaceId} from './types';

type Verse={year:number;index:0|1};
type Step={year:number;holder:number};
export type Refrain={
  supper?:Supper;
  source:CouncilRecord;first:Verse;second?:Verse;chain:Step[];played?:Step;
};
const lines=[
  'За столом стояли две пустые чашки. Одну наполняли росой, другую — тёплым молоком.',
  'Под утро кто-то унёс стол в сад. С тех пор в доме всегда оставляли место для гостя.'
];

// A completed family council supplies the two witnesses. New meetings never edit this page.
export function addVerse(w:World,p:Person,index:number){
  const n=p.nature;
  if(p.race!=='hybrid'||!n?.council||!n.awake||(index!==0&&index!==1)||n.inheritedYear!==w.year)return '';
  const r=n.refrain;
  if(!r){
    n.refrain={source:{...n.council},first:{year:w.year,index},chain:[]};
    return ' Записана первая часть семейной песни.';
  }
  if(r.second||index===r.first.index||w.year<=r.first.year)return '';
  r.second={year:w.year,index};
  const text='Оба голоса сошлись. Семейную песню можно передать детям.';
  w.history.push({year:w.year,type:'Семейная память',title:'Две чашки',text,people:[p.id,r.source.firstId,r.source.secondId]});
  return ' '+text;
}
const current=(g:Person,r:Refrain)=>r.chain.length?r.chain[r.chain.length-1].holder:g.id;
const free=(w:World,q:Person)=>q.died==null&&(q.jailedUntil??-Infinity)<=w.year;
function children(w:World,p:Person){
  return p.children.map(id=>w.people.get(id)).filter((q):q is Person=>
    !!q&&free(w,q)&&q.race!=='ghost'&&w.year-q.born>=14&&q.location===p.location&&
    getRel(p,q.id)?.met===true&&getRel(q,p.id)?.met===true&&(getRel(q,p.id)?.trust??0)>=35);
}
function shared(p:Person,g:Person){
  const n=p.nature;
  const expressed:RaceId[]=p.race==='hybrid'?(n?.origins.filter((_,i)=>i===0||n.awake&&(i===1||p.rank>=3))??[]):
    [p.race,...(n?.latent&&n.awake?[n.latent]:[])];
  return g.nature!.origins.slice(0,2).some(line=>line!=='human'&&expressed.includes(line));
}
function denied(w:World,p:Person,r:Refrain){
  if(w.playerId!==p.id||p!==w.people.get(p.id)||w.pending||!free(w,p))return 'Дождись свободного дня.';
  if(r.chain.length&&r.chain[r.chain.length-1].year>=w.year)return 'Сохрани слова до следующего года.';
  return '';
}
function blocked(w:World,p:Person,g:Person){
  if(!shared(p,g))return 'Для исполнения нужна проявленная общая линия. Песню можно сохранить для детей.';
  if(p.nature?.inheritedYear===w.year)return 'В этом году родовой дар уже использован.';
  if(p.needs.energy<15)return 'Нужно 15 энергии.';
  return '';
}
function effect(g:Person,r:Refrain){
  return [r.first,r.second!].map(v=>ancestryGifts[g.nature!.origins[v.index]]);
}
function benefit(g:Person,r:Refrain){
  return effect(g,r).map(([label])=>label.split(' · ').pop()).join(', ');
}
export function passVerse(w:World,p:Person,id:number,year:number,act:string,target?:number){
  const g=w.people.get(id),r=g?.nature?.refrain;
  if(g&&r?.played&&year===w.year&&(act==='table'||act==='post'))return invite(w,p,g,r,act);
  if(!g||!r?.second||r.played||current(g,r)!==p.id||year!==w.year)return 'Песня уже передана.';
  const reason=denied(w,p,r);
  if(reason)return reason;
  if(act==='pass'){
    const q=children(w,p).find(q=>q.id===target);
    if(!q||q===g||r.chain.some(s=>s.holder===q.id))return 'Нужен ребёнок рядом, доверие от 35.';
    r.chain.push({year:w.year,holder:q.id});
    q.memories.push(w.year+' · В семейной песне осталось место для моего голоса.');
    const text='Слова о двух чашках перешли следующему поколению.';
    w.history.push({year:w.year,type:'Семейная память',title:'Из уст в уста',text,people:[p.id,q.id]});
    return text;
  }
  if(act!=='sing'||p===g)return 'Эту песню могут исполнить потомки.';
  const why=blocked(w,p,g);
  if(why)return why;
  p.needs.energy-=15;
  nature(p).inheritedYear=w.year;
  r.played={year:w.year,holder:p.id};
  for(const [,apply] of effect(g,r))apply(p);
  const text='За семейным столом снова прозвучали оба голоса.';
  p.memories.push(w.year+' · '+text);
  w.history.push({year:w.year,type:'Семейная память',title:'Третья чашка',text,people:[g.id,p.id]});
  return text+' '+benefit(g,r)+'.';
}

export function songPanel(w:World,p:Person){
  let out='';
  for(const g of w.people.values()){
    const n=g.nature,r=n?.refrain;
    if(!r){
      if(p===g&&p.race==='hybrid'&&n?.council)out+='<section class="refrain"><b>Две чашки</b><p>После совета примени дары первой и второй линий в разные годы. Так начнётся семейная песня.</p></section>';
      continue;
    }
    if(g!==p&&!r.chain.some(s=>s.holder===p.id))continue;
    const button=(act:string,text:string)=>'<button data-verse="'+act+'" data-source-id="'+g.id+'" data-date="'+w.year+'">'+text+'</button>';
    out+='<section class="refrain" data-family-owner="'+g.id+'"><b>Две чашки · '+r.source.year+' г.</b><p>'+lines[0]+'</p>';
    if(!r.second){
      out+='<small>Начало · '+r.first.year+' г. Теперь в другом году примени дар '+(r.first.index?'первой':'второй')+' линии.</small></section>';
      continue;
    }
    out+='<p>'+lines[1]+'</p><small>Песня сложена в '+r.second.year+' г. · поколений '+(r.chain.length+1)+'</small>';
    if(r.played)out+='<small>'+r.played.year+' г. · Песня исполнена. На столе появилась третья чашка.</small>';
    else if(current(g,r)!==p.id)out+='<small>Слова хранят потомки.</small>';
    else{
      const reason=denied(w,p,r);
      if(reason)out+='<small>'+reason+'</small>';
      else{
        if(g!==p){
          const why=blocked(w,p,g);
          out+=why?'<small>'+why+'</small>':button('sing','Исполнить один раз · 15 энергии')+
            '<small>'+esc(benefit(g,r))+'. Займёт родовой дар этого года и завершит историю.</small>';
        }
        const list=children(w,p);
        out+=list.length?'<label>Следующий хранитель<select>'+list.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+'</option>').join('')+
          '</select></label>'+button('pass','Передать песню')+'<small>Только новый хранитель сможет исполнить песню или передать её дальше со следующего года.</small>':
          '<small>Передай песню знакомому ребёнку рядом. Возраст от 14 лет, доверие от 35.</small>';
      }
    }
    if(r.played)out+=supperPanel(w,p,r,button);
    out+='</section>';
  }
  return out;
}

export function validateSongs(w:World){
  const bad=()=>{throw Error('Повреждена запись семейной песни');};
  const alive=(p:Person,y:number)=>Number.isSafeInteger(y)&&p.born+14<=y&&y<=Math.min(w.year,p.died??Infinity);
  for(const g of w.people.values()){
    const n=g.nature,r=n?.refrain;
    if(r===undefined)continue;
    if(!r||!r.source||!n?.council||r.source.year>n.council.year||!r.first||![0,1].includes(r.first.index)||
      !alive(g,r.first.year)||r.first.year<r.source.year||!Array.isArray(r.chain)||r.chain.length>w.people.size)return bad();
    validateCouncil(w,g,r.source);
    const meal=r.supper;
    if(meal!==undefined){
      if(!meal||!r.played||!Number.isSafeInteger(meal.year)||meal.year<=r.played.year||
         meal.year>w.year||meal.year>(w.people.get(r.played.holder)?.died??Infinity)||
         !['table','post'].includes(meal.mode)||!Array.isArray(meal.answers)||
         meal.answers.length!==Math.min(2,w.year-meal.year)||meal.answers.some(a=>!Object.keys(responses).includes(a)||
         a===(meal.mode==='table'?'letter':'arrive')))return bad();
      const last=meal.result;
      if(w.year<meal.year+3?last!==undefined:!last||last.year!==meal.year+3||
        !Number.isFinite(last.gain)||last.gain<0||last.gain>strength(meal))return bad();
    }
    const second=r.second;
    if(second===undefined){
      if(r.chain.length||r.played!==undefined)return bad();
      continue;
    }
    if(!second||!alive(g,second.year)||second.year<=r.first.year||second.index!==1-r.first.index)return bad();
    const seen=new Set([g.id]);
    let holder=g,last=second.year-1;
    for(const s of r.chain){
      const q=w.people.get(s?.holder);
      if(!q||seen.has(q.id)||!holder.children.includes(q.id)||!q.parents.includes(holder.id)||
        !alive(holder,s.year)||!alive(q,s.year)||s.year<=last)return bad();
      last=s.year;seen.add(q.id);holder=q;
    }
    const play=r.played;
    if(play!==undefined&&(!play||holder===g||play.holder!==holder.id||!alive(holder,play.year)||
      play.year<=last||(holder.nature?.inheritedYear??-Infinity)<play.year))return bad();
  }
}

type Answer='arrive'|'letter'|'decline'|'gone';
type Supper={year:number;mode:'table'|'post';answers:Answer[];result?:{year:number;gain:number}};
const responses={arrive:'У двери раздался знакомый стук.',letter:'В конверте нашёлся лист из семейной тетради.',decline:'Приглашение вернулось нераспечатанным.',gone:'У пустой чашки зажгли свечу памяти.'};
function guestNote(w:World,g:Person,r:Refrain,text:string){
  const people=[g.id,r.played!.holder];
  w.history.push({year:w.year,type:'Семейная память',title:'Место для гостя',text,people});
  const p=w.people.get(r.played!.holder)!;
  if(p.died==null)p.memories.push(w.year+' · '+text);
  return text;
}
function invite(w:World,p:Person,g:Person,r:Refrain,mode:'table'|'post'){
  if(r.supper||r.played?.holder!==p.id||w.year<=r.played.year||denied(w,p,r))return 'Приглашения недоступны.';
  if(p.needs.energy<6)return 'Понадобится 6 энергии.';
  p.needs.energy-=6;
  r.supper={year:w.year,mode,answers:[]};
  return guestNote(w,g,r,mode==='table'?'В старом доме накрыли стол для участников первого совета.':'К двум конвертам приложили чистые страницы. Семья собирает книгу воспоминаний.');
}
function endText(s:Supper){
  if(!s.result?.gain)return 'У стола убрали лишний стул. Показатели не изменились.';
  return (s.mode==='table'?'После ужина стало легче. Настроение +':'Книга хранит голоса родных. Устойчивость +')+s.result.gain+'.';
}
function strength(s:Supper){
  return s.answers.reduce((n,a)=>n+(a==='arrive'?9:a==='letter'?6:a==='gone'?2:0),0);
}
export function tickSupper(w:World,lines:string[]=[]){
  for(const g of w.people.values()){
    const r=g.nature?.refrain,s=r?.supper;
    if(!s||!r?.played||s.result)continue;
    const age=w.year-s.year,p=w.people.get(r.played.holder)!;
    const tell=(text:string)=>{
      guestNote(w,g,r,text);
      if(g.id===w.playerId||r.chain.some(x=>x.holder===w.playerId))lines.push('Место для гостя · '+text);
    };
    if(age<=2&&age===s.answers.length+1){
      const q=w.people.get(age===1?r.source.firstId:r.source.secondId)!;
      const rel=getRel(q,g.id);
      const answer:Answer=q.died!=null?'gone':!rel?.met||rel.trust-rel.grudge<25||!free(w,q)?'decline':
        s.mode==='post'?'letter':q.location===r.source.region&&p.location===r.source.region&&free(w,p)?'arrive':'decline';
      s.answers.push(answer);
      if(q.died==null)q.memories.push(w.year+' · Вспомнился первый семейный совет. '+responses[answer]);
      tell(responses[answer]);
    }else if(age===3&&s.answers.length===2){
      const before=s.mode==='table'?p.needs.mood:p.stats.stability;
      const gain=p.died!=null?0:Math.min(strength(s),Math.max(0,100-before));
      if(s.mode==='table')p.needs.mood+=gain;else p.stats.stability+=gain;
      s.result={year:w.year,gain:Number(gain.toFixed(2))};
      tell(endText(s));
    }
  }
}
function supperPanel(w:World,p:Person,r:Refrain,button:(k:string,t:string)=>string){
  const s=r.supper;
  if(!s){
    if(r.played!.holder!==p.id||w.year<=r.played!.year)return '';
    const place=esc(w.regions.find(x=>x.id===r.source.region)?.name);
    return '<p><b>Место для гостя</b></p><p>Два участника первого совета ответят по очереди. Через три года ты получишь итог. Обиды мешают встрече. Память об ушедшем даёт 2 очка.</p>'+
      '<small>Ужин в регионе «'+place+'» требует твоего присутствия и даёт до 9 настроения за гостя. Письмо из любого места даёт до 6 устойчивости.</small>'+
      (denied(w,p,r)|| (p.needs.energy<6?'<small>Нужно 6 энергии.</small>':button('table','Позвать к столу · 6 энергии')+button('post','Собрать книгу · 6 энергии')));
  }
  return '<p><b>Место для гостя · '+(s.mode==='table'?'Ужин':'Книга')+'</b></p>'+
    s.answers.map((a,i)=>'<small>'+(s.year+i+1)+' г. · '+responses[a]+'</small>').join('')+
    (s.result?'<p>'+s.result.year+' г. · '+endText(s)+'</p>':'<small>Итог в '+(s.year+3)+' г.</small>');
}

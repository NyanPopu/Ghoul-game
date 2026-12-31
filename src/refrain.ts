import {ancestryGifts,nature} from './lineage';
import {validateCouncil,type CouncilRecord} from './hybridCouncil';
import {getRel} from './model';
import {esc} from './journal';
import type {World,Person,RaceId} from './types';

type Verse={year:number;index:0|1};
type Step={year:number;holder:number};
export type Refrain={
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

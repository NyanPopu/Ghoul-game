import type {World,Person,Region} from './types';
import {nature} from './lineage';
import {getRel} from './model';
import {relatives} from './family';
import {clamp} from './core';
import {threadOf,type Silk} from './silk';
import {esc} from './journal';

const title='Колония под карнизом';
type Pattern=Silk['kind'];
const threads:Record<Pattern,[string,string,string]>={
  veil:['Дымчатая вуаль','подозрения −8','опасность −8'],
  shell:['Янтарный панцирь','здоровье +8','защита +8'],
  echo:['Поющая струна','настроение +12','опасность −4, защита +4']
};
const answers={
  house:'Под крышей натянули вторую нить. Теперь она откликнется тому из двоих, кому труднее.',
  watch:'Нить вывели на улицу. Первый же шаг за заставой отдастся в оконных рамах.',
  refuse:'У порога лежит ровно свёрнутый моток. Родня предпочла жить отдельно.',
  moved:'У остывшей печи остался узелок. После отъезда дом опустел.',
  lost:'Одно из двух мест за столом навсегда осталось пустым.',
  silent:'Приглашение так и осталось в щели. К весне его разобрали ласточки.'
};
type Answer=keyof typeof answers;
type Season={year:number;target?:number;gain:number;guard:number};
export type Colony={home:string;owner:number;keeper:number;start:number;kind:Pattern;
  reply?:{year:number;choice:Answer;manual:boolean};seasons:Season[];spindle?:Spindle};
function active(w:World,p:Person){
  return w.playerId===p.id&&w.people.get(p.id)===p&&p.died==null&&!w.pending&&(p.jailedUntil??-Infinity)<=w.year;
}
function candidates(w:World,p:Person){
  return [...relatives(w,p).values()].map(x=>x.person).filter(q=>q.id!==p.id&&q.died==null&&
    q.location===p.location&&w.year-q.born>=18&&(q.jailedUntil??-Infinity)<=w.year&&
    getRel(p,q.id)?.met&&getRel(q,p.id)?.met);
}
function blocked(w:World,p:Person,r:Region){
  if(!active(w,p)||p.race!=='arachne'||w.year-p.born<16||p.location!==r.id||r.colony)return 'Колония сейчас недоступна.';
  if(!p.nature?.haven?.includes(r.id))return 'Сначала устрой здесь «Тайник».';
  if(w.flags['cd_'+p.id+'_buildWeb']!==w.year+1||w.flags['webHome_'+p.id]!==r.id)
    return 'Используй «Построить паутину» здесь в этом году.';
  if(p.needs.energy<6)return 'Понадобится 6 энергии.';
  return '';
}
function write(w:World,c:Colony,step:string,text:string){
  const {home,owner,keeper,start}=c;
  w.history.push({year:w.year,type:'Семья',title,text,people:[],colony:{home,owner,keeper,start,step,...(c.spindle?{heir:c.spindle.heir}:{})}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return text;
}
export function inviteColony(w:World,p:Person,home:string,year:number,id:number){
  const r=w.regions.find(a=>a.id===home),kind=threadOf(p);
  if(!r||!kind||w.year!==year)return 'Приглашение устарело.';
  const reason=blocked(w,p,r);
  if(reason)return reason;
  const q=candidates(w,p).find(a=>a.id===id);
  if(!q)return 'Нужен знакомый взрослый родственник рядом.';
  p.needs.energy-=6;
  const c:Colony={home,owner:p.id,keeper:id,start:year,kind,seasons:[]};
  r.colony=c;
  q.memories.push(year+' · Под дверью мерцает петля из шёлка. Кто-то из родных зовёт жить вместе.');
  return write(w,c,'invite','У очага поставили второй стул. Петля на двери дрогнет с первым весенним ветром.');
}
function interrupted(w:World,c:Colony){
  const pair=[w.people.get(c.owner)!,w.people.get(c.keeper)!];
  if(pair.some(a=>a.died!=null))return 'lost';
  if(pair.some(a=>a.location!==c.home))return 'moved';
}
function answer(w:World,c:Colony,choice:Answer,manual=false){
  c.reply={year:w.year,choice,manual};
  w.people.get(c.owner)!.memories.push(w.year+' · '+answers[choice]);
  return write(w,c,'reply',answers[choice]);
}
function mayReply(w:World,p:Person,c:Colony){
  return !c.reply&&c.keeper===p.id&&w.year===c.start+1&&active(w,p)&&!interrupted(w,c);
}
export function replyColony(w:World,p:Person,home:string,start:number,choice:string){
  const c=w.regions.find(r=>r.id===home)?.colony;
  if(!c||start!==c.start||!mayReply(w,p,c)||!['watch','house','refuse'].includes(choice))return 'Ответ уже недоступен.';
  return answer(w,c,choice as Answer,true);
}
function grows(c:Colony){return c.reply?.choice==='house'||c.reply?.choice==='watch';}
function seasonText(c:Colony,s:Season,p?:Person){
  const n=(v:number)=>Number(v.toFixed(2));
  if(c.reply?.choice==='watch')return 'Дозор у заставы. Опасность −'+n(s.gain)+', защита +'+n(s.guard)+'.';
  if(!s.target)return 'Оба места пустуют. В этот раз сеть молчит.';
  const label={veil:'подозрения −',shell:'здоровье +',echo:'настроение +'}[c.kind];
  return (p?(p.id===s.target?'Тебе':'Родному человеку'):'У очага')+' · '+label+n(s.gain)+'.';
}
function pulse(w:World,r:Region,c:Colony){
  const s:Season={year:w.year,gain:0,guard:0};
  if(c.reply?.choice==='watch'){
    const danger=r.danger,guard=r.guard??0;
    r.danger=clamp(danger-({veil:8,shell:0,echo:4}[c.kind]));
    r.guard=clamp(guard+({veil:0,shell:8,echo:4}[c.kind]));
    s.gain=danger-r.danger;s.guard=r.guard-guard;
  }else{
    const need=(a:Person)=>c.kind==='veil'?100-a.stats.suspicion:c.kind==='shell'?a.stats.health:a.needs.mood;
    const q=[w.people.get(c.owner)!,w.people.get(c.keeper)!].filter(a=>a.died==null&&a.location===r.id)
      .sort((a,b)=>need(a)-need(b)||a.id-b.id)[0];
    if(q){
      s.target=q.id;
      const before=need(q);
      if(c.kind==='veil')q.stats.suspicion=clamp(q.stats.suspicion-8);
      else if(c.kind==='shell')q.stats.health=clamp(q.stats.health+8);
      else q.needs.mood=clamp(q.needs.mood+12);
      s.gain=need(q)-before;
    }
  }
  c.seasons.push(s);
  return write(w,c,'season'+c.seasons.length,seasonText(c,s));
}
export function tickColonies(w:World,lines:string[]=[]){
  for(const r of w.regions){
    const c=r.colony;
    if(!c)continue;
    const tell=(text:string)=>{if(w.playerId===c.owner||w.playerId===c.keeper)lines.push(title+' · '+text);};
    if(c.spindle){settleSpindle(w,r,c,lines);continue;}
    const age=w.year-c.start;
    if(!c.reply&&age>=1){
      const reason=interrupted(w,c);
      if(reason)tell(answer(w,c,reason));
      else if(age>1)tell(answer(w,c,'silent'));
      else if(w.playerId===c.keeper)tell('Реши до конца года, где протянуть нить.');
      else{
        const q=w.people.get(c.keeper)!,rel=getRel(q,c.owner);
        const score=rel?.met?rel.trust-rel.grudge:0;
        tell(answer(w,c,score<30?'refuse':score<65?'watch':'house'));
      }
    }else if(grows(c)&&c.seasons.length<2&&age===2+2*c.seasons.length)tell(pulse(w,r,c));
  }
}
function involved(c:Colony,p:Person){return p.id===c.owner||p.id===c.keeper;}
export function colonyDates(w:World,p:Person){
  return w.regions.flatMap(r=>{
    const c=r.colony;
    if(c?.spindle&&!c.spindle.knot&&(c.spindle.heir===p.id||involved(c,p)))
      return [{title:'Третья нить',date:c.spindle.taken+2,selector:'#colony-'+r.id,detail:r.name+' · Веретено замкнёт нити'}];
    if(!c||!involved(c,p)||(c.reply&&!grows(c))||c.seasons.length===2)return [];
    return [{title,date:c.start+(c.reply?2+c.seasons.length*2:1),selector:'#colony-'+r.id,
      detail:r.name+' · '+(c.reply?'Следующий сезон':mayReply(w,p,c)?'Выбери ответ':'Ответ родни')}];
  });
}
export function colonyPanel(w:World,p:Person){
  return w.regions.map(r=>{
    const c=r.colony,id=esc(r.id);
    if(!c){
      if(p.race!=='arachne'||p.location!==r.id||w.year-p.born<16)return '';
      const why=blocked(w,p,r),list=why?[]:candidates(w,p),t=threads[threadOf(p)!];
      return '<details class="box" id="colony-'+id+'"><summary>'+title+' · '+esc(r.name)+'</summary>'+
        '<p>Пригласи родного человека в тайник. В следующем году он выберет дом или дозор. Если доверия мало, может отказать. Одна попытка в регионе.</p>'+
        '<p class="mini">'+t[0]+' · Дом — '+t[1]+'. Дозор — '+t[2]+'. Два сезона через 2 и 4 года.</p>'+
        (why||(!list.length?'Нужен знакомый родственник с 18 лет в этом регионе.':
          '<label>Разделить очаг<select data-kin>'+list.map(q=>'<option value="'+q.id+'">'+esc(q.name)+' · '+(w.year-q.born)+' лет</option>').join('')+
          '</select></label><button data-nest="invite" data-home="'+id+'" data-start="'+w.year+'">Пригласить · 6 энергии</button>'))+'</details>';
    }
    if(!involved(c,p)){
      if(c.spindle?c.spindle.heir!==p.id:!carries(w,p,c))return '';
      return '<details class="box" id="colony-'+id+'"><summary>Третья нить · '+esc(r.name)+'</summary>'+spindlePanel(w,p,c)+'</details>';
    }
    const t=threads[c.kind],ask=mayReply(w,p,c);
    const btn=(key:string,text:string)=>'<button data-home="'+id+'" data-start="'+c.start+'" data-nest="'+key+'">'+text+'</button>';
    return '<details class="box" id="colony-'+id+'"'+(ask?' open':'')+'><summary>'+title+' · '+esc(r.name)+'</summary>'+
      '<p class="mini">'+c.start+' г. · '+t[0]+'</p>'+
      (c.reply?'<p>'+c.reply.year+' г. · '+answers[c.reply.choice]+'</p>':ask?
        '<p>За стеной щёлкнула прялка. Куда протянуть вторую нить? До конца года можно ответить.</p>'+
        btn('house','У очага · '+t[1])+btn('watch','На заставе · '+t[2])+btn('refuse','Жить отдельно'):
        '<p>Ответ родни в '+(c.start+1)+' г. До ответа оставайтесь в одном регионе.</p>')+
      c.seasons.map(s=>'<p>'+s.year+' г. · '+seasonText(c,s,p)+'</p>').join('')+
      (grows(c)?'<p class="mini">'+(c.seasons.length===2?'Оба сезона прошли.':'Следующий сезон в '+(c.start+2+2*c.seasons.length)+' г. · '+(c.reply!.choice==='house'?t[1]+' одному из двоих в регионе':t[2]))+'</p>':'')+(c.spindle?spindlePanel(w,p,c):'')+'</details>';
  }).join('');
}
export function validateColonies(w:World){
  const bad=():never=>{throw Error('Повреждена летопись колонии');};
  for(const r of w.regions){
    const c=r.colony;
    if(c===undefined)continue;
    if(!c||r.id!==c.home||!Number.isSafeInteger(c.start)||c.start>w.year||c.owner===c.keeper||
       !w.people.has(c.owner)||!w.people.has(c.keeper)||!['veil','shell','echo'].includes(c.kind)||
       !Array.isArray(c.seasons)||c.seasons.length>2||(!grows(c)&&c.seasons.length))bad();
    validateSpindle(w,c,bad);
    const a=c.reply;
    if(a!==undefined&&(!a||!Object.keys(answers).includes(a.choice)||typeof a.manual!=='boolean'||
      !Number.isSafeInteger(a.year)||a.year>w.year||a.year<c.start+1||
      (grows(c)&&a.year!==c.start+1)||(a.manual&&!['watch','house','refuse'].includes(a.choice))))bad();
    c.seasons.forEach((s,i)=>{
      if(!s||s.year!==c.start+2+2*i||s.year>w.year||![s.gain,s.guard].every(x=>Number.isFinite(x)&&x>=0&&x<=12)||
        (s.target!==undefined&&(a?.choice!=='house'||![c.owner,c.keeper].includes(s.target))))bad();
    });
  }
}

// Связь есть, только если на каждом шаге сохранилась нить именно этого родителя.
function carries(w:World,p:Person,c:Colony){
  return p.race==='arachne'&&!involved(c,p)&&w.year-p.born>=18&&c.seasons.length===2&&hasThread(w,p,c);
}
function hasThread(w:World,p:Person,c:Colony){
  const seen=new Set<number>();
  let who:Person|undefined=p;
  while(who&&!seen.has(who.id)){
    if(who.id===c.owner)return true;
    seen.add(who.id);
    const s:Silk|undefined=who.nature?.silk;
    if(!s||s.kind!==c.kind||!who.parents.includes(s.from))return false;
    who=w.people.get(s.from);
  }
  return false;
}
type Knot={year:number;at:string;kind:'bridge'|'fire'|'loss';wards:number[];near:number;far:number};
type Spindle={heir:number;taken:number;knot?:Knot};
function reason(w:World,p:Person,c:Colony){
  if(!active(w,p)||c.spindle||!carries(w,p,c))return 'Веретено сейчас недоступно.';
  if(p.location!==c.home)return 'Вернись в регион колонии за веретеном.';
  if(p.gauges.web<12)return 'Для третьей нити нужно 12 паутины.';
  return '';
}
export function takeSpindle(w:World,p:Person,home:string,start:number){
  const c=w.regions.find(r=>r.id===home)?.colony;
  if(!c||start!==c.start)return 'Старый карниз уже не найти.';
  const why=reason(w,p,c);
  if(why)return why;
  p.gauges.web-=12;
  c.spindle={heir:p.id,taken:w.year};
  return write(w,c,'spindle','Из-под подоконника достали пустое веретено. В руках следующего поколения оно снова закрутилось.');
}
function knotText(k:Knot){
  if(k.kind==='loss')return 'Веретено затихло. На спинке третьего стула близкие оставили петельку на память.';
  if(k.kind==='bridge')return 'В двух городах разом дрогнули сторожевые колокольчики. Защита у дома +'+k.near+', на другом конце +'+k.far+'.';
  if(!k.wards.length)return 'Над очагом уже натянута более прочная сеть. Прежняя защита сохранена.';
  return 'Над очагом сомкнулся полог. Защита продлена до '+(k.year+3)+' г. для '+k.wards.length+' из трёх участников.';
}
function settleSpindle(w:World,r:Region,c:Colony,lines:string[]){
  const s=c.spindle!;
  if(s.knot||w.year!==s.taken+2)return;
  const p=w.people.get(s.heir)!;
  const k:Knot={year:w.year,kind:'loss',at:c.home,near:0,far:0,wards:[]};
  const dest=w.regions.find(x=>x.id===p.location);
  if(p.died==null&&dest){
    k.at=dest.id;
    if(dest.id===r.id){
      k.kind='fire';
      for(const id of [c.owner,c.keeper,s.heir]){
        const q=w.people.get(id)!;
        if(q.died!=null||q.location!==c.home||(q.nature?.ward??-Infinity)>=w.year+3)continue;
        nature(q).ward=w.year+3;k.wards.push(q.id);
      }
    }else{
      k.kind='bridge';
      const fortify=(x:Region)=>{
        const before=x.guard??0;
        x.guard=clamp(before+6);
        return x.guard-before;
      };
      k.near=fortify(r);k.far=fortify(dest);
    }
  }
  s.knot=k;
  const text=write(w,c,'knot',knotText(k));
  for(const id of [c.owner,c.keeper,s.heir]){
    const q=w.people.get(id)!;
    if(q.died==null)q.memories.push(w.year+' · '+text);
    if(w.playerId===id)lines.push('Третья нить · '+text);
  }
}
function spindlePanel(w:World,p:Person,c:Colony){
  const s=c.spindle;
  if(!s){
    if(!carries(w,p,c))return '';
    const why=reason(w,p,c);
    return '<p>Знакомый узор уходит в щель под окном. Внутри лежит веретено. Через два года оно свяжет нити там, где ты окажешься.</p>'+
      '<p class="mini">У очага — защита троим в регионе до конца третьего года после встречи. В пути — до +6 к защите обоих регионов. Одно веретено на колонию.</p>'+
      (why?'<p>'+why+'</p>':'<button data-nest="take" data-home="'+esc(c.home)+'" data-start="'+c.start+'">Принять веретено · 12 паутины</button>');
  }
  const knot=s.knot;
  return '<p>'+s.taken+' г. · Третья нить перешла к следующему поколению.</p>'+
    (knot?'<p>'+knot.year+' г. · '+knotText(knot)+'</p>':
     '<p class="mini">В '+(s.taken+2)+' г. нить замкнётся. '+(s.heir===p.id?
       'Встреть этот год у очага, чтобы защитить семью, или в другом регионе, чтобы связать дозоры.':'Остаётся дождаться, где окажется веретено.')+'</p>');
}
function validateSpindle(w:World,c:Colony,bad:()=>never){
  const s=c.spindle;
  if(s===undefined)return;
  const p=s&&w.people.get(s.heir);
  if(!s||!p||involved(c,p)||c.seasons.length!==2||!Number.isSafeInteger(s.taken)||s.taken<c.start+4||
    s.taken>w.year||s.taken-p.born<18||!hasThread(w,p,c))return bad();
  const k=s.knot;
  if(k===undefined){if(w.year>=s.taken+2)bad();return;}
  if(!k||k.year!==s.taken+2||k.year>w.year||!['bridge','fire','loss'].includes(k.kind)||
    !w.regions.some(r=>r.id===k.at)||(k.kind==='bridge')!==(k.at!==c.home)||
    !Array.isArray(k.wards)||new Set(k.wards).size!==k.wards.length||
    k.wards.some(id=>k.kind!=='fire'||![c.owner,c.keeper,s.heir].includes(id))||
    ![k.near,k.far].every(v=>Number.isInteger(v)&&v>=0&&v<=(k.kind==='bridge'?6:0)))bad();
}

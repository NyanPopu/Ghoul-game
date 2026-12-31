import {cacheRegions,cacheGate,takePortion} from './winterCache';
import {getRel} from './model';
import {clamp} from './core';
import {esc} from './journal';
import {noteLife} from './life';
import {nature} from './lineage';
import type {World,Person} from './types';

const title='Три зарубки';
const endings={
  loss:'У тропы осталась одна пара следов. Встречи больше не будет.',
  apart:'До сторожки не добрались. Тропа занесена.',
  refusal:'На коре перечёркнута первая зарубка. Проводник отказался.',
  missed:'Снег закрыл вторую зарубку. Срок встречи истёк.',
  cold:'Без доверия урок не закончен. Огонь погас.',
  learned:'На сосне третья зарубка. Теперь ты узнаёшь первый шёпот голода.'
};
const paths={
  meal:'Общий огонь · голод −17',
  breath:'Ровное дыхание · самоконтроль +8, человечность +6'
};
type Finish=keyof typeof endings;
type Path=keyof typeof paths;
export type FrostTrail={
  guide:number; start:number; region:string;
  answer?:'asked'|'yes';
  path?:Path; stored?:number;
  end?:{kind:Finish;year:number};
  last?:number;
};

const free=(w:World,p:Person)=>p.died==null&&(p.jailedUntil??0)<=w.year;
const active=(w:World,p:Person)=>w.playerId===p.id&&w.people.get(p.id)===p&&free(w,p)&&!w.pending;
const met=(p:Person,q:Person)=>getRel(p,q.id)?.met&&getRel(q,p.id)?.met;
function split(w:World,p:Person,q:Person,t:FrostTrail){
  if(p.died!=null||q.died!=null)return 'loss';
  if(!free(w,p)||!free(w,q)||!met(p,q)||p.location!==t.region||q.location!==t.region)return 'apart';
}
function record(w:World,p:Person,t:FrostTrail,step:string,text:string){
  w.history.push({year:w.year,type:'Северная тропа',title,text,people:[p.id,t.guide],
    frost:{start:t.start,region:t.region,step,...(step==='meal'?{stored:t.stored}:{})}});
  if(w.history.length>4000)w.history.splice(0,1500);
  if(p.died==null)noteLife(w,p,title+' · '+text);
  return text;
}
function close(w:World,p:Person,t:FrostTrail,kind:Finish){
  t.end={kind,year:w.year};
  return record(w,p,t,kind,endings[kind]+(kind==='learned'?' '+paths[t.path!]+'.':''));
}
function gate(w:World,p:Person){
  if(!active(w,p)||p.race!=='wendigo')return 'Тропа сейчас недоступна.';
  if(w.year-p.born<14)return 'На тропу можно выйти с 14 лет.';
  const old=p.nature?.frost;
  if(old&&(!old.end||old.end.kind==='learned'||old.end.year>=w.year))return 'Новая тропа сейчас недоступна.';
  if(!p.nature?.winterCaches?.some(c=>c.region===p.location&&c.stored.some(y=>w.year-y<3)))
    return 'Сначала пополни зимний тайник в этом регионе.';
  return p.needs.energy<5?'Нужно 5 энергии.':'';
}
function guides(w:World,p:Person){
  return p.rels.map(l=>w.people.get(l.with)).filter((q):q is Person=>
    !!q&&q!==p&&q.born<=p.born-4&&w.year-q.born>=18&&free(w,q)&&q.location===p.location&&!!met(p,q));
}
export function askGuide(w:World,p:Person,id:number){
  const reason=gate(w,p);
  if(reason)return reason;
  const q=guides(w,p).find(x=>x.id===id);
  if(!q)return 'Проводник недоступен.';
  const t=nature(p).frost={start:w.year,guide:q.id,region:p.location};
  p.needs.energy-=5;
  return record(w,p,t,'start','У сосны оставлена просьба показать зимнюю тропу. Ответ в '+(w.year+1)+' году.');
}

function answer(w:World,p:Person,t:FrostTrail,yes:boolean){
  if(!yes)return close(w,p,t,'refusal');
  t.answer='yes';
  return record(w,p,t,'yes','Проводник зажёг фонарь. До конца года выбери испытание у тайника.');
}
export function answerGuide(w:World,q:Person,who:number,start:number,choice:string){
  const p=w.people.get(who),t=p?.nature?.frost;
  if(!p||!t||t.guide!==q.id||t.start!==start||t.end||t.answer!=='asked'||w.year!==start+1||
    !active(w,q)||split(w,p,q,t)||choice!=='yes'&&choice!=='no')return 'Встреча недоступна.';
  return answer(w,p,t,choice==='yes');
}
export function sharePortion(w:World,p:Person,q:Person){
  const bond=getRel(q,p.id);
  if(!bond?.met)return 'Проводник недоступен.';
  const serving=takePortion(w,p,11);
  if(typeof serving==='string')return serving;
  const guideRelief=Math.min(11,q.needs.hunger);
  q.needs.hunger=clamp(q.needs.hunger-guideRelief);
  bond.trust=clamp(bond.trust+10);
  return {...serving,guideRelief};
}

function trialCost(w:World,p:Person,path:Path){
  return path==='meal'?cacheGate(w,p,'take'):p.gauges.essence>=16?'':'Нужно 16 силы сущности';
}
export function chooseTrail(w:World,p:Person,id:number,start:number,path:string){
  const q=w.people.get(id),t=p.nature?.frost;
  if(!active(w,p)||!q||!t||t.end||t.guide!==q.id||t.start!==start||w.year!==start+1||t.answer!=='yes'||
    t.path||split(w,p,q,t)||path!=='meal'&&path!=='breath')return 'Испытание недоступно.';
  const denied=trialCost(w,p,path);
  if(denied)return denied;
  let text:string;
  if(path==='meal'){
    const serving=sharePortion(w,p,q);
    if(typeof serving==='string')return serving;
    t.stored=serving.stored;
    const relief=serving.guideRelief;
    text='Пополам у огня. Припасы '+serving.stored+' г. · голод −'+serving.relief+
      ', голод проводника −'+relief+', доверие +10.';
  }else{
    p.gauges.essence-=16;
    p.stats.stability=clamp(p.stats.stability+6);
    text='Шаг и вдох. Следы больше не ведут по кругу. Сила сущности −16, устойчивость +6.';
  }
  t.path=path;
  return record(w,p,t,path,text);
}

function resolve(w:World,p:Person,t:FrostTrail){
  const q=w.people.get(t.guide)!;
  if(w.year===t.start+1&&t.answer)return;
  const blocked=split(w,p,q,t);
  if(blocked)return close(w,p,t,blocked);
  const trust=getRel(q,p.id)!.trust;
  if(w.year===t.start+1){
    if(q.id===w.playerId){
      t.answer='asked';
      return record(w,p,t,'asked','У сосны ждут ответа. Открой «Семью», чтобы решить, идти ли на встречу.');
    }
    const score=trust+(q.traits.some(x=>x==='loyal'||x==='kind')?15:0)
      -(q.traits.some(x=>x==='paranoid'||x==='coward')?20:0);
    return answer(w,p,t,score>=45);
  }
  if(!t.path)return close(w,p,t,'missed');
  if(trust<40)return close(w,p,t,'cold');
  return close(w,p,t,'learned');
}
export function tickFrost(w:World,news:string[]=[]){
  for(const p of w.people.values()){
    const t=p.nature?.frost;
    if(!t||t.end||w.year<=t.start)continue;
    const text=resolve(w,p,t);
    if(text&&(p.id===w.playerId||t.guide===w.playerId))news.push(title+' · '+text);
  }
}

// После ежегодного роста голода, до штрафа за потерю контроля. Обычный голод не меняется.
export function winterReflex(w:World,p:Person){
  const t=p.nature?.frost;
  if(!t?.path||t.end?.kind!=='learned'||t.end.year>=w.year||t.last!=null&&w.year<t.last+3||
    p.died!=null||!(p.gauges.hunger>80))return;
  t.last=w.year;
  if(t.path==='meal')p.gauges.hunger=clamp(p.gauges.hunger-17);
  else{
    p.stats.selfControl=clamp(p.stats.selfControl+8);
    p.gauges.humanityG=clamp(p.gauges.humanityG+6);
  }
  return record(w,p,t,'reflex',paths[t.path]+'.');
}

export function validateFrost(w:World,p:Person){
  const t=p.nature?.frost;
  if(t===undefined)return;
  const q=t&&w.people.get(t.guide),fail=()=>{throw Error('Повреждены сведения о зимней тропе');};
  if(!q||q===p||p.race!=='wendigo'||!Number.isSafeInteger(t.start)||t.start<Math.max(p.born+14,q.born+18)||
    q.born>p.born-4||t.start>Math.min(w.year,p.died??Infinity,q.died??Infinity)||
    !cacheRegions.some(k=>k===t.region)||!w.regions.some(r=>r.id===t.region)||p.nature?.cacheDepositYear==null)return fail();
  const year=t.end?.year??w.year;
  if(t.answer!==undefined&&(t.answer!=='asked'&&t.answer!=='yes'||year<=t.start||
    Math.min(q.died??Infinity,p.died??Infinity)<t.start+1))return fail();
  if(t.path!==undefined&&(t.answer!=='yes'||t.path!=='breath'&&t.path!=='meal'))return fail();
  if(t.path==='meal'?(!Number.isSafeInteger(t.stored)||t.stored!<Math.max(t.start-1,p.born+12)||
    t.stored!>t.start+1||(p.nature?.cacheUseYear??-Infinity)<t.start+1||
    p.nature?.winterCaches?.some(c=>c.stored.includes(t.stored!))):t.stored!==undefined)return fail();
  if(t.end===undefined){
    if(w.year>t.start+1||w.year===t.start+1&&!t.answer)return fail();
  }else{
    const e=t.end;
    if(!e||typeof e.kind!=='string'||!Object.prototype.hasOwnProperty.call(endings,e.kind)||!Number.isSafeInteger(year)||year>w.year||
      year<t.start+1||year>t.start+2||e.kind==='refusal'&&(year!==t.start+1||t.answer==='yes')||
      (e.kind==='learned'||e.kind==='cold')&&(!t.path||year!==t.start+2||year>Math.min(q.died??Infinity,p.died??Infinity))||
      e.kind==='missed'&&(year!==t.start+2||!!t.path)||e.kind==='loss'&&Math.min(q.died??Infinity,p.died??Infinity)>year)return fail();
  }
  if(t.last!==undefined&&(t.end?.kind!=='learned'||!Number.isSafeInteger(t.last)||t.last<=year||t.last>(p.died??w.year)))return fail();
}

export function guideInbox(w:World,q:Person){
  if(!active(w,q))return '';
  const mail:string[]=[];
  for(const p of w.people.values()){
    const t=p.nature?.frost;
    if(!t||t.guide!==q.id||t.end||t.answer!=='asked'||w.year!==t.start+1||split(w,p,q,t))continue;
    const attr=' data-who="'+p.id+'" data-start="'+t.start+'"';
    mail.push('<section class="night-letter frost-inbox"><header>'+title+' · до конца года</header>'+
      '<h3>Фонарь у сосны</h3><p>№'+p.id+' просит показать дорогу к зимней сторожке. Если согласишься, вернись к этому герою в том же году, чтобы выбрать испытание.</p>'+
      '<button data-guide-answer="yes"'+attr+'>Зажечь фонарь</button><button data-guide-answer="no"'+attr+'>Отказаться</button></section>');
  }
  return mail.join('');
}
function trialView(w:World,p:Person,t:FrostTrail){
  const q=w.people.get(t.guide)!;
  const place=w.regions.find(r=>r.id===t.region)!;
  const lead='<div class="frost-track"><b>'+t.start+' — '+(t.start+2)+' · '+esc(place.name)+'</b><br>Проводник №'+t.guide+'</div>';
  if(t.end){
    const first=Math.max(t.end.year+1,(t.last??-Infinity)+3);
    return lead+'<p>'+endings[t.end.kind]+'</p>'+(t.end.kind==='learned'?
      '<b>'+paths[t.path!]+'</b><p>При годовом росте голода выше 80, до штрафа за потерю контроля. Раз в три года. '+
      (t.last!=null?'Последний раз в '+t.last+' г. ':'')+'Ближайшая проверка в '+Math.max(first,w.year+1)+' г.</p>':
      w.year===t.end.year?'<p>Снова попросить о помощи можно в следующем году.</p>':'');
  }
  if(split(w,p,q,t))return lead+'<p>Встреча недоступна. Для продолжения оба должны быть живы и свободны в исходном регионе в конце года.</p>';
  if(!t.answer)return lead+'<p>Первая зарубка. Ответ в '+(t.start+1)+' году. Добрый или верный проводник охотнее поможет. Осторожный может отказать.</p>';
  if(t.answer==='asked')return lead+'<p>Ответь за проводника в разделе «Семья» до конца года.</p>';
  const terms='<p class="mini">Для последней встречи в '+(t.start+2)+' году останьтесь в этом регионе. Доверие проводника от 40, сейчас '+getRel(q,p.id)!.trust+'.</p>';
  if(t.path)return lead+'<p>Вторая зарубка. Выбран навык «'+paths[t.path]+'».</p>'+terms;
  const choice=(k:Path,label:string)=>{
    const denied=active(w,p)?trialCost(w,p,k):'Сейчас недоступно';
    return '<button data-frost-path="'+k+'" data-guide="'+t.guide+'" data-start="'+t.start+'"'+(denied?' disabled':'')+'>'+
      label+'</button><p class="mini">'+(denied?esc(denied)+'. ':'')+'Навык · '+paths[k]+'.</p>';
  };
  return lead+'<p>Фонарь горит. У огня две миски. За окном следы босых ног обрываются в снегу. До конца этого года выбери путь.</p>'+
    choice('meal','Разделить порцию · голод обоих до −11, доверие +10')+
    choice('breath','Идти по следу · −16 силы сущности, устойчивость +6')+
    '<p class="mini">Трапеза использует обычную порцию из тайника за этот год. Оба навыка срабатывают при голоде выше 80 раз в три года.</p>'+terms;
}
export function frostPanel(w:World,p:Person){
  if(p.race!=='wendigo')return '';
  const t=p.nature?.frost;
  let content=t?trialView(w,p,t):'';
  if(!t||t.end&&t.end.kind!=='learned'&&t.end.year<w.year){
    const denied=gate(w,p),contacts=denied?[]:guides(w,p);
    content+='<p>На краю леса ты находишь сосну с тремя старыми зарубками. Кто-то уже знал, как пережить голод. Попроси провести тебя к сторожке.</p>'+
      '<p class="mini">Три зимы в одном регионе. Нужен знакомый от 18 лет, старше тебя хотя бы на четыре года. Для согласия важны доверие и характер.</p>'+
      (contacts.length?'<label>Проводник<select id="frost-guide">'+contacts.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' · №'+q.id+' · доверие '+getRel(q,p.id)!.trust+'</option>').join('')+
        '</select></label><button id="frost-ask">Оставить просьбу · −5 энергии</button>':
        '<p class="mini">'+esc(denied||'Сначала познакомься со старшим жителем этого региона.')+'</p>');
  }
  return '<details class="box" id="frost-trail"><summary>'+title+(t&&!t.end?' · '+(t.path?'2 из 3':t.answer==='yes'?'испытание':'1 из 3'):'')+
    '</summary><div class="frost-bark">'+content+'</div></details>';
}

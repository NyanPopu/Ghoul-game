import {getRel} from './model';
import {nature} from './lineage';
import {noteLife} from './life';
import {esc} from './journal';
import {visionFor,sameSides,type Vision} from './bansheeVision';
import type {World,Person} from './types';

// Указатель на состоявшееся спасение. Имя и природа того, кто предупредил,
// в семейную запись не попадают. Пара отправитель + год уникальна.
type Source={seer:number;issued:number;parent:number};
export type GlassMemory=Source & {learned:number;spent?:number};
type Entry={key:Source;v:Vision};

function source(w:World,p:Person,key:Source){
  if(!p.parents.includes(key.parent))return;
  const seer=w.people.get(key.seer),parent=w.people.get(key.parent);
  const v=seer&&visionFor(seer,key.issued);
  if(parent&&parent.children.includes(p.id)&&v?.target===parent.id&&v.end?.kind==='matched')return {parent,v};
}

function stories(w:World,ids:{has(id:number):boolean}){
  const entries:Entry[]=[];
  for(const s of w.people.values()){
    if(!s.nature?.visions)continue;
    for(const v of s.nature.visions){
      if(v.end?.kind==='matched'&&ids.has(v.target))
        entries.push({key:{seer:s.id,issued:v.year,parent:v.target},v});
    }
  }
  return entries.sort((a,b)=>b.v.end!.year-a.v.end!.year||b.v.year-a.v.year||a.key.seer-b.key.seer);
}
function risk(w:World,v:Vision){
  return v.sides?'Столкновение фракций №'+v.sides.join(' и №'):
    'Поездка из региона «'+esc(w.regions.find(r=>r.id===v.region)?.name)+'»';
}
function fragment(v:Vision){
  return v.sides?'«Люди по обе стороны площади опустили знамёна. Свернуть в переулок ещё было время».':
    '«Из лужи на меня смотрело расколотое колесо. Мне удалось сойти с повозки за миг до поворота».';
}
function reason(w:World,p:Person,q:Person){
  if(p.died!=null||w.pending||w.playerId!==p.id||w.people.get(p.id)!==p||
    (p.jailedUntil??0)>w.year||p.nature?.glass)return 'Сейчас недоступно.';
  if(w.year-p.born<14)return 'Вернись в 14 лет.';
  if(q.died==null){
    const rel=getRel(q,p.id);
    if(!rel?.met||!getRel(p,q.id)?.met||p.location!==q.location)return 'Поговорите лично в одном регионе.';
    if(rel.trust<50)return 'Нужно доверие родителя от 50. Сейчас '+rel.trust+'.';
  }
  return p.needs.energy<6?'Нужно 6 энергии.':'';
}
function record(w:World,p:Person,m:GlassMemory,v:Vision,text:string){
  w.history.push({year:w.year,type:'Семейная память',title:'Осколок в раме',text,
    people:[m.parent,p.id],vision:{issued:m.issued,region:v.region,...(v.sides?{sides:[...v.sides]}:{})}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return noteLife(w,p,text);
}
export function learnGlass(w:World,p:Person,key:Source){
  const entry=source(w,p,key);
  if(!entry||entry.v.end!.year>w.year)return 'Нет такой семейной записи.';
  const {parent,v}=entry;
  const denied=reason(w,p,parent);
  if(denied)return denied;
  p.needs.energy-=6;
  const m=nature(p).glass={seer:key.seer,parent:parent.id,issued:v.year,learned:w.year};
  return record(w,p,m,v,(parent.died==null?'Теперь я знаю, как избежать беды. ':'В семейном архиве нашлась подсказка. ')+risk(w,v)+'.');
}

// Вызывается только после броска опасности и проверки обычного предупреждения.
export function spendGlass(w:World,p:Person,incident:'road'|'faction',sides?:[number,number]){
  const m=p.nature?.glass;
  if(!m||m.spent!=null||m.learned>w.year||p.died!=null||w.people.get(p.id)!==p)return;
  const v=source(w,p,m)?.v;
  if(!v||incident!==v.end!.incident||
    (incident==='road'?p.location!==v.region:!sameSides(v.sides,sides)))return;
  m.spent=w.year;
  return record(w,p,m,v,'Семейная история помогла избежать беды. '+risk(w,v)+'. Осколок погас.');
}

export function validateGlass(w:World,p:Person){
  const m=p.nature?.glass;
  if(m===undefined)return;
  const entry=m&&source(w,p,m);
  const until=p.died??w.year;
  if(!entry||!Number.isSafeInteger(m.learned)||m.learned<Math.max(p.born+14,entry.v.end!.year)||
    m.learned>until||m.spent!==undefined&&(!Number.isSafeInteger(m.spent)||m.spent<m.learned||m.spent>until))
    throw Error('Повреждена память об осколке');
}

export function glassArchive(w:World,kin:ReadonlyMap<number,unknown>){
  const entries=stories(w,kin);
  if(!entries.length)return '';
  const traces=new Map<string,string[]>();
  for(const id of kin.keys()){
    const m=w.people.get(id)?.nature?.glass;
    if(!m)continue;
    const k=m.seer+'/'+m.issued,rows=traces.get(k)??[];
    rows.push('№'+id+' · '+m.learned+' г. · урок усвоен'+(m.spent!=null?' · '+m.spent+' г. · спасение':''));
    traces.set(k,rows);
  }
  return '<section class="box" data-glass-archive><div class="boxtitle">Осколки в раме</div>'+
    entries.map(({key,v})=>'<details class="kin-story"><summary>'+v.end!.year+' г. · спасение №'+key.parent+'</summary>'+
    '<p>'+fragment(v)+'</p><p>'+risk(w,v)+'.</p>'+
    (traces.get(key.seer+'/'+key.issued)??[]).map(t=>'<p>'+t+'</p>').join('')+'</details>').join('')+'</section>';
}

export function glassPanel(w:World,p:Person){
  const m=p.nature?.glass;
  const start='<section class="night-letter glass-frame" data-glass-panel><header>Семейная память</header><h3>Осколок в раме</h3>';
  if(m){
    const entry=source(w,p,m);
    if(!entry)return '';
    return start+'<p>'+risk(w,entry.v)+'.</p><footer>'+m.learned+' г. · урок родителя №'+m.parent+
      (m.spent!=null?' · спасение в '+m.spent+' г.':' · защита на один случай')+'</footer></section>';
  }
  if(!p.parents.length)return '';
  const entries=stories(w,new Set(p.parents));
  if(!entries.length)return '';
  return start+'<p>Запомни одну историю на всю жизнь. Она поможет один раз, если повторится такая же опасность.</p>'+
    entries.map(({key,v},i)=>{
      const q=w.people.get(key.parent)!;
      const denied=reason(w,p,q);
      return '<div class="glass-entry"><b>'+v.end!.year+' г. · родитель №'+q.id+'</b><p>'+fragment(v)+'</p>'+
        '<strong>'+risk(w,v)+'</strong><button data-glass-choice="'+i+'"'+(denied?' disabled':'')+'>'+
        (q.died==null?'Расспросить о спасении':'Изучить личные записи')+' · −6 энергии</button>'+
        (denied?'<small>'+esc(denied)+'</small>':'')+'</div>';
    }).join('')+'<footer>Сначала действует обычное предупреждение.'+
      (entries.some(x=>x.v.sides)?' Опасность в войне грозит членам фракций, пока ты играешь за другого героя.':' Если поедешь из другого региона, осколок останется цел.')+'</footer></section>';
}

// Замыкание хранит постоянный ключ, а не место в заново отсортированном списке.
export function bindGlass(root:HTMLElement,w:World,p:Person,done:(msg:string)=>void){
  if(!root.querySelector('[data-glass-choice]'))return;
  const entries=stories(w,new Set(p.parents));
  root.querySelectorAll<HTMLButtonElement>('[data-glass-choice]').forEach(button=>{
    const {key}=entries[Number(button.dataset.glassChoice)];
    button.addEventListener('click',()=>done(learnGlass(w,p,key)));
  });
}

import type {World, Person} from './types';
import {known} from './portrait';


type Mode='thirst'|'portrait';
type Reading={year:number;thirst:number};
export type Dial={start:number;parents:number[];eclipse:boolean;readings:Reading[];
  align:{year:number;mode:Mode}[];uses:{year:number;mode:Mode}[]};

const name={thirst:'Жажда',portrait:'Портрет'};
const modeOk=(s:string):s is Mode=>s==='thirst'||s==='portrait';
const cost=15;
const good=(d:Dial)=>d.readings.filter(r=>r.thirst<=60).length;
const left=(p:Person,d:Dial)=>1+good(d)+d.parents.length+Number(d.eclipse)+Number(d.start-p.born>=60)-d.uses.length;
const active=(d:Dial)=>d.align[d.align.length-1];
function parents(w:World,p:Person){
  if(p.origin==='приёмная семья')return [];
  return Array.from(new Set(p.parents)).filter(id=>{
    const q=w.people.get(id);
    return q&&known(p,q)&&q.race==='vampire';
  }).slice(0,2);
}
function report(w:World,p:Person,text:string){
  p.bio.push({year:w.year,text});
  if(p.id===w.playerId)w.playerChronicle.push(w.year+': '+text);
  w.history.push({year:w.year,type:'Семейная память',title:'Солнечные часы',text:'На медном круге появилась новая отметка.',people:[p.id]});
}
function reason(w:World,p:Person){
  if(w.playerId!==p.id||p!==w.people.get(p.id)||p.died!=null||w.pending||p.race!=='vampire'||!p.nature||
    (p.jailedUntil??-Infinity)>w.year)return 'Часы сейчас недоступны.';
  if(w.year-p.born<16)return 'Начертить круг можно с 16 лет.';
  const d=p.nature.dial;
  if(!d)return p.gauges.blood<cost||p.needs.energy<8?'Нужно 15 силы крови и 8 энергии.':'';
  if(active(d).year>=w.year)return 'Стрелка уже выставлена в этом году.';
  if(d.readings.length===3&&left(p,d)===0)return 'Последняя тень ушла. Остались только записи.';
  return p.needs.energy<4?'Для поворота нужно 4 энергии.':'';
}
export function setDial(w:World,p:Person,year:number,mode:string){
  if(w.year!==year||!modeOk(mode))return 'Этот выбор недоступен.';
  const deny=reason(w,p);
  if(deny)return deny;
  const n=p.nature!;
  if(!n.dial){
    p.gauges.blood-=cost;p.needs.energy-=8;
    n.dial={start:year,parents:parents(w,p),eclipse:n.forms.includes('path1'),align:[{year,mode}],readings:[],uses:[]};
    report(w,p,'Черчу солнечные часы. Три года буду отмечать длину тени.');
    return 'Первая отметка появится в '+(w.year+1)+' г.';
  }
  if(active(n.dial).mode===mode)return 'Стрелка уже на этом делении.';
  p.needs.energy-=4;
  n.dial.align.push({year,mode});
  return 'Стрелка переведена · '+name[mode];
}
// Called after yearly gauge growth and before the existing portrait and thirst checks.
export function readDial(w:World,p:Person){
  const d=p.nature?.dial;
  if(!d||p.died!=null||p.race!=='vampire')return;
  if(d.readings.length<3&&w.year===d.start+d.readings.length+1){
    d.readings.push({year:w.year,thirst:p.gauges.thirst});
    if(d.readings.length===3)report(w,p,'Часы готовы. На циферблате осталось теней · '+left(p,d)+'. Первая защита возможна со следующего года.');
  }
  if(active(d).year>=w.year||w.year<=d.start+3||d.readings.length!==3||!left(p,d)||d.uses[d.uses.length-1]?.year===w.year)return;
  const mode=active(d).mode;
  if(mode==='portrait'){
    if(!portraitDue(w,p))return;
    report(w,p,'На старом портрете лицо закрыла тень. Архив не прибавил 18 подозрений.');
  }else{
    if(p.gauges.thirst<=75)return;
    p.gauges.thirst-=36;
    report(w,p,'Стрелка прошла сквозь тень. Жажда уменьшилась на 36 до проверки самоконтроля.');
  }
  d.uses.push({year:w.year,mode});
}
export function portraitDue(w:World,p:Person){
  const age=w.year-p.born;
  return age>=60&&age%15===0&&w.year-(p.nature?.identity??p.born)>12;
}
export function portraitCovered(w:World,p:Person){
  const last=p.nature?.dial?.uses.slice(-1)[0];
  return last?.year===w.year&&last.mode==='portrait';
}
export function dialLeft(p:Person){
  return p.nature?.dial?left(p,p.nature.dial):0;
}
export function nextPortrait(w:World,p:Person){
  const earliest=Math.max(w.year+1,p.born+60,(p.nature?.identity??p.born)+13);
  return p.born+Math.ceil((earliest-p.born)/15)*15;
}
function face(d?:Dial){
  const ticks=Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 40 40)" d="M40 7v5"/>').join('');
  return '<svg aria-hidden="true" viewBox="0 0 80 80" width="70" height="70"><circle cx="40" cy="40" r="38" fill="#22263e"/><g stroke="#edc483" stroke-width="2">'+ticks+
    '<path d="M40 40L'+(d&&active(d).mode==='portrait'?'60 24':'20 24')+'"/></g><circle cx="40" cy="40" r="4" fill="#f3d09d"/>'+
    [0,1,2].map(i=>'<circle cx="'+(29+i*11)+'" cy="56" r="4" fill="'+(!d?.readings[i]?'#636684':d.readings[i].thirst<=60?'#fce097':'#d87674')+'"/>').join('')+'</svg>';
}
export function dialPanel(w:World,p:Person){
  if(p.race!=='vampire'||w.playerId!==p.id||p.died!=null)return '';
  const d=p.nature?.dial,lines=parents(w,p),age=w.year-p.born;
  const deny=reason(w,p);
  const btn=(mode:Mode)=>'<button data-dial="'+mode+'" data-year="'+w.year+'">'+(d?'Повернуть стрелку · ':'Начертить круг · ')+name[mode]+'</button>';
  const reading=d?d.readings.map(x=>'<li>'+x.year+' г. · жажда '+Math.round(x.thirst)+(x.thirst<=60?' · +1 тень':' · пропуск')+'</li>').join(''):'';
  const power=d?left(p,d):1+lines.length+Number(age>=60)+Number(p.nature?.forms.includes('path1')??false);
  return '<details class="box sundial" id="sundial"><summary>Солнечные часы · '+(d?name[active(d).mode]:'возраст крови')+'</summary>'+
    '<header>'+face(d)+'<div><b>Возраст крови · '+age+' г.</b><br>Подтверждённые линии родителей · '+lines.length+' из 2<br>Следующий портрет · '+nextPortrait(w,p)+' г.</div></header>'+
    (d?'<p>'+(d.readings.length<3?'Замеры · '+d.readings.length+' из 3. Накоплено теней · ':'Осталось теней · ')+power+'</p><ul>'+reading+'</ul>'+
      '<small>Защита с '+(d.start+4)+' г. Поворот раз в год · 4 энергии.</small>'+
      d.uses.map(u=>'<small>'+u.year+' г. · '+name[u.mode]+' · −1 тень</small>').join(''):
      '<p>Раз в жизни можно начертить круг за 15 силы крови и 8 энергии. На старте теней · '+power+'.</p>'+
      '<small>К первой тени добавится по одной за возраст от 60 лет, форму «Вампир затмения» и каждого родного родителя, чья вампирская природа тебе известна.</small>')+
    (!d||d.readings.length<3?'<p>Три года подряд часы измеряют жажду после её годового роста. Каждый замер до 60 включительно даёт ещё одну тень. С четвёртого года часы действуют сами.</p>':'')+
    '<p><b>Жажда</b> · при значении выше 75 тень снимает 36 до потери контроля.</p><p><b>Портрет</b> · тень скрывает лицо в архиве и предотвращает рост подозрений на 18. При свежих документах тень сохранится.</p>'+
    (deny?'<small>'+deny+'</small>':d?btn(active(d).mode==='portrait'?'thirst':'portrait'):btn('thirst')+btn('portrait'))+'</details>';
}

export function validateDial(w:World,p:Person){
  const n=p.nature,d=n?.dial;
  if(d===undefined)return;
  const fail=()=>{throw Error('Повреждены солнечные часы');};
  const end=p.died??w.year;
  const legal=(y:number)=>Number.isSafeInteger(y)&&y>=p.born+16&&y<=end;
  if(!d||p.race!=='vampire'||!legal(d.start)||!Array.isArray(d.align)||!d.align.length||
    !Array.isArray(d.uses)||!Array.isArray(d.readings)||!Array.isArray(d.parents)||
    typeof d.eclipse!=='boolean'||d.eclipse&&!n!.forms.includes('path1')||
    new Set(d.parents).size!==d.parents.length||d.parents.length>2||
    // A deceased person's relation list is omitted during save compaction.
    d.parents.some(id=>p.died==null?!parents(w,p).includes(id):
      p.origin==='приёмная семья'||!p.parents.includes(id)||w.people.get(id)?.race!=='vampire'))return fail();
  const elapsed=end-d.start;
  if(d.readings.length>Math.min(elapsed,3)||d.readings.length<Math.min(elapsed-Number(p.died!=null),3)||
    d.readings.some((m,i)=>!m||m.year!==d.start+i+1||!Number.isFinite(m.thirst)||m.thirst<0||m.thirst>100))return fail();
  if(d.align.some((a,i)=>!a||!legal(a.year)||!modeOk(a.mode)||
     (i===0?a.year!==d.start:a.year<=d.align[i-1].year||a.mode===d.align[i-1].mode)))return fail();
  if(left(p,d)<0||d.uses.some((u,i)=>!u||!legal(u.year)||u.year<=d.start+3||
    (i>0&&u.year<=d.uses[i-1].year)||!modeOk(u.mode)||
    u.mode!==d.align.filter(a=>a.year<u.year).pop()?.mode||
    u.mode==='portrait'&&(u.year-p.born<60||(u.year-p.born)%15!==0)))return fail();
}

import type {World,Person} from './types';
import type {MemoryVolume} from './lichArchive';
import {getRel} from './model';
import {esc} from './journal';

type Method='voice'|'place';
type Recovery={volume:number;method:Method;listener?:number;gain:number};
export type LostLine={year:number;lost:number;recovery?:Recovery};
const title='Пропавшая строка';
const latest=(p:Person)=>p.nature?.lostLines?.slice(-1)[0];
const number=(n:number)=>Number(n.toFixed(2));
const complete=(p:Person,v:MemoryVolume,year:number)=>v.authorId!==p.id && v.family &&
  v.spentYear===undefined && v.margins?.length===2 && v.margins[1].year<=year;
const listener=(v:MemoryVolume)=>v.margins?.find(x=>x.kind==='voice')?.listener;

// Вызывается в самой ветке потери. Текст биографии и загрузка не порождают события.
export function loseLine(w:World,p:Person,amount:number){
  if(p.race!=='lich'||!p.nature||p.died!=null||!(amount>0)||latest(p)?.year===w.year)return;
  (p.nature.lostLines??=[]).push({year:w.year,lost:amount});
}
function reason(w:World,p:Person,v:MemoryVolume,method:Method){
  if(p.died!=null||w.pending||(p.jailedUntil??0)>w.year)return 'Сейчас чтение недоступно.';
  if(p.stats.intelligence>=100)return 'Интеллект уже на максимуме.';
  if(method==='place')return p.location===v.region?'':'Вернись к месту написания.';
  const q=w.people.get(listener(v)!);
  if(!q||q.died!=null)return 'Слушателя уже нет в живых.';
  if(q===p)return 'Собственный голос не вернёт строку.';
  if(!getRel(p,q.id)?.met||!getRel(q,p.id)?.met)return 'Вы ещё не знакомы.';
  return q.location!==p.location||(q.jailedUntil??0)>w.year?'Нужна встреча со слушателем.':'';
}
function outcome(r:Recovery){
  return (r.method==='place'?'На камне у порога нашлась недостающая строчка.':'Знакомый голос закончил фразу на полуслове.')+
    ' Том №'+r.volume+' · интеллект +'+number(r.gain)+'.';
}
export function recoverLine(w:World,p:Person,year:number,id:number,method:string){
  const row=latest(p),v=p.nature?.memoryVolumes?.find(x=>x.id===id);
  if(w.playerId!==p.id||w.people.get(p.id)!==p||p.race!=='lich'||!row||row.recovery||
    row.year!==w.year||year!==w.year||!v||!complete(p,v,year)||
    (method!=='place'&&method!=='voice'))return 'Строку сейчас не восстановить.';
  const no=reason(w,p,v,method);
  if(no)return no;
  const gain=Math.min(100-p.stats.intelligence,row.lost);
  const rec:Recovery={method,gain,volume:id,...(method==='voice'?{listener:listener(v)}:{})};
  row.recovery=rec;
  p.stats.intelligence+=gain;
  const text=outcome(rec);
  w.history.push({year,type:'Семейная память',title,text,people:[],
    lostLine:{owner:p.id,volume:v.id,method,...(rec.listener!=null?{listener:rec.listener}:{})}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return text;
}
export function validateLines(w:World){
  const fail=()=>{throw Error('Повреждена запись о пропавшей строке');};
  const volumes=new Map<number,MemoryVolume>();
  for(const p of w.people.values())for(const v of p.nature?.memoryVolumes??[])volumes.set(v.id,v);
  for(const p of w.people.values()){
    const rows=p.nature?.lostLines;
    if(rows===undefined)continue;
    if(p.race!=='lich'||!Array.isArray(rows))return fail();
    let last=-Infinity;
    for(const a of rows){
      if(!a||!Number.isSafeInteger(a.year)||a.year<=last||a.year<p.born||a.year>(p.died??w.year)||
         !Number.isFinite(a.lost)||a.lost<=0||a.lost>3+1e-10)return fail();
      last=a.year;
      const r=a.recovery;
      if(r===undefined)continue;
      const v=r&&volumes.get(r.volume);
      if(!v||!complete(p,v,a.year)||!Number.isFinite(r.gain)||r.gain<=0||r.gain>a.lost)return fail();
      if(r.method==='voice'){
        const q=w.people.get(r.listener!);
        if(!q||q===p||r.listener!==listener(v)||a.year>(q.died??w.year))return fail();
      }else if(r.method!=='place'||r.listener!==undefined)return fail();
    }
  }
}
function choices(w:World,p:Person,v:MemoryVolume){
  const q=w.people.get(listener(v)!);
  const place=w.regions.find(x=>x.id===v.region)!;
  const name=q&&q!==p&&q.died==null&&getRel(p,q.id)?.met?' · '+esc(q.name+' '+q.surname)+' №'+q.id:'';
  const button=(k:Method,label:string)=>{
    const no=reason(w,p,v,k);
    return '<button data-line-way="'+k+'" data-volume="'+v.id+'" data-year="'+w.year+'"'+
      (no?' disabled':'')+'>'+label+'</button>'+(no?'<small>'+esc(no)+'</small>':'');
  };
  return '<div class="line-trace"><b>Том №'+v.id+'</b>'+
    button('voice','Дослушать фразу'+name)+button('place','Прочесть на месте · '+esc(place.name))+'</div>';
}
export function lineCard(w:World,p:Person){
  const a=latest(p);
  if(!a||p.race!=='lich')return;
  const open=a.year===w.year&&!a.recovery;
  const volumes=open?p.nature!.memoryVolumes?.filter(v=>complete(p,v,a.year)):[];
  return {a,open,volumes};
}
export function lineDate(w:World,p:Person){
  const card=lineCard(w,p);
  if(!card||card.a.year!==w.year||card.open&&!card.volumes?.length)return;
  return {date:w.year,title,detail:card.open?'Найти продолжение до конца года':'Строка восстановлена',selector:'#lost-line'};
}
export function linePanel(w:World,p:Person){
  const card=lineCard(w,p);
  if(!card)return '';
  const {a,open,volumes}=card;
  const offer='<p>Строка оборвалась на словах «Я узнаю дорогу, даже если…»</p>'+
    '<p>До конца года можно вернуть до '+number(Math.min(a.lost,100-p.stats.intelligence))+
    ' интеллекта. Выбери один способ. Книга останется у семьи.</p>';
  const main=a.recovery?outcome(a.recovery):!open?'Чернила высохли. Вернуть эту строку уже нельзя.':
    offer+(volumes?.length?volumes.map(v=>choices(w,p,v)).join(''):'Нужен унаследованный том с двумя пометками разных поколений.');
  return '<section class="lost-line" id="lost-line"><b>'+title+' · '+a.year+' г.</b><div>Интеллект −'+number(a.lost)+'</div>'+main+'</section>';
}

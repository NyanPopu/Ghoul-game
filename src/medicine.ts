import type {World,Person} from './types';
import {clamp,hashStr,makeRng} from './core';
import {noteLife} from './life';
import {mindAction,careButton} from './mind';

// Параметры баланса годовой симуляции. Даты обозначают игровые эпохи доступности.
const catalog={
 syphilis:{name:'Сифилис',start:1500,test:1910,therapy:1945,age:18,latent:5,step:9,fee:320,curable:true,sti:true},
 gonorrhea:{name:'Гонорея',start:1200,test:1900,therapy:1945,age:18,latent:1,step:8,fee:250,curable:true,sti:true},
 chlamydia:{name:'Хламидиоз',start:1200,test:1980,therapy:1980,age:18,latent:2,step:6,fee:200,curable:true,sti:true},
 hiv:{name:'ВИЧ-инфекция',start:1960,test:1985,therapy:1996,age:18,latent:5,step:14,fee:350,curable:false,sti:true},
 hbv:{name:'Хронический гепатит B',start:1200,test:1970,therapy:1995,age:18,latent:8,step:7,fee:300,curable:false,sti:true},
 heart:{name:'Сердечная недостаточность',start:1200,test:1900,therapy:1950,age:45,latent:1,step:11,fee:270,curable:false,sti:false},
 kidney:{name:'Хроническая болезнь почек',start:1200,test:1900,therapy:1960,age:30,latent:3,step:9,fee:290,curable:false,sti:false},
 diabetes:{name:'Сахарный диабет 2-го типа',start:1200,test:1920,therapy:1930,age:25,latent:3,step:7,fee:220,curable:false,sti:false},
 cancer:{name:'Рак лёгкого',start:1200,test:1930,therapy:1950,age:40,latent:1,step:19,fee:500,curable:false,sti:false},
} as const;
type Disease=keyof typeof catalog;
const ids=Object.keys(catalog) as Disease[];
type RecordOfCare={id:Disease;since:number;burden:number;diagnosed?:number;treated?:number;lastTick?:number};
export type Medicine={cases:RecordOfCare[];screen?:number;prevention?:number;contact?:number};
const adult=(w:World,p:Person)=>p.died==null&&p.race!=='ghost'&&w.year-p.born>=18;
const visible=(w:World,x:RecordOfCare)=>x.burden>=40||w.year-x.since>=catalog[x.id].latent;
const price=(w:World,x:RecordOfCare)=>w.year>=catalog[x.id].therapy?catalog[x.id].fee:50;
function add(w:World,p:Person,id:Disease){
 const d=catalog[id],s=p.medicine??={cases:[]};
 if(!adult(w,p)||w.year<d.start||w.year-p.born<d.age||s.cases.some(x=>x.id===id))return;
 s.cases.push({id,since:w.year,burden:12});
}
function partner(w:World,p:Person){
 return p.rels.filter(r=>r.met&&['partner','spouse','lover'].includes(r.type)).map(r=>w.people.get(r.with))
 .find(q=>q&&q!==p&&adult(w,q)&&q.location===p.location&&(q.jailedUntil??0)<=w.year&&q.rels.some(r=>r.with===p.id&&r.met&&['partner','spouse','lover'].includes(r.type)));
}
export function medicalAction(w:World,p:Person,act:string){
 if(!act.startsWith('med-'))return mindAction(w,p,act);
 if(!adult(w,p)||w.pending)return 'Приём сейчас недоступен';
 const s=p.medicine??={cases:[]};
 if(act==='med-screen'&&s.screen!==w.year){
  s.screen=w.year;
  const found=s.cases.filter(x=>x.diagnosed===undefined&&(w.year>=catalog[x.id].test||visible(w,x)));
  for(const x of found)x.diagnosed=w.year;
  return noteLife(w,p,found.length?'После обследования назначена помощь. '+found.map(x=>w.year>=catalog[x.id].test?catalog[x.id].name:'Причина недомогания неясна').join(', ')+'.':'Обследование не выявило новых заболеваний. Возможности диагностики ограничены эпохой.');
 }
 if(act==='med-prevent'&&s.prevention!==w.year){
  s.prevention=w.year;return noteLife(w,p,'Вы обсудили профилактику инфекций. Риск при контакте в этом году снижен.');
 }
 if(act==='med-contact'&&s.contact!==w.year&&(p.jailedUntil??0)<=w.year){
  const q=partner(w,p);if(!q||q.medicine?.contact===w.year)return 'Нет доступного взрослого партнёра';
  const t=q.medicine??={cases:[]};s.contact=t.contact=w.year;
  const rng=makeRng(hashStr('pair/'+w.seed+'/'+w.year+'/'+Math.min(p.id,q.id)+'/'+Math.max(p.id,q.id)));
  for(const [from,to] of [[p,q],[q,p]]){
   for(const x of from.medicine!.cases){
    if(!catalog[x.id].sti||x.since>=w.year)continue;
    const reduced=s.prevention===w.year||t.prevention===w.year;
    if(rng.chance((reduced?.035:.22)*(x.treated===w.year&&w.year>=catalog[x.id].therapy?.1:1)))add(w,to,x.id);
   }
   from.needs.mood=clamp(from.needs.mood+3);
  }
  return noteLife(w,p,'Вы с партнёром провели время наедине по взаимному согласию.');
 }
 const x=s.cases.find(x=>'med-treat-'+x.id===act);
 if(!x||x.diagnosed===undefined||x.treated===w.year)return 'Приём уже состоялся или требуется обследование';
 const d=catalog[x.id],fee=price(w,x);
 if(p.money<fee)return 'Не хватает средств на лечение';
 p.money-=fee;x.treated=w.year;
 if(w.year>=d.therapy&&d.curable){
  s.cases=s.cases.filter(r=>r!==x);
  return noteLife(w,p,'Курс завершён. Контрольное обследование подтвердило выздоровление. '+d.name+'.');
 }
 return noteLife(w,p,w.year>=d.therapy?'Начато наблюдение и лечение на год. '+d.name+'.':'В лечебнице помогли облегчить симптомы. Специального лечения в эту эпоху ещё нет.');
}
export function tickMedicine(w:World,p:Person):string|undefined{
 if(!adult(w,p))return;
 const rng=makeRng(hashStr('medicine/'+w.seed+'/'+p.id+'/'+w.year));
 const age=w.year-p.born;
 // Предыстория взрослых жителей. Брак и родство сами по себе не передают инфекцию.
 if(!p.isPlayer&&age>=19&&!p.spouseIds.length&&!p.rels.some(r=>['lover','partner'].includes(r.type))&&!p.medicine?.cases.some(x=>catalog[x.id].sti)&&rng.chance(.003)){
  const pool=ids.filter(k=>catalog[k].sti&&catalog[k].start<=w.year);if(pool.length)add(w,p,rng.pick(pool));
 }
 if(age>=25&&rng.chance(age<45?.002:age<65?.009:.016)){
  const pool=ids.filter(k=>!catalog[k].sti&&age>=catalog[k].age);if(pool.length)add(w,p,rng.pick(pool));
 }
 if(!p.medicine)return;
 for(const x of [...p.medicine.cases]){
  if(x.lastTick===w.year||x.since>=w.year)continue;
  const d=catalog[x.id],treated=x.treated===w.year-1,controlled=treated&&w.year>=d.therapy;
  x.lastTick=w.year;
  const before=x.burden;
  x.burden=clamp(before+(controlled?-12:w.year-x.since<d.latent?1:Math.max(1,d.step+rng.range(-2,3)-(treated?4:0))));
  if(x.diagnosed===undefined&&visible(w,x)&&(w.year-x.since===d.latent||before<40&&x.burden>=40))
   noteLife(w,p,'Недомогание не проходит. В разделе «Активности» доступно бесплатное обследование.');
  if(x.burden>=40){
   p.stats.health=clamp(p.stats.health-(controlled?1:x.burden>=75?6:3),1,100);
   p.needs.energy=clamp(p.needs.energy-4);
   if(before<75&&x.burden>=75)noteLife(w,p,'Состояние серьёзно ухудшилось. Нужна медицинская помощь.');
  }
  if(!controlled&&before>=85&&x.burden>=90&&x.id!=='chlamydia'&&x.id!=='gonorrhea'&&rng.chance(.18))
   return x.diagnosed!==undefined&&w.year>=d.test?'Осложнения болезни · '+d.name:'Осложнения неустановленного заболевания';
 }
 if(!p.isPlayer&&p.medicine.cases.length){
  if(rng.chance(.45))medicalAction(w,p,'med-screen');
  for(const x of [...p.medicine.cases])if(x.diagnosed!==undefined&&rng.chance(.8))medicalAction(w,p,'med-treat-'+x.id);
 }
}
export function medicinePanel(w:World,p:Person){
 if(!adult(w,p))return '';
 const s=p.medicine,other=partner(w,p);
 const rows=(s?.cases??[]).map(x=>{
  const d=catalog[x.id];
  if(x.diagnosed===undefined)return visible(w,x)?'<p>Симптомы требуют обследования.</p>':'';
  return '<div class="kv"><span>'+(w.year>=d.test?d.name:'Причина болезни неизвестна')+'</span><b>'+(x.burden>=75?'Осложнения':x.burden>=40?'Ухудшение':'Наблюдение')+'</b></div>'+
   (x.treated===w.year?'<p class="mini">Помощь на этот год получена.</p>':'<div class="row-actions">'+careButton('med-treat-'+x.id,(w.year<d.therapy?'Облегчить симптомы':d.curable?'Пройти курс':'Лечение на год')+' · $'+price(w,x))+'</div>');
 }).join('');
 return '<section class="box life-panel" id="medicine"><div class="boxtitle">Обследования и инфекции</div>'+rows+
 '<div class="mini muted">Некоторые инфекции протекают без симптомов. Доступные обследования зависят от эпохи. Игровые сроки и риски условны.</div><div class="row-actions">'+
 (s?.screen===w.year?'<span class="mini">Обследование пройдено</span>':careButton('med-screen',w.year>=1985?'Обследование и анализы на ИППП бесплатно':'Бесплатное обследование'))+
 (s?.prevention===w.year?'<span class="mini">Профилактика на этот год пройдена</span>':careButton('med-prevent','Обсудить профилактику'))+
 (other&&(p.jailedUntil??0)<=w.year&&s?.contact!==w.year&&other.medicine?.contact!==w.year?careButton('med-contact','Близость с партнёром по согласию'):'')+'</div></section>';
}
export function validateMedicine(p:Person,year:number){
 const s=p.medicine;if(s===undefined)return;
 const valid=(n:number)=>Number.isSafeInteger(n)&&n>=p.born+18&&n<=Math.min(year,p.died??year);
 if(!s||!Array.isArray(s.cases)||s.cases.length>ids.length||[s.contact,s.screen,s.prevention].some(n=>n!==undefined&&!valid(n))||
 s.cases.some((x,i)=>!x||!ids.includes(x.id)||s.cases.findIndex(y=>y.id===x.id)!==i||
 !valid(x.since)||x.since<catalog[x.id].start||x.since<p.born+catalog[x.id].age||!Number.isInteger(x.burden)||x.burden<0||x.burden>100||
 [x.diagnosed,x.treated,x.lastTick].some(n=>n!==undefined&&(!valid(n)||n<x.since))||
 x.treated!==undefined&&(x.diagnosed===undefined||x.treated<x.diagnosed)))throw Error('Повреждена медицинская карта');
}

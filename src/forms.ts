import type {World,Person,RaceId} from './types';
import {SECRET_FORMS} from './races';
import {nature,note} from './lineage';
import {clamp} from './core';

type Extra=[string,string,(w:World,p:Person)=>boolean,keyof Person['stats']];
const extra:Partial<Record<RaceId,Extra[]>>={
  vampire:[
    ['Бессмертный прародитель','Возраст 100+, двое детей', (w,p)=>w.year-p.born>=100&&p.children.length>=2,'endurance'],
    ['Вампир затмения','Сопротивление солнцу 80+, контроль 70+',(_,p)=>p.gauges.sunResist>=80&&p.stats.selfControl>=70,'magic']],
  werewolf:[
    ['Король волков','Возглавить Великую стаю, связь 90+', (w,p)=>p.gauges.pack>=90&&[...w.factions.values()].some(f=>f.key==='pack'&&f.leaderId===p.id),'influence'],
    ['Дух первой луны','Лунная энергия 95+, контроль 75+',(_,p)=>p.gauges.moon>=95&&p.gauges.control>=75,'agility']],
  banshee:[['Первозданный голос','Голос 85+, связь с духами 75+',(_,p)=>p.gauges.voice>=85&&p.gauges.afterlife>=75,'stability']],
  wendigo:[['Первозданная зима','Зима, сила сущности 75+, голод до 35',(w,p)=>w.year%4===0&&p.gauges.essence>=75&&p.gauges.hunger<=35,'endurance']],
  demon:[['Абсолют бездны','Влияние 60+, заключить пять договоров',(_,p)=>p.stats.influence>=60&&p.gauges.pact>=5,'influence']],
  witch:[['Ведьма времени','Школа времени, связь с фамильяром 50+',(_,p)=>nature(p).school==='Время'&&(nature(p).familiar?.bond??0)>=50,'magic']],
  siren:[['Первородная сирена','Серебряное побережье, глубина 80+',(_,p)=>p.location==='silvercoast'&&p.gauges.depth>=80,'beauty']],
  dragon:[
    ['Дракон времени','Возраст 90+, сокровищница от $10 000',(w,p)=>w.year-p.born>=90&&(nature(p).hoard??0)>=10000,'intelligence'],
    ['Небесный дракон','Стихия 90+, чешуя 80+',(_,p)=>p.gauges.element>=90&&p.gauges.scale>=80,'agility']],
  lich:[['Хранитель душ','Три тома в архиве, якорь 70+',(_,p)=>(nature(p).books??0)>=3&&p.gauges.anchor>=70,'intelligence']],
  kitsune:[['Первородная кицунэ','Девять хвостов, три подношения',(_,p)=>p.gauges.tails===9&&(nature(p).shrine??0)>=3,'agility']],
  arachne:[['Королева бездны','Укрытия в трёх регионах, яд 60+',(_,p)=>(nature(p).haven?.length??0)>=3&&p.gauges.venom>=60,'influence']],
  fallen:[['Вознесённый падший','Свет 85+, человечность 80+',(_,p)=>p.gauges.holy>=85&&p.stats.humanity>=80,'humanity']],
  ghost:[['Дух легенды','Покой 90+, влияние 40+',(_,p)=>p.gauges.calm>=90&&p.stats.influence>=40,'influence']],
  fairy:[['Фея времён года','Выбрать двор, накопить 90 пыльцы',(_,p)=>!!nature(p).court&&p.gauges.fairyDust>=90,'magic']],
  hybrid:[
    ['Абсолютный гибрид','Обе природы 90+, стабильность 80+',(_,p)=>p.gauges.first>=90&&p.gauges.second>=90&&p.gauges.stabilityG>=80,'strength'],
    ['Существо трёх природ','Три линии, стабильность 70+',(_,p)=>nature(p).origins.length===3&&p.gauges.stabilityG>=70,'magic']]
};

export function forms(w:World,p:Person){
  const n=nature(p),base=SECRET_FORMS[p.race]!;
  const start={id:'base',name:base.name,hint:base.conditions.join(' · '),desc:base.desc,effect:base.effect,
    ready:base.check({rank:p.rank,money:p.money,age:w.year-p.born,artifacts:p.artifacts.length,gauges:p.gauges,stats:{...p.stats},factionRank:p.factionRank,traits:p.traits,children:p.children.length})};
  return [start,...(extra[p.race]??[]).map(([name,hint,check,key],i)=>({
    id:'path'+i,name,hint:'Стадия 4+ · завершить историю · '+hint,desc:'Открыта новая ступень силы.',effect:{[key]:12},ready:p.rank>=3&&!!n.ending&&check(w,p)
  }))];
}
export function unlockForms(w:World,p:Person){
  const n=nature(p),unlocked:string[]=[];
  if(p.died!=null)return unlocked;
  for(const f of forms(w,p)){
    if(!f.ready||n.forms.includes(f.id))continue;
    n.forms.push(f.id);unlocked.push(f.name);
    w.flags['secret_'+p.race]=true;
    for(const [key,value] of Object.entries(f.effect)){
      const stat=key as keyof Person['stats'];
      p.stats[stat]=clamp(p.stats[stat]+Number(value));
    }
    p.stats.level+=f.id==='base'?3:1;
    const title='Секретная форма: '+f.name;
    note(w,p,title+'.');
    w.history.push({year:w.year,type:'Секрет',title,text:p.name+' '+p.surname+' · '+f.desc,people:[p.id]});
    w.log.push(w.year+'|'+title);
    w.achievements.secret_form=(w.achievements.secret_form??0)+1;
  }
  return unlocked;
}

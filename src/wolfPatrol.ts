import {trailPartner,completeTrail} from './moonCircle';
import {known} from './portrait';
import {related} from './family';
import { clamp } from './core';
import { noteLife } from './life';
import { lunarYear, nature } from './lineage';
import { market } from './markets';
import { addRel, getRel } from './model';
import type { Person, World } from './types';

export interface PatrolRecord {
  year: number;
  month: number;
  partnerId: number;
  mentorId?: number;
  region: string;
}

const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function patrolTerms(world: World, month: number) {
  const phase = lunarYear(world.year)[month];
  const control = 25 + Math.floor(phase / 3);
  const energy = phase >= 75 ? 16 : 12;
  const safety = phase >= 75 ? 4 : 2;
  return {phase,control,energy,safety};
}
function active(world: World, person: Person): boolean {
  return person.race === 'werewolf' && person.died == null && (person.jailedUntil??0)<=world.year;
}
function gate(world: World, person: Person): string {
  if (!active(world,person) || world.pending) return 'Патруль сейчас недоступен';
  if (world.year-person.born < 16 || person.gauges.pack < 30) return 'Нужны возраст 16+ и связь со стаей 30+';
  if (person.nature?.patrol?.year === world.year) return 'Патруль уже состоялся в этом году';
  const {war,r}=market(world,person.location);
  if (!r || r.claim || war) return 'Патруль закрыт во время войны или осады';
  return '';
}
function partners(world: World, leader: Person): Person[] {
  return leader.rels.filter(rel=>rel.met && rel.trust>=25).map(rel=>world.people.get(rel.with))
    .filter((partner): partner is Person=>!!partner && partner!==leader && known(leader,partner) && active(world,partner) &&
      partner.location===leader.location && world.year-partner.born>=16 && partner.gauges.pack>=30 &&
      partner.nature?.patrol?.year!==world.year && getRel(partner,leader.id)?.met===true &&
      (getRel(partner,leader.id)?.trust??0)>=25);
}

export function moonGuide(world:World,leader:Person,id:number,month:number){
  if(gate(world,leader)||!Number.isInteger(month)||month<0||month>11)return;
  const peer=partners(world,leader).find(q=>q.id===id);
  if(!peer||!related(world,leader,peer)||!known(peer,leader)||
     (getRel(leader,id)?.trust??0)<50||(getRel(peer,leader.id)?.trust??0)<50)return;
  const {phase,control,energy}=patrolTerms(world,month);
  if(phase<75)return;
  const [mentor,pupil]=leader.gauges.control>peer.gauges.control?[leader,peer]:[peer,leader];
  const gap=control-pupil.gauges.control;
  if(gap<=0||gap>15||mentor.gauges.control<control+10||mentor.needs.energy<energy+8||pupil.needs.energy<energy)return;
  return {mentor,pupil,energy,control};
}
export function patrolRegion(world: World, leader: Person, partnerId: number, month: number,guided=false): string {
  const denied=gate(world,leader);
  if (denied) return denied;
  if (!Number.isInteger(month) || month<0 || month>=months.length) return 'Выбери месяц';
  const partner=partners(world,leader).find(person=>person.id===partnerId);
  if (!partner) return 'Выбери знакомого оборотня из своего региона';
  const {control,energy,safety}=patrolTerms(world,month);
  const guide=guided?moonGuide(world,leader,partnerId,month):undefined;
  if(guided&&!guide)return 'Условия совместного выхода изменились.';
  if (!guide&&[leader,partner].some(person=>person.gauges.control<control || person.needs.energy<energy)) {
    return 'Обоим нужны контроль '+control+'+ и '+energy+' энергии для выбранного месяца';
  }
  const place=world.regions.find(region=>region.id===leader.location)!;
  const change=Math.min(safety,place.danger);
  place.danger=clamp(place.danger-change);
  if(guide){
    guide.mentor.needs.energy-=8;
    guide.pupil.gauges.control=clamp(guide.pupil.gauges.control+6);
    addRel(guide.pupil,guide.mentor,world.year,{respect:5});
  }
  for (const [person,friend] of [[leader,partner],[partner,leader]]) {
    person.needs.energy-=energy;
    person.gauges.pack=clamp(person.gauges.pack+4);
    nature(person).patrol={year:world.year,month,partnerId:friend.id,region:place.id,...(guide?{mentorId:guide.mentor.id}:{})};
    addRel(person,friend,world.year,{trust:4});
    noteLife(world,person,'Патруль · '+place.name+' · '+months[month]+' · №'+friend.id+'.');
  }
  completeTrail(world,leader,partner);
  const text=place.name+' · '+months[month]+'. Опасность −'+change+'.'+(guide?' Наставник №'+guide.mentor.id+' помог удержать облик. Контроль ученика +6.':'');
  world.history.push({year:world.year,type:'Патруль стаи',title:'Патруль стаи',text,people:[leader.id,partner.id]});
  if (world.history.length>4000) world.history.splice(0,1500);
  return text;
}

export function validatePatrol(world: World, person: Person): void {
  const record=person.nature?.patrol;
  if (record===undefined) return;
  const partner=record && world.people.get(record.partnerId);
  if (!record || person.race!=='werewolf' || !partner || partner===person || partner.race!=='werewolf' ||
      !Number.isSafeInteger(record.year) || record.year<Math.max(person.born,partner.born)+16 ||
      record.year>Math.min(person.died??world.year,partner.died??world.year) ||
      (record.mentorId!==undefined&&(![person.id,partner.id].includes(record.mentorId)||lunarYear(record.year)[record.month]<75))||
      !Number.isInteger(record.month) || record.month<0 || record.month>=months.length ||
      !world.regions.some(region=>region.id===record.region)) throw Error('Повреждены сведения о патруле стаи');
}

export function patrolPanel(world: World, leader: Person, esc: (value: string)=>string): string {
  if (leader.race !== 'werewolf') return '';
  const denied=gate(world,leader);
  const list=denied?[]:partners(world,leader);
  const last=leader.nature?.patrol;
  const record=last?'<p class="mini">Последний патруль · '+months[last.month]+' '+last.year+' г. · '+
    esc(world.regions.find(region=>region.id===last.region)?.name??last.region)+(last.mentorId?' · наставник №'+last.mentorId:'')+'</p>':'';
  const guest=trailPartner(world,leader);
  if(guest&&list.includes(guest)){list.splice(list.indexOf(guest),1);list.unshift(guest)}
  const controls=list.length?'<label>Напарник<select id="patrol-partner">'+list.map(person=>
      '<option value="'+person.id+'">'+esc(person.name+' '+person.surname)+' №'+person.id+'</option>').join('')+'</select></label>'+
    '<label>Месяц<select id="patrol-month">'+months.map((label,month)=>{
      const {phase,energy,control,safety}=patrolTerms(world,month);
      return '<option value="'+month+'">'+label+' · луна '+phase+' · контроль '+control+'+ · энергия '+energy+' · опасность −'+safety+'</option>';
    }).join('')+'</select></label><button id="wolf-patrol">Пройти патруль</button>'+
    '<p class="mini">Семейный выход при луне от 75. Обоим нужно знать природу друг друга и доверять друг другу на 50+. Наставнику нужно на 10 больше контроля, чем требует месяц. Ученику может не хватать до 15.</p>'+
    '<button id="wolf-guide" hidden></button>':
    '<p class="mini">'+esc(denied||'Сначала узнай природу напарника в его карточке. Нужен оборотень в регионе · возраст 16+, связь со стаей 30+ и взаимное доверие 25+.')+'</p>';
  return '<details id="patrol-panel" class="box"><summary>Патруль стаи</summary>'+
    '<p class="mini">Выбор месяца не меняет год мира. Оба участника расходуют энергию и укрепляют связь со стаей.</p>'+
    (guest?'<p>След прежнего вожака · №'+guest.id+'. '+(list.includes(guest)?'Пройдите вместе до конца года. Обида −12, уважение +6.':'Для встречи нужны общий регион, свобода, доверие 25+, связь 30+ и свободный патруль у обоих.')+'</p>':'')+record+controls+'</details>';
}

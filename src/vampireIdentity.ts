import {confide,witnessPicker,witnessCandidates,witnessStatus,receipt,type KeptName} from './witness';
import { clamp } from './core';
import { related } from './family';
import { nature, note } from './lineage';
import { getRel } from './model';
import type { Person, World } from './types';

const cooldown = 12;
const energyCost = 10;
const validName = /^[\p{L}]+(?:[ -][\p{L}]+)*$/u;

export function identityGate(world: World, person: Person, newName: boolean): string {
  if (world.playerId!==person.id || world.people.get(person.id)!==person || person.race !== 'vampire' || person.died != null || world.pending ||
      (person.jailedUntil ?? 0) > world.year) return 'Документы сейчас недоступны';
  const minimumAge = newName ? 60 : 18;
  if (world.year - person.born < minimumAge) return 'Доступно с ' + minimumAge + ' лет';
  const state=person.nature,kept=state?.keptNames;
  const last=Math.max(state?.identity??-Infinity,kept?.[kept.length-1]?.year??-Infinity);
  if(world.year<last+cooldown)return 'Документы можно обновить в '+(last+cooldown)+' г.';
  if (state?.practice === world.year) return 'Расовая практика уже выполнена в этом году';
  if (person.needs.energy < energyCost) return 'Нужно 10 энергии';
  return '';
}

export function changeIdentity(world: World, person: Person, requestedName?: string, witnessId?:number): string {
  const changeName = requestedName !== undefined;
  const gate = identityGate(world, person, changeName);
  if (gate) return gate;
  const name = requestedName?.normalize('NFC').trim() ?? person.name;
  if (changeName && (name.length > 32 || !validName.test(name))) {
    return 'Введи имя длиной до 32 символов. Допустимы буквы, дефис и пробел.';
  }
  if (changeName && name.toLocaleLowerCase('ru') === person.name.normalize('NFC').toLocaleLowerCase('ru')) {
    return 'Выбери другое имя';
  }

  const witness = witnessId===undefined ? undefined : witnessCandidates(world,person).find(q=>q.id===witnessId);
  if(witnessId!==undefined && (!changeName||!witness))return 'Этот свидетель недоступен. Проверь место встречи и доверие.';
  const state = nature(person);
  let affected = 0;
  let description = 'Документы обновлены. Подозрения −12.';
  if (changeName) {
    const history = state.formerNames ??= [];
    history.push({ name: person.name, year: world.year });
    if (history.length > 64) history.shift();
    description = 'Новая личина · подозрения −30.';
    if(witness) {
      confide(world,person,witness,history[history.length-1]);
      description += ' Свидетель знает твою тайну. Ответ через год.';
    }
    person.name = name;
    for (const acquaintance of person.rels) {
      if (!acquaintance.met) continue;
      const other = world.people.get(acquaintance.with);
      if (!other || other===witness || other.race !== 'human' || other.died != null || related(world, person, other)) continue;
      const relation = getRel(other, person.id);
      if (!relation?.met || relation.trust === 0) continue;
      relation.trust = clamp(relation.trust - 8);
      affected++;
    }
    if (affected) description += ' Доверие знакомых людей −8 (' + affected + ').';
  }
  person.needs.energy -= energyCost;
  person.stats.suspicion = clamp(person.stats.suspicion - (changeName ? 30 : 12));
  state.identity = world.year;
  state.practice = world.year;
  state.mastery += 20;
  note(world, person, description);
  return description;
}

function closeWitnesses(w:World,p:Person){
  return witnessCandidates(w,p).filter(q=>related(w,p,q)||
    ['friend','bestfriend','lover','partner','spouse'].includes(getRel(p,q.id)!.type));
}

// Старая запись о документах остаётся в силе. Солнечные часы и сверка портрета
// по-прежнему отсчитывают срок от настоящей смены документов.
export function standBy(w:World,p:Person,id:number,year:number){
  if(w.year!==year)return 'Письмо из другого года.';
  const reason=identityGate(w,p,true);
  if(reason)return reason;
  const q=closeWitnesses(w,p).find(a=>a.id===id);
  if(!q)return 'Нужен близкий взрослый свидетель в этом регионе.';
  const link=getRel(q,p.id)!;
  const state=nature(p),row:KeptName={year,witness:{id},risk:clamp(100-p.stats.suspicion,0,18),
    relief:clamp(q.stats.suspicion,0,12),trust:clamp(100-link.trust,0,10)};
  confide(w,p,q,row);
  (state.keptNames??=[]).push(row);
  p.needs.energy-=energyCost;
  p.stats.suspicion=clamp(p.stats.suspicion+row.risk);
  q.stats.suspicion=clamp(q.stats.suspicion-row.relief);
  link.trust=clamp(link.trust+row.trust);
  state.practice=year;
  state.mastery+=20;
  const msg='Имя сохранено. '+receipt(row)+' Ответ через год.';
  p.bio.push({year,text:msg});
  return msg;
}

function standPanel(w:World,p:Person,escape:(s:string)=>string){
  const close=closeWitnesses(w,p);
  const scene='<section class="identity-vow"><b>Под своим именем</b>'+
    '<p>«Архив считает мой портрет подделкой. Если ты подпишешься рядом, меня отпустят. Но тогда они достанут и твой старый портрет».</p>';
  if(!close.length)return scene+'<p>Заступиться можно за взрослого родственника, друга или партнёра рядом. Требуются личное знакомство и твоё доверие от 50.</p></section>';
  const list=close.map(q=>'<option value="'+q.id+'">'+escape(q.name+' '+q.surname)+' №'+q.id+'</option>').join('');
  return scene+'<label>За кого поручиться<select id="identity-close">'+list+'</select></label>'+
    '<p>Близкий узнает твою тайну и ответит архиву через год. Его доверие +10, подозрения −12 в пределах шкал. Проверки старых портретов продолжатся.</p>'+
    '<button id="identity-stay" data-year="'+w.year+'">Сохранить имя и заступиться · подозрения +18</button></section>';
}

export function identityPanel(world: World, person: Person, esc: (value: string) => string): string {
  if (person.race !== 'vampire' || world.playerId!==person.id || world.people.get(person.id)!==person) return '';
  const renew = identityGate(world, person, false);
  const rename = identityGate(world, person, true);
  const former=person.nature?.formerNames??[];
  const kept=(person.nature?.keptNames??[]).slice().reverse().map(entry=>
    '<div class="mini">'+entry.year+' г. · Имя сохранено. '+receipt(entry)+'</div>'+witnessStatus(world,entry)).join('');
  const history = former.slice().reverse().map(entry =>
    '<div class="mini">' + entry.year + ' г. · ' + esc(entry.name) + '</div>' + witnessStatus(world,entry)).join('');
  return '<details class="box" id="vampire-identity"><summary>Документы и прежние имена</summary>' +
    '<p class="mini">Выбери один вариант на 12 лет. Каждый стоит 10 энергии и даёт 20 мастерства.</p>' +
    '<button data-ritual="1"' + (renew ? ' disabled' : '') + '>Обновить документы · подозрения −12</button>' +
    (renew ? '<div class="mini">' + esc(renew) + '</div>' : '') +
    '<label>Новое имя<input id="identity-name" type="text" maxlength="32" autocomplete="off"' +
    (rename ? ' disabled' : '') + '></label>' +
    (!rename ? witnessPicker(world,person) : '') +
    '<button id="identity-rename"' + (rename ? ' disabled' : '') + '>Сменить имя · подозрения −30</button>' +
    '<div class="mini">Фамилия сохраняется. При смене имени доверие знакомых людей вне семьи снизится на 8. Свидетель сохранит доверие.</div>' +
    (rename && rename !== renew ? '<div class="mini">' + esc(rename) + '</div>' : '') +
    (!rename?standPanel(world,person,esc):'')+
    (kept?'<h4>Личные поручительства</h4>'+kept:'')+
    (history ? '<h4>Прежние имена</h4>' + history : '') + '</details>';
}

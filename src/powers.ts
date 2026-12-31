import {weaveWeb} from './silk';
import {catchEmber} from './mountain';
import {relocateWithWarning} from './bansheeWarning';
import {recordVolume} from './lichArchive';
import {traceSpell} from './witchBook';
import {specializedSchool} from './witchMentoring';
import {join} from './territories';
import type {World, Person} from './types';
import type {Rng} from './core';
import {wingBalance, clamp} from './core';
import {nature,note,schools} from './lineage';
import {RACES,type AbilityDef} from './races';
import {addRel} from './model';
import {successors} from './family';

function kinOf(w:World,p:Person){
  const origin=p.ghostOf!=null?w.people.get(p.ghostOf):p;
  return origin?successors(w,origin).filter(x=>x!==p):[];
}
function target(w:World,p:Person){
  const people=p.rels.filter(r=>r.met).map(r=>w.people.get(r.with)).filter((x):x is Person=>!!x&&x.died==null&&x!==p);
  return people.find(x=>x.id===nature(p).focus)??people[0];
}
function rival(w:World,p:Person){
  return p.rels.filter(r=>r.type==='enemy'||r.type==='rival'||r.grudge>=45).map(r=>w.people.get(r.with)).find(x=>x&&x.died==null);
}

export function blocked(w:World,p:Person,ab:AbilityDef):string{
  const n=nature(p),g=p.gauges;
  if(p.died!=null||w.pending)return 'Заверши событие';
  if(ab.unlockLevel>p.rank)return 'Нужен ранг «'+RACES[p.race].stages[ab.unlockLevel]+'»';
  const cd=Number(w.flags['cd_'+p.id+'_'+ab.id]??0);
  if(w.year<cd)return 'Снова доступно в '+cd+' г.';
  if(ab.cost.gauge && (g[ab.cost.gauge]??0)<ab.cost.amount)return 'Не хватает ресурса · '+Math.ceil(ab.cost.amount-(g[ab.cost.gauge]??0));
  switch(ab.id){
    case 'bloodBond':case 'songCharm':case 'mindControl':if(!target(w,p))return 'Сначала познакомься с кем-нибудь';break;
    case 'newTail':
      if(g.tails>=9)return 'Все девять хвостов открыты';
      if(g.wisdom<10*g.tails)return 'Мудрость от '+10*g.tails;
      break;
    case 'familiar':if(n.familiar)return 'Фамильяр уже рядом';break;
    case 'ritual':if(p.stats.health<=15)return 'Нужно больше 15 здоровья';break;
    case 'haunt':if(!kinOf(w,p).length)return 'Нет живых родственников';break;
    case 'hideNest':if(n.haven?.includes(p.location))return 'Укрытие здесь уже есть';break;
    case 'wolfKing':case 'courtClaim':{
      const f=[...w.factions.values()].find(x=>x.key===(ab.id==='wolfKing'?'pack':'court'));
      if(!f)return 'Организация не найдена';
      if(f.leaderId===p.id)return 'Ты уже у власти';
      if(p.factionId!=null&&p.factionId!==f.id)return 'Сначала покинь свою организацию';
      break;
    }
    case 'spell':
      if(n.school==='Пространство'&&(p.jailedUntil??0)>w.year)return 'Портал запечатан до освобождения';
      if(n.school==='Кровь'&&p.stats.health<=6)return 'Нужно больше 6 здоровья';
      break;
    case 'shadowStep':case 'seaForm':if((p.jailedUntil??0)>w.year)return 'Недоступно в заключении';break;
  }
  return '';
}

function move(p:Person,id:string){
  relocateWithWarning(p,id);
  if(!p.visited.includes(id))p.visited.push(id);
}

export function cast(w:World,p:Person,id:string,rng:Rng):{ok:boolean;msg:string}{
  const ab=RACES[p.race].abilities.find(a=>a.id===id);
  if(!ab)return {ok:false,msg:'Неизвестная способность'};
  const reason=blocked(w,p,ab);
  if(reason)return {ok:false,msg:reason};
  const n=nature(p),g=p.gauges,s=p.stats;
  const cdKey='cd_'+p.id+'_'+id;
  if(ab.cost.gauge)g[ab.cost.gauge]=clamp(g[ab.cost.gauge]-ab.cost.amount);
  w.flags[cdKey]=w.year+ab.cooldownYears;
  s.xp+=25;
  n.mastery+=12;
  n.useYear=w.year;
  w.flags.awakened=true;
  let msg='';
  switch(id){
    case 'illusionD':
      s.suspicion=clamp(s.suspicion-22);s.agility=clamp(s.agility+3);msg='Двойник увёл погоню. Подозрения −22, ловкость +3.';break;
    case 'shadowStep':{
      const to=p.location==='underground'?'oldtown':'underground';
      move(p,to);msg='Тень открыла проход. Новый дом — '+(w.regions.find(x=>x.id===to)?.name??to)+'.';break;
    }
    case 'hellArmada':{
      const f=p.factionId!=null?w.factions.get(p.factionId):null;
      if(f){f.power+=25;f.history.push(w.year+' · Легион укрепил границы.');}
      n.ward=w.year+3;s.influence=clamp(s.influence+12);
      msg='Легион охраняет тебя три года. Влияние +12.'+(f?' Мощь фракции +25.':'');break;
    }
    case 'familiar':
      n.familiar={name:rng.pick(['Шелест','Уголёк','Мята','Рун']),trait:rng.pick(['Заботливый','Любопытный','Неугомонный']),bond:25};
      msg=`${n.familiar.trait} дух по имени ${n.familiar.name} выбрал тебя.`;break;
    case 'ritual':
      s.health-=15;s.magic=clamp(s.magic+12);g.covenRep=clamp(g.covenRep+15);n.ward=w.year+4;
      msg='За 15 здоровья получены магия +12, уважение ковена +15 и защита на четыре года.';break;
    case 'waterControl':
      g.depth=clamp(g.depth+15);p.needs.energy=clamp(p.needs.energy+30);s.suspicion=clamp(s.suspicion-8);
      msg='Течение вернуло силы. Глубина +15, энергия +30, подозрения −8.';break;
    case 'seaForm':
      move(p,'silvercoast');delete n.breath;n.tide=w.year+3;g.waterPower=clamp(g.waterPower+30);
      msg='На Серебряном побережье открылся путь в подводный город. Доход $600 в год на три года.';break;
    case 'breath':{
      delete n.ember;
      const e=n.element??'Огонь';
      for(const type of e.split(' + '))switch(type){
        case 'Огонь':s.strength=clamp(s.strength+8);break;
        case 'Лёд':g.scale=clamp(g.scale+20);break;
        case 'Вода':s.health=clamp(s.health+20);break;
        case 'Тьма':s.suspicion=clamp(s.suspicion-20);break;
        case 'Свет':s.reputation=clamp(s.reputation+8);break;
        case 'Земля':s.endurance=clamp(s.endurance+8);break;
        case 'Ветер':s.agility=clamp(s.agility+8);break;
        case 'Молния':s.magic=clamp(s.magic+8);break;
      }
      g.element=clamp(g.element+10);msg='Дыхание дракона · '+e+'. Контроль стихии +10.'+catchEmber(w,p);break;
    }
    case 'soulStore':{
      n.books=(n.books??0)+1;g.mind=clamp(g.mind+30);
      recordVolume(w,p);
      const heir=kinOf(w,p)[0];
      if(heir){heir.stats.intelligence=clamp(heir.stats.intelligence+6);heir.memories.push('Том из семейного архива');}
      msg='В библиотеку добавлен том №'+n.books+'. Память +30.'+(heir?' Знания переданы наследнику.':'');break;
    }
    case 'spiritFire':
      s.stability=clamp(s.stability+14);s.magic=clamp(s.magic+g.tails);g.wisdom=clamp(g.wisdom+8);msg='Духовный огонь очистил святилище. Магия +'+g.tails+', мудрость +8.';break;
    case 'venomBite':{
      const enemy=rival(w,p);
      if(enemy){enemy.needs.energy=clamp(enemy.needs.energy-30);enemy.stats.strength=clamp(enemy.stats.strength-5);s.suspicion=clamp(s.suspicion+6);msg='Мистический яд ослабил соперника · '+enemy.name+'. Подозрения +6.';}
      else {g.vibration=clamp(g.vibration+12);s.agility=clamp(s.agility+4);msg='Соперников нет. Тренировка с ядом улучшила ловкость и чувствительность.';}break;
    }
    case 'hideNest':(n.haven??=[]).push(p.location);s.suspicion=clamp(s.suspicion-20);msg='В этом регионе теперь есть убежище. Подозрения снижаются каждый год.';break;
    case 'shadowM':s.suspicion=clamp(s.suspicion-18);s.influence=clamp(s.influence+5);s.humanity=clamp(s.humanity-3);msg='Тени скрыли следы. Влияние +5, человечность −3.';break;
    case 'redeem':g.holy=clamp(g.holy+22);s.humanity=clamp(s.humanity+8);msg='Возвращается свет. Небесная энергия +22, человечность +8.';break;
    case 'haunt':{
      const heir=kinOf(w,p)[0];heir.stats.xp+=65;heir.stats.intelligence=clamp(heir.stats.intelligence+5);
      heir.memories.push('Во сне мне явился дух · '+p.name);g.anchor=clamp(g.anchor+20);msg=heir.name+' получает 65 опыта и 5 интеллекта. Привязанность +20.';break;
    }
    case 'faeBless':{
      const family=[p,...kinOf(w,p)];for(const x of family)nature(x).ward=Math.max(x.nature?.ward??-Infinity,w.year+3);
      msg='Оберег на три года. Под защитой · '+family.length+'.';break;
    }
    case 'courtClaim':{
      const f=[...w.factions.values()].find(x=>x.key==='court')!;
      join(w,p,f);
      f.leaderId=p.id;p.factionRank=f.ranks.length-1;
      f.history.push(w.year+' · Корона переходит к '+p.name);s.influence=clamp(s.influence+20);
      msg='Ты возглавляешь Двор фей. Влияние +20.';break;
    }
      case 'bloodPower':
        w.flags.first_bite=true;
        p.gauges.thirst = clamp((p.gauges.thirst ?? 0) - 50);
        p.gauges.blood = clamp((p.gauges.blood ?? 0) + 20);
        msg = 'Жажда утихла, кровь налилась силой.';
        break;
      case 'mindControl':
        {const other=target(w,p)!;
        const success=rng.chance(clamp(50+s.magic*.5-other.stats.selfControl*.6,10,90)/100);
        if(success){addRel(other,p,w.year,{trust:12});s.influence=clamp(s.influence+4);msg=other.name+' доверяет тебе. Влияние +4.';}
        else{addRel(other,p,w.year,{trust:-8});s.suspicion=clamp(s.suspicion+10);msg=other.name+' сопротивляется. Подозрения +10.';}
        break;}
      case 'transform':

        p.stats.strength = clamp(p.stats.strength + 4);
        msg = 'Зверь принял облик. Ты сильнее.';
        break;
      case 'sense':
        p.stats.suspicion=clamp(p.stats.suspicion-12);
        p.gauges.control=clamp(p.gauges.control+10);
        msg='Ты заметил слежку. Подозрения снизились, контроль окреп.';
        break;
      case 'bloodBond': {
        const kin=target(w,p)!;
        if (kin) {
          addRel(kin,p,w.year,{trust:20,loyalty:20});
          addRel(p,kin,w.year,{trust:20,loyalty:20});
          kin.memories.push(`Кровная связь с ${p.name}, ${w.year} г.`);
          msg=`Кровная связь с ${kin.name} укрепила взаимное доверие.`;
        }
        break;
      }
      case 'mistForm':
        p.stats.suspicion=clamp(p.stats.suspicion-40);
        p.jailedUntil=null;
        msg='Ты ускользаешь сквозь щели. След потерян.';
        break;
      case 'wolfKing': {
        const pack=[...w.factions.values()].find(f=>f.key==='pack')!;
        join(w,p,pack);
        pack.leaderId=p.id;p.factionRank=pack.ranks.length-1;
        p.gauges.pack=100; msg='Великая стая признаёт тебя вождём.';
        pack.history.push(`${w.year}: новый вождь — ${p.name} ${p.surname}`);
        break;
      }
      case 'ghostTalk': {
        const departed=[...w.people.values()].reverse().find(x=>x.died!=null);
        const clue=departed?.secrets[0] ?? departed?.bio.slice(-1)[0]?.text;
        if(clue && departed) {p.memories.push(clue);msg=`${departed.name} шепчет: ${clue}`;}
        else {p.stats.magic=clamp(p.stats.magic+3);msg='Духи молчат. Магия выросла на 3.';}
        break;
      }
      case 'coldForm': {
        const winter=w.year%4===0 || p.location==='northwood';
        p.stats.endurance=clamp(p.stats.endurance+(winter?9:4));
        p.gauges.hunger=clamp(p.gauges.hunger-(winter?30:12));
        msg='Холод укрепляет тело и заглушает голод.';
        break;
      }
      case 'humanity':
        p.gauges.humanityG=clamp(p.gauges.humanityG+25);
        p.stats.humanity=clamp(p.stats.humanity+15);
        msg='Воспоминания о доме возвращают человечность.';
        break;
      case 'packCall':
        p.gauges.pack = clamp((p.gauges.pack ?? 0) + 15);
        msg = 'Стая отозвалась. Связь крепнет.';
        break;
      case 'deathSense': {
        const kin=target(w,p);
        if(kin) {
          kin.stats.health=clamp(kin.stats.health+12);
          addRel(kin,p,w.year,{trust:8});
          kin.memories.push(`${p.name} предупредил о беде в ${w.year} г.`);
          msg=`Предупреждение помогло ${kin.name} избежать беды. Здоровье и доверие выросли.`;
        } else {p.stats.stability=clamp(p.stats.stability+5);msg='Тихое видение. Устойчивость выросла.';}
        break;
      }
      case 'wail':
        p.stats.reputation = clamp(p.stats.reputation + 4);
        msg = 'Крик банши разнёсся по ночи. Все услышали.';
        break;
      case 'fear':
        p.stats.influence = clamp(p.stats.influence + 3);
        msg = 'Страх проник в сердца окружающих.';
        break;
      case 'contract':
        (n.duties??=[]).push({party:'Двор Бездны',due:w.year+3,price:5000,benefit:8000});
        p.money+=8000;g.pact++;p.secrets.push('договор с Бездной');
        msg=`Аванс $8000. В ${w.year+3} г. нужно вернуть $5000 Двору Бездны.`;break;
      case 'spell': {
        const magicGain = specializedSchool(p) ? 5 : 3;
        s.magic=clamp(s.magic+magicGain);
        switch(schools.indexOf(n.school??schools[0])){
          case 0:s.strength=clamp(s.strength+4);break;
          case 1:p.needs.energy=clamp(p.needs.energy+20);break;
          case 2:s.suspicion=clamp(s.suspicion-15);break;
          case 3:s.health=clamp(s.health+15);break;
          case 4:s.health=clamp(s.health-6);s.influence=clamp(s.influence+9);break;
          case 5:n.ward=Math.max(n.ward??-Infinity,w.year+2);break;
          case 6:s.beauty=clamp(s.beauty+6);break;
          case 7:move(p,p.location==='evermore'?'northwood':'evermore');break;
          case 8:s.intelligence=clamp(s.intelligence+6);break;
          case 9:n.mastery+=20;break;
        }
        msg='Школа · '+(n.school??schools[0])+'. Магия +'+magicGain+'.'+traceSpell(w,p);break;
      }
      case 'potion':
        p.money += 1500;
        msg = 'Зелье готово: +$1500 от продажи.';
        break;
      case 'songCharm': {
        const other=target(w,p)!;
        if(rng.chance(clamp(50+g.song*.6-other.stats.selfControl*.5,10,90)/100)){
          addRel(other,p,w.year,{affection:20});other.needs.mood=clamp(other.needs.mood+15);
          msg=other.name+' подхватывает песню. Симпатия +20.';
        }else{msg=other.name+' не поддаётся чарам.';s.suspicion=clamp(s.suspicion+4);}
        break;
      }
      case 'dragonForm':
        p.stats.strength = clamp(p.stats.strength + 6);
        msg = 'Драконий облик: чешуя и огонь.';
        break;
      case 'treasure': {
        const free = [...w.artifacts.values()].filter((a) => a.ownerId == null);
        if (free.length && rng.chance(0.5)) {
          const a = rng.pick(free);
          a.ownerId = p.id;a.region=null;
          p.artifacts.push(a.id);
          a.history.push({ year: w.year, text: 'Найден по чутью сокровищ.' });
          msg = `Найден артефакт: ${a.name}.`;
        } else msg = 'Чутьё повело вглубь — сокровище ещё далеко.';
        break;
      }
      case 'raise':
        msg = 'Духи откликнулись и прошептали тайну.';
        p.stats.intelligence = clamp(p.stats.intelligence + 2);
        break;
      case 'anchorRepair':
        p.gauges.anchor = clamp((p.gauges.anchor ?? 0) + 30);
        msg = 'Якорь укреплён. Ты чувствуешь опору.';
        break;
      case 'foxForm':
        p.stats.agility = clamp(p.stats.agility + 3);
        msg = 'Лисий облик: ловкость и тишина.';
        break;
      case 'illusionK':
        {
          const complexity=1+Math.floor(g.tails/3);
          if(rng.chance(clamp(35+g.wisdom*.55+g.tails*2,15,96)/100)){
            n.masks=w.year+complexity;
            s.suspicion=clamp(s.suspicion-5*complexity);
            msg='Двойник скроет твой след до '+n.masks+' года.';
          }else{s.suspicion=clamp(s.suspicion+9);msg='Иллюзию распознали. Подозрения +9.';}
        }
        break;
      case 'newTail':
        p.stats.magic = clamp(p.stats.magic + 8);
        p.stats.level++;
        g.tails=clamp(g.tails+1,1,9);
        msg = 'Новый хвост! Сила выросла навсегда.';
        break;
      case 'buildWeb':
        msg=weaveWeb(w,p);
        break;
      case 'heal':
        p.stats.health = clamp(p.stats.health + 25);
        msg = 'Исцеление: здоровье восстановлено.';
        break;
      case 'wingForm':
        p.stats.agility = clamp(p.stats.agility + 4);
        msg = 'Крылья раскрыты — полёт свободен.';
        break;
      case 'invis':
        p.stats.suspicion = clamp(p.stats.suspicion - 6);
        msg = 'Ты растворился(ась) в воздухе.';
        break;
      case 'dream':
        {
          const friend=target(w,p);
          if(friend){
            friend.needs.mood=clamp(friend.needs.mood+20);
            friend.memories.push('Сон о встрече · '+p.name);
            addRel(friend,p,w.year,{trust:8});msg='Светлый сон · '+friend.name+'. Настроение +20, доверие +8.';
          }else{g.calm=clamp(g.calm+12);g.anchor=clamp(g.anchor+8);msg='Сон о прежнем доме. Покой +12, привязанность +8.';}
        }
        break;
      case 'fairyForm':
        p.stats.agility = clamp(p.stats.agility + 3);
        msg = 'Крылья феи несут тебя над землёй.';
        break;
      case 'plantGrow':
        p.needs.mood = clamp(p.needs.mood + 8);
        msg = 'Сад зацвёл: настроение поднялось.';
        break;
      case 'dualNature':
        p.stats.magic = clamp(p.stats.magic + 5);
        p.stats.strength = clamp(p.stats.strength + 3);
        msg = 'Обе природы зазвучали в унисон.';
        break;
      case 'awakenSecond':
        n.awake=true;g.stabilityG=clamp(g.stabilityG+25);
        p.stats.magic = clamp(p.stats.magic + 6);
        msg = 'Вторая природа пробудилась!';
        break;
      default: throw Error('Нет обработчика способности '+id);
  }
  if(p.race==='fallen')g.balance=wingBalance(g);
  note(w,p,ab.name+'. '+msg);
  return {ok:true,msg};
}

import {breathing,validateBreath,type Breath} from './breath';
import {readDial,portraitCovered,portraitDue} from './sundial';
import {growWings} from './wings';
import {validateCouncil,type CouncilRecord} from './hybridCouncil';
import {validateFallenTrial,type TrialRecord} from './fallenTrial';
import {pruneWeaveOrder,validateWeaveOrder,type WeaveOrder} from './weaveOrder';
import {pruneCaches,validateCaches,type WinterCache} from './winterCache';
import {validateFrost,type FrostTrail} from './frostTrail';
import {validateGlass,type GlassMemory} from './glassMemory';
import {validateWarning,type Warning} from './bansheeWarning';
import {validatePatrol,type PatrolRecord} from './wolfPatrol';
import {tickMemorial,validateMemorial,type Memorial} from './ghostMemorial';
import type {MemoryVolume} from './lichArchive';
import type {World, Person, RaceId} from './types';
import {RACES, RACE_LIST} from './races';
import {wingBalance, clamp, makeRng, type Rng} from './core';

export const elements=['Огонь','Лёд','Молния','Земля','Ветер','Вода','Тьма','Свет'] as const;
export const schools=['Стихии','Природа','Тени','Свет','Кровь','Защита','Иллюзии','Пространство','Некромантия','Время'];
export interface Nature {
  origins:RaceId[];
  latent?:RaceId;
  mutation?:boolean;
  awake?:boolean;
  element?:string;
  mastery:number;
  forms:string[];
  practice?:number;
  duties?:{due:number;price:number;party:string;benefit:number;deferred?:boolean}[];
  familiar?:{name:string;trait:string;bond:number};
  vein?:import('./skyLegacy').Vein;
  crossings?:import('./skyPass').Crossing[];
  ember?:import('./mountain').Ember;
  folio?:import('./witchBook').Folio;
  school?:string;
  mentoring?:{lastYear:number;courses:{school:string;lessons:{year:number;mentorId:number}[]}[]};
  haven?:string[];
  ward?:number;
  books?:number;
  memoryVolumes?:MemoryVolume[];
  lostLines?:import('./lostLine').LostLine[];
  tide?:number;
  diveYear?:number;
  breath?:Breath;
  hoard?:number;
  memorial?:Memorial;
  dawns?:import('./dawn').Dawn[];
  memorialActionYear?:number;
  patrol?:PatrolRecord;
  glass?:GlassMemory;
  warning?:Warning;
  reflections?:import('./secondVoice').Reflection[];
  frost?:FrostTrail;
  cup?:import('./returnFire').Cup;
  lodgeSign?:import('./returnFire').LodgeSign;
  returnFire?:import('./returnFire').ReturnFire;
  winterCaches?:WinterCache[];
  weaveOrder?:WeaveOrder;
  weaveOpenedYear?:number;
  weaveMoves?:number;
  cacheDepositYear?:number;
  cacheUseYear?:number;
  warningIssuedYear?:number;
  visions?:import('./bansheeVision').Vision[];
  silk?:import('./silk').Silk;
  shrine?:number;
  lantern?:import('./shrineLantern').Lantern;
  shrineTeaching?:{region:string;lastYear:number;pupils:{id:number;years:number[]}[]};
  court?:string;
  council?:CouncilRecord;
  refrain?:import('./refrain').Refrain;
  fallenTrial?:TrialRecord;
  wings?:import('./wings').Wings;
  courtOrderYear?:number;
  masks?:number;
  decoys?:import('./decoy').Decoy[];
  vision?:number;
  identity?:number;
  dial?:import('./sundial').Dial;
  formerNames?:import('./witness').Alias[];
  keptNames?:import('./witness').KeptName[];
  focus?:number;
  path?:number;
  pathYear?:number;
  ending?:number;
  useYear?:number;
  inheritedYear?:number;
  bequest?:number[];
}

export function nature(p:Person):Nature{
  if(!p.nature){
    const alternatives:RaceId[]=['vampire','werewolf'];
    const origins=p.race==='hybrid'?[...new Set<RaceId>([...(p.secondRace && p.secondRace!=='hybrid'?[p.secondRace]:[]),...alternatives])].slice(0,2):[p.race];
    p.nature={origins,mastery:0,forms:[]};
    if(p.race==='hybrid')p.secondRace=origins[1];
  }
  if(p.race==='dragon'&&!p.nature.element)p.nature.element=elements[(p.id+p.born)%8];
  return p.nature;
}

export function inherit(w:World,child:Person,a:Person,b:Person|null,rng:Rng){
  const n=nature(child), pool=[...new Set([...nature(a).origins,...(b?nature(b).origins:[])])];
  if(child.race==='hybrid'){
    if(pool.length>=2){
      const first=rng.pick(nature(a).origins);
      const others=b?nature(b).origins.filter(x=>x!==first):[];
      n.origins=[first,rng.pick(others.length?others:pool.filter(x=>x!==first))];
    }
    if(pool.length>2 && rng.chance(.18)){n.origins.push(pool.find(x=>!n.origins.includes(x))!);n.mutation=true;}
    child.secondRace=n.origins[1];
  }
  const unseen=[...new Set([a,b].flatMap(x=>x && x.origin!=='приёмная семья' ? [nature(x).latent,...x.parents.map(id=>w.people.get(id)?.race)] : []))]
    .filter((r):r is RaceId=>!!r && r!=='hybrid' && r!=='human' && !n.origins.includes(r));
  if(unseen.length&&rng.chance(.35))n.latent=rng.pick(unseen);
  if(n.origins.includes('dragon')){
    const family=[a,b].flatMap(x=>x && nature(x).element?[nature(x).element!]:[]);
    n.element=family.length?rng.pick(family):rng.pick(elements);
    if(rng.chance(.12)){
      const fresh=rng.pick(elements.filter(e=>!n.element!.includes(e)));
      n.element=rng.chance(.3)?n.element.split(' + ')[0]+' + '+fresh:fresh;
      n.mutation=true;
    }
  }
}

export function restoreNature(w:World,version:number){
  for(const p of w.people.values()){
    const raw=p.nature;
    validateBreath(w,p);
    validateMemorial(w,p);
    validatePatrol(w,p);
    validateWarning(w,p);
    validateGlass(w,p);
    validateFallenTrial(w,p);
    validateCouncil(w,p);
    validateCaches(w,p);
    validateFrost(w,p);
    validateWeaveOrder(w,p);
    if(raw && (!Array.isArray(raw.origins)||!raw.origins.length||raw.origins.length>3||new Set(raw.origins).size!==raw.origins.length||p.race==="hybrid"&&raw.origins.length<2||raw.origins.some(r=>!RACE_LIST.includes(r)||r==='hybrid')||
       !Array.isArray(raw.forms)||!Number.isFinite(raw.mastery)||raw.latent&&!RACE_LIST.includes(raw.latent)))throw Error('Повреждены сведения о происхождении');
    if(raw){
      if (raw.courtOrderYear !== undefined && (p.race !== 'fairy' || !Number.isSafeInteger(raw.courtOrderYear) ||
          raw.courtOrderYear < p.born + 14 || raw.courtOrderYear > (p.died ?? w.year))) throw Error('Повреждены сведения о поручении двора');
      const teaching = raw.shrineTeaching;
      if (teaching !== undefined) {
        const ids = new Set<number>();
        const dates = new Set<number>();
        if (!teaching || p.race !== 'kitsune' || !w.regions.some(region=>region.id===teaching.region) ||
            !Array.isArray(teaching.pupils) || !teaching.pupils.length || teaching.pupils.length >= w.people.size ||
            teaching.pupils.some(course => {
              if (!course || ids.has(course.id) || !Array.isArray(course.years) || !course.years.length || course.years.length > 3) return true;
              const pupil = w.people.get(course.id);
              if (!pupil || pupil === p) return true;
              ids.add(course.id);
              return course.years.some((year, index) => {
                if (!Number.isSafeInteger(year) || dates.has(year) || year < p.born + 16 || year < pupil.born + 12 ||
                    year > (p.died ?? w.year) || year > (pupil.died ?? w.year) ||
                    (index > 0 && year <= course.years[index - 1])) return true;
                dates.add(year);
                return false;
              });
            }) || teaching.lastYear !== Math.max(...dates)) throw Error('Повреждены сведения об уроках святилища');
      }
      if (raw.diveYear !== undefined && (p.race !== 'siren' || !Number.isSafeInteger(raw.diveYear) ||
          raw.diveYear < p.born + 12 || raw.diveYear > (p.died ?? w.year))) throw Error('Повреждены сведения о разведке приливов');
      const mentoring = raw.mentoring;
      if (mentoring !== undefined) {
        const dates = new Set<number>();
        if (!mentoring || p.race !== 'witch' || !Array.isArray(mentoring.courses) ||
            !mentoring.courses.length || mentoring.courses.length > schools.length ||
            mentoring.courses.some(course => !course || !schools.includes(course.school) ||
              !Array.isArray(course.lessons) || !course.lessons.length || course.lessons.length > 3 ||
              course.lessons.some((lesson, index) => {
                if (!lesson || !Number.isSafeInteger(lesson.year) || lesson.year < p.born + 16 ||
                    lesson.year > (p.died ?? w.year) || dates.has(lesson.year) ||
                    (index > 0 && lesson.year <= course.lessons[index - 1].year)) return true;
                const mentor = w.people.get(lesson.mentorId);
                if (!mentor || mentor === p || mentor.race !== 'witch' || mentor.born + 25 > lesson.year ||
                    (mentor.died != null && mentor.died < lesson.year)) return true;
                dates.add(lesson.year);
                return false;
              })) ||
            new Set(mentoring.courses.map(course => course.school)).size !== mentoring.courses.length ||
            mentoring.lastYear !== Math.max(...dates)) throw Error('Повреждены сведения об уроках школы');
      }
      const former = raw.formerNames;
      if (former !== undefined && (p.race !== 'vampire' || !Number.isSafeInteger(raw.identity) ||
          raw.identity! > w.year || !Array.isArray(former) || former.length > 64 ||
          former.some((entry, index) => !entry || typeof entry.name !== 'string' ||
            !entry.name.trim() || entry.name.length > 120 || !Number.isSafeInteger(entry.year) ||
            entry.year < p.born || entry.year > (p.died ?? w.year) || entry.year > raw.identity! ||
            (index > 0 && entry.year <= former[index - 1].year)))) {
        throw Error('Повреждены сведения о прежних именах');
      }
      if(raw.bequest!=null&&(!Array.isArray(raw.bequest)||new Set(raw.bequest).size!==raw.bequest.length||raw.bequest.some(id=>!w.people.get(id)?.nature?.ending||w.people.get(id)?.died==null)))throw Error('Не найдена история наследодателя');
      const validNumber=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
      if(raw.mastery<0||raw.forms.some(x=>!['base','path0','path1'].includes(x))||new Set(raw.forms).size!==raw.forms.length||
        (raw.haven!=null&&(!Array.isArray(raw.haven)||raw.haven.some(id=>typeof id!=='string')))||
        (raw.duties!=null&&(!Array.isArray(raw.duties)||raw.duties.some(d=>!d||!validNumber(d.price)||!Number.isInteger(d.due)||typeof d.party!=='string'||(d.deferred!==undefined&&typeof d.deferred!=='boolean'))))||
        (raw.school!=null&&!schools.includes(raw.school))||
        (raw.hoard!=null&&!validNumber(raw.hoard))||
        (raw.familiar!=null&&(!validNumber(raw.familiar.bond)||typeof raw.familiar.name!=='string'))||
        (raw.path!=null&&(![1,2].includes(raw.path)||!Number.isInteger(raw.pathYear)))||
        (raw.ending!=null&&!raw.path))throw Error('Повреждены сведения о способностях');
    }
    if(!Number.isInteger(p.rank)||p.rank<0||p.rank>=RACES[p.race].stages.length)throw Error('Недопустимый ранг');
    const n=nature(p);
    if(!raw&&p.race==='hybrid'){
      const lines=[...new Set(p.parents.map(id=>w.people.get(id)?.race).filter((r):r is RaceId=>!!r&&r!=='hybrid'))];
      if(lines.length>=2){n.origins=lines;p.secondRace=lines[1];}
    }
    if(version<4){
      if(['vampire','werewolf','banshee','siren','arachne','fairy'].includes(p.race)&&p.rank===RACES[p.race].stages.length-2)p.rank++;
      if(p.race==='kitsune')p.gauges.tails=Math.max(1,Math.min(9,Math.floor(p.gauges.tails||1)));
      if(w.flags['secret_'+p.race] && p.bio.some(b=>b.text.startsWith('Секретная форма:')))n.forms=['base'];
    }
    syncPowers(p);
  }
}

export function syncPowers(p:Person){
  for(const ab of RACES[p.race].abilities)if(ab.unlockLevel<=p.rank&&!p.abilities.includes(ab.id))p.abilities.push(ab.id);
}
export function threshold(p:Person){
  const slower=p.race==='dragon'?15:p.race==='ghost'?6:p.race==='hybrid'?8:10;
  return {age:(p.race==='ghost'?5:16)+p.rank*slower,points:70+45*p.rank,next:RACES[p.race].stages[p.rank+1]};
}
export function note(w:World,p:Person,text:string){
  p.bio.push({year:w.year,text});
  if(p.isPlayer)w.playerChronicle.push(`${w.year}: ${text}`);
}
export function yearlyNature(w:World,p:Person){
  const n=nature(p),g=p.gauges,age=w.year-p.born;
  const rng=makeRng(w.seed+w.year*37+p.id*1717);
  n.mastery+=p.isPlayer?5:7;
  if(n.ward && w.year<=n.ward){p.stats.health=clamp(p.stats.health+6);p.stats.suspicion=clamp(p.stats.suspicion-3);}
  if(n.latent&&!n.awake&&p.race!=='hybrid'&&age>=14){
    n.awake=true;
    note(w,p,`Пробудилась память предков · ${RACES[n.latent].name}. В разделе «Природа» доступен родовой дар.`);
  }
  if(p.race!=='demon'&&n.duties?.length){
    for(const d of n.duties)if(d.due<=w.year){
      if(p.money>=d.price){p.money-=d.price;note(w,p,'Унаследованный договор исполнен. Выплачено $'+d.price+'.');}
      else{p.stats.reputation=clamp(p.stats.reputation-15);note(w,p,'Унаследованный долг не выплачен. Репутация −15.');}
    }
    n.duties=n.duties.filter(d=>d.due>w.year);
  }
  switch(p.race){
    case 'vampire':
      readDial(w,p);
      if(portraitDue(w,p)&&!portraitCovered(w,p)){
        p.stats.suspicion=clamp(p.stats.suspicion+18);
        note(w,p,'В городском архиве узнали моё лицо на старом портрете. Подозрения +18.');
      } break;
    case 'werewolf':{
      const strong=lunarYear(w.year).filter(x=>x>85).length;
      g.control=clamp(g.control+Math.floor(g.pack/20)-strong);
      g.moon=clamp(g.moon+strong*3);
      if(g.pack>=70)p.stats.endurance=clamp(p.stats.endurance+2);
      break;
    }
    case 'banshee':
      g.voice=clamp(g.voice+6);
      if(g.sens>85 && p.stats.stability<45)p.needs.energy=clamp(p.needs.energy-8);
      break;
    case 'wendigo':
      pruneCaches(w,p);
      if(g.hunger>70){p.stats.strength=clamp(p.stats.strength+2);g.essence=clamp(g.essence+5);}
      if(w.year%4===0)g.essence=clamp(g.essence+10);
      break;
    case 'demon':
      for(const d of n.duties??[])if(d.due<=w.year){
        if(p.money>=d.price){p.money-=d.price;g.authority=clamp(g.authority+8);note(w,p,`Договор исполнен. ${d.party} получает $${d.price}. Авторитет +8.`);}
        else{g.authority=clamp(g.authority-20);p.stats.influence=clamp(p.stats.influence-10);g.demonPower=clamp(g.demonPower-25);note(w,p,`Договор нарушен. ${d.party} забирает 25 энергии. Авторитет −20, влияние −10.`);}
      }
      n.duties=(n.duties??[]).filter(d=>d.due>w.year);
      break;
    case 'witch':
      // На одну зиму фамильяр уносит свой дар с письмом.
      if(n.familiar&&n.folio?.bookmark?.year!==w.year-1){
        n.familiar.bond=clamp(n.familiar.bond+2);
        const gain=1+Math.floor(n.familiar.bond/30);
        if(n.familiar.trait==='Заботливый')p.stats.health=clamp(p.stats.health+gain);
        else if(n.familiar.trait==='Любопытный')g.mastery=clamp(g.mastery+gain);
        else p.needs.energy=clamp(p.needs.energy+gain*2);
      } break;
    case 'siren':
      if(p.location==='silvercoast'){g.waterPower=clamp(g.waterPower+10);g.depth=clamp(g.depth+5);}
      else if(breathing(w,p)!=='land'){g.waterPower=clamp(g.waterPower-5);if(g.waterPower<20)p.stats.health=clamp(p.stats.health-4);}
      if(n.tide && n.tide>=w.year){p.money+=600;g.song=clamp(g.song+4);}
      break;
    case 'dragon':
      if(n.hoard){p.stats.influence=clamp(p.stats.influence+Math.min(4,Math.floor(n.hoard/2000)));g.dragonEnergy=clamp(g.dragonEnergy+5);}
      break;
    case 'lich': if(n.books)g.mind=clamp(g.mind+Math.min(6,n.books));break;
    case 'kitsune':
      g.tails=clamp(Math.round(g.tails),1,9);
      if(n.masks&&n.masks>=w.year)p.stats.suspicion=clamp(p.stats.suspicion-5);
      if(n.shrine)p.stats.magic=clamp(p.stats.magic+1);
      break;
    case 'arachne':
      pruneWeaveOrder(w,p);
      if(n.haven?.includes(p.location)){p.stats.suspicion=clamp(p.stats.suspicion-6);g.web=clamp(g.web+5);}
      break;
    case 'fallen':
      g.balance=wingBalance(g);
      growWings(w,p);
      if(g.balance<25)p.stats.health=clamp(p.stats.health-3);
      break;
    case 'ghost':
      tickMemorial(w,p);
      if(g.anchor>=75)g.ether=clamp(g.ether+5);
      if(!p.isPlayer&&age%4===0)g.anchor=clamp(g.anchor+3);
      break;
    case 'fairy':
      if(n.court==='Светлый'){p.stats.health=clamp(p.stats.health+3);g.nature=clamp(g.nature+5);}
      if(n.court==='Тёмный'){p.money+=700;p.stats.suspicion=clamp(p.stats.suspicion+3);}
      break;
    case 'hybrid':
      if(!n.awake && age>=12 && g.stabilityG>=40){
        n.awake=true;g.second=clamp(g.second+20);note(w,p,`Пробуждение второй природы · ${RACES[n.origins[1]].name}.`);
      }
      if(Math.abs(g.first-g.second)>45){g.stabilityG=clamp(g.stabilityG-9);p.needs.mood=clamp(p.needs.mood-4);}
      if(n.origins.length===3)g.stabilityG=clamp(g.stabilityG-3);
      break;
  }
  if(!p.isPlayer && rng.chance(.45)){
    if(p.race==='lich')g.anchor=clamp(g.anchor+7);
    if(p.race==='kitsune'&&g.tails<9&&g.wisdom>=g.tails*10&&age>=g.tails*6)g.tails++;
    if(p.race==='vampire')g.thirst=clamp(g.thirst-18);
    if(p.race==='wendigo')g.hunger=clamp(g.hunger-18);
  }
}

export function lunarYear(year:number){
  return Array.from({length:12},(_,i)=>Math.round(50+48*Math.cos((year*12+i)*.91)));
}

export const ancestryGifts:Record<RaceId,[string,(p:Person)=>void]>={
  human:['Рассудительность · интеллект +4',p=>p.stats.intelligence=clamp(p.stats.intelligence+4)],
  vampire:['Регенерация · здоровье +18',p=>p.stats.health=clamp(p.stats.health+18)],
  werewolf:['Звериное чутьё · ловкость +5',p=>p.stats.agility=clamp(p.stats.agility+5)],
  banshee:['Предвидение · подозрения −18',p=>p.stats.suspicion=clamp(p.stats.suspicion-18)],
  wendigo:['Зов зимы · выносливость +6',p=>p.stats.endurance=clamp(p.stats.endurance+6)],
  demon:['Печать власти · влияние +5',p=>p.stats.influence=clamp(p.stats.influence+5)],
  witch:['Родовая магия · магия +6',p=>p.stats.magic=clamp(p.stats.magic+6)],
  siren:['Мелодия · настроение +25',p=>p.needs.mood=clamp(p.needs.mood+25)],
  dragon:['Каменная чешуя · сила +7',p=>p.stats.strength=clamp(p.stats.strength+7)],
  lich:['Память веков · опыт +55',p=>p.stats.xp+=55],
  kitsune:['Лисья улыбка · красота +5',p=>p.stats.beauty=clamp(p.stats.beauty+5)],
  arachne:['Кокон · энергия +35',p=>p.needs.energy=clamp(p.needs.energy+35)],
  fallen:['Равновесие · самоконтроль +7',p=>p.stats.selfControl=clamp(p.stats.selfControl+7)],
  ghost:['Тишина · устойчивость +8',p=>p.stats.stability=clamp(p.stats.stability+8)],
  fairy:['Благословение · репутация +5',p=>p.stats.reputation=clamp(p.stats.reputation+5)],
  hybrid:['Согласие · человечность +6',p=>p.stats.humanity=clamp(p.stats.humanity+6)]
};

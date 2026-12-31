import {addVerse} from './refrain';
import {silkPanel} from './silk';
import {decoyPanel} from './decoy';
import {passPanel} from './skyPass';
import {mountainPanel} from './mountain';
import {councilPanel} from './hybridCouncil';
import {bookPanel} from './witchBook';
import {inkPanel} from './inkCourt';
import {courtDebtPanel} from './courtDebt';
import {trialPanel} from './fallenTrial';
import {weavePanel} from './weaveOrder';
import {frostPanel} from './frostTrail';
import {cachePanel} from './winterCache';
import {warningPanel} from './bansheeWarning';
import {patrolPanel} from './wolfPatrol';
import {memorialPanel} from './ghostMemorial';
import {fairyCourtPanel} from './fairyCourt';
import {lairPanel} from './dragonLair';
import {archivePanel} from './lichArchive';
import {shrineTeachingPanel} from './shrineTeaching';
import {sirenCoastPanel} from './sirenCoast';
import {witchMentoringPanel} from './witchMentoring';
import {changeIdentity,identityPanel} from './vampireIdentity';
import type {World,Person,RaceId} from './types';
import {nature,note,schools,ancestryGifts,threshold,lunarYear} from './lineage';
import {RACES} from './races';
import {forms} from './forms';
import {wingBalance, clamp} from './core';
import {blocked} from './powers';
type Drill=[string,string,number];
const drills:Record<RaceId,Drill[]>={
 human:[['Изучить семейные записи','intelligence',4],['Устроить сбор пожертвований','reputation',4]],
 vampire:[['Приучиться к солнцу','sunResist',12]],
 werewolf:[['Удержать облик','control',22],['Охотиться со стаей','pack',18]],
 banshee:[['Распеть эхо','voice',22],['Довериться духам','afterlife',16]],
 wendigo:[['Медитация в снегу','hunger',-32],['Вспомнить родной дом','humanityG',18]],
 demon:[['Собрать дань','demonPower',25],['Созвать двор','authority',14]],
 witch:[['Наполнить резерв','mana',30],['Помочь ковену','covenRep',15]],
 siren:[['Нырнуть к руинам','depth',16],['Призвать прилив','waterPower',30]],
 dragon:[['Обуздать стихию','element',18],['Вложить $2 000 в логово · доход влияния','dragonEnergy',25]],
 lich:[['Восстановить якорь','anchor',24],['Записать воспоминания','mind',18]],
 kitsune:[['Подношение святилищу','wisdom',12],['Собрать лисьи огни','spirit',25]],
 arachne:[['Сплести кокон','web',28],['Смешать яд','venom',16]],
 fallen:[['Омыть крылья','holy',18],['Принять тень','dark',18]],
 ghost:[['Посетить родной дом','anchor',20],['Проникнуть в сон','ether',28]],
 fairy:[['Светлый двор · лечение каждый год','nature',18],['Тёмный двор · $700 и подозрения каждый год','fairyDust',20]],
 hybrid:[['Усмирить конфликт','stabilityG',18],['Пробудить обе линии','first',18]]
};
const labels:Record<string,string>={intelligence:'Интеллект',reputation:'Репутация',suspicion:'Подозрения'};
const schoolEffects=['сила +4','энергия +20','подозрения −15','здоровье +15','здоровье −6, влияние +9','защита на два года','красота +6','портал Эвермор / Нортвуд','интеллект +6','мастерство расы +20'];
function gifts(p:Person){const n=nature(p);return p.race==='hybrid'?n.origins:n.latent?[n.latent]:[];}
export function ritual(w:World,p:Person,action:string){
 if(p.race==='vampire'&&action==='1')return changeIdentity(w,p);
 const n=nature(p),g=p.gauges,age=w.year-p.born;
 if(w.pending||p.died!=null||age<6)return 'Практики доступны с шести лет вне событий';
 let msg='';
 if(action==='withdraw'&&n.hoard){
   msg='Из логова возвращено $'+n.hoard;p.money+=n.hoard;n.hoard=0;
 }else if(action.startsWith('gift')){
   const i=Number(action.slice(4)),line=gifts(p)[i],hybrid=p.race==='hybrid';
   if(!line||((!hybrid||i>0)&&!n.awake)||(i===2&&p.rank<3))return 'Эта линия ещё спит';
   if(n.inheritedYear===w.year)return 'Дар уже использован в этом году';
   const key=['first','second','stabilityG'][i];
   if(hybrid){
    if(g[key]<15||g.stabilityG<(i===2?20:5))return 'Недостаточно силы или стабильности';
    g[key]-=15;g.stabilityG-=5;
   }else{if(p.needs.energy<15)return 'Нужно 15 энергии';p.needs.energy-=15;}
   n.inheritedYear=w.year;ancestryGifts[line][1](p);msg=ancestryGifts[line][0]+addVerse(w,p,i);
 }else{
   const i=Number(action),d=drills[p.race][i];
   if(!d)return 'Практика недоступна';
   if(n.practice===w.year)return 'Следующая практика через год';
   if(p.needs.energy<10)return 'Отдохни, требуется 10 энергии';
   if(p.race==='dragon'&&i===1){
    if(p.money<2000)return 'Для вклада нужно $2 000';
    p.money-=2000;n.hoard=(n.hoard??0)+2000;
   }
   if(p.race==='kitsune'&&!i)n.shrine=(n.shrine??0)+1;
   if(p.race==='fairy')n.court=i?'Тёмный':'Светлый';
   if(p.race==='hybrid'&&i)g.second=clamp(g.second+18);
   const attrs=d[1] in g?g:p.stats as unknown as Record<string,number>;
   attrs[d[1]]=clamp(attrs[d[1]]+d[2]);
   if(p.race==='fallen')g.balance=wingBalance(g);
   n.practice=w.year;n.mastery+=20;p.needs.energy-=10;msg=d[0]+' · мастерство +20';
 }
 note(w,p,msg);return msg;
}

export function progress(p:Person){
 const t=threshold(p);
 return t.next?`${t.next} · ${nature(p).mastery}/${t.points} · от ${t.age} лет${p.race==='kitsune'?' · хвостов от '+[1,1,3,5,7,9,9][p.rank+1]:''}`:'Высшая ступень';
}
export function natureView(w:World,p:Person,esc:(x:string)=>string){
 const n=nature(p),r=RACES[p.race],t=threshold(p);
 const btn=(id:string,text:string)=>`<button data-ritual="${id}">${esc(text)}</button>`;
 const detail=[
 n.bequest?.length&&'Писем рода · '+n.bequest.length,
 n.element&&'Стихия · '+n.element,n.mutation&&'Мутация',n.court&&n.court+' двор',
 n.familiar&&[n.familiar.name,n.familiar.trait,'Связь '+n.familiar.bond].join(' · '),
 n.haven&&'Укрытий · '+n.haven.length,n.books&&'Томов · '+n.books,n.shrine&&'Подношений · '+n.shrine,
 n.hoard&&'В логове $'+n.hoard,n.ward&&n.ward>=w.year&&'Защита до '+n.ward,
 n.masks&&n.masks>=w.year&&'Двойник до '+n.masks,
 n.tide&&n.tide>=w.year&&'Прилив до '+n.tide,n.identity&&'Документы от '+n.identity,
 ...(n.duties??[]).map(d=>d.party+' · $'+d.price+' в '+d.due+' г.'),
 n.ending?'История завершена':n.pathYear?'Продолжение с '+(n.pathYear+3)+' года':p.race!=='human'?'Личная история с 19 лет':''
 ].filter(Boolean).join(' • ');
 const contacts=p.rels.filter(x=>x.met).map(x=>w.people.get(x.with)).filter((x):x is Person=>!!x&&x.died==null&&x!==p);
 return `<section class="nature"><header><b>${r.icon} ${r.stages[p.rank]}</b><span>${p.rank+1} / ${r.stages.length}</span></header>
 ${t.next?`<progress max="${t.points}" value="${n.mastery}"></progress>Далее · ${progress(p)}`:''}
 <div class="scales">${r.gauges.map(x=>`<div>${x.name}<b>${Math.round(p.gauges[x.id])}${x.id==='tails'?'/9':''}</b></div>`).join('')}</div>
 ${esc(detail)}
 ${p.race==='werewolf'?`<p>Сила луны · январь — декабрь</p><div class="moons">${lunarYear(w.year).map(v=>`<span style="background:rgba(143,196,255,${v/125})">${v}</span>`).join('')}</div>`:''}
 ${p.race==='witch'?`<label>Школа заклинаний<select id="magic-school">${schools.map((x,i)=>`<option value="${i}" ${x===n.school?'selected':''}>${x} · ${schoolEffects[i]}</option>`).join('')}</select></label>`:''}
 ${p.race==='demon'?'<p>Договор даёт $8 000. Через три года двор взыщет $5 000. Невыплата отнимет 20 авторитета, 10 влияния и 25 энергии.</p>':''}
 ${n.hoard?btn('withdraw','Забрать вклад'):''}
 <h4>Практика · ${n.practice===w.year?'выполнена':w.year-p.born<6?'с 6 лет':'−10 энергии · +20 мастерства раз в год'}</h4>
 ${drills[p.race].map(([title,k,v],i)=>btn(String(i),title+' · '+(r.gauges.find(x=>x.id===k)?.name??labels[k])+(p.race==='hybrid'&&i?' и вторая природа':'')+' '+(v>0?'+':'')+v)).join('')}
 ${gifts(p).length?`<h4>Родовой дар · раз в год · ${p.race==='hybrid'?'−15 силы линии, −5 стабильности. Третья линия расходует стабильность.':'−15 энергии'}</h4>
 ${gifts(p).map((line,i)=>btn('gift'+i,RACES[line].name+' · '+ancestryGifts[line][0]+(p.race==='hybrid'?(i===2?' · стадия 4+':i&&!n.awake?' · с 12 лет, стабильность 40+':''):!n.awake?' · с 14 лет':''))).join('')}`:''}
 ${identityPanel(w,p,esc)}
 ${bookPanel(w,p)}
 ${witchMentoringPanel(w,p,esc)}
 ${sirenCoastPanel(w,p,esc)}
 ${decoyPanel(w,p)}
 ${shrineTeachingPanel(w,p,esc)}
 ${archivePanel(w,p,esc)}
 ${passPanel(w,p)}
 ${mountainPanel(w,p)}
 ${lairPanel(w,p,esc)}
 ${fairyCourtPanel(w,p,esc)}
 ${memorialPanel(w,p,esc)}
 ${patrolPanel(w,p,esc)}
 ${warningPanel(w,p,esc)}
 ${cachePanel(w,p,esc)}
 ${frostPanel(w,p)}
 ${silkPanel(w,p)}
 ${weavePanel(w,p,esc)}
 ${trialPanel(w,p,esc)}
 ${courtDebtPanel(w,p,esc)}
 ${inkPanel(w,p)}
 ${councilPanel(w,p,esc)}
 <details><summary>Слабости и секретные формы · ${n.forms.length}/${forms(w,p).length}</summary>
 <p>${r.weaknesses.join(' ')}</p>${forms(w,p).map(f=>`<p><b>${n.forms.includes(f.id)?'✓':'◇'} ${f.name}</b><br>${n.forms.includes(f.id)?f.desc:f.hint}</p>`).join('')}</details>
 ${contacts.length&&['vampire','siren','banshee','ghost'].includes(p.race)?`<label>На кого направить чары<select id="nature-focus">${contacts.map(x=>`<option value="${x.id}" ${x.id===n.focus?'selected':''}>${esc(x.name+' '+x.surname)}</option>`).join('')}</select></label>`:''}</section>`;
}
export function abilityList(w:World,p:Person){
 const def=RACES[p.race];
 return def.abilities.map(ab=>{
 const reason=blocked(w,p,ab),cost=def.gauges.find(x=>x.id===ab.cost.gauge);
 return `<button class="cardrow spell ${reason?'off':''}" data-ability="${ab.id}"><span class="cicon">✦</span><span class="cbody"><span class="ctitle">${ab.name}</span><span class="csub">${ab.desc} ${cost&&ab.cost.amount?'−'+ab.cost.amount+' '+cost.name:''} · ${ab.cooldownYears?'Перерыв '+ab.cooldownYears+' г.':'Без перерыва'}${reason?'<br>'+reason:''}</span></span></button>`;
 }).join('');
}

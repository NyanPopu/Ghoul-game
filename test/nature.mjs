import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {RACES,RACE_LIST} from '../src/races.mjs'
import {nature,yearlyNature,schools,inherit} from '../src/lineage.mjs'
import {ritual,natureView,abilityList} from '../src/natureView.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {tickRace,pickPlayerEvent,resolveEvent,killPerson} from '../src/sim.mjs'
import {journeyEvent} from '../src/journeys.mjs'
import {cast} from '../src/powers.mjs'
import {forms,unlockForms} from '../src/forms.mjs'
function setup(race,age=25){
 const w=makeWorld(65),rng=worldRng(w),p=makePerson(w,rng,{race,born:w.year-age,gender:'f',isPlayer:true})
 w.playerId=p.id;p.money=40000
 return {w,p,rng,n:nature(p),g:p.gauges}
}
let spells=0,count=0,stories=0
for(const race of RACE_LIST){
 const r=RACES[race]
 for(const ab of r.abilities){
  const {w,p,rng,g}=setup(race)
  spawnChild(w,rng,p,null)
  p.rank=r.stages.length-1
  const key=ab.cost.gauge
  if(key&&ab.cost.amount){
    g[key]=0;const before=serializeWorld(w)
    assert.equal(cast(w,p,ab.id,rng).ok,false,ab.id)
    assert.equal(serializeWorld(w),before)
  }
  for(const k in g)g[k]=k==='tails'?2:80
  const result=cast(w,p,ab.id,rng)
  assert(result.ok,ab.id+' '+result.msg)
  assert(result.msg.length>4)
  assert(p.stats.xp>=25)
  if(ab.cooldownYears)assert.equal(cast(w,p,ab.id,rng).ok,false)
  assert(!JSON.stringify(p.stats).includes('null'))
  spells++
 }
 for(const i of [0,1]){
  const {w,p,rng,n}=setup(race)
  ritual(w,p,String(i));assert.equal(n.practice,w.year)
  ritual(w,p,String(i));assert.equal(n.mastery,20)
  assert(!/undefined|NaN/.test(natureView(w,p,x=>x)+abilityList(w,p)),race)
  if(race==='human')continue
  const ev=journeyEvent(w,p)
  resolveEvent(w,rng,p,ev,i)
  w.year+=2;assert.equal(journeyEvent(w,p),null)
  w.year++
  const second=journeyEvent(w,p)
  w.pending={id:second.id,text:second.text(w,p),title:second.title,options:second.options}
  const loaded=deserializeWorld(serializeWorld(w)),hero=loaded.people.get(p.id)
  const restored=pickPlayerEvent(loaded,rng,hero,loaded.pending.id)
  assert.equal(restored.text(loaded,hero),second.text(w,p))
  resolveEvent(loaded,rng,hero,restored,i)
  assert.equal(nature(hero).ending,i+1)
  assert.equal(journeyEvent(loaded,hero),null);stories++
 }
 {
  const {w,p,n,rng,g}=setup(race,130)
  p.rank=r.stages.length-1;p.location='silvercoast'
  spawnChild(w,rng,p,null);spawnChild(w,rng,p,null)
  for(const k in g)g[k]=k==='tails'?9:['hunger','thirst'].includes(k)?0:100
  for(const k in p.stats)p.stats[k]=95
  Object.assign(n,{ending:1,books:4,hoard:12000,haven:['a','b','c'],court:'Светлый',shrine:5,school:'Время',familiar:{bond:80}})
  if(race==='hybrid')n.origins.push('witch')
  w.year+=4-w.year%4
  p.artifacts=[1,2,3]
  for(const f of w.factions.values())f.leaderId=p.id
  unlockForms(w,p)
  if(race==='wendigo'){g.hunger=95;unlockForms(w,p)}
  assert.equal(n.forms.length,forms(w,p).length,race)
  assert.equal(unlockForms(w,p).length,0)
  assert.equal(nature(makePerson(w,rng,{race,gender:'m'})).forms.length,0)
  count+=n.forms.length
 }
 if(race==='human')continue
 const {w,p,n,rng,g}=setup(race,0)
 for(let step=1;step<=180&&p.rank<r.stages.length-1;step++){
  w.year++;p.needs.energy=100
  ritual(w,p,race==='ghost'?'1':'0')
  if(race==='kitsune')cast(w,p,'newTail',rng)
  tickRace(w,rng,p)
  assert.equal(p.died,null,race)
 }
 assert.equal(p.rank,r.stages.length-1,race)
}
for(const rich of [false,true]){
 const {w,p,rng,n,g}=setup('demon')
 cast(w,p,'contract',rng);assert.equal(p.money,48000)
 if(!rich)p.money=0
 w.year+=3;yearlyNature(w,p);assert.equal(p.money,rich?43000:0)
 assert.equal(n.duties.length,0)
 if(!rich)assert.equal(g.authority,0)
}
for(const school of schools){
 const {w,p,rng,n}=setup('witch');n.school=school
 assert(cast(w,p,'spell',rng).ok)
}
{
 const {w,p,rng,n}=setup('hybrid')
 const b=makePerson(w,rng,{race:'dragon',gender:'m',born:p.born})
 const c=spawnChild(w,rng,p,b,{forceRace:'hybrid'})
 inherit(w,c,p,b,{...rng,chance:()=>true})
 assert.equal(nature(c).origins.length,3);assert(nature(c).origins.includes('dragon'))
 c.gauges.stabilityG=80;w.year+=12;yearlyNature(w,c)
 assert(nature(c).awake)
 ritual(w,c,'gift1');assert.equal(nature(c).inheritedYear,w.year)
 const data=JSON.parse(serializeWorld(w))
 data.people.find(x=>x.id===p.id).nature.origins=['witch','witch']
 assert.throws(()=>deserializeWorld(JSON.stringify(data)))
}
{
 const {w,p,rng}=setup('witch',55)
 const parent=spawnChild(w,rng,p,null,{born:w.year-25,forceRace:'human'})
 const child=spawnChild(w,rng,parent,null,{forceRace:'human'})
 inherit(w,child,parent,null,{...rng,chance:()=>true})
 w.year+=14;tickRace(w,rng,child)
 assert.equal(nature(child).latent,'witch');assert(nature(child).awake)
}
{
 const {w,p,rng}=setup('dragon')
 const child=spawnChild(w,rng,p,null),amount=child.money+p.money+p.bank
 ritual(w,p,'1');killPerson(w,rng,p,'Проверка наследства')
 assert.equal(child.money,amount)
}
console.log('Abilities',spells,'forms incl. human',count,'story paths',stories,'apex ranks',RACE_LIST.length-1)
import {switchHero} from '../src/family.mjs'
import {autosave,loadBackup,loadAutosave} from '../src/save.mjs'
import {restoreUnlocks,isUnlocked} from '../src/unlock.mjs'
for(const ending of [1,2]){
 const {w,p,rng,n}=setup('demon',50)
 const child=spawnChild(w,rng,p,null,{forceRace:'human',born:w.year-16})
 n.path=1;n.pathYear=w.year-3;n.ending=ending
 assert(cast(w,p,'contract',rng).ok)
 killPerson(w,rng,p,'Передача истории')
 assert(switchHero(w,child.id))
 const restored=deserializeWorld(serializeWorld(w)),heir=restored.people.get(child.id)
 assert.equal(heir.nature.duties.length,1)
 const ev=pickPlayerEvent(restored,rng,heir,'sealed_letter')
 resolveEvent(restored,rng,heir,ev,0)
 if(ending===1)assert.equal(heir.nature.ward,w.year+5)
 else assert.equal(heir.nature.mastery,90)
 assert.equal(journeyEvent(restored,heir),null)
 const amount=heir.money
 restored.year+=3;yearlyNature(restored,heir);yearlyNature(restored,heir)
 assert.equal(heir.money,amount-5000)
 assert.equal(heir.nature.duties.length,0)
}
{
 const items=new Map()
 globalThis.localStorage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)}
 const {w,p}=setup('dragon')
 w.flags.opened_dragon=true
 assert(autosave(w))
 w.year++;assert(autosave(w));assert(autosave(w))
 assert.equal(loadBackup().year,w.year-1)
 restoreUnlocks(loadBackup());assert(isUnlocked('dragon'))
 items.set('otherlife_autosave_v1','{')
 assert.equal(loadAutosave(),null)
 assert(autosave(w));assert.equal(loadBackup().year,w.year-1)
 const old=JSON.parse(serializeWorld(w));old.version=3
 for(const x of old.people)delete x.nature
 const migrated=deserializeWorld(JSON.stringify(old))
 assert.equal(migrated.version,11)
 assert(nature(migrated.people.get(p.id)).element)
}
console.log('Letters, contracts, recovery, v3 migration OK')
import {answerSign,tickSigns} from '../src/thresholdStory.mjs';
import {addRel,getRel} from '../src/model.mjs';
import {known} from '../src/portrait.mjs';
{
 const {w,p,rng,n}=setup('vampire',72);
 const child=spawnChild(w,rng,p,null,{forceRace:'human',born:w.year-42,region:p.location});
 const heir=spawnChild(w,rng,child,null,{forceRace:'human',born:w.year-16,region:p.location});
 addRel(child,p,w.year,{trust:80});addRel(p,child,w.year,{trust:80});
 child.traits=['curious'];p.needs.energy=80;
 answerSign(w,p,child.id,'study');w.year++;tickSigns(w);assert.equal(p.threshold.result,'find');
 for(const a of [p,child])Object.assign(nature(a),{ending:1,path:1,pathYear:w.year-4});
 w.wills[p.id]=child.id;w.wills[child.id]=heir.id;
 killPerson(w,rng,p,'Проверка');assert(switchHero(w,child.id));
 killPerson(w,rng,child,'Проверка');assert(switchHero(w,heir.id));
 assert.deepEqual(heir.nature.bequest,[p.id,child.id]);
 heir.stats.intelligence=40;
 const x=deserializeWorld(serializeWorld(w)),a=x.people.get(heir.id);
 const ev=journeyEvent(x,a,'sealed_letter');
 assert.equal(ev.options.length,3);assert(!known(a,x.people.get(p.id)));
 assert(!ev.title.includes('Лицо на стекле'));assert(!ev.text(x,a).includes(p.name));
 const start=x.history.length;resolveEvent(x,rng,a,ev,2);
 assert.equal(a.stats.intelligence,46);assert.deepEqual(a.nature.bequest,[child.id]);
 const stable=serializeWorld(x);
 resolveEvent(x,rng,a,ev,2);resolveEvent(x,rng,a,ev,0);assert.equal(serializeWorld(x),stable);
 assert.equal(x.history.length,start+1);assert.deepEqual(x.history.at(-1).people,[p.id,a.id]);
 const y=deserializeWorld(stable),b=y.people.get(a.id);
 assert.equal(journeyEvent(y,b,'sealed_letter').options.length,2);
 assert.equal(b.stats.intelligence,46);
 console.log('Письмо через поколение · скрытая природа, очередь, сохранение, один итог OK');
}

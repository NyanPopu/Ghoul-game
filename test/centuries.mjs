import {checkAchievements} from '../src/unlock.mjs'
import {rebirth,makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {yearTick,marry,resolveEvent} from '../src/sim.mjs'
import {successors,switchHero} from '../src/family.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import assert from 'node:assert/strict'
let w=makeWorld(614),rng=worldRng(w)
const a=makePerson(w,rng,{race:'human',gender:'m',born:1176,isPlayer:true})
const b=makePerson(w,rng,{race:'human',gender:'f',born:1175})
w.playerId=a.id;w.flags.settlement=w.year;marry(w,rng,a,b);spawnChild(w,rng,a,b)
let oldest=0,swaps=0,reborn=0
const born=new Map()
for(let i=1;i<=500;i++){
 const result=yearTick(w)
 let p=w.people.get(w.playerId)
 if(p.died==null && result.playerEvent){
   const j=result.playerEvent.options.findIndex(o=>!o.needs&&(!o.when||o.when(w,p)))
   if(j>=0)resolveEvent(w,rng,p,result.playerEvent,j)
 }
 if(p.died!=null){
   const next=successors(w,p)[0]
   if(next){assert(switchHero(w,next.id));swaps++}
   else{rebirth(w,rng,p);reborn++}
 }
 const active=w.people.get(w.playerId)
 assert(active.isPlayer&&active.died==null&&!w.playerDead)
 assert.equal([...w.people.values()].filter(x=>x.isPlayer).length,1)
 checkAchievements(w,active)
 assert.equal(!!w.achievements.undying,i>=500)
 for(const x of w.people.values()){
   if(born.has(x.id))assert.equal(x.born,born.get(x.id))
   born.set(x.id,x.born)
   for(const id of x.parents){const parent=w.people.get(id);assert(parent.children.includes(x.id));assert(x.born>=parent.born+16)}
 }
 if(i%10===0){
   const data=serializeWorld(w)
   oldest=Math.max(oldest,data.length)
   w=deserializeWorld(data)
   assert.equal(w.people.size,born.size)
   assert.equal(w.year,1200+i)
   if(i%50===0)console.log(i,w.people.size,data.length,swaps,w.playerDead)
 }
}
console.log('500 years OK',{oldest,swaps,reborn})

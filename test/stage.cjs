// Проверка автономного HTML без браузера. Node 24, --experimental-vm-modules, sax.
const fs=require('node:fs'),vm=require('node:vm'),sax=require('sax'),assert=require('node:assert/strict')
const html=fs.readFileSync(process.argv[2]||'Ghoul-game.html','utf8')
const imports=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports
const modules={}
const get=id=>modules[id]??=new vm.SourceTextModule(Buffer.from(imports[id].split(',')[1],'base64').toString(),{identifier:id})
Date.now=()=>1780000000000
Math.random=()=>0.537
const storage=new Map()
global.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
global.window={confirm:()=>true}
class Element {
 constructor(attrs={}) {
  this.attrs=attrs;this.children=[];this.handlers={};this.dataset={}
  this.id=attrs.id;this.value=attrs.value;this.className=attrs.class||''
  for(let k in attrs)if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase())]=attrs[k]
  this.classList={add:c=>{this.className+=' '+c},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ')},toggle:c=>{this.classList.add(c);return true}}
 }
 appendChild(e){this.children.push(e)}
 remove(){}
 set innerHTML(html){
  this.raw=html;this.children=[]
  const parser=sax.parser(false,{lowercase:true})
  parser.onopentag=t=>this.children.push(new Element(t.attributes))
  parser.write(html).close()
 }
 get innerHTML(){return this.raw}
 addEventListener(ev,fn){this.handlers[ev]=fn}
 querySelectorAll(sel){
  return this.children.flatMap(e=>[e,...e.children]).filter(e=>{
   if(sel.startsWith('#'))return e.id===sel.slice(1).split('.')[0]&&(!sel.endsWith('.show')||e.className.includes('show'))
   if(sel.startsWith('.'))return e.className.split(' ').includes(sel.slice(1))
   let m=sel.match(/^\[([\w-]+)(?:="([^"]+)")?\]/)
   return m&&m[1] in e.attrs&&(!m[2]||e.attrs[m[1]]===m[2])
  })
 }
 querySelector(sel){return this.querySelectorAll(sel)[0]||null}
}
let root=new Element(),checks=0
global.document={body:new Element(),createElement:()=>new Element(),getElementById:()=>root}
const check=(v,label)=>{assert.ok(v,label);checks++}
const fire=(sel,event='click',val)=>{
 const e=root.querySelectorAll(sel).find(x=>!('disabled' in x.attrs))
 check(e&&e.handlers[event],sel+' '+event)
 if(val!==undefined)e.value=val
 e.handlers[event]({target:e})
}
const saved=()=>JSON.parse(storage.get('otherlife_autosave_v1'))
const settle=()=>{
 if(!root.querySelector('#modal.show'))return
 if(root.querySelector('[data-review-next]'))fire('[data-review-next]')
 if(root.querySelector('#modal.show')&&root.querySelector('[data-opt]'))fire('[data-opt]')
 if(root.querySelector('#modal.show')&&root.querySelector('[data-close]'))fire('[data-close]')
}
;(async()=>{
 const entry=new vm.SourceTextModule(html.match(/<script type="module">(.*?)<\/script>/s)[1])
 await entry.link(get);await entry.evaluate()
 const {mountGame}=get('game/ui.mjs').namespace
 const {killPerson,pickPlayerEvent,resolveEvent}=get('game/sim.mjs').namespace
 const {saveSlot,loadSlot,deserializeWorld,serializeWorld}=get('game/save.mjs').namespace
 for(const [race,ab] of Object.entries({vampire:'bloodPower',werewolf:'transform',banshee:'deathSense',wendigo:'fear'})){
  storage.clear();root=new Element()
  let game=mountGame(root)
  fire('#m-new');fire('[data-mode="manual"]');fire('#c-name','input','Мира');fire('#c-surname','input','Морган');fire('#c-year','input','1897')
  fire('[data-race="'+race+'"]');fire('#c-start')
  const w=game.w,p=game.player()
  check(w.year===1897&&p.name==='Мира'&&p.surname==='Морган'&&p.race===race,'creation')
  check(p.parents.length===2&&p.parents.every(id=>w.people.get(id).children.includes(p.id))&&w.people.size===40,'family')
  for(const tab of ['job','family','assets','world','relations','summary','life','activities'])fire('[data-tab="'+tab+'"]')
  if(race==='werewolf')p.gauges.moon=80
  fire('[data-ability="'+ab+'"]')
  check(p.stats.xp===25,'XP')
  if(race==='werewolf')check(p.gauges.moon===50,'energy')
  check(saved().people.find(o=>o.id===p.id).stats.xp===25,'checkpoint')
  fire('[data-ability="'+ab+'"]');check(p.stats.xp===25,'cooldown')
  let restored=false
  for(let i=0;i<12;i++){
   fire('#g-year')
   check(saved().year===1898+i,'year')
   if(saved().pending&&!restored){
    let before=saved()
    root=new Element();game=mountGame(root);fire('#m-continue')
    check(root.querySelector('[data-opt]')&&saved().pending.id===before.pending.id,'pending')
    restored=true
   }
   settle()
   check(!saved().pending,'event resolved')
  }
  check(restored,'at least one event')
  const world=game.w,hero=game.player()
  check(hero.bio.length>1,'bio')
  const copy=deserializeWorld(serializeWorld(world))
  assert.deepEqual(copy.people.get(hero.id).bio,hero.bio)
  assert.throws(()=>deserializeWorld(JSON.stringify({...saved(),people:[hero,hero]})))
  for(let i=0;i<8;i++)check(saveSlot('s'+i,world),'manual')
  check(!saveSlot('s8',world)&&loadSlot('s0').year===world.year,'slot limit')
  world.year=hero.born+16
  hero.jailedUntil=null
  const scene=pickPlayerEvent(world,game.rng,hero)
  check(scene.id==='cross_start','scene')
  resolveEvent(world,game.rng,hero,scene,0)
  const later=deserializeWorld(serializeWorld(world))
  later.year+=2
  const older=later.people.get(hero.id)
  const follow=pickPlayerEvent(later,game.rng,older)
  check(follow.id==='cross_return'&&follow.text(later,older).includes('Мира'),'delayed')
  const xp=older.stats.xp
  resolveEvent(later,game.rng,older,follow,0)
  check(older.stats.xp===xp+90,'ally')
  const born=hero.born
  killPerson(world,game.rng,hero,'Испытание')
  check(hero.born===born,'immutable birth')
  game.renderDeath()
  const count=world.people.size,year=world.year
  root=new Element();game=mountGame(root);fire('#m-continue');fire('#d-heir')
  check(game.player().ghostOf==null,'real successor')
  check(game.w.year===year&&game.w.people.size===count&&game.w.playerId!==hero.id,'inherit')
  check([...game.w.people.values()].filter(x=>x.isPlayer).length===1,'unique active')
  console.log(race,'OK')
 }
 const {makeWorld,makePerson,spawnChild,worldRng,relationLabel}=get('game/model.mjs').namespace
 const {relatives,switchHero,successors}=get('game/family.mjs').namespace
 const {yearTick,marry}=get('game/sim.mjs').namespace
 for(const origin of ['ancient','mixed']){
   storage.clear();root=new Element()
   const game=mountGame(root)
   fire('#m-new');fire('[data-mode="manual"]');fire('#c-origin','change',origin);fire('#c-start')
   const w=game.w,p=game.player(),family=relatives(w,p)
   check(w.people.size===48&&family.size===12,'extended origin')
   const side=[...family.values()].find(x=>x.up===2&&x.down===2)
   check(side&&side.path.length===5&&side.label.startsWith('двоюродн'),'side branch')
   fire('[data-tab="family"]')
   const ids=root.querySelectorAll('[data-person]').map(x=>x.dataset.person)
   check(ids.length===11&&new Set(ids).size===ids.length,'no repeated siblings')
   fire('#f-tree');fire('#kin-out');check(game.treeZoom===75,'zoom')
   fire('#kin-in');fire('#kin-branch','change',String(p.parents[0]))
   check(root.querySelectorAll('[data-person]').length<11,'filter')
   fire('#f-archive')
   check(root.querySelectorAll('[data-archive]').length===12,'register')
   fire('#f-list');fire('[data-act="will"]')
   fire('[data-heir="'+side.person.id+'"]')
   check(saved().wills[p.id]===side.person.id,'will on side branch')
   fire('[data-person="'+side.person.id+'"]');fire('#kin-doc')
   const record=p.rels.find(r=>r.with===side.person.id)
   check(!record.met&&record.knowledge==='documents','records without meeting')
   fire('[data-switch]')
   check(game.player()===side.person&&w.people.size===48&&w.year===1200,'switch through UI')
   check(switchHero(w,p.id),'switch back')
   p.bank=210;p.money=1000
   const other=side.person,before=other.money,asset=[...w.artifacts.values()][0]
   p.artifacts.push(asset.id);asset.ownerId=p.id
   killPerson(w,game.rng,p,'Проверка')
   check(other.money-before===1210&&asset.ownerId===other.id&&p.money===0&&p.bank===0,'bank and legacy')
   const restored=deserializeWorld(serializeWorld(w))
   check(restored.people.get(p.id).estate.total===1210&&restored.artifacts.get(asset.id).ownerId===other.id,'estate on reload')
   check(switchHero(restored,other.id)&&restored.year===1200,'resume cousin')
   check(!switchHero(restored,p.id),'cannot control dead')
   console.log(origin,'OK')
 }
 {
   const w=makeWorld(506),rng=worldRng(w)
   const top=makePerson(w,rng,{race:'human',gender:'f',born:900})
   let a=top,b=top
   for(let j=1;j<=10;j++){
     a=spawnChild(w,rng,a,null,{born:900+j*28})
     b=spawnChild(w,rng,b,null,{born:900+j*28})
   }
   check(relatives(w,a).get(b.id).path.length===21,'10 generations')
   check(relationLabel(w,a,b).startsWith('10-юродн'),'deep degree')
   const young=makePerson(w,rng,{race:'human',gender:'m'})
   assert.throws(()=>spawnChild(w,rng,young,null))
   check(young.born===1200&&young.children.length===0,'birth year protected')
   const dto=JSON.parse(serializeWorld(w))
   dto.people[0].children=[]
   const fixed=deserializeWorld(JSON.stringify(dto))
   check(fixed.people.get(top.id).children.length===2,'restore reverse pointers')
   dto.people[0].parents=[a.id]
   assert.throws(()=>deserializeWorld(JSON.stringify(dto)),/цикл/)
   console.log('ancestry OK')
 }
 {
   const w=makeWorld(15),rng=worldRng(w)
   const a=makePerson(w,rng,{race:'witch',gender:'f',born:1140})
   const parent=spawnChild(w,rng,a,null,{born:1164})
   a.stats.intelligence=100
   const kid=spawnChild(w,{...rng,chance:()=>true},parent,null,{born:1189})
   check(kid.gift.from===a.id&&!kid.gift.active,'inherited from grandparent')
   w.playerId=kid.id;kid.isPlayer=true
   yearTick(w)
   check(kid.gift.active&&kid.stats.intelligence>0,'awakening at 12')
   const loaded=deserializeWorld(serializeWorld(w))
   yearTick(loaded)
   check(loaded.history.filter(x=>x.title.startsWith('Дар рода')&&x.people[0]===kid.id).length===1,'no repeat after load')
   const partner=makePerson(w,rng,{race:'witch',gender:'m',born:1160})
   marry(w,rng,parent,partner);killPerson(w,rng,partner,'Проверка')
   const widow=deserializeWorld(serializeWorld(w)).people.get(parent.id)
   check(!widow.spouseIds.length&&widow.widowed.includes(partner.id),'widowed after reload')
   console.log('family gifts and widowed OK')
 }
 for(const race of get('game/races.mjs').namespace.RACE_LIST){
  storage.clear();root=new Element()
  storage.set('otherlife_unlocked_v1',JSON.stringify(get('game/races.mjs').namespace.RACE_LIST))
  const game=mountGame(root)
  fire('#m-new');fire('[data-mode="manual"]')
  fire('[data-race="'+race+'"]')
  if(race==='dragon')fire('#element','change','Ветер')
  if(race==='hybrid'){fire('#line0','change','siren');fire('#line1','change','dragon')}
  fire('#c-start')
  const w=game.w,p=game.player()
  check(p.race===race,'race')
  if(race==='hybrid')check(p.parents.map(i=>w.people.get(i).race).join()==='siren,dragon','origins')
  if(race==='dragon')check(p.nature.element==='Ветер','element')
  w.year+=20
  fire('[data-tab="activities"]')
  if(race==='witch'){fire('#magic-school','change','9');check(p.nature.school==='Время','school')}
  fire('[data-ritual="0"]')
  check(p.nature.mastery===20,'practice')
  if(race==='vampire'){
    check('disabled' in root.querySelector('[data-ritual="1"]').attrs,'documents share practice limit')
  }else fire('[data-ritual="1"]')
  check(saved().people.find(x=>x.id===p.id).nature.mastery===20,'practice saved once')
  if(race==='human')continue
  const story=get('game/journeys.mjs').namespace.journeyEvent(w,p)
  game.showEvent(story);fire('[data-opt]')
  check(p.nature.path===1,'first chapter')
  fire('[data-close]');w.year+=2
  fire('#g-year');check(saved().pending?.id==='nature_return','pending story '+race)
  root=new Element()
  const restored=mountGame(root)
  restored.startWorld(deserializeWorld(storage.get('otherlife_autosave_v1')))
  fire('[data-opt]')
  check(restored.player().nature.ending===1,'restored chapter')
 }
 {
   root=new Element()
   const menu=mountGame(root)
   const prev=get('game/save.mjs').namespace.loadBackup()
   check(!!prev,'backup snapshot exists')
   fire('#m-settings');fire('#s-restore')
   check(menu.w.year===prev.year&&menu.player().id===prev.playerId,'backup recovery')
 }
 console.log('Stage checks',checks)
})().catch(err=>{console.error(err);process.exitCode=1})

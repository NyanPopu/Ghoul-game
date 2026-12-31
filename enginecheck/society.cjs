const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.type()==='prompt'?d.accept('Тень'):d.accept())
  page.setDefaultTimeout(7500)
  const click=x=>page.locator(x).first().click(),key='otherlife_autosave_v1'
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)}
  const tab=async id=>{if(!await page.locator('.navbtn[data-tab='+id+']').isVisible())await click('#more');await click('.navbtn[data-tab='+id+']')}
  for(const [width,height] of [[320,640],[390,840],[1280,850]]){
   await page.setViewportSize({width,height});await page.goto('file://'+process.cwd()+'/Ghoul-game.html');await page.evaluate(()=>localStorage.clear());await page.reload()
   await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]');await click('#c-start')
   await page.evaluate(k=>{
    const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId)
    w.year+=28;p.money=100000;p.stats.reputation=80;p.stats.health=100;p.stats.level=3;p.stats.intelligence=75;p.needs.energy=100
    p.justice=[{id:w.nextId++,year:w.year,region:p.location,charge:'theft',evidence:50,outcome:'open'}]
    localStorage.setItem(k,JSON.stringify(w))
   },key)
   await page.reload();await click('#m-continue');
   const check=async name=>{
    const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.life-panel,.bottomnav,.modalcard')).map(e=>e.scrollWidth-e.clientWidth)])
    assert(overflow.every(x=>x<=1),width+' '+name+' '+overflow)
   }
   await check('law');await click('[data-court=accept]');assert.equal((await hero()).justice[0].outcome,'fine')
   await tab('activities');await click('[data-act=pets]');await check('shop');await click('[data-pet=dog]');
   const pet=(await hero()).companions[0],id=pet.id;assert.equal(pet.kind,'dog')
   await click('[data-pet-care="'+id+':rename"]');assert.equal((await hero()).companions[0].name,'Тень')
   await click('[data-pet-care="'+id+':care"]');assert((await hero()).companions[0].bond>45)
   await click('[data-pet-care="'+id+':train"]');assert.equal((await hero()).companions[0].training,15);await check('pet')
   await tab('summary');await click('[data-publicity=publish]');assert.equal((await hero()).publicity.works,1);await check('fame')
   await click('[data-publicity=privacy]');assert.equal((await hero()).publicity.private,true)
   await page.reload();await click('#m-continue');assert.equal((await hero()).companions[0].name,'Тень');assert.equal((await hero()).publicity.works,1);assert.equal((await hero()).justice[0].outcome,'fine')
   await tab('assets');await click('[data-pet-care="'+id+':shelter"]');assert.equal((await hero()).companions[0].status,'shelter');assert.equal((await hero()).pets.length,0)
   assert.deepEqual(errs,[]);console.log(width+'px: суд, питомцы, известность, загрузка OK')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

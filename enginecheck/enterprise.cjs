const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept())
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
    const q=w.people.find(x=>x.id!==p.id&&x.died==null&&x.race!=='ghost'&&w.year-x.born>=18&&(x.race!=='human'||w.year-x.born<75))
    if(!q)throw Error('No candidate in fixture')
    q.location=p.location;q.job=null;q.school=null;q.jailedUntil=null;w.flags['retired_'+q.id]=false
    localStorage.setItem(k,JSON.stringify(w))
   },key)
   await page.reload();await click('#m-continue');await tab('assets');await click('[data-biz=open]')
   let v=(await hero()).ventures[0];assert(v.detail.id);const id=v.detail.id
   const check=async name=>{
    const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.life-panel,.enterprise-card,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
    assert(overflow.every(x=>x<=1),width+' '+name+' '+overflow)
   }
   await click('[data-enterprise="0:price::premium"]');await click('[data-enterprise="0:supply::manual"]');await click('[data-enterprise="0:stock::25"]')
   v=(await hero()).ventures[0];assert.equal(v.detail.price,'premium');assert.equal(v.detail.stock,25)
   await click('[data-enterprise="0:order::"]');assert((await hero()).ventures[0].detail.order.id)
   await click('[data-enterprise^="0:hire:"]');const staff=(await hero()).ventures[0].detail.staff[0];assert(staff)
   await click('[data-enterprise="0:role:'+staff.personId+':sales"]');assert.equal((await hero()).ventures[0].detail.staff[0].role,'sales')
   await click('[data-enterprise="0:bonus:'+staff.personId+':"]');await check('business')
   await page.reload();await click('#m-continue');assert.equal((await hero()).ventures[0].detail.id,id)
   const w=await read(),owner=w.playerId;assert.equal(w.people.find(p=>p.id===staff.personId).employment.enterpriseId,id)
   await page.evaluate(({k,employee})=>{const w=JSON.parse(localStorage.getItem(k));for(const p of w.people)p.isPlayer=p.id===employee;w.playerId=employee;localStorage.setItem(k,JSON.stringify(w))},{k:key,employee:staff.personId})
   await page.reload();await click('#m-continue');await tab('job');assert(await page.locator('[data-enterprise-leave]').isVisible());await check('employee');await click('[data-enterprise-leave]');assert(!(await hero()).employment)
   const after=await read();assert.equal(after.people.find(p=>p.id===owner).ventures[0].detail.staff.length,0);assert.deepEqual(errs,[])
   console.log(width+'px: цены, запасы, заказ, реальный найм, должность, премия, сохранение, увольнение OK')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

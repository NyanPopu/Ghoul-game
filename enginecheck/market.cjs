const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(5000);const key='otherlife_autosave_v1'
  const click=x=>page.locator(x).first().click(),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)}
  const assets=async()=>{if(!await page.locator('.navbtn[data-tab=assets]').isVisible())await click('#more');await click('.navbtn[data-tab=assets]')}
  const check=async width=>{
   const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.market-card,.asset-card,.asset-controls,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
   assert(overflow.every(x=>x<=1),width+' '+overflow)
  }
  for(const [width,height,year] of [[320,640,1500],[390,840,2024],[1280,850,2150]]){
   await page.setViewportSize({width,height});await page.goto('file://'+process.cwd()+'/Ghoul-game.html');await page.evaluate(()=>localStorage.clear());await page.reload()
   await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]');
   await page.locator('#c-year').fill(String(year));await page.locator('#c-origin').selectOption('family');await click('#c-start')
   await page.evaluate(k=>{const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId);p.money=100000000;p.stats.health=100;p.needs.energy=100;localStorage.setItem(k,JSON.stringify(w))},key)
   await page.reload();await click('#m-continue');await assets();
   let w=await read(),p=await hero();
   let listing=w.people.flatMap(x=>(x.assetRecords??[]).map(a=>({a,x}))).find(o=>o.a.listing?.mode==='fixed'&&o.a.listing.region===p.location&&o.x.id!==p.id)
   const {a:old,x:seller}=listing;assert(old);
   await click('[data-market-buy="'+old.id+'"]');let after=await read();p=await hero();
   let item=p.assetRecords.find(a=>a.id===old.id);assert(item);assert.equal(item.madeYear,old.madeYear);assert.equal(item.owners.at(-1).id,p.id)
   assert.equal(after.people.find(x=>x.id===seller.id).money,seller.money+Math.floor(old.listing.asking*.95));
   await click('[data-market-list="'+item.id+':fixed"]');assert.equal((await hero()).assetRecords.find(a=>a.id===item.id).listing.mode,'fixed')
   await click('[data-market-cancel="'+item.id+'"]');assert(!(await hero()).assetRecords.find(a=>a.id===item.id).listing);
   await click('[data-sell-property="'+item.id+'"]');assert.equal((await hero()).assetRecords.find(a=>a.id===item.id).listing.mode,'dealer')
   await click('[data-market-buy="'+item.id+'"]');assert.equal((await hero()).assetRecords.find(a=>a.id===item.id).status,'owned');assert(!(await hero()).assetRecords.find(a=>a.id===item.id).listing)
   // Заплатить повышенную ставку за другой экземпляр. Купить тот же ID после года.
   w=await read();p=await hero();let auction=w.people.flatMap(x=>(x.assetRecords??[]).map(a=>({a,x}))).find(o=>o.a.listing?.mode==='auction'&&o.a.listing.region===p.location&&o.x.id!==p.id)
   assert(auction);
   await click('[data-market-bid="'+auction.a.id+':high"]');let updated=await read(),rec=updated.people.find(x=>x.id===auction.x.id).assetRecords.find(a=>a.id===auction.a.id);
   assert.equal(rec.listing.bid.personId,p.id);assert.equal((await hero()).money,p.money-rec.listing.bid.amount)
   await check(width);
   await page.reload();await click('#m-continue');await assets();
   updated=await read();rec=updated.people.find(x=>x.id===auction.x.id).assetRecords.find(a=>a.id===auction.a.id);assert.equal(rec.listing.bid.personId,p.id);
   await click('#g-year');
   for(let i=0;i<5;i++){
    const modal=page.locator('#modal.show');if(!await modal.isVisible())break;
    await modal.locator('[data-review-next], [data-opt]:not([disabled]), [data-close]').first().click();
   }
   await page.locator('#modal.show').waitFor({state:'hidden'});await assets();
   p=await hero();w=await read();assert.equal(w.year,year+1);
   const instances=w.people.flatMap(x=>x.assetRecords??[]).filter(a=>a.id===auction.a.id);
   assert.equal(instances.length,1);const auctionItem=instances[0];
   assert.equal(auctionItem.madeYear,auction.a.madeYear);assert(!auctionItem.listing);
   const lastTrade=auctionItem.trades.at(-1);assert.equal(lastTrade.mode,'auction');
   if(lastTrade.to===p.id)assert(p.assetRecords.some(a=>a.id===auctionItem.id));
   else assert(p.bio.some(x=>x.text.includes('ставку перебили')&&x.text.includes('возвращено')));
   await check(width);assert.deepEqual(errs,[]);
   console.log(width+'px · '+year+' · прямая продажа, объявление, выкуп, ставка, загрузка, окончание торгов OK')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

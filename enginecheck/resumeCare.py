from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(30000)
 for width in [320,390,1280]:
  page.set_viewport_size(dict(width=width,height=820))
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.evaluate("""async()=>{
    const {makeWorld,makePerson,worldRng}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {hireEmployee,manageEnterprise}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    const d=p.ventures[0].detail;d.supply="manual";d.stock=28;manageEnterprise(w,p,p.ventures[0],"contract");d.order.reserve=true;
    const {spawnChild}=await import("game/model.mjs");
    const {killPerson,yearTick}=await import("game/sim.mjs");
    const {switchHero}=await import("game/family.mjs");
    const h=spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location});w.wills[p.id]=h.id;
    const {purchaseAsset,manageAsset}=await import('game/assets.mjs');
    p.money=1000000;purchaseAsset(w,p,'v_modern_car');manageAsset(w,p,p.assetRecords[0].id+':care');
    yearTick(w);w.pending=null;killPerson(w,worldRng(w),p,"Проверка");if(!switchHero(w,h.id))throw Error("Нет наследника");
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   plan=page.locator('[data-care-plan]')
   if i==0:
    plan.locator('summary').click()
    button=plan.locator('button')
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.once('dialog',lambda dialog:dialog.dismiss())
    button.click()
    assert plan.is_visible()
    page.once('dialog',lambda dialog:dialog.accept())
    button.click()
   assert plan.count()==0
   assert 'Отключить уход' in page.locator('.asset-card').filter(has_text='Унаследовано').first.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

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
    spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location});
    spawnChild(w,worldRng(w),p,null,{born:1999,region:p.location});
    const {purchaseAsset,manageAsset}=await import('game/assets.mjs');
    p.money=1000000;p.location='northwood';purchaseAsset(w,p,'n_house');purchaseAsset(w,p,'v_modern_car');
    manageAsset(w,p,p.assetRecords[0].id+':care');manageAsset(w,p,p.assetRecords[1].id+':store');
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=family]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   def primary():return page.locator('[data-primary]').get_attribute('data-primary')
   if not i:
    first=primary()
    page.locator('[data-act=will]').click()
    choice=page.locator('[data-heir]:not([data-heir="'+first+'"])').first
    selected=choice.get_attribute('data-heir')
    choice.click()
   assert primary()==selected
   panel=page.locator('[data-will-assets]')
   panel.locator('summary').click()
   assert panel.locator('[data-legacy-asset]').count()==2 and 'Консервация' in panel.inner_text() and '№'+selected in panel.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if i:
    page.locator('[data-act=will]').click()
    page.locator('#will-clear').click()
    assert primary()==first
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

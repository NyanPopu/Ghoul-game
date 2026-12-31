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
    const {makeWorld,makePerson,worldRng,spawnChild,addRel}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {purchaseAsset}=await import('game/assets.mjs');
    const w=makeWorld(74);w.year=2025;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'human',born:1970,region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=10000;
    const q=spawnChild(w,rng,p,null,{born:1995,region:p.location});
    q.money=200000;purchaseAsset(w,q,'n_house');q.assetRecords[0].condition=0;
    addRel(p,q,w.year,{});addRel(q,p,w.year,{});
    const {switchHero}=await import('game/family.mjs');
    const {proposeHome}=await import('game/familyRepair.mjs');
    switchHero(w,q.id);q.money=0;addRel(p,q,w.year,{trust:80});addRel(q,p,w.year,{trust:80});proposeHome(w,q);
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    assert page.locator('[data-home-offer]').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    if width==390:page.locator('[data-home-no]').click()
    else:
     page.once('dialog',lambda dialog:dialog.accept())
     page.locator('[data-home-yes]').click()
   assert page.locator('[data-home-offer]').count()==0
   assert page.evaluate("()=>JSON.parse(localStorage.otherlife_autosave_v1).people[0].money")==(10000 if width==390 else 7000)
   assert page.locator("[data-aid-book]").count()==(0 if width==390 else 1)
   if width!=390:
    page.locator("[data-aid-book] summary").click()
    assert "Вам помогли" in page.locator("[data-aid-book]").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

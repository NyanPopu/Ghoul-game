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
    const {buyCompanion}=await import('game/companions.mjs');
    const w=makeWorld(74);w.year=2020;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=10000;
    const q=spawnChild(w,rng,p,null,{born:1990,region:p.location});
    addRel(p,q,w.year,{trust:40});addRel(q,p,w.year,{trust:40});q.needs.energy=80;
    q.money=1000;buyCompanion(w,q,'dog');q.companions[0].health=40;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   panel=page.locator('[data-vet-help]')
   panel.locator('summary').click()
   if not i:panel.get_by_role('button',name='Оплатить приём',exact=False).click()
   assert '70/100' in panel.inner_text()
   assert 'уже оплачен' in panel.inner_text()
   book=page.locator("[data-aid-book]")
   book.locator("summary").click()
   assert book.locator("[data-pet-expense]").count()==1
   assert "360" in book.inner_text() and "Плательщик" in book.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

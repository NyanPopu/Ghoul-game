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
    const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {purchaseAsset}=await import('game/assets.mjs');
    const {hireEmployee}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id,'manager');
    p.location='northwood';business(w,p,'open');p.ventures[0].detail.stock=25;
    spawnChild(w,worldRng(w),q,null,{born:2012,region:q.location});
    q.rels.find(r=>r.with===p.id).trust=90;
    const {manageEnterprise,transferOffer}=await import('game/enterprise.mjs');
    const {yearTick}=await import('game/sim.mjs');
    const [v,t]=p.ventures;
    manageEnterprise(w,p,v,'transfer',q.id,transferOffer(w,p,v,t,q.id).key);
    p.isPlayer=false;q.isPlayer=true;w.playerId=q.id;
    const {tickFamilyEvents}=await import('game/familyEvents.mjs');
    const child=w.people.get(q.children[0]);
    const peer=makePerson(w,worldRng(w),{born:2012,race:'vampire',region:child.location});
    peer.school=child.school='town_school';
    w.year++;tickFamilyEvents(w,[]);w.pending=null;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=family]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   assert 'Новое знакомство' in page.locator('[data-family-news]').inner_text()
   page.locator('#f-archive').click()
   page.locator('.kin-story summary').filter(has_text='Первый год после переезда').first.click()
   assert 'Новое знакомство' in page.locator('.kin-story').all_inner_texts().__str__()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

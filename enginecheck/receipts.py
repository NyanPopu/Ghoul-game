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
    const {hireEmployee}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    const {manageEnterprise}=await import('game/enterprise.mjs');
    const {yearTick}=await import('game/sim.mjs');
    const v=p.ventures[0];manageEnterprise(w,p,v,'contract');manageEnterprise(w,p,v,'budget',undefined,'0');
    yearTick(w);w.pending=null;
    manageEnterprise(w,p,v,'supply',undefined,'manual');manageEnterprise(w,p,v,'stock',undefined,'10');
    yearTick(w);w.pending=null;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   page.locator('.contract-archive summary').click()
   panel=page.locator('[data-contract-total]')
   assert panel.is_visible() and '10/28' in panel.inner_text()
   assert '14 → 0' in panel.inner_text() and '0 → 4' in panel.inner_text()
   assert page.locator('.contract-archive [data-audit]').count()==2
   assert panel.evaluate('el=>el.scrollWidth-el.clientWidth')<=1
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

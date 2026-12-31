from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(30000)
 for width,family in [(size,relative) for size in (320,390,1280) for relative in (False,True)]:
  page.set_viewport_size(dict(width=width,height=820))
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.evaluate("""async(family)=>{
    const {makeWorld,makePerson,worldRng,spawnChild}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {hireEmployee,manageEnterprise}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=family?spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location}):person();
    q.school=null;q.job=null;p.needs.energy=80;w.playerId=p.id;p.money=100000;q.needs.energy=23;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    const d=p.ventures[0].detail;d.supply="manual";d.staff[0].loyalty=14;d.stock=28;manageEnterprise(w,p,p.ventures[0],"contract");d.order.reserve=true;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""",family)
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   panel=page.locator('[data-procurement]')
   panel.locator('summary').first.click()
   box=panel.locator('[data-retention]')
   if i==0:
    box.locator('summary').click()
    assert box.locator('button').count()==(4 if family else 3)
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    assert 'усталости' in box.locator('[data-course]').first.inner_text()
    button=box.locator('button').filter(has_text='Семейный урок') if family else box.locator('button').nth(1)
    original=page.evaluate('localStorage.otherlife_autosave_v1')
    page.once('dialog',lambda dialog:dialog.dismiss())
    button.click()
    assert box.is_visible() and page.evaluate('localStorage.otherlife_autosave_v1')==original
    page.once('dialog',lambda dialog:dialog.accept())
    button.click()
   assert page.locator('[data-course]').count()==0
   assert page.evaluate('()=>JSON.parse(localStorage.otherlife_autosave_v1).people[1].tradeSkill.year')==2020
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if family:assert page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1).people[0].needs.energy')==65
  print(width,family,'OK',flush=True)
 assert not errors,errors
 b.close()

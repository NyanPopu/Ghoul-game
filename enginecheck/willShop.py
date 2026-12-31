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
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;p.needs.energy=80;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    const d=p.ventures[0].detail;d.supply="manual";d.stock=28;manageEnterprise(w,p,p.ventures[0],"contract");d.order.reserve=true;
    const {spawnChild}=await import("game/model.mjs");
    spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location});
    const worker=spawnChild(w,worldRng(w),p,null,{born:1999,region:p.location});
    worker.school=null;worker.job=null;worker.needs.energy=80;
    hireEmployee(w,p,p.ventures[0],worker.id,'manager');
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
    assert 'Управляющий' in choice.locator('[data-staff-exit]').inner_text()
    selected=choice.get_attribute('data-heir')
    choice.click()
   assert primary()==selected
   panel=page.locator('[data-will-shop]')
   panel.locator('summary').click()
   assert '41 → 36' in panel.locator('[data-staff-projection]').inner_text()
   assert '28 ед.' in panel.inner_text() and '№'+selected in panel.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if i:
    page.locator('[data-act=will]').click()
    page.locator('#will-clear').click()
    assert primary()==first
  tab=page.locator('.navbtn[data-tab=assets]')
  if not tab.is_visible():page.locator('#more').click()
  tab.click()
  assert page.locator('[data-family-lesson]').count()==1
  lesson=page.locator('[data-family-lesson] button')
  before=page.evaluate('localStorage.otherlife_autosave_v1')
  page.once('dialog',lambda d:d.dismiss())
  lesson.click()
  assert before==page.evaluate('localStorage.otherlife_autosave_v1')
  page.once('dialog',lambda d:d.accept())
  lesson.click()
  assert 'уже провели' in page.locator('[data-family-lesson]').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.reload()
  state=page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1)')
  assert next(p for p in state['people'] if p['id']==int(selected))['tradeSkill']['level']==1
  assert next(p for p in state['people'] if p['id']==state['playerId'])['needs']['energy']==65
  assert any(e['title']=='Семейное наставничество' for e in state['history'])
  page.locator('#m-continue').click()
  if width==390:
   summary=page.locator('.navbtn[data-tab=summary]')
   if not summary.is_visible():page.locator('#more').click()
   summary.click()
   with page.expect_download() as downloaded:page.locator('#sum-download').click()
   data=downloaded.value.path().read_bytes()
   fresh=b.new_context(viewport=dict(width=390,height=844))
   other=fresh.new_page()
   other.on('pageerror',lambda e: errors.append(str(e)))
   other.set_default_timeout(10000)
   other.goto(page.url)
   assert other.evaluate('localStorage.length')==0
   other.locator('#m-settings').click()
   other.locator('#s-open').set_input_files(dict(name='lesson.json',mimeType='application/json',buffer=data))
   other.locator('#g-year').wait_for()
   family=other.locator('.navbtn[data-tab=family]')
   if not family.is_visible():other.locator('#more').click()
   family.click()
   other.locator('[data-person="'+selected+'"]').first.click()
   other.locator('[data-switch]').click()
   def read():return other.evaluate('JSON.parse(localStorage.otherlife_autosave_v1)')
   for _ in range(2):
    other.reload()
    other.locator('#m-continue').click()
    snap=read()
    assert snap['year']==state['year'] and snap['nextId']==state['nextId']
    assert snap['playerId']==int(selected) and snap['history']==state['history']
   other.locator('#g-year').click()
   other.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
   final=read()
   assert final['history'][:len(state['history'])]==state['history']
   assert [e['lesson']['phase'] for e in final['history'] if 'lesson' in e]==['lesson','team']
   other.reload()
   assert read()['history']==final['history'] and read()['people']==final['people']
   fresh.close()
   print('JSON → ученик → две загрузки → один итог OK',flush=True)
  page.locator('#g-year').click()
  page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
  page.reload()
  updated=page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1)')
  reports=[e for e in updated['history'] if e['title']=='Год после семейного урока']
  assert len(reports)==1 and reports[0]['people']==[state['playerId'],int(selected)]
  page.locator('#m-continue').click()
  if page.locator("#modal.show [data-opt]:enabled").count():
   page.locator("#modal.show [data-opt]:enabled").first.click()
   page.locator("#modal.show [data-close]").click()
  if not tab.is_visible():page.locator('#more').click()
  tab.click()
  history=page.locator('[data-shop-lessons]')
  before=page.evaluate('localStorage.otherlife_autosave_v1')
  history.locator('summary').click()
  assert history.locator('[data-lesson-row]').count()==1
  assert '№'+selected in history.inner_text() and '2021' in history.inner_text()
  assert page.evaluate('localStorage.otherlife_autosave_v1')==before
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  family=page.locator('.navbtn[data-tab=family]')
  if not family.is_visible():page.locator('#more').click()
  family.click()
  page.locator('#f-archive').click()
  box=page.locator('[data-family-lessons]')
  before=page.evaluate('localStorage.otherlife_autosave_v1')
  box.locator('summary').first.click()
  box.locator('[data-lesson-who]').select_option(selected)
  box.locator('[data-lesson-phase]').select_option(index=1)
  box.locator('[data-shop-lessons] summary').click()
  assert box.locator('[data-lesson-row]:visible').count()==1
  box.locator('[data-reset-lessons]').click()
  assert not box.locator('[data-lesson-who]').input_value()
  assert not box.locator('[data-lesson-phase]').input_value()
  assert page.evaluate('localStorage.otherlife_autosave_v1')==before
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.evaluate("""async()=>{
    const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {hireEmployee,manageEnterprise,familyLesson}=await import('game/enterprise.mjs');
    const {killPerson}=await import('game/sim.mjs');
    const {switchHero}=await import('game/family.mjs');
    const {tickFamilyEvents}=await import('game/familyEvents.mjs');
    const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
    const p=makePerson(w,rng,{race:'witch',born:1940,region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=100000;
    const h=spawnChild(w,rng,p,null,{born:1965,region:p.location});
    const child=spawnChild(w,rng,h,null,{born:1990,region:p.location});
    for(const q of [p,h,child]){q.job=null;q.school=null;q.needs.energy=80;}
    w.wills[p.id]=h.id;business(w,p,'open');const v=p.ventures[0];
    hireEmployee(w,p,v,h.id);manageEnterprise(w,p,v,'familyLesson',h.id,familyLesson(w,p,v,h.id).key);
    killPerson(w,rng,p,'Проверка');switchHero(w,h.id);
    w.year++;tickFamilyEvents(w,[]);hireEmployee(w,h,v,child.id);
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  page.reload()
  page.locator('#m-continue').click()
  if not tab.is_visible():page.locator('#more').click()
  tab.click()
  page.once('dialog',lambda d:d.accept())
  page.locator('[data-family-lesson] button').click()
  history.locator('summary').click()
  assert history.locator('[data-craft-relay]').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.reload()
  assert page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1).achievements.craft_relay')==1
  print(width,'OK' ,flush=True)
 assert not errors,errors
 b.close()

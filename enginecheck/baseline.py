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
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   panel=page.locator('[data-procurement]')
   panel.locator('summary').first.click()
   button=panel.locator('[data-enterprise*=":baseline:"]')
   if not i:
    page.once('dialog',lambda dialog:dialog.dismiss())
    button.click()
    assert button.is_visible()
    page.once('dialog',lambda dialog:dialog.accept())
    button.click()
   assert button.count()==0
   assert page.locator('[data-baseline]').inner_text().count('ожидается')==2
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

# A real file crosses two isolated browser profiles after the first delivery.
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 url=Path('Ghoul-game.html').resolve().as_uri()
 source=b.new_context(accept_downloads=True)
 page=source.new_page()
 page.goto(Path(os.environ["HEIR_SOURCE"]).resolve().as_uri() if os.getenv("HEIR_SOURCE") else url)
 page.evaluate("""async(withStaff)=>{
  const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
  const {business}=await import('game/markets.mjs');
  const {yearTick,killPerson}=await import('game/sim.mjs');
  const {switchHero}=await import('game/family.mjs');
  const {serializeWorld}=await import('game/save.mjs');
  const {procurement,manageEnterprise,wholesale}=await import('game/enterprise.mjs');
  const w=makeWorld(651);w.year=2020;
  const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
  w.playerId=p.id;p.money=100000;
  const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
  business(w,p,'open');const v=p.ventures[0],d=v.detail;
  manageEnterprise(w,p,v,'contract');d.supply='manual';d.stock=0;d.order.reserve=true;
  manageEnterprise(w,p,v,'wholesale',undefined,wholesale(w,p,v).key);
  manageEnterprise(w,p,v,'baseline',d.order.id,procurement(w,p,v).find(x=>x.current).key);
  yearTick(w);w.pending=null;
  if(withStaff){
   const {hireEmployee}=await import('game/enterprise.mjs');
   heir.job=null;heir.school=null;heir.location=v.region;
   const worker=makePerson(w,rng,{born:1980,race:'witch',region:v.region});
   hireEmployee(w,p,v,heir.id,'manager');hireEmployee(w,p,v,worker.id,'sales');
   if(d.staff.length!==2)throw Error('Нет сотрудников');
  }
  killPerson(w,worldRng(w),p,'Проверка');
  if(!switchHero(w,heir.id))throw Error('Не удалось продолжить за наследника');
  localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
 }""",bool(os.getenv("HEIR_TEAM")))
 page.reload()
 page.locator('#m-continue').click()
 tab=page.locator('.navbtn[data-tab=summary]')
 if not tab.is_visible():page.locator('#more').click()
 tab.click()
 with page.expect_download() as download:page.locator('#sum-download').click()
 raw=download.value.path().read_bytes()
 source.close()
 old=json.loads(raw)
 def player(w):return next(p for p in w['people'] if p['id']==w['playerId'])
 def shop(w):return player(w)['ventures'][0]['detail']
 d=shop(old);o=d['order']
 assert old['year']==2021 and len(o['receipts'])==1 and len(o['baseline'])==2 and d['stock']==14
 fresh=b.new_context(viewport=dict(width=390,height=844))
 page=fresh.new_page()
 page.goto(url)
 assert page.evaluate('localStorage.length')==0
 page.locator('#m-settings').click()
 page.locator('#s-open').set_input_files(dict(name='heir.json',mimeType='application/json',buffer=raw))
 page.locator('#g-year').wait_for(timeout=5000)
 def saved():return page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1)')
 restored=saved()
 if os.getenv('HEIR_TEAM'):
  h=shop(restored)['handovers'][0]
  assert len(d['staff'])==1 and d['staff'][0]['personId']!=old['playerId']
  assert ('team' in h)==(os.environ['HEIR_TEAM']!='legacy')
  assert ('formerRole' in h)==(os.environ['HEIR_TEAM']=='role')
  if 'team' in h:assert h['team']==[dict(personId=d['staff'][0]['personId'],role='sales')]
  if 'formerRole' in h:assert h['formerRole']=='manager'
 assert restored['year']==old['year'] and restored['nextId']==old['nextId'] and shop(restored)==d
 page.locator('#g-year').click()
 page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2022',timeout=5000)
 after=saved();a=shop(after);done=a['completed']
 assert a["handovers"]==d["handovers"] and d["handovers"][0]["units"]==14 and d["handovers"][0]["stock"]==14
 assert after['year']==2022 and old['playerId']==after['playerId']
 assert player(old)['parents']==player(after)['parents'] and a['owners']==d['owners']
 assert (d['id'],o['id'])==(a['id'],done['id'])
 ids=[p['id'] for p in after['people']]+[a['id'],done['id']]
 assert len(ids)==len(set(ids)) and max(ids)<after['nextId']
 assert o["invoices"]==done["invoices"] and len(o["invoices"])==1 and o["invoices"][0]["payer"]==d["owners"][0]
 assert done['baseline']==o['baseline'] and done['receipts'][:1]==o['receipts'] and done['deliveries'][:1]==o['deliveries']
 assert len(done['receipts'])==len(done['deliveries'])==2 and not a.get('order')
 assert a['stock']==0 and a['last']['contracted']==14 and a['last']['supplies']==0
 assert player(after)['annualFinance']['business']==a['last']['ownerDelta']==a['last']['profit']
 assert len([e for e in a['history'] if 'поставка 2/2' in e['text']])==1
 page.reload();page.locator('#m-continue').click()
 assert shop(saved())==a and player(saved())['money']==player(after)['money']
 print('Наследник · скачивание, чистый профиль, импорт, год, ID, архив и однократное исполнение OK')
 b.close()

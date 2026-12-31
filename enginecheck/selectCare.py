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
    purchaseAsset(w,p,'v_modern_bike');manageAsset(w,p,p.assetRecords[1].id+':care');
    yearTick(w);w.pending=null;killPerson(w,worldRng(w),p,"Проверка");if(!switchHero(w,h.id))throw Error("Нет наследника");
    if(innerWidth===1280){
      const {buyCompanion}=await import('game/companions.mjs');
      h.money=5000;buyCompanion(w,h,'cat');h.companions[0].name='Мята';
    }
    h.money=180;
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
    boxes=plan.locator('input')
    assert boxes.count()==2
    button=plan.locator('[data-resume-care]')
    def owner():
     return page.evaluate('''()=>{const w=JSON.parse(localStorage.otherlife_autosave_v1);return w.people.find(p=>p.id===w.playerId)}''')
    warning=plan.locator('[data-care-warning]')
    assert '60' in warning.inner_text() and 'мотоцикл' in warning.inner_text()
    if width==1280:
     assert 'Мята' in warning.inner_text() and '68' in plan.locator('[data-care-food]').inner_text()
    snapshot=owner()
    plan.locator('[data-fit-care]').click()
    assert boxes.first.is_checked()==(width!=1280) and boxes.last.is_checked()==(width==1280) and warning.count()==0
    assert owner()==snapshot
    plan.locator('[data-undo-care]').click()
    assert boxes.last.is_checked() and warning.count()==1 and owner()==snapshot
    original=button.inner_text()
    boxes.first.uncheck()
    assert warning.count()==0 and owner()['money']==180
    assert button.inner_text()!=original
    boxes.last.uncheck()
    assert button.is_disabled()
    boxes.last.check()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.once('dialog',lambda dialog:dialog.dismiss())
    button.click()
    assert plan.is_visible() and owner()['money']==180
    page.once('dialog',lambda dialog:dialog.accept())
    button.click()
   assert plan.count()==1
   assert plan.locator('input').count()==1
   assert page.locator('.asset-card').filter(has_text='Отключить уход').count()==1

   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  assert owner()['money']==180
  assert 'Действующий уход' in plan.locator('[data-care-warning]').text_content()
  plan.locator('summary').click()
  plan.locator('[data-fit-care]').click()
  assert button.is_disabled() and owner()['money']==180
  plan.locator('[data-undo-care]').click()
  assert warning.count()==1
  old=owner()['assetRecords']
  page.locator('#g-year').click()
  page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2022')
  current=owner()['assetRecords']
  assert [(a['id'],a['owners']) for a in old]==[(a['id'],a['owners']) for a in current]
  bike=next(a['id'] for a in old if a['catalogId']=='v_modern_bike')
  assert {a['id']:a['care']['last'] for a in current if 'care' in a}=={bike:dict(year=2022,paid=72)}
  assert owner()['annualFinance']['upkeep']==-72
  if width==1280:assert owner()['annualFinance']['pets']==-80
  balance=owner()['money']
  page.reload()
  assert owner()['assetRecords']==current and owner()['money']==balance
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

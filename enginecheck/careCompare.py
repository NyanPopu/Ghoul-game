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
    const {purchaseAsset,manageAsset}=await import('game/assets.mjs');
    const w=makeWorld(29);w.year=2020;
    const p=makePerson(w,worldRng(w),{born:1980,race:'witch',region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=100000;
    purchaseAsset(w,p,'n_house');manageAsset(w,p,p.assetRecords[0].id+':care');
    p.location='oldtown';
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  page.reload()
  page.locator('#m-continue').click()
  tab=page.locator('.navbtn[data-tab=assets]')
  if not tab.is_visible():page.locator('#more').click()
  tab.click()
  assert 'Чистый доход' in page.locator('[data-property-portfolio]').inner_text()
  panel=page.locator('[data-property-forecast]')
  panel.locator('summary').click()
  assert 'доплата за другой регион' in panel.inner_text()
  assert '99.85%' in panel.inner_text()
  assert 'Если отключить уход' in panel.locator('[data-care-alternative]').inner_text()
  assert '99.45%' in panel.locator('[data-care-alternative]').inner_text()
  page.locator('.asset-card').get_by_role('button',name='Отключить уход').click()
  panel.locator('summary').click()
  assert 'Если подключить уход' in panel.locator('[data-care-alternative]').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

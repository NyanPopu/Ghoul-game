from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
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
    const w=makeWorld(29);w.year=2020;
    const p=makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer:true});
    w.playerId=p.id;p.money=1000;
    p.mind={kind:'bipolar',phase:'low',since:2019,severity:88,years:0,streak:0,crisis:true};
    p.medicine={cases:[{id:'hiv',since:2019,burden:12}]};
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   if not i: page.locator('[data-medical=urgent]').click()
   tab=page.locator('.navbtn[data-tab=activities]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    assert 'ВИЧ' not in page.locator('#medicine').inner_text()
    for act in ['visit','care','support','med-screen','med-treat-hiv','med-prevent']:
     page.locator('[data-medical='+act+']').click()
   assert 'Биполярное' in page.locator('#mind').inner_text()
   assert 'ВИЧ' in page.locator('#medicine').inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   assert page.evaluate("""()=>{let w=JSON.parse(localStorage.otherlife_autosave_v1),p=w.people.find(x=>x.id===w.playerId);return !p.mind.crisis&&p.money===430&&p.mind.years===1&&p.medicine.cases[0].treated===2020}""")
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

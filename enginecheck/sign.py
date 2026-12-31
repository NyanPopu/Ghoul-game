from playwright.sync_api import sync_playwright
from agenda import go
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
    p.needs.energy=80;buyCompanion(w,p,'dog');
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")

  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=family]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    page.locator('[data-sign] > summary').click(timeout=4000)
    page.locator('[data-sign] details summary').first.click()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.locator('[data-sign-act=study]').first.click()
   go(page,'Знак на пороге','[data-sign-done]')
   assert '2021' in page.locator('[data-sign-done]').inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.locator('#g-year').click()
  page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021',timeout=6000)
  assert page.evaluate("""()=>{let w=JSON.parse(localStorage.otherlife_autosave_v1);return !!w.people.find(x=>x.id===w.playerId).threshold.result&&w.history.filter(e=>e.title==='Знак на пороге').length===2}""")
  page.evaluate("""async()=>{
    const {makeWorld,makePerson,worldRng,spawnChild,addRel}=await import('game/model.mjs');
    const {killPerson}=await import('game/sim.mjs');
    const {switchHero}=await import('game/family.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {nature}=await import('game/lineage.mjs');
    const {answerSign,tickSigns}=await import('game/thresholdStory.mjs');
    const w=makeWorld(74);w.year=2020;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:1970,region:'northwood',isPlayer:true});
    w.playerId=p.id;
    const q=spawnChild(w,rng,p,null,{born:1990,forceRace:'human',region:p.location});
    addRel(p,q,w.year,{trust:80});addRel(q,p,w.year,{trust:80});q.traits=['curious'];
    p.needs.energy=80;answerSign(w,p,q.id,'study');w.year++;tickSigns(w);
    Object.assign(nature(p),{ending:1,path:1,pathYear:2016});
    killPerson(w,rng,p,'Проверка');switchHero(w,q.id);
    q.stats.intelligence=40;
    w.pending={id:'sealed_letter',title:'Письмо',text:'Старое скрытое имя',options:[]};
    localStorage.otherlife_autosave_v1=serializeWorld(w);
  }""")
  page.reload()
  page.locator('#m-continue').click()
  option=page.locator('[data-opt="2"]')
  option.wait_for(timeout=5000)
  assert 'Старое скрытое имя' not in page.locator('.modalcard.event').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  option.click()
  page.reload()
  page.locator('#m-continue').click()
  assert page.evaluate("""()=>{const w=JSON.parse(localStorage.otherlife_autosave_v1),p=w.people.find(x=>x.id===w.playerId);return !w.pending&&p.stats.intelligence===46&&!p.nature.bequest.length}""")
  print(width,'OK',flush=True)
 source=b.new_context()
 old=source.new_page()
 old.goto(Path(os.getenv('SIGN_SOURCE','Ghoul-game.html')).resolve().as_uri())
 raw=old.evaluate("""async()=>{
  const {makeWorld,makePerson,spawnChild,worldRng,addRel}=await import('game/model.mjs');
  const {serializeWorld}=await import('game/save.mjs');
  const {answerSign,tickSigns}=await import('game/thresholdStory.mjs');
  const w=makeWorld(74);w.year=2020;
  const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
  w.playerId=p.id;
  const q=spawnChild(w,rng,p,null,{born:1990,forceRace:'dragon',region:p.location});
  q.traits=['loyal'];addRel(q,p,w.year,{trust:100});addRel(p,q,w.year,{trust:60});
  p.needs.energy=80;answerSign(w,p,q.id,'study');w.year++;tickSigns(w);
  return serializeWorld(w);
 }""")
 source.close()
 for width in [320,1280]:
  fresh=b.new_context(viewport=dict(width=width,height=820))
  page=fresh.new_page()
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_default_timeout(6000)
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  assert page.evaluate('localStorage.length')==0
  page.locator('#m-settings').click()
  page.locator('#s-open').set_input_files(dict(name='story.json',mimeType='application/json',buffer=raw.encode()))
  page.locator('#g-year').click()
  page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2022')
  page.reload()
  page.locator('#m-continue').click()
  if page.locator('[data-opt]').count():
   page.locator('[data-opt]:enabled').first.click()
   page.locator('[data-close]').first.click()
  for i in range(2):
   tab=page.locator('.navbtn[data-tab=family]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    go(page,'Знак на пороге','[data-sign-done]')
    talk=page.locator('[data-private-talk]')
    assert 'Дракон' not in talk.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.locator('[data-talk-kin=listen]').click()
    page.reload()
    page.locator('#m-continue').click()
   else:
    panel=page.locator('[data-sign-done]')
    panel.locator('summary').click()
    assert 'Дракон' in panel.inner_text()
    assert not page.locator('[data-talk-kin]').count()
  fresh.close()
  print(width,'Чистый импорт → приглашение → раскрытие → сохранение OK',flush=True)
 assert not errors,errors
 b.close()

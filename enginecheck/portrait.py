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
  page.set_default_timeout(5000)
  page.evaluate("localStorage.clear()")
  page.locator('#m-new').click()
  page.locator('[data-mode=manual]').click()
  page.locator('[data-face=style]').select_option('3')
  page.locator('[data-face=height]').fill('191')
  page.locator('[data-face=weight]').fill('90')
  page.locator('[data-face=muscle]').fill('86')
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  if width==390: page.locator('.face-editor').screenshot(path='/tmp/editor.png')
  page.locator('#c-start').click()
  assert page.locator('#g-avatar svg').count()==1
  assert page.evaluate("JSON.parse(localStorage.otherlife_autosave_v1).people.find(p=>p.isPlayer).face.height")==191
  page.evaluate("""async()=>{
    const {makeWorld,makePerson,worldRng,addRel}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const w=makeWorld(74);w.year=2020;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'human',gender:'m',born:1990,region:'northwood',isPlayer:true});
    const q=makePerson(w,rng,{race:'vampire',gender:'f',born:1991,region:'northwood'});
    p.orientation=q.orientation='hetero';w.playerId=p.id;
    addRel(p,q,w.year,{trust:70,affection:80});addRel(q,p,w.year,{trust:70,affection:80});
    localStorage.otherlife_autosave_v1=serializeWorld(w);
  }""")
  def contacts():
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('[data-tab=relations]').first
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   page.locator('.cardrow[data-person]').first.click()
  contacts()
  assert 'Природа неизвестна' in page.locator('.person .phead').inner_text()
  assert 'Вампир' not in page.locator('.modalcard.person').inner_text()
  page.locator('[data-talk=secret]').click()
  contacts()
  assert 'Вампир' in page.locator('.person .phead').inner_text()
  page.locator('[data-talk=confess]').click()
  assert page.evaluate("JSON.parse(localStorage.otherlife_autosave_v1).people.every(p=>p.rels[0].type==='lover')")
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()

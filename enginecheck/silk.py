"""Старая арахна и новые потомки в чистом профиле."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
from vampire import load,read,overflow,errors,activities
from witchBook import person,export

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(51);w.year=2020;
      const p=makePerson(w,worldRng(w),{isPlayer:true,born:1900,race:'arachne',region:'oldtown'});
      w.playerId=p.id;p.name='ТайнаПрошлого';
      return serializeWorld(w);
    }""")
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        activities(page);label=page.locator('.silk-pattern b').inner_text()
        page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {spawnChild,worldRng}=await import('game/model.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          const r=worldRng(w),q=spawnChild(w,r,p,null,{born:1970,forceRace:'human'});
          const a=spawnChild(w,r,q,null,{born:1990,forceRace:'arachne'});
          a.gauges.web=60;a.nature.ward=2028;
          if(!switchHero(w,q.id))throw Error('Смена героя');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""")
        page.reload();page.locator('#m-continue').click()
        activities(page);assert not page.locator('.silk-pattern').count()
        page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1);
          if(!switchHero(w,w.people.get(w.playerId).children[0]))throw Error('Смена героя');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""")
        page.reload();page.locator('#m-continue').click()
        activities(page);overflow(page)
        assert page.locator('.silk-pattern b').inner_text()==label
        assert 'ТайнаПрошлого' not in page.locator('.silk-pattern').inner_text()
        page.locator('[data-ability=buildWeb]').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            activities(page);page.locator('[data-ability=buildWeb]').click()
            w=read(page);p=person(w,w['playerId'])
            assert p['gauges']['web']==40 and p['nature']['ward']==2028
            assert p['nature']['silk']['from']==p['parents'][0]
            assert w['year']==2020 and w['nextId']==saved['nextId'] and w['history']==saved['history']
            overflow(page)
        print(width,'скрытая нить, три поколения, защита и загрузка OK',flush=True)
        page.context.close()
    b.close();assert not errors,errors

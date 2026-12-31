"""Часы из старого мира, три годовых замера, смена героя и защита в год портрета."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import export,person
from agenda import go

def advance(page):
    n=read(page)['year']
    page.locator('#g-year').click()
    page.wait_for_function('n=>JSON.parse(localStorage.otherlife_autosave_v1).year===n+1',arg=n)
    finish(page)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(72);w.year=1996;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1940,race:'vampire',region:'oldtown'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1961,forceRace:'human'});
      p.money=q.money=20000;p.needs.energy=100;p.gauges.blood=60;p.gauges.thirst=1;
      p.stats.suspicion=3;p.stats.health=q.stats.health=100;
      return serializeWorld(w);
    }""")
    old.close()
    first=json.loads(raw);owner=first['playerId'];child=person(first,owner)['children'][0]
    def dial(w):return person(w,owner)['nature']['dial']
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);page.locator('#sundial summary').click()
        overflow(page)
        if os.getenv('SHOT'):page.locator('#sundial').screenshot(path=f'/tmp/dial{width}.png')
        page.locator('[data-dial=thirst]').click()
        paid=read(page)
        assert person(paid,owner)['gauges']['blood']==45 and person(paid,owner)['needs']['energy']==92
        assert not page.locator('[data-dial]').count()
        for i in range(3):
            go(page,'Солнечные часы','#sundial')
            advance(page)
            assert len(dial(read(page))['readings'])==i+1
        go(page,'Солнечные часы','#sundial')
        page.locator('[data-dial=portrait]').click()
        assert len(dial(read(page))['align'])==2
        if width!=390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
            page.reload();page.locator('#m-continue').click()
            activities(page);assert not page.locator('#sundial').count()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            assert read(page)['year']==1999 and saved['history']==read(page)['history']
            assert saved['nextId']==read(page)['nextId'] and dial(saved)==dial(read(page))
        advance(page)
        done=read(page)
        assert done['year']==2000 and dial(done)['uses']==[dict(year=2000,mode='portrait')]
        assert done['history'][:len(saved['history'])]==saved['history']
        assert person(done,child)['parents']==[owner]
        assert len({p['id'] for p in done['people']})==len(done['people'])
        page.reload();page.locator('#m-continue').click()
        assert dial(read(page))==dial(done)
        page.context.close()
        print(width,'три замера, 1999–2000, чистый импорт и одна тень OK',flush=True)
    b.close()
    assert not errors,errors

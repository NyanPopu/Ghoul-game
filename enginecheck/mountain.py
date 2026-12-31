"""Два поколения, разные стихии, история поселения и годовые эффекты в Chromium."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish
from witchBook import export,person

bell=bool(os.getenv('BELL'))
def world(page):
    tab=page.locator('.navbtn[data-tab=world]')
    if not tab.is_visible():page.locator('#more').click()
    tab.click()
    overflow(page)
def place(w):return next(r for r in w['regions'] if r['id']=='oldtown')
def chapter(w):return place(w)['mountain']
def openstory(page):
    activities(page)
    if not page.locator('#mountain').evaluate('e=>e.open'):page.locator('#mountain > summary').click()
    overflow(page)
def advance(page,year):
    page.locator('#g-year').click()
    page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year',arg=year)
    finish(page)
    assert read(page)['year']==year

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async bell=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {grantAsset,tickAssets}=await import('game/assets.mjs');
      const {startLairProject}=await import('game/dragonLair.mjs');
      const w=makeWorld(51);w.year=2018;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1900,race:'dragon',region:'oldtown'});
      w.playerId=p.id;p.nature.element='Земля + Свет';p.rank=2;p.stats.suspicion=30;p.name='Староеимя';
      const child=spawnChild(w,r,p,null,{born:1970,forceRace:'dragon'});
      child.rank=2;child.nature.element='Лёд + Вода';child.gauges.dragonEnergy=100;child.money=50000;
      p.nature.hoard=6000;p.gauges.dragonEnergy=100;
      const a=grantAsset(w,p,'hoard');startLairProject(w,p,a.id);
      w.year++;tickAssets(w,p);w.year++;tickAssets(w,p);
      w.wills[p.id]=child.id;
      if(bell){
        const {addRel,getRel}=await import('game/model.mjs');
        const q=makePerson(w,r,{born:1999,race:'human',region:'oldtown'});
        q.traits=['loyal'];q.name='Гость';
        for(const who of [q,child]){
          addRel(p,who,w.year,{});addRel(who,p,w.year,{});
          getRel(p,who.id).trust=55;getRel(who,p.id).trust=90;
        }
        p.needs.energy=80;
      }
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""",bell)
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        openstory(page)
        initial=read(page);founder=initial['playerId'];heir=person(initial,founder)['children'][0]
        page.locator('[data-ability=breath]').click()
        assert page.locator('#mountain').evaluate('e=>e.open')
        assert page.locator('[data-carve]').count()==4
        if width==390 and os.getenv('SHOT'):page.locator('#mountain .mount-story').screenshot(path='/tmp/mountain71.png')
        overflow(page)
        page.reload();page.locator('#m-continue').click()
        openstory(page);page.locator('[data-mark="3"][data-carve=road]').click()
        first=read(page)
        assert person(first,founder)['gauges']['dragonEnergy']==person(initial,founder)['gauges']['dragonEnergy']-25
        assert person(first,founder)['stats']['suspicion']==30
        assert len(chapter(first)['steps'])==1 and chapter(first)['steps'][0]['hall']
        assert not page.locator('[data-carve]').count()
        if bell:
            keeper=heir if width!=1280 else next(x['id'] for x in first['people'] if x['name']=='Гость')
            page.locator('#keeper').select_option(str(keeper))
            page.locator('[data-invite-keeper]').click()
            assert chapter(read(page))['bell']==dict(keeper=keeper,trust=90)
            assert person(read(page),founder)['needs']['energy']==person(first,founder)['needs']['energy']-6
            assert not page.locator('[data-invite-keeper]').count()
            overflow(page)
        page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {worldRng}=await import('game/model.mjs');
          const {killPerson}=await import('game/sim.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          killPerson(w,worldRng(w),p,'Проверка');
          if(!switchHero(w,p.children[0]))throw Error('Наследование');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""")
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data)
        page.context.close()
        page=load(b,width,data)
        assert read(page)['nextId']==saved['nextId'] and read(page)['year']==2020
        assert read(page)['playerId']==heir and chapter(read(page))==chapter(saved)
        assert chapter(saved)['steps']==chapter(first)['steps']
        assert any(a['id']==chapter(first)['steps'][0]['hall'] for a in person(read(page),heir)['assetRecords'])
        openstory(page)
        assert 'Староеимя' not in page.locator('#mountain').inner_text()
        assert '2022' in page.locator('#mountain').inner_text()
        route='haven' if width!=1280 else 'road'
        for year in range(2021,2029):
            advance(page,year)
            if year==2021 and bell:
                expected='gather' if width==390 else 'watch'
                if width!=1280:
                    pending=export(page);page.context.close();page=load(b,width,pending)
                    world(page)
                    before=read(page)
                    assert 'Староеимя' not in page.locator('#bell-inbox').inner_text()
                    assert page.locator('[data-bell-answer]').count()==3
                    if width==390 and os.getenv('SHOT'):page.locator('#bell-inbox').screenshot(path='/tmp/keeper72.png')
                    assert read(page)==before
                    page.locator('[data-bell-answer='+expected+']').click()
                    assert not page.locator('[data-bell-answer]').count()
                    page.reload();page.locator('#m-continue').click()
                assert chapter(read(page))['bell']['reply']==dict(year=2021,answer=expected)
            if year in (2022,2025):
                activities(page)
                energy=person(read(page),heir)['gauges']['dragonEnergy']
                page.locator('[data-ability=breath]').click()
                key='5' if year==2022 else '1'
                action='haven' if year==2022 else route
                page.locator('[data-mark="'+key+'"][data-carve='+action+']').click()
                assert person(read(page),heir)['gauges']['dragonEnergy']==energy-25
                assert chapter(read(page))['steps'][-1]['actor']==heir
                overflow(page)
            if year>=2025:
                assert chapter(read(page))['seasons']==list(range(2026,year+1))
        openstory(page)
        end=read(page)
        assert ('Очаг под горой' if route=='haven' else 'Ворота перевала') in page.locator('#mountain').inner_text()
        assert not page.locator('[data-carve]').count()
        if bell:
            result=chapter(end)['bell']
            assert result['keeper']==keeper and result['reply']['answer']==expected
            assert result['end']['year']==2025
            if width!=1280:assert result['end']['outcome']=='rang'
            reports=[x for x in end['history'] if x['title']=='Колокол · '+place(end)['name']]
            assert len(reports)==2 and all(not x['people'] for x in reports)
            assert 'Староеимя' not in str(reports)
            print(width,'обещание',expected,result['end']['outcome'],flush=True)
        assert chapter(end)['steps'][0]==chapter(first)['steps'][0]
        assert end['history'][:len(saved['history'])]==saved['history']
        assert len({p['id'] for p in end['people']})==len(end['people'])
        page.reload();page.locator('#m-continue').click()
        assert chapter(read(page))==chapter(end) and read(page)['history']==end['history']
        page.context.close()
        print(width,route,'история двух поколений, наследование, восемь лет OK',flush=True)
    b.close()
    assert not errors,errors

"""Проверка клятвы предыдущей версии и автономного HTML. LEGACY_HTML указывает на 1.18.61."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load, read, activities, overflow, finish, errors

def tab(page,name):
    button=page.locator('.navbtn[data-tab='+name+']')
    if not button.is_visible():page.locator('#more').click()
    button.click()

def export(page):
    tab(page,'summary')
    with page.expect_download() as downloaded:
        page.locator('#sum-download').click()
    return downloaded.value.path().read_text()

def relic(w):
    matches=[a for a in w['artifacts'] if a.get('watch')]
    assert len(matches)==1
    return matches[0]

def player(w):
    return next(x for x in w['people'] if x['id']==w['playerId'])

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('LEGACY_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,addRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {changeIdentity}=await import('game/vampireIdentity.mjs');
      const {tickWitnesses}=await import('game/witness.mjs');
      const {respondHearing}=await import('game/vampireHearing.mjs');
      const w=makeWorld(74);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{race:'vampire',born:1950,region:'northwood',isPlayer:true});
      w.playerId=p.id;p.name='Старинноеимя';p.needs.energy=80;p.gauges.blood=60;
      const q=spawnChild(w,r,p,null,{born:1980,forceRace:'human',region:p.location});
      const g=spawnChild(w,r,q,null,{born:2000,forceRace:'human',region:p.location});
      w.wills[p.id]=q.id;w.wills[q.id]=g.id;
      q.traits=['loyal'];q.stats.suspicion=40;q.needs.energy=80;q.money=20000;
      addRel(q,p,w.year,{trust:90});addRel(p,q,w.year,{trust:80});
      changeIdentity(w,p,'Элиан',q.id);w.year++;tickWitnesses(w);
      const f=[...w.factions.values()].find(x=>x.key==='council');
      respondHearing(w,p,f.id,w.year,'oath');
      return serializeWorld(w);
    }""")
    # Передаём реальный экспорт прежнего интерфейса после штатного заселения и выдачи целей.
    old.evaluate("s=>localStorage.otherlife_autosave_v1=s",raw)
    old.reload();old.locator("#m-continue").click()
    raw=export(old)
    old.close()
    original=json.loads(raw)
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page)
        if os.getenv('LEGACY_HTML'):
            assert not any(a.get('watch') for a in original['artifacts'])
            page.locator('[data-watch-collect]').click()
        claimed=read(page)
        assert player(claimed)['gauges']['blood']==player(original)['gauges']['blood']
        assert claimed['history']==original['history'] and claimed['nextId']==original['nextId']
        child=player(original)['children'][0]
        page.locator('[data-protect-target]').select_option(str(child))
        overflow(page)
        if os.getenv('SHOT') and width==390:page.locator('[data-watch]').screenshot(path='/tmp/watch.png')
        page.locator('[data-protect]').click()
        used=read(page)
        assert player(used)['needs']['energy']==player(original)['needs']['energy']-8
        assert relic(used)['watch']['last']['target']==child
        assert page.locator('[data-protect]').count()==0
        assert next(x for x in used['people'] if x['id']==child)['stats']['suspicion']==28
        page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {worldRng}=await import('game/model.mjs');
          const {switchHero}=await import('game/family.mjs');
          const {killPerson}=await import('game/sim.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1);
          const p=w.people.get(w.playerId);
          killPerson(w,worldRng(w),p,'Проверка');
          if(!switchHero(w,p.children[0]))throw Error('Нет наследника');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""")
        page.reload();page.locator('#m-continue').click()
        saved=export(page)
        before=json.loads(saved)
        assert before['year']==2021 and before['playerId']==child
        assert relic(before)['ownerId']==child
        page.context.close()
        page=load(b,width,saved)
        assert read(page)['year']==2021 and read(page)['nextId']==before['nextId']
        assert relic(read(page))==relic(before)
        activities(page)
        assert page.locator('[data-protect]').count()==0
        assert '2022' in page.locator('[data-watch]').inner_text()
        tab(page,'family');page.locator('#f-archive').click()
        archive=page.locator('[data-watch-history]')
        frozen=read(page)
        archive.locator('summary').click()
        assert 'Старинноеимя' not in archive.inner_text()
        assert archive.locator('.logline').count()==2
        overflow(page)
        assert read(page)==frozen
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2022')
        finish(page)
        after=read(page)
        assert after['year']==2022 and after['playerId']==child
        assert player(after)['parents']==player(before)['parents']
        assert relic(after)['history']==relic(before)['history']
        assert relic(after)['watch']['last']==relic(used)['watch']['last']
        assert len([e for e in after['history'] if e.get('sealId')])==1
        assert [e for e in after['history'] if e.get('hearing')]==[e for e in before['history'] if e.get('hearing')]
        assert len({p['id'] for p in after['people']})==len(after['people'])
        assert sum(p['artifacts'].count(relic(after)['id']) for p in after['people'])==1
        activities(page)
        assert page.locator('[data-protect]').count()==1
        letter=page.locator('[data-echo-inbox]')
        assert 'Теперь печать у тебя' in letter.inner_text()
        assert 'Старинноеимя' not in letter.inner_text()
        overflow(page)
        if os.getenv('SHOT') and width==390:letter.screenshot(path='/tmp/echo.png')
        base=read(page)
        page.locator('[data-echo-answer=file]').click()
        assert letter.count()==0
        page.reload();page.locator('#m-continue').click()
        reply=read(page)
        assert player(reply)['rep']['politics']==min(100,player(base)['rep']['politics']+8)
        assert player(reply)['needs']['energy']==player(base)['needs']['energy']
        assert relic(reply)['watch']['echoes'][0]['reply']['receiver']==child
        assert relic(reply)['watch']['last']==relic(used)['watch']['last']
        assert len([e for e in reply['history'] if e.get('echo')])==1
        tab(page,'family');page.locator('#f-archive').click()
        archive.locator('summary').click()
        assert 'Совет заверил копию' in archive.locator('[data-echo-record]').inner_text()
        assert reply==read(page)
        print(width,'Печать, архив, экспорт наследника, чистый импорт, год, защита от дублей OK',flush=True)
        page.context.close()
    b.close()
assert not errors,errors

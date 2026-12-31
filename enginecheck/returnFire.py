"""Встреча после урока из 1.18.88. Чистый профиль и годовая выдача тайника."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,switch
from witchBook import export,person
from agenda import go
from moonCircle import advance

def history(w):return [e for e in w['history'] if e['title']=='Обратная тропа']
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {useCache}=await import('game/winterCache.mjs');
      const {askGuide,chooseTrail,tickFrost}=await import('game/frostTrail.mjs');
      const w=makeWorld(58);w.year=2020;
      const r=worldRng(w),q=makePerson(w,r,{race:'human',born:1972,region:'northwood'});
      const p=spawnChild(w,r,q,null,{born:2000,region:q.location,forceRace:'wendigo'});
      p.isPlayer=true;w.playerId=p.id;
      for(const a of [p,q]){a.needs.energy=100;a.stats.health=100;a.money=20000;}
      p.gauges.hunger=44;p.gauges.essence=50;q.traits=['loyal'];q.name='УстаревшееИмя';
      for(const [a,b] of [[p,q],[q,p]]){getRel(a,b.id).trust=75;getRel(a,b.id).grudge=0;}
      useCache(w,p,'store');askGuide(w,p,q.id);
      w.year++;tickFrost(w);useCache(w,p,'store');chooseTrail(w,p,q.id,2020,'meal');
      w.year++;tickFrost(w);useCache(w,p,'store');q.needs.hunger=85;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    first=json.loads(raw);student=first['playerId'];guide=person(first,student)['parents'][0]
    auto=switch(old,guide)
    old.close()
    def state(w):return person(w,student)['nature']
    assert state(first)['frost']['end']['kind']=='learned'
    for width in [320,390,1280]:
        npc=width==390
        page=load(b,width,auto if npc else raw)
        page.set_default_timeout(12000)
        if not npc:go(page,'Обратная тропа','#return-fire')
        advance(page)
        issued=read(page)
        go(page,'Обратная тропа','#return-fire')
        panel=page.locator('#return-fire')
        assert 'УстаревшееИмя' not in panel.inner_text()
        if os.getenv('SHOT'):panel.screenshot(path=f'/tmp/fire{width}.png')
        if not npc:
            assert len(history(issued))==0
            page.locator('[data-fire-choice=give]').click()
        overflow(page)
        sent=read(page)
        assert not page.locator('[data-fire-choice]').count()
        r=state(sent)['returnFire']['end']
        assert r['kind']=='shared' and r['auto']==npc and r['stored']==2021,r
        assert state(sent)['cacheUseYear']==2023
        assert state(sent)['winterCaches'][0]['stored']==[2022]
        assert len(history(sent))==1 and history(sent)[0]['people']==[student,guide]
        if not npc:assert person(sent,guide)['needs']['hunger']==person(issued,guide)['needs']['hunger']-11
        page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,student if npc else guide))
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2023 and saved['nextId']==w['nextId']
            assert state(w)['returnFire']==state(sent)['returnFire'] and state(w)['winterCaches']==state(sent)['winterCaches']
            go(page,'Обратная тропа','#return-fire')
            assert not page.locator('[data-fire-choice]').count()
        advance(page)
        end=read(page)
        assert history(end)==history(sent) and state(end)['cacheUseYear']==2023
        assert end['history'][:len(saved['history'])]==saved['history']
        assert person(end,student)['parents']==[guide] and state(end)['frost']['end']==state(first)['frost']['end']
        assert len({p['id'] for p in end['people']})==len(end['people'])
        selector='#lodge-'+str(student)
        go(page,'Знак у сторожки',selector)
        assert 'УстаревшееИмя' not in page.locator(selector).inner_text()
        if not npc:
            page.locator('[data-lodge-act='+('warning' if width==320 else 'lesson')+']').click()
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,student))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        sign=state(saved)['lodgeSign']
        assert sign['year']==2024 and sign['auto']==npc
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2024 and w['nextId']==saved['nextId']
            assert state(w)['lodgeSign']==sign and person(w,student)['parents']==[guide]
            go(page,'Знак у сторожки',selector)
        advance(page)
        go(page,'Знак у сторожки',selector)
        before=read(page)
        page.locator('[data-lodge-act=read]').click()
        closed=read(page)
        result=state(closed)['lodgeSign']['end']
        assert result['kind']=='read' and result['year']==2025
        def value(w):
            p=person(w,student)
            return p['stats']['selfControl'] if sign['mark']=='warning' else p['gauges']['humanityG']
        assert value(closed)==min(100,value(before)+(8 if sign['mark']=='warning' else 6))
        assert not page.locator('[data-lodge-act]').count()
        overflow(page)
        page.reload();page.locator('#m-continue').click()
        assert value(read(page))==value(closed)
        child=page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {spawnChild,worldRng,getRel}=await import('game/model.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          const k=spawnChild(w,worldRng(w),p,null,{born:2019,region:p.location,forceRace:'human'});
          Object.assign(getRel(k,p.id),{trust:65,grudge:0,fear:15});
          localStorage.otherlife_autosave_v1=serializeWorld(w);return k.id
        }""")
        page.reload();page.locator('#m-continue').click()
        cup='#cup-'+str(student)
        go(page,'Вторая кружка',cup)
        page.locator('[data-cup-action=ask][data-child="'+str(child)+'"]').click()
        if not npc:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close();page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2025 and saved['nextId']==w['nextId']
            assert state(w)['cup']==dict(child=child,year=2025)
            assert person(w,child)['parents']==[student] and person(w,student)['parents']==[guide]
            go(page,'Вторая кружка',cup)
        advance(page)
        go(page,'Вторая кружка',cup)
        if not npc:
            assert 'УстаревшееИмя' not in page.locator('#return-fire').inner_text()
            reply='stay' if width==320 else 'carve'
            page.locator('[data-cup-action='+reply+']').click()
            assert state(read(page))['cup']['end']['kind']==reply
        overflow(page)
        outcome=state(read(page))['cup']
        assert outcome['end']['year']==2026 and outcome['end']['auto']==npc
        page.reload();page.locator('#m-continue').click()
        advance(page)
        later=read(page)
        assert state(later)['cup']==outcome and sum(e['title']=='Вторая кружка' for e in later['history'])==2
        assert later['history'][:len(saved['history'])]==saved['history']
        assert len(set(x['id'] for x in later['people']))==len(later['people'])
        assert state(later)['lodgeSign']==state(closed)['lodgeSign']
        assert history(later)==history(sent) and state(later)['cacheUseYear']==2023
        assert sum(e.get('frost',{}).get('step')=='sign-read' for e in later['history'])==1
        page.context.close()
        print(width,'NPC' if npc else 'лично','урок, чистый импорт, одна трапеза, два входа OK',flush=True)
    b.close()
    assert not errors,errors

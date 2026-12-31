"""Испытание из прежней сборки, скрытый дар и одна общая пара перьев."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import export,person
from agenda import go

def advance(page):
    year=read(page)['year']
    page.locator('#g-year').click()
    page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year+1',arg=year)
    finish(page)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {takeFallenTrial}=await import('game/fallenTrial.mjs');
      const {relocateWithWarning}=await import('game/bansheeWarning.mjs');
      const {ritual}=await import('game/natureView.mjs');
      const w=makeWorld(29);w.year=1820;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1780,race:'fallen',region:'evermore'});
      w.playerId=p.id;
      const c=spawnChild(w,r,p,null,{born:1807,region:'forgotten',forceRace:'human'});
      c.money=320;c.stats.health=p.stats.health=100;p.money=1000;p.needs.energy=98;
      p.gauges.holy=40;p.gauges.dark=56;
      takeFallenTrial(w,p,'light');
      w.year++;relocateWithWarning(p,'forgotten');ritual(w,p,'0');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);founder=first['playerId'];heir=person(first,founder)['children'][0]
    trial=person(first,founder)['nature']['fallenTrial']
    assert trial==dict(year=1820,side='light')
    def item(w):return person(w,founder)['nature']['wings']
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);page.locator('#fallen-trials > summary').click()
        page.locator('[data-fallen-trial=dark]').click()
        assert item(read(page))['trials']==[trial,dict(year=1821,side='dark')]
        assert person(read(page),founder)['money']==person(first,founder)['money']
        for k in range(1,4):
            advance(page)
            assert item(read(page))['streak']==k,(item(read(page)),person(read(page),founder)['gauges'])
            if k<3:go(page,'Парные перья','.wings')
            else:activities(page)
            overflow(page)
        if os.getenv('SHOT'):page.locator('.wings').screenshot(path=f'/tmp/wings{width}.png')
        page.locator('[data-wings=share]').click()
        assert item(read(page))['keeper']==dict(year=1824,person=heir)
        page.locator('[data-wings=evermore]').click()
        w=read(page)
        assert len(item(w)['flights'])==1 and person(w,founder)['location']=='evermore'
        page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,heir))
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==heir and w['year']==1824 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and item(w)==item(saved)
            activities(page);overflow(page)
            assert not page.locator('[data-wings]').count()
        advance(page)
        activities(page)
        start=person(read(page),heir)
        page.locator('[data-wings=evermore]').click()
        end=read(page);who=person(end,heir)
        assert who['money']==start['money'] and who['needs']['energy']==start['needs']['energy']-8
        assert who['location']=='evermore' and 'evermore' in who['visited']
        assert [f['by'] for f in item(end)['flights']]==[founder,heir]
        assert item(end)['trials'][0]==trial
        assert len([e for e in end['history'] if e['title']=='Парные перья'])==1
        assert not page.locator('[data-wings=evermore],[data-wings=forgotten]').count()
        page.reload();page.locator('#m-continue').click()
        assert item(read(page))==item(end)
        page.evaluate("""async ([p,q,width])=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {getRel}=await import('game/model.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1);
          const r=getRel(w.people.get(p),q);
          r.trust=90;r.grudge=width===390?88:0;
          w.people.get(q).needs.energy=50;
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""",[founder,heir,width])
        page.reload();page.locator('#m-continue').click();activities(page)
        side='shade' if width==1280 else 'sun'
        page.locator('[data-wings='+side+']').click()
        active=read(page)
        assert person(active,heir)['needs']['energy']==44
        assert item(active)['flame']==dict(year=1825,site='evermore',side=side)
        page.evaluate('d=>localStorage.otherlife_autosave_v1=d',switch(page,founder))
        page.reload();page.locator('#m-continue').click()
        raw2=export(page);saved2=json.loads(raw2);page.context.close()
        page=load(b,width,raw2)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved2['history'] and w['nextId']==saved2['nextId'] and w['year']==1825
            assert item(w)==item(active) and founder in person(w,heir)['parents']
        advance(page);go(page,'Два огня','.wings')
        assert item(read(page))['flame']['answer']==('refused' if width==390 else 'together')
        advance(page);final=read(page)
        assert 'result' in item(final)['flame']
        assert item(final)['flights']==item(end)['flights']
        def fires(w):return [e for e in w['history'] if e['title']=='Два огня']
        assert len(fires(final))==3
        page.reload();page.locator('#m-continue').click();advance(page)
        assert fires(read(page))==fires(final) and item(read(page))==item(final)
        print(width,side,'два огня, прежние перелёты, перенос и один итог OK',flush=True)
        page.context.close()
        print(width,'прежнее испытание, равновесие, два героя и два перелёта OK',flush=True)
    b.close()
    assert not errors,errors

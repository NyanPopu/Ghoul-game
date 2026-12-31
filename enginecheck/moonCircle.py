"""Старый патруль, решение после смены героя, действие на следующем совете."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import export,person
from agenda import go

def group(w):return next(f for f in w['factions'] if f['key']=='pack')
def entry(w):return group(w)['circles'][-1]
def history(w):return [e for e in w['history'] if 'circle' in e]
def advance(page):
    n=read(page)['year']
    page.locator('#g-year').click()
    page.wait_for_function('n=>JSON.parse(localStorage.otherlife_autosave_v1).year===n+1',arg=n)
    finish(page)

def oldsave(b,wolf=False):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=page.evaluate("""async wolf=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {join}=await import('game/territories.mjs');
      const {patrolRegion}=await import('game/wolfPatrol.mjs');
      const w=makeWorld(29);w.year=1820;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1770,race:'werewolf',region:'oldtown'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1798,forceRace:'werewolf'});
      const chief=wolf?spawnChild(w,r,p,null,{born:1796,forceRace:'werewolf',region:p.location}):makePerson(w,r,{born:1780,race:'human',region:'oldtown'});
      const f=[...w.factions.values()].find(x=>x.key==='pack');
      join(w,chief,f);join(w,p,f);
      p.factionRank=2;chief.stats.strength=55;chief.stats.influence=45;
      for(const a of [chief,p,q]){a.needs.energy=100;a.stats.health=100;a.money=20000;}
      for(const a of [p,q]){a.gauges.control=80;a.gauges.pack=66;a.gauges.moon=60;}
      getRel(p,q.id).trust=getRel(q,p.id).trust=55;
      getRel(p,q.id).confided=getRel(q,p.id).confided=true;
      if(wolf){
        Object.assign(chief.gauges,{control:95,pack:95});
        for(const rel of [getRel(chief,p.id),getRel(p,chief.id)])Object.assign(rel,{trust:85,grudge:22,confided:true});
        p.gauges.pack=92;
      }
      patrolRegion(w,p,q.id,6);
      return serializeWorld(w);
    }""",wolf)
    page.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=oldsave(b);first=json.loads(raw);owner=first['playerId'];peer=person(first,owner)['children'][0]
    for width in [320,390,1280]:
        raw=oldsave(b,width!=1280);first=json.loads(raw)
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);page.locator('#moon-circle summary').click()
        overflow(page)
        if os.getenv('SHOT'):page.locator('#moon-circle').screenshot(path=f'/tmp/circle{width}.png')
        page.locator('[data-circle=voice]').click()
        paid=read(page)
        assert person(paid,owner)['gauges']['moon']==35 and len(history(paid))==1
        assert not page.locator('[data-circle]').count()
        if width!=390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,peer))
            page.reload();page.locator('#m-continue').click()
            go(page,'Круг большой луны','#moon-circle')
            page.locator('[data-circle=yes]' if width==320 else '[data-circle=no]').click()
            assert not page.locator('[data-circle]').count()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            assert read(page)['year']==1820 and saved['history']==read(page)['history']
            assert saved['nextId']==read(page)['nextId'] and entry(saved)==entry(read(page))
        advance(page)
        done=read(page)
        result=entry(done)['result']
        assert result['year']==1821 and result['support']==(width!=1280),result
        assert result['kind']==('fail' if width==1280 else 'alpha'),result
        assert group(done)['leaderId']==(group(first)['leaderId'] if width==1280 else owner)
        assert done['history'][:len(saved['history'])]==saved['history']
        assert person(done,peer)['parents']==[owner]
        assert len(history(done))==2 and len({p['id'] for p in done['people']})==len(done['people'])
        go(page,'Круг большой луны','#moon-circle')
        assert not page.locator('[data-circle]').count()
        chief=entry(done)['leader']
        if width!=1280:
            who=chief if width==320 else peer
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,who))
            page.reload();page.locator('#m-continue').click()
            data=export(page);page.context.close();page=load(b,width,data)
            assert read(page)['year']==1821 and entry(read(page))==entry(done)
        advance(page)
        assert history(read(page))==history(done) and entry(read(page))==entry(done)
        if width!=1280:
            if width==320:
                go(page,'След прежнего вожака','#moon-circle')
                page.locator('[data-circle=invite]').click()
            assert group(read(page))['trails'][0]['choice']=='offer'
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,owner))
            page.reload();page.locator('#m-continue').click()
            go(page,'След прежнего вожака','#patrol-panel')
            assert page.locator('#patrol-partner').input_value()==str(chief)
            page.locator('#wolf-patrol').click()
            after=read(page)
            assert group(after)['trails'][0]['end']['kind']=='paired'
            assert person(after,chief)['nature']['patrol']['partnerId']==owner
            data=export(page);page.context.close();page=load(b,width,data)
            for _ in range(2):
                page.reload();page.locator('#m-continue').click()
                assert read(page)['year']==1822 and read(page)['history']==after['history']
                assert person(read(page),chief)['needs']['energy']==person(after,chief)['needs']['energy']
            if width==320:
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,peer))
                page.reload();page.locator('#m-continue').click()
            advance(page)
            assert entry(read(page))==entry(done) and group(read(page))['trails']==group(after)['trails']
            assert sum('wolfTrail' in e for e in read(page)['history'])==1
            go(page,'Третий след','#moon-circle')
            if width==320:
                page.locator('[data-circle=alone]').click()
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,owner))
                page.reload();page.locator('#m-continue').click()
            data=export(page);saved=json.loads(data);page.context.close();page=load(b,width,data)
            start=group(saved)['thirds'][0]
            assert start['automatic']==(width==390) and start['year']==1823
            for _ in range(2):
                page.reload();page.locator('#m-continue').click()
                assert read(page)['history']==saved['history'] and read(page)['nextId']==saved['nextId']
                assert group(read(page))['thirds']==[start] and read(page)['year']==1823
            advance(page)
            closed=group(read(page))['thirds'][0]
            assert closed['end']['kind']==start['path'] and closed['end']['year']==1824,closed
            page.reload();page.locator('#m-continue').click();advance(page)
            assert group(read(page))['thirds']==[closed] and entry(read(page))==entry(done)
            assert person(read(page),peer)['parents']==[owner]
            assert sum('thirdTrace' in e for e in read(page)['history'])==1
        page.context.close()
        print(width,result['kind'],'патруль, два входа, один совет OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

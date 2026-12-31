"""Перенос оплаченной Иллюзии. Общий предел для получателя и приватность."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,switch
from witchBook import export,person
from moonCircle import advance

def previous(b):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel,addRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {cast}=await import('game/powers.mjs');
      const w=makeWorld(29);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1970,race:'kitsune',region:'oldtown'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:2000,forceRace:'human',region:'oldtown'});
      const a=spawnChild(w,r,p,null,{born:1990,forceRace:'kitsune',region:'oldtown'});
      for(const x of [a,p]){
        x.rank=3;x.gauges.spirit=90;x.gauges.tails=6;x.gauges.wisdom=100;x.stats.suspicion=60;
        if(!cast(w,x,'illusionK',r).ok||x.nature.masks!==2023)throw Error('Иллюзия');
      }
      for(const x of [p,q,a]){x.needs.energy=80;x.stats.health=95;x.money=30000;}
      q.name=a.name='Мира';p.name='УстаревшееИмя';
      q.stats.suspicion=30;getRel(q,p.id).trust=64;getRel(q,p.id).grudge=5;
      addRel(q,a,w.year,{trust:60});addRel(a,q,w.year,{trust:60});
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=previous(b);first=json.loads(old)
    owner=first['playerId'];child,other=person(first,owner)['children']
    def mark(w):return person(w,owner)['nature']['decoys']
    def events(w):return [e for e in w['history'] if 'decoy' in e]
    def rel(w):return next(r for r in person(w,child)['rels'] if r['with']==owner)
    for width in [320,390,1280]:
        page=load(b,width,old)
        page.set_default_timeout(12000)
        before=read(page);activities(page)
        box=page.locator('#fox-decoy')
        box.locator('summary').click()
        page.locator('#decoy-to').select_option(str(other))
        page.locator('#decoy-to').select_option(str(child))
        assert read(page)==before and 'доверие +6' in box.inner_text()
        overflow(page)
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/decoy{width}.png')
        turn=width!=320
        page.locator('[data-decoy='+('turn' if turn else 'snow')+']').click()
        sent=read(page)
        assert not page.locator('[data-decoy]').count()
        assert person(sent,child)['stats']['suspicion']==(18 if turn else 25)
        assert person(sent,owner)['stats']['suspicion']==(52 if turn else 45)
        assert person(sent,owner)['gauges']['spirit']==70
        assert person(sent,owner)['nature']['masks']==2022
        assert rel(sent)['trust']==(70 if turn else 64) and not rel(sent).get('confided')
        assert len(mark(sent))==1 and not person(sent,other)['nature'].get('decoys')
        assert person(sent,other)['stats']==person(before,other)['stats']
        assert len(events(sent))==1 and 'УстаревшееИмя' not in str(events(sent))
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click();activities(page)
            assert not page.locator('[data-decoy]').count()
            w=read(page)
            assert w['history']==sent['history'] and w['year']==2020 and w['nextId']==sent['nextId']
            assert mark(w)==mark(sent) and rel(w)==rel(sent)
        data=switch(page,other);page.context.close()
        page=load(b,width,data);activities(page)
        assert not page.locator(f'#decoy-to option[value="{child}"]').count()
        assert person(read(page),other)['nature']['masks']==2023
        assert person(read(page),owner)['children']==[child,other]
        advance(page)
        after=read(page)
        assert after['year']==2021 and after['playerId']==other
        assert events(after)==events(sent) and mark(after)==mark(sent)
        page.context.close()
        print(width,'старый двойник, ID, тайна, общий лимит, год и повтор OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

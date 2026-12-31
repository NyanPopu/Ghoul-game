"""Старый разлив → приглашение NPC → выбор → смена героя и настоящий перенос JSON."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,finish,switch
from witchBook import export,person
from agenda import go

def place(w):return next(r for r in w['regions'] if r['id']=='silvercoast')
def bench(w):return place(w)['benches']
def ledger(w):return [e for e in w['history'] if e.get('benchRegion')=='silvercoast']
def advance(page):
    n=read(page)['year']
    page.locator('#g-year').click()
    page.wait_for_function('n=>JSON.parse(localStorage.otherlife_autosave_v1).year===n+1',arg=n)
    finish(page)

def oldsave(b):
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {landingAction,tickLandings}=await import('game/landing.mjs');
      const {keyAction,tickKeys}=await import('game/landingKey.mjs');
      const {joinFestival}=await import('game/festivals.mjs');
      const w=makeWorld(72);w.year=1889;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1848,race:'human',region:'silvercoast'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1869,forceRace:'human'});
      p.stats.health=q.stats.health=100;
      p.money=30000;q.money=20000;p.needs.energy=q.needs.energy=100;
      getRel(q,p.id).trust=getRel(p,q.id).trust=95;
      landingAction(w,p,p.location,1889,'chest',q.id);
      for(let i=0;i<10;i++){
        w.year++;tickLandings(w,[]);
        if(w.year===1891)landingAction(w,p,p.location,w.year,'chest');
      }
      q.name='УстаревшееИмя';joinFestival(w,p);
      keyAction(w,p,p.location,w.year,q.id,'give');
      getRel(q,p.id).grudge=45;
      w.year++;tickKeys(w,[]);w.year++;q.name='Ян';
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=oldsave(b);first=json.loads(raw)
    founder=first['playerId'];heir=person(first,founder)['children'][0]
    assert place(first)['landingKey']['result']['kind']=='back'
    for width,action,result in [(320,'meet','peace'),(390,'letter','letter'),(1280,'no','no')]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        advance(page)
        w=read(page)
        assert bench(w)['from']==heir and bench(w)['to']==founder and len(ledger(w))==1
        go(page,'Две скамьи','.benches')
        box=page.locator('.benches')
        assert 'УстаревшееИмя' not in box.inner_text()
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/benches{width}.png')
        page.locator('[data-bench='+action+']').click()
        assert not page.locator('[data-bench]').count()
        assert bench(read(page))['choice']==action
        page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,heir))
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==heir and w['year']==1902 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and bench(w)==bench(saved)
            go(page,'Две скамьи','.benches')
            assert not page.locator('[data-bench]').count()
        advance(page)
        end=read(page)
        assert end['year']==1903 and bench(end)['result']==dict(kind=result,auto=False,year=1903)
        assert end['history'][:len(saved['history'])]==saved['history']
        assert len(ledger(end))==2 and ledger(end)[0]==ledger(saved)[0]
        assert len({p['id'] for p in end['people']})==len(end['people'])
        assert person(end,heir)['parents']==[founder]
        for k in ('landing','landingKey'):assert place(end)[k]==place(first)[k]
        go(page,'Две скамьи','.benches')
        assert 'УстаревшееИмя' not in page.locator('.benches').inner_text()
        advance(page)
        assert ledger(read(page))==ledger(end) and bench(read(page))==bench(end)
        page.context.close()
        print(width,result,'письмо, ответ, смена героя, чистый импорт, один итог OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

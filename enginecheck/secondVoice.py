"""Память получателя предупреждения из 1.18.87 после смены героя и чистого импорта."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,switch
from witchBook import export,person
from agenda import go
from moonCircle import advance

def history(w):return [e for e in w['history'] if 'secondVoice' in e]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {readVision,giveWarning,spendWarning}=await import('game/bansheeWarning.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=makeWorld(29);w.year=1820;
      const r=worldRng(w),p=makePerson(w,r,{race:'banshee',born:1780,region:'blackforest',isPlayer:true});
      w.playerId=p.id;p.name='Старыйпсевдоним';p.gauges.afterlife=60;p.gauges.sens=60;
      const q=spawnChild(w,r,p,null,{born:1800,forceRace:'human',region:p.location});
      for(const a of [p,q]){a.needs.energy=100;a.stats.health=100;a.money=20000;}
      readVision(w,p,q.id);giveWarning(w,p,q.id);
      if(!spendWarning(w,q,'road')||!switchHero(w,q.id))throw Error('Пропущено предчувствие');
      w.year++;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);kid=first['playerId'];seer=person(first,kid)['parents'][0]
    def reviews(w):return person(w,kid)['nature']['reflections']
    def visions(w):return person(w,seer)['nature']['visions']
    assert visions(first)[0]['end']['kind']=='matched'
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        advance(page)
        issued=read(page)
        assert len(history(issued))==1 and len(reviews(issued))==1
        go(page,'Второй голос','#second-voice')
        panel=page.locator('#second-voice')
        assert 'Старыйпсевдоним' not in panel.inner_text() and 'банши' not in panel.inner_text().lower()
        if os.getenv('SHOT'):panel.screenshot(path=f'/tmp/voice{width}.png')
        reply='proof' if width==320 else 'trust'
        page.locator('[data-second='+reply+']').click()
        overflow(page)
        sent=read(page)
        assert not page.locator('[data-second]').count()
        assert reviews(sent)[0]['reply']==reply and history(issued)==history(sent)
        if width!=390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,seer))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==1822 and saved['nextId']==w['nextId']
            assert reviews(w)==reviews(sent) and visions(w)==visions(first)
        advance(page)
        end=read(page)
        assert len(history(end))==2 and reviews(end)[0]['end']==dict(year=1823,kind=reply,auto=False)
        assert end['history'][:len(saved['history'])]==saved['history']
        assert person(end,kid)['parents']==[seer] and visions(end)==visions(first)
        assert len({p['id'] for p in end['people']})==len(end['people'])
        if width==390:go(page,'Второй голос','#second-voice')
        advance(page)
        assert history(read(page))==history(end) and reviews(read(page))==reviews(end)
        page.context.close()
        print(width,'чистый импорт, решение, два входа и один результат OK',flush=True)
    b.close()
    assert not errors,errors

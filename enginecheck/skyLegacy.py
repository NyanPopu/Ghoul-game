"""Три поколения. Два пути в одной семье, экспорт до проявления, однократное действие."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,switch
from witchBook import export,person
from agenda import go
from moonCircle import advance

def previous(b):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {cast}=await import('game/powers.mjs');
      const {crossPass}=await import('game/skyPass.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=makeWorld(51);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1900,race:'dragon',region:'oldtown'});
      w.playerId=p.id;p.nature.element='Ветер + Лёд';p.name='УстаревшееИмя';
      const q=spawnChild(w,r,p,null,{born:1950,forceRace:'human',region:'oldtown'});
      const h=spawnChild(w,r,q,null,{born:1990,forceRace:'dragon',region:'oldtown'});
      h.nature.element='Земля + Ветер';w.wills[p.id]=h.id;
      for(const a of [p,q,h]){a.needs.energy=80;a.stats.health=95;a.money=200000;a.stats.suspicion=15;}
      for(const a of [p,h]){a.gauges.scale=52;a.gauges.dragonEnergy=100;a.rank=3;}
      const dest=w.regions.find(x=>x.id==='northwood');dest.danger=50;dest.guard=24;
      if(!cast(w,p,'dragonForm',r).ok)throw Error('Форма');
      crossPass(w,p,w.year,'oldtown',dest.id,'high');
      killPerson(w,r,p,'Проверка');
      if(!switchHero(w,h.id))throw Error('Наследник');
      w.year++;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=previous(b);first=json.loads(old)
    heir=first['playerId'];middle=person(first,heir)['parents'][0];owner=person(first,middle)['parents'][0]
    def mark(w):return person(w,heir)['nature']['vein']
    def events(w):return [e for e in w['history'] if 'vein' in e]
    def check(w):
        assert middle in person(w,heir)['parents'] and owner in person(w,middle)['parents']
        assert person(w,middle)['race']=='human' and person(w,owner)['died']==2020
        assert person(w,owner)['nature']['crossings']==person(first,owner)['nature']['crossings']
        assert len(w['people'])==len(set(p['id'] for p in w['people']))
    for width in [320,390,1280]:
        page=load(b,width,old)
        page.set_default_timeout(12000)
        activities(page);check(read(page))
        page.locator('[data-ability=dragonForm]').click()
        box=page.locator('#dragon-pass')
        page.locator('#pass-to').select_option('silvercoast')
        assert 'Путь предка' not in box.inner_text()
        page.locator('#pass-to').select_option('northwood')
        assert 'Путь предка' in box.inner_text() and 'УстаревшееИмя' not in box.inner_text()
        high=width!=390
        page.locator('[data-pass-mode='+('high' if high else 'watch')+']').click()
        go(page,'Рисунок на чешуе','#scale-print')
        before=read(page)
        if os.getenv('SHOT'):page.locator('#scale-print').screenshot(path=f'/tmp/vein{width}.png')
        page.locator('[data-print-scale]').click()
        sent=read(page)
        assert person(sent,heir)['needs']['energy']==person(before,heir)['needs']['energy']-4
        assert mark(sent)==dict(source=owner,original=2020,year=2021,resonance=True,pattern='shell' if high else 'beacon')
        assert len(events(sent))==1 and not page.locator('[data-print-scale]').count()
        if width==390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,middle))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page);check(w)
            assert w['history']==saved['history'] and w['year']==2021 and w['nextId']==saved['nextId']
            assert mark(w)==mark(sent) and person(w,heir)['money']==person(saved,heir)['money']
        advance(page)
        after=read(page);check(after)
        assert mark(after)['end']==dict(year=2022,gain=15 if high else 8,lost=False)
        assert len(events(after))==2 and events(after)[0]==events(sent)[0]
        if width!=390:go(page,'Рисунок на чешуе','#scale-print')
        else:
            assert after['playerId']==middle
            activities(page);assert not page.locator('#scale-print').count()
        page.reload();page.locator('#m-continue').click()
        assert mark(read(page))==mark(after) and events(read(page))==events(after)
        advance(page)
        assert events(read(page))==events(after) and mark(read(page))==mark(after)
        page.context.close()
        print(width,'семейный путь, три поколения, чистый импорт и один эффект OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

"""Старое превращение и новая форма. Сравнение двух маршрутов из одной точки."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,switch
from witchBook import export,person
from moonCircle import advance

def previous(b,cast=True):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async pay=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {cast}=await import('game/powers.mjs');
      const {purchaseAsset}=await import('game/assets.mjs');
      const w=makeWorld(51);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1900,race:'dragon',region:'oldtown'});
      w.playerId=p.id;p.nature.element='Ветер + Лёд';p.rank=2;p.stats.strength=60;
      const q=spawnChild(w,r,p,null,{born:1970,forceRace:'dragon',region:'oldtown'});
      p.gauges.dragonEnergy=100;p.gauges.scale=60;
      for(const a of [p,q]){a.needs.energy=80;a.stats.health=95;a.money=200000;a.stats.suspicion=15;}
      purchaseAsset(w,p,'v_modern_car');if(!p.assetRecords?.length) throw Error('Автомобиль');p.name='УстаревшееИмя';
      const dest=w.regions.find(x=>x.id==='northwood');dest.danger=50;dest.guard=24;
      if(pay&&!cast(w,p,'dragonForm',r).ok)throw Error('Форма');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""",cast)
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=previous(b);new=previous(b,False)
    first=json.loads(old);owner=first['playerId'];child=person(first,owner)['children'][0]
    def me(w):return person(w,owner)
    def events(w):return [e for e in w['history'] if 'crossing' in e]
    def dest(w):return next(r for r in w['regions'] if r['id']=='northwood')
    for width in [320,390,1280]:
        page=load(b,width,new if width==390 else old)
        page.set_default_timeout(12000)
        activities(page);box=page.locator('#dragon-pass')
        if width==390:
            page.locator('[data-ability=dragonForm]').click()
            assert box.evaluate('e=>e.open')
        else:box.locator('summary').click()
        before=read(page);overflow(page)
        assert me(before)['stats']['strength']==66 and me(before)['gauges']['dragonEnergy']==60
        page.locator('#pass-to').select_option('silvercoast')
        page.locator('#pass-to').select_option('northwood')
        assert read(page)==before and 'Чешуя −15' in box.inner_text() and 'Чешуя −7 ' in box.inner_text()
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/pass{width}.png')
        high=width!=320
        page.locator('[data-pass-mode='+('high' if high else 'watch')+']').click()
        sent=read(page)
        assert me(sent)['location']=='northwood' and me(sent)['visited'].count('northwood')==1
        assert me(sent)['needs']['energy']==72 and me(sent)['gauges']['dragonEnergy']==60
        assert me(sent)['gauges']['scale']==(45 if high else 53)
        assert dest(sent)['guard']==(24 if high else 32) and me(sent)['stats']['suspicion']==(18 if high else 27)
        assert me(before)['money']==me(sent)['money'] and me(before)['assetRecords']==me(sent)['assetRecords']
        assert len(events(sent))==1 and not page.locator('[data-pass-mode]').count()
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click();activities(page)
            assert not page.locator('[data-pass-mode]').count()
            page.locator('#dragon-pass summary').click()
            assert 'УстаревшееИмя' not in page.locator('#dragon-pass').inner_text()
            w=read(page)
            assert w['history']==sent['history'] and w['year']==2020 and w['nextId']==sent['nextId']
            assert me(w)['nature']==me(sent)['nature'] and me(w)['money']==me(sent)['money']
        other=switch(page,child);page.context.close()
        page=load(b,width,other);activities(page)
        assert not page.locator('[data-pass-mode]').count() and not person(read(page),child)['nature'].get('crossings')
        advance(page)
        after=read(page)
        assert after['year']==2021 and after['playerId']==child and owner in person(after,child)['parents']
        assert events(after)==events(sent) and me(after)['nature']['crossings']==me(sent)['nature']['crossings']
        page.context.close()
        print(width,'высота, дозор, чешуя, один перелёт, семья и импорт OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

"""Настоящее сохранение с seaForm. Общие лимиты и форма при передаче управления."""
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
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {cast}=await import('game/powers.mjs');
      const w=makeWorld(29);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1970,race:'siren',region:'northwood'});
      w.playerId=p.id;p.rank=3;p.money=300000;p.gauges.waterPower=10;p.gauges.depth=70;
      const q=spawnChild(w,r,p,null,{born:2000,forceRace:'siren',region:'silvercoast'});
      for(const a of [p,q]){a.needs.energy=80;a.stats.health=90;}
      if(!cast(w,p,'seaForm',r).ok)throw Error('seaForm');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def show(page):
    activities(page)
    if not page.locator('#siren-coast').evaluate('e=>e.open'):
        page.locator('#siren-coast > summary').click()
    overflow(page)

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=previous(b)
    first=json.loads(raw);owner=first['playerId'];child=person(first,owner)['children'][0]
    def me(w):return person(w,owner)
    def marks(w):return next(f['chart']['marks'] for f in w['factions'] if f['key']=='tide')
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        before=read(page);show(page)
        assert me(before)['nature'].get('breath') is None
        assert me(before)['nature']['tide']==2023
        assert read(page)==before
        if os.getenv('SHOT'):page.locator('#two-breaths').screenshot(path=f'/tmp/breath{width}.png')
        page.locator('[data-breath=water]').click()
        chosen=read(page)
        assert me(chosen)['money']==me(before)['money']
        assert me(chosen)['needs']['energy']==76
        assert me(chosen)['nature']['breath']==dict(mode='water',year=2020,tide=2023)
        assert page.locator('[data-breath=land]').is_disabled()
        assert page.locator('[data-siren-dive=drift]').is_disabled()
        assert '−12 водной' in page.locator('[data-siren-dive=arch]').locator('..').inner_text()
        page.locator('[data-siren-dive=arch]').click()
        saved=read(page)
        assert me(saved)['money']==me(before)['money']+350 and me(saved)['gauges']['waterPower']==28
        assert marks(saved)==[dict(year=2020,route='arch',scout=owner)]
        assert not page.locator('[data-siren-dive]:enabled').count()
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2020 and w['nextId']==saved['nextId']
            assert me(w)['nature']==me(saved)['nature'] and me(w)['money']==me(saved)['money']
        advance(page);show(page)
        assert page.locator('[data-siren-dive=drift]').is_enabled()
        page.locator('[data-breath=land]').click()
        assert not page.locator('[data-siren-dive]:enabled').count()
        state=read(page)
        assert me(state)['nature']['breath']['mode']=='land'
        assert marks(state)==marks(saved)
        other=switch(page,child);page.context.close()
        page=load(b,width,other);show(page)
        assert not page.locator('[data-breath]').count()
        assert me(read(page))['nature']==me(state)['nature']
        assert read(page)['year']==2021 and read(page)['playerId']==child
        assert read(page)['nextId']==state['nextId']
        page.context.close()
        print(width,'земля и вода · старый JSON, фаза, год, смена героя и импорт OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

"""Старый судовой журнал, передача писем, решения семьи и два настоящих сильных течения."""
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
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {signChart,tickChart}=await import('game/tideChart.mjs');
      const {exploreCoast}=await import('game/sirenCoast.mjs');
      const w=makeWorld(29);w.year=2019;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1980,race:'siren',region:'silvercoast'});
      w.playerId=p.id;p.gauges.waterPower=98;p.gauges.song=90;p.gauges.depth=70;
      const q=spawnChild(w,r,p,null,{born:2000,forceRace:'human',region:'silvercoast'});
      for(const a of [p,q]){a.needs.energy=98;a.stats.health=95;a.money=200000;a.stats.suspicion=14;}
      getRel(q,p.id).trust=95;getRel(q,p.id).grudge=0;
      const f=[...w.factions.values()].find(x=>x.key==='tide');
      p.name='УстаревшееИмя';
      exploreCoast(w,p,'shore');w.year++;exploreCoast(w,p,'arch');w.year++;exploreCoast(w,p,'drift');
      signChart(w,p,f.id,'open');
      while(w.year<2029){w.year++;tickChart(w);}
      if(f.chart.pact.passages.length!==3)throw Error('Лоция');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def court(w):return next(f for f in w['factions'] if f['key']=='tide')
def story(w):return court(w)['shoal']
def history(w):return [e for e in w['history'] if 'shoal' in e]

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=previous(b)
    first=json.loads(raw);owner=first['playerId'];child=person(first,owner)['children'][0]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        before=read(page);activities(page)
        page.locator('#siren-coast > summary').click();overflow(page)
        assert not court(before).get('shoal') and read(page)==before
        page.locator('#shoal-reader').select_option(str(child))
        page.locator('[data-shoal-find]').click()
        opened=read(page)
        assert story(opened)==dict(court=court(first)['id'],year=2029,finder=owner,reader=child)
        assert person(before,owner)['gauges']['waterPower']-person(opened,owner)['gauges']['waterPower']==12
        if width!=390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2029 and w['nextId']==saved['nextId']
            assert story(w)==story(opened) and court(w)['chart']==court(first)['chart']
        advance(page)
        go(page,'Письма с мели','#shoal-letter')
        box=page.locator('#shoal-letter')
        assert 'УстаревшееИмя' not in box.inner_text()
        if width!=390:
            assert not story(read(page)).get('reply')
            if os.getenv('SHOT'):box.screenshot(path=f'/tmp/ship{width}.png')
            page.locator('[data-shoal-read='+('door' if width==320 else 'square')+']').click()
        state=read(page)
        assert story(state)['reply']==dict(year=2030,kind='door' if width==320 else 'square',manual=width!=390)
        assert len(history(state))==2
        advance(page)
        boat=read(page);v=story(boat)['voyage']
        assert v['year']==2031 and v['bundles']==(1 if v['war'] else 3)+(0 if width==320 else 1)
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(3):advance(page)
        end=read(page)
        assert end['year']==2034 and story(end)['end']['year']==2034
        assert story(end)['voyage']==v and history(end)[:3]==history(boat)
        assert court(end)['chart']==court(first)['chart'] and history(end)[0]==history(opened)[0]
        assert owner in person(end,child)['parents'] and child in person(end,owner)['children']
        assert len(set(q['id'] for q in end['people']))==len(end['people'])
        assert len(history(end))==4 and 'УстаревшееИмя' not in str(history(end))
        go(page,'Письма с мели','#shoal-letter')
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            assert story(read(page))==story(end) and history(read(page))==history(end)
        advance(page);assert history(read(page))==history(end)
        page.context.close()
        print(width,'пять лет, два течения и неизменная лоция OK',flush=True)
    b.close()
    assert not errors,errors
if __name__=='__main__':run()

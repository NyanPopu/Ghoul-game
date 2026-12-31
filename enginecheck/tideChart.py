"""SOURCE_HTML — сборка до появления лоции. В старом JSON известен только год погружения."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish

def player(w):return next(x for x in w['people'] if x['id']==w['playerId'])
def court(w):return next(x for x in w['factions'] if x['key']=='tide')
def tab(page,name):
    button=page.locator('.navbtn[data-tab='+name+']')
    if not button.is_visible():page.locator('#more').click()
    button.click()
def export(page):
    tab(page,'summary')
    with page.expect_download() as downloaded:page.locator('#sum-download').click()
    return downloaded.value.path().read_text()
def advance(page,year):
    page.locator('#g-year').click()
    page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year',arg=year)
    finish(page)
def open_coast(page):
    activities(page)
    page.locator('#siren-coast > summary').click()
    overflow(page)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {exploreCoast}=await import('game/sirenCoast.mjs');
      const w=makeWorld(29);w.year=2019;
      const r=worldRng(w),parent=makePerson(w,r,{isPlayer:true,race:'siren',born:1970,region:'silvercoast'});
      const child=spawnChild(w,r,parent,null,{born:2000,region:parent.location,forceRace:'siren'});
      w.playerId=parent.id;w.wills[parent.id]=child.id;
      parent.name='Тайноепрошлое';
      for(const x of [parent,child]){
        x.gauges.depth=55;x.gauges.waterPower=95;x.gauges.song=65;x.needs.energy=95;x.stats.suspicion=14;
      }
      exploreCoast(w,parent,'shore');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    has_legacy_chart='chart' in court(json.loads(raw))
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        open_coast(page)
        assert page.locator('[data-siren-dive=shore]').is_disabled()
        assert ('1/3' if has_legacy_chart else '0/3') in page.locator('.tide-atlas').inner_text()
        advance(page,2020)
        open_coast(page)
        page.locator('[data-siren-dive=arch]').click()
        assert ('2/3' if has_legacy_chart else '1/3') in page.locator('.tide-atlas').inner_text()
        advance(page,2021)
        open_coast(page)
        page.locator('[data-siren-dive=drift]').click()
        before=read(page)
        marks=court(before)['chart']['marks']
        assert len(marks)==(3 if has_legacy_chart else 2)
        page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {killPerson}=await import('game/sim.mjs');
          const {worldRng}=await import('game/model.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          killPerson(w,worldRng(w),p,'Проверка');
          if(!switchHero(w,p.children[0]))throw Error('Переход не удался');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""")
        page.reload();page.locator('#m-continue').click()
        open_coast(page)
        page.locator('[data-siren-dive=shore]').click()
        atlas=page.locator('.tide-atlas')
        assert '3/3' in atlas.inner_text() and 'Тайноепрошлое' not in atlas.inner_text()
        overflow(page)
        if os.getenv('SHOT') and width==390:atlas.screenshot(path='/tmp/atlas.png')
        choice='veil' if width==1280 else 'open'
        p0=player(read(page))
        page.locator('[data-tide-pact='+choice+']').click()
        assert page.locator('[data-tide-pact]').count()==0
        data=export(page)
        start=json.loads(data)
        assert court(start)['chart']['marks'][:len(marks)]==marks
        assert court(start)['chart']['pact']['passages']==[]
        assert player(start)['gauges']['song']==p0['gauges']['song']-20
        assert player(start)['needs']['energy']==p0['needs']['energy']-6
        page.context.close()
        page=load(b,width,data)
        assert read(page)['year']==2021 and start['nextId']==read(page)['nextId']
        advance(page,2022)
        final=read(page)
        assert final['year']==2022 and final['playerId']==start['playerId']
        assert len({x['id'] for x in final['people']})==len(final['people'])
        assert final['history'][:len(start['history'])]==start['history']
        assert len(court(final)['chart']['pact']['passages'])==1
        tab(page,'world')
        prior=read(page)
        page.locator('[data-region=silvercoast]').last.click()
        page.locator('.tide-report summary').click()
        assert '2022' in page.locator('.tide-report').inner_text()
        assert 'Тайноепрошлое' not in page.locator('.tide-report').inner_text()
        assert read(page)==prior
        overflow(page)
        page.reload();page.locator('#m-continue').click()
        assert court(read(page))['chart']==court(final)['chart']
        page.context.close()
        print(width,choice,'перенос, завершение лоции наследником и первое течение OK',flush=True)
    b.close()
    assert not errors,errors

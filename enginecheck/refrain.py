"""Совет из старой игры, два родовых дара, передача через человека и единая развязка."""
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
def take(page,who):
    page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,who))
    page.reload();page.locator('#m-continue').click()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {holdCouncil}=await import('game/hybridCouncil.mjs');
      const w=makeWorld(29);w.year=1832;
      const r=worldRng(w),parent=race=>makePerson(w,r,{born:1760,race,region:'oldtown'});
      const a=parent('vampire'),b=parent('werewolf');
      const p=spawnChild(w,r,a,b,{born:1780,forceRace:'hybrid'});
      w.playerId=p.id;p.isPlayer=true;
      p.nature.origins=['vampire','werewolf'];p.nature.awake=true;p.secondRace='werewolf';
      p.gauges.first=44;p.gauges.second=73;p.gauges.stabilityG=65;
      const c=spawnChild(w,r,p,null,{born:1800,forceRace:'human'});
      delete c.nature.latent;
      const kid=spawnChild(w,r,c,null,{born:1817,forceRace:'vampire'});
      for(const x of [p,a,b,c,kid]){
        x.money=470;x.needs.energy=95;x.stats.health=92;
        for(const rel of x.rels)rel.trust=80;
      }
      kid.stats.agility=45;kid.stats.health=50;kid.gauges.thirst=20;
      p.name='УстаревшееИмя';holdCouncil(w,p,a.id,b.id);p.name='НовоеИмя';
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);founder=first['playerId'];child=person(first,founder)['children'][0]
    heir=person(first,child)['children'][0]
    council=person(first,founder)['nature']['council']
    def song(w):return person(w,founder)['nature']['refrain']
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);overflow(page)
        i=int(width==390)
        page.locator(f'[data-ritual=gift{i}]').click()
        assert song(read(page))['first']['index']==i
        advance(page)
        activities(page)
        page.locator(f'[data-ritual=gift{1-i}]').click()
        assert song(read(page))['source']==council
        page.locator('[data-verse=pass]').click()
        take(page,child);advance(page);go(page,'Две чашки','.refrain')
        assert not page.locator('[data-verse=sing]').count()
        text=page.locator('.refrain').inner_text().lower()
        assert 'вампир' not in text and 'оборотень' not in text and 'устаревшееимя' not in text
        page.locator('[data-verse=pass]').click()
        take(page,heir)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==heir and w['year']==1834 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and song(w)==song(saved)
            activities(page);overflow(page)
            assert not page.locator('[data-verse]').count()
        advance(page);activities(page);overflow(page)
        if os.getenv('SHOT'):page.locator('.refrain').screenshot(path=f'/tmp/song{width}.png')
        start=person(read(page),heir)
        page.locator('[data-verse=sing]').click()
        end=read(page);who=person(end,heir)
        assert who['stats']['health']==min(100,start['stats']['health']+18)
        assert who['stats']['agility']==min(100,start['stats']['agility']+5)
        assert who['needs']['energy']==start['needs']['energy']-15
        assert who['nature']['inheritedYear']==1835 and song(end)['source']==council
        assert [x['holder'] for x in song(end)['chain']]==[child,heir]
        assert len([e for e in end['history'] if e['title']=='Третья чашка'])==1
        assert not page.locator('[data-verse]').count()
        page.reload();page.locator('#m-continue').click()
        assert song(read(page))==song(end)
        advance(page);activities(page)
        mode='table' if width==320 else 'post'
        prior=read(page)
        page.locator('[data-verse='+mode+']').click()
        opened=read(page)
        assert song(opened)['supper']==dict(year=1836,mode=mode,answers=[])
        assert person(opened,heir)['needs']['energy']==person(prior,heir)['needs']['energy']-6
        take(page,child)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['nextId']==saved['nextId'] and w['year']==1836
            assert w['playerId']==child and child in person(w,heir)['parents'] and song(w)==song(opened)
        for k in range(3):
            go(page,'Место для гостя','.refrain')
            panel=page.locator('.refrain').inner_text().lower()
            assert not any(word in panel for word in ('вампир','оборотень','устаревшееимя'))
            advance(page)
        final=read(page);result=song(final)['supper']
        assert result['result']['year']==1839 and len(result['answers'])==2
        assert {k:v for k,v in song(final).items() if k!='supper'}==song(end)
        def events(w):return [e for e in w['history'] if e['title'] in ('Третья чашка','Место для гостя')]
        assert len(events(final))==5
        page.reload();page.locator('#m-continue').click();advance(page)
        assert events(read(page))==events(final) and song(read(page))==song(final)
        print(width,mode,result,'память семьи OK',flush=True)
        page.context.close()
        print(width,'прежний совет, четыре поколения, чистый импорт и один дар OK',flush=True)
    b.close()
    assert not errors,errors

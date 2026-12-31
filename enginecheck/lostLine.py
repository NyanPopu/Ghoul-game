"""Четыре поколения и реальные годовые потери. Проверка JSON в независимых контекстах."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities
from witchBook import export,person
from agenda import go
from moonCircle import advance

def previous(b):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {cast}=await import('game/powers.mjs');
      const {switchHero}=await import('game/family.mjs');
      const {useVolume}=await import('game/lichArchive.mjs');
      const {annotate}=await import('game/margins.mjs');
 const w=makeWorld(61);w.year=2020;
 const r=worldRng(w);
 const a=makePerson(w,r,{isPlayer:true,born:1790,race:'lich',region:'oldtown'});
 a.name='СкрытыйАвтор';w.playerId=a.id;a.rank=2;a.gauges.necroPower=100;
 const b=spawnChild(w,r,a,null,{born:1950,forceRace:'human',region:'oldtown'});
 const c=spawnChild(w,r,b,null,{born:1980,forceRace:'lich',region:'oldtown'});
 const d=spawnChild(w,r,c,null,{born:2000,forceRace:'human',region:'oldtown'});
 const twin=spawnChild(w,r,c,null,{born:2001,forceRace:'human',region:'oldtown'});
 for(const p of [b,c,d,twin]){p.needs.energy=80;p.stats.health=100;p.money=100000;p.stats.intelligence=51;}
 d.name=twin.name='Мира';getRel(d,c.id).trust=65;
 a.bio.push({year:w.year,text:'Урок у святилища · наставник ПрошлоеИмя. Обучение завершено.'});
 cast(w,a,'soulStore',r);const v=a.nature.memoryVolumes[0];
 useVolume(w,a,v.id,'family');
 w.wills[a.id]=b.id;killPerson(w,r,a,'Якорь');switchHero(w,b.id);
 annotate(w,b,v.id,w.year,'place');
 w.year++;w.wills[b.id]=c.id;killPerson(w,r,b,'Якорь');switchHero(w,c.id);
 annotate(w,c,v.id,w.year,'voice',d.id);
 c.stats.intelligence=51;c.gauges.mind=10;c.gauges.anchor=99;
 c.memories.push('забыл(а) важное воспоминание');
      if(v.margins?.length!==2)throw Error('Пометки');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def loss_save(b):
    # Подбираем только зерно случайности, без ручного добавления записей о потерях.
    page=load(b,390,previous(b))
    raw=page.evaluate("""async()=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {yearTick}=await import('game/sim.mjs');
      const raw=localStorage.otherlife_autosave_v1;
      for(let seed=61;seed<260;seed++){
        const w=deserializeWorld(raw);w.seed=seed;
        const p=w.people.get(w.playerId),q=w.people.get(p.children[0]);
        const before=serializeWorld(w);
        yearTick(w);
        if(p.nature.lostLines?.length===1 && !w.pending && !q.died && q.location===p.location &&
           !p.died && p.location==='oldtown' && p.stats.intelligence<90)return before;
      }
      throw Error('Нет подходящего года');
    }""")
    page.context.close()
    return raw

def inherit(page,owner,heir):
    page.evaluate("""async ([owner,heir])=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {worldRng}=await import('game/model.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=deserializeWorld(localStorage.otherlife_autosave_v1);
      w.wills[owner]=heir;killPerson(w,worldRng(w),w.people.get(owner),'Проверка');
      if(!switchHero(w,heir))throw Error('Переход');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""",[owner,heir])
    page.reload();page.locator('#m-continue').click()

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=loss_save(b);first=json.loads(raw)
    owner=first['playerId'];heir=person(first,owner)['children'][0]
    def row(w):return person(w,owner)['nature']['lostLines'][0]
    def volume(w):return person(w,w['playerId'])['nature']['memoryVolumes'][0]
    def events(w):return [e for e in w['history'] if 'lostLine' in e]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        assert not person(read(page),owner)['nature'].get('lostLines')
        advance(page)
        before=read(page);assert row(before)==dict(year=2022,lost=3)
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==before['history'] and w['nextId']==before['nextId'] and w['year']==2022
            assert row(w)==row(before) and volume(w)==volume(first)
        go(page,'Пропавшая строка','#lost-line')
        box=page.locator('#lost-line')
        assert 'СкрытыйАвтор' not in box.inner_text() and 'ПрошлоеИмя' not in box.inner_text()
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/lost{width}.png')
        if width!=390:
            way='place' if width==320 else 'voice'
            page.locator('[data-line-way='+way+']').click()
            restored=read(page)
            assert row(restored)['recovery']['gain']==3 and row(restored)['recovery']['method']==way
            if way=='voice':assert row(restored)['recovery']['listener']==heir
            assert person(restored,owner)['stats']['intelligence']==person(before,owner)['stats']['intelligence']+3
            assert volume(restored)==volume(first) and len(events(restored))==1
            assert restored['history'][:len(before['history'])]==before['history']
            assert not page.locator('[data-line-way]').count()
            page.reload();page.locator('#m-continue').click();activities(page)
            assert row(read(page))==row(restored) and not page.locator('[data-line-way]').count()
        inherit(page,owner,heir)
        raw2=export(page);page.context.close()
        page=load(b,width,raw2);activities(page);overflow(page)
        end=read(page)
        assert end['year']==2022 and owner in person(end,heir)['parents'] and volume(end)==volume(first)
        assert not page.locator('#lost-line').count() and len(events(end))==(0 if width==390 else 1)
        advance(page)
        assert events(read(page))==events(end) and volume(read(page))==volume(first)
        page.context.close()
        print(width,'утрата, чистый импорт, семейный том и один итог OK',flush=True)
    b.close()
    assert not errors,errors

if __name__=='__main__':run()

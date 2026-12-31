import {clamp} from './core';
import {getRel} from './model';
import {esc} from './journal';
import type {World,Person,Region} from './types';

type Aim='people'|'chest';
type Answer='stay'|'map'|'no'|'gone'|'quiet';
type End='rescue'|'archive'|'both'|'field';
type Reply={year:number;choice:Answer;manual:boolean};
type Work={year:number;by:number;aim:Aim;manual:boolean};
export type Landing={
  region:string;start:number;founder:number;kin:number;trust:number;aim:Aim;
  reply?:Reply;work?:Work;vacant?:number;extra?:{by:number;year:number};
  end?:{year:number;kind:End;safer:number;richer:number};
};
const answers:Record<Answer,string>={
  stay:'«Я останусь. В сарае ещё целы вёсла». На двери появилась вторая зарубка.',
  map:'«Приехать не выйдет. Шлю карту отмелей». На сгибе бумаги остался песок.',
  no:'«Не хочу снова ждать у сухой реки». В конверте лежит возвращённый ключ.',
  gone:'Ключ нашли в кармане старого пальто. Написать ответ близкий человек уже не успел.',
  quiet:'Срок вышел. Под дверью так и не появилось письма.'
};
const stories:Record<End,string>={
  both:'На рассвете лодки причалили одна за другой. Сначала на берег сошли семьи, потом вынесли сухие книги. На последней странице нашлась запись о будущем разливе.',
  rescue:'До рассвета огни на мостках указывали дорогу к суше. В последнюю лодку взяли людей. Из книг остался лист с отпечатком детской ладони.',
  archive:'Пока на холме ждали конца разлива, течение вынесло к пристани сундук. Карты из него помогли заново найти дорогу на рынок.',
  field:'Вода поднялась ночью и ушла без следа. Там, где стояла пристань, колосится рожь. В доме остался один ржавый ключ.'
};
const title='Пристань без реки';
const plan=(a:Aim)=>a==='people'?'Вывести людей':'Сберечь книги';
const available=(w:World,q:Person)=>q.died==null&&w.year-q.born>=16&&(q.jailedUntil??-Infinity)<=w.year;
const near=(w:World,q:Person,r:Region)=>available(w,q)&&q.location===r.id;
export function landingFamily(w:World,s:Landing){
  const first=w.people.get(s.founder)!,other=w.people.get(s.kin)!;
  const ids=new Set([first.id,other.id]);
  for(const id of ids)for(const child of w.people.get(id)?.children??[])ids.add(child);
  return ids;
}
function guests(w:World,p:Person){
  const kin=new Set([...p.parents,...p.children,...p.parents.flatMap(id=>w.people.get(id)?.children??[])]);
  return [...kin].map(id=>w.people.get(id)).filter((q):q is Person=>
    !!q&&q!==p&&available(w,q)&&q.location===p.location&&getRel(p,q.id)?.met===true&&
    getRel(q,p.id)?.met===true&&(getRel(q,p.id)?.trust??0)>=35);
}
function report(w:World,s:Landing,text:string,actors:number[],lines:string[]=[]){
  const people=[...new Set([s.founder,s.kin,...actors])];
  w.history.push({year:w.year,type:'Сказание семьи',title,text,people,landingId:s.region});
  for(const id of new Set(actors)){
    const q=w.people.get(id);
    if(q&&q.died==null)q.memories.push(w.year+' · '+text);
  }
  if(w.playerId!=null&&landingFamily(w,s).has(w.playerId))lines.push(title+' · '+text);
}
function reply(w:World,s:Landing,choice:Answer,manual:boolean,lines:string[]=[]){
  s.reply={year:w.year,choice,manual};
  const p=w.people.get(s.founder)!,q=w.people.get(s.kin)!;
  if(p.died==null&&q.died==null){
    const rel=getRel(p,q.id);
    if(rel&&['stay','map'].includes(choice))rel.trust=clamp(rel.trust+5);
  }
  report(w,s,answers[choice],[s.kin],lines);
  return answers[choice];
}
function build(w:World,s:Landing,p:Person,aim:Aim,manual:boolean,lines:string[]=[]){
  s.work={by:p.id,aim,manual,year:w.year};
  p.needs.energy-=8;
  const text=aim==='people'?'На сухом дне появились мостки с высоким поручнем.':'К дну сундука привязали пустые бочки. Теперь он не утонет.';
  report(w,s,text,[p.id],lines);
  return text;
}
const aid=(s:Landing)=>s.reply?.choice==='stay'||s.reply?.choice==='map';
const canExtend=(s:Landing,age:number)=>!!s.work&&!s.extra&&aid(s)&&age>=6&&age<9;
const validAim=(a:string):a is Aim=>a==='people'||a==='chest';

export function landingAction(w:World,p:Person,region:string,stamp:number,act:string,id?:number){
  const r=w.regions.find(x=>x.id===region),s=r?.landing;
  const deny='Этот момент уже прошёл.';
  if(!r||w.playerId!==p.id||p!==w.people.get(p.id)||!available(w,p)||w.pending||stamp!==w.year)return deny;
  if(!s){
    const q=guests(w,p).find(q=>q.id===id);
    if(p.location!==r.id||!validAim(act)||!q||p.needs.energy<10)return 'Проверь место, силы и доверие близкого.';
    const start:Landing={region,start:w.year,founder:p.id,kin:q.id,aim:act,trust:getRel(q,p.id)!.trust};
    r.landing=start;
    p.needs.energy-=10;
    const text='В сухом поле нашлась пристань. На девятый год сюда вернётся вода. Семейное обещание «'+plan(act)+'».';
    report(w,start,text,[p.id,q.id]);
    return text;
  }
  if(s.end||!landingFamily(w,s).has(p.id))return deny;
  const age=w.year-s.start;
  if(!s.reply&&p.id===s.kin&&age<2&&
    (act==='map'||act==='no'||act==='stay'&&p.location===region))return reply(w,s,act,true);
  if(!near(w,p,r))return 'Вернись к пристани.';
  if(s.reply&&age>=2&&age<6&&!s.work&&validAim(act)&&p.needs.energy>=8){
    if(p.id===s.kin&&s.reply.choice==='no')return 'Твой отказ остаётся в силе.';
    return build(w,s,p,act,true);
  }
  if(act==='extra'&&canExtend(s,age)&&s.work!.by!==p.id&&p.needs.energy>=12){
    s.extra={year:w.year,by:p.id};
    p.needs.energy-=12;
    const text='Вторая пара рук связала запасной плот. Места хватит и людям, и книгам.';
    report(w,s,text,[p.id]);
    return text;
  }
  return deny;
}
function ending(s:Landing):End{
  return s.extra?'both':!s.work?'field':s.work.aim==='people'?'rescue':'archive';
}
function gains(kind:End){
  return {safer:kind==='both'||kind==='rescue'?12:0,richer:kind==='both'||kind==='archive'?8:0};
}
export function tickLandings(w:World,lines:string[]){
  for(const r of w.regions){
    const s=r.landing;
    if(!s||s.end)continue;
    const age=w.year-s.start,q=w.people.get(s.kin)!;
    if(age===2&&!s.reply){
      const rel=getRel(q,s.founder),trust=rel?.trust??s.trust;
      const choice=q.died!=null?'gone':q.id===w.playerId?'quiet':trust<42||(rel?.grudge??0)>=40?'no':
        near(w,q,r)&&q.stats.health>=40&&trust>=55?'stay':'map';
      reply(w,s,choice,false,lines);
    }
    if(age===6&&!s.work&&s.vacant===undefined){
      const volunteer=[...landingFamily(w,s)].map(id=>w.people.get(id)!).filter(p=>
        p.id!==w.playerId&&p.id!==s.founder&&(p!==q||s.reply?.choice==='stay')&&
        near(w,p,r)&&p.needs.energy>=8&&p.stats.health>=35&&
        (p===q||Math.max(getRel(p,q.id)?.trust??0,getRel(p,s.founder)?.trust??0)>=40))
        .sort((a,b)=>b.rep.family-a.rep.family||a.id-b.id)[0];
      if(volunteer)build(w,s,volunteer,r.danger>=50?'people':s.aim,false,lines);
      else{
        s.vacant=w.year;
        report(w,s,'На берег никто не вышел. Доски остались под навесом.',[],lines);
      }
    }
    if(age!==9)continue;
    const kind=ending(s),{safer,richer}=gains(kind),{danger,wealth}=r;
    r.danger=clamp(danger-safer);
    r.wealth=clamp(wealth+richer);
    s.end={year:w.year,kind,safer:danger-r.danger,richer:r.wealth-wealth};
    const actors=new Set([s.founder,s.kin,...(s.work?[s.work.by]:[]),...(s.extra?[s.extra.by]:[])]);
    for(const id of actors){
      const p=w.people.get(id)!;
      if(p.died!=null)continue;
      if((s.work&&s.aim===s.work.aim)||s.extra)p.rep.family=clamp(p.rep.family+6);
      if(kind==='field')p.needs.mood=clamp(p.needs.mood-4);
    }
    const text=stories[kind]+' Итог в разделе «Семья» → «Архив».';
    report(w,s,text,[...actors],lines);
    r.history.push(w.year+' · '+text);
  }
}
function picture(full:boolean){
  return '<svg class="shoreline" aria-hidden="true" viewBox="0 0 360 73" preserveAspectRatio="xMidYMid slice">'+
    '<path fill="#f2bc82" d="M0 0H360V73H0z"/><circle cx="238" cy="33" r="23" fill="#ffefbb"/>'+
    '<path fill="#8d7377" d="M0 24l42-12 44 14 53-12 63 17 26 6 36-6 68-14 28 14v42H0z"/>'+
    '<path fill="#425269" d="M0 19l60 12 30-7 32 12 53-7 60 17 64-12 61-16v55H0z"/>'+
    '<path fill="'+(full?'#467683':'#be8359')+'" d="M0 40Q130 48 360 38V73H0z"/>'+
    '<path stroke="#f8d59c" stroke-width="2" d="M215 47h46m-55 5h37m-9 5h16m-30 6h21m-9 6h9M63 47h45m148 11h20m35-8h14"/>'+
    '<path fill="#242a40" d="M0 38h153v6H0zM45 31h5v32h-5zm49-2h6v32h-6zm50-5h6v39h-6zM10 19L31 5l23 14h-6v20H15V19z"/>'+
    '<path stroke="#242a40" stroke-width="3" d="M48 33Q80 49 97 30Q125 45 147 26M48 44l46 17m-46 0 46-17"/>'+
    '<path fill="#ffda91" d="M24 21h7v8h-7zM34 21h6v8h-6z"/>'+
    (full?'<path fill="#242a40" d="M270 50h53l-9 7h-35zm23-21h2v21h-2z"/><path fill="#fff0d6" d="M297 31l14 16h-14z"/>':'')+'</svg>';
}
export function landingPanel(w:World,p:Person,archive=false){
  let html='';
  for(const r of w.regions){
    const s=r.landing;
    if(!s&&(archive||p.location!==r.id||w.year-p.born<16))continue;
    if(s&&(!landingFamily(w,s).has(p.id)||s.end&&!archive))continue;
    const btn=(act:string,text:string)=>'<button data-landing="'+act+'" data-place="'+esc(r.id)+'" data-year="'+w.year+'">'+text+'</button>';
    let body='',head='';
    if(!s){
      const list=guests(w,p);
      if(!list.length)continue;
      body='<p>В поле, в двух часах от дома, стоит пристань. На свае девять зарубок. Рядом надпись «Когда вернётся река, успеем взять что-то одно».</p>'+
        '<label>С кем дать обещание<select>'+list.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+'</option>').join('')+'</select></label>'+
        '<small>До разлива девять лет. Одно обещание на регион · 10 энергии.</small>'+
        (available(w,p)&&!w.pending&&p.needs.energy>=10?btn('people','Вывести людей')+btn('chest','Сберечь книги'):'<p>Понадобятся свобода и 10 энергии.</p>');
    }else{
      const age=w.year-s.start,can=!archive&&available(w,p)&&!w.pending,here=can&&r.id===p.location;
      head=s.end?' · финал':age?' · год '+age+' из 9':' · обещание';
      body='<b>'+s.start+' г. · «'+plan(s.aim)+'»</b><p>До возвращения воды оставалось девять лет.</p>';
      if(s.reply)body+='<article><b>'+s.reply.year+' г. · '+(s.reply.manual?'Личный ответ':'Вести из семьи')+'</b><p>'+answers[s.reply.choice]+'</p></article>';
      else if(can&&p.id===s.kin)body+='<p>Ответь до '+(s.start+2)+' г.</p>'+(here?btn('stay','Остаться у пристани'):'')+btn('map','Отправить карту')+btn('no','Вернуть ключ');
      else body+='<small>Вести от родных в '+(s.start+2)+' г. Учитываются доверие, обида и расстояние.</small>';
      if(s.reply&&age<2)body+='<small>Начало работ · '+(s.start+2)+' г.</small>';
      if(s.work)body+='<article><b>'+s.work.year+' г. · '+(s.work.manual?'Помощь семьи':'Решение близкого')+'</b><p>'+(s.work.aim==='people'?'Уложены мостки с поручнем.':'Сундук удержат на воде бочки.')+'</p></article>';
      else if(age>=2&&age<6){
        body+='<small>До '+(s.start+6)+' г. можно поработать на пристани за 8 энергии. Затем близкие решат, кому выйти на берег.</small>';
        if(here&&p.needs.energy>=8&&!(s.kin===p.id&&s.reply?.choice==='no'))body+=btn('people','Настелить мостки')+btn('chest','Укрепить сундук');
        else if(!archive)body+='<small>Нужен свободный участник семьи на месте с 8 энергии, который не вернул ключ.</small>';
      }else if(age>=6)body+='<p>Никто не вышел строить переправу.</p>';
      if(s.extra)body+='<p>'+s.extra.year+' г. · Запасной плот готов.</p>';
      else if(canExtend(s,age)){
        body+='<small>До '+(s.start+9)+' г. другой член семьи может связать второй плот, чтобы спасти и людей, и книги.</small>';
        if(here&&p.id!==s.work!.by&&p.needs.energy>=12)body+=btn('extra','Связать плот · 12 энергии');
      }
      if(s.end)body+='<article><b>'+s.end.year+' г. · Возвращение воды</b><p>'+stories[s.end.kind]+'</p><small>Опасность −'+s.end.safer+' · достаток +'+s.end.richer+'</small></article>';
      else body+='<small>Разлив в '+(s.start+9)+' г. Подготовку может продолжить потомок.</small>';
    }
    html+='<details class="box landing" data-landing-home="'+esc(r.id)+'"><summary>'+title+head+'<small>'+esc(r.name)+'</small></summary>'+picture(!!s?.end)+body+'</details>';
  }
  return html;
}

export function validateLandings(w:World){
  const fail=()=>{throw Error('Повреждена история пристани');};
  function valid(id:number,year:number){
    const p=w.people.get(id);
    return p&&Number.isSafeInteger(year)&&year>=p.born+16&&year<=Math.min(p.died??Infinity,w.year);
  }
  for(const r of w.regions){
    const s=r.landing;
    if(s===undefined)continue;
    if(!s||s.region!==r.id||!valid(s.kin,s.start)||!valid(s.founder,s.start)||s.founder===s.kin||
       !validAim(s.aim)||!Number.isFinite(s.trust)||s.trust<35||s.trust>100)return fail();
    const p=w.people.get(s.founder)!,q=w.people.get(s.kin)!;
    if(!p.parents.includes(q.id)&&!p.children.includes(q.id)&&!p.parents.some(id=>q.parents.includes(id)))return fail();
    const age=w.year-s.start,ans=s.reply,a=s.work,x=s.extra,e=s.end,allowed=landingFamily(w,s);
    if(ans===undefined){if(age>=2)return fail();}
    else if(!ans||typeof ans.manual!=='boolean'||typeof ans.choice!=='string'||!Object.prototype.hasOwnProperty.call(answers,ans.choice)||
      !Number.isSafeInteger(ans.year)||ans.year<s.start||ans.year>w.year||
      (ans.manual?ans.year>=s.start+2||!valid(q.id,ans.year)||!['stay','map','no'].includes(ans.choice):
        ans.year!==s.start+2||(ans.choice==='gone'?(q.died??Infinity)>ans.year:(q.died??Infinity)<ans.year)))return fail();
    if(a!==undefined&&(!a||!allowed.has(a.by)||!valid(a.by,a.year)||!validAim(a.aim)||
      typeof a.manual!=='boolean'||(a.manual?a.year<s.start+2||a.year>=s.start+6:a.year!==s.start+6)||
      a.by===s.kin&&ans?.choice==='no'))return fail();
    if(age>=6&&!a?s.vacant!==s.start+6:s.vacant!==undefined)return fail();
    if(x!==undefined&&(!x||!a||!allowed.has(x.by)||a.by===x.by||!valid(x.by,x.year)||!aid(s)||
      x.year<s.start+6||x.year>=s.start+9))return fail();
    if(age<9){if(e!==undefined)return fail();continue;}
    if(!e||e.kind!==ending(s)||e.year!==s.start+9)return fail();
    const max=gains(e.kind);
    if(!Number.isFinite(e.safer)||!Number.isFinite(e.richer)||e.safer<0||e.richer<0||
       e.safer>max.safer||e.richer>max.richer)return fail();
  }
}

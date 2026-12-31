import {issueSeal} from './nightWatch';
import {inheritVolumes} from './lichArchive';
import {inheritAssets} from './assets';
import {inheritCompanions} from './companions';
import {offers} from './assetMarket';
import {loanBreakdown,settleLoan} from './life';
import {transferBusiness} from './markets';
import {nature} from './lineage';
import type { Person,World } from './types';
import { clamp,fmtMoney } from './core';

export type Kin={person:Person;up:number;down:number;path:number[];label:string;spouse?:boolean};

function term(up:number,down:number,m:boolean):string {
  if(!up && !down)return 'это ты';
  if(!down)return up===1?(m?'отец':'мать'):'пра'.repeat(Math.min(5,up-2))+(m?'дедушка':'бабушка')+(up>7?' ('+up+' поколений)':'');
  if(!up)return down===1?(m?'сын':'дочь'):'пра'.repeat(Math.min(5,down-2))+(m?'внук':'внучка')+(down>7?' ('+down+' поколений)':'');
  const degree=Math.min(up,down),diff=Math.abs(up-down);
  const stem=['','','двоюродн','троюродн','четвероюродн','пятиюродн'][degree];
  const prefix=degree===1?'':stem?stem+(m?'ый ':'ая '):degree+'-юродн'+(m?'ый ':'ая ');
  if(!diff)return prefix+(m?'брат':'сестра');
  if(diff===1)return prefix+(up>down?(m?'дядя':'тётя'):(m?'племянник':'племянница'));
  if(diff===2 && degree===1)return up>down?(m?'двоюродный дедушка':'двоюродная бабушка'):(m?'внучатый племянник':'внучатая племянница');
  return 'Боковая ветвь · ↑'+up+' ↓'+down;
}

// Идём вверх к общим предкам, затем только вниз. Супруг не соединяет два чужих рода.
export function relatives(w:World,p:Person):Map<number,Kin>{
  const found=new Map<number,Kin>();
  const queue:Kin[]=[{person:p,up:0,down:0,path:[p.id],label:'это ты'}];
  const expanded=new Set<number>();
  for(let i=0;i<queue.length;i++){
    const r=queue[i],x=r.person;
    if(!found.has(x.id))found.set(x.id,r);
    if(!r.down){
      for(const id of x.parents){
        const y=w.people.get(id);
        if(!y||r.path.includes(id)||expanded.has(id))continue;
        expanded.add(id);
        queue.push({person:y,up:r.up+1,down:0,path:[...r.path,id],label:term(r.up+1,0,y.gender==='m')});
      }
    }
    if(found.get(x.id)!==r)continue;
    for(const id of x.children){
      const y=w.people.get(id);
      if(!y||found.has(id)||r.path.includes(id))continue;
      queue.push({person:y,up:r.up,down:r.down+1,path:[...r.path,id],label:term(r.up,r.down+1,y.gender==='m')});
    }
  }
  for(const id of [...p.spouseIds,...(p.widowed??[])]){
    const y=w.people.get(id);
    if(y && y.id!==p.id)found.set(id,{person:y,up:0,down:0,path:[p.id,id],spouse:true,label:y.gender==='m'?'супруг':'супруга'});
  }
  return found;
}

export function successors(w:World,p:Person,kin=relatives(w,p)):Person[]{
  const order=(r:Kin)=>r.spouse?1:!r.up?0:r.up+r.down+2;
  return [...kin.values()].filter(r=>r.person.id!==p.id && r.person.died==null && r.person.ghostOf==null)
    .sort((a,b)=>order(a)-order(b)||a.down-b.down||a.person.born-b.person.born||a.person.id-b.person.id).map(r=>r.person);
}

export function continuationFamily(w:World,p:Person):Map<number,Kin>{
  if(p.died!=null && p.race==='ghost' && p.ghostOf!=null){
    const original=w.people.get(p.ghostOf);
    if(original?.died!=null)return relatives(w,original);
  }
  return relatives(w,p);
}

export function switchHero(w:World,id:number):boolean{
  const cur=w.playerId==null?null:w.people.get(w.playerId),next=w.people.get(id);
  if(!cur||!next||cur===next||next.died!=null||w.pending||!continuationFamily(w,cur).has(id))return false;
  cur.isPlayer=false;
  next.isPlayer=true;
  w.playerId=id;
  w.playerDead=false;
  return true;
}

export function repairKin(w:World):void{
  for(const p of w.people.values()){
    p.parents=[...new Set(p.parents)];p.children=[...new Set(p.children)];p.spouseIds=[...new Set(p.spouseIds)];
    for(const id of p.parents){
      const a=w.people.get(id)!;
      if(!a.children.includes(p.id))a.children.push(p.id);
    }
    for(const id of p.children){
      const c=w.people.get(id)!;
      if(!c.parents.includes(p.id))c.parents.push(p.id);
    }
    for(const id of p.spouseIds){
      if(id===p.id)throw Error('Ошибка супружеской связи');
      const spouse=w.people.get(id)!;
      if(p.died!=null && spouse.died==null){
        spouse.widowed=[...new Set([...(spouse.widowed??[]),p.id])];
      }else if(!spouse.spouseIds.includes(p.id))spouse.spouseIds.push(p.id);
    }
  }
  for(const p of w.people.values())if(p.died==null){
    p.spouseIds=p.spouseIds.filter(id=>w.people.get(id)?.died==null);
  }
  // Топологическая сортировка без рекурсии даже на длинной родословной.
  const degrees=new Map<number,number>(),roots:Person[]=[];
  for(const p of w.people.values()){degrees.set(p.id,p.parents.length);if(!p.parents.length)roots.push(p);}
  for(let i=0;i<roots.length;i++)for(const id of roots[i].children){
    const left=degrees.get(id)!-1;degrees.set(id,left);
    if(!left)roots.push(w.people.get(id)!);
  }
  if(roots.length!==w.people.size)throw Error('Обнаружен цикл в родословной');
}

export function inheritancePlan(w:World,p:Person){
  const kids=p.children.map(id=>w.people.get(id)).filter((x):x is Person=>!!x&&x.died==null&&x.ghostOf==null);
  const chosen=w.people.get(w.wills[String(p.id)]);
  const valid=chosen && chosen.died==null && chosen.ghostOf==null && chosen!==p && relatives(w,p).has(chosen.id) ? chosen : null;
  const primary=valid ?? kids[0] ?? successors(w,p)[0];
  return {kids,valid,primary};
}

export function distribute(w:World,p:Person,contested:boolean):void{
  const loanSummary=settleLoan(w,p);
  const {kids,valid,primary}=inheritancePlan(w,p);
  const petSummary=inheritCompanions(w,p,primary);
  if(!primary){const closed=transferBusiness(w,p);const n=inheritAssets(w,p);const assets=n?' Имущество без наследника: '+n+'.':'';if(petSummary||closed||assets)p.bio.push({year:w.year,text:(petSummary+closed+assets).trim()});return;}
  // Клятва 1.18.61 могла остаться без материальной печати.
  issueSeal(w,p);
  inheritVolumes(w,p,primary);
  const heirs=[primary,...kids.filter(x=>x!==primary)];
  const contestedWill=!!valid && heirs.length>1 && contested;
  if(contestedWill){
    w.history.push({year:w.year,type:'Наследство',title:'Спор о наследстве '+p.surname,text:'Суд разделил деньги поровну.',people:heirs.map(x=>x.id)});
    for(const h of heirs.slice(1)){
      const rel=h.rels.find(x=>x.with===primary.id);
      if(rel)rel.grudge=clamp(rel.grudge+35);
      else h.rels.push({with:primary.id,type:'rival',trust:5,affection:0,respect:0,jealousy:20,grudge:35,fear:0,loyalty:0,attraction:0,since:w.year,knowledge:'documents',met:false});
    }
  }
  if(p.nature?.ending||p.nature?.bequest?.length){
    const target=nature(primary);
    target.bequest=[...new Set([...(target.bequest??[]),...(p.nature.bequest??[]),...(p.nature.ending?[p.id]:[])])];
    p.nature.bequest=[];
    primary.bio.push({year:w.year,text:'Получено запечатанное письмо рода. Его можно открыть с 14 лет.'});
  }
  if(p.nature?.duties?.length){
    const target=nature(primary);
    (target.duties??=[]).push(...p.nature.duties);
    p.nature.duties=[];
    primary.bio.push({year:w.year,text:'Вместе с наследством перешли обязанности перед Двором Бездны.'});
  }
  const estate=p.money+p.bank+(p.nature?.hoard??0);
  if(p.nature)p.nature.hoard=0;
  const amounts=splitMoney(estate,heirs.length,!!valid&&!contestedWill);
  const parts=heirs.map((h,i)=>{
    const amount=amounts[i];
    h.money+=amount;
    h.bio.push({year:w.year,text:`Наследство от ${p.name} ${p.surname} · ${fmtMoney(amount)}.`});
    return `${h.name} ${h.surname} · ${fmtMoney(amount)}`;
  });
  const relics:string[]=[];
  for(const id of p.artifacts){
    const a=w.artifacts.get(id);if(!a)continue;
    a.ownerId=primary.id;a.region=null;relics.push(a.name);
    if(a.watch)a.history.push({year:w.year,holderId:primary.id,text:'Печать перешла по наследству.'});
    else a.history.push({year:w.year,text:`От ${p.name} ${p.surname} к ${primary.name} ${primary.surname}`});
    if(!primary.artifacts.includes(id))primary.artifacts.push(id);
  }
  const inherited=inheritAssets(w,p,primary);
  const businesses=transferBusiness(w,p,primary);
  const summary=parts.join(' • ')+(relics.length||inherited?`. ${primary.name} получает владения (${inherited})${relics.length?' и реликвии — '+relics.join(', '):''}.`:'');
  p.estate={total:estate,summary:summary+businesses+loanSummary+petSummary};
  p.money=0;p.bank=0;p.artifacts=[];p.properties=[];
  w.history.push({year:w.year,type:'Наследство',title:`Наследство · ${p.name} ${p.surname}`,text:summary+businesses+loanSummary+petSummary,people:[p.id,...heirs.map(h=>h.id)]});
}

// Обход родительских связей, включая приёмных родителей. Вторая ветвь
// семьи может снова вести к тому же предку.
export function ancestors(w:World,p:Person){
  const found=new Set(p.parents);
  for(const id of found)for(const parent of w.people.get(id)?.parents??[])found.add(parent);
  found.delete(p.id);
  return found;
}

// Проверка при знакомстве не требует обхода тысяч потомков каждого предка.
export function related(w:World,a:Person,b:Person):boolean{
  if(a.id===b.id||a.spouseIds.includes(b.id))return true;
  const seen=ancestors(w,a);seen.add(a.id);
  const branch=new Set([b.id]);
  for(const id of branch){
    if(seen.has(id))return true;
    for(const parent of w.people.get(id)?.parents??[])branch.add(parent);
  }
  return false;
}


function splitMoney(total:number,count:number,prefer:boolean){
 if(!count)return [];
 if(count===1)return [total];
 const main=prefer?Math.round(total*.7):Math.floor(total/count);
 const share=Math.floor((total-main)/(count-1));
 return Array.from({length:count},(_,i)=>i===0?main:i===count-1?total-main-share*(i-1):share);
}
export function estateFunds(w:World,p:Person){
 const refund=offers(w).reduce((sum,o)=>sum+(o.listing.bid?.personId===p.id?o.listing.bid.amount:0),0);
 const loan=loanBreakdown(p,refund);
 return {refund,loan};
}

export function cashPlan(w:World,p:Person,plan=inheritancePlan(w,p),funds=estateFunds(w,p)){
 const {primary,kids,valid}=plan;
 const heirs=primary?[primary,...kids.filter(x=>x!==primary)]:[];
 const {refund,loan}=funds;
 const normal=splitMoney(loan.estate,heirs.length,!!valid);
 const disputed=valid&&heirs.length>1?splitMoney(loan.estate,heirs.length,false):undefined;
 return {loan,refund,heirs,normal,disputed};
}

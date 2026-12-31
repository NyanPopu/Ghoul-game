import type {World,Person} from './types';
import type {Venture} from './enterprise';
import type {OwnedAsset} from './assets';
import {PROPERTY_BY_ID} from './data';

export const depotSpace=30;
export function depotOwner(w:World,a:OwnedAsset){
 const id=a.owners[a.owners.length-1]?.id;
 return w.people.get(id)?.ventures?.find(v=>v.detail?.depotId===a.id);
}
export function fitsDepot(w:World,v:Venture,a:OwnedAsset){
 return ['n_mill','o_shop'].includes(a.catalogId)&&a.status==='owned'&&!a.listing&&!a.stored&&
  a.madeYear<=w.year&&a.condition>=25&&PROPERTY_BY_ID.get(a.catalogId)?.region===v.region;
}
export function sites(w:World,p:Person,v:Venture){
 return (p.assetRecords??[]).filter(a=>fitsDepot(w,v,a)&&!depotOwner(w,a));
}
export function releaseDepot(v:Venture){
 const d=v.detail;
 if(!d?.depotId)return;
 delete d.depotId;
 if(d.stock>v.level*60)d.excess=d.stock-v.level*60;
}
export function detachSite(w:World,a:OwnedAsset){
 const v=depotOwner(w,a);
 if(v)releaseDepot(v);
 const e=tenant(w,a);if(e)delete e.homeId;
}
export function validateDepot(w:World,p:Person,v:Venture,assigned:Set<number>){
 const d=v.detail!;
 if(d.depotId!==undefined){
  const a=p.assetRecords?.find(x=>x.id===d.depotId);
  if(!a||!fitsDepot(w,v,a)||assigned.has(a.id)||d.excess!==undefined)throw Error('Неверная привязка склада');
  assigned.add(a.id);
 }
 if(d.excess!==undefined&&(!Number.isSafeInteger(d.excess)||d.excess<1||d.excess>depotSpace||d.excess!==d.stock-v.level*60))
  throw Error('Некорректный избыток запасов');
}

export function tenant(w:World,a:OwnedAsset){
 const owner=w.people.get(a.owners[a.owners.length-1]?.id);
 for(const v of owner?.ventures??[]){
  const e=v.detail?.staff.find(x=>x.homeId===a.id);
  if(e)return e;
 }
}
export function fitsHome(w:World,v:Venture,a:OwnedAsset){
 const d=PROPERTY_BY_ID.get(a.catalogId);
 return !!d&&['house','flat'].includes(d.kind)&&d.region===v.region&&
  !['n_mill','o_shop'].includes(a.catalogId)&&a.status==='owned'&&!a.listing&&!a.stored&&
  a.madeYear<=w.year&&a.condition>=25&&!depotOwner(w,a);
}
export function homes(w:World,p:Person,v:Venture){
 return (p.assetRecords??[]).filter(a=>fitsHome(w,v,a)&&!tenant(w,a));
}

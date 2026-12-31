import type {Person} from './types';
import type {Alias,KeptName} from './witness';

// Подписавшись своим именем, герой не создаёт прежнее имя и не обновляет дату документов.
export type IdentityRecord=Alias|KeptName;
export function latestRecord(p:Person):IdentityRecord|undefined{
  const a=p.nature?.formerNames,b=p.nature?.keptNames;
  const last=a?.[a.length-1],kept=b?.[b.length-1];
  return !kept||last&&last.year>kept.year?last:kept;
}
export function recordAt(p:Person,year:number){
  return p.nature?.formerNames?.find(x=>x.year===year)??p.nature?.keptNames?.find(x=>x.year===year);
}
export function identityRecords(p:Person):IdentityRecord[]{
  return [...(p.nature?.formerNames??[]),...(p.nature?.keptNames??[])].sort((a,b)=>a.year-b.year);
}

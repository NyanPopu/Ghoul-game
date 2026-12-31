import {post,socialYear,validateSocial,type Social} from './networks';
import type {World,Person} from './types';
import {clamp,fmtMoney} from './core';
import {eraOfYear} from './data';
import {noteLife} from './life';
export type Publicity={social?:Social;fame:number;audience:number;revenue:number;private:boolean;actionYear?:number;privacyYear?:number;works:number};
export function getPublicity(p:Person):Publicity{return p.publicity??{fame:0,audience:0,revenue:0,private:false,works:0};}
const scale=(w:World)=>w.year>=2000?1000:w.year>=1900?150:w.year>=1800?50:15;
export function publicityAction(w:World,p:Person,act:string){
 const n=getPublicity(p);
 if(act.startsWith('post-')){
  const result=post(w,p,n,act.slice(5));
  if(n.social)n.audience=Math.round(n.fame*n.fame*scale(w)/100);
  return result;
 }
 if(p.died!=null||w.pending||(p.jailedUntil??0)>w.year||w.year-p.born<16)return 'Публичная жизнь доступна с 16 лет на свободе';
 if(act==='privacy'){
  if(n.privacyYear===w.year)return 'Режим публичности меняется раз в год';
  n.private=!n.private;n.privacyYear=w.year;p.publicity=n;
  if(n.private)p.stats.suspicion=clamp(p.stats.suspicion-4);
  return noteLife(w,p,n.private?'Уход от публичности.':'Возвращение к публике.');
 }
 if(n.private)return 'Сначала вернись к публичности';
 if(n.actionYear===w.year)return 'Публичное действие уже выполнено в этом году';
 if(p.needs.energy<14)return 'Нужно 14 энергии';
 let cost=0,points=0,desc='';
 if(act==='show'){
  cost=300;points=7+Math.round((p.stats.beauty+p.stats.influence)/20)+(p.job==='artist'?4:0);desc='Публичное выступление';
 }else if(act==='publish'){
  if(p.stats.intelligence<40)return 'Нужен интеллект 40+';
  cost=600;points=8+Math.round(p.stats.intelligence/12);desc='Опубликован труд';n.works++;
 }else if(act==='benefit'){
  cost=1200;points=15;desc='Благотворительная встреча';
 }else if(act==='interview'){
  if(n.fame<35)return 'Приглашение доступно при известности 35+';
  points=15+Math.round(p.stats.influence/20);desc=w.year>=1900?'Интервью':'Встреча с хронистом';
 }else return 'Неизвестное действие';
 if(p.money<cost){if(act==='publish')n.works--;return 'Нужно '+fmtMoney(cost);}
 p.money-=cost;p.needs.energy-=14;n.fame=clamp(n.fame+points);n.audience=Math.round(n.fame*n.fame*scale(w)/100);n.actionYear=w.year;p.publicity=n;
 if(act==='benefit'){p.rep.people=clamp(p.rep.people+8);p.stats.reputation=clamp(p.stats.reputation+5);}
 if(p.race!=='human')p.stats.suspicion=clamp(p.stats.suspicion+(act==='interview'?8:4));
 p.needs.mood=clamp(p.needs.mood+5);
 return noteLife(w,p,desc+' · известность +'+points+'.');
}
export function tickPublicity(w:World,p:Person){
 const n=p.publicity;if(!n)return;
 const {paid,boost}=socialYear(w,p,n);
 if(n.private){n.fame=clamp(n.fame-9);p.stats.suspicion=clamp(p.stats.suspicion-3);}
 else{
  n.fame=clamp(n.fame+boost-(n.actionYear===w.year-1||n.social?.channels.some(c=>c.last===w.year-1)?2:6)-(p.stats.suspicion>80?8:0));
  if(n.fame>=40&&p.race!=='human')p.stats.suspicion=clamp(p.stats.suspicion+3);
 }
 n.audience=Math.round(n.fame*n.fame*scale(w)/100);
 n.revenue=!n.private&&n.fame>=40&&(p.jailedUntil??0)<=w.year?Math.round((n.fame-35)*35*eraOfYear(w.year).tech):0;
 n.revenue+=paid;
 if(n.revenue){p.money+=n.revenue;if(p.isPlayer)noteLife(w,p,'Доход от известности · '+fmtMoney(n.revenue)+'.');}
}
export function validatePublicity(w:World,p:Person){
 const n=p.publicity;if(n===undefined)return;
 validateSocial(w,p,n?.social);
 const integer=(a:unknown,min:number,max:number)=>typeof a==='number'&&Number.isSafeInteger(a)&&a>=min&&a<=max;
 if(!n||!Number.isFinite(n.fame)||n.fame<0||n.fame>100||!integer(n.audience,0,10000000)||!integer(n.revenue,0,1000000)||typeof n.private!=='boolean'||!integer(n.works,0,1000000)||
 ![n.actionYear,n.privacyYear].every(x=>x===undefined||integer(x,p.born,w.year)))throw Error('Повреждены сведения об известности');
}

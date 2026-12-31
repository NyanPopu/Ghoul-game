                                          
import {clamp} from './core.mjs';
import {noteLife} from './life.mjs';
                                           

export const networks=[
 {id:'fb',name:'Facebook',start:2004,age:16,label:'Написать пост',energy:5,skill:'reputation',reach:90},
 {id:'yt',name:'YouTube',start:2005,age:13,label:'Снять видео',energy:12,skill:'intelligence',reach:210},
 {id:'ig',name:'Instagram',start:2010,age:13,label:'Выложить фото',energy:7,skill:'beauty',reach:140},
 {id:'tt',name:'TikTok',start:2016,age:13,label:'Снять клип',energy:9,skill:'agility',reach:190},
 {id:'of',name:'OnlyFans',start:2016,age:18,label:'Выпустить эксклюзив',energy:8,skill:'influence',reach:60}
]         ;
                                     
                                                                          
                                                    
export const thresholds=[100,1000,10000,100000,1000000,10000000];
export const rewards=[3,6,10,14,18,24];
const cap=100000000;
export const total=(s        )=>s?.channels.reduce((sum,c)=>sum+c.followers,0)??0;
const tier=(count       )=>thresholds.filter(t=>count>=t).length;
export function socialBlock(w      ,p       ,n          ,d        ){
 if(w.year<d.start||w.year-p.born<d.age||p.died!=null||w.pending||(p.jailedUntil??0)>w.year)return 'Публикация недоступна';
 if(n.private)return 'Вернись к публичности';
 const c=n.social?.channels.find(x=>x.id===d.id);
 if(c?.last===w.year)return 'Уже опубликовано';
 if(p.needs.energy<d.energy)return 'Мало энергии';
 return '';
}
export function post(w      ,p       ,n          ,id       ){
 const d=networks.find(x=>x.id===id);
 if(!d)return 'Нет такой сети';
 const error=socialBlock(w,p,n,d);
 if(error)return error;
 const s       =n.social??={channels:[],peak:0};
 let c=s.channels.find(x=>x.id===d.id);
 if(!c){c={id:d.id,followers:0,last:w.year,posts:0};s.channels.push(c);}
 const fresh=Math.round(d.reach*(1+(p.stats[d.skill]+n.fame)/100));
 const gain=Math.min(cap-c.followers,fresh+Math.floor(c.followers*(c.last===w.year-1 ? .46 : .2)));
 c.followers+=gain;c.last=w.year;c.posts++;p.needs.energy-=d.energy;
 const count=total(s),bonus=rewards.slice(tier(s.peak),tier(count)).reduce((a,b)=>a+b,0);
 s.peak=Math.max(count,s.peak);
 const before=n.fame;
 n.fame=clamp(n.fame+bonus);
 p.publicity=n;
 if(p.race!=='human')p.stats.suspicion=clamp(p.stats.suspicion+1);
 return noteLife(w,p,d.name+' · +'+gain.toLocaleString('ru-RU')+' подписчиков'+(n.fame>before?' · известность +'+(n.fame-before):'')+'.');
}
export function socialYear(w      ,p       ,n          ){
 if(!n.social)return {paid:0,boost:0};
 let active=0,paid=0;
 for(const c of n.social.channels){
  if(n.private||c.last<w.year-1){c.followers=Math.floor(c.followers*.9);continue;}
  active+=c.followers;
  if(c.id==='of'&&(p.jailedUntil??0)<=w.year)paid=Math.min(50000,c.followers*2);
 }
 return {paid,boost:2*tier(active)};
}
export function validateSocial(w      ,p       ,s        ){
 if(s===undefined)return;
 const bad=()=>{throw Error('Повреждены данные соцсетей')};
 if(!s||!Array.isArray(s.channels)||!s.channels.length||s.channels.length>networks.length)bad();
 const seen=new Set();
 for(const c of s.channels){
  const d=networks.find(x=>x.id===c?.id);
  if(!d||seen.has(c.id)||!Number.isSafeInteger(c.followers)||c.followers<0||c.followers>cap||
    !Number.isSafeInteger(c.last)||c.last>w.year||!Number.isSafeInteger(c.posts)||c.posts<1||
    c.last-c.posts+1<Math.max(p.born+d.age,d.start))bad();
  seen.add(c.id);
 }
 if(!Number.isSafeInteger(s.peak)||s.peak<total(s)||s.peak>s.channels.length*cap)bad();
}

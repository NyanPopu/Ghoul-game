import {canBuyNew} from './assets';
import {PROPERTY_BY_ID} from './data';

// Коды без разделителей сохраняются в расчёте рейса.
const rates:[string,number,number][]=[
 ['wagon',10,1],['coach',10,1],['car',10,1],['modern_car',10,1],
 ['aether',10,.9],['portal',10,.8],['broom',5,.75],['horse',5,.85],
 ['steam',10,.95],['bicycle',5,.72],['bike',5,.8],['modern_bike',5,.78],['drone',5,.7]
];
export function carriers(year:number){
 if(year<1200)return [{code:"porters",name:"Артель носильщиков",capacity:10,rate:1}];
 return rates.flatMap(([id,capacity,rate])=>{
  const item=PROPERTY_BY_ID.get('v_'+id)!;
  return canBuyNew(year,item)?[{code:id.replace('_',''),name:item.name,capacity,rate}]:[];
 });
}

import { clamp, fmtMoney } from './core';
import { nature } from './lineage';
import { noteLife } from './life';
import type { Person, World } from './types';

export const cacheRegions = ['northwood','blackforest','forgotten'] as const;
const capacity = 3;
const price = 100;
const shelfLife = 3;

export interface WinterCache {
  region: string;
  stored: number[];
}

function liveYears(world: World, cache: WinterCache): number[] {
  return cache.stored.filter(year=>world.year-year<shelfLife);
}

export function localStock(world:World,person:Person){
  const cache=person.nature?.winterCaches?.find(place=>place.region===person.location);
  return cache?liveYears(world,cache).length:0;
}

function local(world: World, person: Person): string {
  if (person.race!=='wendigo' || person.died!=null || world.pending ||
      (person.jailedUntil??0)>world.year) return 'Тайник сейчас недоступен';
  if (world.year-person.born<12) return 'Доступно с 12 лет';
  if (!cacheRegions.some(region=>region===person.location)) return 'В этом регионе нет подходящего места для тайника';
  return '';
}

export function cacheGate(world: World, person: Person, action: 'store'|'take'): string {
  const blocked=local(world,person);
  if (blocked) return blocked;
  const state=person.nature;
  const count=localStock(world,person);
  if (action==='store') {
    if (state?.cacheDepositYear===world.year) return 'Запасы уже пополнены в этом году';
    if (count>=capacity) return 'Тайник полон';
    if (person.money<price || person.needs.energy<5) return 'Нужно '+fmtMoney(price)+' и 5 энергии';
  } else {
    if (state?.cacheUseYear===world.year) return 'Запасы уже использованы в этом году';
    if (!count) return 'В тайнике нет свежих припасов';
    if (person.gauges.hunger<=0) return 'Голод уже утолён';
  }
  return '';
}

export function pruneCaches(world: World, person: Person): void {
  if (!person.nature?.winterCaches) return;
  for (const cache of person.nature.winterCaches) cache.stored=liveYears(world,cache);
  person.nature.winterCaches=person.nature.winterCaches.filter(cache=>cache.stored.length);
}

export function useCache(world: World, person: Person, action: 'store'|'take'): string {
  if(action==='take'){
    const served=takePortion(world,person,22);
    if(typeof served==='string')return served;
    return noteLife(world,person,'Припасы из тайника · голод −'+served.relief+'.');
  }
  const blocked=cacheGate(world,person,action);
  if (blocked) return blocked;
  const state=nature(person);
  pruneCaches(world,person);
  const caches=state.winterCaches??=[];
  let cache=caches.find(place=>place.region===person.location);
  if (!cache) { cache={region:person.location,stored:[]}; caches.push(cache); }
  cache.stored.push(world.year);
  state.cacheDepositYear=world.year;
  person.money-=price;
  person.needs.energy-=5;
  return noteLife(world,person,'Зимний тайник пополнен · '+fmtMoney(price)+'.');
}

// Общая трапеза и обычная порция используют один запас и одну отметку года.
export function takePortion(world:World,person:Person,size:11|22){
  const blocked=cacheGate(world,person,'take');
  if(blocked)return blocked;
  pruneCaches(world,person);
  const state=nature(person);
  const cache=state.winterCaches!.find(c=>c.region===person.location)!;
  const stored=cache.stored.shift()!;
  pruneCaches(world,person);
  state.cacheUseYear=world.year;
  const relief=Math.min(size,person.gauges.hunger);
  person.gauges.hunger=clamp(person.gauges.hunger-relief);
  return {stored,relief};
}

export function validateCaches(world: World, person: Person): void {
  const n=person.nature;
  const deposits=n?.cacheDepositYear, used=n?.cacheUseYear, caches=n?.winterCaches;
  const end=person.died??world.year;
  const date=(year: unknown)=>typeof year==='number' && Number.isSafeInteger(year) && year>=person.born+12 && year<=end;
  if (deposits===undefined && used===undefined && caches===undefined) return;
  const invalid=()=>{throw Error('Повреждены сведения о зимних тайниках');};
  if (person.race!=='wendigo' || !date(deposits) || used!==undefined && !date(used)) invalid();
  const regions=new Set<string>(), years=new Set<number>();
  if (caches!==undefined && (!Array.isArray(caches) || caches.length>cacheRegions.length ||
    caches.some(cache=>{
      if(!cache || !cacheRegions.some(region=>region===cache.region) || regions.has(cache.region) ||
        !Array.isArray(cache.stored) || !cache.stored.length || cache.stored.length>capacity) return true;
      regions.add(cache.region);
      return cache.stored.some((year,index)=>{
        if (!date(year) || year>deposits! || years.has(year) || index>0 && year<=cache.stored[index-1]) return true;
        years.add(year);
        return false;
      });
    }))) invalid();
  pruneCaches(world,person);
}

export function cachePanel(world: World, person: Person, esc: (value: string)=>string): string {
  if (person.race!=='wendigo') return '';
  const rows=cacheRegions.map(region=>{
    const cache=person.nature?.winterCaches?.find(place=>place.region===region);
    const stock=cache?liveYears(world,cache):[];
    const name=world.regions.find(place=>place.id===region)?.name??region;
    return '<div class="mini">'+esc(name)+' · '+stock.length+'/'+capacity+
      (stock.length?' · первая порча в '+(stock[0]+shelfLife)+' г.':'')+'</div>';
  }).join('');
  const store=cacheGate(world,person,'store'), take=cacheGate(world,person,'take');
  return '<details id="winter-cache" class="box"><summary>Зимние тайники</summary>'+rows+
    '<p class="mini">Припасы хранятся три года. В каждом тайнике три места. Сначала расходуется старый запас.</p>'+
    '<button id="cache-store"'+(store?' disabled':'')+'>Пополнить местный тайник · '+fmtMoney(price)+' · −5 энергии</button>'+
    (store?'<div class="mini">'+esc(store)+'</div>':'')+
    '<button id="cache-take"'+(take?' disabled':'')+'>Достать припасы · до −22 голода</button>'+
    (take?'<div class="mini">'+esc(take)+'</div>':'')+'</details>';
}

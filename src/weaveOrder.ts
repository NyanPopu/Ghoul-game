import { clamp, fmtMoney } from './core';
import { nature } from './lineage';
import { noteLife } from './life';
import { getRel } from './model';
import type { Person, World } from './types';

const products = {
  cloth: { name:'Лунное полотно', silk:18, energy:10, price:420 },
  banner: { name:'Паутина для знамени', silk:30, energy:15, price:720 },
} as const;
type Product = keyof typeof products;
export interface WeaveOrder {
  clientId: number;
  product: Product;
  region: string;
  opened: number;
  crafterMoves: number;
  clientMoves: number;
}

function endReason(world: World, maker: Person, order: WeaveOrder): string {
  const client=world.people.get(order.clientId);
  if (!client || client.died!=null || maker.died!=null) return 'Участник заказа умер';
  if (world.year>order.opened+2) return 'Срок заказа истёк';
  if (client.location!==order.region || maker.location!==order.region ||
      client.nature?.weaveMoves!==order.clientMoves || maker.nature?.weaveMoves!==order.crafterMoves) return 'Один из участников переехал';
  return '';
}

export function pruneWeaveOrder(world: World, maker: Person): void {
  const order=maker.nature?.weaveOrder;
  if (!order) return;
  const reason=endReason(world,maker,order);
  if (!reason) return;
  delete maker.nature!.weaveOrder;
  noteLife(world,maker,'Ткацкий заказ закрыт · '+reason+'.');
}

function gate(world: World, maker: Person): string {
  if (maker.race!=='arachne' || maker.died!=null || world.pending ||
      (maker.jailedUntil??0)>world.year) return 'Мастерская сейчас недоступна';
  if (world.year-maker.born<16) return 'Доступно с 16 лет';
  if (!maker.nature?.haven?.includes(maker.location)) return 'Нужно собственное убежище в регионе';
  return '';
}

function customers(world: World, maker: Person): Person[] {
  return maker.rels.filter(link=>link.met).map(link=>world.people.get(link.with))
    .filter((client):client is Person=>!!client && client!==maker && client.died==null && client.location===maker.location &&
      world.year-client.born>=16 && (client.jailedUntil??0)<=world.year &&
      client.money>=products.cloth.price && getRel(client,maker.id)?.met===true && (getRel(client,maker.id)?.trust??0)>=25);
}

export function openWeaveOrder(world: World, maker: Person, clientId:number, product:string): string {
  pruneWeaveOrder(world,maker);
  const denied=gate(world,maker);
  if (denied) return denied;
  if (maker.nature?.weaveOrder) return 'Сначала закончи действующий заказ';
  if (maker.nature?.weaveOpenedYear===world.year) return 'В этом году заказ уже принят';
  if (!Object.prototype.hasOwnProperty.call(products,product)) return 'Выбери изделие';
  const item=products[product as Product];
  const client=customers(world,maker).find(person=>person.id===clientId);
  if (!client || client.money<item.price) return 'Заказчик недоступен или у него не хватает денег';
  const n=nature(maker);
  const other=nature(client);
  n.weaveOpenedYear=world.year;
  n.weaveOrder={clientId,product:product as Product,region:maker.location,opened:world.year,
    crafterMoves:n.weaveMoves??=0,clientMoves:other.weaveMoves??=0};
  return noteLife(world,maker,'Принят заказ «'+item.name+'» · '+client.name+'. Сдать в '+(world.year+1)+'–'+(world.year+2)+' гг.');
}

export function closeWeaveOrder(world: World, maker:Person, cancel=false): string {
  const order=maker.nature?.weaveOrder;
  if (!order) return 'Нет действующего заказа';
  const reason=endReason(world,maker,order);
  if (reason) { pruneWeaveOrder(world,maker);return 'Заказ закрыт · '+reason; }
  const denied=gate(world,maker);
  if (denied) return denied;
  if(cancel){
    delete maker.nature!.weaveOrder;
    return noteLife(world,maker,'Ткацкий заказ отменён.');
  }
  if(world.year<=order.opened)return 'Заказ можно сдать со следующего года';
  const client=world.people.get(order.clientId)!;
  const item=products[order.product];
  if(client.money<item.price || (client.jailedUntil??0)>world.year) return 'Заказчик недоступен для оплаты';
  if(maker.gauges.web<item.silk || maker.needs.energy<item.energy) return 'Для сдачи нужны паутина и энергия по смете';
  maker.gauges.web-=item.silk;
  maker.needs.energy-=item.energy;
  client.money-=item.price;
  maker.money+=item.price;
  maker.stats.reputation=clamp(maker.stats.reputation+3);
  delete maker.nature!.weaveOrder;
  noteLife(world,client,'Получено изделие «'+item.name+'» · оплачено '+fmtMoney(item.price)+'.');
  return noteLife(world,maker,'Сдано изделие «'+item.name+'» · получено '+fmtMoney(item.price)+'.');
}

export function validateWeaveOrder(world: World, maker: Person): void {
  const n=maker.nature;
  const invalid=()=>{throw Error('Повреждены сведения о ткацком заказе');};
  const moveCount=(n:unknown)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0;
  if (n?.weaveMoves!==undefined && !moveCount(n.weaveMoves)) invalid();
  const year=n?.weaveOpenedYear;
  if (year!==undefined && (maker.race!=='arachne' || !Number.isSafeInteger(year) ||
      year<maker.born+16 || year>(maker.died??world.year))) invalid();
  const order=n?.weaveOrder;
  if (order===undefined) return;
  const client=order && world.people.get(order.clientId);
  if (!order || year===undefined || order.opened!==year || !client || client===maker ||
      order.opened<client.born+16 || order.opened>(client.died??world.year) ||
      !Object.prototype.hasOwnProperty.call(products,order.product) ||
      !world.regions.some(region=>region.id===order.region) ||
      !moveCount(order.crafterMoves) || !moveCount(order.clientMoves) ||
      order.crafterMoves>(n?.weaveMoves??-1) || order.clientMoves>(client.nature?.weaveMoves??-1)) invalid();
  if (endReason(world,maker,order)) delete n!.weaveOrder;
}

export function weavePanel(world:World,maker:Person,esc:(value:string)=>string):string {
  if(maker.race!=='arachne')return '';
  const base='<details id="weave-shop" class="box"><summary>Ткацкие заказы</summary>';
  const denied=gate(world,maker);
  const order=maker.nature?.weaveOrder;
  if(order){
    const client=world.people.get(order.clientId);
    const item=products[order.product];
    const reason=endReason(world,maker,order);
    return base+'<p class="mini">'+esc(item.name)+' · '+esc(client?.name??'Заказчик')+' · '+fmtMoney(item.price)+
      ' · −'+item.silk+' паутины · −'+item.energy+' энергии · '+(order.opened+1)+'–'+(order.opened+2)+' гг.</p>'+
      '<button id="weave-finish"'+(reason||denied||world.year<=order.opened?' disabled':'')+'>Сдать заказ</button>'+
      '<button id="weave-cancel"'+(!reason&&denied?' disabled':'')+'>Закрыть заказ</button>'+
      (reason||denied?'<p class="mini">'+esc(reason||denied)+'</p>':'')+'</details>';
  }
  const buyers=denied?[]:customers(world,maker);
  const unavailable=denied||(maker.nature?.weaveOpenedYear===world.year?'В этом году заказ уже принят':'');
  if(unavailable||!buyers.length)return base+'<p class="mini">'+esc(unavailable||'Нужен знакомый житель от 16 лет с доверием 25+ и деньгами.')+'</p></details>';
  return base+'<p class="mini">Оплата после сдачи. Срок — два года. Переезд или смерть закрывают заказ.</p>'+
    '<label>Заказчик<select id="weave-client">'+buyers.map(client=>'<option value="'+client.id+'">'+esc(client.name+' '+client.surname)+'</option>').join('')+'</select></label>'+
    '<label>Изделие<select id="weave-product">'+Object.entries(products).map(([id,item])=>'<option value="'+id+'">'+esc(item.name)+
    ' · '+fmtMoney(item.price)+' · −'+item.silk+' паутины</option>').join('')+'</select></label><button id="weave-open">Принять заказ</button></details>';
}

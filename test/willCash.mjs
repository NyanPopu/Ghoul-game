import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {purchaseAsset,ownedAssets,sellAsset,assetSale,assetValue,assetAge,manageAsset,usable} from '../src/assets.mjs'
import {offers,offerPrice,buyUsed,listAsset,cancelOffer,bidAsset,nextBid,highBid,sellerNet,tickAssetMarket,seedMarkets} from '../src/assetMarket.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {killPerson,yearTick} from '../src/sim.mjs'
import {PROPERTY_BY_ID} from '../src/data.mjs'
const quiet={next:()=>0,range:(a)=>a,int:(a)=>a,pick:a=>a[0],chance:()=>false}
const eager={...quiet,next:()=>.99,chance:()=>true}
function setup(year=1550){
 const w=makeWorld(97);w.year=year;w.flags.worldStart=year
 const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:year-25,region:'northwood',isPlayer:true,gender:'f'}),q=makePerson(w,rng,{race:'vampire',born:year-35,region:'northwood',gender:'m'})
 w.playerId=p.id;p.money=1000000;q.money=1000000;p.stats.health=q.stats.health=100;
 for(const r of w.regions)w.flags['marketSeeded_'+r.id]=true
 return {w,p,q,rng}
}
import {cashPlan,distribute} from '../src/family.mjs';
import {cancelMarketForDeath} from '../src/assetMarket.mjs';
for(const mode of ['ordinary','will','court','debt','only']){
 const {w,p,q,rng}=setup();
 const kids=Array.from({length:mode==='only'?1:3},()=>spawnChild(w,rng,p,null,{born:1548,region:p.location}));
 if(mode!=='ordinary')w.wills[p.id]=kids.at(-1).id;
 purchaseAsset(w,q,'v_broom');const a=q.assetRecords[0];listAsset(w,q,a.id+':auction');bidAsset(w,p,a.id+':min');
 p.money=83;p.bank=152;p.nature={...p.nature,hoard:91};
 p.life={...p.life,loan:{remaining:a.listing.bid.amount+(mode==='debt'?500:211),installment:100,opened:w.year,missed:0}};
 const before=serializeWorld(w),plan=cashPlan(w,p);
 assert.equal(serializeWorld(w),before);assert.equal(plan.refund,a.listing.bid.amount);
 assert.equal(plan.loan.estate,mode==='debt'?0:115);
 const expected=mode==='court'?plan.disputed:plan.normal;
 if(mode==='court')assert.deepEqual(expected,[38,38,39]);
 if(mode==='will')assert.deepEqual(expected,[81,17,17]);
 const cash=plan.heirs.map(h=>h.money);
 cancelMarketForDeath(w,p);distribute(w,p,mode==='court');
 assert.deepEqual(plan.heirs.map((h,i)=>h.money-cash[i]),expected);
 assert.equal(p.estate.total,plan.loan.estate);
}
console.log('Доли, округление, ставки, кредит, сокровища и суд OK')

import type {Person,World} from './types';
import {fmtMoney} from './core';

// Снимок исключительно автоматического годового перехода, не текущего кошелька.
const cashLabels = {
  wages:'Зарплата', pension:'Пенсия', payroll:'Работа на предприятии',
  business:'Бизнес · чистый денежный результат', assets:'Доход имущества',
  upkeep:'Обслуживание имущества', publicity:'Доход от известности',
  living:'Еда и повседневные расходы', pets:'Содержание питомцев', family:'Помощь родным и встречи', loan:'Платежи по кредиту',
  market:'Торговля и ставки', estate:'Наследство и расчёты при смерти',
} as const;
type CashKind=keyof typeof cashLabels;
const keys=Object.keys(cashLabels) as CashKind[];
export type AnnualFinance = Record<CashKind,number> & {
  waivedRent?:number;housingSaved?:number;familyVet?:number;familyFood?:number;
  year:number; openingCash:number; closingCash:number; openingBank:number; closingBank:number;
  bankYield:number; otherCash:number; otherBank:number;
};
export function openAnnualFinance(w:World){
  const reports=new Map<number,AnnualFinance>();
  for(const p of w.people.values()){
    if(p.died!=null){delete p.annualFinance;continue;}
    reports.set(p.id,{
      year:w.year+1, openingCash:p.money, closingCash:p.money, openingBank:p.bank, closingBank:p.bank,
      wages:0,pension:0,payroll:0,business:0,assets:0,upkeep:0,publicity:0,living:0,pets:0,family:0,loan:0,
      market:0,estate:0,bankYield:0,otherCash:0,otherBank:0,
    });
  }
  return reports;
}
export function recordFamilyExpense(report:AnnualFinance|undefined,amount:number,kind?:'vet'|'food'){
 if(!report)return;
 report.family-=amount;
 if(kind==='vet')report.familyVet=(report.familyVet??0)+amount;
 if(kind==='food')report.familyFood=(report.familyFood??0)+amount;
}
export function closeAnnualFinance(w:World,reports:Map<number,AnnualFinance>){
  for(const [id,r] of reports){
    const p=w.people.get(id);
    if(!p)continue;
    r.closingCash=p.money;r.closingBank=p.bank;
    r.otherCash=r.closingCash-r.openingCash-keys.reduce((sum,k)=>sum+r[k],0);
    r.otherBank=r.closingBank-r.openingBank-r.bankYield;
    p.annualFinance=r;
  }
}
export function validateAnnualFinance(p:Person,year:number){
  const r=p.annualFinance;
  if(r===undefined)return;
  // Старые отчёты уже включают эти расходы в прочие. Не пересчитываем прошлое.
  if(r&&typeof r==='object'&&r.family===undefined)r.family=0;
  const numberFields=[...keys,'openingCash','closingCash','openingBank','closingBank','bankYield','otherCash','otherBank'] as const;
  const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER;
  const near=(a:number,b:number)=>Math.abs(a-b)<0.00001+Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))*16;
  if(!r||!Number.isSafeInteger(r.year)||r.year<=p.born||r.year>Math.min(year,p.died??year)||
    [r.waivedRent,r.housingSaved].some(x=>x!==undefined&&(!finite(x)||x<0))||
    [r.familyVet,r.familyFood].some(x=>x!==undefined&&(!Number.isSafeInteger(x)||x<=0))||
    (r.familyVet??0)+(r.familyFood??0)>-r.family||r.family>0||numberFields.some(k=>!finite(r[k]))||
    !near(r.closingCash-r.openingCash,keys.reduce((sum,k)=>sum+r[k],r.otherCash))||
    !near(r.closingBank-r.openingBank,r.bankYield+r.otherBank))throw Error('Повреждён годовой финансовый отчёт');
}
const signed=(n:number)=>(n>0?'+':'')+fmtMoney(n);
export function annualFinancePanel(p:Person){
  const r=p.annualFinance;
  const row=(name:string,value:string)=>'<div class="kv"><span>'+name+'</span><b>'+value+'</b></div>';
  if(!r)return '<div class="box" id="annual-finance"><div class="boxtitle">Годовой финансовый отчёт</div><div class="muted">Появится после следующего годового перехода.</div></div>';
  return `<details class="box" id="annual-finance"><summary class="boxtitle">Годовой отчёт · ${r.year} г. · ${signed(r.closingCash-r.openingCash+r.closingBank-r.openingBank)}</summary>
    <div class="muted">Автоматические расчёты при переходе к ${r.year} году. Последующие действия и решения не изменяют этот снимок.</div>
    ${r.waivedRent!==undefined||r.housingSaved!==undefined?
      '<div class="depot"><b>Служебное жильё</b>'+
      (r.waivedRent!==undefined?row('Недополученная аренда',fmtMoney(r.waivedRent)):'')+
      (r.housingSaved!==undefined?row('Экономия на проживании',fmtMoney(r.housingSaved)):'')+
      '<div class="mini">Для справки. В балансе учтены только фактические доходы и расходы.</div></div>':''}
    ${row('Наличные на начало',fmtMoney(r.openingCash))}
    ${keys.map(k=>r[k]===0?'':row(cashLabels[k],signed(r[k]))+(k==='family'?
      (r.familyVet?row('Из них · ветеринар для родных',signed(-r.familyVet)):'')+
      (r.familyFood?row('Из них · корм для родных',signed(-r.familyFood)):''):'')).join('')}
    ${row('Прочие расчёты наличными',signed(r.otherCash))}
    ${row('Наличные на конец',fmtMoney(r.closingCash))}
    ${row('Изменение наличных',signed(r.closingCash-r.openingCash))}
    ${row('Вклад на начало',fmtMoney(r.openingBank))}
    ${row('Проценты и кризисы',signed(r.bankYield))}
    ${row('Прочие изменения вклада',signed(r.otherBank))}
    ${row('Вклад на конец',fmtMoney(r.closingBank))}
    ${row('Изменение вклада',signed(r.closingBank-r.openingBank))}
  </details>`;
}

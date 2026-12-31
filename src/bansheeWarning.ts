import {beginVision,visionFor,visionView,visionBook,hearWarning,visionRescue,validateVisions} from './bansheeVision';
import { getRel } from './model';
import { nature } from './lineage';
import { noteLife } from './life';
import type { Person, World } from './types';

export interface Warning {
  sourceId: number;
  region: string;
  issued: number;
}
const sensitivity = 18;
const energy = 8;
const dangerMinimum = 40;

function active(world: World, person: Person): Warning | undefined {
  const warning = person.nature?.warning;
  if (!warning || warning.issued > world.year || warning.issued + 1 < world.year ||
      person.died != null || warning.region !== person.location) return;
  const source = world.people.get(warning.sourceId);
  return source?.race === 'banshee' && source.died == null ? warning : undefined;
}

function gate(world: World, seer: Person): string {
  if (world.playerId!==seer.id || world.people.get(seer.id)!==seer || seer.race !== 'banshee' || seer.died != null || world.pending ||
      (seer.jailedUntil??0)>world.year) return 'Предупреждение сейчас недоступно';
  if (world.year-seer.born < 14) return 'Доступно с 14 лет';
  if (seer.nature?.warningIssuedYear === world.year) return 'Предупреждение уже дано в этом году';
  const region = world.regions.find(place=>place.id===seer.location);
  if (!region || region.danger < dangerMinimum) return 'Нужен регион с опасностью 40+';
  if (seer.needs.energy<energy || seer.gauges.sens<sensitivity) return 'Нужно 18 чувствительности и 8 энергии';
  return '';
}

function candidates(world: World, seer: Person): Person[] {
  const v=visionFor(seer,world.year);
  return seer.rels.filter(link=>link.met).map(link=>world.people.get(link.with))
    .filter((person): person is Person=>!!person && person!==seer && person.died==null && person.born<=world.year &&
      person.location===seer.location &&
      (!v||(v.end?v.target!==person.id:v.target===person.id&&v.region===seer.location)) && getRel(person,seer.id)?.met===true && !active(world,person));
}

export function readVision(w:World,p:Person,id:number){
  const reason=gate(w,p);
  if(reason)return reason;
  const q=candidates(w,p).find(person=>person.id===id);
  if(!q)return 'Знакомый недоступен.';
  return beginVision(w,p,q);
}

export function giveWarning(world: World, seer: Person, targetId: number): string {
  const denied=gate(world,seer);
  if (denied) return denied;
  const person=candidates(world,seer).find(candidate=>candidate.id===targetId);
  if (!person) return 'Нужен знакомый житель этого региона без действующего предупреждения';
  seer.needs.energy-=energy;
  seer.gauges.sens-=sensitivity;
  nature(seer).warningIssuedYear=world.year;
  nature(person).warning={sourceId:seer.id,region:seer.location,issued:world.year};
  const v=visionFor(seer,world.year);
  const reaction=v&&!v.end&&v.target===person.id?hearWarning(world,seer,person,v):'';
  noteLife(world,person,'Получено предупреждение об опасности до конца '+(world.year+1)+' г.');
  return noteLife(world,seer,'Предупреждение · №'+person.id+' до конца '+(world.year+1)+' г.'+reaction);
}

export function expireWarning(world: World, person: Person): void {
  if (person.nature?.warning && !active(world,person)) delete person.nature.warning;
}

export function relocateWithWarning(person: Person, region: string): void {
  if (person.nature?.warning && person.nature.warning.region!==region) delete person.nature.warning;
  if (person.location!==region && person.nature?.weaveMoves!==undefined) person.nature.weaveMoves++;
  person.location=region;
}

export function spendWarning(world: World, person: Person, incident: 'road'|'faction', clash?:[number,number]): string | undefined {
  const warning=active(world,person);
  if (!warning) return;
  delete person.nature!.warning;
  const source=world.people.get(warning.sourceId)!;
  const detail=incident==='road'?'опасности на дороге':'опасности из-за конфликта фракций';
  const reaction=visionRescue(world,source,person,warning.issued,incident,clash);
  const result='Удалось избежать '+detail+' благодаря предупреждению.'+(reaction?' '+reaction:'');
  world.history.push({year:world.year,type:'Предупреждение банши',title:'Предупреждение сработало',
    text:result,people:[source.id,person.id],...(reaction?{vision:{issued:warning.issued,region:warning.region,...(clash?{sides:[...clash]}:{})}}:{})});
  if (world.history.length>4000) world.history.splice(0,1500);
  noteLife(world,source,result);
  noteLife(world,person,result);
  return result;
}

export function validateWarning(world: World, person: Person): void {
  validateVisions(world,person);
  const state=person.nature;
  const maximum=person.died??world.year;
  const issued=state?.warningIssuedYear;
  const invalid=()=>{throw Error('Повреждены сведения о предупреждении банши');};
  if (issued!==undefined && (person.race!=='banshee' || !Number.isSafeInteger(issued) ||
      issued<person.born+14 || issued>maximum)) invalid();
  const warning=state?.warning;
  if (warning===undefined) return;
  if (!warning || !Number.isSafeInteger(warning.sourceId) ||
      !Number.isSafeInteger(warning.issued) || warning.issued<person.born || warning.issued>maximum ||
      !world.regions.some(region=>region.id===warning.region)) invalid();
  const source=world.people.get(warning.sourceId);
  if (!source || source===person || source.race!=='banshee' || warning.issued<source.born+14 ||
      warning.issued>(source.died??world.year)) invalid();
  expireWarning(world,person);
}

export function warningPanel(world: World, person: Person, esc: (value: string)=>string): string {
  const warning=active(world,person);
  if (person.race!=='banshee' && !warning) return '';
  const message=warning?'<p class="mini">Полученное предупреждение действует до конца '+(warning.issued+1)+
    ' г.: предотвращает одну дорожную опасность или местное происшествие фракций. Переезд снимает его.</p>':'';
  if (person.race!=='banshee') return '<div class="box" id="banshee-warning">'+message+'</div>';
  const denied=gate(world,person);
  const known=denied?[]:candidates(world,person);
  const v=visionFor(person,world.year);
  return '<details id="banshee-warning" class="box"><summary>Предупреждение банши</summary>'+message+
    (v?visionView(world,person,v):'')+
    (known.length?'<label>Знакомый житель<select id="warning-target">'+known.map(target=>
      '<option value="'+target.id+'">'+esc(target.name+' '+target.surname)+'</option>').join('')+'</select></label>'+
      (!v?'<p class="mini">Можно предупредить сразу или сначала заглянуть в стекло. Видение одно в год, до конца года оно связано с выбранным жителем.</p>'+
        '<button id="read-vision"'+(person.gauges.afterlife<8?' disabled':'')+'>Прочесть знак · −8 связи с потусторонним</button>':'')+
      '<button id="warn-resident">Предупредить · −18 чувствительности · −8 энергии</button>':
      '<p class="mini">'+esc(denied||(v?.end?.kind==='silent'?'Можно предупредить другого знакомого.':'Нужен знакомый житель без предупреждения.'))+'</p>')+
    visionBook(world,person)+'</details>';
}

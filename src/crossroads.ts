import { clamp } from './core';
import { addRel, ageOf, makePerson } from './model';
import type { World, Person, GameEvent, RngLike } from './types';
import type { Rng } from './core';

const scenes = {
  vampire: {
    title: 'Портрет в ратуше', gauge: 'thirst', change: -30,
    text: 'На портрете двухсотлетней давности у тебя за спиной стоит точная копия тебя. Мира замечает родовой перстень. От волнения возвращается жажда.',
    choice: 'Выпить запас крови из фляги', result: 'Жажда отступила. Мира заметила герб на фляге.',
    later: 'На обороте портрета обнаружилась подпись твоего предка. За ней — адрес тайного архива.'
  },
  werewolf: {
    title: 'Полнолуние на выпускном', gauge: 'control', change: 24,
    text: 'За окнами зала встаёт полная луна. Сквозь музыку ты слышишь каждое сердцебиение. «У тебя глаза золотые», — шепчет Мира.',
    choice: 'Выйти на воздух и найти запах леса', result: 'Дрожь отступает. Теперь ты умеешь возвращать контроль через знакомый запах.',
    later: 'У дверей школы остался волчий след. Стая зовёт тебя на первую совместную охоту.'
  },
  banshee: {
    title: 'Колокол без языка', gauge: 'afterlife', change: 20,
    text: 'Старая звонница молчит уже век. Но ты слышишь три удара и видишь, как под ногами Миры ломается мост над рекой.',
    choice: 'Проверить опоры моста', result: 'Под перилами обнаружилась трещина. Переход закрыли до весны.',
    later: 'В камне старого моста нашли поминальную табличку с твоей фамилией. Одна дата на ней ещё впереди.'
  },
  wendigo: {
    title: 'Ужин у погасшего очага', gauge: 'hunger', change: -35,
    text: 'Мира делит с тобой последний хлеб в занесённой снегом сторожке. Голод лишь крепнет. Во льду на окне проступает знак проклятия.',
    choice: 'Повторить узор на снегу', result: 'Лёд вобрал часть голода. На ладони остался знак.',
    later: 'Снег снова лёг тем же узором. На этот раз он ведёт к дому человека, сумевшего снять проклятие.'
  }
};

export function crossroads(w: World,p: Person,resume?: string): GameEvent|null {
  const scene=scenes[p.race as keyof typeof scenes];
  if (!scene) return null;
  const key='cross_'+p.id;
  const age=ageOf(w,p);
  const witness=()=>w.people.get(Number(w.flags[key+'_npc']));
  const remember=(path:string,trust:number,rng:RngLike):string[]=>{
    const friend=makePerson(w,rng as Rng,{race:'human',gender:'f',born:p.born,region:p.location,name:'Мира',surname:'Ланская'});
    w.flags[key+'_npc']=friend.id;
    w.flags[key]=path;
    w.flags[key+'_due']=w.year+2;
    addRel(p,friend,w.year,{affection:20,trust});
    addRel(friend,p,w.year,{affection:20,trust});
    friend.memories.push(`${w.year} · ${scene.title} · ${p.name} ${p.surname}`);
    return ['Мира Ланская запомнила эту встречу.'];
  };
  if (!w.flags[key] && (resume ? resume==='cross_start' : age===16)) return {
    id:'cross_start', title:scene.title, text:()=>scene.text,
    options:[
      {label:'Рассказать Мире правду',hint:'Доверие ценой подозрений',apply:(_,r)=>{
        p.stats.suspicion=clamp(p.stats.suspicion+7);
        p.needs.mood=clamp(p.needs.mood+10);
        return ['Теперь у тебя есть союзница.',...remember('truth',40,r)];
      }},
      {label:scene.choice,apply:(_,r)=>{
        p.gauges[scene.gauge]=clamp(p.gauges[scene.gauge]+scene.change);
        return [scene.result,...remember('instinct',12,r)];
      }},
      {label:'Попробовать сохранить самообладание',hint:'Шанс зависит от самоконтроля',apply:(_,r)=>{
        const success=r.chance(p.stats.selfControl/100);
        if(success)p.stats.selfControl=clamp(p.stats.selfControl+8);
        else p.stats.suspicion=clamp(p.stats.suspicion+15);
        return [success?'Тебе удалось скрыть свою природу.':'Свидетели заподозрили неладное.',...remember(success?'calm':'panic',success?15:-8,r)];
      }},
      {label:'Попросить наставника о помощи',hint:'Урок стоит $200',needs:{money:200},apply:(_,r)=>{
        p.money-=200;p.stats.magic=clamp(p.stats.magic+6);
        return ['Наставник научил тебя удерживать силу.',...remember('mentor',20,r)];
      }}
    ]
  };
  if (w.flags[key] && w.flags[key]!=='done' && (resume ? resume==='cross_return' : w.year>=Number(w.flags[key+'_due']))) {
    const friend=witness();
    const ally=friend && friend.died==null && w.flags[key]==='truth';
    return {
      id:'cross_return', title:'Записка из прошлого',
      text:()=>scene.later+(ally?' Мира сдержала обещание и ждёт у ворот.':' В конверте лежит карта без подписи.'),
      options:[
        {label:ally?'Вместе с Мирой пойти по следу':'Пойти по следу в одиночку',apply:()=>{
          w.flags[key]='done';
          p.stats.xp+=ally?90:45;
          p.needs.energy=clamp(p.needs.energy-(ally?5:20));
          p.secrets.push(scene.later);
          if(ally && friend){ addRel(friend,p,w.year,{loyalty:35});friend.memories.push('Мы прошли по следу вместе.'); }
          return [ally?'Мира прикрыла тебя. Опыт +90, энергия −5.':'Тайна записана. Опыт +45, энергия −20.'];
        }},
        {label:'Спрятать карту в семейном архиве',apply:()=>{
          w.flags[key]='done';p.rep.family=clamp(p.rep.family+12);
          w.history.push({year:w.year,type:'Род',title:scene.title,text:scene.later,people:[p.id]});
          return ['Карта останется потомкам. Репутация в семье +12.'];
        }}
      ]
    };
  }
  return null;
}

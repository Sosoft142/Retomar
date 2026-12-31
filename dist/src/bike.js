import {validBpm} from './bike-heart.js';
export const BIKE_KEY='entrelinhas-vida:bike:v1';
export const BIKE_ITEM='retomar-bike-reminder';
export const MILE=1.609344, LB=0.45359237;
export const metrics={distance:'Distância',speed:'Velocidade',rpm:'Cadência',load:'Carga',kcal:'Calorias',average:'Vel. média',total:'Tempo total',paused:'Pausas'};
export const intensity={'3.5':'Muito leve · 25–30 W','4':'Leve · 50 W','5':'Leve a moderada · 60 W','6':'Moderada a forte · 90–100 W','8':'Forte · 126–150 W'};
const warm=[5,'Aquecimento','Comece devagar e encontre um ritmo confortável.'];
const cool=[5,'Desaquecimento','Diminua a carga e desacelere aos poucos.'];
const plan=(id,name,phases)=>({id,name,phases:phases.map(([min,title,hint])=>({sec:min*60,title,hint}))});
export const plans=[
  plan('free','Nova sessão',[]),
  plan('start','Iniciante',[warm,[5,'Ritmo leve','Mantenha um giro confortável, sem se apressar.'],cool]),
  plan('steady','Condicionamento',[warm,[15,'Ritmo contínuo','Pedale em ritmo estável, mantendo a respiração confortável.'],cool]),
  plan('long','Emagrecimento',[warm,[20,'Pedal contínuo','Escolha uma carga que permita conversar. Faça pausas quando precisar.'],cool]),
  plan('interval','Intervalos · HIIT',[warm,...Array.from({length:5},(_,i)=>[[0.5,'Intervalo '+(i+1),'Acelere dentro dos seus limites.'],[1.5,'Recuperação','Volte ao giro leve.']]).flat(),cool]),
  plan('climb','Resistência progressiva',[warm,[4,'Base','Escolha uma carga leve.'],[4,'Subida','Se estiver confortável, aumente um nível.'],[4,'Topo','Mantenha ou aumente um nível, sem perder o ritmo.'],cool]),
  plan('rehab','Reabilitação',[[2,'Preparação','Siga o aquecimento orientado pelo profissional.'],[6,'Movimento assistido','Use apenas a carga e o ritmo prescritos.'],[2,'Desaquecimento','Conclua conforme a orientação recebida.']])
];
export const duration=p=>p.phases.reduce((s,f)=>s+f.sec,0);
export const initialBike=()=>({version:1,profile:{km:'km',mass:'kg',age:null,kg:null,cm:null,sex:'',level:'',fields:['distance','rpm','load','kcal'],awake:false,idle:0},
  goal:{kind:'time',value:1200,weekly:3,split:'time',step:300},plans:[],rides:[],agenda:[],live:null});
const pad=n=>String(n).padStart(2,'0');
export function day(ms=Date.now()){
  const d=new Date(ms);
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
// Session labels are derived from the full history, not persisted plan names.
const weekdays=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
export function rideTitles(rides){
  const counts=new Map(),titles=new Map();
  for(const r of [...rides].sort((a,b)=>a.start-b.start||(a.id<b.id?-1:a.id>b.id?1:0))){
    const d=new Date(r.start),hour=d.getHours();
    const turn=hour<6?'Madrugada':hour<12?'Manhã':hour<18?'Tarde':'Noite';
    const key=day(r.start)+'|'+turn,n=(counts.get(key)||0)+1;
    counts.set(key,n);
    titles.set(r.id,pad(d.getDate())+'/'+pad(d.getMonth()+1)+' · '+weekdays[d.getDay()]+' · '+turn+(n>1?' ('+n+')':''));
  }
  return titles;
}
export function local(ms=Date.now()){
  const d=new Date(ms);
  return day(ms)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
}
export function shift(date,n){
  const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return day(d);
}
export const monday=date=>shift(date,-((new Date(date+'T12:00').getDay()+6)%7));
export const sunday=date=>shift(date,-new Date(date+'T12:00').getDay());
export const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s)%60].map(pad).join(':');
export const elapsed=(r,now=Date.now())=>Math.floor((r.bank+(r.since==null?0:Math.max(0,now-r.since)))/1000);
export function toggleRide(r,now=Date.now()){
  if(r.since==null)return {...r,since:now};
  return {...r,bank:r.bank+Math.max(0,now-r.since),since:null};
}
export function phaseAt(p,sec){
  let end=0;
  for(const [index,f] of p.phases.entries()){
    end+=f.sec;
    if(sec<end)return {...f,index,remaining:end-sec};
  }
  return null;
}
// Gross standard MET cost minus predicted resting expenditure, per active minute.
// https://pacompendium.com/bicycling/ and https://pacompendium.com/corrected-mets/
export function activeCalories({kg,cm,age,sex},met,sec){
  if(!kg||!cm||!age||!sex||!met||age<19||age>59)return null;
  const rest=sex==='f'?655.0955+1.8496*cm+9.5634*kg-4.6756*age:66.473+5.0033*cm+13.7516*kg-6.755*age;
  return Math.round(Math.max(0,Number(met)*3.5*kg/200-rest/1440)*sec/60);
}
export function sampleStats(samples,key){
  const values=samples.map(s=>s[key]).filter(v=>v!=null);
  return values.length?{avg:values.reduce((a,b)=>a+b,0)/values.length,max:Math.max(...values)}:{avg:null,max:null};
}
export const average=r=>r.distance!=null&&r.active>0?r.distance*3600/r.active:null;
// Taxa descritiva do console; a duração usada exclui pausas, sem estimar gasto ausente.
export const energyRate=r=>Number.isFinite(r.kcal)&&r.kcal>=0&&Number.isFinite(r.active)&&r.active>0?r.kcal*60/r.active:null;
export const goalValue=(r,g)=>g.kind==='time'?r.active:g.kind==='distance'?r.distance:(r.kcal??r.estimate);
export function splits(r){
  const {split,step}=r.goal,rows=[];
  if(split==='time'){
    for(let at=step;at<=r.active&&rows.length<1440;at+=step)rows.push({at});
  }else if(split==='distance'){
    let n=1;
    for(const s of [...r.samples,{at:r.active,distance:r.distance}]){
      if(s.distance==null)continue;
      while(n*step<=s.distance+1e-8&&rows.length<1440)rows.push({at:s.at,distance:n++*step});
    }
  }
  return rows;
}
export function streak(rides,today=day(),weeks=false){
  const key=weeks?sunday:x=>x,step=weeks?7:1,dates=new Set(rides.map(r=>key(day(r.start))));
  let cursor=key(today),count=0;
  if(!dates.has(cursor))cursor=shift(cursor,-step);
  while(dates.has(cursor)){count++;cursor=shift(cursor,-step)}
  return count;
}
export function records(rides,measure){
  let max=0;
  return [...rides].sort((a,b)=>a.start-b.start).filter(r=>{
    const x=measure(r);if(x==null||x<=max)return false;max=x;return true;
  });
}
export function bikeAlerts(b){
  const result=b.agenda.filter(a=>a.notify).map(a=>({at:a.at,title:'Hora de pedalar.',id:a.id}));
  if(b.profile.idle&&b.rides.length&&!b.live){
    const date=new Date(b.rides.reduce((t,r)=>Math.max(t,r.start+r.total*1000),0));
    date.setDate(date.getDate()+b.profile.idle);
    result.push({at:+date,title:'Faz '+b.profile.idle+' dias que você não pedala.',id:'idle'});
  }
  return result;
}
export function readAlerts(storage,strict=false){
  try{
    const raw=storage.getItem(BIKE_KEY);if(!raw)return [];
    return bikeAlerts(validateBike(JSON.parse(raw)));
  }catch{if(strict)throw Error('Recupere os dados da bicicleta antes de atualizar os avisos.');return []}
}
export function validateBike(b){
  const check=ok=>{if(!ok)throw Error('Dados da bicicleta inválidos. Guarde uma cópia antes de restaurar.')};
  const num=(x,min=0,max=1e6)=>Number.isFinite(x)&&x>=min&&x<=max;
  const opt=(x,min,max)=>x==null||num(x,min,max);
  const str=(x,len=200)=>typeof x==='string'&&x.length<=len;
  const id=x=>str(x,90)&&/^[a-zA-Z0-9_-]+$/.test(x);
  const date=x=>Number.isSafeInteger(x)&&num(x,1,Date.UTC(2200,0,1));
  const list=xs=>Array.isArray(xs)&&new Set(xs.map(x=>x.id)).size===xs.length&&xs.every(x=>id(x.id));
  const goal=g=>['time','distance','kcal','none'].includes(g.kind)&&num(g.value,.01)&&num(g.weekly,1,99)&&['time','distance','off'].includes(g.split)&&num(g.step,.1);
  const validPlan=p=>id(p.id)&&str(p.name,60)&&p.name.trim()&&Array.isArray(p.phases)&&p.phases.length<=50&&p.phases.every(f=>Number.isInteger(f.sec)&&num(f.sec,1,86400)&&str(f.title,80)&&str(f.hint,300))&&duration(p)<=86400;
  const reading=x=>['distance','rpm','load','kcal','speed'].every(k=>opt(x[k]));
  check(b?.version===1&&(b.live===null||typeof b.live==='object')&&goal(b.goal)&&list(b.plans)&&list(b.rides)&&list(b.agenda));
  const p=b.profile;
  check(['km','mi'].includes(p.km)&&['kg','lb'].includes(p.mass)&&opt(p.kg,1,700)&&opt(p.cm,30,280)&&opt(p.age,1,120)&&['','m','f'].includes(p.sex)&&str(p.level)&&Array.isArray(p.fields)&&p.fields.length>0&&p.fields.every(k=>Object.hasOwn(metrics,k))&&typeof p.awake==='boolean'&&[0,3,5,7,14].includes(p.idle));
  check((p.trend==null||['igp','time','distance','kcal','count'].includes(p.trend))&&(p.scale==null||str(p.scale,40))&&
    (p.levelNotes==null||Array.isArray(p.levelNotes)&&p.levelNotes.length===5&&p.levelNotes.every(x=>str(x,60))));
  check((p.showWeek==null||typeof p.showWeek==='boolean')&&
    (p.weekStyle==null||['short','long','year'].includes(p.weekStyle)));
  for(const target of [p.monthTarget,p.yearTarget])if(target!=null){
    check(['count','distance','time','igp'].includes(target.kind)&&num(target.value,.01,1e7)&&
      (target.kind!=='count'||Number.isInteger(target.value))&&Object.keys(target).length===2);
  }
  const hidden=b.hiddenPlans??[];
  check(Array.isArray(hidden)&&new Set(hidden).size===hidden.length&&hidden.every(id=>plans.some(p=>p.id===id&&id!=='free')));
  check(list([...plans.filter(p=>!hidden.includes(p.id)),...b.plans])&&b.plans.every(validPlan)&&b.agenda.every(a=>date(a.at)&&validPlan(a.plan)&&typeof a.notify==='boolean'));
  for(const r of [...b.rides,...(b.live?[b.live]:[])]){
    check(id(r.id)&&date(r.start)&&validPlan(r.plan)&&goal(r.goal)&&reading(r)&&(!r.met||Object.hasOwn(intensity,r.met))&&Array.isArray(r.samples));
    if(r===b.live){
      check(num(r.bank,0,1e12)&&(r.since===null||date(r.since)));
      if(r.appointment)check(id(r.appointment.id)&&date(r.appointment.at)&&validPlan(r.appointment.plan)&&typeof r.appointment.notify==='boolean');
    }
    else check(num(r.active,1,1e9)&&num(r.total,r.active,1e9)&&str(r.notes,3000)&&str(r.mood,80)&&opt(r.effort,1,10)&&['rpmMax','speedMax','estimate','speedAvg'].every(k=>opt(r[k])));
    if(r.resistanceLevel!=null)check(Number.isInteger(r.resistanceLevel)&&num(r.resistanceLevel,1,5)&&
      ['steady','small','large'].includes(r.resistanceVariation)&&str(r.resistanceProfileId,40));
    const h=r.heart;
    if(h!=null){
      check(h&&typeof h==='object'&&!Array.isArray(h)&&r!==b.live&&
        Object.keys(h).every(k=>['mean','peak','series','seconds','stride'].includes(k))&&
        (h.mean!=null||h.peak!=null)&&(h.mean==null||validBpm(h.mean))&&
        (h.peak==null||validBpm(h.peak))&&(h.peak==null||h.mean==null||h.peak>=h.mean));
      if(h.seconds!=null||h.series!=null||h.stride!=null){
        check(Number.isInteger(h.seconds)&&num(h.seconds,1,r.active)&&validBpm(h.mean)&&validBpm(h.peak)&&
          Number.isSafeInteger(h.stride)&&h.stride>=1&&Array.isArray(h.series)&&h.series.length>0&&h.series.length<=60&&
          h.series.every(v=>v===null||validBpm(v)&&v<=h.peak));
      }
    }
    let t=0,d=0;
    for(const s of r.samples){
      check(reading(s)&&num(s.at,t,r===b.live?1e9:r.active)&&opt(s.distance,d));
      t=s.at;d=s.distance??d;
    }
    check(opt(r.distance,d));
  }
  return b;
}

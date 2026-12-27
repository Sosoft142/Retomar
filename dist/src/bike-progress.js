import {day,shift,sunday,average} from './bike.js';

export const effortNames=['','Muito fácil','Fácil','Moderado','Um pouco difícil','Difícil','Bastante difícil','Muito difícil','Extremamente difícil','Quase máximo','Máximo'];
export const levels=['','Muito leve','Leve','Intermediária','Pesada','Muito pesada'];
export const variations={steady:'Constante',small:'Pequena',large:'Grande'};
export const trends={igp:'IGP',time:'Tempo ativo',distance:'Distância',kcal:'Calorias',count:'Sessões'};

// 20 km + 60 minutos a 5/10 = 100 pontos. Distância interna sempre em km.
export function igp(r){
  if(!Number.isFinite(r.distance)||r.distance<0||!Number.isFinite(r.active)||r.active<=0||
     !Number.isFinite(r.effort)||r.effort<1||r.effort>10)return null;
  return 2.5*r.distance+r.active*r.effort/360;
}
export function aggregate(xs,key='igp'){
  const read={igp,time:r=>r.active/60,distance:r=>r.distance,kcal:r=>r.kcal,count:()=>1}[key];
  let total=0,n=0;
  for(const r of xs){const v=read(r);if(v!=null){total+=v;n++}}
  return {n,total:n?total:null,missing:xs.length-n,mean:n?total/n:null};
}
const median=xs=>{
  const a=xs.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);
  return (a[i]+a[a.length-1-i])/2;
};
const near=(a,b)=>Math.abs(a/b-1)<=.050000001;
const eligible=r=>r.distance>0&&igp(r)!=null&&r.resistanceLevel&&r.resistanceVariation;
const comparable=(r,x)=>eligible(x)&&x.start<r.start&&x.resistanceVariation===r.resistanceVariation&&
  x.resistanceProfileId===r.resistanceProfileId&&day(x.start)>=shift(day(r.start),-90);
const similar=(r,x)=>near(r.active,x.active)&&near(average(r),average(x));
const byDate=(a,b)=>b.start-a.start;
export function conditioning(r,rides){
  if(!r||!eligible(r))return null;
  const pool=rides.filter(x=>comparable(r,x)).sort(byDate);
  const same=pool.filter(x=>x.resistanceLevel===r.resistanceLevel);
  const match=same.filter(x=>similar(r,x));
  // Compara quatro registros recentes com uma base anterior e independente.
  const recent=[r,...match.slice(0,3)],base=match.slice(3);
  if(base.length>=3){
    const e=median(base.map(x=>x.effort));
    if(recent.filter(x=>x.effort<=e-1).length>=3)
      return 'Em pelo menos 3 dos últimos 4 pedais parecidos, você sentiu menos esforço.';
  }
  if(match.length>=3){
    const diff=r.effort-median(match.map(x=>x.effort));
    if(diff<=-2)return 'Você fez um pedal parecido com menos esforço.';
    if(diff>=2)return 'Este pedal pareceu mais difícil que os anteriores.';
    return 'Ritmo e esforço parecidos com os anteriores.';
  }
  const equal=same.filter(x=>x.effort===r.effort);
  const pace=equal.filter(x=>near(r.active,x.active));
  if(pace.length>=3&&average(r)>median(pace.map(average))*1.05)return 'Você pedalou mais rápido com o mesmo esforço.';
  const length=equal.filter(x=>near(average(r),average(x)));
  if(length.length>=3&&r.active>median(length.map(x=>x.active))*1.05)return 'Você manteve o ritmo por mais tempo.';
  const lighter=pool.filter(x=>similar(r,x)&&x.resistanceLevel<r.resistanceLevel&&x.effort>=r.effort);
  if(lighter.length>=3)return 'Você manteve o ritmo com a bike mais pesada, sem sentir mais esforço.';
  const harder=pool.filter(x=>near(r.active,x.active)&&x.resistanceLevel<r.resistanceLevel&&x.effort>r.effort&&average(r)>average(x)*1.05);
  if(harder.length>=3)return 'Você pedalou mais rápido com a bike mais pesada e sentiu menos esforço.';
  return null;
}

export const inRange=(rides,start,end)=>rides.filter(r=>day(r.start)>=start&&day(r.start)<=end);
export function periods(today){
  const week=sunday(today),month=today.slice(0,7)+'-01',prevEnd=shift(month,-1);
  return {week:[week,today],month:[month,today],year:[today.slice(0,4)+'-01-01',today],
    lastWeek:[shift(week,-7),shift(week,-1)],lastMonth:[prevEnd.slice(0,7)+'-01',prevEnd]};
}
export function moving(rides,today,n){
  const xs=inRange(rides,shift(today,1-n),today),stats=aggregate(xs);
  return {...stats,daily:stats.n?stats.total/n:null};
}
export function volumeChange(rides,today){
  const minutes=i=>aggregate(inRange(rides,shift(today,-6-7*i),shift(today,-7*i)),'time').total??0;
  const previous=[1,2,3,4].map(minutes);
  if(previous.filter(Boolean).length<3)return null;
  const usual=median(previous),now=minutes(0);
  return Math.abs(now-usual)>=usual*.3?{now,usual}:null;
}

// Domingo a sábado; a primeira semana é a que contém a primeira quinta-feira do ano.
// Usar a data civil local e aritmética de calendário em UTC, sem transições de horário.
export function calendarWeek(civil){
  const thursday=new Date(civil+'T00:00:00Z');
  thursday.setUTCDate(thursday.getUTCDate()+4-thursday.getUTCDay());
  const year=thursday.getUTCFullYear();
  const week=1+Math.floor((thursday.getTime()-Date.UTC(year,0,1))/604800000);
  return {year,week};
}
export function weekLabel(civil,style='short'){
  const {week,year}=calendarWeek(civil);
  const short='S'+String(week).padStart(2,'0');
  return style==='year'?year+'-'+short:style==='long'?'Semana '+week:short;
}

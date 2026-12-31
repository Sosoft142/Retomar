import {average,day,shift,sunday} from './bike.js';
import {igp,aggregate,inRange} from './bike-progress.js';

export const targetUnits={count:'Sessões',distance:'Distância (km)',time:'Tempo ativo (min)',igp:'Pontos IGP'};
export const measures={
  igp:{label:'IGP',unit:'pts',read:igp},
  pulse:{label:'FC média',unit:'bpm',read:r=>r.heart?.mean},
  peak:{label:'Pico de FC',unit:'bpm',read:r=>r.heart?.peak},
  effort:{label:'Esforço',unit:'/10',read:r=>r.effort,scale:10},
  load:{label:'Resistência',unit:'/5',read:r=>r.resistanceLevel,scale:5},
  speed:{label:'Velocidade',unit:'km/h',read:average}
};
export const median=xs=>{
  const a=xs.filter(Number.isFinite).sort((x,y)=>x-y),i=Math.floor(a.length/2);
  return a.length?(a[i]+a[a.length-1-i])/2:null;
};
const close=(a,b)=>Math.abs(a/b-1)<=.050000001;
const pulse=r=>r.heart?.mean!=null&&(!r.heart.seconds||r.heart.seconds>=.8*r.active)?r.heart.mean:null;
export function similarRides(r,rides){
  if(!r?.resistanceLevel||!r.distance||!r.active)return [];
  const since=shift(day(r.start),-90),speed=average(r);
  return rides.filter(x=>x.id!==r.id&&x.start<r.start&&day(x.start)>=since&&
    x.resistanceProfileId===r.resistanceProfileId&&x.resistanceLevel===r.resistanceLevel&&
    x.resistanceVariation===r.resistanceVariation&&x.distance>0&&
    close(r.active,x.active)&&close(speed,average(x))).sort((a,b)=>b.start-a.start);
}
export function compareRide(r,rides){
  const similar=similarRides(r,rides),hr=pulse(r);
  const paired=similar.filter(x=>pulse(x)!=null);
  const base=(hr!=null&&paired.length?paired:similar).slice(0,6);
  const stats=Object.fromEntries(Object.entries(measures).map(([k,m])=>{
    const read=k==='pulse'?pulse:m.read;
    const readings=base.map(read).filter(Number.isFinite);
    return [k,{now:read(r)??null,usual:median(readings),n:readings.length}];
  }));
  // Compare disjoint groups. A single lower pulse is not evidence of improved fitness.
  const recent=[r,...paired.slice(0,2)],previous=paired.slice(2,8);
  let trend=null;
  if(hr!=null&&previous.length>=3){
    const before=median(previous.map(pulse)),after=median(recent.map(pulse));
    const effort=group=>group.every(x=>Number.isFinite(x.effort))?median(group.map(x=>x.effort)):null;
    const nowEffort=effort(recent),oldEffort=effort(previous);
    trend={before,after,prior:previous.length,nowEffort,oldEffort,
      easier:after<before&&oldEffort!=null&&nowEffort!=null&&nowEffort<=oldEffort};
  }
  return {stats,base,trend,similar:similar.length,paired:paired.length};
}
export function regularity(rides,today){
  const start=sunday(today);
  return Array.from({length:4},(_,i)=>{
    const from=shift(start,7*(i-4));
    const sessions=inRange(rides,from,shift(from,6));
    return {from,n:sessions.length,days:new Set(sessions.map(r=>day(r.start))).size};
  });
}
export function personalBests(rides){
  const categories=[['Maior distância',r=>r.distance,'km'],['Mais tempo ativo',r=>r.active/60,'min'],
    ['Maior IGP',igp,'pts'],['Maior velocidade média',r=>r.active>=1200?average(r):null,'km/h']];
  return categories.flatMap(([label,read,unit])=>{
    let best=null,score=0;
    for(const r of rides){
      const v=read(r);
      if(v>0&&(v>score||v===score&&r.start<best.start)){best=r;score=v}
    }
    return best?[{label,score,unit,ride:best}]:[];
  });
}
export function targetProgress(rides,today,target,year=false){
  const from=year?today.slice(0,4)+'-01-01':today.slice(0,7)+'-01';
  const {total,missing}=aggregate(inRange(rides,from,today),target.kind);
  return {value:total??0,missing,goal:target.value,kind:target.kind};
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {initialBike,plans,validateBike} from '../dist/src/bike.js';
import {igp} from '../dist/src/bike-progress.js';
import {readBpm,addRate,heartSummary,heartMonitor} from '../dist/src/bike-heart.js';
import {compareRide,regularity,personalBests,targetProgress} from '../dist/src/bike-training.js';

const ride=(i,mean=140)=>({id:'r'+i,start:+new Date(2026,11,20+i,12),active:3600,total:3600,
  plan:plans[0],goal:initialBike().goal,notes:'',mood:'',samples:[],distance:20,effort:5,
  resistanceLevel:3,resistanceVariation:'steady',resistanceProfileId:'Vymo V100',heart:{mean,peak:160}});
test('batimentos opcionais, pico do pedal e referência de 100 pontos',()=>{
  for(const heart of [undefined,{mean:135},{peak:175},{mean:150,peak:150}]){
    const r={...ride(1),heart};
    validateBike({...initialBike(),rides:[r]});
    assert.equal(igp(r),100);
  }
  for(const heart of [{},{mean:140,peak:139},{mean:0},{peak:301},{mean:123.4},{mean:120,seconds:100}]){
    assert.throws(()=>validateBike({...initialBike(),rides:[{...ride(1),heart}]}));
  }
  for(const monthTarget of [{kind:'count',value:1.5},{kind:'time',value:0},{kind:'other',value:1}]){
    const b=initialBike();b.profile.monthTarget=monthTarget;assert.throws(()=>validateBike(b));
  }
});
test('condicionamento compara grupos distintos com esforço e FC suficientes',()=>{
  const xs=[145,150,145,130,131,125].map((v,i)=>ride(i,v)),last=xs[5];
  const {trend,base}=compareRide(last,xs);
  assert.equal(trend.before,145);assert.equal(trend.after,130);assert.equal(trend.easier,true);
  assert.equal(base.length,5);
  assert.equal(compareRide(last,xs.slice(1)).trend,null);
  xs[4].effort=7;last.effort=6;
  assert.equal(compareRide(last,xs).trend.easier,false);
  xs[4].heart.seconds=2879;assert.equal(compareRide(last,xs).trend,null);
  xs[4].heart.seconds=2880;assert.ok(compareRide(last,xs).trend);
  const old=xs.map(r=>({...r,heart:undefined}));
  assert.equal(compareRide(old[5],old).stats.pulse.usual,null);
  assert.equal(compareRide(old[5],old).stats.effort.usual,5);
});
test('outro perfil, variação, nível, data, velocidade ou tempo excluem a sessão',()=>{
  const last=ride(5);
  for(const patch of [{resistanceProfileId:'B'},{resistanceVariation:'small'},{resistanceLevel:2},
    {active:4100,distance:22.78},{distance:23},{start:ride(-100).start},{start:ride(6).start}]){
    assert.equal(compareRide(last,[{...ride(1),...patch}]).similar,0);
  }
});
test('regularidade em semanas completas, metas por calendário e recordes',()=>{
  const xs=[ride(-21),ride(0),ride(1),ride(9),ride(14)],today='2026-12-31';
  assert.deepEqual(regularity(xs,today).map(w=>w.n),[1,0,0,2]);
  assert.equal(targetProgress(xs,today,{kind:'count',value:10}).value,3);
  assert.equal(targetProgress(xs,today,{kind:'distance',value:100},true).value,80);
  assert.equal(targetProgress(xs,today,{kind:'time',value:200}).value,180);
  assert.equal(targetProgress(xs,today,{kind:'igp',value:300}).value,300);
  const records=personalBests([ride(1),{...ride(2),active:30,distance:1}]);
  assert.equal(records.length,4);assert.equal(records.find(r=>r.unit==='km/h').score,20);
});
const packet=(...bytes)=>new DataView(Uint8Array.from(bytes).buffer);
test('Bluetooth ignora contato ausente, pacotes incompletos e segundos repetidos',()=>{
  assert.equal(readBpm(packet(6,120)),120);assert.equal(readBpm(packet(1,4,1)),260);
  for(const p of [packet(4,120),packet(1,10),packet(0,0),packet(1,255,1)])assert.equal(readBpm(p),null);
  const log={count:0,sum:0,last:-1,peak:0,minutes:[]};
  addRate(log,1,120);addRate(log,1,190);addRate(log,120,150);
  assert.deepEqual(heartSummary(log,120),{mean:135,peak:150,seconds:2,series:[120,150],stride:1});
  assert.deepEqual(heartSummary(log,150).series,[120,null,150]);
  assert.ok(heartSummary(log,7201).series.length<=60);
});
test('monitor preserva amostras na perda de sinal e limpa o rascunho ao encerrar',async()=>{
  let live={id:'test',running:true,active:1};
  const stream=new EventTarget(),device=new EventTarget(),store=new Map();
  stream.startNotifications=async()=>{};
  device.gatt={connected:true,connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async()=>stream})}),
    disconnect(){this.connected=false}};
  const options={current:()=>live,update(){},bluetooth:{requestDevice:async()=>device},
    storage:()=>({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)})};
  const sensor=heartMonitor(options);await sensor.toggle();
  const read=n=>{stream.value=packet(0,n);stream.dispatchEvent(new Event('characteristicvaluechanged'))};
  read(120);live.running=false;live.active=2;read(180);live.running=true;read(140);
  device.dispatchEvent(new Event('gattserverdisconnected'));read(200);
  assert.equal(sensor.status().connected,false);assert.equal(sensor.summary(live).mean,130);
  const restored=heartMonitor(options);restored.bind();assert.equal(restored.summary(live).peak,140);
  live=null;restored.bind();assert.equal(store.size,0);
});

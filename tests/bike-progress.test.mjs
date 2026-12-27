import test from 'node:test';
import assert from 'node:assert/strict';
import {igp,conditioning,aggregate,moving,periods,volumeChange,weekLabel,inRange} from '../dist/src/bike-progress.js';
import {shift} from '../dist/src/bike.js';
const today='2026-12-27';
const ride=(ago,props={})=>({active:3600,distance:20,effort:5,resistanceLevel:3,resistanceVariation:'steady',
  resistanceProfileId:'A',start:Date.parse(shift(today,-ago)+'T12:00'),...props});
const past=[1,2,3].map(i=>ride(i));
test('referência fixa, segundos ativos e cobertura parcial',()=>{
  assert.equal(igp(ride(0)),100);
  assert.equal(igp(ride(0,{active:3630,effort:6})),110.5);
  assert.equal(igp(ride(0,{distance:null})),null);
  assert.deepEqual(aggregate([ride(0),ride(1,{effort:null})]),{total:100,n:1,mean:100,missing:1});
  assert.equal(aggregate([]).mean,null);
});
test('compara perfis, variação e janela sem misturar registros futuros ou insuficientes',()=>{
  const r=ride(0,{effort:3});
  assert.match(conditioning(r,past),/menos esforço/);
  for(const x of [ride(91),ride(-1),ride(0),ride(3,{resistanceProfileId:'B'}),ride(3,{resistanceVariation:'small'}),ride(3,{effort:null})])
    assert.equal(conditioning(r,[...past.slice(0,2),x]),null);
  assert.match(conditioning(ride(0,{distance:22}),past),/mais rápido/);
  assert.match(conditioning(ride(0,{distance:22,active:3960}),past),/mais tempo/);
  assert.match(conditioning(ride(0,{resistanceLevel:4}),past),/mais pesada/);
  assert.equal(conditioning(ride(0,{resistanceLevel:2,effort:2}),past),null);
});
test('tendência exige base independente de três e três reduções em quatro',()=>{
  const recent=[1,2,3].map(i=>ride(i,{effort:4}));
  const older=[4,5,6].map(i=>ride(i));
  assert.match(conditioning(ride(0),[...recent,...older]),/3 dos últimos 4/);
  assert.doesNotMatch(conditioning(ride(0),[...recent,...older.slice(1)]),/3 dos últimos 4/);
});
test('períodos locais, limites de ano e volume independente de esforço',()=>{
  assert.deepEqual(periods('2027-01-01').lastMonth,['2026-12-01','2026-12-31']);
  for(const n of [7,14,30])assert.equal(moving([ride(n-1),ride(n)],today,n).daily,100/n);
  const xs=[7,14,21,28].map(d=>ride(d,{effort:null}));
  assert.equal(volumeChange([...xs,ride(1)],today),null);
  assert.deepEqual(volumeChange([...xs,ride(1),ride(2)],today),{now:120,usual:60});
});

test('semana local de domingo a sábado, com ano determinado pela primeira quinta-feira',()=>{
  for(const [date,expected] of [
    ['2026-12-19','2026-S51'],['2026-12-20','2026-S52'],['2026-12-26','2026-S52'],
    ['2026-12-27','2026-S53'],['2026-12-28','2026-S53'],['2027-01-01','2026-S53'],
    ['2027-01-02','2026-S53'],['2027-01-03','2027-S01'],['2027-01-04','2027-S01'],
    ['2024-12-28','2024-S52'],['2024-12-29','2025-S01'],['2025-01-04','2025-S01'],
    ['2025-01-05','2025-S02']])
    assert.equal(weekLabel(date,'year'),expected,date);
  assert.equal(weekLabel('2026-12-27'),'S53');
  assert.equal(weekLabel('2027-01-03','long'),'Semana 1');
});
test('domingo reinicia a meta e o filtro semanal, sem contar sessões de sábado',()=>{
  const p=periods(today);
  assert.deepEqual(p.week,['2026-12-27','2026-12-27']);
  assert.deepEqual(p.lastWeek,['2026-12-20','2026-12-26']);
  assert.deepEqual(inRange([ride(0),ride(1),ride(7),ride(8)],...p.week),[ride(0)]);
  assert.deepEqual(inRange([ride(0),ride(1),ride(7),ride(8)],...p.lastWeek),[ride(1),ride(7)]);
  assert.deepEqual(periods('2027-01-02').week,['2026-12-27','2027-01-02']);
  assert.deepEqual(periods('2027-01-03').lastWeek,['2026-12-27','2027-01-02']);
});

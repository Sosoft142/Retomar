import test from 'node:test';
import assert from 'node:assert/strict';
import {createChildLookup} from '../dist/src/domain.js';
import {createMetricReader,migrateMetricHistory,isDate,dateAdd,dateBR,dateDiff,fmtMetric,safeNum} from '../dist/src/silhuetta/metrics.js';

test('datas de medidas respeitam o calendário e a formatação brasileira',()=>{
  assert.equal(isDate('2026-02-29'),false);
  assert.equal(dateBR('2024-02-29'),'29/02/2024');
  assert.equal(dateAdd('2024-02-28',2),'2024-03-01');
  assert.equal(dateDiff('2024-03-01','2024-02-28'),2);
  assert.equal(fmtMetric('weight',64.5),'64,5 kg');
  assert.equal(fmtMetric('waist',78),'78,0 cm');
  assert.equal(safeNum('64,5',20,300),64.5);
  assert.equal(safeNum('',20,300),null);
});

test('migração conserva datas individuais, não duplica nem reativa exclusões',()=>{
  const s={profile:{startDate:'2026-12-01'},measurements:{1:{weight:'66,2',d_weight:'2026-12-09',waist:78,hip:100}},metricEntries:{legacy_1_hip:{deleted:true}}};
  migrateMetricHistory(s);
  const first=structuredClone(s);
  migrateMetricHistory(s);
  assert.deepEqual(s,first);
  const reader=createMetricReader(()=>s);
  assert.equal(reader.latestMetric('weight').actualDate,'2026-12-09');
  assert.equal(reader.latestMetric('waist').actualDate,'2026-12-08');
  assert.equal(reader.latestMetric('hip'),null);
  assert.equal(reader.allMetricEntries().length,2);
});

test('leitura por instância é renovada mesmo se a renderização falhar',()=>{
  let state={metricEntries:{x:{date:'2026-12-09',metric:'weight',value:70}}};
  const reader=createMetricReader(()=>state),other=createMetricReader(()=>({}));
  assert.throws(()=>reader.withMetricSnapshot(()=>{
    assert.equal(reader.latestMetric('weight').value,70);
    assert.equal(other.latestMetric('weight'),null);
    state={metricEntries:{x:{deleted:true}}};
    reader.withMetricSnapshot(()=>assert.equal(reader.latestMetric('weight').value,70));
    throw Error('teste de interrupção');
  }),/teste de interrupção/);
  assert.equal(reader.latestMetric('weight'),null);
});

test('consulta de subitens acompanha arquivamento e substituição do estado',()=>{
  const lookup=createChildLookup(),s={items:{p:{id:'p',archived:true},c:{id:'c',parentId:'p'}}};
  assert.deepEqual(lookup(s,true,'p'),[s.items.c]);
  assert.deepEqual(lookup(s,false,'p'),[]);
  const next=structuredClone(s);
  next.items.p.archived=false;
  assert.deepEqual(lookup(next,false,'p'),[next.items.c]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,prepare} from '../dist/src/backup.js';
import {DATA_KEY} from '../dist/src/repository.js';
import {initialState} from '../dist/src/domain.js';
import {GYM_KEY} from '../dist/src/gym.js';
import {BIKE_KEY} from '../dist/src/bike.js';
import {STORAGE_KEY} from '../dist/src/silhuetta/engine.js';

function fixture(){
  const map=new Map([['token','credencial-ficticia']]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const copy=snapshot(storage,initialState(),'pc');
  const input=JSON.parse(JSON.stringify(copy));
  return {map,storage,copy,input,preview:()=>prepare(storage,copy.data,input,'pc')};
}
test('Backup reúne as quatro guias e preferências sem credenciais',async()=>{
  const {copy,preview,map}=fixture();
  assert.ok(!JSON.stringify(copy).includes('credencial-ficticia'));
  const p=preview();
  assert.equal(p.summary.length,5);
  await p.commit(p.summary.map(s=>s.id));
  for(const key of [DATA_KEY,BIKE_KEY,STORAGE_KEY,GYM_KEY])assert.ok(map.get(key));
  assert.equal(map.get('token'),'credencial-ficticia');
});
test('Restaurar uma guia mantém as demais intactas e registra a exclusão de medidas ausentes',async()=>{
  const {map,copy,input,preview}=fixture();
  copy.data.silhuetta.metricEntries.a={metric:'weight',value:71,date:'2026-12-21'};
  input.data.silhuetta.metricEntries.b={metric:'weight',value:72,date:'2026-12-22'};
  await preview().commit(['silhuetta']);
  const body=JSON.parse(map.get(STORAGE_KEY));
  assert.equal(body.metricEntries.a.deleted,true);
  assert.equal(body.metricEntries.b.value,72);
  assert.ok(body.meta.clock['metricEntries.a']);
  assert.equal(map.size,2);
});
test('Arquivo inválido e seleção vazia não escrevem no aparelho',async()=>{
  const {preview,input,map}=fixture();
  await assert.rejects(preview().commit([]));
  input.data.silhuetta.metricEntries.bad={metric:'weight',value:999,date:'2026-12-22'};
  assert.throws(preview);
  assert.equal(map.size,1);
});
test('Conflito após a prévia cancela todas as gravações',async()=>{
  const {preview,map}=fixture(),p=preview();
  map.set(GYM_KEY,'outra edição');
  await assert.rejects(p.commit(['plan','gym']),/mudaram/);
  assert.equal(map.get(GYM_KEY),'outra edição');
  assert.equal(map.has(DATA_KEY),false);
});
test('Falha intermediária de armazenamento reverte somente as gravações desta operação',async()=>{
  const {preview,map,storage}=fixture(),p=preview();
  storage.setItem=(k,v)=>{if(k===GYM_KEY)throw Error('quota');map.set(k,v)};
  await assert.rejects(p.commit(['plan','bike','gym']),/quota/);
  assert.equal(map.size,1);
});

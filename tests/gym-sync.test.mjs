import test from 'node:test';
import assert from 'node:assert/strict';
import {initialGym,GYM_KEY} from '../dist/src/gym.js';
import {GYM_FILE,syncGym,gymChanges,mergeGym,unpackGym} from '../dist/src/sync/gym.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
const day='2026-12-27';
const seed=initialGym(),w=seed.workouts[0],x=w.exercises[0].id,y=w.exercises[1].id;
const edit=(base,id,fn)=>{const s=unpackGym(base);fn(s);return gymChanges(s,base,id)};
test('duas edições offline preservam campos, ordem, marcações e cores',()=>{
  const base=gymChanges(seed,null,'seed');
  const a=edit(base,'a',s=>{
    s.workouts[0].exercises[0].load='12 kg';s.workouts.reverse();s.sessions[day]={[x]:true};s.preferences.exerciseColors[x]='#118833';
  });
  const b=edit(base,'b',s=>{
    s.workouts[0].exercises[0].reps='15';s.workouts[0].name='Personalizado';s.sessions[day]={[y]:true};s.preferences.layout='list';
  });
  const merged=mergeGym(a,b);
  assert.deepEqual(mergeGym(b,a),merged);
  const result=unpackGym(merged),last=result.workouts.at(-1);
  assert.equal(last.name,'Personalizado');assert.equal(last.exercises[0].load,'12 kg');
  assert.equal(last.exercises[0].reps,'15');assert.deepEqual(result.sessions[day],{[x]:true,[y]:true});
  assert.equal(result.preferences.layout,'list');assert.equal(result.preferences.exerciseColors[x],'#118833');
  const cleared=edit(merged,'a',s=>{delete s.sessions[day][x];s.workouts.pop();delete s.preferences.exerciseColors[x]});
  const after=unpackGym(mergeGym(cleared,b));
  assert.equal(after.workouts.some(v=>v.id===w.id),false);
  assert.deepEqual(after.sessions[day],{[y]:true});assert.equal(after.preferences.exerciseColors[x],undefined);
});
test('Academia combina dois históricos existentes e conserva a cópia local antes da primeira mescla',async()=>{
  const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
  const pc=memory(),phone=memory(),files={[SYNC_FILE]:{content:'intacto'}};
  const adapter={async request(path,{method,body}){
    if(method==='PATCH')Object.assign(files,structuredClone(body.files));
    return {public:false,files:structuredClone(files)};
  }};
  const sync=(storage,extra={})=>syncGym({adapter,gistId:'b'.repeat(32),secret:'teste-academia-local',storage,deviceId:storage===pc?'pc':'phone',...extra});
  const update=(storage,fn)=>{const s=JSON.parse(storage.getItem(GYM_KEY))||initialGym();fn(s);storage.setItem(GYM_KEY,JSON.stringify(s))};
  const data=storage=>JSON.parse(storage.getItem(GYM_KEY));
  assert(await sync(phone));assert(!files[GYM_FILE]);
  update(pc,s=>{s.sessions[day]={[x]:true};s.workouts[0].name='Treino alterado'});
  update(phone,s=>{s.sessions[day]={[y]:true};s.preferences.showProgress=false});
  const previous=phone.getItem(GYM_KEY);
  assert(await sync(pc));assert(!files[GYM_FILE].content.includes('Treino alterado'));
  assert(await sync(phone));assert.equal(phone.getItem(GYM_KEY+':before-sync'),previous);
  assert(await sync(pc));assert.deepEqual(data(pc),data(phone));assert.equal(data(pc).preferences.showProgress,false);
  assert.equal(data(phone).workouts[0].name,'Treino alterado');assert.deepEqual(data(pc).sessions[day],{[x]:true,[y]:true});
  update(phone,s=>{delete s.sessions[day][x];s.workouts[0].exercises.splice(1,1)});
  assert(await sync(phone));assert(await sync(pc));assert.equal(data(pc).sessions[day][x],undefined);
  assert(!data(pc).workouts[0].exercises.some(e=>e.id===y));
  assert.equal(await sync(pc,{isEditing:()=>true}),false);
  const before=pc.getItem(GYM_KEY);
  await assert.rejects(sync(pc,{secret:'chave diferente'}));
  files[GYM_FILE].truncated=true;await assert.rejects(sync(pc),/inválida/);
  assert.equal(pc.getItem(GYM_KEY),before);assert.equal(files[SYNC_FILE].content,'intacto');
});

test('desmarcar durante o envio preserva a alteração mais recente',async()=>{
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const files={[SYNC_FILE]:{content:'planejamento'}};
  const state=initialGym();state.sessions[day]={[x]:true};storage.setItem(GYM_KEY,JSON.stringify(state));
  let writes=0;
  const adapter={async request(path,{method,body}){
    if(method==='PATCH'){
      Object.assign(files,structuredClone(body.files));
      if(++writes===1){delete state.sessions[day][x];storage.setItem(GYM_KEY,JSON.stringify(state))}
    }
    return {public:false,files:structuredClone(files)};
  }};
  const args={storage,adapter,gistId:'a'.repeat(32),deviceId:'pc',secret:'teste-academia-local'};
  assert(await syncGym(args));assert.equal(writes,2);
  assert(await syncGym(args));assert.equal(writes,2);
  assert(!JSON.parse(storage.getItem(GYM_KEY)).sessions[day]?.[x]);
});

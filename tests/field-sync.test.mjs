import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,activeAreas,updateItem,deleteItem,undoDelete,setArchived,removeArea,moveItem,restoreSnapshot,validateState,migrateState,fieldRevision,itemRevisionKey,SCHEMA_VERSION} from '../dist/src/domain.js';
import {mergeStates,comparable} from '../dist/src/sync/merge.js';
import {captureChange,undoChange,batchTargets,bulkChange} from '../dist/src/workflows.js';
import {Repository,DATA_KEY} from '../dist/src/repository.js';
import {sealState,unsealState} from '../dist/src/sync/crypto.js';
import {SyncEngine} from '../dist/src/sync/engine.js';

const clone=structuredClone;
const add=(s,id,fields={},device='origin')=>updateItem(s,id,{title:'Original',notes:'Nota original',status:'pending',priority:'normal',date:'2026-12-26',time:'10:00',areaId:activeAreas(s)[0].id,order:0,...fields},device);
const fixture=()=>{const s=initialState();add(s,'task');return s};
const both=s=>[clone(s),clone(s)];
const check=(a,b)=>{
  const m=mergeStates(a,b);validateState(m);
  assert.equal(comparable(m),comparable(mergeStates(b,a)));
  for(const stale of [a,b,m])assert.equal(comparable(m),comparable(mergeStates(m,stale)));
  return m;
};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const secret='senha-de-teste-sem-dados-reais';

test('PC altera título e S24 altera prioridade no formulário completo: ambos sobrevivem',()=>{
  const base=fixture(),[a,b]=both(base),original=base.items.task;
  const form={title:original.title,notes:original.notes,date:original.date,time:original.time,status:original.status,priority:original.priority,parentId:original.parentId,areaId:original.areaId};
  updateItem(a,'task',{...form,title:'Título no PC'},'PC');
  b.clock+=30;updateItem(b,'task',{...form,priority:'urgent'},'S24');
  const m=check(a,b);assert.equal(m.items.task.title,'Título no PC');assert.equal(m.items.task.priority,'urgent');
  assert.deepEqual(fieldRevision(m.items.task,'title'),a.items.task.revision);
  assert.deepEqual(fieldRevision(m.items.task,'priority'),b.items.task.revision);
  assert.deepEqual(fieldRevision(m.items.task,'notes'),original.revision);
  assert.equal(m.items.task.createdAt,original.createdAt);
  assert.notEqual(itemRevisionKey(m.items.task),itemRevisionKey(b.items.task));
  assert.throws(()=>updateItem(m,'task',{title:'Formulário antigo',expectedRevision:itemRevisionKey(b.items.task)},'B'),/mudou/);
  const targets=batchTargets(b,['task']);assert.throws(()=>bulkChange(m,targets,{kind:'status',value:'done'},'B'),/mudou/);
});
test('três réplicas com campos distintos convergem em qualquer ordem, inclusive após novas edições',()=>{
  const base=fixture(),a=clone(base),b=clone(base),c=clone(base);
  updateItem(a,'task',{title:'A',color:'#a855f7'},'A');updateItem(b,'task',{notes:'B',status:'doing'},'B');updateItem(c,'task',{priority:'high',date:'2027-01-02',time:'15:00'},'C');
  const expected=mergeStates(mergeStates(a,b),c);
  for(const [x,y,z] of [[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]])assert.equal(comparable(expected),comparable(mergeStates(mergeStates(x,y),z)));
  assert.deepEqual([expected.items.task.title,expected.items.task.notes,expected.items.task.priority,expected.items.task.status,expected.items.task.date,expected.items.task.time,expected.items.task.color],['A','B','high','doing','2027-01-02','15:00','#a855f7']);
  const next=clone(expected);updateItem(next,'task',{title:'Depois'},'PC');assert.equal(check(next,b).items.task.title,'Depois');
});
test('mesmo campo usa relógio e desempate, sem apagar alterações de outros campos',()=>{
  const [a,b]=both(fixture());updateItem(a,'task',{title:'A',notes:'A também'},'A');updateItem(b,'task',{title:'B',priority:'high'},'B');
  let m=check(a,b);assert.deepEqual([m.items.task.title,m.items.task.notes,m.items.task.priority],['B','A também','high']);
  updateItem(a,'task',{title:'A mais recente'},'A');m=check(a,b);assert.equal(m.items.task.title,'A mais recente');
});
test('prazo é atômico: limpar data e editar hora não produz horário órfão',()=>{
  const [a,b]=both(fixture());updateItem(a,'task',{date:'',time:''},'Z');updateItem(b,'task',{time:'16:30',priority:'low'},'A');
  const m=check(a,b);assert.equal(m.items.task.date,'');assert.equal(m.items.task.time,'');assert.equal(m.items.task.priority,'low');
});
test('exclusão não ressuscita com edição posterior de conteúdo, restauração explícita sim',()=>{
  const [a,b]=both(fixture());const marker=deleteItem(a,'task','A');b.clock+=100;updateItem(b,'task',{notes:'Nota offline'},'B');
  const m=check(a,b);assert.equal(m.items.task.deleted,true);assert.equal(m.items.task.notes,'Nota offline');
  assert.throws(()=>undoDelete(m,marker,'A'),/outra alteração/);
  undoDelete(a,marker,'A');const restored=check(a,b);assert.equal(restored.items.task.deleted,false);assert.equal(restored.items.task.notes,'Nota offline');
});
test('arquivo e prioridade são independentes, inclusive para subitens',()=>{
  const base=fixture();add(base,'child',{parentId:'task'});const [a,b]=both(base);
  setArchived(a,'task',true,'A');updateItem(b,'task',{priority:'urgent'},'B');updateItem(b,'child',{notes:'Subitem offline'},'B');
  const m=check(a,b);assert.equal(m.items.task.archived,true);assert.equal(m.items.task.priority,'urgent');assert.equal(m.items.child.notes,'Subitem offline');assert.equal(m.items.child.parentId,'task');
});
test('movimento do pai e notas do filho preservam vínculo e área herdada',()=>{
  const base=fixture();add(base,'child',{parentId:'task'});const [a,b]=both(base),area=activeAreas(base)[2].id;
  moveItem(a,'task',{areaId:area},'A');updateItem(b,'child',{notes:'B'},'B');
  const m=check(a,b);assert.equal(m.items.child.areaId,area);assert.equal(m.items.child.parentId,'task');assert.equal(m.items.child.notes,'B');
});
test('área excluída com novo item offline é recuperada sem suprimir título ou nota',()=>{
  const base=fixture(),[a,b]=both(base),areas=activeAreas(base);
  removeArea(a,areas[0].id,areas[1].id,'A');add(b,'new',{title:'Criado offline',notes:'Preservar'},'B');
  const m=check(a,b);assert.equal(m.items.task.areaId,areas[1].id);assert.equal(m.items.new.areaId,'retomar-recuperados');assert.equal(m.items.new.title,'Criado offline');assert.equal(m.items.new.notes,'Preservar');
});
test('filho criado offline após exclusão concorrente do pai é preservado sem vínculo inválido',()=>{
  const [a,b]=both(fixture());deleteItem(a,'task','A');add(b,'child',{parentId:'task',notes:'Preservar'},'B');
  const m=check(a,b);assert.equal(m.items.task.deleted,true);assert.equal(m.items.child.parentId,'');assert.equal(m.items.child.deleted,false);
});
test('desfazer uma prioridade não substitui nota offline; restauração integral é deliberada',()=>{
  const original=fixture(),[a,b]=both(original);
  const changes=captureChange(a,s=>updateItem(s,'task',{priority:'urgent'},'A'));
  undoChange(a,changes,'A');updateItem(b,'task',{notes:'B'},'B');
  const m=check(a,b);assert.equal(m.items.task.priority,'normal');assert.equal(m.items.task.notes,'B');
  const replaced=restoreSnapshot(m,original,'PC');assert.equal(check(replaced,m).items.task.notes,'Nota original');
});
test('migração v4 não perde arquivamento, cor ou vínculos e não altera origem',()=>{
  const old=fixture();add(old,'child',{parentId:'task',archived:true,color:'#a855f7'});old.schemaVersion=4;
  const raw=JSON.stringify(old),next=migrateState(old);
  assert.equal(next.schemaVersion,SCHEMA_VERSION);assert.equal(JSON.stringify(old),raw);assert.deepEqual(next.items,old.items);
  for(const group of ['title','notes','priority','placement','lifecycle'])assert.deepEqual(fieldRevision(next.items.child,group),old.items.child.revision);
  const [a,b]=both(next);updateItem(a,'task',{title:'A'},'A');updateItem(b,'task',{priority:'urgent'},'B');const m=check(a,b);assert.equal(m.items.task.title,'A');assert.equal(m.items.task.priority,'urgent');
});
test('metadados inválidos, desconhecidos e relógios futuros são rejeitados',()=>{
  const s=fixture();updateItem(s,'task',{title:'Novo'},'PC');validateState(s);
  for(const mutate of [
    f=>f.base.counter=-1,
    f=>f.overrides.title={counter:s.clock+1,deviceId:'PC'},
    f=>f.overrides.unknown={counter:0,deviceId:'PC'},
    f=>f.overrides=null,
    f=>f.extra=true,
    f=>f.overrides.title={counter:0,deviceId:''},
  ]){const bad=clone(s);mutate(bad.items.task.fieldRevisions);assert.throws(()=>validateState(bad));}
  const old=clone(s);old.schemaVersion=4;assert.throws(()=>migrateState(old),/revisões/);
});
test('backup criptografado e reabertura local preservam relógios e conteúdo',async()=>{
  const [a,b]=both(fixture());updateItem(a,'task',{title:'A'},'A');updateItem(b,'task',{priority:'high'},'B');const m=check(a,b);
  const encrypted=await sealState(m,secret),decoded=await unsealState(encrypted,secret);assert.equal(comparable(decoded),comparable(m));
  const disk=storage(),repo=new Repository(disk);await repo.commit(()=>{},{replace:decoded});
  assert.equal(comparable(new Repository(disk).load()),comparable(m));assert.ok(disk.getItem(DATA_KEY));
});
test('dois motores independentes, criptografia real, alterações offline e várias rodadas',async()=>{
  const base=fixture(),diskA=storage(),diskB=storage(),repoA=new Repository(diskA),repoB=new Repository(diskB);
  await repoA.commit(()=>{},{replace:base});await repoB.commit(()=>{},{replace:base});
  let remote=await sealState(base,secret),online=false,writes=0;
  const adapter=()=>({read:async()=>remote,write:async(id,value)=>{writes++;remote=value}});
  const engines=[repoA,repoB].map(repo=>new SyncEngine({repo,adapter:adapter(),secret,gistId:'abcde12345',isOnline:()=>online}));
  try{
    await repoA.commit(s=>updateItem(s,'task',{title:'PC offline'},'PC'));
    await repoB.commit(s=>updateItem(s,'task',{priority:'urgent'},'S24'));
    await Promise.all(engines.map(e=>e.run()));assert.equal(writes,0);online=true;
    await Promise.all(engines.map(e=>e.run({manual:true})));
    for(let i=0;i<3;i++)for(const e of engines)await e.run({manual:true});
    const verified=await unsealState(remote,secret);
    for(const s of [repoA.load(),repoB.load(),verified]){assert.equal(s.items.task.title,'PC offline');assert.equal(s.items.task.priority,'urgent');assert.equal(comparable(s),comparable(verified));}
    assert.ok(engines.every(e=>e.status.kind==='confirmed'));
    const before=writes;for(const e of engines)await e.run({manual:true});assert.equal(writes,before);
  }finally{for(const e of engines)e.stop();}
});
test('alteração remota entre primeira leitura e envio é combinada antes de escrever',async()=>{
  const base=fixture(),repo=new Repository(storage());await repo.commit(()=>{},{replace:base});await repo.commit(s=>updateItem(s,'task',{title:'A'},'A'));
  const b=clone(base);updateItem(b,'task',{priority:'urgent'},'B');
  let remote=clone(base),reads=0,writes=0;
  const engine=new SyncEngine({repo,secret,gistId:'abcde12345',seal:async s=>JSON.stringify(s),unseal:async t=>migrateState(JSON.parse(t)),adapter:{read:async()=>{if(++reads===2)remote=b;return JSON.stringify(remote)},write:async(id,t)=>{writes++;remote=JSON.parse(t);assert.equal(remote.items.task.priority,'urgent');}}});
  try{await engine.run();assert.equal(writes,1);assert.equal(engine.status.kind,'confirmed');assert.equal(remote.items.task.title,'A');assert.equal(repo.load().items.task.priority,'urgent');}finally{engine.stop()}
});

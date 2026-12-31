import test from 'node:test';
import assert from 'node:assert/strict';
import {initialBike,BIKE_KEY,plans} from '../dist/src/bike.js';
import {BIKE_SYNC_FILE,noteRideChanges,syncBikeHistory,validateHistory,mergeHistory} from '../dist/src/sync/bike-history.js';
import {sealBikeHistory,unsealBikeHistory,sealState,unsealState} from '../dist/src/sync/crypto.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
import {initialState} from '../dist/src/domain.js';
const secret='token-ficticio-123456789',oldSecret='senha-antiga-ficticia-123456';
const ride=(id,notes='')=>({id,start:Date.parse('2026-12-11T12:00:00Z'),active:900,total:1100,plan:plans[0],goal:initialBike().goal,distance:4,kcal:30,notes,mood:'',samples:[]});
function device(rides=[],extra={}){
 const map=new Map([[BIKE_KEY,JSON.stringify({...initialBike(),...extra,rides})]]);
 const disk={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const read=()=>JSON.parse(disk.getItem(BIKE_KEY));
 return {disk,read,edit(fn,id='device') {const current=read(),next=structuredClone(current);fn(next);assert.equal(noteRideChanges(current,next,id),true);disk.setItem(BIKE_KEY,JSON.stringify(next));}};
}
function server(){
 const files={[SYNC_FILE]:{content:'retomar-planejamento-encriptado'},'retomar-video-link.json':{content:'video-link'}};
 const patches=[];
 const adapter={async request(path,{method='GET',body}={}){
  assert.equal(path,'/gists/abcde12345');
  if(method==='PATCH'){assert.deepEqual(Object.keys(body.files),[BIKE_SYNC_FILE]);Object.assign(files,structuredClone(body.files));patches.push(body.files[BIKE_SYNC_FILE].content);}
  return {public:false,files:structuredClone(files)};
 }};
 return {files,patches,adapter};
}
const sync=(d,s,options={})=>syncBikeHistory({storage:d.disk,adapter:s.adapter,gistId:'abcde12345',secret,...options});
test('sessões antigas de dois aparelhos são unidas, sem duplicação, com criptografia; agenda e cronômetro permanecem locais',async()=>{
 const live={id:'live',start:ride('x').start,plan:plans[0],goal:initialBike().goal,bank:0,since:ride('x').start,samples:[]};
 const a=device([ride('A','anotação privada')],{live,goal:{...initialBike().goal,value:888}}),b=device([ride('B')],{profile:{...initialBike().profile,km:'mi'}}),s=server();
 assert.equal(await sync(a,s),true);assert.equal(await sync(b,s),true);assert.equal(await sync(a,s),true);
 assert.deepEqual(a.read().rides.map(x=>x.id),['A','B']);assert.deepEqual(b.read().rides,a.read().rides);
 assert.deepEqual(a.read().live,live);assert.equal(b.read().live,null);assert.equal(a.read().goal.value,888);assert.equal(b.read().profile.km,'mi');
 assert.equal(s.files[SYNC_FILE].content,'retomar-planejamento-encriptado');assert.equal(s.files['retomar-video-link.json'].content,'video-link');
 assert.doesNotMatch(s.files[BIKE_SYNC_FILE].content,/anotação privada/);
 assert.equal(validateHistory(await unsealBikeHistory(s.files[BIKE_SYNC_FILE].content,secret)).records.length,2);
 const prev=s.patches.length,raw=a.disk.getItem(BIKE_KEY);await sync(a,s);assert.equal(s.patches.length,prev);assert.equal(a.disk.getItem(BIKE_KEY),raw);
});
test('edições, exclusões e recuperação de uma cópia antiga preservam revisões e não ressuscitam exclusões',async()=>{
 const s=server(),a=device([ride('A'),ride('B')]),b=device([ride('A')]);await sync(a,s);await sync(b,s);
 a.edit(x=>{x.rides.find(r=>r.id==='A').distance=10},'A');
 b.edit(x=>{x.rides=x.rides.filter(r=>r.id!=='B')},'B');
 await sync(a,s);await sync(b,s);await sync(a,s);
 assert.deepEqual(a.read().rides.map(x=>[x.id,x.distance]),[['A',10]]);
 assert.deepEqual(b.read().rides,a.read().rides);
 const legacy=device([ride('B')]);await sync(legacy,s);assert.deepEqual(legacy.read().rides.map(r=>r.id),['A']);
 const tomb=legacy.read().historySync.revisions.find(r=>r.id==='B');assert.equal(tomb.deleted,true);
});
test('novo aparelho sem sessões recebe histórico; uma cópia vazia inicial não cria arquivo remoto',async()=>{
 const s=server(),a=device(),b=device([ride('B')]);
 assert.equal(await sync(a,s),true);assert.equal(s.patches.length,0);
 await sync(b,s);await sync(a,s);assert.deepEqual(a.read().rides.map(x=>x.id),['B']);
});
test('falhas de chave e leitura truncada não modificam dados locais nem escrevem na nuvem',async()=>{
 const s=server(),a=device([ride('local')]),b=device([ride('remote')]);await sync(b,s);
 const raw=a.disk.getItem(BIKE_KEY),count=s.patches.length;
 await assert.rejects(sync(a,s,{secret:oldSecret}),/token|senha/);
 assert.equal(a.disk.getItem(BIKE_KEY),raw);assert.equal(s.patches.length,count);
 s.files[BIKE_SYNC_FILE].truncated=true;
 await assert.rejects(sync(a,s),/incompleto/);
 assert.equal(a.disk.getItem(BIKE_KEY),raw);assert.equal(s.patches.length,count);
});
test('chave anterior válida migra o arquivo da bicicleta sem apagar histórico',async()=>{
 const s=server(),a=device([ride('A')]),b=device([ride('B')]);await sync(a,s,{secret:oldSecret});
 await sync(b,s,{legacySecret:oldSecret});
 assert.deepEqual(b.read().rides.map(r=>r.id),['A','B']);
 const sealed=s.files[BIKE_SYNC_FILE].content;
 assert.equal((await unsealBikeHistory(sealed,secret)).records.length,2);
 await assert.rejects(unsealBikeHistory(sealed,oldSecret));
});
test('mudança local durante criptografia é combinada antes da confirmação',async()=>{
 const s=server(),a=device([ride('A')]);let edited=false;
 await sync(a,s,{seal:async(h,key)=>{if(!edited){edited=true;a.edit(x=>x.rides.push(ride('B')),'A');}return sealBikeHistory(h,key)}});
 assert.deepEqual(a.read().rides.map(r=>r.id),['A','B']);
 assert.equal((await unsealBikeHistory(s.files[BIKE_SYNC_FILE].content,secret)).records.length,2);
});
test('adiamento em formulário impede envio e aplicação; planejamento usa seu formato original',async()=>{
 const s=server(),a=device([ride('A')]);assert.equal(await sync(a,s,{isEditing:()=>true}),false);assert.equal(s.patches.length,0);
 const p=initialState(),sealed=await sealState(p,secret);
 assert.deepEqual(await unsealState(sealed,secret),p);
 await assert.rejects(unsealBikeHistory(sealed,secret),/compatível/);
});
test('conflito de revisão é determinístico e tombstone vence uma revisão antiga',()=>{
 const a={version:1,clock:1,records:[{id:'A',counter:1,deviceId:'A',deleted:false,ride:ride('A')}]};
 const b={version:1,clock:2,records:[{id:'A',counter:2,deviceId:'B',deleted:true,ride:null}]};
 assert.deepEqual(mergeHistory(a,b),mergeHistory(b,a));assert.equal(mergeHistory(a,b).records[0].deleted,true);
});

test('esforço e regulagem atravessam a sincronização criptografada nos dois sentidos',async()=>{
 const r={...ride('scored'),effort:7,resistanceLevel:4,resistanceVariation:'steady',resistanceProfileId:'Bike A'};
 const a=device([r]),b=device(),s=server();
 await sync(a,s);await sync(b,s);assert.deepEqual(b.read().rides,[r]);
 b.edit(x=>x.rides[0].resistanceVariation='large','B');
 await sync(b,s);await sync(a,s);assert.deepEqual(a.read().rides,[{...r,resistanceVariation:'large'}]);
});

test('FC manual e leituras por intervalo sobrevivem à sincronização criptografada',async()=>{
 const heart={mean:135,peak:148,seconds:2,series:[122,null,148,...Array(12).fill(null)],stride:1};
 const a=device([{...ride('A'),heart}]),b=device(),s=server();
 await sync(a,s);await sync(b,s);
 assert.deepEqual(b.read().rides[0].heart,heart);
 b.edit(x=>{x.rides[0].heart={mean:129,peak:150}},'mobile');
 await sync(b,s);await sync(a,s);
 assert.deepEqual(a.read().rides[0].heart,{mean:129,peak:150});
 assert.ok(s.patches.every(p=>!p.includes('"heart"')));
});

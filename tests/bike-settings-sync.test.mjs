import test from 'node:test';
import assert from 'node:assert/strict';
import {initialBike,BIKE_KEY,plans} from '../dist/src/bike.js';
import {BIKE_SETTINGS_FILE,BIKE_SETTINGS_RECOVERY,mergeBikeSettings,noteBikeSettingsChanges,syncBikeSettings} from '../dist/src/sync/bike-settings.js';
import {unsealBikeSettings} from '../dist/src/sync/crypto.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
const secret='token-ficticio-123456789';
function device(change=()=>{}){
 const b=initialBike();change(b);const map=new Map([[BIKE_KEY,JSON.stringify(b)]]);
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const read=()=>JSON.parse(storage.getItem(BIKE_KEY));
 return {storage,read,edit(fn,id='device'){const old=read(),next=structuredClone(old);fn(next);noteBikeSettingsChanges(old,next,id);storage.setItem(BIKE_KEY,JSON.stringify(next));}};
}
function server(){
 const files={[SYNC_FILE]:{content:'planning'},'retomar-bike-history.enc.json':{content:'history'}};
 const adapter={async request(path,{method='GET',body}={}){
  assert.equal(path,'/gists/abcd1234');
  if(method==='PATCH'){assert.deepEqual(Object.keys(body.files),[BIKE_SETTINGS_FILE]);Object.assign(files,structuredClone(body.files));}
  return {public:false,files:structuredClone(files)};
 }};
 return {files,adapter};
}
const sync=(d,s,options={})=>syncBikeSettings({storage:d.storage,adapter:s.adapter,gistId:'abcd1234',secret,...options});
test('migração de configurações, novo dispositivo, cópia de recuperação e preferências locais',async()=>{
 const a=device(b=>{b.goal={...b.goal,kind:'kcal',value:300,weekly:5};b.profile.scale='Bike pessoal';b.profile.trend='distance';b.profile.showWeek=false;b.profile.awake=true;});
 const b=device(b=>{b.profile.idle=7;b.live={id:'live',start:1700000000000,since:1700000000000,bank:0,plan:plans[0],goal:b.goal,samples:[]};});
 const s=server(),before=b.read();await sync(b,s);assert.equal(s.files[BIKE_SETTINGS_FILE],undefined);
 assert.equal(await sync(a,s),true);assert.equal(await sync(b,s),true);
 assert.equal(b.read().goal.kind,'kcal');assert.equal(b.read().goal.value,300);assert.equal(b.read().goal.weekly,5);
 assert.equal(b.read().profile.scale,'Bike pessoal');assert.equal(b.read().profile.trend,'distance');assert.equal(b.read().profile.showWeek,false);
 assert.equal(b.read().profile.awake,false);assert.equal(b.read().profile.idle,7);assert.deepEqual(b.read().live,before.live);
 assert.deepEqual(JSON.parse(b.storage.getItem(BIKE_SETTINGS_RECOVERY)),before);
 assert.equal(s.files[SYNC_FILE].content,'planning');assert.equal(s.files['retomar-bike-history.enc.json'].content,'history');
 assert.doesNotMatch(s.files[BIKE_SETTINGS_FILE].content,/Bike pessoal/);
 assert.equal((await unsealBikeSettings(s.files[BIKE_SETTINGS_FILE].content,secret)).fields.target.value.value,300);
});
test('edições independentes simultâneas, redefinição ao padrão e novo aparelho',async()=>{
 const a=device(),b=device(),s=server();a.edit(x=>x.goal.weekly=6,'A');await sync(a,s);await sync(b,s);
 a.edit(x=>{x.goal.kind='distance';x.goal.value=25},'A');
 b.edit(x=>{x.profile.weekStyle='year';x.goal.weekly=3},'B');
 assert.equal(await sync(a,s),true);assert.equal(await sync(b,s),true);assert.equal(await sync(a,s),true);
 for(const d of [a,b]){assert.equal(d.read().goal.kind,'distance');assert.equal(d.read().goal.value,25);assert.equal(d.read().goal.weekly,3);assert.equal(d.read().profile.weekStyle,'year');}
 const c=device(x=>x.goal.weekly=9);await sync(c,s);assert.equal(c.read().goal.weekly,3);
 const raw=a.storage.getItem(BIKE_KEY);await sync(a,s);assert.equal(a.storage.getItem(BIKE_KEY),raw);
});
test('falha de chave, arquivo remoto truncado e edição durante sincronização',async()=>{
 const a=device(x=>x.goal.weekly=4),b=device(),s=server();await sync(a,s);
 const raw=b.storage.getItem(BIKE_KEY);
 await assert.rejects(sync(b,s,{secret:'chave-errada-1234567'}));assert.equal(b.storage.getItem(BIKE_KEY),raw);
 s.files[BIKE_SETTINGS_FILE].truncated=true;await assert.rejects(sync(b,s));assert.equal(b.storage.getItem(BIKE_KEY),raw);
 delete s.files[BIKE_SETTINGS_FILE].truncated;
 b.edit(x=>x.profile.trend='time','B');let edited=false;
 const {sealBikeSettings}=await import('../dist/src/sync/crypto.js');
 assert.equal(await sync(b,s,{seal:async(h,key)=>{if(!edited){edited=true;b.edit(x=>x.profile.weekStyle='long','B');}return sealBikeSettings(h,key);}}),true);
 await sync(a,s);assert.equal(a.read().profile.trend,'time');assert.equal(a.read().profile.weekStyle,'long');assert.equal(a.read().goal.weekly,4);
});

test('metas mensais e anuais se sincronizam separadamente e podem ser removidas',async()=>{
 const a=device(),b=device(),s=server();
 const month={kind:'count',value:14},year={kind:'distance',value:1220.5};
 await sync(a,s);await sync(b,s);
 a.edit(x=>x.profile.monthTarget=month,'pc');
 b.edit(x=>x.profile.yearTarget=year,'mobile');
 await sync(a,s);await sync(b,s);await sync(a,s);
 for(const d of [a,b]){
  assert.deepEqual(d.read().profile.monthTarget,month);
  assert.deepEqual(d.read().profile.yearTarget,year);
 }
 b.edit(x=>x.profile.monthTarget=null,'mobile');
 await sync(b,s);await sync(a,s);
 assert.equal(a.read().profile.monthTarget,null);
 assert.deepEqual(a.read().profile.yearTarget,year);
});

test('configurações anteriores sem metas por período mantêm a meta semanal',()=>{
 const base=initialBike(),old=structuredClone(base);
 old.goal.weekly=4;noteBikeSettingsChanges(base,old,'old');
 delete old.settingsSync.fields.monthTarget;delete old.settingsSync.fields.yearTarget;
 const newer=structuredClone(old);newer.profile.monthTarget={kind:'distance',value:100};
 noteBikeSettingsChanges(old,newer,'new');
 const v=mergeBikeSettings(old.settingsSync,newer.settingsSync);
 assert.equal(v.fields.weekly.value,4);
 assert.deepEqual(v.fields.monthTarget.value,newer.profile.monthTarget);
 assert.equal(v.fields.yearTarget.value,null);
});

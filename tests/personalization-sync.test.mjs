import test from 'node:test';
import assert from 'node:assert/strict';
import {UI_KEY} from '../dist/src/repository.js';
import {PLANNING_KEY,defaults} from '../dist/src/planning.js';
import {PERSONALIZATION_FILE,PERSONALIZATION_RECOVERY,BLUR_KEY,syncPersonalization,restoreBlurPreferences} from '../dist/src/sync/personalization.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
import {syncCompanions} from '../dist/src/sync/companions.js';
const secret='token-ficticio-123456789';
function device(){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 return {storage,put(k,v){storage.setItem(k,JSON.stringify(v));},get(k){return JSON.parse(storage.getItem(k));}};
}
function server(){
 const files={[SYNC_FILE]:{content:'planning'},'retomar-appearance.enc.json':{content:'appearance'}};
 return {files,adapter:{async request(path,{method='GET',body}={}){
  assert.equal(path,'/gists/abcde12345');
  if(method==='PATCH'){assert.deepEqual(Object.keys(body.files),[PERSONALIZATION_FILE]);Object.assign(files,structuredClone(body.files));}
  return {public:false,files:structuredClone(files)};
 }}};
}
const sync=(d,s,id='A',options={})=>syncPersonalization({storage:d.storage,adapter:s.adapter,gistId:'abcde12345',secret,deviceId:id,...options});
test('desfoque por guia, organização e lembretes sincronizados sem afetar aparência e adiamentos locais',async()=>{
 const a=device(),b=device(),s=server();
 a.put(UI_KEY,{groupBy:'priority',order:'title',accent:'plum',collapsedItems:['x']});
 a.put(BLUR_KEY,{shared:'light',bike:'deep'});
 a.put(PLANNING_KEY,{...defaults(),reminders:{...defaults().reminders,aheadDays:7}});
 b.put(UI_KEY,{accent:'ruby',collapsedItems:['y']});
 b.put(PLANNING_KEY,{...defaults(),dismissals:{x:{signature:'local',until:1234567890}}});
 assert.equal(await sync(a,s),true);assert.equal(await sync(b,s,'B'),true);
 assert.equal(b.get(UI_KEY).groupBy,'priority');assert.equal(b.get(UI_KEY).order,'title');
 assert.equal(b.get(UI_KEY).accent,'ruby');assert.deepEqual(b.get(UI_KEY).collapsedItems,['y']);
 assert.equal(b.get(BLUR_KEY).shared,'light');assert.equal(b.get(BLUR_KEY).bike,'deep');
 assert.equal(b.get(PLANNING_KEY).reminders.aheadDays,7);assert.equal(b.get(PLANNING_KEY).dismissals.x.signature,'local');
 a.put(BLUR_KEY,{...a.get(BLUR_KEY),gym:'off'});
 b.put(UI_KEY,{...b.get(UI_KEY),subitemOrder:'date'});
 b.put(PLANNING_KEY,{...b.get(PLANNING_KEY),reminders:{...b.get(PLANNING_KEY).reminders,enabled:false}});
 await sync(a,s);await sync(b,s,'B');await sync(a,s);
 assert.equal(a.get(UI_KEY).subitemOrder,'date');assert.equal(a.get(BLUR_KEY).gym,'off');assert.equal(a.get(PLANNING_KEY).reminders.enabled,false);
 assert.equal(b.get(BLUR_KEY).gym,'off');
 assert.equal(s.files[SYNC_FILE].content,'planning');assert.equal(s.files['retomar-appearance.enc.json'].content,'appearance');
 assert.doesNotMatch(s.files[PERSONALIZATION_FILE].content,/priority|deep/);
 const before=a.storage.getItem(UI_KEY);s.files[PERSONALIZATION_FILE].truncated=true;
 await assert.rejects(sync(a,s));assert.equal(a.storage.getItem(UI_KEY),before);
});
test('cópia anterior preservada e restauração do desfoque não altera organização',async()=>{
 const a=device(),b=device(),s=server();
 a.put(BLUR_KEY,{shared:'deep'});b.put(BLUR_KEY,{shared:'light'});
 a.put(UI_KEY,{order:'title'});await sync(a,s);await sync(b,s,'B');
 a.put(BLUR_KEY,{shared:'off'});await sync(a,s);await sync(b,s,'B');
 assert.equal(b.get(BLUR_KEY).shared,'off');
 assert(b.get(PERSONALIZATION_RECOVERY));
 const old=b.get(PERSONALIZATION_RECOVERY)['blur.shared'];
 assert(restoreBlurPreferences(b.storage,'B'));
 assert.equal(b.get(BLUR_KEY).shared,old);assert.equal(b.get(UI_KEY).order,'title');
 await sync(b,s,'B');await sync(a,s);assert.equal(a.get(BLUR_KEY).shared,old);
});
test('falha isolada não bloqueia as outras categorias e mantém a indicação de erro',async()=>{
 const events=[],calls=[];
 const result=await syncCompanions([['a','A',async()=>{calls.push('a');throw Error('arquivo inválido')}],['b','B',async()=>{calls.push('b');return true}],['c','C',async()=>false]],{onPart:(...args)=>events.push(args)});
 assert.deepEqual(calls,['a','b']);assert.equal(result.ready,false);assert.equal(result.errors.length,1);
 assert(events.some(([id,kind])=>id==='a'&&kind==='error'));
 assert(events.some(([id,kind])=>id==='b'&&kind==='confirmed'));
 assert(events.some(([id,kind])=>id==='c'&&kind==='pending'));
});

test('desfoque próprio da guia Silhuetta sincroniza com os demais aparelhos',async()=>{
 const a=device(),b=device(),s=server();a.put(BLUR_KEY,{shared:'light',silhuetta:'deep',bike:'off'});
 assert(await sync(a,s));assert(await sync(b,s,'B'));
 assert.deepEqual(b.get(BLUR_KEY),{shared:'light',bike:'off',silhuetta:'deep'});
});

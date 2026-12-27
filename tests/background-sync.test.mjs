import test from 'node:test';
import assert from 'node:assert/strict';
import {BACKGROUND_KEY,BACKGROUND_FILE,syncBackgrounds} from '../dist/src/sync/background.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
const secret='token-ficticio-123456789';
function device(){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 return {storage,put(k,v){storage.setItem(k,JSON.stringify(v));},get(k){return JSON.parse(storage.getItem(k));}};
}
function server(){
 const files={[SYNC_FILE]:{content:'planning'},'retomar-appearance.enc.json':{content:'appearance'}};
 return {files,adapter:{async request(path,{method='GET',body}={}){
  assert.equal(path,'/gists/abcde12345');
  if(method==='PATCH'){assert.deepEqual(Object.keys(body.files),[BACKGROUND_FILE]);Object.assign(files,structuredClone(body.files));}
  return {public:false,files:structuredClone(files)};
 }}};
}
const sync=(d,s,id='A',options={})=>syncBackgrounds({storage:d.storage,adapter:s.adapter,gistId:'abcde12345',secret,deviceId:id,...options});
test('fundos preservam mudanças independentes por controle e guia',async()=>{
 const a=device(),b=device(),s=server();
 a.put(BACKGROUND_KEY,{bike:{pattern:2,speed:100},plan:{pattern:0}});
 assert.ok(await sync(a,s));assert.ok(await sync(b,s,'B'));
 const x=a.get(BACKGROUND_KEY),y=b.get(BACKGROUND_KEY);
 x.bike.pattern=5;y.bike.speed=150;
 a.put(BACKGROUND_KEY,x);b.put(BACKGROUND_KEY,y);
 assert.ok(await sync(a,s));assert.ok(await sync(b,s,'B'));assert.ok(await sync(a,s));
 for(const d of [a,b]){
  assert.deepEqual(d.get(BACKGROUND_KEY).bike,{pattern:5,speed:150});
  assert.equal(d.get(BACKGROUND_KEY).plan.pattern,0);
 }
});

test('quarta guia sincroniza fundo independente sem alterar as três anteriores',async()=>{
 const a=device(),b=device(),s=server();
 a.put(BACKGROUND_KEY,{shared:{pattern:1},gym:{speed:140},silhuetta:{pattern:3,palette:'coral',speed:175,power:40,grain:20,diff:30}});
 assert.ok(await sync(a,s));assert.ok(await sync(b,s,'B'));
 assert.deepEqual(a.get(BACKGROUND_KEY).silhuetta,b.get(BACKGROUND_KEY).silhuetta);
 assert.deepEqual(b.get(BACKGROUND_KEY).gym,{speed:140});
 assert.equal(b.get(BACKGROUND_KEY).shared.pattern,1);
});

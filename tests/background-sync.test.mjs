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

test('janelas preservam mudanças independentes e metadados do fundo',async()=>{
 const {JSDOM}=await import('jsdom');
 const w=new JSDOM('<div class="ambient-background"></div><div id="controls"></div>').window;
 const oldWindow=globalThis.window,oldDocument=globalThis.document;
 globalThis.window=w;globalThis.document=w.document;
 try{
  const {createBackground}=await import('../dist/src/background.js');
  const d=device();d.put(BACKGROUND_KEY,{bike:{pattern:2,speed:100},_sync:{version:1,fields:{}}});
  const a=createBackground(d.storage,assert.fail),b=createBackground(d.storage,assert.fail);
  function change(controller,key,value){
   w.document.getElementById('controls').innerHTML=controller.fields('bike',{});
   controller.bind('bike',{},()=>{},()=>{});
   const input=w.document.getElementById('bg-'+key);input.value=String(value);input.onchange();
  }
  change(a,'palette','plasma');change(b,'speed',150);
  assert.deepEqual(d.get(BACKGROUND_KEY).bike,{pattern:2,speed:150,palette:'plasma'});
  assert.deepEqual(d.get(BACKGROUND_KEY)._sync,{version:1,fields:{}});
  a.reload();assert.match(a.fields('bike',{}),/value="150"/);
  // A change in speed does not allocate or repaint a static canvas.
  let allocations=0,draws=0;
  w.HTMLCanvasElement.prototype.getContext=()=>({createImageData(width,height){allocations++;return{width,height,data:new Uint8ClampedArray(width*height*4)}},putImageData(){draws++}});
  a.sync('bike',{},true);assert.equal(allocations,1);assert.equal(draws,1);
  change(a,'speed',200);a.sync('bike',{},true);assert.equal(allocations,1);assert.equal(draws,1);
  change(a,'palette','coral');a.sync('bike',{},true);assert.equal(allocations,1);assert.equal(draws,2);
 }finally{w.close();if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument}
});

test('uma rodada reaproveita somente a primeira leitura, nunca a verificação ou a escrita',async()=>{
 const {companionReader}=await import('../dist/src/sync/companions.js');
 let calls=0;
 const next=companionReader({request:async()=>({public:false,revision:++calls})});
 const a=next(),b=next();
 assert.equal((await a.request('/gists/a')).revision,1);
 assert.equal((await a.request('/gists/a')).revision,2);
 assert.equal((await b.request('/gists/a')).revision,2);
 assert.equal((await b.request('/gists/a')).revision,3);
 await b.request('/gists/a',{method:'PATCH'});
 assert.equal((await next().request('/gists/a')).revision,5);
 assert.equal((await next().request('/gists/b')).revision,6);
});

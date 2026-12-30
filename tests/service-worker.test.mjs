import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../dist/service-worker.js',import.meta.url),'utf8'),scope='https://example.test/Retomar/';
function fixture({clients=[],offline=false,quota=false,entries=new Map(),showNotification=async()=>{}}={}){
 const handlers={},writes=[],waits=[],requests=[],installs=[],response={ok:true,type:'basic',clone(){return this}};
 const cache={match:async request=>entries.get(typeof request==='string'?request:request.url),put:async(key,value)=>{if(quota)throw Error('quota');writes.push(key);entries.set(key,value)},addAll:async values=>{installs.push(...values)}};
 const caches={open:async()=>cache,match:async request=>entries.get(typeof request==='string'?request:request.url),keys:async()=>[],delete:async()=>true};
 vm.runInNewContext(source,{URL,Request,Response,caches,fetch:async(request,options)=>{requests.push({url:request.url,cache:options?.cache});if(offline)throw Error('offline');return response},self:{clients:{matchAll:async()=>clients},registration:{scope,showNotification},location:{origin:new URL(scope).origin},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting(){}}});
 async function get(path,extra={}){let result;const event={request:{url:new URL(path,scope).href,method:'GET',mode:'cors',headers:{has:()=>false},...extra},respondWith:p=>result=p,waitUntil:p=>waits.push(p)};handlers.fetch(event);const value=await result;await Promise.all(waits);return value}
 return {get,writes,response,handlers,requests,installs};
}
test('offline recupera recurso conhecido mesmo com parâmetro de versão',async()=>{
 const cached={body:'css salvo'},f=fixture({offline:true,entries:new Map([[scope+'retomar.css',cached]])});assert.equal(await f.get('retomar.css?v=2'),cached);
});
test('offline usa a página inicial salva na navegação com link para tarefa',async()=>{
 const cached={body:'app salvo'},f=fixture({offline:true,entries:new Map([[scope+'index.html',cached]])});assert.equal(await f.get('?item=ficticio',{mode:'navigate'}),cached);
});
test('quota no cache não produz rejeição nem impede a resposta online',async()=>{
 const f=fixture({quota:true});assert.equal(await f.get('src/app.js'),f.response);
});
test('cache dinâmico fica limitado aos arquivos do app e normaliza parâmetros',async()=>{
 const f=fixture();await f.get('retomar.css?v=2');await f.get('arquivo-fora-do-app.json');assert.deepEqual(f.writes,[scope+'retomar.css']);
});
test('não intercepta autorização, outros domínios nem gravações',async()=>{
 const f=fixture();assert.equal(await f.get('src/app.js',{headers:{has:()=>true}}),undefined);assert.equal(await f.get('https://outro.test/file'),undefined);assert.equal(await f.get('src/app.js',{method:'POST'}),undefined);
});
test('push sem janela aberta solicita vibração apenas para avisos com alerta',async()=>{
 const notifications=[];
 const {handlers}=fixture({showNotification:async(title,options)=>notifications.push(options)});
 for(const silent of [undefined,false,true]){
   let completion;
   handlers.push({data:{json:()=>({title:'Prazo',silent})},waitUntil:p=>{completion=p}});
   await completion;
 }
 assert.equal(notifications.length,3);
 for(const options of notifications.slice(0,2)){
   assert.deepEqual(Array.from(options.vibrate),[200,100,200]);
   assert.equal(options.renotify,true);
 }
 assert.equal(notifications[2].silent,true);
 assert.equal(notifications[2].vibrate,undefined);
});

test('instalação busca o shell atual sem reutilizar respostas HTTP antigas',async()=>{
 const f=fixture();let completion;f.handlers.install({waitUntil:p=>{completion=p}});await completion;
 assert.ok(f.installs.length>20);for(const request of f.installs){assert.ok(request.url.startsWith(scope));assert.equal(request.cache,'reload');}
});
test('arquivos do app revalidam o cache HTTP e outros recursos mantêm seu comportamento',async()=>{
 const f=fixture();await f.get('src/app.js?v=1.8.1');await f.get('arquivo-fora-do-app.json');
 assert.equal(f.requests[0].cache,'no-cache');assert.equal(f.requests[1].cache,undefined);
});
test('entrada HTML aponta para a versão atual e preserva o caminho offline',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
 const entry=html.match(/src="\.\/src\/app\.js\?v=([^"]+)"/);assert.ok(entry);assert.equal(entry[1],pkg.version);assert.ok(source.includes("'./src/app.js'"));
});

test('offline ignora outro aplicativo e não usa arquivos de caches globais',async()=>{const f=fixture({offline:true,entries:new Map([[scope+'secret.json',{body:'other cache'}]])});assert.equal(await f.get('https://example.test/Estante/'),undefined);assert.equal((await f.get('secret.json')).type,'error');});

test('Silhuetta abre com os recursos instalados e recupera ausentes pela rede',async()=>{
 const paths=['src/silhuetta-ui.js','src/silhuetta/engine.js','silhuetta/layout.css','silhuetta/retomar.css'];
 const cached={body:'instalado'},f=fixture({entries:new Map(paths.map(path=>[scope+path,cached]))});
 for(const path of paths)assert.equal(await f.get(path),cached);
 assert.equal(f.requests.length,0);
 assert.equal(await f.get('src/silhuetta/metrics.js'),f.response);
 assert.equal(f.requests.length,1);
 assert.deepEqual(f.writes,[scope+'src/silhuetta/metrics.js']);
});

test('recibo local não inclui conteúdo e diferencia falha na exibição do aviso',async()=>{
 for(const presented of [true,false]){
   let done,received;
   const {handlers}=fixture({clients:[{postMessage:m=>received=m}],showNotification:async()=>{if(!presented)throw Error('blocked')}});
   handlers.push({data:{json:()=>({title:'Particular',item:'privado'})},waitUntil:p=>done=p});
   if(presented)await done;else await assert.rejects(done,/blocked/);
   assert.equal(received.type,'retomar-push-receipt');
   assert.equal(received.receipt.presented,presented);
   assert.ok(Number.isSafeInteger(received.receipt.receivedAt));
   assert.deepEqual(Object.keys(received.receipt).sort(),['presented','receivedAt']);
 }
});

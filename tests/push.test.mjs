import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState,activeAreas,updateItem} from '../dist/src/domain.js';
import {defaults,postpone} from '../dist/src/planning.js';
import {pushSchedule,PushClient,PUSH_KEY,validatePushOptions} from '../dist/src/push.js';
import {encryptedBody,base64,unbase64,sendPush,validEndpoint} from '../server/webpush.js';
import worker,{validateEntries,Device} from '../server/worker.js';
import {DatabaseSync} from 'node:sqlite';
const at=Date.parse('2026-11-03T12:00Z');
function fixture(){const state=initialState(),areaId=activeAreas(state)[0].id;for(const [id,fields] of [['p',{date:'2026-11-04',time:'12:00'}],['c',{parentId:'p',date:'2026-11-03',time:'13:00'}],['none',{}],['done',{date:'2026-11-03',status:'done'}],['old',{date:'2026-11-01'}]])updateItem(state,id,{title:id,areaId,priority:'normal',status:'pending',notes:'private',date:'',time:'',...fields},'qa');const prefs=defaults();prefs.timeZone='America/Sao_Paulo';return {state,prefs}}
const options={minutes:15,defaultTime:'09:00'};
test('push usa o prazo de cada subitem e ignora sem data, concluídos e históricos',()=>{const f=fixture(),entries=pushSchedule(f.state,f.prefs,options,at);assert.deepEqual(entries.map(e=>e.item),['c','p']);assert.equal(entries[0].at,Date.parse('2026-11-03T15:45Z'));assert.ok(!JSON.stringify(entries).includes('private'))});
test('editar título mantém tag; mudar prazo atualiza; concluir retira o agendamento',()=>{const f=fixture(),before=pushSchedule(f.state,f.prefs,options,at)[0];updateItem(f.state,'c',{title:'changed'},'qa');assert.equal(pushSchedule(f.state,f.prefs,options,at)[0].tag,before.tag);updateItem(f.state,'c',{time:'14:00'},'qa');assert.notEqual(pushSchedule(f.state,f.prefs,options,at)[0].tag,before.tag);updateItem(f.state,'c',{status:'done'},'qa');assert.equal(pushSchedule(f.state,f.prefs,options,at).length,1)});
test('tarefas sem horário usam o horário configurado e fuso local',()=>{const f=fixture();updateItem(f.state,'none',{date:'2026-11-04'},'qa');const entry=pushSchedule(f.state,f.prefs,options,at).find(x=>x.item==='none');assert.equal(entry.at,Date.parse('2026-11-04T11:45Z'))});
test('adiamento interno altera também a hora do envio push',()=>{const f=fixture(),now=new Date('2026-11-03T15:50Z');f.prefs=postpone(f.prefs,f.state.items.c,now);const e=pushSchedule(f.state,f.prefs,options,+now)[0];assert.equal(e.at,+now+3600000)});
test('opções e agendas absurdas são recusadas',()=>{assert.throws(()=>validatePushOptions({minutes:-1,defaultTime:'09:00'}));assert.throws(()=>validatePushOptions({minutes:15,defaultTime:'24:00'}));assert.throws(()=>validateEntries([{tag:'x',item:'a',title:'ok',at:NaN}]));assert.throws(()=>validateEntries(Array(5001).fill({})))});
function clientFixture({server='https://push.example',fail=false}={}){const f=fixture(),disk=new Map(),requests=[];let unsubscribed=0;const target={isSecureContext:true,crypto,PushManager:{},Notification:{requestPermission:async()=>'granted'},navigator:{serviceWorker:{ready:Promise.resolve({pushManager:{getSubscription:async()=>({toJSON:()=>({endpoint:'https://fcm.googleapis.com/fake',keys:{}}),unsubscribe:async()=>{unsubscribed++}})}})}},fetch:async(url,init)=>{requests.push({url,init});if(fail&&url.endsWith('/schedule'))return Response.json({}, {status:503});return Response.json(url.endsWith('/config')?{publicKey:base64(new Uint8Array(65))}:{ok:true})}};const storage={getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v)};const client=new PushClient({storage,target,server,getState:()=>f.state,getPreferences:()=>f.prefs});return {...f,client,target,disk,requests,unsubscribed:()=>unsubscribed}}
test('sem servidor não pede permissão nem promete envio',async()=>{const f=clientFixture({server:''});let prompted=0;f.target.Notification.requestPermission=async()=>{prompted++};await assert.rejects(f.client.enable(options),/ainda não/);assert.equal(prompted,0);assert.equal(f.requests.length,0)});
test('permissão recusada não registra dados',async()=>{const f=clientFixture();f.target.Notification.requestPermission=async()=>'denied';await assert.rejects(f.client.enable(options),/não concedida/);assert.equal(f.requests.length,0);assert.equal(f.client.active,false)});
test('ativação envia assinatura e prazos sem observações; envios iguais são evitados',async()=>{const f=clientFixture();await f.client.enable(options);await f.client.sync();await f.client.sync();assert.equal(f.requests.filter(r=>r.url.endsWith('/schedule')).length,1);assert.equal(f.client.active,true);const r=f.requests.at(-1);assert.ok(r.init.headers.Authorization.startsWith('Bearer '));assert.ok(!r.init.body.includes('private'));assert.ok(f.disk.get(PUSH_KEY))});
test('desativar apaga primeiro a fila remota e depois a assinatura local',async()=>{const f=clientFixture();await f.client.enable(options);await f.client.disable();assert.equal(f.requests.at(-1).init.method,'DELETE');assert.equal(f.client.active,false);assert.equal(f.unsubscribed(),1)});
test('falha ao cancelar preserva a credencial para permitir nova tentativa',async()=>{const f=clientFixture({fail:true});await assert.rejects(f.client.enable(options));assert.ok(f.client.error);await assert.rejects(f.client.disable());assert.equal(f.client.active,false);assert.ok(f.client.data.token);assert.equal(f.unsubscribed(),0)});
test('falha no armazenamento não cria assinatura órfã no servidor',async()=>{const f=clientFixture();f.client.storage.setItem=()=>{throw Error('quota')};await assert.rejects(f.client.enable(options),/quota/);assert.equal(f.requests.filter(r=>r.url.endsWith('/schedule')).length,0)});
async function subscription(){const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);return {pair,sub:{endpoint:'https://fcm.googleapis.com/fcm/send/qa',keys:{p256dh:base64(await crypto.subtle.exportKey('raw',pair.publicKey)),auth:base64(crypto.getRandomValues(new Uint8Array(16)))}}}}
const join=(...arrays)=>{const b=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let pos=0;for(const a of arrays){b.set(a,pos);pos+=a.length}return b};
async function derive(key,salt,info,bits){const k=await crypto.subtle.importKey('raw',key,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,bits))}
test('payload Web Push descriptografa com chave do receptor conforme RFC 8291',async()=>{const {pair,sub}=await subscription(),payload={title:'Lembrete <seguro> café',item:'c'},body=await encryptedBody(sub,payload),salt=body.slice(0,16),sender=body.slice(21,86);assert.equal(new DataView(body.buffer).getUint32(16),4096);assert.equal(body[20],65);const pub=await crypto.subtle.importKey('raw',sender,{name:'ECDH',namedCurve:'P-256'},false,[]),shared=await crypto.subtle.deriveBits({name:'ECDH',public:pub},pair.privateKey,256),enc=new TextEncoder();const ikm=await derive(shared,unbase64(sub.keys.auth),join(enc.encode('WebPush: info\0'),unbase64(sub.keys.p256dh),sender),256),cek=await derive(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),128),nonce=await derive(ikm,salt,enc.encode('Content-Encoding: nonce\0'),96),key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']);const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},key,body.slice(86)));assert.equal(plain.at(-1),2);assert.deepEqual(JSON.parse(new TextDecoder().decode(plain.slice(0,-1))),payload)});
test('VAPID assina JWT válido com audience do provedor e não segue redirecionamentos',async()=>{const {sub}=await subscription(),keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),jwk=await crypto.subtle.exportKey('jwk',keys.privateKey),publicKey=base64(await crypto.subtle.exportKey('raw',keys.publicKey));let received;await sendPush(sub,{title:'test'},{VAPID_PRIVATE_JWK:JSON.stringify(jwk),VAPID_PUBLIC_KEY:publicKey,VAPID_SUBJECT:'https://sosoft142.github.io/Retomar/'},async(url,init)=>{received={url,init};return new Response('',{status:201})});const token=received.init.headers.Authorization.match(/t=(.*), k=/)[1],[head,claims,sig]=token.split('.');assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,unbase64(sig),new TextEncoder().encode(head+'.'+claims)));assert.equal(JSON.parse(new TextDecoder().decode(unbase64(claims))).aud,'https://fcm.googleapis.com');assert.equal(received.init.redirect,'manual');assert.equal(received.init.headers.Urgency,'high')});
test('endpoints privados, HTTP, credenciais e hosts falsos são bloqueados',()=>{for(const host of ['http://fcm.googleapis.com/x','https://127.0.0.1/x','https://fcm.googleapis.com.evil.example/x','https://a@fcm.googleapis.com/x','https://fcm.googleapis.com:8080/x'])assert.equal(validEndpoint(host),false);assert.equal(validEndpoint('https://fcm.googleapis.com/fcm/send/x'),true)});
function deviceFixture(){const db=new DatabaseSync(':memory:'),kv=new Map();let alarm;const ctx={blockConcurrencyWhile:fn=>fn(),storage:{sql:{exec:(sql,...params)=>{const q=db.prepare(sql);if(/^(SELECT|PRAGMA)/i.test(sql))return {toArray:()=>q.all(...params)};q.run(...params);return {toArray:()=>[]}}},transactionSync:fn=>{db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},put:async(k,v)=>kv.set(k,v),get:async k=>kv.get(k),delete:async keys=>keys.forEach(k=>kv.delete(k)),setAlarm:async a=>alarm=a,deleteAlarm:async()=>alarm=null}};return {device:new Device(ctx,{}),db,ctx,kv,alarm:()=>alarm}}
test('servidor substitui fila, conserva entregas confirmadas e elimina tudo ao desativar',async()=>{const f=deviceFixture(),{sub}=await subscription(),entry={tag:'tag',item:'a',title:'Prazo',at:Date.now()+60000};const post=()=>new Request('https://push.example/schedule',{method:'POST',body:JSON.stringify({subscription:sub,entries:[entry]})});assert.equal((await f.device.fetch(post())).status,200);assert.ok(f.alarm());f.db.prepare('INSERT INTO sent(tag,at) VALUES(?,?)').run('tag',Date.now());await f.device.fetch(post());assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n,0);await f.device.fetch(new Request('https://push.example/schedule',{method:'DELETE'}));assert.equal(f.kv.get('revoked'),true);assert.equal(f.alarm(),null);assert.equal((await f.device.fetch(post())).status,410);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n,0);f.db.close()});
test('servidor rejeita origem externa e não cria aparelho sem autorização',async()=>{const env={APP_ORIGIN:'https://sosoft142.github.io',VAPID_PRIVATE_JWK:'{}',VAPID_PUBLIC_KEY:'x'};assert.equal((await worker.fetch(new Request('https://push.example/schedule',{headers:{Origin:'https://evil.example'}}),env)).status,403);assert.equal((await worker.fetch(new Request('https://push.example/schedule',{headers:{Origin:env.APP_ORIGIN}}),env)).status,401)});
test('service worker recebe push e abre somente caminho do app, sem URL externa do payload',async()=>{const sw=await readFile(new URL('../dist/service-worker.js',import.meta.url),'utf8');assert.match(sw,/addEventListener\('push'/);assert.match(sw,/showNotification/);assert.match(sw,/url.searchParams.set\('item'/);assert.ok(!sw.includes('message.url'))});
test('bundle publicado não contém integração de agenda nem credenciais VAPID privadas',async()=>{for(const name of ['app.js','planning.js','planning-ui.js','push.js','push-config.js','push-ui.js']){const content=await readFile(new URL('../dist/src/'+name,import.meta.url),'utf8');assert.doesNotMatch(content,/calendar.google.com|Google Agenda|calendarTemplate|calendarEvent|VAPID_PRIVATE/)} });
test('adiar tarefa já vencida agenda o aviso para o novo horário',()=>{const f=fixture(),now=new Date('2026-11-03T16:10Z');f.prefs=postpone(f.prefs,f.state.items.c,now);assert.equal(pushSchedule(f.state,f.prefs,options,+now).find(e=>e.item==='c').at,+now+3600000)});
test('servidor conserva data distante válida e rejeita tags repetidas antes de alterar a fila',()=>{const e={tag:'x',item:'id',title:'Prazo distante',at:Date.parse('2200-12-31T12:00Z')};assert.equal(validateEntries([e])[0].at,e.at);assert.throws(()=>validateEntries([e,e]))});
test('alarme confirma entrega e limpa fila quando provedor expira a assinatura',async()=>{
 const f=deviceFixture(),{sub}=await subscription(),keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);f.device.env={VAPID_PRIVATE_JWK:JSON.stringify(await crypto.subtle.exportKey('jwk',keys.privateKey)),VAPID_PUBLIC_KEY:base64(await crypto.subtle.exportKey('raw',keys.publicKey)),VAPID_SUBJECT:'https://sosoft142.github.io/Retomar/'};
 await f.ctx.storage.put('subscription',sub);f.db.prepare('INSERT INTO jobs(tag,item,title,at) VALUES(?,?,?,?)').run('one','c','Aviso',Date.now()-1000);
 const original=globalThis.fetch;let count=0;try{globalThis.fetch=async()=>{count++;return new Response('',{status:201})};await f.device.alarm();assert.equal(count,1);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sent').get().n,1);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM jobs').get().n,0);f.db.prepare('INSERT INTO jobs(tag,item,title,at) VALUES(?,?,?,?)').run('two','c','Outro',Date.now()-1000);globalThis.fetch=async()=>new Response('',{status:410});await f.device.alarm();assert.equal(f.kv.size,0);assert.equal(f.alarm(),null)}finally{globalThis.fetch=original;f.db.close()}
});
test('falha transitória de envio persiste nova tentativa com espera',async()=>{
 const f=deviceFixture(),{sub}=await subscription();await f.ctx.storage.put('subscription',sub);f.db.prepare('INSERT INTO jobs(tag,item,title,at) VALUES(?,?,?,?)').run('retry','c','Aviso',Date.now()-1000);
 await f.device.alarm();const row=f.db.prepare('SELECT * FROM jobs').get();assert.equal(row.attempts,1);assert.ok(row.at>Date.now());assert.ok(f.alarm()>Date.now());f.db.close();
});
test('reativação explícita troca credencial revogada, sem recriar a fila antiga',async()=>{const f=clientFixture();f.client.data={token:'old-device',confirmed:false,options,subscription:{}};const original=f.target.fetch;let first=true;f.target.fetch=async(url,init)=>{if(url.endsWith('/schedule')&&first){first=false;return Response.json({error:'Device revoked'},{status:410})}return original(url,init)};await f.client.enable(options);assert.equal(f.client.active,true);assert.notEqual(f.client.data.token,'old-device');assert.equal(f.requests.filter(x=>x.url.endsWith('/schedule')).length,1)});

test('teste em segundo plano usa a fila confirmada, persiste e evita duplicatas',async()=>{
 const f=clientFixture();
 await f.client.enable(options);
 const before=Date.now();
 const at=await f.client.backgroundTest();
 assert.ok(at>=before+120000 && at<=Date.now()+120000);
 assert.equal(await f.client.backgroundTest(),at);
 const request=f.requests.at(-1);
 assert.ok(request.url.endsWith('/schedule'));
 assert.equal(request.init.keepalive,true);
 const entries=JSON.parse(request.init.body).entries;
 assert.deepEqual(entries.filter(e=>e.tag.startsWith('retomar-prova-')).map(e=>e.at),[at]);
 assert.equal(f.client.data.backgroundTestAt,at);
});

test('antecedência perdida usa o prazo, preserva a tag e respeita silêncio e cancelamento',()=>{
 const f=fixture(),early=pushSchedule(f.state,f.prefs,options,at)[0];
 const now=Date.parse('2026-11-03T15:55Z');
 const late=pushSchedule(f.state,f.prefs,options,now)[0];
 assert.equal(late.at,Date.parse('2026-11-03T16:00Z'));
 assert.equal(late.tag,early.tag);
 const quiet={...options,quietEnabled:true,quietStart:'13:00',quietEnd:'14:30'};
 assert.equal(pushSchedule(f.state,f.prefs,quiet,now)[0].at,Date.parse('2026-11-03T17:30Z'));
 assert.ok(!pushSchedule(f.state,f.prefs,options,now,{c:{mode:'off'}}).some(x=>x.item==='c'));
});
test('falha de leitura não envia uma agenda vazia e não substitui a confirmação',async()=>{
 const f=clientFixture();await f.client.enable(options);
 const before=f.client.data.lastSchedule,n=f.requests.length;
 f.client.blocked=()=>true;
 await f.client.sync();assert.match(f.client.error,/Recupere/);
 f.client.blocked=()=>false;f.disk.set('entrelinhas-vida:bike:v1','{');
 await f.client.sync();assert.match(f.client.error,/bicicleta/);
 assert.equal(f.requests.length,n);assert.deepEqual(f.client.data.lastSchedule,before);
});
test('revalidação detecta assinatura trocada e permissão revogada',async()=>{
 const f=clientFixture();await f.client.enable(options);
 const manager=(await f.target.navigator.serviceWorker.ready).pushManager;
 manager.getSubscription=async()=>({toJSON:()=>({endpoint:'https://fcm.googleapis.com/new',keys:{}})});
 f.client.checked=0;await f.client.sync();
 assert.equal(JSON.parse(f.requests.at(-1).init.body).subscription.endpoint,'https://fcm.googleapis.com/new');
 f.target.Notification.permission='denied';await f.client.sync();
 assert.match(f.client.error,/Permita/);assert.equal(f.client.verified,false);
});
test('reinscreve assinatura ausente sem solicitar nova permissão',async()=>{
 const f=clientFixture();await f.client.enable(options);
 f.target.Notification.permission='granted';f.target.Notification.requestPermission=()=>assert.fail();
 const manager=(await f.target.navigator.serviceWorker.ready).pushManager;
 manager.getSubscription=async()=>null;manager.subscribe=async()=>({toJSON:()=>({endpoint:'novo'})});
 f.client.checked=0;await f.client.sync();
 assert.equal(f.client.data.subscription.endpoint,'novo');assert.equal(f.client.verified,true);
});
test('duas abas compartilham confirmação sem repetir o envio',async()=>{
 const f=clientFixture();f.target.navigator.locks={request:(_,fn)=>fn()};
 await f.client.enable(options);
 const other=new PushClient({storage:f.client.storage,target:f.target,server:f.client.server,getState:()=>f.state,getPreferences:()=>f.prefs});
 await Promise.all([other.sync(),other.sync(),other.sync()]);assert.equal(other.verified,true);
 assert.equal(f.requests.filter(r=>r.url.endsWith('/schedule')).length,1);
});
test('valida limite do corpo antes da transmissão',async()=>{
 const f=clientFixture();
 await assert.rejects(f.client.request('/schedule',{title:'é'.repeat(760000)}),/1,5 MB/);
 assert.equal(f.requests.length,0);
});
test('atualização parcial preserva outros jobs e tentativas, rejeita base desatualizada',async()=>{
 const f=deviceFixture(),{sub}=await subscription(),now=Date.now();
 const post=body=>f.device.fetch(new Request('https://test/schedule',{method:'POST',body:JSON.stringify({subscription:sub,...body})}));
 const first={tag:'one',item:'a',title:'A',at:now-90000},second={tag:'two',item:'b',title:'B',at:now+90000};
 const a=await (await post({entries:[first,second]})).json();assert.equal(a.count,2);
 f.db.prepare('UPDATE jobs SET attempts=3,at=? WHERE tag=?').run(now+240000,'one');
 const b=await (await post({entries:[],base:a.revision,removed:[],retry:[first]})).json();
 assert.equal(b.count,2);assert.equal(b.nextAt,second.at);
 assert.equal((await post({entries:[],base:a.revision,removed:['one']})).status,409);
 const row=f.db.prepare("SELECT * FROM jobs WHERE tag='one'").get();
 assert.equal(row.at,now+240000);assert.equal(row.attempts,3);
 const c=await (await post({entries:[second],retry:[{...first,title:'Genérico'}]})).json();
 assert.equal(c.count,2);assert.equal(f.db.prepare("SELECT title FROM jobs WHERE tag='one'").get().title,'Genérico');
 const d=await (await post({entries:[],base:c.revision,removed:['one']})).json();assert.equal(d.count,1);
 f.db.prepare("INSERT INTO sent VALUES('two',?)").run(now);
 const e=await (await post({entries:[second]})).json();
 assert.equal(e.count,0);assert.equal(e.nextAt,null);assert.equal(f.alarm(),null);
 f.db.close();
});
test('renovação do navegador troca apenas a inscrição vinculada e preserva o alarme',async()=>{
 const f=deviceFixture(),{sub}=await subscription(),next={...sub,endpoint:'https://fcm.googleapis.com/novo'};
 const send=(path,body)=>f.device.fetch(new Request('https://test/'+path,{method:'POST',body:JSON.stringify(body)}));
 const at=Date.now()+500000;
 await send('schedule',{subscription:sub,entries:[{tag:'a',item:'a',title:'a',at}]});
 assert.equal((await send('renew',{subscription:next,previous:'other'})).status,409);
 assert.equal((await send('renew',{subscription:next,previous:sub.endpoint})).status,200);
 assert.equal(f.kv.get('subscription').endpoint,next.endpoint);assert.equal(f.alarm(),at);f.db.close();
});
test('cliente envia somente a alteração e adota contagem real do servidor',async()=>{
 const f=clientFixture();for(const id of ['c','p'])updateItem(f.state,id,{date:'2199-11-11'},'qa');
 const old=f.target.fetch;
 f.target.fetch=async(url,init)=>{const response=await old(url,init);return url.endsWith('/schedule')?Response.json({ok:true,revision:crypto.randomUUID(),count:0,nextAt:null}):response};
 await f.client.enable(options);assert.equal(f.client.data.lastSchedule.count,0);assert.equal(f.client.data.lastSchedule.nextAt,null);
 updateItem(f.state,'c',{title:'Novo título'},'qa');await f.client.sync();
 const data=JSON.parse(f.requests.at(-1).init.body);assert.ok(data.base);assert.deepEqual(data.entries.map(e=>e.item),['c']);
});

test('endpoint recusado não recebe nova confirmação até renovar a inscrição',async()=>{
 const f=deviceFixture(),{sub}=await subscription();
 const {createHash}=await import('node:crypto');
 const hash=Array.from(createHash('sha256').update(sub.endpoint).digest()).join('-');
 f.db.prepare('INSERT INTO rejected VALUES(1,?)').run(hash);
 const post=subscription=>f.device.fetch(new Request('https://test/schedule',{method:'POST',body:JSON.stringify({subscription,entries:[]})}));
 assert.equal((await post(sub)).status,412);
 assert.equal((await post({...sub,endpoint:'https://fcm.googleapis.com/replacement'})).status,200);
 f.db.close();
});
test('resposta de inscrição expirada renova apenas uma vez, sem apagar preferências',async()=>{
 const f=clientFixture();await f.client.enable(options);f.target.Notification.permission='granted';
 const manager=(await f.target.navigator.serviceWorker.ready).pushManager;
 let sub=await manager.getSubscription(),renewals=0;
 sub.endpoint=sub.toJSON().endpoint;
 manager.getSubscription=async()=>sub;
 manager.subscribe=async()=>{renewals++;sub={toJSON:()=>({endpoint:'novo'})};return sub};
 const original=f.target.fetch;
 f.target.fetch=(url,init)=>url.endsWith('/schedule')&&JSON.parse(init.body).subscription.endpoint!=='novo'?Response.json({}, {status:412}):original(url,init);
 await f.client.upload(true);
 assert.equal(renewals,1);assert.equal(f.client.data.subscription.endpoint,'novo');
 assert.equal(f.client.options().minutes,15);
});
test('falha ao agendar teste não exibe uma prova inexistente',async()=>{
 const f=clientFixture();await f.client.enable(options);
 f.target.fetch=async()=>Response.json({},{status:503});
 await assert.rejects(f.client.backgroundTest(),/503/);assert.equal(f.client.data.backgroundTestAt,undefined);
});

import {createNoticeSync} from '../dist/src/sync/notices.js';
import {unsealNotices} from '../dist/src/sync/crypto.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
async function paired(){
 const server=deviceFixture(),{sub}=await subscription(),phone=fixture(),pc=structuredClone(phone);
 const files={[SYNC_FILE]:{content:'v1'}},origin='https://example.test',requests=[];
 const env={APP_ORIGIN:origin,VAPID_PRIVATE_JWK:'{}',VAPID_PUBLIC_KEY:'fake',DEVICES:{idFromName:id=>id,get:id=>{requests.push(id);return server.device}}};
 const target={fetch:(url,init)=>worker.fetch(new Request(url,{...init,headers:{...init.headers,Origin:origin}}),env)};
 const token='x'.repeat(64);
 const client=(ctx,enabled)=>{
   const disk=new Map(),storage={getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v)};
   if(enabled)storage.setItem(PUSH_KEY,JSON.stringify({confirmed:true,token,subscription:sub,backgroundTestAt:Date.now()+120000,options:{receiveShared:true,private:true,silent:true,minutes:30}}));
   return new PushClient({target,storage,server:'https://push.test',getState:()=>ctx.state,getPreferences:()=>ctx.prefs});
 };
 const a=client(phone,true),b=client(pc,false);
 const adapter={async request(path,{body}){
   if(body)for(const [name,file] of Object.entries(body.files)){if(file)files[name]=file;else delete files[name]}
   return {public:false,files:structuredClone(files)};
 }};
 const args=ctx=>({adapter,secret:'a-private-test-key',gistId:'ab12345',signal:new AbortController().signal,verified:structuredClone(ctx.state),verifiedText:files[SYNC_FILE].content,ensure(){},isEditing:()=>false});
 const owner=createNoticeSync(a),peer=createNoticeSync(b);
 await a.upload();assert.equal(await owner(args(phone)),true);
 const name=Object.keys(files).find(n=>n.startsWith('retomar-notices-'));
 const payload=await unsealNotices(files[name].content,args(phone).secret);
 const access={Authorization:'Retomar '+payload.id+'.'+payload.grant};
 const send=(path,body,headers=access)=>target.fetch('https://push.test/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
 const jobs=()=>server.db.prepare('SELECT * FROM jobs ORDER BY item').all();
 return {server,files,name,owner,peer,a,b,pc,phone,args,payload,send,jobs,requests};
}
test('PC sem notificações altera e cancela prazos do telefone fechado, preservando privacidade, bicicleta e teste',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 assert.doesNotMatch(JSON.stringify(f.payload),/endpoint|subscription|xxxxxx|auth"|p256dh/);
 assert.doesNotMatch(f.files[f.name].content,/grant|private|p256dh/);
 f.server.db.prepare('INSERT INTO jobs(tag,item,title,at) VALUES(?,?,?,?)').run('bike','retomar-bike-reminder','Bike',Date.now()+900000);
 updateItem(f.pc.state,'c',{date:'2199-06-08',time:'13:00',title:'Sigiloso'},'pc');
 f.files[SYNC_FILE].content='v2';
 assert.equal(await f.peer(f.args(f.pc)),true);
 const task=f.jobs().find(j=>j.item==='c');assert.ok(task);
 assert.equal(task.at,Date.parse('2199-06-08T15:30:00Z'));
 assert.equal(JSON.parse(task.presentation).silent,true);assert.doesNotMatch(task.title,/Sigiloso/);
 const n=f.requests.length;await f.peer(f.args(f.pc));assert.equal(f.requests.length,n);
 assert.equal(new Set(f.requests).size,1);
 await assert.rejects(f.a.upload(true),/outro aparelho/);
 assert.ok(f.jobs().some(j=>j.item==='c'));
 updateItem(f.pc.state,'c',{status:'done'},'pc');f.files[SYNC_FILE].content='v3';
 assert.equal(await f.peer(f.args(f.pc)),true);
 assert.deepEqual(f.jobs().map(j=>j.item),['retomar-bike-reminder','retomar-prova']);
 f.phone.state=structuredClone(f.pc.state);await f.a.sync();
 assert.equal(await f.owner(f.args(f.phone)),true);assert.equal(f.a.error,'');
});
test('autorização de planejamento não administra inscrição, testes ou bicicleta e é revogada ao desativar',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 assert.equal((await f.send('test',{})).status,401);
 assert.equal((await f.send('schedule',{})).status,401);
 assert.equal((await f.send('unlink',{})).status,401);
 assert.equal((await f.send('planning',null,{Authorization:'Retomar '+f.payload.id+'.'+'0'.repeat(64)})).status,403);
 const {revision}=await (await f.send('planning')).json();
 const body={guard:revision,plan:'0'.repeat(64),entries:[{tag:'x',item:'retomar-prova',title:'fail',at:Date.now()+60000}]};
 assert.equal((await f.send('planning',body)).status,400);
 assert.equal((await f.send('planning',{...body,entries:[],guard:'old'})).status,409);
 await f.a.saveOptions({...f.a.options(),receiveShared:false});
 assert.equal((await f.send('planning')).status,403);
 await f.owner(f.args(f.phone));assert.equal(f.files[f.name],undefined);
});
test('uma edição concorrente no backup impede que um PC atrasado substitua a fila',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 updateItem(f.pc.state,'p',{date:'2199-06-08'},'pc');
 const args=f.args(f.pc),request=args.adapter.request;let reads=0;
 args.adapter.request=async(...a)=>{if(++reads===2)f.files[SYNC_FILE].content='newer';return request(...a)};
 assert.equal(await f.peer(args),false);assert.equal(f.jobs().some(j=>j.item==='p'),false);
});

test('vínculo recusado não confirma o envio e a próxima sincronização tenta de novo',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 const saved=f.server.kv.get('sharing');f.server.kv.delete('sharing');
 await assert.rejects(f.peer(f.args(f.pc)),/recusou o vínculo/);
 f.server.kv.set('sharing',saved);
 const n=f.requests.length;assert.equal(await f.peer(f.args(f.pc)),true);assert.ok(f.requests.length>n);
 const after=f.requests.length;await f.peer({...f.args(f.pc),manual:true});assert.ok(f.requests.length>after);
});
test('recusa na gravação não fica no cache e o reenvio respeita as regras do destino',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 updateItem(f.pc.state,'p',{date:'2199-06-08',time:'14:00'},'pc');
 f.files[SYNC_FILE].content='alterado';
 const fetch=f.b.target.fetch;
 f.b.target.fetch=(url,opt)=>url.endsWith('/planning')&&opt.method==='POST'?Response.json({},{status:403}):fetch(url,opt);
 await assert.rejects(f.peer(f.args(f.pc)),/recusou o vínculo/);
 assert.ok(!f.jobs().some(j=>j.item==='p'));
 f.b.target.fetch=fetch;await f.peer(f.args(f.pc));assert.ok(f.jobs().some(j=>j.item==='p'));
});
test('ao desativar os avisos o aparelho remove apenas o próprio perfil criptografado',async t=>{
 const f=await paired();t.after(()=>f.server.db.close());
 f.a.registration=async()=>({pushManager:{getSubscription:async()=>null}});
 await f.a.disable();await f.owner(f.args(f.phone));
 assert.equal(f.files[f.name],undefined);assert.ok(f.files[SYNC_FILE]);assert.equal(f.a.data.retired,undefined);
});

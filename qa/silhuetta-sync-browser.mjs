import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+sep))throw Error('invalid');if((await stat(f)).isDirectory())f=resolve(f,'index.html');res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}catch{res.statusCode=404;res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),headless:true,args:['--no-sandbox']});
const token='token-ficticio-silhuetta-apenas-teste',filename='silhueta.enc.json',id='1234567890abcdef',key='silhueta.app.v1';
let gist=null,writes=0,requests=0;
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,x-github-api-version,accept','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
async function routeApi(route){
 const req=route.request(),method=req.method(),url=new URL(req.url());if(method==='OPTIONS')return route.fulfill({status:204,headers});
 assert.equal((await req.allHeaders()).authorization,'Bearer '+token);requests++;
 if(method==='GET'&&url.pathname==='/gists')return route.fulfill({headers,json:gist?[gist]:[]});
 if(method==='POST'&&url.pathname==='/gists'){assert.equal(gist,null);const body=req.postDataJSON();assert.equal(body.public,false);assert.deepEqual(Object.keys(body.files),[filename]);gist={id,public:false,files:body.files};writes++;return route.fulfill({status:201,headers,json:gist})}
 if(url.pathname==='/gists/'+id&&gist){if(method==='PATCH'){const body=req.postDataJSON();assert.deepEqual(Object.keys(body.files),[filename]);gist.files={...gist.files,...body.files};writes++}return route.fulfill({headers,json:gist})}
 throw Error('Requisição de nuvem simulada não prevista: '+method+' '+url.pathname);
}
async function makeDevice(width,seed){
 const c=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
 await c.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('data:')?r.continue():r.abort());await c.route('https://api.github.com/**',routeApi);
 if(seed)await c.addInitScript(({key,seed})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))},{key,seed});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('.retomar-sections [data-page=silhuetta]').click();const ui=p.locator('.retomar-silhuetta');await ui.locator('#main').waitFor();
 return {c,p,ui,errors,read:()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)};
}
const confirmSync=async d=>{try{await d.p.locator('[data-action=silhuetta-sync][data-sync-state=confirmed]').waitFor({timeout:12000});}catch(e){console.error('Status:',await d.ui.locator('#gistStatus').textContent(),await d.ui.locator('#syncState').textContent(),{requests,writes,errors:d.errors});throw e;}assert.match(await d.ui.locator('#syncLastConfirmed').textContent(),/Última sincronização confirmada/);};
const connect=async d=>{await d.p.locator('[data-action=silhuetta-sync]').click();await d.ui.locator('#gistToken').fill(token);await d.ui.locator('#syncMainButton').click();await confirmSync(d);await d.ui.locator('#syncModal .sync-close').click();await d.ui.locator('#syncModal').waitFor({state:'hidden'});};
const manual=async(d,predicate)=>{await d.p.locator('[data-action=silhuetta-sync]').click();await d.ui.locator('#syncMainButton').click();await d.p.waitForFunction(predicate,key,{timeout:30000});await confirmSync(d);await d.ui.locator('#syncModal .sync-close').click();await d.ui.locator('#syncModal').waitFor({state:'hidden'});};
try{
 const seed={version:7,meta:{updatedAt:'2026-12-25T12:00:00Z',historyMigratedV23:true},profile:{startDate:'2026-12-20',goalWeight:63,goalWaist:70,goalHip:95},macros:{protein:100,carbs:190,fat:66,calorieReference:1754},measurements:{},metricEntries:{old:{metric:'weight',value:67,date:'2026-12-25',note:'fictício para sync',updatedAt:'2026-12-25T12:00:00Z'},deleted:{metric:'waist',value:88,date:'2026-12-24',note:'excluído',deleted:true,updatedAt:'2026-12-25T12:00:00Z'}},preferences:{favoriteMetrics:['weight','waist','hip','thigh'],quickMetrics:['weight','waist','hip'],measurementFrequency:'fortnightly',measurementWeekday:null,measurementAnchor:'2026-12-25'},nutritionLogs:{'0':{calories:1754,notes:'histórico antigo'}}};
 const a=await makeDevice(1280,seed);await connect(a);assert(gist);assert.doesNotMatch(gist.files[filename].content,/fictício para sync|histórico antigo/);
 const b=await makeDevice(360,null);await connect(b);let remote=await b.read();
 assert.equal(remote.metricEntries.old.value,67);assert.equal(remote.metricEntries.old.note,'fictício para sync');assert.equal(remote.metricEntries.deleted.deleted,true);
 assert.equal(remote.profile.goalWeight,63);assert.equal(remote.profile.goalWaist,70);assert.equal(remote.profile.goalHip,95);
 assert.deepEqual(remote.preferences.favoriteMetrics,seed.preferences.favoriteMetrics);assert.equal(remote.preferences.measurementFrequency,'fortnightly');assert.equal(remote.preferences.measurementAnchor,'2026-12-25');
 assert.deepEqual(remote.nutritionLogs,seed.nutritionLogs);assert.deepEqual(remote.macros,seed.macros);
 // Make a new measurement, adjust the routine, then send to the same encrypted Gist.
 await b.p.locator('[data-action=silhuetta-measure]:visible').first().click();await b.ui.locator('#quickMetric').selectOption('waist');await b.ui.locator('#quickValue').fill('74');await b.ui.locator('#quickDate').fill('2026-12-27');await b.ui.locator('#quickForm button:has-text("Salvar")').click();await confirmSync(b);
 // Change schedule. Open section if collapsed.
 await b.ui.locator('[aria-label="Configurações do Silhuetta"]').click();const section=b.ui.locator('#suite-category-routine');if(!(await section.evaluate(el=>el.open)))await section.locator(':scope > summary').click();
 await b.ui.locator('#measurementFrequency').selectOption('monthly');await b.ui.locator('#measurementAnchor').fill('2026-12-27');await b.ui.locator('#measurementScheduleForm button[type=submit]').click();await confirmSync(b);
 await manual(a,k=>{const d=JSON.parse(localStorage.getItem(k)||'null');return d?.preferences.measurementFrequency==='monthly'&&Object.values(d.metricEntries).some(x=>x.metric==='waist'&&x.value===74)});
 remote=await a.read();assert.equal(remote.preferences.measurementAnchor,'2026-12-27');assert.equal(remote.metricEntries.old.value,67);assert.equal(remote.metricEntries.deleted.deleted,true);assert.deepEqual(remote.nutritionLogs,seed.nutritionLogs);assert.deepEqual(remote.macros,seed.macros);
 assert(writes>=3&&requests>10);assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);console.log('Dois perfis de navegador: envio/recebimento, dados, notas, exclusões, metas, rotina e backups legados verificados com Gist fictício criptografado.');
 await a.c.close();await b.c.close();
}finally{await browser.close();server.close()}

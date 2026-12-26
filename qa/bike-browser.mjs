import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
import {initialBike,BIKE_KEY,plans} from '../dist/src/bike.js';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');let p=resolve(root,'.'+decodeURIComponent(url.pathname));if(p!==root&&!p.startsWith(root+sep))throw Error('invalid');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p))}catch{res.statusCode=404;res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
await mkdir('qa/bike-browser-output',{recursive:true});
try{
 for(const width of [320,360,768,981,1485]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Sao_Paulo',reducedMotion:'reduce'});
  await context.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('data:')?r.continue():r.abort());
  const b=initialBike(),start=Date.now()-172800000;
  b.rides=[{id:'good',start,active:1800,total:1800,plan:plans[0],goal:{...b.goal,kind:'distance',value:5},distance:6.25,kcal:110.5,notes:'',mood:'',samples:[]},
  {id:'missed',start:start-86400000,active:900,total:1200,plan:plans[0],goal:{...b.goal,kind:'kcal',value:100},distance:3.5,kcal:80,notes:'',mood:'',samples:[]},
  {id:'missing',start:start-172800000,active:900,total:900,plan:plans[0],goal:{...b.goal,kind:'distance',value:4},distance:null,kcal:null,notes:'',mood:'',samples:[]}];
  await context.addInitScript(([key,value])=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value))},[BIKE_KEY,b]);
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('.retomar-sections [data-page="bike"]').click();
  assert.deepEqual(await page.locator('.retomar-sections [data-page]').evaluateAll(els=>els.map(e=>e.dataset.page)),['plan','bike','gym']);
  assert.equal(await page.locator('.b-tabs').count(),0);
  assert.equal(await page.locator('.b-start-card [data-action="bike-retro"]').count(),1);
  assert.equal(await page.locator('.b-summary-stats').count(),1);
  assert.equal(await page.locator('.b-weekly-goal').count(),1);
  assert.equal(await page.locator('[data-action="bike-period"][data-id="week"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#bike-import').count(),0);
  const cardGeometry=await page.locator('.b-start-card, .b-start-card + .b-card').evaluateAll(els=>els.map(el=>({x:el.getBoundingClientRect().x,width:el.getBoundingClientRect().width})));
  assert(cardGeometry.length===2&&Math.abs(cardGeometry[0].width-cardGeometry[1].width)<=1,JSON.stringify(cardGeometry));
  await page.locator('[data-action="bike-profile"]').click();
  await page.locator('dialog .b-backup summary').click();
  assert(await page.locator('dialog #bike-import').count());
  await page.screenshot({path:'qa/bike-browser-output/settings-'+width+'.png'});
  await page.locator('#close-modal').click();
  await page.locator('[data-action="bike-period"][data-id="all"]').click();
  await page.screenshot({path:'qa/bike-browser-output/dashboard-'+width+'.png',fullPage:true});
  const row=page.locator('[data-action="bike-detail"][data-id="good"]');
  assert.equal(await row.locator('.b-session-blob').count(),5);
  assert.equal(await page.locator('.b-blob-goal.is-reached').count(),1);
  assert.equal(await page.locator('.b-blob-goal.is-missed').count(),1);
  assert.equal(await page.locator('.b-blob-goal.is-neutral').count(),1);
  await row.scrollIntoViewIfNeeded();
  const layout=await page.locator('.b-session-blob').evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,right:b.right,width:b.width,scroll:e.scrollWidth,client:e.clientWidth}}));
  assert(layout.every(b=>b.x>=0&&b.right<=width+1&&b.width>0&&b.scroll<=b.client+1),JSON.stringify(layout));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'qa/bike-browser-output/history-'+width+'.png'});
  const labels=await row.locator('.b-blob-label').evaluateAll(els=>els.map(el=>parseFloat(getComputedStyle(el).fontSize)));assert(labels.every(n=>n===11));
  const heights=await row.locator('.b-session-blob').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));
  assert(heights.every(h=>h<=54),JSON.stringify({width,heights}));
  await page.locator('[data-action="bike-detail"][data-id="missed"]').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/history-status-'+width+'.png'});
  await page.locator('[data-action="bike-retro"]').click();
  await page.locator('#b-end').fill('2026-12-10T00:20');
  await page.locator('#b-total').fill('25,5');assert.equal(await page.locator('#b-start').inputValue(),'2026-12-09T23:54');
  await page.locator('#b-distance').fill('5.25');assert.equal(await page.locator('#b-distance').inputValue(),'5,25');
  await page.locator('#b-kcal').fill('90,5');await page.locator('#b-goalMode').selectOption('custom');await page.locator('#b-kind').selectOption('distance');
  await page.locator('#b-target').fill('5,5');await page.locator('#b-target').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/editor-'+width+'.png'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('dialog button[type="submit"]').click();await page.locator('dialog').waitFor({state:'detached'});
  const recorded=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).rides[0],BIKE_KEY);
  assert.equal(recorded.total,1530);assert.equal(recorded.distance,5.25);assert.equal(recorded.kcal,90.5);assert.equal(recorded.goal.value,5.5);
  assert.equal(await page.locator('[data-id="'+recorded.id+'"] .b-blob-goal.is-missed').count(),1);
  assert.deepEqual(errors,[]);console.log('PASS bicicleta '+width+' px');await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
import {initialState,activeAreas,updateItem} from '../dist/src/domain.js';
import {DATA_KEY,UI_KEY} from '../dist/src/repository.js';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');let p=resolve(root,'.'+decodeURIComponent(url.pathname));if(p!==root&&!p.startsWith(root+sep))throw Error('invalid');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p))}catch{res.statusCode=404;res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars'],args:['--no-sandbox']});
await mkdir('qa/planning-drag-output',{recursive:true});
try{
 for(const width of [320,360,768,1485]){
  const mobile=width<600;
  const context=await browser.newContext({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Sao_Paulo',reducedMotion:'reduce'});
  await context.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('data:')?r.continue():r.abort());
  const s=initialState(),areas=activeAreas(s),parentArea=areas[0].id,sourceArea=areas[1].id;
  for(const [id,title,parentId,areaId] of [['leaf','Tarefa para mover','',sourceArea],['parent','Comprar','',''+parentArea],['child','Etapa existente','parent',parentArea]])updateItem(s,id,{title,parentId,areaId,date:'',time:'',priority:'normal',status:'pending',notes:'Teste fictício'},'fixture');
  await context.addInitScript(([dataKey,uiKey,state])=>{
   if(!localStorage.getItem(dataKey))localStorage.setItem(dataKey,JSON.stringify(state));
   if(!localStorage.getItem(uiKey))localStorage.setItem(uiKey,JSON.stringify({visualVersion:3,collapsedItems:['parent'],groupBy:'none',order:'manual'}));
  },[DATA_KEY,UI_KEY,s]);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const toggle=page.locator('[data-action="expand-item"][data-id="parent"]'),bar=page.locator('.subitems-bar[data-drop-parent="parent"]');
  const select=page.locator('[data-action="workflow-mode"]'),expand=page.locator('[data-action="expand-subitems"]');
  assert.equal(await select.evaluate(el=>el.nextElementSibling?.dataset.action),'expand-subitems');assert.equal(await expand.count(),1);
  assert.equal(await page.locator('#results-summary').isVisible(),false);assert.equal(await page.locator('.brandcaption').count(),0);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await page.locator('[data-drag-item="child"]').count(),0);
  // Exercise overlay and classic gutters separately, keeping the modal geometry check in both.
  const scrollTestStyle=await page.addStyleTag({content:'#app::after{content:"";display:block;height:1200px}'+(!mobile?'html::-webkit-scrollbar{width:15px}':'')});
  const geometry=()=>page.evaluate(()=>({
   scrollY:window.scrollY,
   rects:['.tracker-shell','.masthead','.retomar-sections','.ambient-background'].map(selector=>{
    const {x,width}=document.querySelector(selector).getBoundingClientRect();return {x,width};
   })
  }));
  const desktop=width>=951;
  for(const overlay of desktop?[true,false]:[false]){
   if(desktop){
    await page.emulateMedia({forcedColors:overlay?'none':'active'});
    await page.waitForFunction(expected=>!!document.querySelector('.page-rail')===expected,overlay);
   }
   const beforeModal=await geometry();
   if(overlay){
    const rail=page.locator('.page-rail');
    await rail.waitFor();
    assert.equal(await page.evaluate(()=>innerWidth-document.body.clientWidth),0);
    const head=beforeModal.rects[1];
    assert.equal(head.x+head.width/2,width/2);
    await rail.press('End');
    await page.waitForFunction(()=>Math.abs(scrollY+innerHeight-document.documentElement.scrollHeight)<2);
    await rail.press('Home');await page.waitForFunction(()=>scrollY===0);
   }else if(!mobile)assert(await page.evaluate(()=>innerWidth-document.body.clientWidth>=14),'A classic scrollbar gutter is required for this regression');
   await page.locator('[data-action="ordering"]:visible').first().click();
   await page.locator('dialog[open]').waitFor();
   assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflow),'hidden');
   if(overlay)assert.equal(await page.locator('.page-rail').isVisible(),false);
   const duringModal=await geometry();
   assert.equal(duringModal.scrollY,beforeModal.scrollY);
   for(let i=0;i<beforeModal.rects.length;i++){
    assert(Math.abs(beforeModal.rects[i].x-duringModal.rects[i].x)<.5,'Background shifted horizontally at '+width+' px');
    assert(Math.abs(beforeModal.rects[i].width-duringModal.rects[i].width)<.5,'Background resized at '+width+' px');
   }
   if(!mobile)await page.screenshot({path:'qa/planning-drag-output/modal-stable-'+width+(overlay?'-overlay':'')+'.png'});
   await page.locator('#close-modal').click();
   await page.locator('dialog').waitFor({state:'detached'});
   assert.deepEqual(await geometry(),beforeModal);
  }
  if(desktop){
   await page.emulateMedia({forcedColors:'none'});
   await page.locator('.page-rail').waitFor();
  }
  await scrollTestStyle.evaluate(el=>el.remove());
  await page.screenshot({path:'qa/planning-drag-output/before-'+width+'.png'});
  const source=page.locator('[data-drag-item="leaf"] .task-title');
  await source.scrollIntoViewIfNeeded();
  const from=await source.boundingBox(),to=await bar.boundingBox();assert(from&&to);
  const x=from.x+from.width/2,y=from.y+from.height/2,tx=to.x+to.width/2,ty=to.y+to.height/2;
  assert(ty>80&&ty<820&&y>80&&y<820,JSON.stringify({width,y,ty}));
  if(mobile){
   const cdp=await context.newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   await page.waitForTimeout(360);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx,y:ty}]});
   await page.waitForFunction(()=>document.querySelector('.subitems-bar[data-drop-parent="parent"]').classList.contains('drop-zone-active'));
   await page.screenshot({path:'qa/planning-drag-output/drag-'+width+'.png'});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(tx,ty,{steps:8});
   await page.waitForFunction(()=>document.querySelector('.subitems-bar[data-drop-parent="parent"]').classList.contains('drop-zone-active'));
   await page.screenshot({path:'qa/planning-drag-output/drag-'+width+'.png'});
   await page.mouse.up();
  }
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).items.leaf.parentId==='parent',DATA_KEY);
  const moved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).items.leaf,DATA_KEY);
  assert.equal(moved.areaId,parentArea);assert.equal(moved.title,'Tarefa para mover');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.match(await toggle.textContent(),/2 subitens/);
  assert.equal(await page.locator('[data-drag-item="leaf"]').count(),0);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'qa/planning-drag-output/after-'+width+'.png'});
  await page.waitForTimeout(550);
  await expand.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await page.locator('#subitems-parent [data-drag-item="leaf"]').count(),1);
  await page.locator('[data-action="workflow-undo"]').click();
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).items.leaf.parentId==='',DATA_KEY);
  await page.locator('.settings-trigger').click();
  const appearance=page.locator('.settings-category[data-category="Aparência"]'),sync=page.locator('.settings-category[data-category="Dados e sincronização"]');
  await appearance.locator(':scope > summary').click();assert(await appearance.locator('#accent').isVisible());
  await sync.locator(':scope > summary').click();assert(await sync.locator('[data-sync-label]').isVisible());
  assert(await sync.locator('[data-action="export-complete"]').isVisible());assert(await sync.locator('[data-action="import"]').isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'qa/planning-drag-output/settings-'+width+'.png',fullPage:true});
  await page.locator('.retomar-section[data-page="plan"]').click();await page.locator('.settings-trigger').click();
  assert(await appearance.evaluate(el=>el.open));assert(await sync.evaluate(el=>el.open));
  assert.deepEqual(errors,[]);console.log('PASS planejamento e configurações '+width+' px');await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}

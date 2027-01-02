import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
import {sealState} from '../dist/src/sync/crypto.js';
import {initialState} from '../dist/src/domain.js';
import {SYNC_CONFIG_KEY,SYNC_CREDENTIAL_KEY} from '../dist/src/sync/preferences.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';
import {APPEARANCE_FILE} from '../dist/src/sync/appearance.js';
import {UI_KEY} from '../dist/src/repository.js';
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
  assert.deepEqual(await page.locator('.retomar-sections [data-page]').evaluateAll(els=>els.map(e=>e.dataset.page)),['plan','bike','silhuetta','gym']);
  assert.equal(await page.locator('.b-tabs').count(),0);
  assert.equal(await page.locator('.b-start-card [data-action="bike-retro"]').count(),1);
  assert.equal(await page.locator('.b-summary-stats').count(),1);
  assert.equal(await page.locator('.b-weekly-goal').count(),1);
  assert.equal(await page.locator('[data-action="bike-period"][data-id="week"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#bike-import').count(),0);
  const cardGeometry=await page.locator('.b-start-card, .b-start-card + .b-card').evaluateAll(els=>els.map(el=>({x:el.getBoundingClientRect().x,width:el.getBoundingClientRect().width})));
  assert(cardGeometry.length===2&&Math.abs(cardGeometry[0].width-cardGeometry[1].width)<=1,JSON.stringify(cardGeometry));
  await page.locator('[data-action="bike-profile"]').click();
  assert.equal(await page.locator('dialog [name="km"]').count(),0);
  await page.locator('.b-week-settings summary').click();
  await page.locator('#b-weekStyle').selectOption('year');
  await page.screenshot({path:'qa/bike-browser-output/week-'+width+'.png'});
  await page.locator('#b-weekStyle').selectOption('short');
  await page.locator('.b-week-settings summary').click();
  await page.locator('dialog .b-backup summary').click();
  assert(await page.locator('dialog #bike-import').count());
  assert(await page.evaluate(()=>{
   const rect=selector=>document.querySelector(selector).getBoundingClientRect();
   const fields=rect('dialog .form-fields'),footer=rect('dialog .b-form-actions');
   const download=rect('.b-backup [data-action="bike-export"]'),restore=rect('.b-backup label');
   return fields.bottom<=footer.top+1&&Math.abs(download.top-restore.top)<1&&Math.abs(download.height-restore.height)<1;
  }));
  await page.screenshot({path:'qa/bike-browser-output/settings-'+width+'.png'});
  await page.locator('dialog button[type="submit"]').click();await page.locator('dialog').waitFor({state:'detached'});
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
  await page.locator('#b-totalHours').fill('0');await page.locator('#b-totalMinutes').fill('25');await page.locator('#b-totalSeconds').fill('30');assert.equal(await page.locator('#b-start').inputValue(),'2026-12-09T23:54');
  const durationLayout=await page.locator('dialog .b-duration').first().locator('input').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {type:el.type,mode:el.inputMode,left:r.left,right:r.right,width:r.width,height:r.height}}));
  assert(durationLayout.length===3&&durationLayout.every(el=>el.type==='text'&&el.mode==='numeric'&&el.left>=0&&el.right<=width+1&&el.width>=44&&el.height>=44),JSON.stringify(durationLayout));
  await page.locator('#b-totalSeconds').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/duration-'+width+'.png'});
  await page.locator('#b-distance').fill('5.25');assert.equal(await page.locator('#b-distance').inputValue(),'5,25');
  await page.locator('#b-kcal').fill('90,5');await page.locator('#b-goalMode').selectOption('custom');await page.locator('#b-kind').selectOption('distance');
  await page.locator('#b-effort').selectOption('7');
  await page.locator('#b-resistanceLevel').selectOption('3');
  assert(await page.locator('[name="variation"][value="steady"]').isChecked());
  await page.locator('.ig-variation').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  assert(await page.evaluate(()=>{
    const rect=selector=>document.querySelector(selector).getBoundingClientRect();
    const footer=rect('.b-form-actions');
    return rect('.ig-variation legend').bottom<=rect('.ig-variation label').top
      &&rect('.ig-preview').bottom<=footer.top
      &&Math.abs(footer.bottom-rect('.bike-dialog .dialogbody').bottom)<=1;
  }));
  await page.screenshot({path:'qa/bike-browser-output/effort-'+width+'.png'});
  await page.locator('#b-target').fill('5,5');await page.locator('#b-target').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/editor-'+width+'.png'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('dialog button[type="submit"]').click();await page.locator('dialog').waitFor({state:'detached'});
  const recorded=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).rides[0],BIKE_KEY);
  assert.equal(recorded.total,1530);assert.equal(recorded.active,1530);assert.equal(recorded.distance,5.25);assert.equal(recorded.kcal,90.5);assert.equal(recorded.goal.value,5.5);
  assert.equal(await page.locator('[data-id="'+recorded.id+'"] .b-blob-goal.is-missed').count(),1);
  assert.equal(recorded.effort,7);assert.equal(recorded.resistanceLevel,3);assert.equal(recorded.resistanceVariation,'steady');
  await page.locator('[data-action="bike-view"][data-id="progress"]').click();
  assert.equal(await page.locator('.ig-bars button').count(),1);
  await page.locator('.ig-scroll').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/progress-'+width+'.png'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('.ig-bars button').click();
  assert.equal(await page.locator('.b-ride-details .b-week-tag [aria-hidden]').innerText(),'S50');
  await page.locator('.b-ride-details').waitFor({state:'visible'});
  await page.screenshot({path:'qa/bike-browser-output/details-'+width+'.png'});
  assert(await page.locator('.b-ride-details').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.locator('[data-edit]').click();
  assert.equal(await page.locator('#b-effort').inputValue(),'7');
  await page.locator('input[value="large"]').check();
  await page.locator('dialog button[type="submit"]').click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).rides[0].resistanceVariation,BIKE_KEY),'large');
  const settings=async()=>{
    await page.locator('.settings-trigger').click();
    const category=page.locator('[data-category="Aparência"]');
    if(await category.getAttribute('open')===null)await category.locator('summary').first().click();
  };
  const go=async id=>page.locator('.retomar-section[data-page="'+id+'"]').click();
  await settings();
  await page.selectOption('#look-mode','separate');
  assert.equal(await page.inputValue('#look-tab'),'bike');
  await page.selectOption('#accent','coral');
  await page.selectOption('#surface','solid');
  assert(await page.isDisabled('#blur'));
  await page.selectOption('#look-tab','gym');
  assert(!await page.isDisabled('#blur'));
  await page.selectOption('#accent','green');
  await page.locator('#look-mode').scrollIntoViewIfNeeded();
  await page.screenshot({path:'qa/bike-browser-output/appearance-'+width+'.png'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.reload({waitUntil:'domcontentloaded'});
  for(const [id,color] of [['bike','coral'],['plan','teal'],['gym','green']]){
    await go(id);
    assert.equal(await page.getAttribute('html','data-accent'),color);
    assert.equal(await page.getAttribute('html','data-surface'),id==='bike'?'solid':'glass');
  }
  await settings();
  await page.selectOption('#look-mode','shared');
  await go('bike');
  assert.equal(await page.getAttribute('html','data-accent'),'green');
  await settings();
  await page.selectOption('#look-mode','separate');
  assert.equal(await page.inputValue('#accent'),'coral');
  const palettes=new Set(),accents=new Set();
  for(const option of await page.locator('#accent option').all()){
    await page.selectOption('#accent',await option.getAttribute('value'));
    accents.add(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent')));
  }
  assert.equal(accents.size,20);
  for(const option of await page.locator('#bg-palette option').all()){
    const id=await option.getAttribute('value');
    await page.selectOption('#bg-palette',id);
    const layers=await page.evaluate(()=>[getComputedStyle(document.querySelector('.ambient-one')).backgroundImage,
      getComputedStyle(document.querySelector('.ambient-two')).backgroundImage,
      getComputedStyle(document.querySelector('.ambient-background'),'::after').backgroundImage]);
    assert(!layers.includes('none'),id);
    palettes.add(layers.join('|'));
  }
  assert.equal(palettes.size,17);
  assert.equal(await page.locator('#bg-palette option[value="auto"]').count(),0);
  await page.selectOption('#accent','plum');
  await page.selectOption('#bg-palette','plasma');
  const setSpeed=value=>page.locator('#bg-speed').evaluate((el,v)=>{
    el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
  await setSpeed(250);
  await go('bike');
  const duration=()=>page.evaluate(()=>getComputedStyle(document.querySelector('.ambient-one')).animationDuration);
  assert.equal(await duration(),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForSelector('html[data-motion="subtle"]');
  assert.equal(await duration(),'7.2s');
  await page.screenshot({path:'qa/bike-browser-output/palette-'+width+'.png'});
  await go('plan');
  assert.equal(await page.getAttribute('html','data-ambient-palette'),'original');
  await go('bike');
  assert.equal(await page.getAttribute('html','data-ambient-palette'),'plasma');
  await settings();
  const gradients=()=>page.evaluate(()=>[getComputedStyle(document.querySelector('.ambient-one')).backgroundImage,
    getComputedStyle(document.querySelector('.ambient-two')).backgroundImage,
    getComputedStyle(document.querySelector('.ambient-background'),'::after').backgroundImage]);
  const originalColors=await gradients();
  for(const [speed,time] of [[50,'36s'],[100,'18s'],[250,'7.2s']]){
    await setSpeed(speed);
    assert.equal(await duration(),time);
    assert.deepEqual(await gradients(),originalColors);
  }
  const checked=await page.evaluate(()=>{
    const select=(id,value)=>{
      const el=document.getElementById(id);
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    };
    const layers=()=>[getComputedStyle(document.querySelector('.ambient-one')).backgroundImage,
      getComputedStyle(document.querySelector('.ambient-two')).backgroundImage,
      getComputedStyle(document.querySelector('.ambient-background'),'::after').backgroundImage].join('|');
    let count=0;
    for(const option of document.querySelectorAll('#bg-palette option')){
      select('bg-palette',option.value);
      const colors=layers();
      for(const motion of ['strong','off','subtle']){
        select('motion',motion);
        for(const speed of [50,100,250]){
          select('bg-speed',speed);
          if(layers()!==colors)throw Error([option.value,motion,speed].join('/'));
          count++;
        }
      }
    }
    return count;
  });
  assert.equal(checked,153);
  await page.selectOption('#bg-palette','plasma');
  await go('bike');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForSelector('html[data-motion="off"]');
  const shadow=selector=>page.locator(selector).first().evaluate(el=>getComputedStyle(el).boxShadow);
  await settings();
  assert.equal(await page.inputValue('#blur'),'normal');
  const opacity=selector=>page.locator(selector).first().evaluate(el=>{
    const color=getComputedStyle(el).backgroundColor;
    return color.startsWith('rgba')?Number(color.split(',').pop().slice(0,-1)):1;
  });
  for(const [surface,alpha,panel] of [['solid',1,1],['glass',.84,.65],['light',.50,.36],['clear',.25,.18]]){
    await page.selectOption('#surface',surface);
    assert(Math.abs(await opacity('.settings-stack>.settingscard')-panel)<.01);
    await go('bike');
    assert(Math.abs(await opacity('.b-start-card')-alpha)<.01);
    await page.screenshot({path:'qa/bike-browser-output/surface-'+surface+'-'+width+'.png',clip:{x:0,y:0,width:Math.min(width,760),height:505}});
    await settings();
  }
  const blur=selector=>page.locator(selector).first().evaluate(el=>getComputedStyle(el).backdropFilter);
  for(const [id,px] of [['none',0],['normal',14],['deep',25],['light',6]]){
    await page.selectOption('#blur',id);
    assert.equal(await blur('.retomar-sections'),'blur('+px+'px)');
  }
  await page.selectOption('#surface','solid');
  assert.equal(await blur('.retomar-sections'),'blur(0px)');
  await page.selectOption('#surface','light');
  await go('bike');
  assert.equal(await blur('.b-start-card'),'blur(6px)');
  const levels=new Set();
  for(const depth of ['flat','soft','deep','medium']){
    await settings();
    await page.selectOption('#depth',depth);
    const selected=await shadow('.retomar-sections');
    assert.equal(selected==='none',depth==='flat');
    assert.equal(await shadow('.settings-stack>.settingscard'),selected);
    await go('bike');
    assert.equal(await shadow('.b-start-card'),selected);
    levels.add(selected);
    await page.screenshot({path:'qa/bike-browser-output/shadow-'+depth+'-'+width+'.png',clip:{x:0,y:0,width:Math.min(width,760),height:505}});
  }
  assert.equal(levels.size,4);
  await page.reload({waitUntil:'domcontentloaded'});
  await go('bike');
  assert.equal(await page.getAttribute('html','data-depth'),'medium');
  assert.equal(await blur('.b-start-card'),'blur(6px)');
  await go('plan');
  assert.equal(await page.getAttribute('html','data-depth'),'soft');
  await go('gym');
  assert.equal(await page.getAttribute('html','data-depth'),'soft');
  await settings();
  await page.selectOption('#depth','flat');
  await page.selectOption('#surface','light');
  await page.selectOption('#blur','light');
  await go('gym');
  assert(Math.abs(await opacity('.gym-overview')-.5)<.01);
  assert.equal(await blur('.gym-overview'),'blur(6px)');
  assert.equal(await shadow('.gym-page .gym-tab'),'none');
  await go('bike');
  assert.equal(await page.getAttribute('html','data-depth'),'medium');
  assert.equal(await page.getAttribute('html','data-ambient-palette'),'plasma');
  await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));
    // Simulate a legacy installation without saved dynamic backgrounds.
    localStorage.removeItem(key+':dynamic-background-v1');
    Object.assign(data.profiles.bike,{motion:'strong',ambientPalette:'auto'});
    Object.assign(data.profiles.plan,{motion:'subtle',ambientPalette:'auto'});
    localStorage.setItem(key,JSON.stringify(data));
  },UI_KEY);
  await page.reload({waitUntil:'domcontentloaded'});
  await go('bike');
  assert.equal(await page.getAttribute('html','data-ambient-palette'),'warm');
  await settings();
  await page.selectOption('#motion','subtle');
  assert.equal(await page.inputValue('#bg-palette'),'warm');
  await go('plan');
  assert.equal(await page.getAttribute('html','data-ambient-palette'),'original');
  await go('gym');
  const gear=page.locator('[data-action="gym-personalize"]');
  const box=await gear.boundingBox();
  assert(box.width===44&&box.height>=44&&box.x+box.width<=width);
  await page.screenshot({path:'qa/bike-browser-output/gym-header-'+width+'.png'});
  await gear.click();
  assert.equal(await page.locator('#gym-guide-color').count(),0);
  assert.equal(await page.locator('#gym-personalize-form .gym-backup').count(),1);
  assert(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:'qa/bike-browser-output/gym-settings-'+width+'.png'});
  await page.selectOption('#gym-pref-layout','list');
  await page.locator('.gym-backup summary').click();
  await page.locator('.gym-backup').evaluate(el=>el.scrollIntoView({block:'center'}));
  await page.screenshot({path:'qa/bike-browser-output/gym-backup-'+width+'.png'});
  await page.locator('#gym-personalize-form [type="submit"]').click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await page.locator('.gym-layout-list').count(),1);
  const backdrop=()=>page.locator('dialog[open]').evaluate(el=>getComputedStyle(el,'::backdrop').backdropFilter);
  await settings();
  await page.selectOption('#surface','solid');
  assert(await page.isDisabled('#blur'));
  assert.equal(await page.inputValue('#window-blur'),'normal');
  for(const [level,filter] of [['off','none'],['soft','blur(1px)'],['light','blur(2px)'],['normal','blur(5px)'],['deep','blur(12px)']]){
    await page.selectOption('#window-blur',level);
    await page.locator('#preview-window-blur').click();
    assert.equal(await backdrop(),filter);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:'qa/bike-browser-output/modal-'+level+'-'+width+'.png'});
    await page.locator('#end-preview').click();
    await page.locator('dialog').waitFor({state:'detached'});
  }
  await page.screenshot({path:'qa/bike-browser-output/blur-settings-'+width+'.png'});
  await page.reload({waitUntil:'domcontentloaded'});
  await go('gym');await gear.click();
  assert.equal(await backdrop(),'blur(12px)');
  await page.locator('#gym-cancel').click();
  await go('bike');await page.locator('[data-action="bike-profile"]').click();
  assert.equal(await backdrop(),'blur(5px)');
  await page.locator('#close-modal').click();
  await go('gym');await settings();
  await page.selectOption('#look-mode','shared');
  await go('plan');
  await page.locator('[data-action="new"]:visible').first().click();
  assert.equal(await backdrop(),'blur(12px)');
  assert.deepEqual(errors,[]);console.log('PASS bicicleta '+width+' px');await context.close();
 }
 // Dois navegadores isolados, somente o transporte do Gist é simulado.
 const token='teste-aparencia-local',gistId='a'.repeat(32);
 const files={[SYNC_FILE]:{content:await sealState(initialState(),token)}};
 const device=async(width)=>{
   const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
   await ctx.addInitScript(({config,credentials,gistId,token})=>{
     localStorage.setItem(config,JSON.stringify({gistId,mode:'token'}));
     localStorage.setItem(credentials,JSON.stringify({gistId,token}));
   },{config:SYNC_CONFIG_KEY,credentials:SYNC_CREDENTIAL_KEY,gistId,token});
   await ctx.route('**/*',async route=>{
     const req=route.request();
     if(req.url().startsWith(origin+'/'))return route.continue();
     if(req.url()!=='https://api.github.com/gists/'+gistId)return route.abort();
     if(req.method()==='PATCH')Object.assign(files,req.postDataJSON().files);
     await route.fulfill({json:{id:gistId,public:false,files},headers:{'access-control-allow-origin':'*'}});
   });
   const page=await ctx.newPage();
   await page.goto(origin);
   await page.locator('.sync-trigger[data-sync-state="confirmed"]').waitFor({timeout:12000});
   return page;
 };
 const editLook=async(page,id,value)=>{
   await page.locator('.settings-trigger').click();
   const category=page.locator('[data-category="Aparência"]');
   if(await category.getAttribute('open')===null)await category.locator('summary').first().click();
   if(await page.inputValue('#look-mode')==='shared')await page.selectOption('#look-mode','separate');
   await page.selectOption('#look-tab','bike');
   await page.selectOption('#'+id,value);
   await page.locator('.retomar-section[data-page="bike"]').click();
   await page.locator('.sync-trigger[data-sync-state="confirmed"]').waitFor({timeout:12000});
 };
 const pc=await device(981);
 await editLook(pc,'accent','plum');
 await editLook(pc,'window-blur','deep');
 assert(files[APPEARANCE_FILE]);
 const phone=await device(360);
 await phone.locator('.retomar-section[data-page="bike"]').click();
 assert.equal(await phone.getAttribute('html','data-accent'),'plum');
 assert.equal(await phone.getAttribute('html','data-window-blur'),'deep');
 await editLook(phone,'window-blur','soft');
 await editLook(phone,'depth','deep');
 await pc.reload();
 await pc.locator('.sync-trigger[data-sync-state="confirmed"]').waitFor({timeout:12000});
 await pc.locator('.retomar-section[data-page="bike"]').click();
 assert.equal(await pc.getAttribute('html','data-depth'),'deep');
 assert.equal(await pc.getAttribute('html','data-accent'),'plum');
 assert.equal(await pc.getAttribute('html','data-window-blur'),'soft');
 console.log('PASS aparência em dois navegadores isolados');
 const gymButton='.retomar-section[data-page="gym"]';
 const confirmed=async page=>page.locator('.sync-trigger[data-sync-state="confirmed"]').waitFor({timeout:18000});
 const editBike=async(page,fn)=>{
   await page.locator('.retomar-section[data-page="bike"]').click();
   await page.locator('[data-action="bike-profile"]').click();
   await fn(page);
   await page.locator('.b-form-actions [type="submit"]').click();
   await page.locator('dialog').waitFor({state:'detached'});
   await confirmed(page);
 };
 await editBike(pc,async p=>{
   await p.selectOption('#b-kind','kcal');
   await p.fill('#b-target','350');
   await p.fill('#b-weekly','5');
 });
 await phone.reload();await confirmed(phone);
 await editBike(phone,async p=>{
   assert.equal(await p.inputValue('#b-kind'),'kcal');
   assert.equal(await p.inputValue('#b-target'),'350');
   assert.equal(await p.inputValue('#b-weekly'),'5');
   await p.selectOption('#b-trend','distance');
 });
 await pc.reload();await confirmed(pc);
 await pc.locator('.retomar-section[data-page="bike"]').click();
 await pc.locator('[data-action="bike-profile"]').click();
 assert.equal(await pc.inputValue('#b-trend'),'distance');
 assert.equal(await pc.inputValue('#b-target'),'350');
 await pc.screenshot({path:'qa/bike-browser-output/bike-settings-sync.png'});
 await pc.locator('#close-modal').click();
 console.log('PASS configurações da bicicleta em dois navegadores isolados');
 const reloadGym=async page=>{await page.reload();await confirmed(page);await page.locator(gymButton).click()};
 await pc.locator(gymButton).click();
 await pc.locator('.desktop-add[data-action="gym-new-workout"]').click();
 await pc.locator('#gym-workout-form [name="name"]').fill('Treino sincronizado');
 await pc.locator('#gym-workout-form [type="submit"]').click();
 await pc.locator('dialog').waitFor({state:'detached'});
 await confirmed(pc);
 await reloadGym(phone);
 assert.equal(await phone.locator('.gym-tab').filter({hasText:'Treino sincronizado'}).count(),1);
 await phone.locator('.gym-tab').first().click();
 const check=phone.locator('[data-gym-check]').first(),exercise=await check.getAttribute('data-gym-check');
 await check.check();await confirmed(phone);
 await reloadGym(pc);
 await pc.locator('.gym-tab').first().click();
 assert(await pc.locator('[data-gym-check="'+exercise+'"]').isChecked());
 await pc.locator('[data-action="gym-personalize"]').click();
 await pc.locator('.gym-backup summary').click();
 await pc.locator('[data-action="gym-previous"]').scrollIntoViewIfNeeded();
 await pc.screenshot({path:'qa/bike-browser-output/gym-recovery.png'});
 const download=pc.waitForEvent('download');
 await pc.locator('[data-action="gym-previous"]').click();
 const copy=JSON.parse(await readFile(await (await download).path(),'utf8'));
 assert(copy.workouts.some(w=>w.name==='Treino sincronizado'));
 assert.equal(Object.keys(copy.sessions).length,0);
 console.log('PASS Academia em dois navegadores isolados e cópia de recuperação');
}finally{await browser.close();await new Promise(r=>server.close(r))}

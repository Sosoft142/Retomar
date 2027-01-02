import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
import {UI_KEY} from '../dist/src/repository.js';
import {BACKGROUND_KEY} from '../dist/src/sync/background.js';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+sep))throw Error('invalid');if((await stat(f)).isDirectory())f=resolve(f,'index.html');res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}catch{res.statusCode=404;res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
await mkdir('qa/silhuetta-browser-output',{recursive:true});
try{for(const width of [320,360,390,1280]){
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
 await context.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('data:')?r.continue():r.abort());
 const data={version:7,meta:{updatedAt:'2026-12-25T12:00:00Z',historyMigratedV23:true},profile:{startDate:'2026-12-20'},macros:{},measurements:{},metricEntries:{old:{metric:'weight',value:67,date:'2026-12-25',note:'Amostra fictícia',updatedAt:'2026-12-25T12:00:00Z'},waist:{metric:'waist',value:76,date:'2026-12-25',note:'',updatedAt:'2026-12-25T12:00:00Z'}},preferences:{favoriteMetrics:['weight','waist','hip'],quickMetrics:['weight','waist','hip'],measurementFrequency:'weekly',measurementWeekday:0},nutritionLogs:{}};
 await context.addInitScript(({data,UI_KEY,BACKGROUND_KEY})=>{
  localStorage.setItem('silhueta.app.v1',JSON.stringify(data));
  localStorage.setItem(UI_KEY,JSON.stringify({visualVersion:3,perSection:true,profiles:{plan:{accent:'ruby',surface:'clear',rounding:'round',motion:'strong',depth:'medium',blur:'light'},silhuetta:{accent:'ruby',surface:'clear',rounding:'round',motion:'strong',depth:'medium',blur:'light'}}}));
  localStorage.setItem(BACKGROUND_KEY,JSON.stringify({silhuetta:{pattern:3,palette:'aurora',speed:300,power:60,grain:20,diff:5}}));
 },{data,UI_KEY,BACKGROUND_KEY});
 const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));await page.goto(origin,{waitUntil:'domcontentloaded'});
 const actionSelector=width<600?'.mobile-actions .btn.primary':'.desktop-add';
 const mainAdd=page.locator(actionSelector);await mainAdd.waitFor();
 const buttonStyle=el=>{const st=getComputedStyle(el),r=el.getBoundingClientRect(),svg=el.querySelector('svg').getBoundingClientRect();return {right:Math.round(innerWidth-r.right),top:Math.round(r.top),bottom:Math.round(innerHeight-r.bottom),height:Math.round(r.height),radius:st.borderRadius,padding:st.padding,font:st.fontSize,iconWidth:Math.round(svg.width),iconHeight:Math.round(svg.height)}};
 const originalAction=await mainAdd.evaluate(buttonStyle);
 const headerPosition=()=>page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const h=rect('.masthead');
   return [h.height,rect('.header-tools').top,rect('.retomar-sections').top,Math.abs(h.left+h.width/2-innerWidth/2)];
 });
 const reference=await headerPosition();
 assert(reference[3]<=.5);
 if(width===1280){
   const rail=page.locator('.page-rail');await rail.waitFor({state:'attached'});
   assert.equal(await page.evaluate(()=>document.documentElement.clientWidth),width);
 }else assert.equal(await page.locator('.page-rail').count(),0);
 const planTitle=page.locator('.planning-overview .page-heading h1');assert.equal(await planTitle.textContent(),'Planejamento');
 assert(await planTitle.evaluate(el=>el.getBoundingClientRect().width>50&&el.getBoundingClientRect().height>10&&getComputedStyle(el).clipPath==='none'));
 await page.evaluate(()=>document.fonts.ready);
 const checkLabels=()=>page.locator('.retomar-section').evaluateAll(buttons=>buttons.map(button=>{const el=button.querySelector('.section-label'),box=button.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);const r=range.getBoundingClientRect();return {text:el.textContent,inside:range.getClientRects().length===1&&r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1}}));
 assert((await checkLabels()).every(v=>v.inside),JSON.stringify(await checkLabels()));

 const titleStyle=async el=>{await Promise.allSettled(document.querySelector(".tracker-shell>main").getAnimations().map(a=>a.finished));const rect=el.getBoundingClientRect(),nav=document.querySelector('.retomar-sections').getBoundingClientRect(),st=getComputedStyle(el);return {font:st.fontSize,weight:st.fontWeight,family:st.fontFamily,line:st.lineHeight,left:Math.round(rect.left),offset:Math.round(rect.top+rect.height/2-nav.bottom)}};
 const planHeading=await planTitle.evaluate(titleStyle);
 const search=page.locator('#search-input');
 const searchGeometry=await search.evaluate(el=>{const box=el.closest('.searchline'),icon=box.querySelector('svg'),area=document.querySelector('#area-filter'),r=el.getBoundingClientRect(),b=box.getBoundingClientRect(),i=icon.getBoundingClientRect();return {font:getComputedStyle(el).fontSize,areaFont:getComputedStyle(area).fontSize,left:r.left-b.left,right:b.right-r.right,gap:r.left-i.right,iconInset:i.left-b.left,center:Math.abs((r.top+r.bottom-b.top-b.bottom)/2),boxHeight:b.height,areaHeight:area.getBoundingClientRect().height,width:r.width,iconVisible:getComputedStyle(icon).display!=='none'}});
 assert.equal(searchGeometry.font,searchGeometry.areaFont);
 assert(searchGeometry.iconVisible&&searchGeometry.iconInset>=8&&searchGeometry.left>=30&&searchGeometry.right>=8&&searchGeometry.gap>=4&&searchGeometry.center<=1&&searchGeometry.width>=42&&Math.abs(searchGeometry.areaHeight-searchGeometry.boxHeight)<=1,JSON.stringify(searchGeometry));
 await search.fill('teste');assert.equal(await search.inputValue(),'teste');await search.fill('');await search.blur();
 await page.screenshot({path:'qa/silhuetta-browser-output/plan-'+width+'.png'});
 // Hold one stylesheet until the unstyled frame has been checked.
 let releaseStyle;
 const gate=new Promise(resolve=>{releaseStyle=resolve});
 await page.route('**/silhuetta/retomar.css',async route=>{await gate;await route.continue()},{times:1});
 const component=page.locator('.retomar-silhuetta');
 const firstTile=component.locator('#main .metric-tile').first();
 try{
   await page.locator('.retomar-sections [data-page=silhuetta]').click();
   await firstTile.waitFor({state:'attached'});
   assert.equal(await firstTile.isVisible(),false,'Cartão visível antes do CSS');
 }finally{releaseStyle()}
 await firstTile.waitFor();
 assert.equal(await component.locator('.silh-head h1').textContent(),'Silhuetta');
 assert.deepEqual(await component.locator('.silh-head h1').evaluate(titleStyle),planHeading);
 assert.doesNotMatch(await component.locator('#main').textContent(),/Seu progresso|Minhas medidas|Como acompanhar suas medidas/);
 assert.equal(await page.locator('.header-tools .sync-trigger').count(),1);
 assert.equal(await component.locator('#syncTrigger').isVisible(),false);
 assert((await checkLabels()).every(v=>v.inside));
 // Every surface option must affect the measurement and reminder identically.
 for(const [surface,expected] of [['solid','rgb(255, 255, 255)'],['glass','rgba(255, 255, 255, 0.84)'],['light','rgba(255, 255, 255, 0.5)'],['clear','rgba(255, 255, 255, 0.25)']]){
  await page.evaluate(surface=>document.documentElement.dataset.surface=surface,surface);
  for(const selector of ['.metric-tile','#measurementSchedule','.dashboard-recent'])assert.equal(await component.locator(selector).first().evaluate(el=>getComputedStyle(el).backgroundColor),expected,surface+' '+selector);
 }

 assert.deepEqual(await page.locator('.retomar-sections [data-page]').evaluateAll(els=>els.map(e=>e.dataset.page)),['plan','bike','silhuetta','gym']);
 const icon=page.locator('.retomar-section[data-page=silhuetta] svg');
 assert.equal(await icon.locator('path').count(),6);
 for(const bounds of await icon.locator('path').evaluateAll(paths=>paths.map(p=>{const b=p.getBBox();return [b.x,b.y,b.x+b.width,b.y+b.height,Number(getComputedStyle(p).strokeWidth.replace('px',''))]})))assert(bounds[0]>=0&&bounds[1]>=0&&bounds[2]<=24&&bounds[3]<=24&&bounds[4]<=1.5,JSON.stringify(bounds));
 assert.deepEqual(await component.locator('#desktopNav [data-view]').evaluateAll(els=>els.map(e=>e.dataset.view)),['dashboard','measure','trends']);
 const measureButton=page.locator(actionSelector);assert.equal(await measureButton.textContent().then(t=>t.trim()),width<600?'Medir':'Registrar medição');
 assert.equal(await measureButton.locator('svg path').getAttribute('d'),'M12 5v14M5 12h14');
 assert.deepEqual(await measureButton.evaluate(buttonStyle),originalAction);
 assert.equal(await component.locator('.measure-register-button').count(),0);
 if(width===360){
  await page.evaluate(()=>{document.documentElement.dataset.addButton='compact';scrollTo(0,250)});
  await page.waitForFunction(()=>document.documentElement.classList.contains('is-scrolled'));
  await page.waitForFunction(()=>{const st=getComputedStyle(document.querySelector('.mobile-actions .btn span'));return st.opacity==='0'&&st.maxWidth==='0px'});
  assert.equal(await measureButton.locator('span').evaluate(el=>getComputedStyle(el).maxWidth),'0px');
  await page.screenshot({path:'qa/silhuetta-browser-output/compact-'+width+'.png'});
  await page.evaluate(()=>scrollTo(0,0));await page.waitForFunction(()=>!document.documentElement.classList.contains('is-scrolled'));
 }

 if(width===360){const card=await component.locator('#measurementSchedule').boundingBox();assert(card?.height<=86,JSON.stringify(card));}
 assert.equal(await page.locator('html').getAttribute('data-accent'),'ruby');
 assert.equal(await page.locator('html').getAttribute('data-surface'),'clear');
 const style=await component.locator('.metric-tile').first().evaluate(el=>({color:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius,blur:getComputedStyle(el).backdropFilter}));
 assert.match(style.color,/rgba\(255, 255, 255, 0\.25\)/);assert.equal(style.radius,'23px');assert.equal(style.blur,'blur(6px)');
 const sample=()=>page.locator('.ambient-background canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(Math.round(c.width/2),Math.round(c.height/2),1,1).data));
 const first=await sample();await page.waitForTimeout(450);assert.notDeepEqual(await sample(),first);
 assert.equal(await page.locator('.ambient-background').evaluate(el=>el.style.opacity),'0.6');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await page.screenshot({path:'qa/silhuetta-browser-output/home-'+width+'.png'});
 await component.locator('#desktopNav [data-view=measure]').click();await component.locator('#measureHistoryPanel').waitFor();
 await measureButton.click();await component.locator('#silhEditor[open] #quickForm').waitFor();
 assert.equal(await component.locator('#measurementDateHelp').count(),0);
 const segmentStyle=el=>{const b=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect(),st=getComputedStyle(el),parent=getComputedStyle(el.parentElement);return {contained:b.left>=p.left+2&&b.right<=p.right-2&&b.top>=p.top+2&&b.bottom<=p.bottom-2,radius:parseFloat(st.borderTopLeftRadius),clip:parent.overflow,bg:st.backgroundColor,text:st.color,accent:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),border:st.borderBottomWidth}};
 for(const [selector,attribute] of [['.entry-mode [data-mode=batch]','aria-pressed'],['.entry-mode [data-mode=quick]','aria-pressed']]){
  const b=component.locator(selector);await b.click();assert.equal(await b.getAttribute(attribute),'true');
  const result=await b.evaluate(segmentStyle);assert(result.contained&&result.radius>=4&&result.clip==='hidden'&&result.border==='1px'&&result.bg!=='rgba(0, 0, 0, 0)',JSON.stringify(result));
 }
 await page.screenshot({path:'qa/silhuetta-browser-output/measure-'+width+'.png'});

 await component.locator('#quickMetric').selectOption('waist');await component.locator('#quickValue').fill('75');await component.locator('#quickDate').fill('2026-12-27');await component.locator('#quickForm button:has-text("Salvar")').click();
 await component.locator('#desktopNav [data-view=trends]').click();await component.locator('.chart-svg').first().waitFor();assert.equal(await component.locator('#main [data-action=exportCSV]').count(),0);
 assert.equal(await component.locator('.chart-point').count()>=3,true);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('silhueta.app.v1')).metricEntries.old.value),67);
 await page.screenshot({path:'qa/silhuetta-browser-output/trends-'+width+'.png',fullPage:true});
 await component.locator('[aria-label="Configurações do Silhuetta"]').click();await component.locator('#measurementScheduleForm').waitFor({state:'attached'});assert.doesNotMatch(await component.locator('#main').textContent(),/nutrição|macronutriente/i);
 assert(await component.locator('#silhSettings:modal').isVisible());
 assert.equal(await page.locator('.page-rail').isVisible(),false);
 assert.equal(await component.locator('.silh-icon svg').evaluate(el=>getComputedStyle(el).fill),'none');
 assert.deepEqual(await headerPosition(),reference);
 const help=component.locator('#suite-category-help'),sync=component.locator('#suite-category-sync');
 if(!(await help.evaluate(e=>e.open)))await help.locator(':scope > summary').click();
 await help.locator('#measurementDateHelp summary').click();
 assert.match(await help.locator('#measurementDateHelp p').textContent(),/mais de uma vez no dia/);
 assert.equal(await component.locator('#main [data-view=help]').count(),1);
 if(!(await sync.evaluate(e=>e.open)))await sync.locator(':scope > summary').click();
 const exportButton=component.locator('#main [data-action=exportCSV]');assert.equal(await exportButton.count(),1);
 const [download]=await Promise.all([page.waitForEvent('download'),exportButton.click()]);
 assert.equal(download.suggestedFilename(),'silhuetta_historico_completo.csv');
 const csv=await readFile(await download.path(),'utf8');assert.match(csv,/Data,Região,Medida,Unidade,ID,Observações/);assert.match(csv,/Amostra fictícia/);assert.match(csv,/2026-12-27,Cintura,75/);
 await page.screenshot({path:'qa/silhuetta-browser-output/settings-'+width+'.png',fullPage:true});

 const routine=component.locator('#suite-category-routine');
 if(!(await routine.evaluate(e=>e.open)))await routine.locator(':scope > summary').click();
 await component.locator('#measurementCalendarSection > summary').click();
 assert(await component.locator('#measurementCalendarSection').evaluate(e=>e.open));
 await component.locator('#silhSettings [data-action=closeSettings]').click();
 await component.locator('#silhSettings').waitFor({state:'hidden'});
 await page.locator('[data-action=silhuetta-sync]').click();await component.locator('#syncModal').waitFor({state:'visible'});await page.screenshot({path:'qa/silhuetta-browser-output/sync-'+width+'.png'});await component.locator('#syncModal [data-action=closeSync]').last().click();await component.locator('#syncModal').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 await page.locator('.retomar-sections [data-page=bike]').click();assert.equal(await component.count(),0);
 assert.deepEqual(await headerPosition(),reference);
 assert.deepEqual(await page.locator('.b-page-heading h1').evaluate(titleStyle),planHeading);
 await page.screenshot({path:'qa/silhuetta-browser-output/bike-'+width+'.png'});
 await page.locator('.retomar-sections [data-page=gym]').click();
 assert.deepEqual(await headerPosition(),reference);
 assert.deepEqual(await page.locator('.gym-header .page-heading h1').evaluate(titleStyle),planHeading);
 await page.screenshot({path:'qa/silhuetta-browser-output/gym-'+width+'.png'});
 await page.locator('.retomar-sections [data-page=silhuetta]').click();assert.equal(await component.count(),1);
 console.log(width+'px: registros, gráficos, rotina, sincronização, fundo e layout conferidos');
 await context.close();
}}finally{await browser.close();server.close()}

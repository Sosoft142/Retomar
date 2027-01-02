import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {UI_KEY,DATA_KEY} from '../dist/src/repository.js';
import {initialState} from '../dist/src/domain.js';

test('Silhuetta nativo mantém histórico, registro, rotina e aparência dentro do Retomar',async()=>{
 const w=new JSDOM(readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),{url:'https://retomar.example/Retomar/',pretendToBeVisual:true,runScripts:'outside-only'}).window;
 const originals=new Map();
 const globals={window:w,localStorage:w.localStorage,location:w.location,document:w.document,navigator:w.navigator,FormData:w.FormData,HTMLElement:w.HTMLElement,getComputedStyle:w.getComputedStyle.bind(w),requestAnimationFrame:w.requestAnimationFrame.bind(w),cancelAnimationFrame:w.cancelAnimationFrame.bind(w),CSS:{escape:s=>String(s).replace(/[^\w-]/g,c=>'\\'+c)},confirm:()=>true,alert:()=>{},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),innerWidth:390,innerHeight:844,MutationObserver:w.MutationObserver,FileReader:w.FileReader};
 for(const [key,value] of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true})}
 const intervals=new Set(),timeouts=new Set(),nativeInterval=setInterval,nativeTimeout=setTimeout;
 globalThis.setInterval=(...args)=>{const h=nativeInterval(...args);h.unref();intervals.add(h);return h};
 globalThis.setTimeout=(...args)=>{const h=nativeTimeout(...args);h.unref();timeouts.add(h);return h};
 w.matchMedia=globals.matchMedia;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.getClientRects=function(){return this.closest('[hidden]')?[]:[{}]};w.HTMLCanvasElement.prototype.getContext=()=>null;
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))};
 w.fetch=async()=>{throw Error('rede proibida no teste')};
 const original={version:7,meta:{updatedAt:'2026-12-25T12:00:00Z',historyMigratedV23:true},profile:{startDate:'2026-12-20'},macros:{protein:120,carbs:240,fat:65,calorieReference:2025},measurements:{},metricEntries:{old:{metric:'weight',value:67,date:'2026-12-25',note:'histórico antigo',updatedAt:'2026-12-25T12:00:00Z'}},preferences:{favoriteMetrics:['weight','waist','hip'],quickMetrics:['weight','waist','hip'],measurementFrequency:'weekly'},nutritionLogs:{'0':{calories:1750,notes:'legado preservado'}}};
 w.localStorage.setItem('silhueta.app.v1',JSON.stringify(original));w.localStorage.setItem(DATA_KEY,JSON.stringify(initialState()));w.localStorage.setItem(UI_KEY,JSON.stringify({visualVersion:3,perSection:true,profiles:{silhuetta:{accent:'ruby',surface:'clear',rounding:'round',motion:'subtle'}}}));
 const settle=async()=>{await new Promise(r=>setImmediate(r));await new Promise(r=>nativeTimeout(r,10))};
 const page=async name=>{w.document.querySelector('[data-page="'+name+'"][data-action="page"]').click();await settle()};
 try{
   await import('../dist/src/app.js');await settle();await page('silhuetta');
   const host=w.document.querySelector('.retomar-silhuetta');assert.ok(host);const root=host.shadowRoot;
   assert.equal(root.querySelector('#mobileDrawer,#mobileNav,#desktopUtilityNav'),null);
   const q=s=>{const el=root.querySelector(s);assert.ok(el,s);return el};
   const click=async s=>{q(s).click();await settle()};
   assert.match(q('#main').textContent,/67/);assert.equal(root.querySelector('.dashboard-help'),null);assert.doesNotMatch(q('#main').textContent,/Como acompanhar suas medidas/);assert.equal(q('.silh-head h1').textContent,'Silhuetta');assert.doesNotMatch(q('#main').textContent,/Seu progresso|Minhas medidas/);assert.equal(q('#syncTrigger').hidden,true);assert.equal(w.document.querySelectorAll('.header-tools .sync-trigger').length,1);assert.deepEqual(JSON.parse(w.localStorage.getItem('silhueta.app.v1')),original);
   assert.equal(w.document.documentElement.dataset.accent,'ruby');assert.equal(w.document.documentElement.dataset.surface,'clear');
   const nativeMeasure=w.document.querySelector('.mobile-actions [data-action="silhuetta-measure"]');
   assert.equal(nativeMeasure.textContent,'Medir');assert.equal(w.document.querySelector('.desktop-add').textContent.trim(),'Registrar medição');
   assert.equal(root.querySelector('.measure-register-button'),null);
   nativeMeasure.click();await settle();assert.ok(q('#silhEditor[open] #quickForm'));assert.equal(root.querySelector('#measurementDateHelp'),null);
   q('#quickMetric').value='waist';q('#quickMetric').dispatchEvent(new w.Event('change',{bubbles:true}));q('#quickValue').value='75';q('#quickDate').value='2026-12-27';q('#quickForm').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await settle();
   const data=JSON.parse(w.localStorage.getItem('silhueta.app.v1'));assert.equal(data.metricEntries.old.value,67);assert(Object.values(data.metricEntries).some(x=>x.metric==='waist'&&x.value===75));
   await click('#desktopNav [data-view="trends"]');assert.ok(root.querySelector('.chart-svg'));assert.equal(root.querySelector('[data-action=exportCSV]'),null);assert.match(q('#main').textContent,/75/);
   assert.deepEqual([...root.querySelectorAll('#desktopNav [data-view]')].map(el=>el.dataset.view),['dashboard','measure','trends']);
   assert.equal(root.querySelector('[data-view="nutrition"]'),null);
   assert.deepEqual(data.nutritionLogs,original.nutritionLogs);assert.deepEqual(data.macros,original.macros);
   await click('[data-view="settings"][aria-label="Configurações do Silhuetta"]');assert.ok(q('#measurementScheduleForm'));assert.equal(root.querySelectorAll('#main [data-action=exportCSV]').length,1);assert.match(q('#suite-category-help #measurementDateHelp').textContent,/mais de uma vez no dia/);assert.equal(root.querySelectorAll('#main [data-view=help]').length,1);assert.ok(root.querySelector('[data-action="exportJSON"]'));assert.doesNotMatch(q('#main').textContent,/nutrição|macronutriente/i);
   await click('[data-action="go"][data-view="help"]');assert.doesNotMatch(q('#main').textContent,/nutrição|macronutriente/i);assert.equal(root.querySelector('[data-action=exportCSV]'),null);assert.match(q('#main').textContent,/Comece por uma medição/);
   w.document.querySelector('[data-action=silhuetta-sync]').click();await settle();assert.equal(q('#syncModal').hidden,false);await click('#syncModal .sync-close');await settle();assert.equal(q('#syncModal').hidden,true);
   await page('bike');assert.equal(w.document.querySelector('.retomar-silhuetta'),null);
   await page('silhuetta');assert.equal(w.document.querySelector('.retomar-silhuetta'),host);assert.equal(JSON.parse(w.localStorage.getItem('silhueta.app.v1')).metricEntries.old.value,67);
 }finally{for(const i of intervals)clearInterval(i);for(const i of timeouts)clearTimeout(i);globalThis.setInterval=nativeInterval;globalThis.setTimeout=nativeTimeout;w.close();for(const [key,desc] of originals)if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key]}
});

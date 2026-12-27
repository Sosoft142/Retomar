// Silhuetta 2.9.43 — motor reutilizado com DOM isolado, dados e sincronização originais.
export function startSilhuetta({document,window,RetomarSuite,Appearance,createSilhuetaNavigation,isActive,motion,onAppearance=()=>{}}){


const APP_VERSION='2.9.43';
const STORAGE_KEY='silhueta.app.v1', VERSION=7;
const QUICK_METRIC_PREF_KEY='silhueta.ui.quickMetric';
const MEASUREMENT_REMINDER_TIME_KEY='silhueta.ui.measurementReminderTime';
/* Instalação PWA — ação única em Configurações; sem alterar dados ou preferências. */
const installPanel={html:()=>''};
/* Settings icon: Feather Icons (https://github.com/feathericons/feather).
The MIT License (MIT)

Copyright (c) 2013-2023 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
/* Nutrition icon: Lucide Icons (https://github.com/lucide-icons/lucide).
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
const ICONS={
settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
cloud:'<path d="M6 18h11.2A4 4 0 0 0 18 10a6 6 0 0 0-11.8.7A3.7 3.7 0 0 0 6 18Z"/>',dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',measure:'<path d="M4 7h16v10H4z"/><path d="M7 7v4m4-4v3m4-3v4m3-4v3"/>',trends:'<path d="M3 19h18M4 15l5-5 4 3 7-8"/>',
nutrition:'<path d="M15 16a1 1 0 0 0-7-7q-4 4-5.987 12.385a.5.5 0 0 0 .602.602Q11 20 15 16l-3-3" /><path d="M15 9q4 4 7 0-3-4-7 0 4-4 0-7-4 3 0 7" /><path d="m8 15-2.58-2.58" />',
profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4.2 2.1C12 12.5 12 13.5 12 14m0 3h.01"/>',plus:'<path d="M12 5v14M5 12h14"/>',chevron:'<path d="m9 18 6-6-6-6"/>',arrow:'<path d="M12 19V5m-6 6 6-6 6 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 17V4M7 9l5-5 5 5M4 17v4h16v-4"/>',heart:'<path d="M20.5 8.5c0 4.3-8.5 10-8.5 10s-8.5-5.7-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',scale:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 10a4 4 0 0 1 8 0M12 10l2-2"/>',waist:'<path d="M7 3c0 4 3 5 3 9 0 3-3 5-3 9m10-18c0 4-3 5-3 9 0 3 3 5 3 9M7 9h10M7 16h10"/>',chart:'<path d="M3 20V4m0 16h18M6 17l4-5 4 2 6-9"/>',check:'<path d="m5 12 4 4L19 6"/>',edit:'<path d="m4 18 12-12 3 3-12 12H4zM14 8l3 3"/>',trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-10h.01"/>'};
function ico(name, size=20){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.heart}</svg>`;}
const NAV=[['dashboard','Início','dashboard'],['measure','Medidas','measure'],['trends','Evolução','trends'],['nutrition','Nutrição','nutrition']];
const AUX_NAV=[['settings','Configurações','settings'],['help','Como usar','help']];
const DEFAULT=()=>({version:VERSION,meta:{updatedAt:nowStamp(),lastSyncAt:'',syncState:'local-only',historyMigratedV23:true},profile:{age:null,height:null,baselineWeight:null,startDate:'',months:12,hormoneMonths:null,workoutsPlanned:null,goalWeight:null,goalWaist:null,goalHip:null},macros:{protein:null,carbs:null,fat:null,calorieReference:null},measurements:{},metricEntries:{},preferences:{favoriteMetrics:['weight','waist','hip'],quickMetrics:['weight','waist','hip'],measurementWeekday:null,measurementFrequency:'weekly',measurementAnchor:'',appearance:null},nutritionLogs:{}});
const MEASUREMENT_WEEKDAYS=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
function isMeasurementWeekday(value){return Number.isInteger(value)&&value>=0&&value<=6;}
const MEASUREMENT_FREQUENCIES={weekly:'Semanal',fortnightly:'Quinzenal',monthly:'Mensal'};
const FORTNIGHT_DAYS=14;


// Measures share a week, but retain their own actual dates and sync separately.
const EXTRA_MEASURE_GROUPS=[
 {title:'Tronco',fields:[['bust','Busto','Maior circunferência do busto'],['underbust','Abaixo do busto','Circunferência sob os seios'],['shoulders','Ombros','Ao redor dos ombros'],['abdomen','Abdômen','Use sempre o mesmo ponto'],['neck','Pescoço','Circunferência na base do pescoço']]},
 {title:'Braços',fields:[['arm','Braço relaxado','Braço sem contrair'],['biceps','Bíceps contraído','Braço flexionado, mesmo lado'],['forearm','Antebraço','Maior circunferência']]},
 {title:'Pernas',fields:[['thigh','Coxa','Mesmo lado e altura da fita'],['calf','Panturrilha','Maior circunferência']]}
];
const MAIN_BODY_KEYS=['weight','waist','hip'];
const ALL_BODY_KEYS=[...MAIN_BODY_KEYS,...EXTRA_MEASURE_GROUPS.flatMap(g=>g.fields.map(f=>f[0]))];
const BODY_LABELS={weight:'Peso',waist:'Cintura',hip:'Quadril',...Object.fromEntries(EXTRA_MEASURE_GROUPS.flatMap(g=>g.fields.map(f=>[f[0],f[1]])))};
function isDate(iso){if(typeof iso!=='string')return false;if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return false;const d=new Date(iso+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===iso}
function actualMetricDate(r,key){const perField=r?.['d_'+key];return isDate(perField)?perField:(isDate(r?.date)?r.date:'')}


// One history event per measurement. Tombstones prevent deleted events from returning via Gist.
const METRIC_KEYS=[...ALL_BODY_KEYS,'bodyFat'];
const NUTRITION_RANGES={calories:[0,9000],protein:[0,500],carbs:[0,900],fat:[0,400],cardio:[0,2500],workouts:[0,14],sleep:[0,24]};
const NUTRITION_LABELS={calories:'calorias',protein:'proteínas',carbs:'carboidratos',fat:'gorduras',cardio:'cardio',workouts:'treinos',sleep:'sono'};
const NUTRITION_INTEGERS=['calories','cardio','workouts'];
function metricRange(metric){return metric==='weight'?[20,300]:metric==='bodyFat'?[0,100]:[10,300];}
const METRIC_UNITS={...Object.fromEntries(ALL_BODY_KEYS.map(k=>[k,k==='weight'?'kg':'cm'])),bodyFat:'%'};
BODY_LABELS.bodyFat='Gordura corporal';

function migrateMetricHistory(d){
 if(!d||typeof d!=='object')return d;
 d.meta=d.meta&&typeof d.meta==='object'?d.meta:{};
 d.metricEntries=d.metricEntries&&typeof d.metricEntries==='object'&&!Array.isArray(d.metricEntries)?d.metricEntries:{};
 if(d.meta.historyMigratedV23===true)return d;
 for(const [week,rec] of Object.entries(d.measurements||{})){
  if(!/^\d{1,3}$/.test(week)||Number(week)>52||!rec||typeof rec!=='object')continue;
  for(const metric of METRIC_KEYS){
   const value=cleanNum(rec[metric]);if(value===null)continue;
   const id='legacy_'+week+'_'+metric;
   if(d.metricEntries[id])continue;
   const date=actualMetricDate(rec,metric)||dateAdd(d.profile?.startDate,Number(week)*7)||'';
   const stamp=Number(d.meta?.clock?.['measurements.'+week+'.'+metric])||Date.parse(d.meta?.updatedAt)||1;
   d.metricEntries[id]={metric,value,date,updatedAt:new Date(Math.max(1,stamp)).toISOString(),origin:'legacy'};
  }
 }
 d.meta.historyMigratedV23=true;
 return d;
}
function cleanPreferences(pref){
 const v=pref&&typeof pref==='object'?pref:{};
 const valid=x=>Array.isArray(x)?[...new Set(x.filter(k=>METRIC_KEYS.includes(k)))]:[];
 return {favoriteMetrics:valid(v.favoriteMetrics).slice(0,8),quickMetrics:valid(v.quickMetrics).slice(0,8),measurementWeekday:isMeasurementWeekday(v.measurementWeekday)?v.measurementWeekday:null,measurementFrequency:Object.hasOwn(MEASUREMENT_FREQUENCIES,v.measurementFrequency)?v.measurementFrequency:'weekly',measurementAnchor:isDate(v.measurementAnchor)?v.measurementAnchor:'',appearance:Appearance.clean(v.appearance)};
}
function readMetricEntries(metric){
 const entries=[];
 for(const [id,record] of Object.entries(state.metricEntries||{})){
  if(!record||record.deleted||!METRIC_KEYS.includes(record.metric)||(metric&&record.metric!==metric))continue;
  const value=cleanNum(record.value);
  if(value!==null)entries.push({...record,id,value,date:isDate(record.date)?record.date:''});
 }
 return entries.sort((a,b)=>b.date.localeCompare(a.date)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))||a.id.localeCompare(b.id));
}
// Share one validated, ordered snapshot only for the current synchronous render.
let metricRenderSnapshot=null;
function withMetricSnapshot(run){
 const previous=metricRenderSnapshot;if(!previous)metricRenderSnapshot=new Map();
 try{return run();}finally{metricRenderSnapshot=previous;}
}
function allMetricEntries(metric){
 if(!metricRenderSnapshot)return readMetricEntries(metric);
 if(!metricRenderSnapshot.has(null)){
  const all=readMetricEntries();metricRenderSnapshot.set(null,all);
  for(const entry of all){if(!metricRenderSnapshot.has(entry.metric))metricRenderSnapshot.set(entry.metric,[]);metricRenderSnapshot.get(entry.metric).push(entry);}
 }
 return metricRenderSnapshot.get(metric||null)||[];
}
function latestMetric(key){const item=allMetricEntries(key)[0];return item?{...item,actualDate:item.date}:null;}
function metricUnit(key){return METRIC_UNITS[key]||'cm'}
function fmtMetric(metric,value){return nfmt(value,1)+' '+metricUnit(metric)}
function newEntryId(){return 'm_'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));}
function saveMetricEntry(metric,value,date,id=null,note=''){
 if(!METRIC_KEYS.includes(metric))throw Error('Medida desconhecida');
 if(!isDate(date))throw Error('Informe uma data válida');
 const range=metricRange(metric);
 const n=safeNum(value,...range);if(n===null)throw Error('Informe um valor válido para '+BODY_LABELS[metric]);
 if(id&&(!state.metricEntries[id]||state.metricEntries[id].deleted))throw Error('Registro não encontrado');
 const key=id||newEntryId();state.metricEntries[key]={metric,value:n,date,note:String(note||'').slice(0,500),updatedAt:nowStamp()};
 return key;
}
function deleteMetricEntry(id){if(!state.metricEntries[id])return;state.metricEntries[id]={...state.metricEntries[id],deleted:true,updatedAt:nowStamp()};}

const LEGACY_DEMO_PROFILE={age:25,height:165,baselineWeight:70,startDate:'2026-10-15',hormoneMonths:0,workoutsPlanned:4};
const LEGACY_DEMO_MACROS={protein:120,carbs:240,fat:65,calorieReference:2025};
function stripLegacyDemo(d){
 if(!d||typeof d!=='object')return d;
 const fromOldTemplate=Number(d.version)<4;
 d.meta=d.meta&&typeof d.meta==='object'?d.meta:{};
 d.meta.clock=d.meta.clock&&typeof d.meta.clock==='object'?d.meta.clock:{};
 const clocks=d.meta.clock;
 // A version < 4 carried demo values in the profile and nutrition sections.
 if(fromOldTemplate){
  for(const [section,defaults] of [['profile',LEGACY_DEMO_PROFILE],['macros',LEGACY_DEMO_MACROS]]){
   const block=d[section];if(!block||typeof block!=='object')continue;
   for(const [field,oldDefault] of Object.entries(defaults)){
    const key=section+'.'+field;
    if(block[field]===oldDefault&&!(Number(clocks[key])>0))block[field]=field==='startDate'?'':null;
   }
  }
 }
 // Original demo: week zero, 70 kg, no independent measurement, often with
 // a date silently rewritten to the user's chosen project start date.
 // Do not interpret a positive sync clock as proof of a manual entry: the
 // previous sync implementation backfilled clocks for inherited demo data.
 // A one-time marker prevents reclassifying user-entered 70 kg in the future.
 const entry=d.measurements?.['0'];
 const start=d.profile?.startDate;
 const legacySource=fromOldTemplate||d.meta.legacyDemoCleaned===true||Number(d.version)===4;
 const onlyDemoFields=entry&&Object.entries(entry).every(([key,val])=>
  key==='weight'||key==='date'||(key==='notes'&&!String(val??'').trim()));
 const matchesTemplateDate=entry&&(!entry.date||entry.date==='2026-10-15'||(start&&entry.date===start));
 const baselineChanged=!d.profile||d.profile.baselineWeight===null||d.profile.baselineWeight===undefined||d.profile.baselineWeight!==70;
 if(legacySource&&entry&&entry.weight===70&&onlyDemoFields&&matchesTemplateDate&&baselineChanged){
  delete entry.weight;
  delete entry.date;
  if('notes' in entry&&!String(entry.notes??'').trim())delete entry.notes;
  if(!Object.keys(entry).length)delete d.measurements['0'];
  // Sync tombstones for the removed sample ensure that a still-stale second
  // device cannot restore it in the field-level last-write-wins merge.
  const newClock=Math.max(Date.now(),Number(clocks['measurements.0.weight'])||0,Number(clocks['measurements.0.date'])||0)+1;
  clocks['measurements.0.weight']=newClock;
  clocks['measurements.0.date']=newClock;
  d.meta.legacyWeekZeroPurgedV2=true;
  d.meta.updatedAt=nowStamp();
 }
 d.version=VERSION;
 if(fromOldTemplate)d.meta.legacyDemoCleaned=true;
 return d;
}
function cleanNum(x){if(x===null||x===undefined||x==='')return null;const n=typeof x==='string'?Number(x.replace(/\s/g,'').replace(',','.')):Number(x);return Number.isFinite(n)?n:null;}
function safeNum(x,min,max){let v=cleanNum(x);return v!==null&&v>=min&&v<=max?v:null;}
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const NUMBER_FORMATTERS=new Map();
function nfmt(n,d=1){if(!Number.isFinite(n))return '—';let formatter=NUMBER_FORMATTERS.get(d);if(!formatter){formatter=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});NUMBER_FORMATTERS.set(d,formatter);}return formatter.format(n);}
function dateAdd(iso,days){if(!isDate(iso))return '';const [y,m,d]=iso.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+days));return t.toISOString().slice(0,10)}
function dateBR(iso){if(!isDate(iso))return'—';const [y,m,d]=iso.split('-');return `${d}/${m}/${y}`}
function dateDiff(a,b){if(!a||!b)return NaN;return Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000)}
function nowISO(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function nowStamp(){return new Date().toISOString()}
let rawLocal=null,storageBlocked=false;
function load(){try{rawLocal=localStorage.getItem(STORAGE_KEY);if(rawLocal===null)return DEFAULT();const s=JSON.parse(rawLocal);if(!s||typeof s!=='object'||!s.profile||!s.macros)throw Error('Formato inválido');return normalizeStateData(s)}catch(e){storageBlocked=true;return DEFAULT()}}
let state=load(), storageOK=!storageBlocked, toastTimer=0;
function checkLocal(){try{if(storageBlocked||localStorage.getItem(STORAGE_KEY)!==rawLocal){storageBlocked=true;return false;}return true;}catch(e){return false;}}
function prepareRecovery(){if(!storageBlocked)return checkLocal();try{if(localStorage.getItem(STORAGE_KEY)!==rawLocal)throw Error('Outra aba alterou os dados. Recarregue antes de restaurar.');if(rawLocal!==null){download('silhuetta-original-'+nowISO()+'.json',rawLocal,'application/json;charset=utf-8');localStorage.setItem(STORAGE_KEY+':recovery',rawLocal);if(localStorage.getItem(STORAGE_KEY+':recovery')!==rawLocal)throw Error('Não foi possível preservar o original.');}storageBlocked=false;return true;}catch(e){alert(e.message);return false;}}

function persist(opts={}){const keepSync=!!opts.keepSync,preserveTimestamp=!!opts.preserveTimestamp;state.meta={...DEFAULT().meta,...(state.meta||{})};if(!opts.suppressSync&&typeof syncClockDiff==='function')syncClockDiff(lastSyncSnapshot,state,opts.clockFloor);if(!preserveTimestamp)state.meta.updatedAt=nowStamp();if(!keepSync&&typeof syncVerifiedAt!=='undefined'&&syncVerifiedAt){syncVerifiedAt=0;setSyncState('Alterações aguardando envio','dirty')}try{if(!checkLocal())throw Error('Armazenamento bloqueado ou alterado em outra aba');const encoded=JSON.stringify(state);localStorage.setItem(STORAGE_KEY,encoded);if(localStorage.getItem(STORAGE_KEY)!==encoded)throw Error('Gravação não confirmada');rawLocal=encoded;storageOK=true;document.getElementById('storageNotice').innerHTML=''}catch(e){storageOK=false;document.getElementById('storageNotice').innerHTML='<div class="notice">O navegador não permitiu salvar localmente. Exporte um backup JSON antes de fechar o aplicativo. Se outra aba mudou os dados, recarregue após exportar.</div>'}if(typeof syncStateKind!=='undefined')updateSyncTrigger(syncStateKind);if(typeof lastSyncSnapshot!=='undefined')lastSyncSnapshot=makeSyncSnapshot();if(storageOK&&!opts.suppressSync&&typeof scheduleSync==='function')scheduleSync();return storageOK}
const rememberedQuickMetric=localRead(QUICK_METRIC_PREF_KEY);
const HISTORY_PAGE_SIZE=10;
const HISTORY_DATE_FORMAT=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
let ui={view:'dashboard',favoritesOpen:false,nutWeek:0,measureSection:'register',measureMode:'quick',quickMetric:METRIC_KEYS.includes(rememberedQuickMetric)?rememberedQuickMetric:'weight',editEntryId:null,historyFilter:'all',historyPage:0,chartMetric:'weight',guideMetric:'waist'};

// Navigation stores only whitelisted view options; drafts never enter history.state.
let appNavigation=null,renderedNavigationScreen=null;
const NAVIGATION_VIEWS=new Set(['dashboard','measure','trends','nutrition','settings','help']);
function normalizeNavigationScreen(raw={}){
 const metric=(value,fallback)=>METRIC_KEYS.includes(value)?value:fallback;
 const week=value=>Number.isInteger(value)&&value>=0&&value<=52?value:0;
 return {view:NAVIGATION_VIEWS.has(raw.view)?raw.view:'dashboard',favoritesOpen:raw.favoritesOpen===true,
  nutWeek:week(raw.nutWeek),
  measureSection:raw.measureSection==='history'?'history':'register',measureMode:raw.measureMode==='batch'?'batch':'quick',quickMetric:metric(raw.quickMetric,'weight'),
  editEntryId:raw.view==='measure'&&typeof raw.editEntryId==='string'&&state.metricEntries[raw.editEntryId]&&!state.metricEntries[raw.editEntryId].deleted?raw.editEntryId:null,
  historyFilter:metric(raw.historyFilter,'all'),historyPage:Number.isInteger(raw.historyPage)&&raw.historyPage>=0?Math.min(raw.historyPage,100000):0,
  chartMetric:metric(raw.chartMetric,'weight'),guideMetric:metric(raw.guideMetric,'waist'),
  openDetails:Array.isArray(raw.openDetails)?raw.openDetails.filter(id=>typeof id==='string'&&/^[\w:-]{1,120}$/.test(id)).slice(0,40):[]};
}
function captureNavigationScreen(){return normalizeNavigationScreen({...ui,openDetails:[...document.querySelectorAll('#main details[id][open]')].map(el=>el.id)});}
function navigationFormContext(screen){return screen.view+(screen.view==='measure'?':'+screen.measureMode+':'+(screen.editEntryId||'new'):screen.view==='nutrition'?':'+screen.nutWeek:'');}
function mayLeaveNavigation(from,to){
 const leavingToken=from.layer==='sync'&&to.layer!=='sync'&&RetomarSuite.hasCredentialDraft(document.getElementById('syncConnectArea'));
 const closingEditor=from.layer==='editor'&&!['editor','sync','drawer'].includes(to.layer)&&pendingFormChanges();
 return !(leavingToken||closingEditor||(navigationFormContext(from.screen)!==navigationFormContext(to.screen)&&pendingFormChanges()))||confirm('Há alterações não salvas neste formulário. Deseja sair sem salvá-las?');
}
function applyNavigationRoute(route,options={}){
 const screen=route.screen,previous=renderedNavigationScreen;
 const signature=value=>JSON.stringify({...value,measureSection:undefined,favoritesOpen:undefined,openDetails:undefined});
 const repaint=!previous||signature(previous)!==signature(screen);
 const preserve=previous&&navigationFormContext(previous)===navigationFormContext(screen);
 Object.assign(ui,screen);delete ui.openDetails;
 if(repaint)render({preserveDrafts:!options.initial&&preserve});
 else if(ui.view==='measure'){ui.measureSection=previous.measureSection;selectMeasureSection(screen.measureSection,true);}
 const panel=document.getElementById('dashboardCustomization'),customize=document.getElementById('customizeDashboardButton');
 if(panel)panel.hidden=!ui.favoritesOpen;if(customize)customize.setAttribute('aria-expanded',String(ui.favoritesOpen));
 const open=new Set(screen.openDetails);for(const details of document.querySelectorAll('#main details[id]'))details.open=open.has(details.id);
 if(route.layer==='sync')showSync();else hideSync();
 if(route.layer==='drawer')showMobileDrawer();else hideMobileDrawer();
 if(previous&&previous.view!==screen.view&&tabSwipe)clearTabSwipe();
 if(repaint&&previous?.view!==screen.view&&!options.initial){
  if(swipeEntryOffset)slideTabFrom(swipeEntryOffset);else enterContent(swipeSurface);
 }
 window.scrollTo({left:route.scroll.x,top:route.scroll.y,behavior:'instant'});renderedNavigationScreen=captureNavigationScreen();
}
function openMobileDrawer(){appNavigation.open('drawer');}
function closeMobileDrawer(){if(appNavigation.layer==='drawer')appNavigation.close();else hideMobileDrawer();}

// Keep OS edge gestures, vertical scrolling and interactive controls available.
const mobileSwipeViewport=matchMedia('(max-width:850px)');
const swipeSurface=document.getElementById('main');
let tabSwipe=null,swipeEntryOffset=0;
function slideTabFrom(offset){
 if(offset)playMotion(swipeSurface,[{transform:`translateX(${offset}px)`},{transform:'translateX(0)'}],180);
}
function clearTabSwipe(){
 const offset=tabSwipe?.offset||0;
 tabSwipe=null;
 swipeSurface.style.removeProperty('translate');
 return offset;
}
function cancelTabSwipe(){slideTabFrom(clearTabSwipe());}
function swipeDestination(view,dx){
 const index=NAV.findIndex(([name])=>name===view);
 return index<0?undefined:NAV[index+(dx<0?1:-1)]?.[0];
}
swipeSurface.addEventListener('touchstart',event=>{
 clearTabSwipe();
 if(!mobileSwipeViewport.matches||event.touches.length!==1||appNavigation.layer||appNavigation.moving||
    RetomarSuite.gestureBlocked(event.target,swipeSurface))return;
 const touch=event.touches[0],edge=24;
 if(touch.clientX<=edge||touch.clientX>=innerWidth-edge)return;
 tabSwipe={id:touch.identifier,x:touch.clientX,y:touch.clientY,view:ui.view};
},{passive:true});
swipeSurface.addEventListener('touchmove',event=>{
 if(!tabSwipe)return;
 const touch=event.touches[0];
 if(event.touches.length!==1||touch.identifier!==tabSwipe.id||tabSwipe.view!==ui.view||appNavigation.layer||appNavigation.moving){cancelTabSwipe();return;}
 const dx=touch.clientX-tabSwipe.x,dy=touch.clientY-tabSwipe.y;
 if(!tabSwipe.horizontal){
  if(Math.abs(dy)>Math.max(12,Math.abs(dx))){cancelTabSwipe();return;}
  if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.2)return;
  tabSwipe.horizontal=true;
 }
 if(REDUCED_MOTION.matches)return;
 if(!tabSwipe.offset)MOTION_BY_ELEMENT.get(swipeSurface)?.cancel();
 tabSwipe.offset=swipeDestination(tabSwipe.view,dx)?dx:0;
 swipeSurface.style.translate=`${tabSwipe.offset}px 0`;
},{passive:true});
swipeSurface.addEventListener('touchcancel',cancelTabSwipe,{passive:true});
mobileSwipeViewport.addEventListener('change',cancelTabSwipe);
window.addEventListener('blur',cancelTabSwipe);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTabSwipe();});
swipeSurface.addEventListener('invalid',RetomarSuite.handleNativeInvalid,true);
swipeSurface.addEventListener('touchend',event=>{
 const start=tabSwipe,offset=clearTabSwipe();
 if(!start||event.touches.length||start.view!==ui.view||appNavigation.layer||appNavigation.moving||!mobileSwipeViewport.matches)return;
 const touch=[...event.changedTouches].find(t=>t.identifier===start.id);
 if(!touch){slideTabFrom(offset);return;}
 // A completed horizontal drag must not also activate its starting control.
 if(start.horizontal&&event.cancelable)event.preventDefault();
 const dx=touch.clientX-start.x;
 if(!start.horizontal||Math.abs(dx)<64){slideTabFrom(offset);return;}
 if(ui.view==='dashboard'&&dx>0)return;
 const next=swipeDestination(ui.view,dx);
 if(!next){slideTabFrom(offset);return;}
 swipeEntryOffset=-Math.sign(dx)*Math.min(110,Math.abs(dx));
 try{appNavigation.navigate({...captureNavigationScreen(),view:next});}
 finally{swipeEntryOffset=0;}
 if(ui.view===start.view)slideTabFrom(offset);
},{passive:false});
window.addEventListener('beforeunload',event=>{if(pendingFormChanges()||(!document.getElementById('syncModal').hidden&&RetomarSuite.hasCredentialDraft(document.getElementById('syncConnectArea')))){event.preventDefault();event.returnValue='';}});
document.addEventListener('toggle',event=>{if(event.target.matches?.('#main details'))appNavigation?.remember();},true);

function rememberQuickMetric(metric){if(!METRIC_KEYS.includes(metric))return;ui.quickMetric=metric;localWrite(QUICK_METRIC_PREF_KEY,metric);}
function currentWeek(){if(!state.profile.startDate)return 0;return Math.max(0,Math.min(52,Math.floor(dateDiff(nowISO(),state.profile.startDate)/7)||0))}
let pendingDeletion=null,deletionUndoTimer=0;
function clearDeletionUndo(){pendingDeletion=null;clearTimeout(deletionUndoTimer);const el=document.getElementById('toast');el.querySelector('.toast-action')?.remove();el.querySelector('.toast-undo-context')?.remove();}
function toast(msg,duration=3200){
 const el=document.getElementById('toast'),message=document.createElement('span');message.className='toast-message';message.textContent=msg;el.replaceChildren(message);
 const remaining=pendingDeletion?pendingDeletion.expiresAt-Date.now():0;
 if(remaining>0){
  const action=document.createElement('button');action.type='button';action.className='toast-action';action.dataset.action='undoDelete';action.textContent='Desfazer';action.setAttribute('aria-label','Desfazer exclusão de '+BODY_LABELS[pendingDeletion.entry.metric]);el.append(action);
  const context=document.createElement('span');context.className='toast-undo-context';context.textContent='Exclusão de '+BODY_LABELS[pendingDeletion.entry.metric]+' · '+fmtMetric(pendingDeletion.entry.metric,pendingDeletion.entry.value);el.append(context);
 }
 el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.classList.remove('show');el.replaceChildren();},Math.max(duration,remaining));
}
function offerDeletionUndo(id,entry){clearDeletionUndo();pendingDeletion={id,entry:{...entry},deletedAt:state.metricEntries[id].updatedAt,expiresAt:Date.now()+10000};deletionUndoTimer=setTimeout(clearDeletionUndo,10000);toast('Medição excluída.');}
function undoLastDeletion(){
 const undo=pendingDeletion;clearDeletionUndo();if(!undo||Date.now()>undo.expiresAt){toast('O prazo para desfazer terminou.');return;}
 const current=state.metricEntries[undo.id];
 if(!current?.deleted||current.updatedAt!==undo.deletedAt||metricStable(current)!==metricStable({...undo.entry,deleted:true,updatedAt:undo.deletedAt})){toast('O registro recebeu outra alteração. A versão mais recente foi preservada.');return;}
 const key='metricEntries.'+undo.id,previousClock=Number(state.meta.clock?.[key])||0;
 const clock=Math.max(Date.now(),previousClock+1,(Date.parse(current.updatedAt)||0)+1);
 state.metricEntries[undo.id]={...undo.entry,deleted:false,updatedAt:new Date(clock).toISOString()};
 persist({clockFloor:{[key]:clock}});render({preserveDrafts:true});toast('Medição restaurada.');
}
// Only explicit navigation animates; renders and input handling never wait for motion.
const REDUCED_MOTION=window.matchMedia('(prefers-reduced-motion: reduce)'),MOTION_BY_ELEMENT=new WeakMap(),ACTIVE_MOTION=new Set();
let drawerMotionEpoch=0;
function playMotion(element,frames,duration=160){
 if(!element)return null;MOTION_BY_ELEMENT.get(element)?.cancel();if(REDUCED_MOTION.matches||!motion()||typeof element.animate!=='function')return null;
 const animation=element.animate(frames,{duration,easing:'cubic-bezier(.2,.65,.3,1)'});MOTION_BY_ELEMENT.set(element,animation);ACTIVE_MOTION.add(animation);
 const clean=()=>{ACTIVE_MOTION.delete(animation);if(MOTION_BY_ELEMENT.get(element)===animation)MOTION_BY_ELEMENT.delete(element);};animation.finished.then(clean,clean);return animation;
}
function enterContent(element){return playMotion(element,[{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],140);}
REDUCED_MOTION.addEventListener?.('change',()=>{if(REDUCED_MOTION.matches)for(const animation of [...ACTIVE_MOTION])animation.cancel();});
function setView(view,category){if(view==='profile')view='settings';if(view===ui.view&&!appNavigation.layer){render();if(category){const section=document.getElementById('suite-category-'+category);if(section)section.open=true;}window.scrollTo({top:0,behavior:'instant'});appNavigation.remember();return;}const screen={...captureNavigationScreen(),view};if(view==='settings'){const open=new Set([...expandedSettings].map(key=>'suite-category-'+key));if(category)open.add('suite-category-'+category);screen.openDetails=[...open];}appNavigation.navigate(screen,{guard:false});}
function showMobileDrawer(){
 const d=document.getElementById('mobileDrawer');if(!d||(!d.hidden&&!d.inert))return;const hidden=d.hidden,panel=d.querySelector('.mobile-drawer-panel'),shade=d.querySelector('.mobile-drawer-shade'),start=hidden?{opacity:0,transform:'translateX(-12px)'}:{opacity:getComputedStyle(panel).opacity,transform:getComputedStyle(panel).transform},shadeStart=hidden?0:getComputedStyle(shade).opacity;
 drawerMotionEpoch++;d.hidden=false;d.inert=false;d.removeAttribute('aria-hidden');document.body.classList.add('drawer-open');document.querySelector('.mobile-menu-trigger[aria-controls]')?.setAttribute('aria-expanded','true');d.querySelector('.mobile-drawer-head [data-action=closeDrawer]')?.focus();
 playMotion(panel,[start,{opacity:1,transform:'translateX(0)'}],160);playMotion(shade,[{opacity:shadeStart},{opacity:1}],160);
}
function hideMobileDrawer(){
 const d=document.getElementById('mobileDrawer');if(!d||d.hidden||d.inert)return;const panel=d.querySelector('.mobile-drawer-panel'),shade=d.querySelector('.mobile-drawer-shade'),start={opacity:getComputedStyle(panel).opacity,transform:getComputedStyle(panel).transform},shadeStart=getComputedStyle(shade).opacity,epoch=++drawerMotionEpoch;
 d.inert=true;d.setAttribute('aria-hidden','true');document.body.classList.remove('drawer-open');document.querySelector('.mobile-menu-trigger[aria-controls]')?.setAttribute('aria-expanded','false');document.querySelector('.mobile-menu-trigger[aria-controls]')?.focus({preventScroll:true});
 // A cancelled close must not hide a drawer that has already reopened.
 const animation=playMotion(panel,[start,{opacity:0,transform:'translateX(-12px)'}],120);playMotion(shade,[{opacity:shadeStart},{opacity:0}],120);const finish=()=>{if(drawerMotionEpoch===epoch&&d.inert)d.hidden=true;};if(animation)animation.finished.then(finish,finish);else finish();
}
const SIDEBAR_PREF_KEY='silhueta.ui.sidebarCollapsed';
function setSidebarCollapsed(collapsed){
 document.querySelector('.app')?.classList.toggle('sidebar-collapsed',collapsed);
 const toggle=document.getElementById('sidebarToggle');
 if(toggle){toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Expandir barra lateral':'Recolher barra lateral');toggle.title=collapsed?'Expandir barra lateral':'Recolher barra lateral';}
 try{localStorage.setItem(SIDEBAR_PREF_KEY,collapsed?'1':'0')}catch(e){}
}
function toggleSidebar(){setSidebarCollapsed(!document.querySelector('.app')?.classList.contains('sidebar-collapsed'))}
let renderedNavView=null;
function navRender(){
 if(renderedNavView===ui.view)return;
 for(const [id,items,buttonClass] of [
  ['desktopNav',NAV,'nav-btn'],['desktopUtilityNav',AUX_NAV,'nav-btn'],
  ['mobileNav',NAV,'mobile-link'],['mobileDrawerNav',NAV,'nav-btn'],['mobileDrawerUtilityNav',AUX_NAV,'nav-btn']
 ]){
  const nav=document.getElementById(id);
  if(renderedNavView===null)nav.innerHTML=items.map(([view,label,icon])=>`<button class="${buttonClass}" data-action="go" data-view="${view}" aria-label="${label}" title="${label}">${ico(icon)}<span>${label}</span></button>`).join('');
  const previous=nav.querySelector('[aria-current="page"]');
  previous?.classList.remove('active');
  previous?.removeAttribute('aria-current');
  const active=nav.querySelector(`[data-view="${ui.view}"]`);
  active?.classList.add('active');
  active?.setAttribute('aria-current','page');
 }
 renderedNavView=ui.view;
}
function heading(title,desc,action=''){return `<div class="page-head"><div class="left"><h1 class="page-title">${title}</h1><p class="page-desc">${desc}</p></div>${action?`<div class="toolbar-flex">${action}</div>`:''}</div>`}
function button(text,ic,act,more='',kind='btn-primary'){return `<button type="button" class="btn ${kind}" data-action="${act}" ${more}>${ico(ic,16)}${text}</button>`}
function metricTile(metric){
 const all=allMetricEntries(metric),m=all[0],unit=metricUnit(metric),label=BODY_LABELS[metric],prev=all[1],diff=m&&prev?m.value-prev.value:null;
 return `<button type="button" class="metric-tile" data-action="quickMetric" data-metric="${metric}" aria-label="Registrar ${esc(label)}"><span class="metric-title">${esc(label)} ${ico('chevron',14)}</span><strong>${m?nfmt(m.value,1):'—'} <small>${m?unit:''}</small></strong><span class="metric-date">${m?(m.date?'Em '+dateBR(m.date):'Data não informada'):'Sem medição'}</span>${diff!==null?`<span class="metric-difference">${diff>0?'+':''}${nfmt(diff,1)} ${unit} desde a anterior</span>`:''}</button>`;
}
function favoriteSettings(){
 const fav=state.preferences.favoriteMetrics;
 return `<div id="dashboardCustomization" class="favorite-settings dashboard-customization" role="region" aria-labelledby="customizeDashboardButton" ${ui.favoritesOpen?'':'hidden'}><p class="help-mini">Selecione até oito medidas. As alterações aparecem nos seus outros aparelhos após a sincronização.</p><div class="fav-options">${METRIC_KEYS.map(metric=>`<label class="fav-choice"><input id="favorite-${metric}" type="checkbox" data-action="favToggle" data-metric="${metric}" ${fav.includes(metric)?'checked':''}/>${esc(BODY_LABELS[metric])}</label>`).join('')}</div><p class="help-mini">Ordem de exibição</p><div class="fav-order">${fav.map((metric,i)=>`<div class="fav-order-item"><span>${esc(BODY_LABELS[metric])}</span><div><button type="button" data-action="favMove" data-metric="${metric}" data-direction="-1" ${i===0?'disabled':''} aria-label="Subir ${esc(BODY_LABELS[metric])}">↑</button><button type="button" data-action="favMove" data-metric="${metric}" data-direction="1" ${i===fav.length-1?'disabled':''} aria-label="Descer ${esc(BODY_LABELS[metric])}">↓</button></div></div>`).join('')}</div></div>`;
}
function upcomingMeasurement(today=nowISO()){
 if(!isDate(today))return null;
 const pref=state.preferences,frequency=pref.measurementFrequency;
 let date;
 if(frequency==='weekly'){
  if(!isMeasurementWeekday(pref.measurementWeekday))return null;
  const current=new Date(today+'T12:00:00Z').getUTCDay();
  date=dateAdd(today,(pref.measurementWeekday-current+7)%7);
 }else{
  const anchor=pref.measurementAnchor;if(!isDate(anchor))return null;
  if(today<=anchor)date=anchor;
  else if(frequency==='fortnightly')date=dateAdd(anchor,Math.ceil(dateDiff(today,anchor)/FORTNIGHT_DAYS)*FORTNIGHT_DAYS);
  else{
   const day=Number(anchor.slice(8)),[year,month]=today.split('-').map(Number);
   const occurrence=offset=>{
    const end=new Date(Date.UTC(year,month+offset,0));
    return end.toISOString().slice(0,8)+String(Math.min(day,end.getUTCDate())).padStart(2,'0');
   };
   date=occurrence(0);if(date<today)date=occurrence(1);
  }
 }
 return {date,days:dateDiff(date,today),weekday:new Date(date+'T12:00:00Z').getUTCDay()};
}
function measurementRecurrence(){
 const pref=state.preferences;
 if(pref.measurementFrequency==='fortnightly')return 'RRULE:FREQ=DAILY;INTERVAL='+FORTNIGHT_DAYS;
 if(pref.measurementFrequency==='monthly'){
  const day=Number(pref.measurementAnchor.slice(8));
  return 'RRULE:FREQ=MONTHLY;BYMONTHDAY='+day+(day>28?',-1;BYSETPOS=1':'');
 }
 return 'RRULE:FREQ=WEEKLY;BYDAY='+['SU','MO','TU','WE','TH','FR','SA'][pref.measurementWeekday];
}
function measurementRoutineLabel(){
 const pref=state.preferences;
 return MEASUREMENT_FREQUENCIES[pref.measurementFrequency]+(pref.measurementFrequency==='fortnightly'?' · a cada '+FORTNIGHT_DAYS+' dias':'');
}
function updateScheduleFields(){
 const weekly=document.getElementById('measurementFrequency')?.value==='weekly';
 const day=document.getElementById('measurementWeekday'),date=document.getElementById('measurementAnchor');
 if(!day||!date)return;
 day.closest('.field').hidden=!weekly;day.disabled=!weekly;
 date.closest('.field').hidden=weekly;date.disabled=weekly;date.required=!weekly;
}
function measurementCalendarURL(time){
 let next=upcomingMeasurement();if(!next)throw Error('Defina e salve a rotina de medições primeiro.');
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Escolha um horário válido para a medição.');
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;if(!zone)throw Error('Não foi possível identificar o fuso horário deste aparelho.');
 let start=new Date(next.date+'T'+time+':00');if(start<=new Date()){next=upcomingMeasurement(dateAdd(next.date,1));start=new Date(next.date+'T'+time+':00');}
 const expected=time.split(':').map(Number);if(!Number.isFinite(start.getTime())||start.getHours()!==expected[0]||start.getMinutes()!==expected[1])throw Error('Esse horário não está disponível na próxima data. Escolha outro horário.');
 const end=new Date(start.getTime()+15*60000),stamp=date=>date.toISOString().replace(/[-:]|\.\d{3}/g,''),url=new URL('https://calendar.google.com/calendar/render');
 url.search=new URLSearchParams({action:'TEMPLATE',text:'Silhuetta: dia das medições',dates:stamp(start)+'/'+stamp(end),ctz:zone,recur:measurementRecurrence(),details:'Reserve alguns minutos para registrar suas medidas no Silhuetta.\n\n'+new URL('./',location.href).href}).toString();return url.href;
}
function measurementCalendarSection(){
 const next=upcomingMeasurement(),ready=!!next,saved=localRead(MEASUREMENT_REMINDER_TIME_KEY),time=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(saved)?saved:'09:00';
 return `<details class="routine-reminder section-disclosure" id="measurementCalendarSection" data-history-layer="calendar"><summary>${ico('calendar',18)}<span class="disclosure-label">Google Agenda <small>Opcional</small></span><span class="disclosure-chevron" aria-hidden="true">${ico('chevron',16)}</span></summary><div class="disclosure-content"><p>Adicione um lembrete com a frequência salva na sua rotina.</p><form id="measurementCalendarForm"><div class="field"><label for="measurementReminderTime">Horário da medição</label><input type="time" id="measurementReminderTime" name="measurementReminderTime" value="${time}" step="60" required aria-describedby="measurementCalendarDay" ${ready?'':'disabled'}/></div><div class="settings-summary"><span class="small-muted" id="measurementCalendarDay">${ready?measurementRoutineLabel()+' · próxima data: '+dateBR(next.date)+'. Horário local deste aparelho.':'Defina e salve a rotina de medições acima para continuar.'}</span><button type="submit" class="btn btn-soft" ${ready?'':'disabled'}>${ico('calendar',16)} Adicionar ao Google Agenda</button></div></form><p class="help-mini">Confira a repetição e a notificação na agenda antes de salvar. Edite ou exclua eventos já criados no Google Agenda.</p></div></details>`;
}
function openMeasurementCalendar(){
 const form=document.getElementById('measurementCalendarForm');if(!form||!form.reportValidity())return;
 const schedule=document.getElementById('measurementScheduleForm');
 if(schedule){
  const draft=inputObj(schedule),pref=state.preferences;
  if(draft.measurementFrequency!==pref.measurementFrequency||(pref.measurementFrequency==='weekly'?draft.measurementWeekday!==String(pref.measurementWeekday??''):draft.measurementAnchor!==pref.measurementAnchor)){
   toast('Salve a rotina de medições antes de abrir o Google Agenda.');schedule.querySelector('button').focus();return;
  }
 }
 if(!navigator.onLine){toast('Conecte-se à internet para abrir o Google Agenda.');return;}
 const field=form.elements.measurementReminderTime;try{const url=measurementCalendarURL(field.value);localWrite(MEASUREMENT_REMINDER_TIME_KEY,field.value);field.defaultValue=field.value;window.open(url,'_blank','noopener,noreferrer');}catch(error){toast(error.message);}
}
function measurementScheduleCard(){return `<section id="measurementSchedule" class="measurement-schedule" aria-label="Próxima medição" hidden><div class="measurement-schedule-copy"><span class="measurement-schedule-label">${ico('calendar',16)} Próxima medição</span><strong id="measurementCountdown" aria-live="polite" aria-atomic="true"></strong><span id="measurementScheduleDate" class="measurement-schedule-date"></span></div><button type="button" class="text-action" data-action="go" data-view="settings" data-settings-category="routine">Alterar rotina</button></section>`;}
function updateMeasurementCountdown(){
 const card=document.getElementById('measurementSchedule');if(!card)return;const next=upcomingMeasurement();card.hidden=!next;if(!next)return;
 const countdown=next.days===0?'Hoje é dia de medir':next.days===1?'Falta 1 dia':'Faltam '+next.days+' dias',date=measurementRoutineLabel()+' · '+MEASUREMENT_WEEKDAYS[next.weekday]+' · '+dateBR(next.date);
 const label=document.getElementById('measurementCountdown'),detail=document.getElementById('measurementScheduleDate');if(label.textContent!==countdown)label.textContent=countdown;if(detail.textContent!==date)detail.textContent=date;
}
function recentMeasurements(entries){
 const groups=new Map();for(const entry of entries.slice(0,5)){if(!groups.has(entry.date))groups.set(entry.date,[]);groups.get(entry.date).push(entry);}
 const count=entries.length+' '+(entries.length===1?'medição':'medições');
 return `<article class="card dashboard-recent"><div class="card-head"><h2>Histórico recente</h2><span class="recent-total">${count}</span></div>${entries.length?`<div class="recent-groups">${[...groups].map(([date,rows])=>`<section class="recent-day" aria-labelledby="recentDate-${date||'unknown'}"><h3 id="recentDate-${date||'unknown'}">${date?HISTORY_DATE_FORMAT.format(new Date(date+'T12:00:00Z')):'Data não informada'}</h3><div class="recent-list">${rows.map(e=>`<button type="button" class="recent-week" data-action="editMetric" data-id="${esc(e.id)}" aria-label="Editar ${esc(BODY_LABELS[e.metric])}, ${fmtMetric(e.metric,e.value)}, ${e.date?dateBR(e.date):'data não informada'}"><span><strong>${esc(BODY_LABELS[e.metric])}</strong></span><span>${fmtMetric(e.metric,e.value)} ${ico('chevron',15)}</span></button>`).join('')}</div></section>`).join('')}</div>`:'<p class="subtle-empty">As medições que você salvar aparecerão aqui.</p>'}<div class="recent-footer"><button type="button" class="text-action" data-action="go" data-view="trends">Ver evolução →</button></div></article>`;
}
function dashboard(){
 const active=allMetricEntries(),total=active.length,favs=state.preferences.favoriteMetrics;
 return `<div class="dashboard-home${total?' has-records':''}">`+heading('Seu progresso','Acompanhe suas medidas ao longo do tempo.',total?button('Registrar medida','plus','go','data-view="measure"','btn-primary'):'')+
 (total?'':`<section class="ux-hero"><div class="ux-hero-copy"><span class="ux-step">PRÓXIMA AÇÃO</span><h2>Registre sua primeira medida</h2><p>Escolha uma região, informe o valor e a data para começar.</p></div><div class="hero-action">${button('Registrar medida','plus','go','data-view="measure"','btn-primary')}</div></section>`)+
 measurementScheduleCard()+
 `<div class="overview-heading"><div><h2>Minhas medidas</h2><p>Último registro de cada região.</p></div><button type="button" class="text-action dashboard-customize" id="customizeDashboardButton" data-action="toggleDashboardCustomization" aria-controls="dashboardCustomization" aria-expanded="${ui.favoritesOpen}">${ico('edit',16)} Personalizar</button></div>`+
 favoriteSettings()+
 `<div class="metrics-custom-grid">${favs.length?favs.map(metricTile).join(''):'<p class="subtle-empty">Selecione pelo menos uma medida em Personalizar.</p>'}</div>`+
 `<div class="dashboard-secondary ${total?'has-records':''}">${recentMeasurements(active)}${total?'</div><details class="card dashboard-help"><summary>Como acompanhar suas medidas</summary>':'<article class="card"><h2>Como funciona</h2>'}<div class="onboarding-min"><p><strong>1.</strong> Registre uma medida e a data.</p><p><strong>2.</strong> Compare seu histórico na aba Evolução.</p><p><strong>3.</strong> Defina metas apenas se desejar.</p></div><button class="text-action" data-action="go" data-view="help">Ver instruções →</button>${total?'</details>':'</article></div>'}</div>`;
}

function numberField(name,label,val,unit='',min=0,max=999,step='.1',help=''){return `<div class="field"><label for="${name}">${label}${unit?` <span class="small-muted">(${unit})</span>`:''}</label><input class="input-highlight" id="${name}" name="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${val!==null&&val!==undefined?esc(val):''}" placeholder="Não informado" ${help?`aria-describedby="hint-${name}"`:``} />${help?`<small id="hint-${name}">${help}</small>`:''}</div>`}
function dateField(name,label,val){return `<div class="field"><label for="${name}">${label}</label><input class="input-highlight" id="${name}" name="${name}" type="date" value="${esc(val||'')}" /></div>`}
function textField(name,label,val,placeholder=''){return `<div class="field full-mobile"><label for="${name}">${label}</label><textarea class="input-highlight" id="${name}" name="${name}" placeholder="${esc(placeholder)}">${esc(val||'')}</textarea></div>`}
// Display weeks from 1; retain stored indices 0..52 for existing backups and logs.
function nutritionWeekLabel(week){return 'Semana '+(Number(week)+1)}
function nutritionWeekRange(week){const start=dateAdd(state.profile.startDate,Number(week)*7);return start?dateBR(start)+' a '+dateBR(dateAdd(start,6)):''}
function weekOption(selected){return Array.from({length:53},(_,w)=>`<option value="${w}" ${w===selected?'selected':''}>${nutritionWeekLabel(w)}${state.profile.startDate?' · '+dateBR(dateAdd(state.profile.startDate,w*7)):''}</option>`).join('')}
const GUIDE_REGIONS=[['bust','Busto'],['underbust','Abaixo do busto'],['shoulders','Ombros'],['neck','Pescoço'],['waist','Cintura'],['abdomen','Abdômen'],['hip','Quadril'],['arm','Braço'],['biceps','Bíceps'],['forearm','Antebraço'],['thigh','Coxa'],['calf','Panturrilha']];
const ANATOMY_IMAGES={"abdomen": "./silhuetta/abdomen.webp", "arm": "./silhuetta/arm.webp", "biceps": "./silhuetta/biceps.webp", "bust": "./silhuetta/bust.webp", "calf": "./silhuetta/calf.webp", "forearm": "./silhuetta/forearm.webp", "hip": "./silhuetta/hip.webp", "neck": "./silhuetta/neck.webp", "shoulders": "./silhuetta/shoulders.webp", "thigh": "./silhuetta/thigh.webp", "underbust": "./silhuetta/underbust.webp", "waist": "./silhuetta/waist.webp"};
const GUIDE_MEDIA={
 bust:{image:'bust',title:'Busto',position:'Maior circunferência do busto',steps:['A fita deve passar sobre a parte mais volumosa do busto.','Contorne o tronco mantendo a fita paralela ao chão, inclusive nas costas.','Mantenha braços relaxados; não comprima a pele.']},
 underbust:{image:'underbust',title:'Abaixo do busto',position:'Imediatamente abaixo das mamas',steps:['Coloque a fita rente à base do busto.','Mantenha a fita horizontal em toda a volta do tórax.','Respire naturalmente e anote sem apertar.']},
 shoulders:{image:'shoulders',title:'Ombros',position:'Largura ou circunferência dos ombros',steps:['Para o Silhuetta, use a circunferência em volta dos ombros e parte superior do tronco.','Mantenha os braços relaxados.','Repita a mesma técnica em todas as medições.']},
 neck:{image:'neck',title:'Pescoço',position:'Base do pescoço',steps:['Passe a fita em volta da base do pescoço.','Mantenha cabeça ereta e olhar à frente.','Não aperte nem incline a fita.']},
 waist:{image:'waist',title:'Cintura',position:'Ponto médio entre a última costela e o osso do quadril',steps:['Encontre o ponto médio entre a borda inferior da última costela e a crista ilíaca.','A fita deve contornar o tronco horizontalmente nesse nível.','Meça após uma expiração normal, sem contrair o abdômen.']},
 abdomen:{image:'abdomen',title:'Abdômen',position:'Circunferência na altura do umbigo',steps:['Para esta medida, use sempre o nível do umbigo.','Contorne o abdômen com a fita horizontal.','Não confunda com a cintura, que tem outro ponto de referência.']},
 hip:{image:'hip',title:'Quadril',position:'Maior circunferência dos glúteos',steps:['Posicione a fita na parte mais larga do quadril e glúteos.','Observe pelo espelho se ela está horizontal atrás do corpo.','Mantenha os pés próximos e o peso distribuído.']},
 arm:{image:'arm',title:'Braço relaxado',position:'Circunferência do braço relaxado',steps:['Deixe o braço solto, ao lado do tronco.','Use o ponto médio entre ombro e cotovelo.','Anote sempre o mesmo lado.']},
 biceps:{image:'biceps',title:'Bíceps contraído',position:'Maior circunferência com o bíceps flexionado',steps:['Flexione o braço para contrair o bíceps.','Envolva seu ponto mais largo com a fita.','Não comprima o músculo.']},
 forearm:{image:'forearm',title:'Antebraço',position:'Maior circunferência do antebraço',steps:['Mantenha a mão e o antebraço relaxados.','Envolva o ponto mais largo, geralmente próximo ao cotovelo.','Repita sempre no mesmo braço.']},
 thigh:{image:'thigh',title:'Coxa',position:'Circunferência em altura fixa da coxa',steps:['Escolha uma distância fixa abaixo da virilha e anote essa referência.','Passe a fita horizontalmente nesse ponto, sem apertar.','Meça sempre a mesma perna.']},
 calf:{image:'calf',title:'Panturrilha',position:'Maior circunferência da panturrilha',steps:['Fique em pé com peso igualmente distribuído.','Procure o ponto mais largo da panturrilha.','Passe a fita horizontalmente e repita no mesmo lado.']}
};
function guideFigure(metric){
 const detail=GUIDE_MEDIA[metric]||GUIDE_MEDIA.waist;
 return `<div class="guide-detail-new"><div class="anatomy-photo"><div class="anatomy-picture"><img src="${ANATOMY_IMAGES[detail.image]}" alt="Ilustração da medição de ${esc(detail.title)}: fita métrica rosa contornando a região indicada" loading="eager" decoding="async"/></div><span class="anatomy-tag">${esc(detail.position)}</span></div><div class="anatomy-copy"><h3>${esc(detail.title)}</h3><p class="anatomy-explainer">${esc(detail.position)}</p><ol class="anatomy-instructions">${detail.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><p class="guide-disclaimer">A fita rosa indica o local da circunferência. Mantenha-a nivelada e sem comprimir a pele. O desenho é orientativo; repita sempre o mesmo ponto nas medições.</p></div></div>`;
}
function anatomyGuide(){
 const selected=GUIDE_REGIONS.some(([k])=>k===ui.guideMetric)?ui.guideMetric:'waist';
 return `<details class="card anatomy-card anatomy-guide"><summary>Guia anatômico <span>Consultar onde e como medir</span></summary><div class="anatomy-guide-content"><p class="card-sub">Selecione uma região para consultar a ilustração e as instruções, sem sair desta página.</p><div class="anatomy-shell"><div class="guide-pick"><div class="guide-region-list">${GUIDE_REGIONS.map(([metric,label])=>`<button type="button" data-action="guideMetric" data-metric="${metric}" class="guide-region ${selected===metric?'selected':''}" aria-pressed="${selected===metric}"><span>${esc(label)}</span>${ico('chevron',13)}</button>`).join('')}</div><div class="guide-scroll-label">Deslize para ver outras regiões ↓</div></div><div class="guide-tip" role="region" aria-live="polite" aria-label="Como medir: ${esc(BODY_LABELS[selected])}">${guideFigure(selected)}</div></div></div></details>`;
}
function metricOptions(selected){const fav=state.preferences.quickMetrics;let options=METRIC_KEYS.map(metric=>`<option value="${metric}" ${selected===metric?'selected':''}>${esc(BODY_LABELS[metric])} (${metricUnit(metric)})</option>`).join('');return `<select name="quickMetric" id="quickMetric" required>${options}</select>`}
function quickLastMeasurementText(metric){const last=latestMetric(metric),label=BODY_LABELS[metric].toLocaleLowerCase('pt-BR');return last?'Último registro de '+label+': '+fmtMetric(metric,last.value)+(last.date?' em '+dateBR(last.date):' · data não informada')+'.':'Nenhuma medição de '+label+' registrada.';}
function updateQuickLastMeasurement(){const reference=document.getElementById('quickLastMeasurement'),metric=document.getElementById('quickMetric')?.value;if(reference&&METRIC_KEYS.includes(metric))reference.textContent=quickLastMeasurementText(metric);}
function measurement(){
 const entries=allMetricEntries(),inHistory=ui.measureSection==='history';
 const current=ui.editEntryId?state.metricEntries[ui.editEntryId]:null;
 const selected=current?.metric||ui.quickMetric;
 const val=current&&!current.deleted?current.value:'';
 const date=current&&!current.deleted?current.date:nowISO();
 const quick=`<form id="quickForm" class="quick-form"><div class="quick-form-title"><h2>${current?'Editar medição':'Registro rápido'}</h2><p>Uma região por registro.</p></div><div class="quick-fields"><div class="field"><label for="quickMetric">Parte do corpo</label>${metricOptions(selected)}</div>${dateField('quickDate','Data da medição',date)}${numberField('quickValue','Valor',val,metricUnit(selected),selected==='weight'?20:selected==='bodyFat'?0:10,selected==='bodyFat'?100:300,'.1').replace('id="quickValue"','id="quickValue" required aria-describedby="quickLastMeasurement"')}</div><p id="quickLastMeasurement" class="quick-last-measurement" aria-live="polite" aria-atomic="true">${esc(quickLastMeasurementText(selected))}</p><details class="help-extra"><summary>Observações desta medição (opcional)</summary>${textField('quickNote','Anotações',current?.note||'','Ex.: após o treino, horário, condições...')}</details><div class="quick-actions"><button type="submit" class="btn btn-primary">${ico('check',16)} ${current?'Salvar alteração':'Salvar medição'}</button>${current?`<button type="button" class="btn btn-plain" data-action="cancelEditMetric">Cancelar edição</button>`:''}</div></form>`;
 const batch=`<form id="batchForm" class="batch-form"><h2>Registrar várias medidas</h2><p>Registre as regiões medidas no mesmo dia.</p>${dateField('batchDate','Data dessas medidas',nowISO())}<div class="batch-metrics">${METRIC_KEYS.map(metric=>`<div class="field"><label for="batch_${metric}">${esc(BODY_LABELS[metric])} (${metricUnit(metric)})</label><input id="batch_${metric}" name="${metric}" type="number" inputmode="decimal" step="0.1" min="${metricRange(metric)[0]}" max="${metricRange(metric)[1]}" placeholder="—"/></div>`).join('')}</div><button type="submit" class="btn btn-primary">${ico('check',16)} Salvar medidas preenchidas</button></form>`;
 const links=`<div class="entry-mode"><button type="button" data-action="measureMode" data-mode="quick" class="${ui.measureMode==='quick'?'selected':''}" aria-pressed="${ui.measureMode==='quick'}">Registro rápido</button><button type="button" data-action="measureMode" data-mode="batch" class="${ui.measureMode==='batch'?'selected':''}" aria-pressed="${ui.measureMode==='batch'}">Várias medidas</button></div>`;
 return heading('Medidas','Registre e consulte suas medições.',button('Ver evolução','trends','go','data-view="trends"','btn-soft'))+
 `<div class="measurement-tabs" role="tablist" aria-label="Medidas"><button type="button" id="measureRegisterTab" role="tab" aria-selected="${!inHistory}" aria-controls="measureRegisterPanel" tabindex="${inHistory?-1:0}" data-action="measureSection" data-section="register">Registrar</button><button type="button" id="measureHistoryTab" role="tab" aria-selected="${inHistory}" aria-controls="measureHistoryPanel" tabindex="${inHistory?0:-1}" data-action="measureSection" data-section="history">Histórico <span class="measurement-count" aria-label="${entries.length} registros">${entries.length}</span></button></div>`+
 `<section id="measureRegisterPanel" class="measurement-panel" role="tabpanel" aria-labelledby="measureRegisterTab" ${inHistory?'hidden':''}><div class="measurement-layout has-anatomy"><div class="measure-main"><article class="card">${links}${ui.measureMode==='batch'?batch:quick}<button type="button" class="text-action measure-guide-link" data-action="openGuide">Consultar guia anatômico →</button></article></div><aside class="measure-aside"><details class="card measurement-date-help section-disclosure" id="measurementDateHelp"><summary><span class="disclosure-label">Sobre as datas</span><span class="disclosure-chevron" aria-hidden="true">${ico('chevron',16)}</span></summary><div class="disclosure-content"><p class="card-sub">Cada registro conserva sua data. Você pode medir a mesma região mais de uma vez no dia; o painel mostra o registro mais recente.</p><button class="text-action" data-action="go" data-view="help">Ver dicas de medição →</button></div></details></aside><div class="anatomy-full-width">${anatomyGuide()}</div></div></section>`+
 `<section id="measureHistoryPanel" class="measurement-panel" role="tabpanel" aria-labelledby="measureHistoryTab" ${inHistory?'':'hidden'}><article class="card history-full-width"><div class="card-head"><div><h2>Histórico de medidas</h2><p class="card-sub">Suas medições, organizadas por data.</p></div></div>${historyList(entries)}${legacyArchivedNotes()}</article></section>`;
}
function selectMeasureSection(section,fromHistory=false){
 const next=section==='history'?'history':'register';if(!fromHistory&&ui.measureSection!==next){appNavigation.remember();appNavigation.navigate({...captureNavigationScreen(),measureSection:next},{layer:appNavigation.layer,replace:appNavigation.layer==='editor'});return;}const changed=ui.measureSection!==next;ui.measureSection=next;
 for(const key of ['register','history']){const selected=key===next,suffix=key==='history'?'History':'Register',tab=document.getElementById('measure'+suffix+'Tab'),panel=document.getElementById('measure'+suffix+'Panel');if(tab){tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}if(panel){panel.hidden=!selected;if(selected&&changed)enterContent(panel);}}
}
function saveQuick(form){
 if(!form.reportValidity())return;const d=inputObj(form),id=ui.editEntryId;let savedId;
 try{savedId=saveMetricEntry(d.quickMetric,d.quickValue,d.quickDate,id,d.quickNote)}catch(e){toast(e.message);return}
 const entry=state.metricEntries[savedId];ui.editEntryId=null;rememberQuickMetric(d.quickMetric);persist();
 toast(storageOK?(id?'Registro atualizado':'Medição salva')+' neste aparelho: '+BODY_LABELS[entry.metric]+' · '+fmtMetric(entry.metric,entry.value)+' · '+dateBR(entry.date)+'.':'Não foi possível salvar neste aparelho. Exporte um backup JSON antes de fechar.',5000);if(appNavigation.layer==='editor'){appNavigation.close({skipGuard:true});return;}render({preserveDrafts:true,excludeForm:'quickForm'});
}
function saveBatch(form){
 if(!form.reportValidity())return;const data=inputObj(form),inputs=METRIC_KEYS.filter(k=>data[k]!==''&&data[k]!==undefined);
 if(!inputs.length){toast('Preencha pelo menos uma medida.');return}
 // Validate all before saving any, to avoid partial writes.
 try{if(!isDate(data.batchDate))throw Error('Informe uma data válida');for(const key of inputs){const range=metricRange(key);if(safeNum(data[key],...range)===null)throw Error('Valor inválido em '+BODY_LABELS[key])}}
 catch(e){toast(e.message);return}
 for(const key of inputs)saveMetricEntry(key,data[key],data.batchDate);
 persist();toast(inputs.length+' medida(s) registradas.');if(appNavigation.layer==='editor'){appNavigation.close({skipGuard:true});return;}render({preserveDrafts:true,excludeForm:'batchForm'});
}

function historyChart(metricSeries,unit='cm',width=740,selectedId=''){
 metricSeries=metricSeries.map((series,index)=>({...series,color:index===0?'var(--accent)':'var(--accent-end)'}));
 const series=metricSeries.map(s=>({...s,points:allMetricEntries(s.metric).filter(e=>e.date).reverse().map(e=>({id:e.id,metric:e.metric,date:e.date,time:Date.parse(e.date+'T00:00:00Z'),value:e.value}))}));
 const data=series.flatMap(s=>s.points);if(!data.length)return `<div class="empty-state">${ico('chart',26)}<strong>Sem dados para o gráfico</strong><span>Registre uma medida com sua data para acompanhar a evolução.</span></div>`;
 const selected=data.find(p=>p.id===selectedId)||data.reduce((a,b)=>a.time>b.time?a:b);
 const W=Math.max(220,Math.round(width)),H=W<450?240:278,L=52,R=24,T=23,B=43;let low=Math.min(...data.map(x=>x.value)),high=Math.max(...data.map(x=>x.value));const yPad=Math.max(1,(high-low)*.2);low-=yPad;high+=yPad;
 let minX=Math.min(...data.map(x=>x.time)),maxX=Math.max(...data.map(x=>x.time));if(minX===maxX){minX-=3*864e5;maxX+=3*864e5}
 const sx=t=>L+(W-L-R)*(t-minX)/(maxX-minX),sy=v=>T+(H-T-B)*(high-v)/(high-low);
 let out=`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Evolução: ${series.map(s=>s.label).join(' e ')}">`;
 for(let i=0;i<5;i++){const y=T+(H-T-B)*i/4;out+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="#eee6ef"/><text x="${L-9}" y="${y+4}" text-anchor="end" font-size="12" fill="#756b76">${nfmt(high-(high-low)*i/4,1)}</text>`}
 const dateTicks=W<420?3:4;for(let i=0;i<dateTicks;i++){const t=minX+(maxX-minX)*i/(dateTicks-1);out+=`<text x="${sx(t)}" y="${H-10}" text-anchor="middle" font-size="12" fill="#756b76">${dateBR(new Date(t).toISOString().slice(0,10)).slice(0,5)}</text>`}
 for(const ser of series){const points=ser.points.sort((a,b)=>a.time-b.time);if(points.length>1)out+=`<path d="${points.map((p,i)=>(i?'L':'M')+sx(p.time).toFixed(1)+' '+sy(p.value).toFixed(1)).join(' ')}" fill="none" stroke="${ser.color}" stroke-width="3" stroke-linecap="round"/>`;
  for(const p of points)out+=`<g class="chart-point" role="button" tabindex="0" data-action="inspectChartPoint" data-id="${esc(p.id)}" aria-label="${esc(ser.label)}: ${fmtMetric(ser.metric,p.value)} em ${dateBR(p.date)}" aria-pressed="${p.id===selected.id}" style="color:${ser.color}"><title>${esc(ser.label)}: ${fmtMetric(ser.metric,p.value)} — ${dateBR(p.date)}</title><circle class="chart-hit" cx="${sx(p.time)}" cy="${sy(p.value)}" r="14" fill="transparent"/><circle class="chart-dot" cx="${sx(p.time)}" cy="${sy(p.value)}" r="4.5" fill="#fff" stroke="${ser.color}" stroke-width="2.7" pointer-events="none"/></g>`;
 }
 out+='</svg>';return `<div class="chart-wrap" data-selected-entry="${esc(selected.id)}" data-history-chart="${esc(JSON.stringify({series:metricSeries,unit}))}">${out}<div class="chart-legend">${series.map(s=>`<span class="legend-item"><i class="legend-dot" style="background:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div><p class="chart-readout" role="status" aria-live="polite">${esc(BODY_LABELS[selected.metric])} · ${fmtMetric(selected.metric,selected.value)} · ${dateBR(selected.date)}</p><p class="chart-hint">Toque em um ponto para consultar o valor e a data completos.</p></div>`;
}

function inspectHistoryPoint(point){
 const wrap=point.closest('[data-history-chart]'),entry=state.metricEntries[point.dataset.id];if(!wrap||!entry||entry.deleted)return;
 wrap.dataset.selectedEntry=point.dataset.id;
 wrap.querySelectorAll('.chart-point').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===point.dataset.id)));
 wrap.querySelector('.chart-readout').textContent=BODY_LABELS[entry.metric]+' · '+fmtMetric(entry.metric,entry.value)+' · '+dateBR(entry.date);
}
document.addEventListener('keydown',e=>{const point=e.target.closest?.('.chart-point');if(point&&(e.key==='Enter'||e.key===' ')){e.preventDefault();inspectHistoryPoint(point)}});
let chartResizeObserver=null;
function fitHistoryCharts(){
 if(chartResizeObserver){chartResizeObserver.disconnect();chartResizeObserver=null;}
 const wraps=[...document.querySelectorAll('#main [data-history-chart]')];
 const draw=wrap=>{
  const width=Math.round(wrap.clientWidth);if(!width||Number(wrap.dataset.chartWidth)===width)return;
  const config=JSON.parse(wrap.dataset.historyChart),holder=document.createElement('template');
  holder.innerHTML=historyChart(config.series,config.unit,width,wrap.dataset.selectedEntry||'');
  wrap.innerHTML=holder.content.firstElementChild.innerHTML;wrap.dataset.chartWidth=String(width);
 };
 wraps.forEach(draw);
 if(typeof ResizeObserver!=='undefined'&&wraps.length){chartResizeObserver=new ResizeObserver(entries=>withMetricSnapshot(()=>entries.forEach(entry=>draw(entry.target))));wraps.forEach(wrap=>chartResizeObserver.observe(wrap));}
}
function goalSettings(){const p=state.profile,fields=[['goalWeight','Peso','weight','kg'],['goalWaist','Cintura','waist','cm'],['goalHip','Quadril','hip','cm']];
 const results=fields.filter(([k])=>Number.isFinite(p[k])).map(([k,label,metric,unit])=>{const current=latestMetric(metric),diff=current?current.value-p[k]:null;return `<div class="goal-result"><strong>${label}</strong><span>Referência desejada: ${nfmt(p[k],1)} ${unit}</span><span>${current?'Última medida: '+nfmt(current.value,1)+' '+unit+' ('+dateBR(current.date)+')':'Aguardando medida real'}</span>${diff!==null?`<span>Diferença atual: ${diff>0?'+':''}${nfmt(diff,1)} ${unit}</span>`:''}</div>`}).join('');
 return `<article class="card" style="margin-top:18px"><h2>Metas corporais <span class="small-muted">opcional</span></h2><p class="card-sub">Compare suas medidas reais com referências que você definir, sem alterar o histórico.</p>${results?`<div class="goal-results">${results}</div>`:'<p class="subtle-empty">Nenhuma meta definida. Você pode acompanhar sua evolução normalmente.</p>'}<details class="inline-goal-form" id="goalSettingsPanel" data-history-layer="goals"><summary>Definir ou editar metas</summary><form id="goalForm"><div class="form-grid">${numberField('goalWeight','Peso desejado',p.goalWeight,'kg',20,300)}${numberField('goalWaist','Cintura desejada',p.goalWaist,'cm',10,300)}${numberField('goalHip','Quadril desejado',p.goalHip,'cm',10,300)}</div>${button('Salvar metas corporais','check','saveGoals','','btn-primary')}</form></details></article>`;
}
function trends(){const entries=allMetricEntries(),chosen=METRIC_KEYS.includes(ui.chartMetric)?ui.chartMetric:'weight';
 if(!entries.length)return heading('Evolução','Veja sua mudança corporal ao longo do tempo.')+`<div class="trends-intro"><div class="empty-symbol">${ico('chart',28)}</div><h2>Seu histórico começa com a primeira medida</h2><p>Não existe um prazo mínimo: cada medida fica salva na data em que foi feita.</p>${button('Registrar medida','plus','go','data-view="measure"','btn-primary')}</div>`+goalSettings();
 return heading('Evolução','Compare qualquer parte do corpo por data, mesmo com várias medições na mesma semana.',button('Registrar','plus','go','data-view="measure"'))+
 `<div class="trends-grid"><article class="card chart-card"><div class="card-head"><div><h2>Peso</h2><p class="card-sub">Pesagens reais, não o peso de referência.</p></div></div>${historyChart([{label:'Peso',metric:'weight',color:'#C77AA5'}],'kg')}</article><article class="card chart-card"><div class="card-head"><div><h2>Cintura e quadril</h2><p class="card-sub">Datas próprias, sem interpolar medidas ausentes.</p></div></div>${historyChart([{label:'Cintura',metric:'waist',color:'#C77AA5'},{label:'Quadril',metric:'hip',color:'#8C75C5'}],'cm')}</article></div>`+
 `<article class="card" style="margin-top:18px"><div class="card-head"><div><h2>Explorar outras medidas</h2><p class="card-sub">Escolha qualquer região para visualizar todas as suas medições.</p></div><select id="chartMetric" class="body-choice" aria-label="Medida a analisar">${METRIC_KEYS.map(key=>`<option value="${key}" ${chosen===key?'selected':''}>${esc(BODY_LABELS[key])}</option>`).join('')}</select></div>${historyChart([{label:BODY_LABELS[chosen],metric:chosen,color:'#9670BB'}],metricUnit(chosen))}</article>`+
 `<article class="card" style="margin-top:18px"><div class="card-head"><div><h2>Todos os registros</h2><p class="card-sub">Cada medida tem sua data. Toque para editar ou excluir.</p></div>${button('Exportar CSV','download','exportCSV','','btn-plain')}</div>${historyList()}</article>`+goalSettings();
}
function legacyArchivedNotes(){const rows=Object.entries(state.measurements||{}).filter(([,r])=>r&&(String(r.notes||'').trim()||Number.isFinite(r.workouts)));if(!rows.length)return '';return `<details class="favorite-settings" style="margin-top:15px"><summary>Notas e treinos de registros antigos (${rows.length})</summary><p class="help-mini">Preservados das versões anteriores. Seus valores corporais já foram migrados para o histórico independente.</p>${rows.map(([week,r])=>`<p class="help-mini"><strong>Semana ${esc(week)}:</strong> ${esc(r.notes||'Sem observação')}${Number.isFinite(r.workouts)?' · '+nfmt(r.workouts,0)+' treinos':''}</p>`).join('')}</details>`;}
function historyList(allEntries=allMetricEntries()){
 const entries=ui.historyFilter==='all'?allEntries:allEntries.filter(e=>e.metric===ui.historyFilter),pages=Math.max(1,Math.ceil(entries.length/HISTORY_PAGE_SIZE));
 ui.historyPage=Math.min(Math.max(0,ui.historyPage),pages-1);
 const start=ui.historyPage*HISTORY_PAGE_SIZE,shown=entries.slice(start,start+HISTORY_PAGE_SIZE),groups=new Map();
 for(const entry of shown){if(!groups.has(entry.date))groups.set(entry.date,[]);groups.get(entry.date).push(entry);}
 const row=e=>`<div class="history-item"><div><strong>${esc(BODY_LABELS[e.metric])} · ${fmtMetric(e.metric,e.value)}</strong>${e.origin==='legacy'?'<small>Importada de versão anterior</small>':''}${e.note?`<details class="history-note" id="historyNote-${esc(e.id)}"><summary>${ico('chevron',14)} Observação</summary><p>${esc(e.note)}</p></details>`:''}</div><div class="history-actions"><button type="button" class="btn btn-plain btn-sm" data-action="editMetric" data-id="${esc(e.id)}" aria-label="Editar ${esc(BODY_LABELS[e.metric])} de ${e.date?dateBR(e.date):'data não informada'}">Editar</button><button type="button" class="btn btn-danger btn-sm" data-action="deleteMetric" data-id="${esc(e.id)}" aria-label="Excluir ${esc(BODY_LABELS[e.metric])} de ${e.date?dateBR(e.date):'data não informada'}">Excluir</button></div></div>`;
 return `<div id="historyBrowser"><div class="history-controls"><div class="history-region"><label for="historyFilter">Filtrar por região</label><select class="suite-list-control" id="historyFilter"><option value="all" ${ui.historyFilter==='all'?'selected':''}>Todas as regiões</option>${METRIC_KEYS.map(key=>`<option value="${key}" ${ui.historyFilter===key?'selected':''}>${esc(BODY_LABELS[key])}</option>`).join('')}</select></div><div class="history-filter-status"><p class="history-summary" id="historySummary" tabindex="-1" role="status">${entries.length?`${start+1}–${start+shown.length} de ${entries.length} registros`:'Nenhum registro'}</p>${ui.historyFilter!=='all'?'<button type="button" class="btn btn-plain btn-sm suite-list-reset" data-action="clearHistoryFilter">Limpar filtro</button>':''}</div></div><div class="history-groups">${shown.length?[...groups].map(([date,rows])=>`<section class="history-date-group" aria-labelledby="historyDate-${date||'unknown'}"><div class="history-date-heading"><h3 id="historyDate-${date||'unknown'}">${date?HISTORY_DATE_FORMAT.format(new Date(date+'T12:00:00Z')):'Data não informada'}</h3></div><div class="history-list">${rows.map(row).join('')}</div></section>`).join(''):`<p class="subtle-empty">${ui.historyFilter==='all'?'Suas medições aparecerão aqui depois de salvas.':'Nenhum registro nesta região.'}</p>`}</div>${pages>1?`<nav class="history-pagination" aria-label="Páginas do histórico"><button type="button" class="btn btn-plain" data-action="historyPage" data-direction="-1" ${ui.historyPage===0?'disabled':''}>← Anterior</button><span>Página ${ui.historyPage+1} de ${pages}</span><button type="button" class="btn btn-plain" data-action="historyPage" data-direction="1" ${ui.historyPage===pages-1?'disabled':''}>Próxima →</button></nav>`:''}</div>`;
}

function macroTargetField(name,label,val,unit,min,max){return numberField(name,label,val,unit,min,max,'1').replace(`for="${name}"`,`for="target_${name}"`).replace(`id="${name}"`,`id="target_${name}"`)}
function macroValues(){const p=state.macros,ready=[p.protein,p.carbs,p.fat].every(Number.isFinite);return {protein:p.protein,carbs:p.carbs,fat:p.fat,calculated:ready?p.protein*4+p.carbs*4+p.fat*9:null}}
function nutrition(){const m=macroValues(),w=ui.nutWeek,r=state.nutritionLogs[String(w)]||{},logs=Object.entries(state.nutritionLogs).filter(([,x])=>Object.values(x).some(y=>y!==null&&y!==''&&y!==undefined)).sort((a,b)=>Number(b[0])-Number(a[0])).slice(0,8),hasTargets=Number.isFinite(m.calculated),hasExtra=['protein','carbs','fat','notes'].some(k=>r[k]!==null&&r[k]!==undefined&&r[k]!=='');
 const p=Number.isFinite(m.protein)?m.protein*4:0,c=Number.isFinite(m.carbs)?m.carbs*4:0,f=Number.isFinite(m.fat)?m.fat*9:0,total=m.calculated||1,pp=p/total*100,cc=c/total*100;
 return heading('Nutrição e treino','Um registro opcional para acompanhar alimentação, atividade e recuperação.')+
 `<div class="measurement-layout"><article class="card measurement-card"><div class="measurement-intro"><div><h2>Check-in · ${nutritionWeekLabel(w)}</h2><p>Registre somente as informações que você acompanhou.</p></div><span class="subtle-chip">Períodos de 7 dias</span></div><div class="week-chooser" aria-label="Escolher semana do diário"><button class="btn btn-plain week-arrow" data-action="prevNutWeek" aria-label="Semana anterior">←</button><select class="week-select" id="nutWeekPicker" aria-label="Semana do diário alimentar">${weekOption(w)}</select><button class="btn btn-plain week-arrow" data-action="nextNutWeek" aria-label="Próxima semana">→</button></div><div class="week-context">${state.profile.startDate?`<p><strong>${nutritionWeekRange(w)}</strong></p><p>As semanas são contadas a partir do início do projeto, em ${dateBR(state.profile.startDate)}.</p>`:`<p><strong>Esta semana ainda não tem datas definidas.</strong></p><p>A contagem começa na semana 1. Defina o início do projeto para associar cada semana ao calendário. Você pode registrar os dados mesmo sem essa data.</p><button type="button" class="text-action" data-action="go" data-view="settings" data-settings-category="project">Definir data de início →</button>`}</div><form id="nutritionForm"><h3 class="form-block-title">Seu resumo da semana</h3><p class="form-block-desc">Calorias são médias por dia. Atividade física é o total da semana.</p><div class="form-grid measure-primary">${numberField('calories','Calorias consumidas (média)',r.calories,'kcal/dia',0,9000,'1')}${numberField('workouts','Treinos realizados',r.workouts,'sessões',0,14,'1')}${numberField('cardio','Cardio da semana',r.cardio,'minutos',0,2500,'1')}${numberField('sleep','Sono (média)',r.sleep,'horas/noite',0,24)}</div>
 <details class="detail-panel" ${hasExtra?'open':''}><summary>${ico('plus',17)} Macronutrientes e anotações <span>opcional</span></summary><div class="form-grid measure-extras">${numberField('protein','Proteína média',r.protein,'g/dia',0,500)}${numberField('carbs','Carboidratos médios',r.carbs,'g/dia',0,900)}${numberField('fat','Gorduras médias',r.fat,'g/dia',0,400)}</div>${textField('notes','Observações',r.notes,'Como foi sua alimentação, disposição ou recuperação?')}</details><div class="form-actions measurement-actions"><div class="toolbar-flex">${button('Salvar semana','check','saveNutrition','','btn-primary')}</div><span class="small-muted">Pode deixar campos em branco. Os dados não preenchidos não serão estimados.</span></div></form></article>
 <aside class="measure-aside"><div class="card nutrition-reference"><div class="card-head"><div><h2>Metas de referência</h2><p class="card-sub">Configure aqui suas metas opcionais, separadas do consumo registrado.</p></div></div>${hasTargets?`<div class="nutrition-total"><strong>${nfmt(m.calculated,0)} kcal/dia</strong><small>Energia calculada a partir dos macronutrientes</small></div><div class="nutrition-targets"><div>Proteínas <strong>${nfmt(m.protein,0)} g</strong></div><div>Carboidratos <strong>${nfmt(m.carbs,0)} g</strong></div><div>Gorduras <strong>${nfmt(m.fat,0)} g</strong></div></div>`:`<p class="subtle-empty">Você ainda não configurou metas alimentares. Isso é opcional e não impede os registros.</p>`}<details class="inline-macro-form" id="macroSettingsPanel" data-history-layer="macros"><summary>${hasTargets?'Editar metas alimentares':'Adicionar metas alimentares'} (opcional)</summary><p class="help-mini">Estes valores são referências e não registram seu consumo.</p><form id="macroForm"><div class="form-grid">${macroTargetField('protein','Proteínas',m.protein,'g/dia',0,400)}${macroTargetField('carbs','Carboidratos',m.carbs,'g/dia',0,800)}${macroTargetField('fat','Gorduras',m.fat,'g/dia',0,300)}</div>${button('Salvar metas','check','saveMacroTargets','','btn-primary')}</form></details></div><div class="card measure-history"><div class="card-head"><h2>Semanas salvas</h2><span class="subtle-chip">${logs.length}</span></div>${logs.length?`<div class="recent-list">${logs.map(([week,item])=>`<button class="recent-week" data-action="editNutWeek" data-week="${week}"><span><strong>${nutritionWeekLabel(week)}</strong><small>${state.profile.startDate?nutritionWeekRange(week):'Datas ainda não definidas'}</small><small>${item.calories!=null?nfmt(item.calories,0)+' kcal/dia':'Sem calorias informadas'}</small></span><span>Editar ${ico('chevron',15)}</span></button>`).join('')}</div>`:'<p class="subtle-empty">Seu primeiro check-in aparecerá aqui depois de salvar.</p>'}</div></aside></div>`;
}
const expandedSettings=new Set();
function settings(){const p=state.profile,hasDate=!!p.startDate,weekday=state.preferences.measurementWeekday;
 return heading('Configurações','Aparência, rotina e preferências do aplicativo.')+
  `<div class="settings-stack suite-settings">${installPanel.html()}<section class="card settings-section routine-settings" data-suite-group="routine" data-suite-glyph="preferences"><div class="card-head"><div><h2>Rotina de medições</h2><p id="measurementScheduleHelp">Escolha a frequência para acompanhar a próxima medição na tela inicial. O diário de nutrição usa períodos de 7 dias.</p></div></div><form id="measurementScheduleForm"><div class="field"><label for="measurementFrequency">Frequência das medições</label><select id="measurementFrequency" name="measurementFrequency">${Object.entries(MEASUREMENT_FREQUENCIES).map(([value,label])=>`<option value="${value}" ${state.preferences.measurementFrequency===value?'selected':''}>${label}</option>`).join('')}</select></div><div class="field"><label for="measurementWeekday">Dia das medições</label><select id="measurementWeekday" name="measurementWeekday" aria-describedby="measurementScheduleHelp"><option value="" ${weekday===null?'selected':''}>Não definido</option>${[1,2,3,4,5,6,0].map(day=>`<option value="${day}" ${weekday===day?'selected':''}>${MEASUREMENT_WEEKDAYS[day]}</option>`).join('')}</select></div><div class="field"><label for="measurementAnchor">Primeira data da rotina</label><input class="input-highlight" type="date" id="measurementAnchor" name="measurementAnchor" value="${state.preferences.measurementAnchor||nowISO()}" /><small>Quinzenal: a cada ${FORTNIGHT_DAYS} dias. Mensal: no mesmo dia do mês, usando o último dia nos meses mais curtos.</small></div><div class="settings-summary"><span class="small-muted">${upcomingMeasurement()?measurementRoutineLabel()+' · próxima data: '+dateBR(upcomingMeasurement().date):'Nenhuma rotina definida.'}</span><button type="submit" class="btn btn-primary">${ico('check',16)} Salvar rotina</button></div></form>${measurementCalendarSection()}</section><section class="card settings-section" data-suite-group="project" data-suite-glyph="preferences"><div class="card-head"><div><h2>Data de início do projeto</h2><p>Opcional. Use apenas se quiser organizar o diário de Nutrição por semanas. As medições corporais têm datas independentes.</p></div></div>
 <form id="settingsForm">${dateField('startDate','Início do projeto',p.startDate)}<div class="settings-summary"><span class="small-muted">${hasDate?'Início atual: '+dateBR(p.startDate):'Nenhuma data definida. Você já pode registrar medidas.'}</span>${button('Salvar data','check','saveSettings','','btn-primary')}</div></form></section>
 <section class="card settings-section" data-suite-group="tracking" data-suite-glyph="preferences"><h2>Preferências de acompanhamento</h2><div class="settings-links"><button type="button" class="btn btn-plain" data-action="retomar-appearance">Aparência do Retomar</button><button type="button" class="btn btn-plain" data-action="go" data-view="help">Como usar</button>${button('Metas de nutrição','nutrition','go','data-view="nutrition"','btn-plain')}${button('Metas corporais','trends','go','data-view="trends"','btn-plain')}</div></section><section class="card settings-section" data-suite-group="sync"><h2>Dados e sincronização</h2>${RetomarSuite.settingsSyncSummary()}<div class="settings-links"><button type="button" class="btn btn-plain" data-action="openSync">Gerenciar conexão</button></div><h3 class="suite-backup-heading">Cópia de segurança neste aparelho</h3><div class="suite-backup-actions">${button('Baixar backup','download','exportJSON','','btn-plain')}${button('Restaurar backup','upload','import','','btn-plain')}</div><details class="help-extra"><summary>Onde meus dados ficam?</summary><p class="small-muted">Os dados são salvos neste aparelho. A conexão com o GitHub mantém uma cópia criptografada. O backup JSON contém dados pessoais legíveis; guarde-o em local privado.</p></details><details class="help-extra"><summary>Mais opções de exportação</summary><div class="suite-backup-actions">${button('Medições CSV','download','exportCSV','','btn-plain')}${button('Nutrição CSV','download','exportNutCSV','','btn-plain')}</div></details><details class="help-extra"><summary>Sobre os dados do perfil antigo</summary><p class="small-muted">Idade, altura, peso de referência e demais informações anteriores continuam preservados nos dados salvos e nos backups, mas não são exigidos para registrar medidas.</p></details></section><section class="card settings-section" data-suite-group="help"><h2>Ajuda</h2><div class="settings-links">${button('Como usar','help','go','data-view="help"','btn-plain')}</div></section></div><footer class="app-version suite-version" aria-label="Versão do aplicativo">Silhuetta · Versão <span data-app-version>${APP_VERSION}</span></footer>`;
}
/* Sincronização de duas vias, por campo, preservando dados existentes e backups legados. */
const GIST_ID_KEY='silhueta.gist.id.v1',TOKEN_KEY='silhueta.github.token.v2',GIST_FILENAME='silhueta.enc.json',SYNC_CONFIRM_KEY='silhueta.ui.lastSyncConfirmation';
const cloudKey=RetomarSuite.createRecoveryKey('silhueta');
let gistConnectionEpoch=0,gistBusy=false,gistSessionToken='',syncVerifiedAt=0,syncStateKind='',syncDebounce=null,lastRemotePoll=0,lastVerifiedGist='',syncPending=false;
let lastSyncConfirmation=readLastSyncConfirmation();
function localRead(k){try{return localStorage.getItem(k)||''}catch(e){return ''}}
function localWrite(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function localRemove(k){try{localStorage.removeItem(k)}catch(e){}}
function readLastSyncConfirmation(){try{const value=JSON.parse(localRead(SYNC_CONFIRM_KEY)||'null');return value&&typeof value.gistId==='string'&&value.gistId.length>0&&typeof value.at==='string'&&Number.isFinite(Date.parse(value.at))?{gistId:value.gistId,at:value.at}:null;}catch(e){return null;}}
function updateLastSyncConfirmation(){
 const el=document.getElementById('syncLastConfirmed');if(!el)return;
 const valid=lastSyncConfirmation&&lastSyncConfirmation.gistId===savedGistId();el.hidden=!valid;
 if(valid){const date=new Date(lastSyncConfirmation.at);el.textContent='Última sincronização confirmada neste aparelho: '+date.toLocaleDateString('pt-BR')+' às '+date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.';}else el.textContent='';
 for(const date of document.querySelectorAll('[data-suite-sync-date]'))date.textContent=valid?el.textContent:'Nenhuma sincronização confirmada neste aparelho.';
}
function recordLastSyncConfirmation(gistId,at){lastSyncConfirmation={gistId,at};localWrite(SYNC_CONFIRM_KEY,JSON.stringify(lastSyncConfirmation));updateLastSyncConfirmation();}
function clearLastSyncConfirmation(){lastSyncConfirmation=null;localRemove(SYNC_CONFIRM_KEY);updateLastSyncConfirmation();}
function savedGistId(){return localRead(GIST_ID_KEY)}
function rememberGistId(id){localWrite(GIST_ID_KEY,id);updateLastSyncConfirmation();}
function updateSyncTrigger(kind='',text=''){
 const el=document.querySelector('.sync-trigger');if(!el)return;
 const visible=!storageOK?'error':({ok:'confirmed',dirty:'pending',progress:'syncing',error:'error',ready:'pending'})[kind]||'local';
 const detail=!storageOK?'Não foi possível salvar neste aparelho. Exporte um backup antes de fechar.':text||(visible==='local'?'Conecte para usar os mesmos dados nos seus aparelhos.':'Aguardando conferência.');
    var label = ({local:'Não conectado',pending:'Envio pendente',syncing:'Sincronizando',confirmed:'Sincronizado',error:'Sincronização não confirmada'})[visible];
    el.dataset.syncState=visible;
    el.setAttribute('aria-busy',String(visible==='syncing'));
    el.setAttribute('aria-label',label+'. '+detail+' Abrir sincronização.');
}
function setSyncState(text,kind=''){syncStateKind=kind;const el=document.getElementById('syncState');if(el){el.className='sync-state'+(kind?' sync-'+kind:'');const label=el.querySelector('span');if(label)label.textContent=text}updateSyncTrigger(kind,text)}
function gistStatus(message,error=false){const el=document.getElementById('gistStatus');if(el){el.textContent=message;el.classList.toggle('sync-error',error)}if(error)toast('Confira o status da sincronização.')}
function normalizeStateData(data){data=migrateMetricHistory(stripLegacyDemo(data));return {...DEFAULT(),...data,meta:{...DEFAULT().meta,...(data.meta||{})},profile:{...DEFAULT().profile,...data.profile},macros:{...DEFAULT().macros,...data.macros},preferences:cleanPreferences(data.preferences||DEFAULT().preferences),measurements:data.measurements||{},metricEntries:data.metricEntries||{},nutritionLogs:data.nutritionLogs||{}}}
function flattenSyncFields(data){const o={};for(const section of ['profile','macros','measurements','nutritionLogs','preferences','metricEntries']){for(const [key,value] of Object.entries(data[section]||{})){if(section==='profile'||section==='macros'||section==='preferences'||section==='metricEntries')o[section+'.'+key]=value;else if(value&&typeof value==='object')for(const [field,item] of Object.entries(value))o[section+'.'+key+'.'+field]=item;}}return o}
function bootstrapClocks(d){d.meta={...DEFAULT().meta,...(d.meta||{})};d.meta.clock=d.meta.clock&&typeof d.meta.clock==='object'?d.meta.clock:{};const base=flattenSyncFields(DEFAULT()),fields=flattenSyncFields(d);const t=Date.parse(d.meta.updatedAt)||1;for(const [key,value] of Object.entries(fields)){if(!d.meta.clock[key]&&JSON.stringify(value)!==JSON.stringify(base[key]))d.meta.clock[key]=t;}return d}
// Each measurement has independent content, note and lifecycle revisions.
// The old whole-record clock remains an interoperable fallback for existing backups.
const METRIC_SYNC_GROUPS={measurement:['metric','value','date'],note:['note'],lifecycle:['deleted'],origin:['origin']};
function metricStable(v){return v===undefined?'undefined':Array.isArray(v)?'['+v.map(metricStable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+metricStable(v[k])).join(',')+'}':JSON.stringify(v)}
function metricGroupValue(entry,group){return METRIC_SYNC_GROUPS[group].map(k=>k==='deleted'?entry?.deleted===true:entry?.[k]);}
function metricFieldClocks(d,id,clock){
 const m=d.meta?.metricFieldClock?.[id],valid=m&&m.revision===clock&&Object.keys(METRIC_SYNC_GROUPS).every(g=>Number.isSafeInteger(m.fields?.[g])&&m.fields[g]>=0&&m.fields[g]<=clock);
 return Object.fromEntries(Object.keys(METRIC_SYNC_GROUPS).map(g=>[g,valid?m.fields[g]:clock]));
}
function storeMetricClocks(d,id,clock,fields){
 if(!d.meta.metricFieldClock||typeof d.meta.metricFieldClock!=='object'||Array.isArray(d.meta.metricFieldClock))d.meta.metricFieldClock={};
 if(!fields||Object.values(fields).every(v=>v===clock))delete d.meta.metricFieldClock[id];
 else Object.defineProperty(d.meta.metricFieldClock,id,{value:{revision:clock,fields},enumerable:true,configurable:true,writable:true});
}
function mergeMetricRecord(local,remote,id,lt,rt){
 const a=local.metricEntries[id],b=remote.metricEntries[id];
 const choose=(x,y,lc,rc)=>lc>rc?x:lc<rc?y:metricStable(x)>=metricStable(y)?x:y;
 if(!a||!b){const row=lt===rt?(a||b):choose(a,b,lt,rt);return {row,fields:row?metricFieldClocks(row===a?local:remote,id,Math.max(lt,rt)):null};}
 const ac=metricFieldClocks(local,id,lt),bc=metricFieldClocks(remote,id,rt),row={...choose(a,b,lt,rt)},fields={};
 for(const group of Object.keys(METRIC_SYNC_GROUPS)){
  const av=metricGroupValue(a,group),bv=metricGroupValue(b,group),k=METRIC_SYNC_GROUPS[group];
  const v=choose(av,bv,ac[group],bc[group]);fields[group]=Math.max(ac[group],bc[group]);
  k.forEach((name,i)=>{if(v[i]===undefined)delete row[name];else if(name==='deleted'&&!v[i]){if(a.deleted===false||b.deleted===false)row.deleted=false;else delete row.deleted;}else row[name]=v[i];});
 }
 const date=choose(a.updatedAt,b.updatedAt,0,0);if(date!==undefined)row.updatedAt=date;
 return {row,fields};
}
function syncClockDiff(before,after,clockFloor={}){
 bootstrapClocks(before);bootstrapClocks(after);const a=flattenSyncFields(before),b=flattenSyncFields(after),now=Date.now();
 for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
  if(metricStable(a[key])===metricStable(b[key]))continue;
  const lc=Number(before.meta?.clock?.[key])||0,rc=Number(after.meta.clock[key])||0,next=Math.max(now,Math.max(lc,rc)+1,Number(clockFloor[key])||0);
  after.meta.clock[key]=next;
  if(key.startsWith('metricEntries.')){
   const id=key.slice('metricEntries.'.length),prior=metricFieldClocks(before,id,lc);
   const fields=Object.fromEntries(Object.keys(METRIC_SYNC_GROUPS).map(g=>[g,!a[key]||metricStable(metricGroupValue(a[key],g))!==metricStable(metricGroupValue(b[key],g))?next:prior[g]]));
   storeMetricClocks(after,id,next,b[key]?fields:null);
  }
 }
}
function makeSyncSnapshot(){return normalizeStateData(JSON.parse(JSON.stringify(state)))}
let lastSyncSnapshot=makeSyncSnapshot();
function mergeSyncStates(local,remote){local=bootstrapClocks(normalizeStateData(structuredClone(local)));remote=bootstrapClocks(normalizeStateData(structuredClone(remote)));const lf=flattenSyncFields(local),rf=flattenSyncFields(remote),lclock=local.meta.clock||{},rclock=remote.meta.clock||{};const output=normalizeStateData(structuredClone(remote));output.meta.clock={};output.meta.metricFieldClock={};const flatKeys=new Set([...Object.keys(lf),...Object.keys(rf),...Object.keys(lclock),...Object.keys(rclock)]);let conflicts=0;
for(const key of flatKeys){const lt=Number(lclock[key])||0,rt=Number(rclock[key])||0;let selectLocal=lt>rt;if(lt===rt){selectLocal=metricStable(lf[key])>=metricStable(rf[key]);if(!lt&&!(key in lf))selectLocal=false;if(!lt&&!(key in rf))selectLocal=true;}const source=selectLocal?lf:rf;const value=source[key];output.meta.clock[key]=Math.max(lt,rt);
 if(key.startsWith('metricEntries.')){const id=key.slice('metricEntries.'.length),m=mergeMetricRecord(local,remote,id,lt,rt);if(m.row)Object.defineProperty(output.metricEntries,id,{value:m.row,enumerable:true,configurable:true,writable:true});else delete output.metricEntries[id];storeMetricClocks(output,id,Math.max(lt,rt),m.fields);continue;}
 const segments=key.split('.'),kind=segments.shift(),first=segments.shift();if(kind!=='profile'&&kind!=='macros'&&kind!=='measurements'&&kind!=='nutritionLogs'&&kind!=='preferences'&&kind!=='metricEntries')continue;
 if(kind==='profile'||kind==='macros'||kind==='preferences'||kind==='metricEntries'){if(value!==undefined)output[kind][first]=value;else delete output[kind][first]}
 else{const leaf=segments.join('.');if(value!==undefined){if(!output[kind][first])output[kind][first]={};output[kind][first][leaf]=value}else if(output[kind][first])delete output[kind][first][leaf]}
 if(JSON.stringify(lf[key])!==JSON.stringify(rf[key])&&lt>0&&rt>0)conflicts++;
}
for(const section of ['measurements','nutritionLogs'])for(const [week,entry] of Object.entries(output[section]))if(entry&&typeof entry==='object'&&!Object.keys(entry).length)delete output[section][week];
output.meta.updatedAt=new Date(Math.max(Date.parse(local.meta.updatedAt)||0,Date.parse(remote.meta.updatedAt)||0)).toISOString();output.meta.lastSyncAt=nowStamp();return {data:output,conflicts}}
function syncComparable(d){return metricStable({fields:flattenSyncFields(d),clock:d.meta?.clock||{},metricFieldClock:d.meta?.metricFieldClock||{}})}
function commitSyncState(data){const previous=state;state=normalizeStateData(data);if(!persist({keepSync:true,preserveTimestamp:true,suppressSync:true})){state=previous;lastSyncSnapshot=makeSyncSnapshot();throw Error('Não foi possível confirmar a gravação local. Os dados anteriores foram mantidos.');}lastSyncSnapshot=makeSyncSnapshot();render();}
function hasTokenSaved(){return !!(localRead(TOKEN_KEY)||gistSessionToken)}
function showSync(){if(!document.getElementById('syncModal').hidden)return;document.getElementById('syncModal').hidden=false;document.getElementById('syncModal').showModal?.();document.body.classList.add('sync-open');const token=localRead(TOKEN_KEY),input=document.getElementById('gistToken');input.value='';document.getElementById('gistOriginal').value='';input.placeholder=token?'Token já conectado neste dispositivo':'Cole seu token clássico aqui';document.getElementById('gistRemember').checked=true;document.getElementById('syncConnectArea').hidden=hasTokenSaved()&&syncStateKind!=='error';document.getElementById('syncMainButton').textContent=hasTokenSaved()?'Sincronizar agora':'Conectar e sincronizar';if(gistBusy)setSyncState('Conferindo nuvem…','progress');else if(!['error','dirty'].includes(syncStateKind)){if(syncVerifiedAt)setSyncState('Nuvem verificada neste aparelho','ok');else if(hasTokenSaved())setSyncState('Aguardando confirmação da nuvem','ready');else setSyncState('Não conectado');}updateLastSyncConfirmation();document.querySelector('#syncModal .sync-close')?.focus({preventScroll:true});}
function hideSync(){const modal=document.getElementById('syncModal');if(modal.hidden)return;modal.hidden=true;if(modal.open)modal.close?.();document.getElementById('gistOriginal').value='';document.getElementById('gistToken').value='';document.body.classList.remove('sync-open');document.getElementById('syncTrigger')?.focus({preventScroll:true});}
function openSync(){appNavigation.open('sync');}
function closeSync(){if(appNavigation.layer==='sync')appNavigation.close();else hideSync();}
function currentToken(){return document.getElementById('gistToken')?.value.trim()||gistSessionToken||localRead(TOKEN_KEY)||''}
function saveTokenPreference(){const token=currentToken();if(!token)throw Error('Informe seu token clássico com a permissão gist.');gistSessionToken=token;if(document.getElementById('gistRemember')?.checked!==false){localWrite(TOKEN_KEY,token);const input=document.getElementById('gistToken');if(input){input.value='';input.placeholder='Token conectado neste dispositivo'}}else localRemove(TOKEN_KEY);document.getElementById('syncConnectArea').hidden=true;document.getElementById('syncMainButton').textContent='Sincronizar agora';return token}
function getGistCredentials(){if(!window.isSecureContext||!window.crypto?.subtle)throw Error('A sincronização requer HTTPS e navegador atualizado.');const previous=gistSessionToken||localRead(TOKEN_KEY)||'',field=document.getElementById('gistOriginal'),original=field.value.trim(),remember=document.getElementById('gistRemember').checked,token=saveTokenPreference();if(original)cloudKey.set(original,remember);else if(previous&&previous!==token){cloudKey.clear();rememberGistId('')}else cloudKey.set(cloudKey.get(),remember);field.value='';return {token,password:cloudKey.get()||token,gistId:savedGistId()}}
function b64bytes(bytes){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(out)}
function bytesB64(base){return Uint8Array.from(atob(base),x=>x.charCodeAt(0))}
async function aesKey(password,salt,iterations){const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function sealState(password,content=state){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=310000,key=await aesKey(password,salt,iterations);const payload={app:'Silhueta',version:3,exportedAt:nowStamp(),data:content},ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(payload)));return {format:'silhueta-gist-encrypted-v1',algorithm:'AES-256-GCM',kdf:'PBKDF2-SHA256',iterations,salt:b64bytes(salt),iv:b64bytes(iv),ciphertext:b64bytes(new Uint8Array(ct))}}
async function unsealState(contents,password){let envelope;try{envelope=typeof contents==='string'?JSON.parse(contents):contents}catch(e){throw Error('Backup remoto inválido.')}if(envelope?.format!=='silhueta-gist-encrypted-v1'||envelope.algorithm!=='AES-256-GCM'||envelope.kdf!=='PBKDF2-SHA256'||!Number.isInteger(envelope.iterations)||envelope.iterations<100000||envelope.iterations>1000000)throw Error('Formato remoto de backup incompatível.');try{const salt=bytesB64(envelope.salt),iv=bytesB64(envelope.iv),ciphertext=bytesB64(envelope.ciphertext);if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw Error('Conteúdo inválido');const key=await aesKey(password,salt,envelope.iterations),buffer=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,ciphertext),decoded=JSON.parse(new TextDecoder().decode(buffer));if(decoded.app!=='Silhueta'||!decoded.data?.profile||!decoded.data?.measurements)throw Error('Dados inválidos');return normalizeStateData(decoded.data)}catch(e){throw Error('Não consegui abrir o Gist. Informe a chave original em Recuperar com outro token. Se perdeu a chave, use um backup JSON local.') }}
async function githubGist(method,path,token,data){let response;try{response=await fetch('https://api.github.com'+path,{method,mode:'cors',cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined})}catch(e){throw Error('Falha de conexão com o GitHub. Verifique sua internet.')}if(!response.ok){let detail='';try{const err=await response.json();detail=err.message||''}catch(e){}throw Error('GitHub retornou '+response.status+(detail?': '+detail:''))}return response.json()}
async function remoteEnvelope(id,token){const gist=await githubGist('GET','/gists/'+encodeURIComponent(id),token),file=gist.files?.[GIST_FILENAME];if(!file)throw Error('O Gist não contém o backup do Silhuetta.');if(file.truncated)throw Error('O Gist remoto está grande demais. Faça backup JSON local.');return {gist,content:file.content}}
async function discoverGist(token){const saved=savedGistId();if(saved){try{return (await remoteEnvelope(saved,token)).gist.id}catch(e){if(!String(e.message).includes('404'))throw e;rememberGistId('')}}let candidates=[];for(let page=1;page<=100;page++){const items=await githubGist('GET','/gists?per_page=100&page='+page,token);if(!Array.isArray(items))throw Error('Não foi possível localizar o backup.');candidates.push(...items.filter(x=>x.files?.[GIST_FILENAME]));if(items.length<100)break;if(page===100)throw Error('Não foi possível conferir todas as cópias. Nenhuma cópia foi criada.')}if(!candidates.length)return '';const unique=[...new Set(candidates.map(x=>x.id))];if(unique.length!==1)throw Error('Há mais de um backup remoto. Confira os Gists antes de reconectar; nenhuma cópia foi alterada.');rememberGistId(unique[0]);return unique[0]}
function confirmDiscardEdits(){return !pendingFormChanges()||confirm('Há alterações não salvas neste formulário. Deseja sair sem salvá-las?')}
function pendingFormChanges(root=document.getElementById('main')){
 const colors=state.preferences.appearance||Appearance.defaults;
 if([...(root?.querySelectorAll('[data-appearance-field]')||[])].some(input=>input.value.toLowerCase()!==colors[input.dataset.appearanceField]))return true;
 return [...(root?.querySelectorAll('form')||[])].some(form=>[...form.elements].some(el=>{
  if(el.disabled||el.type==='submit'||el.type==='button'||el.type==='hidden')return false;
  if(el.type==='checkbox'||el.type==='radio')return el.checked!==el.defaultChecked;
  if(el.tagName==='SELECT')return [...el.options].some(option=>option.selected!==option.defaultSelected);
  return (el.value??'')!==(el.defaultValue??'');
 }));
}
async function syncNow(reason='manual'){if(!checkLocal()||!storageOK){setSyncState('Dados locais não confirmados; exporte um backup','error');return;}if(gistBusy){syncPending=true;return}if(reason!=='manual'&&(!hasTokenSaved()||(!document.getElementById('syncModal').hidden&&(document.getElementById('gistToken').value.trim()||document.getElementById('gistOriginal').value.trim()))))return;if(!navigator.onLine){setSyncState('Sem internet — alterações preservadas','dirty');return}if(pendingFormChanges()){
 if(reason==='manual'){gistStatus('Salve ou descarte as alterações do formulário antes de sincronizar.');}
 return;
}
 const connectionEpoch=gistConnectionEpoch;
 gistBusy=true;syncPending=false;let inputToken='';try{const {token,password}=getGistCredentials();inputToken=token;setSyncState('Conferindo nuvem…','progress');gistStatus('Verificando alterações neste aparelho e no Gist…');let id=await discoverGist(token);
 if(connectionEpoch!==gistConnectionEpoch)return;
 if(!id){if(password!==token)throw Error('Nenhuma cópia protegida localizada para esta chave. Nenhuma cópia foi criada.');const newData=bootstrapClocks(normalizeStateData(state)),encrypted=await sealState(password,newData);if(connectionEpoch!==gistConnectionEpoch)return;const created=await githubGist('POST','/gists',token,{description:'Silhuetta — backup criptografado',public:false,files:{[GIST_FILENAME]:{content:JSON.stringify(encrypted)}}});if(connectionEpoch!==gistConnectionEpoch)return;if(!created.id)throw Error('Não foi possível criar o backup no GitHub.');id=created.id;rememberGistId(id);}
 let remote=await remoteEnvelope(id,token),remoteData=await unsealState(remote.content,password),merged=mergeSyncStates(state,remoteData),target=merged.data;
 if(connectionEpoch!==gistConnectionEpoch)return;
 if(syncComparable(target)!==syncComparable(remoteData)){const envelope=await sealState(password,target);if(connectionEpoch!==gistConnectionEpoch)return;const latest=await remoteEnvelope(id,token);if(connectionEpoch!==gistConnectionEpoch)return;if(latest.content!==remote.content){syncPending=true;return;}if(!checkLocal()||!storageOK)throw Error('Dados locais alterados durante a conferência.');await githubGist('PATCH','/gists/'+encodeURIComponent(id),token,{files:{[GIST_FILENAME]:{content:JSON.stringify(envelope)}}});}
 remote=await remoteEnvelope(id,token);const verified=await unsealState(remote.content,password);
 if(connectionEpoch!==gistConnectionEpoch)return;
 // Another device could have updated the Gist while we were writing: merge again on next check.
 if(syncComparable(target)!==syncComparable(verified)){syncPending=true;setSyncState('Conferindo atualização recente…','progress');gistStatus('Outra atualização foi detectada. Vou conferir novamente.');return;}
 // Do not overwrite unfinished form edits that began while this request was in flight.
 if(pendingFormChanges()){setSyncState('Formulário em edição — sincronize após salvar','dirty');gistStatus('Seus campos em edição foram preservados. Salve para atualizar a nuvem.');return;}
 // If this device was edited mid-request, schedule another round rather than hiding those changes.
 const fresh=mergeSyncStates(state,verified).data;if(syncComparable(fresh)!==syncComparable(verified)){syncPending=true;setSyncState('Alterações aguardando envio','dirty');gistStatus('Uma alteração local ainda precisa ser enviada.');return;}
 commitSyncState(target);syncVerifiedAt=Date.now();lastRemotePoll=Date.now();lastVerifiedGist=id;recordLastSyncConfirmation(id,new Date(syncVerifiedAt).toISOString());setSyncState('Nuvem atualizada e verificada','ok');gistStatus('Conferido agora com GitHub Gist. Outros aparelhos atualizam quando abertos ou enquanto estão ativos.');
 }catch(e){if(connectionEpoch!==gistConnectionEpoch)return;syncVerifiedAt=0;setSyncState('Sincronização não confirmada','error');gistStatus(e.message||'Falha ao sincronizar.',true);document.getElementById('syncConnectArea').hidden=false;document.getElementById('syncMainButton').textContent='Tentar novamente'}finally{gistBusy=false;if(syncPending&&hasTokenSaved()){syncPending=false;setTimeout(()=>syncNow('retry'),2200)}}}
async function runGist(action){if(action==='gistSync')return syncNow('manual')}
function scheduleSync(delay=1400){if(!hasTokenSaved())return;clearTimeout(syncDebounce);syncVerifiedAt=0;setSyncState('Alterações aguardando envio','dirty');syncDebounce=setTimeout(()=>syncNow('save'),delay)}
function refreshSyncIfNeeded(){if(!hasTokenSaved()||document.hidden||Date.now()-lastRemotePoll<12000)return;syncNow('poll')}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSyncIfNeeded()});window.addEventListener('online',()=>{if(hasTokenSaved())syncNow('online')});window.addEventListener('focus',()=>{if(hasTokenSaved())refreshSyncIfNeeded()});setInterval(()=>{if(hasTokenSaved()&&!document.hidden)refreshSyncIfNeeded()},45000);
async function gistCopyBackup(){const t=JSON.stringify({app:'Silhuetta',exportDate:nowISO(),data:state},null,2);try{await navigator.clipboard.writeText(t);gistStatus('Backup JSON copiado para a área de transferência. Contém seus dados em texto legível.');toast('Backup copiado.')}catch(e){gistStatus('Não foi possível copiar. Use Como usar → Baixar backup JSON.',true)}}
function gistRestoreBackup(){gistStatus('Use Como usar → Importar backup JSON para restaurar um arquivo.',false)}
function gistRemoveToken(){if(!confirm('Desconectar este aparelho da sincronização? Os dados locais serão preservados.'))return;gistConnectionEpoch++;clearTimeout(syncDebounce);syncPending=false;localRemove(TOKEN_KEY);cloudKey.clear();gistSessionToken='';syncVerifiedAt=0;clearLastSyncConfirmation();document.getElementById('syncConnectArea').hidden=false;document.getElementById('gistToken').value='';document.getElementById('gistOriginal').value='';document.getElementById('syncMainButton').textContent='Conectar e sincronizar';setSyncState('Não conectado');gistStatus('Desconectado. Os dados locais foram mantidos.')}
function help(){return heading('Como usar','O essencial para registrar seus dados com segurança e entender os resultados.')+
 `<section class="howto-steps"><article class="howto-step"><span class="howto-num">1</span><div><h2>Comece por uma medição</h2><p>Em <strong>Medidas</strong>, escolha uma região, informe o valor e a data. Outros dados são opcionais.</p><button class="text-action" data-action="go" data-view="measure">Registrar medida ${ico('chevron',15)}</button></div></article><article class="howto-step"><span class="howto-num">2</span><div><h2>Consulte e ajuste os registros</h2><p>O histórico em <strong>Medidas</strong> permite consultar, editar ou excluir cada registro separadamente. Após excluir, você tem dez segundos para desfazer. O guia anatômico está disponível quando precisar.</p><button class="text-action" data-action="go" data-view="measure" data-measure-section="history">Consultar histórico ${ico('chevron',15)}</button></div></article><article class="howto-step"><span class="howto-num">3</span><div><h2>Observe a evolução</h2><p>Em <strong>Evolução</strong>, os gráficos usam somente registros reais. Em Configurações, escolha medições semanais, quinzenais ou mensais. Você também pode definir metas opcionais de peso, cintura e quadril.</p><button class="text-action" data-action="go" data-view="trends">Ver evolução ${ico('chevron',15)}</button></div></article></section>`+
 `<div class="help-bottom"><article class="card"><h2>Entenda os números</h2><div class="glossary-row"><strong>Medidas anteriores</strong><span>Referências do antigo perfil são preservadas, mas não geram medições.</span></div><div class="glossary-row"><strong>Peso medido</strong><span>Uma pesagem salva com sua própria data, independente da semana.</span></div><div class="glossary-row"><strong>Relação cintura/quadril</strong><span>Cintura dividida pelo quadril; compare preferencialmente valores medidos na mesma data.</span></div><div class="glossary-row"><strong>Metas opcionais</strong><span>Configure alimentação em Nutrição e objetivos corporais em Evolução.</span></div></article>
 <article class="card"><h2>Seus dados e dispositivos</h2><p class="help-mini">O Silhuetta salva primeiro neste aparelho. Quando a nuvem está conectada, envia alterações após salvar e verifica atualizações enquanto o app está aberto.</p><button class="btn btn-soft" data-action="openSync">${ico('cloud',16)} Configurar sincronização</button><div class="help-divider"></div><h3>Faça uma cópia de segurança</h3><div class="help-backup-actions">${button('Baixar backup JSON','download','exportJSON','','btn-plain')}${button('Importar arquivo','upload','import','','btn-plain')}</div><details class="help-extra"><summary>Mais opções de exportação</summary><div class="help-backup-actions">${button('Medições CSV','download','exportCSV','','btn-plain')}${button('Nutrição CSV','download','exportNutCSV','','btn-plain')}</div></details><p class="fine-print">O backup JSON contém dados pessoais em texto legível. Guarde-o em local privado.</p><details class="help-extra danger-section"><summary>Reiniciar apenas este dispositivo</summary><p>Apaga os dados locais e desconecta da nuvem. Não apaga o backup no Gist.</p><button class="btn btn-danger" data-action="reset">Reiniciar este aparelho</button></details></article></div>`;
}
function captureFormDrafts(excludeForm=''){
 const forms=[...document.querySelectorAll('#main form')].filter(f=>f.id!==excludeForm).map(form=>({id:form.id,fields:[...form.elements].filter(el=>el.name&&!['submit','button','hidden'].includes(el.type)).map(el=>({id:el.id,name:el.name,type:el.type,value:el.value,checked:el.checked}))}));
 const details=[...document.querySelectorAll('#main details')].map(el=>({id:el.id,className:el.className,open:el.open}));
 const focused=document.activeElement,selection=typeof focused?.selectionStart==='number'?{start:focused.selectionStart,end:focused.selectionEnd,direction:focused.selectionDirection,top:focused.scrollTop,left:focused.scrollLeft}:null;
 const appearance=[...document.querySelectorAll('#main [data-appearance-field]')].map(input=>({id:input.id,value:input.value,invalid:input.getAttribute('aria-invalid')}));
 return {forms,details,appearance,focusId:focused?.id||'',selection};
}
function restoreFormDrafts(snapshot){
 if(!snapshot)return;
 for(const saved of snapshot.appearance||[]){const input=document.getElementById(saved.id);if(!input)continue;input.value=saved.value;if(saved.invalid)input.setAttribute('aria-invalid',saved.invalid);}
 for(const saved of snapshot.forms){const form=document.getElementById(saved.id);if(!form)continue;for(const field of saved.fields){const el=[...form.elements].find(item=>field.id?item.id===field.id:item.name===field.name&&item.type===field.type);if(!el)continue;if(field.type==='checkbox'||field.type==='radio')el.checked=field.checked;else el.value=field.value;}}
 [...document.querySelectorAll('#main details')].forEach((el,i)=>{const saved=el.id?snapshot.details.find(item=>item.id===el.id):snapshot.details[i];if(saved&&el.className===saved.className)el.open=saved.open;});
 const focused=snapshot.focusId?document.getElementById(snapshot.focusId):null;if(focused){focused.focus({preventScroll:true});if(snapshot.selection&&typeof focused.setSelectionRange==='function'){try{focused.setSelectionRange(snapshot.selection.start,snapshot.selection.end,snapshot.selection.direction);focused.scrollTop=snapshot.selection.top;focused.scrollLeft=snapshot.selection.left;}catch{}}}
}
// Keep one measurement context and observer; reconcile targets after a render.
let selectCaptionObserver=null,selectCaptionFrame=0,selectCaptionCanvas=null;
const observedCaptionSelects=new Set();
function updateSelectCaptions(){
 if(!observedCaptionSelects.size)return;
 selectCaptionCanvas??=document.createElement('canvas').getContext('2d');
 if(!selectCaptionCanvas)return;
 const measurements=[];
 for(const select of observedCaptionSelects){
  if(!select.isConnected)continue;const text=select.selectedOptions[0]?.textContent||'',style=getComputedStyle(select);
  selectCaptionCanvas.font=style.font;
  const available=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-26;
  measurements.push({select,text,font:style.fontSize,clipped:!!select.getClientRects().length&&selectCaptionCanvas.measureText(text).width>available});
 }
 // Complete layout reads before changing captions, avoiding read/write alternation.
 for(const {select,text,font,clipped} of measurements){
  const captionId=select.id+'FullValue';let caption=document.getElementById(captionId);
  if(select.title!==text)select.title=text;
  if(clipped&&!caption){caption=document.createElement('span');caption.id=captionId;caption.className='readable-select-value';caption.setAttribute('aria-hidden','true');(select.closest('.week-chooser')||select).after(caption);}
  if(caption){if(caption.hidden===clipped)caption.hidden=!clipped;if(clipped){if(caption.textContent!==text)caption.textContent=text;if(caption.style.fontSize!==font)caption.style.fontSize=font;}}
 }
}
function fitReadableSelects(){
 if(!selectCaptionObserver&&typeof ResizeObserver==='function')selectCaptionObserver=new ResizeObserver(()=>{if(!selectCaptionFrame)selectCaptionFrame=requestAnimationFrame(()=>{selectCaptionFrame=0;updateSelectCaptions();});});
 selectCaptionObserver?.disconnect();
 observedCaptionSelects.clear();
 for(const select of document.querySelectorAll('#main select[id]')){observedCaptionSelects.add(select);selectCaptionObserver?.observe(select);}
 updateSelectCaptions();
}
function render(options={}){return withMetricSnapshot(()=>{MOTION_BY_ELEMENT.get(document.getElementById('main'))?.cancel();const drafts=options.preserveDrafts?captureFormDrafts(options.excludeForm):null;const oldSettings=document.querySelector('#main .settings-stack');if(oldSettings){expandedSettings.clear();oldSettings.querySelectorAll('.suite-category[open]').forEach(el=>expandedSettings.add(el.dataset.suiteCategory));}navRender();const views={dashboard,measure:measurement,trends,nutrition,settings,help};document.getElementById('main').innerHTML=(views[ui.view]||dashboard)();if(ui.view==='settings'){RetomarSuite.wrapSettingsGroups(document.getElementById('main'),expandedSettings);updateLastSyncConfirmation();RetomarSuite.updateSettingsSync();}document.title=({dashboard:'Painel',measure:'Medições',trends:'Evolução',nutrition:'Nutrição',settings:'Configurações',help:'Como usar'})[ui.view]+' · Silhuetta';restoreFormDrafts(drafts);updateScheduleFields();updateQuickLastMeasurement();updateMeasurementCountdown();fitHistoryCharts();fitReadableSelects();renderedNavigationScreen=captureNavigationScreen();appNavigation?.remember();});}


function saveAppearance(value,changedField=null){
 state.preferences.appearance=Appearance.clean(value);

 Appearance.updateControls(state.preferences.appearance,changedField);
 updateSelectCaptions();
 persist();
 const status=document.getElementById('appearanceStatus');
 if(status)status.textContent=storageOK?'Cores salvas neste aparelho. A nuvem conectada recebe as alterações automaticamente.':'Não foi possível salvar neste aparelho. Exporte um backup JSON antes de fechar.';
}
function inputObj(form){return Object.fromEntries(new FormData(form).entries())}
function nutritionValue(key,raw){
 if(raw===null||raw===undefined||raw==='')return null;
 const value=(typeof raw==='number'||typeof raw==='string')?safeNum(raw,...NUTRITION_RANGES[key]):null;
 if(value===null||(NUTRITION_INTEGERS.includes(key)&&!Number.isInteger(value)))throw Error('Confira '+NUTRITION_LABELS[key]+': valor fora do intervalo permitido.');
 return value;
}
function saveNutrition(){
 const f=document.getElementById('nutritionForm');if(!f||!f.reportValidity())return;
 const d=inputObj(f),obj={notes:d.notes?.trim()||''};
 try{for(const key of Object.keys(NUTRITION_RANGES)){const value=nutritionValue(key,d[key]);if(value!==null)obj[key]=value;}}catch(e){toast(e.message);return;}
 state.nutritionLogs[String(ui.nutWeek)]=obj;persist();toast(nutritionWeekLabel(ui.nutWeek)+' salva.');render({preserveDrafts:true,excludeForm:'nutritionForm'});
}
function saveMeasurementSchedule(){
 const form=document.getElementById('measurementScheduleForm');if(!form||!form.reportValidity())return;
 const data=inputObj(form),frequency=data.measurementFrequency;
 if(!Object.hasOwn(MEASUREMENT_FREQUENCIES,frequency)){toast('Escolha uma frequência válida.');return;}
 if(frequency==='weekly'&&data.measurementWeekday!==''&&!/^[0-6]$/.test(data.measurementWeekday)){toast('Escolha um dia da semana válido.');return;}
 if(frequency!=='weekly'&&!isDate(data.measurementAnchor)){toast('Escolha a primeira data da rotina.');return;}
 Object.assign(state.preferences,{measurementFrequency:frequency,...(frequency==='weekly'?{measurementWeekday:data.measurementWeekday===''?null:Number(data.measurementWeekday)}:{measurementAnchor:data.measurementAnchor})});
 persist();toast(storageOK?'Rotina de medições salva.':'Não foi possível salvar neste aparelho. Exporte um backup JSON antes de fechar.');
 render({preserveDrafts:true,excludeForm:'measurementScheduleForm'});
}
function saveSettings(){const f=document.getElementById('settingsForm');if(!f||!f.reportValidity())return;const d=inputObj(f);if(d.startDate&&!isDate(d.startDate)){toast('Confira a data de início.');return}const old=state.profile.startDate;
 if(old!==d.startDate&&Object.keys(state.nutritionLogs).length>0&&!confirm('Mudar o início altera a correspondência das semanas do diário de nutrição. As datas das suas medições continuam iguais. Continuar?'))return;
 state.profile.startDate=d.startDate;persist();toast('Data do projeto salva.');render({preserveDrafts:true,excludeForm:'settingsForm'});}
function saveMacroTargets(){const f=document.getElementById('macroForm');if(!f||!f.reportValidity())return;const d=inputObj(f),next={...state.macros};for(const [name,max] of [['protein',400],['carbs',800],['fat',300]]){if(d[name]!==''&&safeNum(d[name],0,max)===null){toast('Confira '+name);return}next[name]=d[name]===''?null:cleanNum(d[name]);}
 next.calorieReference=[next.protein,next.carbs,next.fat].every(Number.isFinite)?next.protein*4+next.carbs*4+next.fat*9:null;state.macros=next;persist();toast('Metas de nutrição salvas.');render({preserveDrafts:true,excludeForm:'macroForm'});if(appNavigation.layer==='macros')appNavigation.close({skipGuard:true});}
function saveGoals(){const f=document.getElementById('goalForm');if(!f||!f.reportValidity())return;const d=inputObj(f),goals={};for(const [name,min] of [['goalWeight',20],['goalWaist',10],['goalHip',10]]){if(d[name]!==''&&safeNum(d[name],min,300)===null){toast('Revise '+name);return}goals[name]=d[name]===''?null:cleanNum(d[name]);}
 Object.assign(state.profile,goals);persist();toast('Metas corporais salvas.');render({preserveDrafts:true,excludeForm:'goalForm'});if(appNavigation.layer==='goals')appNavigation.close({skipGuard:true});}
function download(name,text,type){const blob=new Blob([type.startsWith('text/csv')?'\ufeff':'',text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
const csvescape=x=>{if(x===null||x===undefined)return '';let str=String(x);return /[,\n\r"]/.test(str)?'"'+str.replaceAll('"','""')+'"':str};
function csvRows(rows){return rows.map(row=>row.map(csvescape).join(',')).join('\r\n')}
function exportCSV(){
 const entries=allMetricEntries();const rows=[['Data','Região','Medida','Unidade','ID','Observações'],...entries.map(e=>[e.date,BODY_LABELS[e.metric],e.value,metricUnit(e.metric),e.id,e.note||''])];
 download('silhuetta_historico_completo.csv',csvRows(rows),'text/csv;charset=utf-8');toast('Histórico completo exportado em CSV.');
}
function exportNutCSV(){const rows=[['Semana','Calorias médias','Proteína média (g)','Carboidratos médios (g)','Gordura média (g)','Cardio (min)','Treinos (nº)','Sono (h)','Observações'],...Array.from({length:53},(_,w)=>{let r=state.nutritionLogs[String(w)]||{};return[w,r.calories??'',r.protein??'',r.carbs??'',r.fat??'',r.cardio??'',r.workouts??'',r.sleep??'',r.notes||'']})];download('silhuetta_nutricao.csv',csvRows(rows),'text/csv;charset=utf-8');toast('Nutrição exportada em CSV.')}
function exportJSON(){if(storageBlocked&&rawLocal!==null)download('silhuetta-original-'+nowISO()+'.json',rawLocal,'application/json;charset=utf-8');download('silhuetta_backup_'+nowISO()+'.json',JSON.stringify({app:'Silhuetta',exportDate:nowISO(),data:state},null,2),'application/json;charset=utf-8');toast('Backup completo exportado.')}
function parseCSV(txt){txt=txt.replace(/^\ufeff/,'');let first=txt.split(/\r?\n/)[0]||'';let delimiter=first.split(';').length>first.split(',').length?';':',';let rows=[],row=[],cell='',quoted=false;for(let i=0;i<txt.length;i++){let c=txt[i];if(c==='"'){if(quoted&&txt[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===delimiter&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()!==''))rows.push(row);cell='';row=[]}else cell+=c}row.push(cell);if(row.some(x=>x.trim()!==''))rows.push(row);return rows}
function requireImportRecord(value,label){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Estrutura inválida em '+label+'.');
 if(Object.keys(value).some(key=>['__proto__','constructor','prototype'].includes(key)))throw Error('Chave inválida em '+label+'.');
 return value;
}
function importNumber(obj,key,range,label,integer=false){
 const raw=obj[key];if(raw===null||raw===undefined||raw==='')return;
 const value=(typeof raw==='number'||typeof raw==='string')?safeNum(raw,...range):null;
 if(value===null||(integer&&!Number.isInteger(value)))throw Error('Valor inválido em '+label+'.');
 obj[key]=value;
}
function importDate(obj,key,label){const value=obj[key];if(value===null||value===undefined||value==='')return;if(!isDate(value))throw Error('Data inválida em '+label+'.');}
function validateBackupData(data){
 requireImportRecord(data,'backup');
 const copy=JSON.parse(JSON.stringify(data));
 for(const name of ['profile','macros','measurements'])requireImportRecord(copy[name],name);
 for(const name of ['metricEntries','nutritionLogs','preferences','meta'])if(copy[name]!==undefined)requireImportRecord(copy[name],name);
 if(copy.meta?.clock!==undefined)requireImportRecord(copy.meta.clock,'relógios de sincronização');
 if(copy.preferences?.appearance!=null){
  const appearance=requireImportRecord(copy.preferences.appearance,'cores do aplicativo');
  for(const [key] of Appearance.fields)if(appearance[key]!==undefined&&!Appearance.hex(appearance[key]))throw Error('Cor inválida no backup.');
 }

  if(copy.preferences?.measurementWeekday!=null&&!isMeasurementWeekday(copy.preferences.measurementWeekday))throw Error('Dia das medições inválido no backup.');
 if(copy.preferences?.measurementFrequency!==undefined&&!Object.hasOwn(MEASUREMENT_FREQUENCIES,copy.preferences.measurementFrequency))throw Error('Frequência de medições inválida no backup.');
 if(copy.preferences?.measurementAnchor)importDate(copy.preferences,'measurementAnchor','primeira data da rotina');

 const profileRanges={age:[0,150],height:[0,300],baselineWeight:[20,300],hormoneMonths:[0,2000],workoutsPlanned:[0,14],months:[0,1200],goalWeight:[20,300],goalWaist:[10,300],goalHip:[10,300]};
 for(const [key,range]of Object.entries(profileRanges))importNumber(copy.profile,key,range,'perfil: '+key,key==='months');
 importDate(copy.profile,'startDate','início do projeto');
 for(const key of ['protein','carbs','fat','calorieReference'])importNumber(copy.macros,key,key==='calorieReference'?[0,20000]:[0,1000],'metas de nutrição: '+key);
 for(const [week,row]of Object.entries(copy.measurements)){
  if(!/^\d{1,3}$/.test(week)||Number(week)>52)throw Error('Semana inválida no histórico antigo.');
  requireImportRecord(row,'histórico antigo');
  for(const metric of METRIC_KEYS){importNumber(row,metric,metricRange(metric),'histórico: '+BODY_LABELS[metric]);importDate(row,'d_'+metric,'histórico: '+BODY_LABELS[metric]);}
  importDate(row,'date','histórico antigo');
  if(row.notes!=null&&typeof row.notes!=='string')throw Error('Anotação inválida no histórico antigo.');
 }
 for(const [week,row]of Object.entries(copy.nutritionLogs||{})){
  if(!/^\d{1,3}$/.test(week)||Number(week)>52)throw Error('Semana inválida em Nutrição.');
  requireImportRecord(row,'semana de nutrição');
  for(const key of Object.keys(NUTRITION_RANGES)){const value=nutritionValue(key,row[key]);if(value!==null)row[key]=value;}
  if(row.notes!=null&&typeof row.notes!=='string')throw Error('Anotação inválida em Nutrição.');
 }
 const normalized=normalizeStateData(copy);
 for(const [id,entry]of Object.entries(normalized.metricEntries)){
  requireImportRecord(entry,'medição '+id);
  if(entry.deleted===true)continue;
  if(!METRIC_KEYS.includes(entry.metric))throw Error('Região inválida em uma medição.');
  const value=(typeof entry.value==='number'||typeof entry.value==='string')?safeNum(entry.value,...metricRange(entry.metric)):null;
  if(value===null)throw Error('Valor inválido em '+BODY_LABELS[entry.metric]+'.');
  const undatedLegacy=(entry.origin==='legacy'||id.startsWith('legacy_'))&&(entry.date===undefined||entry.date===null||entry.date==='');
  if(!isDate(entry.date)&&!undatedLegacy)throw Error('Data inválida em '+BODY_LABELS[entry.metric]+'.');
  if(entry.note!=null&&typeof entry.note!=='string')throw Error('Anotação inválida em uma medição.');
  if(entry.updatedAt!=null&&(typeof entry.updatedAt!=='string'||!Number.isFinite(Date.parse(entry.updatedAt))))throw Error('Data de edição inválida em uma medição.');
  entry.value=value;
 }
 return normalized;
}
function applyCSVImport(text,target){
 const rows=parseCSV(text),hdr=(rows[0]||[]).map(x=>x.trim());
 if(hdr.includes('Região')&&hdr.includes('Medida')&&hdr.includes('Data')){
  let count=0;for(const [index,cells]of rows.slice(1).entries()){
   const region=(cells[hdr.indexOf('Região')]||'').trim(),metric=METRIC_KEYS.find(k=>BODY_LABELS[k]===region),raw=(cells[hdr.indexOf('Medida')]||'').trim(),date=(cells[hdr.indexOf('Data')]||'').trim();
   const srcId=(cells[hdr.indexOf('ID')]||'').trim(),undatedLegacy=/^legacy_[a-z0-9_-]+$/i.test(srcId)&&!date;
   if(!metric||(!isDate(date)&&!undatedLegacy))throw Error('Região ou data inválida na linha '+(index+2)+'.');
   const value=safeNum(raw,...metricRange(metric));if(value===null)throw Error('Valor inválido na linha '+(index+2)+'.');
   const unitIndex=hdr.indexOf('Unidade'),unit=unitIndex>=0?(cells[unitIndex]||'').trim():'';
   if(unit&&unit!==metricUnit(metric))throw Error('Unidade inválida na linha '+(index+2)+'.');
   const id=/^(?:m_|legacy_)[a-z0-9_-]+$/i.test(srcId)&&srcId.length<=160?srcId:newEntryId();
   if(Object.prototype.hasOwnProperty.call(target.metricEntries,id))continue;
   target.metricEntries[id]={metric,value,date,note:cells[hdr.indexOf('Observações')]||'',updatedAt:nowStamp(),origin:'csv'};count++;
  }
  return count;
 }
 const index=rows.findIndex(row=>row.some(x=>x.trim()==='Semana')&&(row.some(x=>/Peso \(kg\)/.test(x))||row.some(x=>/Calorias médias/.test(x))));
 if(index<0)throw Error('Formato CSV não reconhecido.');
 const head=rows[index].map(x=>x.trim()),weekly=head.some(x=>/Peso \(kg\)/.test(x)),data=rows.slice(index+1);
 const weekFor=row=>{const raw=(row[head.indexOf('Semana')]||'').trim();if(!/^\d{1,2}$/.test(raw)||Number(raw)>52)throw Error('Semana inválida no CSV.');return Number(raw);};
 if(!weekly){
  let count=0;const cols={'Calorias médias':'calories','Proteína média (g)':'protein','Carboidratos médios (g)':'carbs','Gordura média (g)':'fat','Cardio (min)':'cardio','Treinos (nº)':'workouts','Sono (h)':'sleep','Observações':'notes'};
  for(const row of data){const week=weekFor(row),obj={...(target.nutritionLogs[String(week)]||{})};let changed=false;
   for(const [label,key]of Object.entries(cols)){const i=head.indexOf(label);if(i<0)continue;const raw=(row[i]||'').trim();if(!raw)continue;const value=key==='notes'?raw:nutritionValue(key,raw);if(JSON.stringify(obj[key])!==JSON.stringify(value)){obj[key]=value;changed=true;}}
   if(changed){target.nutritionLogs[String(week)]=obj;count++;}
  }
  return count;
 }
 const cols={'Peso (kg)':'weight','Cintura (cm)':'waist','Quadril (cm)':'hip','% gordura medido':'bodyFat',...Object.fromEntries(EXTRA_MEASURE_GROUPS.flatMap(g=>g.fields.map(([k,label])=>[label+' (cm)',k])))};
 let count=0;for(const row of data){const week=weekFor(row),base=row[head.indexOf('Data real')]||dateAdd(target.profile.startDate,week*7)||'';
  for(const [label,metric]of Object.entries(cols)){const i=head.indexOf(label);if(i<0||!(row[i]||'').trim())continue;const value=safeNum(row[i],...metricRange(metric));if(value===null)throw Error('Valor inválido em '+BODY_LABELS[metric]+'.');
   const dateLabel=metric==='weight'?'Data do peso':metric==='waist'?'Data da cintura':metric==='hip'?'Data do quadril':'Data de '+BODY_LABELS[metric],date=row[head.indexOf(dateLabel)]||base;
   if(!isDate(date))throw Error('Data inválida em '+BODY_LABELS[metric]+'.');
   const id='legacy_'+week+'_'+metric;if(Object.prototype.hasOwnProperty.call(target.metricEntries,id))continue;
   target.metricEntries[id]={metric,value,date,updatedAt:nowStamp(),origin:'csv'};count++;
  }
 }
 return count;
}
function importCSV(text){
 const candidate=JSON.parse(JSON.stringify(state)),count=applyCSVImport(text,candidate);
 const validated=validateBackupData(candidate);
 clearDeletionUndo();state=validated;return count;
}
function importFile(file){
 if(!file)return;const reader=new FileReader();
 reader.onload=()=>{try{
  const txt=String(reader.result);if(!confirmDiscardEdits())return;
  if(file.name.toLowerCase().endsWith('.json')){
   const parsed=JSON.parse(txt),data=parsed&&Object.prototype.hasOwnProperty.call(parsed,'data')?parsed.data:parsed;
   const candidate=validateBackupData(data);
   if(!confirm('Importar este backup substituindo os dados atuais? Faça um backup antes, se necessário.'))return;
   if(!prepareRecovery())return;clearDeletionUndo();state=candidate;ui.nutWeek=0;ui.editEntryId=null;if(!persist())throw Error('Backup aberto, mas a gravação não foi confirmada. Exporte antes de fechar.');toast('Backup importado com sucesso.');setView('dashboard');
  }else if(file.name.toLowerCase().endsWith('.csv')){
   if(!confirm('Importar os registros deste CSV para o projeto atual? Os registros existentes serão preservados; semanas correspondentes poderão ser atualizadas.'))return;
   const n=importCSV(txt);persist();toast(n?n+' registro(s) importado(s).':'Nenhum registro novo. Os dados existentes foram preservados.');setView('dashboard');
  }else throw Error('Utilize .json ou .csv');
 }catch(e){alert('Não foi possível importar: '+e.message)}};
 reader.readAsText(file,'UTF-8');
}
function reset(){
 if(gistBusy){alert('Aguarde a sincronização terminar antes de reiniciar.');return}
 if(!confirm('Reiniciar apenas este aparelho? Seus dados locais serão apagados. O backup do GitHub Gist será preservado. Exporte um JSON antes de continuar.'))return;
 if(!confirm('Confirmar: apagar os registros deste aparelho e desconectar da sincronização?'))return;
 if(!prepareRecovery())return;
 // Do not propagate an empty state to the Gist. Reconnecting later restores the cloud copy.
 clearTimeout(syncDebounce);syncPending=false;
 localRemove(TOKEN_KEY);cloudKey.clear();gistSessionToken='';syncVerifiedAt=0;clearLastSyncConfirmation();clearDeletionUndo();localRemove(QUICK_METRIC_PREF_KEY);localRemove(MEASUREMENT_REMINDER_TIME_KEY);
 state=DEFAULT();ui.favoritesOpen=false;ui.quickMetric='weight';ui.editEntryId=null;ui.measureSection='register';ui.historyFilter='all';ui.historyPage=0;ui.nutWeek=0;
 if(!persist({keepSync:true,suppressSync:true}))return;
 setSyncState('Não conectado');toast('Aparelho reiniciado. O backup na nuvem não foi apagado.');setView('dashboard');
}
document.addEventListener('click',e=>{const summary=e.target.closest('summary'),panel=summary?.parentElement;if(panel?.dataset.historyLayer){e.preventDefault();if(panel.open&&appNavigation.layer===panel.dataset.historyLayer)appNavigation.close();else if(panel.open)panel.open=false;else{appNavigation.remember();const screen=captureNavigationScreen();screen.openDetails=[...new Set([...screen.openDetails,panel.id])];appNavigation.open(panel.dataset.historyLayer,screen);}return;}const el=e.target.closest('[data-action]');if(!el)return;appNavigation.remember();const act=el.dataset.action;
 switch(act){
 case'toggleDashboardCustomization':{ui.favoritesOpen=!ui.favoritesOpen;const panel=document.getElementById('dashboardCustomization');if(panel){panel.hidden=!ui.favoritesOpen;el.setAttribute('aria-expanded',String(ui.favoritesOpen));if(ui.favoritesOpen)enterContent(panel);}break;}
 case'undoDelete':undoLastDeletion();break;
 case'retomar-appearance':onAppearance();break;
 case'resetAppearance':saveAppearance(null);break;
 case'inspectChartPoint':inspectHistoryPoint(el);break;
 case'openGuide':{const guide=document.querySelector('.anatomy-guide');if(guide){guide.open=true;guide.scrollIntoView({behavior:'instant',block:'start'});guide.querySelector('summary').focus()}break}
 case'quickMetric':{const key=el.dataset.metric;if(METRIC_KEYS.includes(key)){if(!confirmDiscardEdits())break;rememberQuickMetric(key);ui.editEntryId=null;ui.measureMode='quick';ui.measureSection='register';setView('measure')}break}
 case'measureSection':selectMeasureSection(el.dataset.section);break;
 case'guideMetric':{const key=el.dataset.metric;if(METRIC_KEYS.includes(key)){ui.guideMetric=key;const tip=document.querySelector('.guide-tip');if(tip){tip.innerHTML=guideFigure(key);tip.setAttribute('aria-label','Como medir: '+BODY_LABELS[key]);enterContent(tip)}document.querySelectorAll('.guide-region').forEach(btn=>{const active=btn.dataset.metric===key;btn.classList.toggle('selected',active);btn.setAttribute('aria-pressed',String(active))})}break}
 case'measureMode':{if(!confirmDiscardEdits())break;ui.measureMode=el.dataset.mode==='batch'?'batch':'quick';ui.editEntryId=null;render();enterContent(document.querySelector('.measure-main>.card'));break}
 case'cancelEditMetric':if(appNavigation.layer==='editor')appNavigation.close();else if(confirmDiscardEdits()){ui.editEntryId=null;render()}break;
 case'editMetric':{if(!confirmDiscardEdits())break;const item=state.metricEntries[el.dataset.id];if(item&&!item.deleted){ui.editEntryId=el.dataset.id;ui.quickMetric=item.metric;ui.measureMode='quick';ui.measureSection='register';appNavigation.navigate({...captureNavigationScreen(),view:'measure',editEntryId:el.dataset.id},{layer:'editor',replace:appNavigation.layer==='editor',guard:false});document.getElementById('quickValue')?.focus({preventScroll:true});}break}
 case'deleteMetric':{const item=state.metricEntries[el.dataset.id];if(item&&!item.deleted&&confirm('Excluir somente esta medição? Ela deixará de aparecer nos gráficos, mas as demais serão preservadas.')){const wasEditing=ui.editEntryId===el.dataset.id,previous={...item};deleteMetricEntry(el.dataset.id);if(wasEditing)ui.editEntryId=null;persist();render({preserveDrafts:true,excludeForm:wasEditing?'quickForm':''});offerDeletionUndo(el.dataset.id,previous);}break}
 case'favMove':{const f=state.preferences.favoriteMetrics,key=el.dataset.metric,i=f.indexOf(key),n=i+Number(el.dataset.direction);if(i>=0&&n>=0&&n<f.length){[f[i],f[n]]=[f[n],f[i]];persist();render()}break}
 case'clearHistoryFilter':{ui.historyFilter='all';ui.historyPage=0;render({preserveDrafts:true});document.getElementById('historyFilter')?.focus({preventScroll:true});break;}
 case'historyPage':{const direction=Number(el.dataset.direction);if(![-1,1].includes(direction))break;ui.historyPage+=direction;render({preserveDrafts:true});document.getElementById('historySummary')?.focus({preventScroll:true});document.getElementById('historyBrowser')?.scrollIntoView({behavior:'instant',block:'start'});break;}
 case'toggleSidebar':toggleSidebar();break;case'openDrawer':openMobileDrawer();break;case'closeDrawer':closeMobileDrawer();break;case'openSync':openSync();break;case'closeSync':closeSync();break;case'gistSync':case'gistUpload':case'gistDownload':runGist(act);break;case'gistCopyBackup':gistCopyBackup();break;case'gistRestoreOpen':document.getElementById('syncRestoreBox').hidden=false;document.getElementById('gistRestoreText').focus();break;case'gistRestoreCancel':document.getElementById('syncRestoreBox').hidden=true;break;case'gistRestore':gistRestoreBackup();break;case'gistRemoveToken':gistRemoveToken();break;case'go':{if(el.dataset.view===ui.view&&el.closest('.nav-btn,.mobile-nav')){if(appNavigation.layer==='drawer')closeMobileDrawer();break;}if(confirmDiscardEdits()){if(el.dataset.view==='measure'&&!el.closest('.nav-btn,.mobile-nav'))ui.measureSection=el.dataset.measureSection==='history'?'history':'register';setView(el.dataset.view,el.dataset.settingsCategory)}break;}case'prevNutWeek':if(!confirmDiscardEdits())break;ui.nutWeek=Math.max(0,ui.nutWeek-1);render();break;case'nextNutWeek':if(!confirmDiscardEdits())break;ui.nutWeek=Math.min(52,ui.nutWeek+1);render();break;case'editNutWeek':if(!confirmDiscardEdits())break;ui.nutWeek=Number(el.dataset.week);setView('nutrition');break;case'saveNutrition':saveNutrition();break;case'saveSettings':saveSettings();break;case'saveMacroTargets':saveMacroTargets();break;case'saveGoals':saveGoals();break;case'exportCSV':exportCSV();break;case'exportNutCSV':exportNutCSV();break;case'exportJSON':exportJSON();break;case'import':document.getElementById('importFile').click();break;case'reset':reset();break;}
});
document.addEventListener('change',e=>{
 if(e.target.id==='measurementFrequency'){updateScheduleFields();updateSelectCaptions();appNavigation.remember();return;}

 if(e.target.id==='appearancePreset'){
  const palette=Appearance.palette(e.target.value);
  if(palette!==undefined)saveAppearance(palette);
  else document.querySelector('.appearance-details').open=true;
  return;
 }
 if(e.target.dataset.appearanceField){
  const key=e.target.dataset.appearanceField;
  if(!Appearance.hex(e.target.value)){
   e.target.setAttribute('aria-invalid','true');
   document.getElementById('appearanceStatus').textContent='Use um código de seis dígitos, como #205bd7.';
   return;
  }
  document.querySelectorAll('[data-appearance-field="'+key+'"]').forEach(input=>input.removeAttribute('aria-invalid'));
  saveAppearance({...Appearance.defaults,...state.preferences.appearance,[key]:e.target.value},key);
  return;
 }
queueMicrotask(()=>{if(observedCaptionSelects.has(e.target))updateSelectCaptions();appNavigation.remember();});if(e.target.dataset.action==='favToggle'){
   const key=e.target.dataset.metric,f=state.preferences.favoriteMetrics;
   if(e.target.checked&&!f.includes(key)){if(f.length>=8){toast('Selecione até oito indicadores.');e.target.checked=false;return}f.push(key)}
   else if(!e.target.checked){if(f.length===1){toast('Mantenha pelo menos um indicador.');e.target.checked=true;return}state.preferences.favoriteMetrics=f.filter(k=>k!==key)}
   persist();render({preserveDrafts:true});return;
 }if(e.target.id==='quickMetric'){if(!METRIC_KEYS.includes(e.target.value))return;rememberQuickMetric(e.target.value);const label=document.querySelector('label[for="quickValue"]'),field=document.getElementById('quickValue');if(label)label.textContent='Valor ('+metricUnit(e.target.value)+')';if(field){field.min=e.target.value==='weight'?'20':e.target.value==='bodyFat'?'0':'10';field.max=e.target.value==='bodyFat'?'100':'300';field.placeholder=metricUnit(e.target.value);field.value='';}updateQuickLastMeasurement();return}
 if(e.target.id==='historyFilter'){const restoreFocus=document.activeElement===e.target;ui.historyFilter=e.target.value;ui.historyPage=0;render({preserveDrafts:true});if(restoreFocus)document.getElementById('historyFilter')?.focus({preventScroll:true});return}
 if(e.target.id==='chartMetric'){ui.chartMetric=e.target.value;render({preserveDrafts:true});return}
 if(e.target.id==='nutWeekPicker'){if(!confirmDiscardEdits()){e.target.value=String(ui.nutWeek);return}ui.nutWeek=Number(e.target.value);render()}if(e.target.id==='importFile'){importFile(e.target.files[0]);e.target.value=''}});
document.addEventListener('submit',e=>{if(e.target.id==='measurementCalendarForm'){e.preventDefault();openMeasurementCalendar();return;}if(['quickForm','batchForm','nutritionForm','settingsForm','measurementScheduleForm','macroForm','goalForm'].includes(e.target.id)){e.preventDefault();if(e.target.id==='quickForm')saveQuick(e.target);if(e.target.id==='batchForm')saveBatch(e.target);if(e.target.id==='nutritionForm')saveNutrition();if(e.target.id==='settingsForm')saveSettings();if(e.target.id==='measurementScheduleForm')saveMeasurementSchedule();if(e.target.id==='macroForm')saveMacroTargets();if(e.target.id==='goalForm')saveGoals()}});
window.addEventListener('focus',updateMeasurementCountdown);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateMeasurementCountdown();});
setInterval(updateMeasurementCountdown,60000);
const mobileNavElement=document.getElementById('mobileNav'),updateMobileNavInset=()=>document.documentElement.style.setProperty('--mobile-nav-height',Math.ceil(mobileNavElement.getBoundingClientRect().height)+'px'),mobileNavSizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(updateMobileNavInset):null;mobileNavSizeObserver?.observe(mobileNavElement);
ui.nutWeek=currentWeek();appNavigation=createSilhuetaNavigation({captureScreen:captureNavigationScreen,normalizeScreen:normalizeNavigationScreen,applyRoute:applyNavigationRoute,mayLeave:mayLeaveNavigation});appNavigation.start();updateLastSyncConfirmation();setSyncState(hasTokenSaved()?'Verificando nuvem…':'Não conectado',hasTokenSaved()?'ready':'');if(hasTokenSaved())setTimeout(()=>syncNow('startup'),500);

document.addEventListener('keydown',e=>{
 const measureTab=e.target.closest('.measurement-tabs [role="tab"]');if(measureTab&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const section=e.key==='Home'?'register':e.key==='End'?'history':measureTab.dataset.section==='register'?'history':'register';const nextTab=document.getElementById(section==='history'?'measureHistoryTab':'measureRegisterTab');nextTab?.click();nextTab?.focus();return;}
 if(e.key==='Escape'){e.preventDefault();if(!document.getElementById('syncModal').hidden)document.querySelector('[data-action=closeSync]').click();else if(!document.getElementById('mobileDrawer').hidden)document.querySelector('#mobileDrawer [data-action=closeDrawer]')?.click();return;}
 const drawer=document.getElementById('mobileDrawer'),sync=document.getElementById('syncModal'),active=!sync.hidden?sync.querySelector('.sync-dialog'):drawer&&!drawer.hidden&&!drawer.inert?drawer.querySelector('.mobile-drawer-panel'):null;if(e.key==='Tab'&&active)RetomarSuite.trapDialogTab(e,active);
});function refreshFromStorage(){
 if(!isActive()||pendingFormChanges()||gistBusy||localStorage.getItem(STORAGE_KEY)===rawLocal)return;
 storageBlocked=false;state=load();storageOK=!storageBlocked;lastSyncSnapshot=makeSyncSnapshot();
 syncVerifiedAt=0;setSyncState(hasTokenSaved()?'Verificando nuvem…':'Não conectado',hasTokenSaved()?'ready':'');
 render({preserveDrafts:true});
}
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY)refreshFromStorage()});
function reactivate(){refreshFromStorage();updateMeasurementCountdown();fitHistoryCharts();fitReadableSelects();if(hasTokenSaved())refreshSyncIfNeeded();}
document.getElementById('syncModal').addEventListener('cancel',event=>{event.preventDefault();closeSync()});
function canLeave(){if(!confirmDiscardEdits())return false;if(RetomarSuite.hasCredentialDraft(document.getElementById('syncConnectArea'))&&!confirm('Descartar os dados não salvos da conexão?'))return false;return true}
function discardDrafts(){if(pendingFormChanges())render();if(appNavigation.layer==='sync'){hideSync();appNavigation.clearLayer()}}
return {reactivate,canLeave,discardDrafts,capture:()=>appNavigation.capture(),restore:route=>appNavigation.restore(route),canRestore:route=>appNavigation.canRestore(route),hasLayer:()=>!!appNavigation.layer,modalOpen:()=>!document.getElementById('syncModal').hidden};

}

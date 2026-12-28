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

function cleanNum(x){if(x===null||x===undefined||x==='')return null;const n=typeof x==='string'?Number(x.replace(/\s/g,'').replace(',','.')):Number(x);return Number.isFinite(n)?n:null;}
function safeNum(x,min,max){let v=cleanNum(x);return v!==null&&v>=min&&v<=max?v:null;}

const NUMBER_FORMATTERS=new Map();
function nfmt(n,d=1){if(!Number.isFinite(n))return '—';let formatter=NUMBER_FORMATTERS.get(d);if(!formatter){formatter=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});NUMBER_FORMATTERS.set(d,formatter);}return formatter.format(n);}
function dateAdd(iso,days){if(!isDate(iso))return '';const [y,m,d]=iso.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+days));return t.toISOString().slice(0,10)}
function dateBR(iso){if(!isDate(iso))return'—';const [y,m,d]=iso.split('-');return `${d}/${m}/${y}`}
function dateDiff(a,b){if(!a||!b)return NaN;return Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000)}
function nowISO(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function nowStamp(){return new Date().toISOString()}

function metricUnit(key){return METRIC_UNITS[key]||'cm'}
function fmtMetric(metric,value){return nfmt(value,1)+' '+metricUnit(metric)}

// O histórico pertence a uma instância. Releia o estado após cada renderização.
export function createMetricReader(getState){
  function readMetricEntries(metric){
   const entries=[];
   for(const [id,record] of Object.entries(getState().metricEntries||{})){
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
  return {withMetricSnapshot,allMetricEntries,latestMetric};
}

export {
  EXTRA_MEASURE_GROUPS, BODY_LABELS, isDate, METRIC_KEYS, metricRange, migrateMetricHistory, cleanNum, safeNum, nfmt, dateAdd, dateBR, dateDiff, nowISO, nowStamp, metricUnit, fmtMetric
};

import {APP_ID,SCHEMA_VERSION,validateState,migrateState,COLORS,ITEM_GROUPS,fieldRevision,setFieldRevisions,stampItemChanges,compareRevision} from '../domain.js';
export function canonical(value){if(value===null||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}'}
export function comparable(s){return canonical({appId:s.appId,schemaVersion:s.schemaVersion,datasetId:s.datasetId,clock:s.clock,areas:s.areas,items:s.items})}
export {compareRevision};
export const pristine=s=>s.clock===0&&Object.keys(s.items).length===0&&Object.values(s.areas).every(a=>a.revision.counter===0&&a.revision.deviceId==='initial');
function mergeItem(x,y){
  const revision=compareRevision(x.revision,y.revision)>=0?x.revision:y.revision;
  const item={id:x.id,createdAt:x.createdAt<y.createdAt?x.createdAt:y.createdAt,updatedAt:x.updatedAt>y.updatedAt?x.updatedAt:y.updatedAt,revision};
  const clocks={};
  for(const [group,fields] of Object.entries(ITEM_GROUPS)){
    const a=fieldRevision(x,group),b=fieldRevision(y,group),diff=compareRevision(a,b);
    // Mesmo relógio com valores diferentes: desempate estável, inclusive
    // para a ausência de cor em backups antigos (não confundir com string vazia).
    const value=t=>canonical(fields.map(k=>Object.hasOwn(t,k)?[t[k]]:[]));
    const winner=diff>0?x:diff<0?y:value(x)>=value(y)?x:y;
    clocks[group]=fieldRevision(winner,group);
    for(const k of fields)if(Object.hasOwn(winner,k))item[k]=winner[k];
  }
  return setFieldRevisions(item,clocks);
}
export function mergeStates(left,right){
  const a=migrateState(left),b=migrateState(right);if(a.datasetId!==b.datasetId)throw Error('Os conjuntos de dados são diferentes.');
  const out={appId:APP_ID,schemaVersion:SCHEMA_VERSION,datasetId:a.datasetId,clock:Math.max(a.clock,b.clock),updatedAt:a.updatedAt>b.updatedAt?a.updatedAt:b.updatedAt,areas:{},items:{}};
  for(const kind of ['areas','items'])for(const id of [...new Set([...Object.keys(a[kind]),...Object.keys(b[kind])])].sort()){
    const x=a[kind][id],y=b[kind][id];let winner;if(!x||!y)winner=x||y;else if(kind==='items')winner=mergeItem(x,y);else{const diff=compareRevision(x.revision,y.revision);winner=diff>0?x:diff<0?y:canonical(x)>=canonical(y)?x:y}out[kind][id]=structuredClone(winner);
  }
  let repairRevision;
  const revision=()=>{if(!repairRevision){if(out.clock>=Number.MAX_SAFE_INTEGER)throw Error('O limite de revisões foi atingido.');repairRevision={counter:++out.clock,deviceId:'merge-repair'};}return repairRevision};
  const touch=(t,before)=>stampItemChanges(t,before,revision(),t.updatedAt>out.updatedAt?t.updatedAt:out.updatedAt);
  const items=Object.values(out.items).filter(t=>!t.deleted);
  // Decide todos os vínculos inválidos antes de reparar: o resultado não depende da ordem.
  const broken=items.filter(t=>t.parentId&&(!out.items[t.parentId]||out.items[t.parentId].deleted||out.items[t.parentId].parentId||t.parentId===t.id));
  for(const t of broken){const before={...t};t.parentId='';touch(t,before);}
  const recovered='retomar-recuperados';
  if(!Object.values(out.areas).some(x=>!x.deleted)||items.some(t=>!t.parentId&&out.areas[t.areaId]?.deleted)){
    if(!out.areas[recovered]||out.areas[recovered].deleted)out.areas[recovered]={id:recovered,name:'Recuperados',color:COLORS[10],order:Math.max(0,...Object.values(out.areas).map(x=>x.order))+1,deleted:false,revision:revision()};
    for(const t of items.filter(t=>!t.parentId&&out.areas[t.areaId]?.deleted)){const before={...t};t.areaId=recovered;touch(t,before);}
  }
  // Normalizar a área herdada não deve competir com uma edição offline do subitem.
  for(const t of items.filter(t=>t.parentId))t.areaId=out.items[t.parentId].areaId;
  return validateState(out);
}
export function mergeLocal(local,remote){return pristine(local)?structuredClone(migrateState(remote)):mergeStates(local,remote)}

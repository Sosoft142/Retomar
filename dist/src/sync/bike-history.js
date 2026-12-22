import {BIKE_KEY,initialBike,validateBike} from '../bike.js';
import {canonical} from './merge.js';
import {sealBikeHistory,unsealBikeHistory} from './crypto.js';
import {parseGistId,SYNC_FILE} from './gist.js';

// Keep the planning envelope and schema unchanged. This encrypted companion
// file lives in the same secret Gist, and old clients keep it on partial PATCH.
export const BIKE_SYNC_FILE='retomar-bike-history.enc.json';
const empty=()=>({version:1,clock:0,records:[]});
const idValid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(id);
const revValid=r=>Number.isSafeInteger(r.counter)&&r.counter>=0&&typeof r.deviceId==='string'&&r.deviceId.length>0&&r.deviceId.length<=160;
const normalized=v=>JSON.parse(JSON.stringify(v));
const same=(a,b)=>canonical(a)===canonical(b);
const sortRecords=rs=>rs.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const invalid=()=>Error('Histórico de bicicleta inválido. Nenhum registro foi substituído.');
export function validateHistory(history) {
  if(history?.version!==1||!Number.isSafeInteger(history.clock)||history.clock<0||!Array.isArray(history.records))throw invalid();
  const ids=new Set(),rides=[];
  for(const r of history.records){
    if(!r||!idValid(r.id)||ids.has(r.id)||!revValid(r)||r.counter>history.clock||typeof r.deleted!=='boolean')throw invalid();
    if(r.deleted){if(r.ride!==null)throw invalid();}
    else{if(r.ride?.id!==r.id)throw invalid();rides.push(r.ride);}
    ids.add(r.id);
  }
  validateBike({...initialBike(),rides});
  return history;
}
function localHistory(bike) {
  validateBike(bike);
  const meta=bike.historySync??{clock:0,revisions:[]};
  if(!Number.isSafeInteger(meta.clock)||meta.clock<0||!Array.isArray(meta.revisions))throw invalid();
  const records=new Map(),rides=new Map(bike.rides.map(r=>[r.id,r]));
  for(const r of meta.revisions){
    if(!r||!idValid(r.id)||!revValid(r)||r.counter>meta.clock||records.has(r.id)||typeof r.deleted!=='boolean')throw invalid();
    const ride=rides.get(r.id);
    if(!r.deleted&&!ride)throw invalid();
    if(r.deleted&&ride)throw invalid();
    records.set(r.id,{id:r.id,counter:r.counter,deviceId:r.deviceId,deleted:r.deleted,ride:r.deleted?null:normalized(ride)});
  }
  for(const ride of bike.rides)if(!records.has(ride.id))records.set(ride.id,{id:ride.id,counter:0,deviceId:'legacy',deleted:false,ride:normalized(ride)});
  return validateHistory({version:1,clock:meta.clock,records:sortRecords([...records.values()])});
}
function metadata(history) {return {clock:history.clock,revisions:history.records.map(({id,counter,deviceId,deleted})=>({id,counter,deviceId,deleted}))};}
export function noteRideChanges(before,next,deviceId='local') {
  const h=localHistory(before),records=new Map(h.records.map(r=>[r.id,r])),rides=new Map(next.rides.map(r=>[r.id,normalized(r)]));
  let changed=false;
  for(const [id,record] of records){
    if(!rides.has(id)&&!record.deleted){
      if(h.clock>=Number.MAX_SAFE_INTEGER)throw invalid();
      records.set(id,{id,counter:++h.clock,deviceId,deleted:true,ride:null});changed=true;
    }
  }
  for(const [id,ride] of rides){
    const prev=records.get(id);
    if(!prev||prev.deleted||!same(prev.ride,ride)){
      if(h.clock>=Number.MAX_SAFE_INTEGER)throw invalid();
      records.set(id,{id,counter:++h.clock,deviceId,deleted:false,ride});changed=true;
    }
  }
  h.records=sortRecords([...records.values()]);
  validateHistory(h);
  // Use local revisions even if restoring a backup from another device.
  if(changed||before.historySync)next.historySync=metadata(h);
  else delete next.historySync;
  return changed;
}
export function mergeHistory(left,right){
  validateHistory(left);validateHistory(right);
  const out=new Map();
  for(const r of [...left.records,...right.records]){
    const a=out.get(r.id);
    const diff=a?r.counter-a.counter||(r.deviceId<a.deviceId?-1:r.deviceId>a.deviceId?1:0):1;
    // Prefer a tombstone for exact concurrent revision ties, then canonical
    // order for legacy copies of an identical id; never drop distinct ids.
    if(!a||diff>0||(diff===0&&(r.deleted!==a.deleted?r.deleted:canonical(r)>canonical(a))))out.set(r.id,r);
  }
  return validateHistory({version:1,clock:Math.max(left.clock,right.clock),records:sortRecords([...out.values()].map(normalized))});
}
function readBike(storage){
  const raw=storage.getItem(BIKE_KEY),bike=raw===null?initialBike():validateBike(JSON.parse(raw));
  return {raw,bike,history:localHistory(bike)};
}
function applyHistory(storage,local,history) {
  validateHistory(history);
  const bike={...local.bike,rides:history.records.filter(r=>!r.deleted).map(r=>r.ride),historySync:metadata(history)};
  // Preserve all device-specific fields: live timer, agenda, goal, profile.
  const json=JSON.stringify(validateBike(bike));
  if(storage.getItem(BIKE_KEY)!==local.raw)return false;
  if(json!==local.raw){
    storage.setItem(BIKE_KEY,json);
    if(storage.getItem(BIKE_KEY)!==json)return false;
  }
  return true;
}
function remoteContent(g){
  if(g.public!==false||!g.files?.[SYNC_FILE]||g.truncated)throw Error('Use um Gist secreto e completo do Retomar.');
  const f=g.files[BIKE_SYNC_FILE];
  if(!f)return null;
  if(f.truncated||typeof f.content!=='string'||f.size>950000||f.content.length>950000)throw Error('O backup da bicicleta está incompleto. Nenhum registro foi alterado.');
  return f.content;
}
export async function syncBikeHistory({storage,adapter,gistId,secret,legacySecret='',signal,ensure=()=>{},isEditing=()=>false,onApply=()=>{},seal=sealBikeHistory,unseal=unsealBikeHistory}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const value=remoteContent(await adapter.request(path,{signal}));ensure();return value;};
  const open=async content=>{
    if(!content)return {history:empty(),rekey:false};
    try{return {history:validateHistory(await unseal(content,secret)),rekey:false};}
    catch(e){if(e.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw e;return {history:validateHistory(await unseal(content,legacySecret)),rekey:true};}
  };
  let carry=empty();
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const remoteRaw=await get(),remote=await open(remoteRaw),local=readBike(storage);
    ensure();
    carry=mergeHistory(mergeHistory(carry,remote.history),local.history);
    if(isEditing())return false;
    if(!remoteRaw&&!carry.records.length)return true;
    if(remote.rekey||!same(carry,remote.history)){
      const encrypted=await seal(carry,secret);ensure();
      if(isEditing())return false;
      // Recheck both sources before writing to reduce concurrent write races.
      if(await get()!==remoteRaw||storage.getItem(BIKE_KEY)!==local.raw)continue;
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[BIKE_SYNC_FILE]:{content:encrypted}}},signal});ensure();
    }
    const verifiedRaw=await get();
    if(!verifiedRaw)continue;
    const verified=validateHistory(await unseal(verifiedRaw,secret));ensure();
    carry=mergeHistory(carry,verified);
    if(!same(carry,verified))continue;
    if(isEditing())return false;
    if(storage.getItem(BIKE_KEY)!==local.raw)continue;
    // Apply only after successful verification; if local storage is unavailable,
    // an error keeps the UI indicator unconfirmed and the original local data.
    if(!applyHistory(storage,local,carry))continue;
    if(storage.getItem(BIKE_KEY)!==local.raw)onApply();
    return true;
  }
  return false;
}

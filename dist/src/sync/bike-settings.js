import {BIKE_KEY,initialBike,validateBike} from '../bike.js';
import {canonical} from './merge.js';
import {sealBikeSettings,unsealBikeSettings} from './crypto.js';
import {parseGistId,SYNC_FILE} from './gist.js';

export const BIKE_SETTINGS_FILE='retomar-bike-settings.enc.json';
export const BIKE_SETTINGS_RECOVERY=BIKE_KEY+':settings-recovery';
const same=(a,b)=>canonical(a)===canonical(b);
const invalid=()=>Error('Configurações da bicicleta inválidas. Os dados locais foram preservados.');
// Goals and resistance descriptions are atomic groups. Local hardware and
// notifications, appointments, live timer, and rides are deliberately excluded.
function values(b){
  const p=b.profile,g=b.goal;
  return {target:{kind:g.kind,value:g.value},weekly:g.weekly,split:{split:g.split,step:g.step},
    monthTarget:p.monthTarget??null,yearTarget:p.yearTarget??null,
    trend:p.trend??'igp',showWeek:p.showWeek??true,weekStyle:p.weekStyle??'short',
    resistance:{scale:p.scale||'Vymo V100',levelNotes:p.levelNotes??['','','','','']},
    mass:p.mass,age:p.age??null,kg:p.kg??null,cm:p.cm??null,sex:p.sex,level:p.level,fields:p.fields,
    plans:{plans:b.plans,hiddenPlans:b.hiddenPlans??[]}};
}
function withValues(b,v){
  const {target,weekly,split,resistance,plans,...profile}=v;
  return {...b,goal:{...b.goal,...target,weekly,...split},profile:{...b.profile,...profile,...resistance},...plans};
}
const defaults=values(initialBike()),keys=Object.keys(defaults);
function validate(data){
  // Profiles written before 1.18 have neither period target.
  if(data?.version===1&&data.fields&&!Object.hasOwn(data.fields,'monthTarget')&&!Object.hasOwn(data.fields,'yearTarget')){
    const empty=()=>({value:null,counter:0,device:''});
    data={...data,fields:{...data.fields,monthTarget:empty(),yearTarget:empty()}};
  }
  if(data?.version!==1||!data.fields||Object.keys(data.fields).length!==keys.length)throw invalid();
  for(const k of keys){
    const r=data.fields[k];
    if(!r||!Object.hasOwn(r,'value')||!Number.isSafeInteger(r.counter)||r.counter<0||
      typeof r.device!=='string'||r.device.length>160||Object.keys(r).length!==3)throw invalid();
  }
  const v=Object.fromEntries(keys.map(k=>[k,data.fields[k].value]));
  const b=validateBike(withValues(initialBike(),v));
  // Reject additional properties, wrong types and noncanonical representations.
  if(!same(values(b),v))throw invalid();
  return data;
}
function materialize(b,device){
  validateBike(b);
  const v=values(b),prior=b.settingsSync?validate(b.settingsSync):null;
  const fields={},max=prior?Math.max(...Object.values(prior.fields).map(r=>r.counter)):0;
  for(const k of keys){
    const r=prior?.fields[k];
    if(r&&same(r.value,v[k]))fields[k]=r;
    else if(r){if(max===Number.MAX_SAFE_INTEGER)throw invalid();fields[k]={value:v[k],counter:max+1,device};}
    else fields[k]={value:v[k],counter:0,device:same(v[k],defaults[k])?'':'legacy-custom'};
  }
  return validate({version:1,fields});
}
export function noteBikeSettingsChanges(before,next,device='local'){
  const old=materialize(before,device),v=values(next),fields={...old.fields};
  let changed=false;
  const counter=Math.max(...Object.values(fields).map(r=>r.counter))+1;
  for(const k of keys)if(!same(fields[k].value,v[k])){
    fields[k]={value:v[k],counter,device};changed=true;
  }
  // Ignore revision metadata from imported backups; preserve edits on this device.
  if(changed||before.settingsSync)next.settingsSync=validate({version:1,fields});
  else delete next.settingsSync;
  return changed;
}
export function mergeBikeSettings(a,b){
  a=validate(a);b=validate(b);
  const fields={};
  for(const k of keys){
    const x=a.fields[k],y=b.fields[k];
    fields[k]=(x.counter>y.counter||(x.counter===y.counter&&(x.device>y.device||
      (x.device===y.device&&canonical(x.value)>canonical(y.value)))))?x:y;
  }
  return validate({version:1,fields});
}
function remoteContent(g){
  if(g.public!==false||g.truncated||!g.files?.[SYNC_FILE])throw Error('Use um Gist secreto e completo do Retomar.');
  const f=g.files[BIKE_SETTINGS_FILE];
  if(!f)return null;
  if(f.truncated||typeof f.content!=='string'||!f.content||f.content.length>950000||f.size>950000)throw invalid();
  return f.content;
}
export async function syncBikeSettings({storage,adapter,gistId,secret,legacySecret='',deviceId='local',signal,ensure=()=>{},isEditing=()=>false,onApply=()=>{},seal=sealBikeSettings,unseal=unsealBikeSettings}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const raw=remoteContent(await adapter.request(path,{signal}));ensure();return raw;};
  let carry;
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const raw=await get();let remote,rekey=false;
    if(raw){
      try{remote=validate(await unseal(raw,secret));}
      catch(e){if(e.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw e;remote=validate(await unseal(raw,legacySecret));rekey=true;}
    }
    ensure();
    const localRaw=storage.getItem(BIKE_KEY),bike=localRaw===null?initialBike():validateBike(JSON.parse(localRaw));
    const local=materialize(bike,deviceId);
    if(!raw&&!carry&&same(values(bike),defaults)&&!bike.settingsSync)return true;
    carry=carry?mergeBikeSettings(carry,local):local;
    if(remote)carry=mergeBikeSettings(carry,remote);
    if(!raw||rekey||!same(carry,remote)){
      const encrypted=await seal(carry,secret);ensure();
      if(isEditing())return false;
      if(await get()!==raw||storage.getItem(BIKE_KEY)!==localRaw)continue;
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[BIKE_SETTINGS_FILE]:{content:encrypted}}},signal});ensure();
    }
    const verifiedRaw=await get();if(!verifiedRaw)continue;
    const verified=validate(await unseal(verifiedRaw,secret));ensure();
    carry=mergeBikeSettings(carry,verified);
    if(!same(carry,verified)||storage.getItem(BIKE_KEY)!==localRaw)continue;
    if(isEditing())return false;
    const v=Object.fromEntries(keys.map(k=>[k,carry.fields[k].value]));
    // Preserve one original full local backup before the first remote replacement.
    if(!same(values(bike),v)&&localRaw!==null&&!storage.getItem(BIKE_SETTINGS_RECOVERY)){
      storage.setItem(BIKE_SETTINGS_RECOVERY,localRaw);
      if(storage.getItem(BIKE_SETTINGS_RECOVERY)!==localRaw)throw Error('Não foi possível guardar a cópia de recuperação da bicicleta.');
    }
    const json=JSON.stringify(validateBike({...withValues(bike,v),settingsSync:carry}));
    if(storage.getItem(BIKE_KEY)!==localRaw)continue;
    if(json!==localRaw){storage.setItem(BIKE_KEY,json);if(storage.getItem(BIKE_KEY)!==json)return false;onApply();}
    return true;
  }
  return false;
}

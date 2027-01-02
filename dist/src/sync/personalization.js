import {UI_KEY} from '../repository.js';
import {PLANNING_KEY,defaults as planningDefaults,migratePlanningPreferences,validatePreferences,validZone} from '../planning.js';
import {canonical} from './merge.js';
import {sealPersonalization,unsealPersonalization} from './crypto.js';
import {parseGistId,SYNC_FILE} from './gist.js';

export const PERSONALIZATION_FILE='retomar-preferences.enc.json';
export const BLUR_KEY=UI_KEY+':dialog-blur';
export const PERSONALIZATION_RECOVERY=UI_KEY+':preferences-recovery';
const META=UI_KEY+':preferences-sync';
const tabs=['shared','plan','bike','gym','silhuetta'],levels=['off','soft','light','normal','deep'];
const orders=['manual','priority','date','title','newest'];
const same=(a,b)=>canonical(a)===canonical(b);
const defaults=()=>({'blur.shared':'normal','blur.plan':null,'blur.bike':null,'blur.gym':null,'blur.silhuetta':null,
  'plan.groupBy':'none','plan.order':'manual','plan.subitemOrder':'manual',
  'reminders.timeZone':planningDefaults().timeZone,'reminders.enabled':true,'reminders.aheadDays':3,'reminders.overdue':true,'reminders.snoozeMinutes':60});
const choices={'plan.groupBy':['none','area','priority','date'],'plan.order':orders,'plan.subitemOrder':orders,
  'reminders.enabled':[true,false],'reminders.aheadDays':[0,1,3,7,14,30],'reminders.overdue':[true,false],
  'reminders.snoozeMinutes':[15,30,60,180,1440]};
for(const tab of tabs)choices['blur.'+tab]=tab==='shared'?levels:[null,...levels];
const keys=Object.keys(defaults()),storageKeys=[UI_KEY,BLUR_KEY,PLANNING_KEY,META];
const invalid=()=>Error('Cópia de preferências inválida. Nenhum ajuste foi substituído.');
function validate(data){
  if(data?.version!==1||!data.fields)throw invalid();
  if(!Object.hasOwn(data.fields,'blur.silhuetta')&&Object.keys(data.fields).length===keys.length-1)data={...data,fields:{...data.fields,'blur.silhuetta':{value:null,counter:0,device:''}}};
  if(Object.keys(data.fields).length!==keys.length)throw invalid();
  for(const k of keys){
    const r=data.fields[k];
    if(!r||Object.keys(r).length!==3||!Object.hasOwn(r,'value')||
      !(k==='reminders.timeZone'?validZone(r.value):choices[k]?.includes(r.value))||
      !Number.isSafeInteger(r.counter)||r.counter<0||typeof r.device!=='string'||r.device.length>160)throw invalid();
  }
  return data;
}
const readRaw=storage=>Object.fromEntries(storageKeys.map(k=>[k,storage.getItem(k)]));
function parse(raw,key,fallback){const value=raw[key]===null?fallback:JSON.parse(raw[key]);if(!value||typeof value!=='object'||Array.isArray(value))throw invalid();return value;}
function localValues(raw){
  const ui=parse(raw,UI_KEY,{}),blur=parse(raw,BLUR_KEY,{}),p=migratePlanningPreferences(parse(raw,PLANNING_KEY,planningDefaults()));
  const d=defaults(),v={...d};
  for(const tab of tabs)if(levels.includes(blur[tab]))v['blur.'+tab]=blur[tab];
  for(const k of ['groupBy','order','subitemOrder'])if(choices['plan.'+k].includes(ui[k]))v['plan.'+k]=ui[k];
  v['reminders.timeZone']=p.timeZone;
  for(const k of ['enabled','aheadDays','overdue','snoozeMinutes'])v['reminders.'+k]=p.reminders[k];
  return v;
}
function materialize(raw,device){
  const v=localValues(raw),d=defaults(),old=raw[META]===null?null:validate(JSON.parse(raw[META]));
  const counter=old?Math.max(...Object.values(old.fields).map(r=>r.counter))+1:0;
  const fields={};
  for(const k of keys){
    const r=old?.fields[k];
    fields[k]=r&&same(r.value,v[k])?r:{value:v[k],counter,device:r?device:same(v[k],d[k])?'':'legacy-custom'};
  }
  return validate({version:1,fields});
}
function merge(a,b){
  a=validate(a);b=validate(b);const fields={};
  for(const k of keys){
    const x=a.fields[k],y=b.fields[k];
    fields[k]=(x.counter>y.counter||(x.counter===y.counter&&(x.device>y.device||
      (x.device===y.device&&canonical(x.value)>canonical(y.value)))))?x:y;
  }
  return validate({version:1,fields});
}
function writeExact(storage,key,value){
  if(value===null)storage.removeItem(key);else storage.setItem(key,value);
  if(storage.getItem(key)!==value)throw Error('Não foi possível salvar as preferências neste aparelho.');
}
function apply(storage,raw,data){
  data=validate(data);if(!same(readRaw(storage),raw))return false;
  const v=Object.fromEntries(keys.map(k=>[k,data.fields[k].value])),before=localValues(raw);
  const ui=parse(raw,UI_KEY,{}),blur=parse(raw,BLUR_KEY,{}),p=migratePlanningPreferences(parse(raw,PLANNING_KEY,planningDefaults()));
  for(const k of ['groupBy','order','subitemOrder'])ui[k]=v['plan.'+k];
  for(const tab of tabs){if(v['blur.'+tab]===null)delete blur[tab];else blur[tab]=v['blur.'+tab];}
  p.timeZone=v['reminders.timeZone'];
  for(const k of ['enabled','aheadDays','overdue','snoozeMinutes'])p.reminders[k]=v['reminders.'+k];
  validatePreferences(p);
  if(!same(before,v)&&!storage.getItem(PERSONALIZATION_RECOVERY)&&!same(before,defaults())){
    const backup=JSON.stringify(before);writeExact(storage,PERSONALIZATION_RECOVERY,backup);
  }
  const next={[UI_KEY]:JSON.stringify(ui),[BLUR_KEY]:JSON.stringify(blur),[PLANNING_KEY]:JSON.stringify(p),[META]:JSON.stringify(data)};
  // Preserve unrelated local keys, dismissals, selections and visual revisions.
  // If storage fails partway through, restore only the writes from this operation.
  const written=[];
  try{for(const k of storageKeys)if(next[k]!==raw[k]){written.push(k);writeExact(storage,k,next[k]);}}
  catch(error){for(const k of written.reverse())if(storage.getItem(k)===next[k])try{writeExact(storage,k,raw[k]);}catch{}throw error;}
  return true;
}
export function restoreBlurPreferences(storage,device){
  const raw=readRaw(storage),backup=JSON.parse(storage.getItem(PERSONALIZATION_RECOVERY)||'null');
  if(!backup)throw Error('Nenhuma cópia anterior do desfoque disponível.');
  const current=materialize(raw,device),counter=Math.max(...Object.values(current.fields).map(r=>r.counter))+1;
  for(const tab of tabs){const k='blur.'+tab;current.fields[k]={value:backup[k]??null,counter,device};}
  return apply(storage,raw,validate(current));
}
function remoteContent(g){
  if(g.public!==false||g.truncated||!g.files?.[SYNC_FILE])throw Error('Use um Gist secreto e completo do Retomar.');
  const f=g.files[PERSONALIZATION_FILE];
  if(!f)return null;
  if(f.truncated||typeof f.content!=='string'||!f.content||f.content.length>950000||f.size>950000)throw invalid();
  return f.content;
}
export async function syncPersonalization({storage,adapter,gistId,secret,legacySecret='',deviceId='local',signal,ensure=()=>{},isEditing=()=>false,onApply=()=>{}}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const raw=remoteContent(await adapter.request(path,{signal}));ensure();return raw;};
  let carry;
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const remoteRaw=await get();let remote,rekey=false;
    if(remoteRaw){
      try{remote=validate(await unsealPersonalization(remoteRaw,secret));}
      catch(e){if(e.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw e;remote=validate(await unsealPersonalization(remoteRaw,legacySecret));rekey=true;}
    }
    ensure();const raw=readRaw(storage),local=materialize(raw,deviceId);
    if(!remoteRaw&&!carry&&raw[META]===null&&same(localValues(raw),defaults()))return true;
    carry=carry?merge(carry,local):local;
    if(remote)carry=merge(carry,remote);
    if(!remoteRaw||rekey||!same(carry,remote)){
      const encrypted=await sealPersonalization(carry,secret);ensure();
      if(isEditing())return false;
      if(await get()!==remoteRaw||!same(readRaw(storage),raw))continue;
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[PERSONALIZATION_FILE]:{content:encrypted}}},signal});ensure();
    }
    const verifiedRaw=await get();if(!verifiedRaw)continue;
    const verified=validate(await unsealPersonalization(verifiedRaw,secret));ensure();
    carry=merge(carry,verified);
    if(!same(carry,verified)||!same(readRaw(storage),raw))continue;
    if(isEditing())return false;
    const changed=keys.some(k=>!same(local.fields[k].value,carry.fields[k].value));
    if(!apply(storage,raw,carry))continue;
    if(changed)onApply();
    return true;
  }
  return false;
}

export function backupPreferences(storage,device){return materialize(readRaw(storage),device)}
export function restorePreferences(storage,input,device){
  const raw=readRaw(storage),current=materialize(raw,device),saved=validate(input);
  for(const key of keys){
    const old=current.fields[key],value=saved.fields[key].value;
    current.fields[key]={value,device,counter:old.counter+1};
  }
  apply(storage,raw,current);
}

import {UI_KEY} from '../repository.js';
import {canonical} from './merge.js';
import {sealBackgrounds,unsealBackgrounds} from './crypto.js';
import {parseGistId,SYNC_FILE} from './gist.js';

export const BACKGROUND_FILE='retomar-backgrounds.enc.json';
export const BACKGROUND_KEY=UI_KEY+':dynamic-background-v1';
const tabs=['shared','plan','bike','gym','silhuetta'];
const controls=['pattern','palette','speed','power','grain','diff'];
const palettes='original warm ocean ice mint grove lavender berry sunset aurora slate pearl uv coral flare acid plasma'.split(' ');
const same=(a,b)=>canonical(a)===canonical(b);
const invalid=()=>Error('Configuração de fundo inválida.');
const readRaw=storage=>storage.getItem(BACKGROUND_KEY);
function validate(data){
  if(data?.version!==1||!data.fields||typeof data.fields!=='object'||Array.isArray(data.fields))throw invalid();
  const fields={};
  for(const [key,r] of Object.entries(data.fields)){
    const [tab,k]=key.split('.');
    if(!tabs.includes(tab)||!controls.includes(k)||key!==tab+'.'+k||!Number.isSafeInteger(r?.counter)||r.counter<1||typeof r.device!=='string'||r.device.length>256)throw invalid();
    const v=r.value;
    if(k==='palette'?!palettes.includes(v):!Number.isInteger(v)||v<(k==='speed'?10:0)||v>(k==='speed'?300:k==='pattern'?7:100))throw invalid();
    fields[key]={value:v,device:r.device,counter:r.counter};
  }
  return {version:1,fields};
}
function materialize(raw,device){
  const obj=JSON.parse(raw||'{}');
  const data=validate(obj._sync??{version:1,fields:{}});
  for(const tab of tabs)for(const k of controls){
    const key=tab+'.'+k,prev=data.fields[key],value=obj[tab]?.[k];
    if(value!==undefined&&value!==prev?.value)data.fields[key]={value,device,counter:(prev?.counter||0)+1};
  }
  return validate(data);
}
function merge(a,b){
  const fields={...a.fields};
  for(const [k,r] of Object.entries(b.fields)){
    const p=fields[k];
    if(!p||p.counter<r.counter||(p.counter===r.counter&&canonical(p)<canonical(r)))fields[k]=r;
  }
  return {version:1,fields};
}
function apply(storage,raw,data){
  if(readRaw(storage)!==raw)return false;
  const obj={_sync:data};
  for(const [key,r] of Object.entries(data.fields)){
    const [tab,k]=key.split('.');
    (obj[tab]??={})[k]=r.value;
  }
  const next=JSON.stringify(obj);
  if(raw!==next)storage.setItem(BACKGROUND_KEY,next);
  return readRaw(storage)===next;
}
function remoteContent(g){
  if(g.public!==false||g.truncated||!g.files?.[SYNC_FILE])throw Error('Use um Gist secreto e completo do Retomar.');
  const f=g.files[BACKGROUND_FILE];
  if(!f)return null;
  if(f.truncated||typeof f.content!=='string'||!f.content||f.content.length>950000||f.size>950000)throw invalid();
  return f.content;
}
export async function syncBackgrounds({storage,adapter,gistId,secret,legacySecret='',deviceId='local',signal,ensure=()=>{},isEditing=()=>false,onApply=()=>{}}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const raw=remoteContent(await adapter.request(path,{signal}));ensure();return raw;};
  let carry;
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const remoteRaw=await get();let remote,rekey=false;
    if(remoteRaw){
      try{remote=validate(await unsealBackgrounds(remoteRaw,secret));}
      catch(e){if(e.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw e;remote=validate(await unsealBackgrounds(remoteRaw,legacySecret));rekey=true;}
    }
    ensure();const raw=readRaw(storage),local=materialize(raw,deviceId);
    if(!remoteRaw&&!carry&&!Object.keys(local.fields).length)return true;
    carry=carry?merge(carry,local):local;
    if(remote)carry=merge(carry,remote);
    if(!remoteRaw||rekey||!same(carry,remote)){
      const encrypted=await sealBackgrounds(carry,secret);ensure();
      if(isEditing())return false;
      if(await get()!==remoteRaw||!same(readRaw(storage),raw))continue;
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[BACKGROUND_FILE]:{content:encrypted}}},signal});ensure();
    }
    const verifiedRaw=await get();if(!verifiedRaw)continue;
    const verified=validate(await unsealBackgrounds(verifiedRaw,secret));ensure();
    carry=merge(carry,verified);
    if(!same(carry,verified)||!same(readRaw(storage),raw))continue;
    if(isEditing())return false;
    const changed=!same(JSON.parse(raw||"{}")._sync??null,carry);
    if(!apply(storage,raw,carry))continue;
    if(changed)onApply();
    return true;
  }
  return false;
}

export function backupBackground(storage,device){return materialize(readRaw(storage),device)}
export function restoreBackground(storage,input,device){
  const raw=readRaw(storage),current=materialize(raw,device),saved=validate(input);
  for(const [key,r] of Object.entries(saved.fields)){
    r.counter=(current.fields[key]?.counter||0)+1;
    r.device=device;
  }
  apply(storage,raw,validate(saved));
}

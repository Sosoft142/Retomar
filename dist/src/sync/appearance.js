import {UI_KEY} from '../repository.js';
import {canonical} from './merge.js';
import {sealAppearance,unsealAppearance} from './crypto.js';
import {parseGistId,SYNC_FILE} from './gist.js';

export const APPEARANCE_RECOVERY=UI_KEY+':appearance-recovery';
export const APPEARANCE_FILE='retomar-appearance.enc.json';
const tabs=['shared','plan','bike','gym','silhuetta'];
const effects=['pages','cards','ambient','brand','controls'];
const choices={
  accent:'teal blue purple wine green ochre coral cyan indigo fuchsia orange lime ruby burgundy plum navy petrol forest coffee graphite',
  motion:'subtle strong off',ambientSpeed:'normal slow fast',
  ambientPalette:'original warm ocean ice mint grove lavender bloom berry sunset honey sand aurora slate',
  density:'compact relaxed',titleSize:'regular large',taskTint:'soft strong none',
  surface:'glass solid light clear',blur:'normal none light deep',depth:'soft flat medium deep',
  rounding:'normal small round',shortcuts:'show hide',tabBar:'sticky scroll',addButton:'compact full'
};
const allowed=new Map([['perSection',[true,false]]]);
for(const tab of tabs){
  for(const [key,values] of Object.entries(choices))allowed.set(tab+'.'+key,values.split(' '));
  for(const key of effects)allowed.set(tab+'.fx.'+key,[true,false]);
}
export function normalizeAppearanceUI(ui){
  const next={...ui,profiles:{...ui.profiles}};
  for(const tab of tabs){
    if(tab!=='shared'&&!next.profiles[tab]&&!next.perSection)continue;
    const profile=tab==='shared'?next:(next.profiles[tab]={...(next.profiles[tab]||Object.fromEntries([...Object.keys(choices),'motionEffects'].map(k=>[k,ui[k]])))});
    if(!profile.ambientPalette||profile.ambientPalette==='auto')profile.ambientPalette=profile.motion==='strong'?'warm':'original';
  }
  return next;
}
function values(ui){
  ui=normalizeAppearanceUI(ui);
  const result={perSection:!!ui.perSection};
  for(const tab of tabs){
    const profile=tab==='shared'?ui:ui.profiles?.[tab];
    if(!profile)continue;
    for(const key of Object.keys(choices)){
      const path=tab+'.'+key,list=allowed.get(path);
      result[path]=list.includes(profile[key])?profile[key]:list[0];
    }
    for(const key of effects)result[tab+'.fx.'+key]=profile.motionEffects?.[key]!==false;
  }
  return result;
}
function validate(data){
  const invalid=()=>{throw Error('A cópia de aparência é inválida. As preferências locais foram preservadas.')};
  if(data?.version!==1||!data.fields||typeof data.fields!=='object'||!Object.hasOwn(data.fields,'perSection'))invalid();
  for(const [key,r] of Object.entries(data.fields)){
    if(!allowed.get(key)?.includes(r?.value)||!Number.isSafeInteger(r.counter)||r.counter<0||
      typeof r.device!=='string'||r.device.length>128||Object.keys(r).length!==3)invalid();
  }
  for(const path of allowed.keys()){
    const tab=path.split('.')[0];
    if(tab==='silhuetta'&&!Object.keys(data.fields).some(key=>key.startsWith('silhuetta.')))continue;
    if((tab==='shared'||data.fields.perSection.value||Object.hasOwn(data.fields,tab+'.accent'))&&!Object.hasOwn(data.fields,path))invalid();
  }
  return data;
}
const defaultFor=key=>allowed.get(key)[key==='perSection'?1:0];
function legacyRevision(key,r){
  // A non-default legacy preference must not lose to a pristine device.
  return r.counter===0&&r.device===''&&r.value!==defaultFor(key)?{...r,device:'legacy-custom'}:r;
}
function normalizeData(data){
  validate(data);
  return {version:1,fields:Object.fromEntries(Object.entries(data.fields).map(([k,r])=>[k,legacyRevision(k,r)]))};
}
export function readAppearance(ui){
  const fields={};
  for(const [key,value] of Object.entries(values(ui))){
    const [counter,device]=ui.lookRevisions?.[key]||[0,''];
    fields[key]=legacyRevision(key,{value,counter,device});
  }
  return validate({version:1,fields});
}
export function mergeAppearance(local,remote){
  const fields={...normalizeData(remote).fields};
  for(const [key,r] of Object.entries(normalizeData(local).fields)){
    const other=fields[key];
    if(!other||r.counter>other.counter||(r.counter===other.counter&&
      (r.device>other.device||(r.device===other.device&&String(r.value)>String(other.value)))))fields[key]=r;
  }
  return validate({version:1,fields});
}
export function applyAppearance(ui,data){
  const next={...ui,lookRevisions:{},profiles:{}};
  for(const [path,r] of Object.entries(validate(data).fields)){
    next.lookRevisions[path]=[r.counter,r.device];
    if(path==='perSection'){next.perSection=r.value;continue}
    const [tab,key,effect]=path.split('.');
    const profile=tab==='shared'?next:(next.profiles[tab]??={});
    if(effect)profile.motionEffects={...profile.motionEffects,[effect]:r.value};
    else profile[key]=r.value;
  }
  return normalizeAppearanceUI(next);
}
// Só os campos editados ganham revisão. Uma guia inativa mantém seu próprio histórico.
export function editAppearance(before,ui,latest,device){
  const draft=readAppearance(ui),current=readAppearance(latest);
  const counter=Math.max(...[...Object.values(before.fields),...Object.values(current.fields)].map(r=>r.counter))+1;
  const fields={...current.fields};
  for(const [key,r] of Object.entries(draft.fields)){
    if(r.value!==before.fields[key]?.value)fields[key]={value:r.value,counter,device};
  }
  return applyAppearance(ui,{version:1,fields});
}
export function preserveAppearance(storage,before,after){
  validate(before);validate(after);
  if(storage.getItem(APPEARANCE_RECOVERY))return;
  if(!Object.entries(before.fields).some(([key,r])=>r.value!==after.fields[key]?.value))return;
  if(!Object.entries(before.fields).some(([key,r])=>r.value!==defaultFor(key)))return;
  const raw=JSON.stringify(before);
  storage.setItem(APPEARANCE_RECOVERY,raw);
  if(storage.getItem(APPEARANCE_RECOVERY)!==raw)throw Error('Não foi possível guardar a aparência anterior. Nenhuma preferência foi substituída.');
}
export function restoreAppearance(current,backup,device){
  validate(current);validate(backup);
  const counter=Math.max(...[...Object.values(current.fields),...Object.values(backup.fields)].map(r=>r.counter))+1;
  const fields={...current.fields};
  for(const [key,r] of Object.entries(backup.fields))fields[key]={value:r.value,counter,device};
  return validate({version:1,fields});
}
function remoteFile(gist){
  if(gist.public!==false||gist.truncated||!gist.files?.[SYNC_FILE])throw Error('Use um Gist secreto e completo do Retomar.');
  const file=gist.files[APPEARANCE_FILE];
  if(!file)return null;
  if(file.truncated||!file.content||typeof file.content!=='string'||file.content.length>950000)throw Error('Cópia de aparência incompleta.');
  return file.content;
}
export async function syncAppearanceFile({adapter,gistId,secret,legacySecret,signal,ensure=()=>{},isEditing=()=>false,read,apply}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const gist=await adapter.request(path,{signal});ensure();return remoteFile(gist)};
  let carry;
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const raw=await get();
    let remote,rekey=false;
    if(raw){
      try{remote=validate(await unsealAppearance(raw,secret))}
      catch(error){
        if(error.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw error;
        remote=validate(await unsealAppearance(raw,legacySecret));rekey=true;
      }
    }
    ensure();if(isEditing())return false;
    const local=read(),before=canonical(local);
    if(!raw&&!carry&&before===canonical(readAppearance({})))return true;
    carry=carry?mergeAppearance(local,carry):local;
    if(remote)carry=mergeAppearance(carry,remote);
    if(!remote||rekey||canonical(carry)!==canonical(remote)){
      const encrypted=await sealAppearance(carry,secret);ensure();
      if(isEditing())return false;
      if(await get()!==raw||canonical(read())!==before)continue;
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[APPEARANCE_FILE]:{content:encrypted}}},signal});
      ensure();
    }
    const saved=await get();
    if(!saved)continue;
    const verified=validate(await unsealAppearance(saved,secret));ensure();
    carry=mergeAppearance(carry,verified);
    if(canonical(carry)!==canonical(verified))continue;
    if(isEditing())return false;
    if(canonical(read())!==before)continue;
    if(before!==canonical(carry))apply(carry);
    return canonical(read())===canonical(carry);
  }
  return false;
}

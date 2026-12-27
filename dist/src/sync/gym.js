import {GYM_KEY,initialGym,migrateGym,validateGym,gymPreferences} from '../gym.js';
import {sealGym,unsealGym} from './crypto.js';
import {canonical} from './merge.js';
import {SYNC_FILE,parseGistId} from './gist.js';

export const GYM_FILE='retomar-academia.enc.json';
const BASE=GYM_KEY+':sync-base';
const workoutFields=['name','focus','day','description','warmup','cardio','cardioNotes','notice'];
const exerciseFields=['name','sets','reps','rest','load','description','thumbnail'];
const preferences=Object.keys(gymPreferences()).filter(k=>!k.endsWith('Colors'));
const id=x=>typeof x==='string'&&/^[\w-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
const invalid=()=>{throw Error('Cópia da Academia inválida. Os dados locais foram preservados.')};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const same=(a,b)=>canonical(a)===canonical(b);
function fields(state){
  const out={};
  state.workouts.forEach((w,i)=>{
    out['w.'+w.id+'.index']=i;
    for(const key of workoutFields)out['w.'+w.id+'.'+key]=w[key];
    w.exercises.forEach((e,j)=>{
      out['e.'+e.id+'.parent']=w.id;
      out['e.'+e.id+'.index']=j;
      for(const key of exerciseFields)out['e.'+e.id+'.'+key]=e[key];
    });
  });
  for(const [date,marks] of Object.entries(state.sessions)){
    for(const key of Object.keys(marks))out['day.'+date+'.'+key]=true;
  }
  for(const key of preferences)out['pref.'+key]=state.preferences[key];
  for(const kind of ['workoutColors','exerciseColors']){
    for(const [key,color] of Object.entries(state.preferences[kind]))out[kind+'.'+key]=color;
  }
  return out;
}
// Os campos apagados conservam a revisão para que uma cópia offline não os recrie.
export function unpackGym(doc){
  if(doc?.version!==1||!doc.cells||Array.isArray(doc.cells)||typeof doc.cells!=='object')invalid();
  const state=initialGym(),ws=new Map(),es=new Map();state.workouts=[];
  for(const [path,cell] of Object.entries(doc.cells)){
    if(!Array.isArray(cell)||cell.length!==3||!Number.isSafeInteger(cell[0])||cell[0]<0||
      typeof cell[1]!=='string'||cell[1].length>128)invalid();
    const parts=path.split('.'),[kind,key,field]=parts,value=cell[2];
    if(!id(key)||parts.length!==(kind==='w'||kind==='e'||kind==='day'?3:2))invalid();
    if(kind==='w'||kind==='e'){
      const map=kind==='w'?ws:es;
      if(field!=='index'&&!(kind==='e'&&field==='parent')&&!(kind==='w'?workoutFields:exerciseFields).includes(field))invalid();
      if(value===null)continue;
      if(field==='index'&&(!Number.isSafeInteger(value)||value<0))invalid();
      if(field==='parent'&&!id(value))invalid();
      if(!map.has(key))map.set(key,{id:key});
      map.get(key)[field]=value;
    }else if(kind==='day'){
      if(!id(field)||!/^\d{4}-\d{2}-\d{2}$/.test(key))invalid();
      if(value!==null)(state.sessions[key]??={})[field]=value;
    }else if(kind==='pref'&&preferences.includes(key))state.preferences[key]=value;
    else if(kind==='workoutColors'||kind==='exerciseColors'){
      if(value!==null)state.preferences[kind][key]=value;
    }else invalid();
  }
  if(preferences.some(k=>!Object.hasOwn(doc.cells,'pref.'+k)))invalid();
  const ordered=map=>[...map.values()].filter(row=>row.index!==undefined).sort((a,b)=>a.index-b.index||compare(a.id,b.id));
  for(const w of ordered(ws)){delete w.index;w.exercises=[];state.workouts.push(w)}
  for(const e of ordered(es)){
    const parent=ws.get(e.parent);
    if(!parent?.exercises){
      if(doc.cells['w.'+e.parent+'.index']?.[2]===null)continue;
      invalid();
    }
    delete e.index;delete e.parent;parent.exercises.push(e);
  }
  return validateGym(state);
}
export function gymChanges(state,base,device){
  const before=fields(base?unpackGym(base):initialGym()),after=fields(validateGym(state));
  const cells={...base?.cells};
  let counter=1;
  for(const [n] of Object.values(cells))counter=Math.max(counter,n+1);
  for(const path of new Set([...Object.keys(before),...Object.keys(after)])){
    if(before[path]!==after[path])cells[path]=[counter,device,after[path]??null];
    else if(!base)cells[path]=[0,'',after[path]];
  }
  const result={version:1,cells};unpackGym(result);return result;
}
export function mergeGym(left,right){
  unpackGym(left);unpackGym(right);
  const cells={...left.cells};
  for(const [key,b] of Object.entries(right.cells)){
    const a=cells[key];
    if(!a||b[0]>a[0]||(b[0]===a[0]&&(b[1]>a[1]||(b[1]===a[1]&&canonical(b)>canonical(a)))))cells[key]=b;
  }
  const result={version:1,cells};unpackGym(result);return result;
}
function content(gist){
  if(gist.public!==false||gist.truncated||!gist.files?.[SYNC_FILE])throw Error('Use um Gist secreto e completo do Retomar.');
  const file=gist.files[GYM_FILE];
  if(!file)return null;
  if(file.truncated||typeof file.content!=='string'||!file.content||file.content.length>950000)invalid();
  return file.content;
}
export async function syncGym({storage,deviceId,adapter,gistId,secret,legacySecret,signal,ensure=()=>{},isEditing=()=>false,onApply=()=>{}}){
  const path='/gists/'+parseGistId(gistId);
  const get=async()=>{const gist=await adapter.request(path,{signal});ensure();return content(gist)};
  let carry;
  for(let attempt=0;attempt<3;attempt++){
    ensure();if(isEditing())return false;
    const encrypted=await get();
    let remote,rekey=false;
    if(encrypted){
      try{remote=await unsealGym(encrypted,secret)}
      catch(error){
        if(error.code!=='DECRYPT_FAILED'||!legacySecret||legacySecret===secret)throw error;
        remote=await unsealGym(encrypted,legacySecret);rekey=true;
      }
      unpackGym(remote);
    }
    ensure();if(isEditing())return false;
    const raw=storage.getItem(GYM_KEY),saved=storage.getItem(BASE);
    if(!remote&&!carry&&raw===null)return true;
    const base=saved&&JSON.parse(saved),state=raw===null?null:migrateGym(JSON.parse(raw));
    const current=state?gymChanges(state,base?.gistId===gistId?base.doc:null,deviceId):null;
    const unchanged=()=>storage.getItem(GYM_KEY)===raw&&storage.getItem(BASE)===saved;
    const previousCarry=carry;
    for(const doc of [current,remote])if(doc)carry=carry?mergeGym(carry,doc):doc;
    const gym=unpackGym(carry);
    if(!remote||rekey||!same(carry,remote)){
      const sealed=await sealGym(carry,secret);ensure();
      if(isEditing())return false;
      if(await get()!==encrypted||!unchanged()){carry=previousCarry;continue}
      if(isEditing())return false;
      await adapter.request(path,{method:'PATCH',body:{files:{[GYM_FILE]:{content:sealed}}},signal});ensure();
      const latest=await get();if(!latest)continue;
      const verified=await unsealGym(latest,secret);ensure();
      unpackGym(verified);
      // Se outra edição ocorreu durante o envio, use o que foi enviado pelo
      // aparelho como referência, inclusive para uma desmarcação rápida.
      if(current&&!unchanged()&&storage.getItem(BASE)===saved){
        storage.setItem(BASE,JSON.stringify({gistId,doc:current}));
      }
      if(!same(carry,verified)){carry=mergeGym(carry,verified);continue}
    }
    if(isEditing())return false;
    if(!unchanged()){carry=previousCarry;continue}
    const changed=!same(gym,state);
    if(changed&&raw!==null&&storage.getItem(GYM_KEY+':before-sync')===null)storage.setItem(GYM_KEY+':before-sync',raw);
    const meta=JSON.stringify({gistId,doc:carry});
    if(saved!==meta)storage.setItem(BASE,meta);
    if(changed){
      const next=JSON.stringify(gym);
      try{storage.setItem(GYM_KEY,next)}
      catch(error){if(saved===null)storage.removeItem(BASE);else storage.setItem(BASE,saved);throw error}
      if(storage.getItem(GYM_KEY)!==next)continue;
      onApply();
    }
    return true;
  }
  return false;
}

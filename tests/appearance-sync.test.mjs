import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPEARANCE_FILE,applyAppearance,editAppearance,mergeAppearance,readAppearance,syncAppearanceFile,preserveAppearance,restoreAppearance,APPEARANCE_RECOVERY} from '../dist/src/sync/appearance.js';
import {SYNC_FILE} from '../dist/src/sync/gist.js';

const start=()=>({perSection:true,profiles:{plan:{},bike:{accent:'ruby'},gym:{depth:'medium'}}});
function change(ui,id,edit){
  const draft=structuredClone(ui);edit(draft);
  return editAppearance(readAppearance(ui),draft,ui,id);
}
test('aparência combina campos da mesma guia e de guias diferentes',()=>{
  const a=change(start(),'pc',x=>{x.profiles.bike.blur='light';x.profiles.plan.surface='clear'});
  const b=change(start(),'phone',x=>{x.profiles.bike.accent='plum';x.profiles.gym.ambientPalette='ice'});
  const merged=mergeAppearance(readAppearance(a),readAppearance(b));
  assert.deepEqual(merged,mergeAppearance(readAppearance(b),readAppearance(a)));
  const out=applyAppearance({order:'title',collapsedItems:['private']},merged);
  assert.equal(out.profiles.bike.blur,'light');assert.equal(out.profiles.bike.accent,'plum');
  assert.equal(out.profiles.plan.surface,'clear');assert.equal(out.profiles.gym.ambientPalette,'ice');
  assert.equal(out.order,'title');assert(!JSON.stringify(readAppearance(out)).includes('private'));
  assert.deepEqual(readAppearance(out),merged);
});
test('empate no mesmo campo converge e alterações seguintes prevalecem',()=>{
  const a=change(start(),'a',x=>x.profiles.plan.motion='off');
  const b=change(start(),'b',x=>x.profiles.plan.motion='strong');
  const both=mergeAppearance(readAppearance(a),readAppearance(b));
  assert.deepEqual(both,mergeAppearance(readAppearance(b),readAppearance(a)));
  const c=change(applyAppearance({},both),'a',x=>x.profiles.plan.motion='subtle');
  assert.deepEqual(mergeAppearance(readAppearance(c),both),readAppearance(c));
});
test('Gist simulado com criptografia real, aparelhos novos, alterações offline, troca de chave e arquivo incompleto',async()=>{
  const files={[SYNC_FILE]:{content:'planning'}};
  const adapter={async request(path,{method,body}){
    if(method==='PATCH')Object.assign(files,structuredClone(body.files));
    return {public:false,files:structuredClone(files)};
  }};
  const devices={pc:start(),phone:{}},secret='teste-local-aparencia';
  const sync=(id,options={})=>syncAppearanceFile({adapter,gistId:'a'.repeat(32),secret,
    read:()=>readAppearance(devices[id]),apply:data=>{devices[id]=applyAppearance(devices[id],data)},...options});
  assert(await sync('phone'));assert(!files[APPEARANCE_FILE]);
  assert(await sync('pc'));assert(!files[APPEARANCE_FILE].content.includes('ruby'));
  assert(await sync('phone'));assert.equal(devices.phone.profiles.bike.accent,'ruby');
  devices.pc=change(devices.pc,'pc',x=>x.profiles.plan.depth='deep');
  devices.phone=change(devices.phone,'phone',x=>x.profiles.bike.ambientSpeed='fast');
  assert(await sync('phone'));assert(await sync('pc'));assert(await sync('phone'));
  assert.equal(devices.pc.profiles.bike.ambientSpeed,'fast');assert.equal(devices.phone.profiles.plan.depth,'deep');
  assert.deepEqual(readAppearance(devices.pc),readAppearance(devices.phone));
  devices.phone=change(devices.phone,'phone',x=>{x.perSection=false;x.accent='navy'});
  assert(await sync('phone'));assert(await sync('pc'));
  assert.equal(devices.pc.perSection,false);assert.equal(devices.pc.profiles.plan.depth,'deep');
  assert.equal(devices.pc.accent,'navy');
  assert.equal(await sync('pc',{isEditing:()=>true}),false);
  await assert.rejects(sync('phone',{secret:'chave incorreta'}));
  assert(await sync('phone',{legacySecret:secret,secret:'nova-chave-teste'}));
  assert(await sync('pc',{secret:'nova-chave-teste'}));
  files[APPEARANCE_FILE].truncated=true;
  await assert.rejects(sync('pc'),/incompleta/);
  assert.equal(files[SYNC_FILE].content,'planning');
});

test('preferências antigas personalizadas vencem padrões sem revisão, empates convergem e recuperação não é sobrescrita',()=>{
  const legacy=readAppearance({accent:'plum',motion:'strong',ambientPalette:'auto'});
  const pristine=readAppearance({});
  assert.equal(mergeAppearance(legacy,pristine).fields['shared.accent'].value,'plum');
  assert.equal(mergeAppearance(pristine,legacy).fields['shared.ambientPalette'].value,'warm');
  const other=readAppearance({accent:'ruby'});
  assert.deepEqual(mergeAppearance(legacy,other),mergeAppearance(other,legacy));
  const edited=change(applyAppearance({},legacy),'remote',x=>{x.accent='teal';x.motion='off'});
  const state=readAppearance(edited),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  preserveAppearance(storage,legacy,state);
  assert.equal(JSON.parse(storage.getItem(APPEARANCE_RECOVERY)).fields['shared.accent'].value,'plum');
  preserveAppearance(storage,other,state);
  assert.equal(JSON.parse(storage.getItem(APPEARANCE_RECOVERY)).fields['shared.accent'].value,'plum');
  const restored=restoreAppearance(state,legacy,'pc');
  assert.equal(mergeAppearance(state,restored).fields['shared.accent'].value,'plum');
  assert(restored.fields['shared.accent'].counter>state.fields['shared.accent'].counter);
});
test('modo por guia legado sem perfil completo é recuperado sem apagar as cores',()=>{
  const look=readAppearance({perSection:true,accent:'coffee',profiles:{bike:{accent:'plum'}}});
  assert.equal(look.fields['bike.accent'].value,'plum');
  assert.equal(look.fields['plan.accent'].value,'coffee');
  assert.equal(look.fields['gym.accent'].value,'coffee');
});

test('Silhuetta recebe todos os ajustes visuais de outra instalação sem substituir as demais guias',async()=>{
 const files={[SYNC_FILE]:{content:'planning'}},adapter={async request(_,options={}){if(options.method==='PATCH')Object.assign(files,structuredClone(options.body.files));return {public:false,files:structuredClone(files)}}};
 const patch={accent:'ruby',motion:'strong',motionEffects:{ambient:true,brand:false},surface:'clear',blur:'deep',depth:'flat',rounding:'small',shortcuts:'hide',tabBar:'scroll',addButton:'full',density:'relaxed',titleSize:'large',ambientPalette:'aurora',ambientSpeed:'fast',taskTint:'none'};
 const devices={a:{perSection:true,profiles:{plan:{accent:'teal'},bike:{accent:'blue'},gym:{accent:'green'},silhuetta:patch}},b:{}};
 const sync=id=>syncAppearanceFile({adapter,gistId:'a'.repeat(32),secret:'teste-silhuetta-tema',read:()=>readAppearance(devices[id]),apply:data=>{devices[id]=applyAppearance(devices[id],data)}});
 assert(await sync('a'));assert(await sync('b'));
 for(const [k,v] of Object.entries(patch))if(k!=='motionEffects')assert.deepEqual(devices.b.profiles.silhuetta[k],v,k);
 assert.equal(devices.b.profiles.silhuetta.motionEffects.ambient,true);assert.equal(devices.b.profiles.silhuetta.motionEffects.brand,false);
 assert.equal(devices.b.profiles.bike.accent,'blue');assert.equal(devices.b.profiles.gym.accent,'green');
});

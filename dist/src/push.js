import {readAlerts,BIKE_ITEM,BIKE_KEY} from './bike.js';
import {canonical} from './sync/merge.js';
import {visibleItems,openItem} from './domain.js';
import {zonedInstant,validTime,reminderSignature,dateInZone,addDays} from './planning.js';
export const PUSH_KEY='entrelinhas-vida:push:v1';
export const PUSH_ITEMS_KEY='entrelinhas-vida:push-items:v1';
export function validateItemPush(value){
  if(!value||!['default','off','custom'].includes(value.mode))throw Error('Escolha uma opção de notificação.');
  if(value.mode==='custom'&&![0,5,15,30,60,180,1440].includes(value.minutes))throw Error('Escolha uma antecedência válida.');
  return value.mode==='custom'?{mode:'custom',minutes:value.minutes}:{mode:value.mode};
}
export function loadItemPush(storage){try{const raw=JSON.parse(storage.getItem(PUSH_ITEMS_KEY)||'{}');if(!raw||Array.isArray(raw)||typeof raw!=='object'||Object.keys(raw).length>20000)throw Error();const result={};for(const [id,value] of Object.entries(raw)){if(['__proto__','constructor','prototype'].includes(id)||id.length>100)throw Error();result[id]=validateItemPush(value)}return result}catch{throw Error('Não foi possível ler os ajustes de notificações por tarefa. Os dados foram preservados; recupere essas preferências antes de atualizar o push.')}}
export const pushDefaults=()=>({minutes:15,defaultTime:'09:00',priorities:['urgent','high','normal','low'],priorityMinutes:{urgent:15,high:15,normal:15,low:15},includeItems:true,includeSubitems:true,includeBike:true,receiveShared:false,areas:[],atDeadline:false,quietEnabled:false,quietStart:'22:00',quietEnd:'08:00',private:false,silent:false,sticky:false});
export function validatePushOptions(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Confira as opções das notificações.');
  const defaults=pushDefaults(),o={...defaults,...value,priorityMinutes:{...defaults.priorityMinutes,...value.priorityMinutes}};
  if(!o.quietEnabled){if(!validTime(o.quietStart))o.quietStart=defaults.quietStart;if(!validTime(o.quietEnd))o.quietEnd=defaults.quietEnd;}
  const allowed=[0,5,15,30,60,180,1440],priorities=defaults.priorities;
  if(!allowed.includes(o.minutes)||!validTime(o.defaultTime)||!validTime(o.quietStart)||!validTime(o.quietEnd))throw Error('Confira a antecedência e os horários dos avisos.');
  for(const key of ['includeItems','includeSubitems','includeBike','receiveShared','atDeadline','quietEnabled','private','silent','sticky'])if(typeof o[key]!=='boolean')throw Error('Confira as opções das notificações.');
  if(!Array.isArray(o.priorities)||!o.priorities.length||new Set(o.priorities).size!==o.priorities.length||o.priorities.some(x=>!priorities.includes(x)))throw Error('Selecione pelo menos uma prioridade.');
  if(!Array.isArray(o.areas)||o.areas.length>500||new Set(o.areas).size!==o.areas.length||o.areas.some(x=>typeof x!=='string'||!x||x.length>200))throw Error('Confira as áreas selecionadas.');
  if(!o.includeItems&&!o.includeSubitems)throw Error('Selecione itens, subitens ou ambos.');
  if(o.quietEnabled&&o.quietStart===o.quietEnd)throw Error('O início e o fim do período silencioso precisam ser diferentes.');
  for(const priority of priorities){if(!value.priorityMinutes)o.priorityMinutes[priority]=o.minutes;if(!allowed.includes(o.priorityMinutes[priority]))throw Error('Confira a antecedência de cada prioridade.');}
  return structuredClone(Object.fromEntries(Object.keys(defaults).map(key=>[key,o[key]])));
}
const quietFormatters=new Map();
function outsideQuiet(at,o,zone){
  if(!o.quietEnabled)return at;
  if(!quietFormatters.has(zone))quietFormatters.set(zone,new Intl.DateTimeFormat('en',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  const parts=Object.fromEntries(quietFormatters.get(zone).formatToParts(at).map(x=>[x.type,x.value])),time=parts.hour+':'+parts.minute;
  const overnight=o.quietStart>o.quietEnd,inside=overnight?(time>=o.quietStart||time<o.quietEnd):(time>=o.quietStart&&time<o.quietEnd);
  if(!inside)return at;
  const date=addDays(dateInZone(new Date(at),zone),overnight&&time>=o.quietStart?1:0);
  return zonedInstant(date,o.quietEnd,zone);
}
export function pushScheduleDetails(state,prefs,options,now=Date.now(),overrides={},alerts=[]){
  const o=validatePushOptions(options),entries=[],excluded=[],retry=[];
  for(const t of visibleItems(state)){
    const skip=reason=>excluded.push({item:t.id,reason});
    const override=overrides[t.id]?validateItemPush(overrides[t.id]):{mode:'default'};
    if(!openItem(t)){skip('closed');continue}
    if(!t.date){skip('undated');continue}
    if(override.mode==='off'){skip('muted');continue}
    if(!o.priorities.includes(t.priority)){skip('priority');continue}
    if(t.parentId?!o.includeSubitems:!o.includeItems){skip('type');continue}
    if(o.areas.length&&!o.areas.includes(t.areaId)){skip('area');continue}
    let due;try{due=zonedInstant(t.date,t.time||o.defaultTime,prefs.timeZone)}catch{skip('invalid-time');continue}
    const leads=override.mode==='custom'?[override.minutes]:[...new Set([o.priorityMinutes[t.priority],...(o.atDeadline?[0]:[])])];
    const emitted=new Set(),before=entries.length;let invalidTime=false;
    for(const lead of leads){
      const at=due-lead*60000,dismissal=prefs.dismissals[t.id];
      const deferred=dismissal?.signature===reminderSignature(t,prefs.timeZone)?Math.max(at,dismissal.until):at;
      let sendAt;try{sendAt=outsideQuiet(deferred,o,prefs.timeZone)}catch{invalidTime=true;continue}
      // Keep the original tag so a lead already sent cannot fire twice.
      const original=sendAt;
      if(sendAt<now-60000&&due>=now&&leads.length===1)sendAt=outsideQuiet(due,o,prefs.timeZone);
      if(emitted.has(sendAt))continue;
      emitted.add(sendAt);
      if(sendAt<now-3600000)continue;
      (sendAt<now-60000?retry:entries).push({tag:JSON.stringify([t.id,t.date,t.time,o.defaultTime,prefs.timeZone,original]),item:t.id,title:o.private?'Você tem uma tarefa para acompanhar.':t.title,at:sendAt,silent:o.silent,sticky:o.sticky});
    }
    if(entries.length===before)skip(invalidTime?'invalid-time':'past');
  }
  if(o.includeBike)for(const a of alerts){
    const at=outsideQuiet(a.at,o,prefs.timeZone);
    if(at<now-3600000)continue;
    (at<now-60000?retry:entries).push({tag:JSON.stringify([BIKE_ITEM,a.id,at]),item:BIKE_ITEM,title:o.private?'Você tem um lembrete.':a.title,at,silent:o.silent,sticky:o.sticky});
  }
  if(entries.length>5000)throw Error('Há mais de 5.000 avisos programados. Reduza as áreas, prioridades ou avisos adicionais.');
  return {retry,entries:entries.sort((a,b)=>a.at-b.at||a.item.localeCompare(b.item)),excluded};
}
export const pushSchedule=(...args)=>pushScheduleDetails(...args).entries;
export function keyBytes(key){return Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
export async function noticeHash(text){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export function planHash({entries,retry}){
  return noticeHash(canonical([entries.filter(e=>e.item!==BIKE_ITEM),retry.filter(e=>e.item!==BIKE_ITEM)]));
}
export function noticeProfile(options,prefs,overrides){
  return {options:validatePushOptions(options),timeZone:prefs.timeZone,dismissals:prefs.dismissals||{},overrides};
}
export class PushClient{
  constructor({storage,target=window,server,getState,getPreferences,blocked=()=>false,onChange=()=>{}}){Object.assign(this,{storage,target,server,getState,getPreferences,blocked,onChange});this.data=null;this.error='';this.pending=false;this.verified=false;this.tail=Promise.resolve();this.fingerprint='';try{this.data=JSON.parse(storage.getItem(PUSH_KEY)||'null')}catch{this.error='Não foi possível ler a configuração push.'}}
  supported(){return this.target.isSecureContext&&!!this.target.navigator?.serviceWorker&&!!this.target.PushManager&&!!this.target.Notification}
  get active(){return !!this.data?.token&&this.data.confirmed===true}
  options(){try{return validatePushOptions(this.data?.options||pushDefaults())}catch{this.error='As preferências de notificações precisam ser salvas novamente.';return pushDefaults()}}
  async unlink(){
    if(!this.data?.link)return;
    const result=await this.request('/unlink',{});
    if(!result?.ok)throw Error('Não foi possível remover o vínculo dos avisos.');
    this.persist({...this.data,link:null});
    this.previous=null;this.fingerprint='';this.verified=false;
  }
  async saveOptions(options){return this.queue(async()=>{const next={...this.data,options:validatePushOptions(options)};if(next.link&&!next.options.receiveShared){await this.unlink();next.link=null}this.persist(next);if(next.token){try{await this.upload(true)}catch(error){this.verified=false;this.error='Preferências salvas neste aparelho, mas não foi possível atualizar o servidor. A fila anterior ainda pode gerar avisos. Tente novamente.';this.onChange();throw Error(this.error)}}this.onChange()})}
  // Device-local diagnostics never include payloads, server responses or credentials.
  diagnostics(){
    try{
      const value=JSON.parse(this.storage.getItem(PUSH_KEY+':diagnostics')||'null');
      if(Array.isArray(value?.failures))return value;
    }catch{}
    return {failures:[]};
  }
  recordAttempt(path,at,error){
    try{
      const next=this.diagnostics();
      next.at=at;
      if(error){
        const kind=path==='/test'?'test':path==='/config'?'config':'schedule';
        const code=Number.isInteger(error.status)?error.status:error.name==='TimeoutError'?'timeout':'network';
        const last=next.failures[0];
        if(last?.kind===kind&&last.code===code&&at-last.at<60000)next.failures.shift();
        next.failures=[{kind,code,at},...next.failures].slice(0,3);
      }
      this.storage.setItem(PUSH_KEY+':diagnostics',JSON.stringify(next));
    }catch{} // Logging must not affect the schedule.
  }
  async request(path,body,token,method){
    const at=Date.now();
    try{
      const result=await this.sendRequest(path,body,token,method);
      this.recordAttempt(path,at);
      return result;
    }catch(error){
      this.recordAttempt(path,at,error);
      throw error;
    }
  }
  async sendRequest(path,body,token=this.data?.token,method='POST'){
    const serialized=body===undefined?undefined:JSON.stringify(body);
    // Keep small schedule updates alive if Android closes the page during upload.
    const bytes=serialized?new TextEncoder().encode(serialized).length:0;
    if(bytes>1500000)throw Object.assign(Error('A agenda ultrapassa 1,5 MB. Reduza a seleção de tarefas. A fila anterior foi mantida.'),{status:413});
    const keepalive=path==='/schedule'&&bytes<=32768;
    const response=await this.target.fetch(this.server+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},keepalive,...(serialized===undefined?{}:{body:serialized}),signal:AbortSignal.timeout(20000),cache:'no-store',credentials:'omit'});
    if(!response.ok){const error=Error(response.status===412?'O serviço recusou a inscrição. Reative as notificações neste aparelho.':response.status===410?'Este registro foi desativado. Ative novamente para registrar o aparelho.':'Não foi possível atualizar as notificações ('+response.status+'). Tente novamente.');error.status=response.status;throw error;}
    return response.json();
  }
  persist(data){const raw=JSON.stringify(data);this.storage.setItem(PUSH_KEY,raw);if(this.storage.getItem(PUSH_KEY)!==raw)throw Error('Não foi possível salvar as notificações neste aparelho.');this.data=data}
  queue(fn){
    const run=()=>{
      const locks=this.target.navigator?.locks;
      if(!locks)return fn();
      return locks.request(PUSH_KEY,()=>{
        this.reload();
        return fn();
      });
    };
    const result=this.tail.then(run,run);this.tail=result.catch(()=>{});return result}
  reload(){
    const next=JSON.parse(this.storage.getItem(PUSH_KEY)||'null');
    if(next?.token!==this.data?.token||next?.lastSchedule?.revision!==this.data?.lastSchedule?.revision){
      this.fingerprint='';this.previous=null;this.verified=false;this.checked=0;
    }
    this.data=next;
  }
  bindRenewal(){
    const controller=this.target.navigator?.serviceWorker?.controller;
    if(!controller||controller===this.controller&&this.bound===this.data.token)return;
    controller.postMessage({type:'retomar-push-bind',server:this.server,token:this.data.token});
    this.controller=controller;this.bound=this.data.token;
  }
  async registration(){
    let timer;
    try{
      return await Promise.race([this.target.navigator.serviceWorker.ready,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Serviço de notificações indisponível. Reabra o Retomar.')),8000);
      })]);
    }finally{clearTimeout(timer)}
  }
  async checkSubscription(rejected=false){
    const sw=this.target.navigator?.serviceWorker;
    if(!sw?.ready)return;
    if(this.target.Notification?.permission&&this.target.Notification.permission!=='granted'){
      throw Error('Permita as notificações no navegador e reative neste aparelho.');
    }
    if(!rejected&&this.checked>Date.now()-300000&&(!this.data.subscription?.expirationTime||this.data.subscription.expirationTime>Date.now()))return;
    const reg=await this.registration();
    let sub=await reg.pushManager.getSubscription();
    if(rejected||!sub||sub.expirationTime&&sub.expirationTime<=Date.now()){
      if(this.target.Notification?.permission!=='granted')throw Error('Reative as notificações neste aparelho.');
      const config=await this.request('/config',undefined,null,'GET');
      if(sub&&(!rejected||sub.endpoint===this.data.subscription?.endpoint))await sub.unsubscribe();
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(config.publicKey)}).catch(()=>{throw Error('Inscrição expirada. Reative as notificações neste aparelho.')});
    }
    const current=sub.toJSON();
    if(JSON.stringify(current)!==JSON.stringify(this.data.subscription)){
      this.fingerprint='';this.previous=null;this.verified=false;
      this.persist({...this.data,subscription:current,confirmed:false});
    }
    this.checked=Date.now();
  }
  async enable(options){return this.queue(async()=>{
    if(!this.server)throw Error('O serviço push ainda não está ativado. Os lembretes dentro do app continuam funcionando.');
    if(!this.supported())throw Error('Este navegador não oferece notificações push. Abra no Chrome atualizado.');
    options=validatePushOptions(options);
    const permission=await this.target.Notification.requestPermission();
    if(permission!=='granted')throw Error('Permissão de notificações não concedida. Você pode alterá-la nas configurações do navegador.');
    const config=await this.request('/config',undefined,null,'GET');
    const registration=await this.registration();
    let subscription=await registration.pushManager.getSubscription();
    if(subscription?.expirationTime&&subscription.expirationTime<=Date.now()){await subscription.unsubscribe();subscription=null}
    subscription||=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(config.publicKey)});
    const prior=this.data,token=prior?.token||this.target.crypto.randomUUID()+this.target.crypto.randomUUID();
    const next={...prior,token,options,subscription:subscription.toJSON(),confirmed:false};
    // Persist the capability before sending anything, so a failed save leaves no orphan server record.
    this.persist(next);this.checked=Date.now();
    try{try{await this.upload(true)}catch(error){if(error.status!==410)throw error;this.persist({...this.data,token:this.target.crypto.randomUUID()+this.target.crypto.randomUUID(),confirmed:false});await this.upload(true)}this.error='';this.onChange()}catch(error){this.error=error.message;this.onChange();throw error}
  })}
  async upload(force=false,repair=true,guard=null){if(!this.data?.token||!this.server)return;
    if(this.blocked())throw Error('Recupere os dados locais antes de atualizar os avisos. A agenda anterior foi preservada.');
    if(this.target.navigator?.serviceWorker?.ready)await this.checkSubscription();
    if(this.blocked())throw Error('Aguardando recuperação dos dados locais.');
    const now=Date.now(),state=this.getState(),prefs=this.getPreferences();
    const bike=this.storage.getItem(BIKE_KEY),items=this.storage.getItem(PUSH_ITEMS_KEY);
    const options=validatePushOptions(this.data.options||pushDefaults());
    const key=JSON.stringify([state.clock,state.updatedAt,prefs,options,this.data.backgroundTestAt]);
    const old=this.cache;
    const refresh=now-(this.data.lastSchedule?.at||0)>900000;
    if(!force&&!refresh&&!this.error&&this.verified&&this.fingerprint&&old?.state===state&&old.key===key&&old.bike===bike&&old.items===items&&old.now<=now&&old.until>now)return;
    const alerts=old&&old.bike===bike?old.alerts:readAlerts({getItem:()=>bike},true);
    const overrides=loadItemPush({getItem:()=>items});
    const {entries,retry}=pushScheduleDetails(state,prefs,options,now,overrides,alerts);
    const link=this.data.link;
    let shared={};
    if(link){
      const signature=await noticeHash(canonical(noticeProfile(options,prefs,overrides)));
      if(signature===link.signature&&options.receiveShared){
        shared={sharing:await noticeHash(link.grant),plan:await planHash({entries,retry})};
      }
    }
    const testAt=this.data.backgroundTestAt;
    if(Number.isSafeInteger(testAt)&&testAt>=now-3600000){
      (testAt>=now-60000?entries:retry).push({tag:'retomar-prova-'+testAt,item:'retomar-prova',title:'Teste com o Retomar fechado',at:testAt,silent:options.silent,sticky:options.sticky});
    }
    if(entries.length>5000)throw Error('A agenda comporta até 5.000 avisos. Reduza a seleção antes de testar.');
    const until=Math.min(now+60000,...entries.map(e=>e.at+60001));
    this.cache={state,key,bike,alerts,items,until,now};
    const body={...shared,subscription:this.data.subscription,entries,retry,silent:options.silent,sticky:options.sticky};
    const fingerprint=JSON.stringify(body);
    if(!force&&!refresh&&this.verified&&!this.error&&fingerprint===this.fingerprint){this.bindRenewal();return}
    const current=new Map(entries.map(e=>[e.tag,JSON.stringify(e)]));
    for(const e of retry)current.set(e.tag,null);
    const last=this.data.lastSchedule;
    if(link)body.guard=guard||last?.revision;
    let payload=body;
    if(!force&&last?.revision&&this.previous&&this.previous.revision===last.revision){
      const removed=[...this.previous.map.keys()].filter(tag=>!current.has(tag));
      const changed=entries.filter(e=>this.previous.map.get(e.tag)!==current.get(e.tag));
      const patch={...body,base:last.revision,removed,entries:changed};
      if(JSON.stringify(patch).length<fingerprint.length)payload=patch;
    }
    this.pending=true;this.onChange();
    try{
      // A second tab can reuse a recent acknowledgment without storing task titles twice.
      const digest=this.target.crypto?.subtle&&this.target.navigator?.locks
        ?Array.from(new Uint8Array(await this.target.crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint)))).join('-')
        :null;
      if(!force&&!this.error&&digest&&last?.digest===digest&&this.data.confirmed&&now-last.at<60000){
        this.previous={revision:last.revision,map:current};
        this.verified=true;this.fingerprint=fingerprint;this.error='';this.bindRenewal();
        return;
      }
      let result;
      try{result=await this.request('/schedule',payload)}
      catch(error){
        if(error.status===412&&repair&&this.target.navigator?.serviceWorker?.ready){
          await this.checkSubscription(true);
          return await this.upload(true,false,guard);
        }
        if(error.status===409&&link){
          this.previous=null;
          throw Error('A fila mudou em outro aparelho. Sincronize o planejamento para conferir os avisos.');
        }
        if(payload===body||![409,413].includes(error.status))throw error;
        this.previous=null;
        if(error.status===409)throw Error('A agenda mudou em outra janela. Atualização pendente.');
        result=await this.request('/schedule',body);
      }
      if(shared.sharing&&!result?.linked)throw Error('O servidor não confirmou o vínculo entre aparelhos.');
      if(result?.ok!==true)throw Error('O servidor não confirmou o agendamento. Tente novamente.');
      const count=Number.isSafeInteger(result.count)?result.count:entries.length;
      const nextAt=Object.hasOwn(result,'nextAt')?result.nextAt:entries.length?Math.min(...entries.map(e=>e.at)):null;
      this.persist({...this.data,link:shared.sharing?{...link,confirmed:true}:null,confirmed:true,lastSchedule:{at:Date.now(),count,nextAt,revision:result.revision,digest}});
      this.previous={revision:result.revision,map:current};
      this.fingerprint=fingerprint;this.verified=true;this.error='';
      this.bindRenewal();
    }finally{this.pending=false;this.onChange()}
  }
  sync(){
    if(!this.data?.token)return Promise.resolve();
    if(this.scheduled)return this.scheduled;
    this.scheduled=this.queue(async()=>{
      this.scheduled=null;
      if(this.data?.token)await this.upload();
    }).catch(error=>{
      this.scheduled=null;this.verified=false;
      if(this.error!==error.message){this.error=error.message;this.onChange()}
    });
    return this.scheduled;
  }
  disable(){return this.queue(async()=>{if(!this.data?.token)return;
    // Delete server schedule before forgetting the device capability.
    const result=await this.request('/schedule',undefined,undefined,'DELETE');if(result?.ok!==true)throw Error('O servidor não confirmou o cancelamento. Tente novamente.');
    const options=this.options(),retired=this.data.link?await noticeHash(this.data.token):null;
    this.persist(retired?{options,retired}:{options});
    this.previous=null;this.cache=null;this.checked=0;this.bound=null;
    this.target.navigator?.serviceWorker?.controller?.postMessage({type:'retomar-push-unbind'});
    const registration=await this.registration();
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    this.fingerprint='';this.verified=false;this.error='';this.onChange();
  })}
  backgroundTest(){return this.queue(async()=>{
    if(!this.active)throw Error('Ative as notificações primeiro.');
    const now=Date.now(),pending=this.data.backgroundTestAt;
    const at=pending>now?pending:now+120000;
    const prior=this.data;this.persist({...prior,backgroundTestAt:at});
    try{await this.upload(true)}catch(error){this.persist(prior);this.error=error.message;this.onChange();throw error}
    return at;
  })}
  test(){return this.queue(async()=>{if(!this.active)throw Error('Ative as notificações primeiro.');await this.upload();let result;
    try{result=await this.request('/test',{})}catch(error){
      if(error.status!==412)throw error;
      await this.checkSubscription(true);await this.upload(true,false);
      throw Error('Inscrição renovada. Repita o teste em um minuto.');
    }if(result?.ok!==true)throw Error('O serviço não confirmou o envio do teste.');this.persist({...this.data,lastTestAcceptedAt:Date.now()});this.onChange()})}
}

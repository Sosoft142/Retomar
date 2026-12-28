export const APP_ID='entrelinhas-vida';
export const SCHEMA_VERSION=5;
export const LEGACY_COLORS=['#687c61','#9a7456','#787194','#a16162','#587e91','#a28a45'];
export const PALETTE=[['#14b8a6','Turquesa'],['#3b82f6','Azul vivo'],['#8b5cf6','Violeta'],['#ec4899','Rosa'],['#f97316','Laranja'],['#eab308','Amarelo'],['#22c55e','Verde'],['#06b6d4','Ciano'],['#6366f1','Índigo'],['#d946ef','Fúcsia'],['#ef4444','Vermelho'],['#84cc16','Lima'],['#0d9488','Petróleo'],['#2563eb','Cobalto'],['#a855f7','Ametista'],['#f43f5e','Coral']];
export const COLORS=PALETTE.map(([c])=>c);
export const PRIORITIES=[{id:'urgent',label:'Urgente',symbol:'!!'},{id:'high',label:'Alta',symbol:'↑'},{id:'normal',label:'Normal',symbol:'•'},{id:'low',label:'Baixa',symbol:'↓'}];
export const STATUS_LABELS={pending:'Pendente',doing:'Em andamento',done:'Concluído',canceled:'Cancelado'};
export const STATUSES=['pending','doing','done','canceled'];
export const uid=()=>{if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`};
export function initialState(){return {appId:APP_ID,schemaVersion:SCHEMA_VERSION,datasetId:'principal',clock:0,updatedAt:new Date().toISOString(),areas:Object.fromEntries(['Pessoal','Estudos','Saúde','Casa','Trabalho','Finanças'].map((name,i)=>{const id=uid();return [id,{id,name,color:COLORS[i],order:i,deleted:false,revision:{counter:0,deviceId:'initial'}}]})),items:{}}}
export function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v&&v>='1900-01-01'&&v<='2200-12-31'}
const str=(v,max=5000)=>typeof v==='string'&&v.length<=max;
export const hasVisibleText=value=>typeof value==='string'&&value.replace(/[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cs}]/gu,'').length>0;
export const areaNameKey=name=>name.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
const shape=(value,keys)=>record(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const ROOT_KEYS=['appId','schemaVersion','datasetId','clock','updatedAt','areas','items'];
const AREA_KEYS=['id','name','color','order','deleted','revision'];
const ITEM_KEYS=['id','title','notes','areaId','parentId','date','time','status','priority','order','createdAt','updatedAt','deleted','archived','revision'];
const rev=r=>shape(r,['counter','deviceId'])&&Number.isSafeInteger(r.counter)&&r.counter>=0&&str(r.deviceId,100)&&hasVisibleText(r.deviceId);
// Unidades de conflito: prazo e posicionamento são indivisíveis para preservar invariantes.
export const ITEM_GROUPS=Object.freeze({
  title:['title'],notes:['notes'],schedule:['date','time'],status:['status'],
  priority:['priority'],placement:['parentId','areaId','order'],archived:['archived'],
  color:['color'],lifecycle:['deleted']
});
export function compareRevision(a,b){return a.counter-b.counter||(a.deviceId<b.deviceId?-1:a.deviceId>b.deviceId?1:0)}
export const fieldRevision=(item,group)=>item.fieldRevisions?.overrides[group]??item.fieldRevisions?.base??item.revision;
function validFieldRevisions(t){
  if(!Object.hasOwn(t,'fieldRevisions'))return true;
  const f=t.fieldRevisions;
  return shape(f,['base','overrides'])&&rev(f.base)&&compareRevision(f.base,t.revision)<=0&&record(f.overrides)&&
    Object.entries(f.overrides).every(([group,r])=>Object.hasOwn(ITEM_GROUPS,group)&&rev(r)&&compareRevision(r,t.revision)<=0);
}
// Codificação esparsa e determinística: uma revisão de base + apenas as exceções.
export function setFieldRevisions(item,clocks){
  const counts=new Map();
  for(const group of Object.keys(ITEM_GROUPS)){
    const r=clocks[group],key=JSON.stringify([r.counter,r.deviceId]),entry=counts.get(key);
    if(entry)entry.count++;else counts.set(key,{r,count:1});
  }
  const base=[...counts.values()].sort((a,b)=>b.count-a.count||compareRevision(b.r,a.r))[0].r;
  const overrides=Object.fromEntries(Object.keys(ITEM_GROUPS).filter(g=>compareRevision(clocks[g],base)!==0).map(g=>[g,clocks[g]]));
  if(!Object.keys(overrides).length&&compareRevision(base,item.revision)===0)delete item.fieldRevisions;
  else item.fieldRevisions={base,overrides};
  return item;
}
// O token inclui todos os relógios, inclusive alterações combinadas que não
// aumentam a revisão agregada, e os valores efetivos (inclusive a área herdada).
// O token fica em memória nas ações/formulários, nunca é persistido.
export const itemRevisionKey=t=>t?JSON.stringify([t.revision.counter,t.revision.deviceId,...Object.keys(ITEM_GROUPS).map(g=>{const r=fieldRevision(t,g);return [r.counter,r.deviceId,...ITEM_GROUPS[g].map(k=>Object.hasOwn(t,k)?[t[k]]:[])]})]):null;
export function stampItemChanges(item,previous,revision,updatedAt){
  const clocks=Object.fromEntries(Object.entries(ITEM_GROUPS).map(([group,fields])=>[
    group,!previous||fields.some(k=>item[k]!==previous[k]&&!(k==='areaId'&&item.parentId&&item.parentId===previous.parentId))
      ?revision:fieldRevision(previous,group)
  ]));
  item.revision=revision;item.updatedAt=updatedAt;return setFieldRevisions(item,clocks);
}
const validItemShape=t=>record(t)&&shape(t,[...ITEM_KEYS,...(Object.hasOwn(t,'color')?['color']:[]),...(Object.hasOwn(t,'fieldRevisions')?['fieldRevisions']:[])])&&
  (!Object.hasOwn(t,'color')||(typeof t.color==='string'&&(t.color===''||/^#[0-9a-f]{6}$/i.test(t.color))));
const safeId=id=>str(id,100)&&id&&!/[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cs}]/u.test(id)&&!['__proto__','constructor','prototype'].includes(id);
export function validateState(s){
  if(!s||s.appId!==APP_ID)throw Error('Este arquivo não é um backup do Retomar.');
  if(s.schemaVersion!==SCHEMA_VERSION)throw Error('A versão deste backup é incompatível. Preserve o arquivo e use uma versão compatível do aplicativo.');
  if(!shape(s,ROOT_KEYS))throw Error('A estrutura do backup contém campos ausentes ou não reconhecidos. Preserve o arquivo original.');
  if(s.datasetId!=='principal'||!Number.isSafeInteger(s.clock)||s.clock<0||!str(s.updatedAt,50)||!Number.isFinite(Date.parse(s.updatedAt)))throw Error('Os metadados do backup são inválidos.');
  for(const key of ['areas','items'])if(!record(s[key]))throw Error('A estrutura do backup é inválida.');
  const areas=Object.entries(s.areas),items=Object.entries(s.items);if(areas.length>500||items.length>20000)throw Error('O arquivo excede os limites desta versão.');
  const ids=new Set();let maxClock=0;
  for(const [id,a] of areas){if(!safeId(id)||ids.has(id)||!shape(a,AREA_KEYS)||a.id!==id||!str(a.name,60)||!hasVisibleText(a.name)||![...COLORS,...LEGACY_COLORS].includes(a.color)||!Number.isSafeInteger(a.order)||a.order<0||typeof a.deleted!=='boolean'||!rev(a.revision))throw Error('Há uma área inválida no backup.');ids.add(id);maxClock=Math.max(maxClock,a.revision.counter)}
  if(!areas.some(([,a])=>!a.deleted))throw Error('O planejamento precisa de pelo menos uma área.');
  for(const [id,t] of items){if(!safeId(id)||ids.has(id)||!validItemShape(t)||t.id!==id||!str(t.title,200)||!hasVisibleText(t.title)||!str(t.notes)||!STATUSES.includes(t.status)||!PRIORITIES.some(p=>p.id===t.priority)||!Number.isSafeInteger(t.order)||t.order<0||!str(t.date,10)||(t.date&&!validDate(t.date))||!str(t.time,5)||(t.time&&(!t.date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)))||typeof t.deleted!=='boolean'||typeof t.archived!=='boolean'||!rev(t.revision)||!validFieldRevisions(t)||!str(t.createdAt,50)||!Number.isFinite(Date.parse(t.createdAt))||!str(t.updatedAt,50)||!Number.isFinite(Date.parse(t.updatedAt))||!str(t.areaId,100)||(t.areaId!==''&&(!Object.hasOwn(s.areas,t.areaId)||(!t.deleted&&s.areas[t.areaId].deleted))))throw Error('Há um item inválido ou sem área correspondente no backup.');ids.add(id);maxClock=Math.max(maxClock,t.revision.counter)}
  for(const [,t] of items){
    if(!str(t.parentId,100)||(t.parentId&&!safeId(t.parentId)))throw Error('Há um vínculo de subitem inválido no backup.');
    if(!t.deleted&&t.parentId){const parent=s.items[t.parentId];if(!Object.hasOwn(s.items,t.parentId)||parent.deleted||parent.parentId||parent.id===t.id||parent.areaId!==t.areaId)throw Error('Há um subitem sem item principal válido ou em outra área no backup.');}
  }
  if(s.clock<maxClock)throw Error('As revisões do backup são inconsistentes.');return s;
}
export function migrateState(input){
  if(![1,2,3,4].includes(input?.schemaVersion))return validateState(input);
  const s=structuredClone(input),legacy=s.schemaVersion;s.schemaVersion=SCHEMA_VERSION;
  // A migração conserva identidade e revisões. O mapa de cores é determinístico.
  if(legacy===1){for(const a of Object.values(s.areas||{})){const i=LEGACY_COLORS.indexOf(a?.color);if(i>=0)a.color=COLORS[i]}
    Object.values(s.items||{}).sort((a,b)=>String(a?.createdAt).localeCompare(String(b?.createdAt))||String(a?.id).localeCompare(String(b?.id))).forEach((t,i)=>{t.order=i});}
  if(legacy<4)for(const t of Object.values(s.items||{}))if(t&&typeof t==='object'){if(legacy<3&&t.parentId)throw Error('O backup declara uma versão antiga, mas contém vínculos de subitens. Preserve o arquivo original.');if(legacy<3)t.parentId='';if(Object.hasOwn(t,'archived')&&t.archived!==false)throw Error('O backup antigo contém arquivamento incompatível. Preserve o arquivo original.');t.archived=false;}
  // Registros antigos usam sua revisão original como base de todos os campos.
  if(Object.values(s.items||{}).some(t=>t&&Object.hasOwn(t,'fieldRevisions')))throw Error('O backup antigo contém revisões de campos incompatíveis. Preserve o arquivo original.');
  return validateState(s);
}
export const activeAreas=s=>Object.values(s.areas).filter(a=>!a.deleted).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
export const activeItems=s=>Object.values(s.items).filter(t=>!t.deleted);
export const isArchived=(s,t)=>t.archived===true||!!(t.parentId&&s.items[t.parentId]?.archived);
export const visibleItems=s=>activeItems(s).filter(t=>!isArchived(s,t));
// A busca filtra a lista, mas o progresso considera toda a área.
export function groupPlanningItems(state,items){
  const groups=new Map();
  for(const item of items){
    if(!groups.has(item.areaId))groups.set(item.areaId,{items:[],done:0,total:0});
    groups.get(item.areaId).items.push(item);
  }
  for(const item of visibleItems(state)){
    const group=groups.get(item.areaId);
    if(!group||item.parentId||item.status==='canceled')continue;
    group.total++;
    if(item.status==='done')group.done++;
  }
  return groups;
}

export const archivedItems=s=>activeItems(s).filter(t=>isArchived(s,t));
export function setArchived(s,id,archived,deviceId,expectedRevision){
  const t=s.items[id];if(!t||t.deleted)throw Error('Esta tarefa não está mais disponível.');
  if(typeof archived!=='boolean')throw Error('Arquivamento inválido.');
  if(!archived&&t.parentId&&s.items[t.parentId]?.archived)throw Error('Restaure primeiro o item principal para exibir este subitem.');
  return updateItem(s,id,{archived,...(expectedRevision?{expectedRevision}:{})},deviceId);
}
export function completedToArchive(s,items=visibleItems(s)){
  const pendingParents=new Set(visibleItems(s).filter(t=>t.parentId&&t.status!=='done').map(t=>t.parentId));
  return items.filter(t=>!t.deleted&&!isArchived(s,t)&&t.status==='done'&&!pendingParents.has(t.id));
}
export const rootItems=s=>activeItems(s).filter(t=>!t.parentId);
export const subitemsOf=(s,id)=>activeItems(s).filter(t=>t.parentId===id);
export const openItem=t=>t.status==='pending'||t.status==='doing';
export function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export function stamp(s,deviceId){if(s.clock>=Number.MAX_SAFE_INTEGER)throw Error('O limite de revisões foi atingido. Exporte uma cópia dos dados.');return {counter:++s.clock,deviceId}}
export function updateItem(s,id,fields,deviceId){
  const prev=s.items[id];if(prev?.deleted)throw Error('Este item foi excluído em outra janela.');
  if(prev&&fields.expectedRevision&&itemRevisionKey(prev)!==fields.expectedRevision)throw Error('Este item mudou em outra janela. Feche e abra o formulário para conferir a versão atual.');
  const data={...fields};delete data.expectedRevision;
  const parentId=data.parentId??prev?.parentId??'';
  if(typeof parentId!=='string')throw Error('Escolha um item principal válido.');
  let areaId=data.areaId??prev?.areaId??'';
  if(parentId){const parent=s.items[parentId];if(!Object.hasOwn(s.items,parentId)||parent.deleted||parent.parentId||parent.id===id||parent.archived&&(!prev||prev.parentId!==parentId))throw Error('O item principal não está mais disponível ou não pode receber subitens.');if(subitemsOf(s,id).length)throw Error('Um item que já tem subitens não pode virar subitem.');areaId=parent.areaId;}
  const changedParent=!!prev&&prev.parentId!==parentId;
  let order=data.order??(prev&&!changedParent?prev.order:prev?Math.max(-1,...activeItems(s).filter(t=>t.id!==id&&t.parentId===parentId).map(t=>t.order))+1:0);
  if(!prev&&data.order===undefined){const siblings=activeItems(s).filter(t=>t.parentId===parentId).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));siblings.forEach((item,index)=>{const next=index+1;if(item.order!==next){const before={...item};item.order=next;stampItemChanges(item,before,stamp(s,deviceId),new Date().toISOString())}});order=0}
  const now=new Date().toISOString();
  s.items[id]=stampItemChanges({id,archived:false,createdAt:prev?.createdAt||now,...prev,...data,parentId,areaId,order,deleted:false},prev,stamp(s,deviceId),now);
  // A área do subitem é uma cópia derivada do pai, não uma edição do seu conteúdo.
  if(!parentId&&prev&&prev.areaId!==areaId)for(const child of subitemsOf(s,id))child.areaId=areaId;
  return s.items[id];
}
export function deleteItem(s,id,deviceId){
  const t=s.items[id];if(!t||t.deleted)throw Error('Este item já foi excluído.');
  const children=subitemsOf(s,id),now=new Date().toISOString();
  for(const item of [t,...children]){const before={...item};item.deleted=true;stampItemChanges(item,before,stamp(s,deviceId),now);}
  return {...structuredClone(t),subitems:children.map(x=>structuredClone(x))};
}
export function undoDelete(s,deleted,deviceId){
  const markers=[deleted,...(deleted.subitems||[])];
  for(const marker of markers){const t=s.items[marker.id];if(!t?.deleted||itemRevisionKey(t)!==itemRevisionKey(marker))throw Error('O item ou seus subitens receberam outra alteração e não podem ser restaurados por esta ação.');}
  for(const marker of markers){const t=s.items[marker.id],before={...t};if(s.areas[t.areaId]?.deleted)t.areaId=activeAreas(s)[0].id;const parent=s.items[t.parentId];if(t.parentId&&(!parent||parent.deleted||parent.parentId))t.parentId='';if(t.parentId)t.areaId=parent.areaId;t.deleted=false;stampItemChanges(t,before,stamp(s,deviceId),new Date().toISOString());}
}
export function removeArea(s,id,target,deviceId){const a=s.areas[id];if(!a||a.deleted)throw Error('Esta área já foi removida.');if(activeAreas(s).length<2)throw Error('Mantenha pelo menos uma área.');const linked=rootItems(s).filter(t=>t.areaId===id);if(linked.length&&(!s.areas[target]||s.areas[target].deleted||target===id))throw Error('Escolha uma área para receber os itens.');for(const t of linked)updateItem(s,t.id,{areaId:target},deviceId);a.deleted=true;a.revision=stamp(s,deviceId)}
export function reorderAreas(s,id,beforeId,deviceId){const list=activeAreas(s),moving=list.find(a=>a.id===id);if(!moving)throw Error('Esta área não está mais disponível.');const rest=list.filter(a=>a.id!==id);const at=beforeId?rest.findIndex(a=>a.id===beforeId):-1;rest.splice(at<0?rest.length:at,0,moving);rest.forEach((a,i)=>{if(a.order!==i){a.order=i;a.revision=stamp(s,deviceId)}})}
export function moveItem(s,id,{beforeId=null,areaId,priority,parentId,expectedRevision}={},deviceId){
  const t=s.items[id];if(!t||t.deleted)throw Error('Este item não está mais disponível.');
  if(expectedRevision&&itemRevisionKey(t)!==expectedRevision)throw Error('Este item mudou em outra janela. Reabra a organização para conferir a versão atual.');
  if(isArchived(s,t))throw Error('Restaure a tarefa antes de reorganizar.');
  areaId=areaId??t.areaId;if(parentId===undefined)parentId=t.parentId&&areaId!==t.areaId?'':t.parentId;
  if(parentId){const parent=s.items[parentId];if(!parent||parent.deleted||parent.parentId||parent.id===id)throw Error('Escolha um item principal válido.');areaId=parent.areaId;}
  if(areaId!==''&&(!s.areas[areaId]||s.areas[areaId].deleted))throw Error('A área de destino não está mais disponível.');
  if(priority&&!PRIORITIES.some(p=>p.id===priority))throw Error('Prioridade inválida.');
  if(beforeId===id)beforeId=null;
  if(beforeId&&(!s.items[beforeId]||s.items[beforeId].deleted||isArchived(s,s.items[beforeId])||s.items[beforeId].parentId!==parentId))throw Error('Escolha uma posição no mesmo grupo de itens.');
  if(t.areaId!==areaId||t.parentId!==parentId||(priority&&t.priority!==priority))updateItem(s,id,{areaId,parentId,priority:priority||t.priority},deviceId);
  const list=selectItems(visibleItems(s).filter(x=>x.id!==id&&x.parentId===parentId),{order:'manual'});const at=beforeId?list.findIndex(x=>x.id===beforeId):-1;list.splice(at<0?list.length:at,0,s.items[id]);
  list.forEach((x,i)=>{if(x.order!==i)updateItem(s,x.id,{order:i},deviceId)});
}
// Reordenação por teclado usa os pares visíveis nos filtros atuais.
export function selectMovePeers(s,id,{area='all',groupBy='none',priorityBoard=false,...options}={}){
  const current=s.items[id];if(!current||current.deleted||isArchived(s,current))return [];
  const source=visibleItems(s).filter(t=>area==='all'||t.areaId===area);
  const familyMatches=current.parentId&&selectItems(source.filter(t=>t.id===current.parentId),options).length>0;
  const matches=(current.parentId?selectItems:selectPlanningItems)(source,familyMatches?{order:'manual'}:{...options,order:'manual'});
  return matches.filter(t=>t.parentId===current.parentId&&(current.parentId?true:priorityBoard?t.priority===current.priority:groupBy==='area'?t.areaId===current.areaId:true));
}
export function selectPlanningItems(items,options={},parents=items){
  const matched=matchingItems(items,options),ids=new Set(matched.map(t=>t.parentId||t.id));
  return selectItems(parents.filter(t=>!t.parentId&&ids.has(t.id)),{order:options.order||'date'});
}
export function groupItems(items,today,isOverdue=t=>t.date<today){const out={overdue:[],today:[],upcoming:[],undated:[],closed:[]};for(const t of items){const key=!openItem(t)?'closed':!t.date?'undated':isOverdue(t)?'overdue':t.date===today?'today':'upcoming';out[key].push(t)}for(const key in out)out[key]=selectItems(out[key],{order:'date'});return out}
// Reutiliza o texto pesquisável de registros curtos; notas extensas não ganham
// uma cópia permanente. Comparar os campos invalida edições na mesma instância.
const searchTextCache=new WeakMap();
function searchableText(item){
  const cached=searchTextCache.get(item);
  if(cached&&cached.title===item.title&&cached.notes===item.notes)return cached.text;
  const text=(item.title+' '+item.notes).toLocaleLowerCase('pt-BR');
  if(text.length<=1024)searchTextCache.set(item,{title:item.title,notes:item.notes,text});else searchTextCache.delete(item);
  return text;
}
export function matchingItems(items,{status='all',scope='all',query='',priority='all',today,isOverdue=t=>!!t.date&&t.date<today&&openItem(t)}={}){
  const q=query.trim().toLocaleLowerCase('pt-BR');const result=items.filter(t=>!t.deleted&&(status==='all'||(status==='open'?openItem(t):status==='closed'?!openItem(t):t.status===status))&&(priority==='all'||t.priority===priority)&&(!q||searchableText(t).includes(q))&&(scope==='all'||(scope==='undated'?!t.date:scope==='today'?t.date===today:scope==='overdue'?isOverdue(t):!!t.date&&t.date>today&&openItem(t))));
  return result;
}
export function selectItems(items,options={}){
  const {order='date'}=options,result=matchingItems(items,options);
  const byDate=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'23:59').localeCompare(b.time||'23:59');const byPriority=(a,b)=>PRIORITIES.findIndex(p=>p.id===a.priority)-PRIORITIES.findIndex(p=>p.id===b.priority);
  return result.sort((a,b)=>(order==='manual'?a.order-b.order:order==='title'?a.title.localeCompare(b.title,'pt-BR'):order==='newest'?b.createdAt.localeCompare(a.createdAt):order==='priority'?byPriority(a,b)||a.order-b.order||byDate(a,b):byDate(a,b)||byPriority(a,b))||a.id.localeCompare(b.id));
}
export function restoreSnapshot(current,candidate,deviceId){const next=structuredClone(validateState(candidate));next.clock=Math.max(current.clock,next.clock);for(const kind of ['areas','items']){for(const [id,entity] of Object.entries(current[kind]))if(!next[kind][id])next[kind][id]={...structuredClone(entity),deleted:true};for(const entity of Object.values(next[kind])){entity.revision=stamp(next,deviceId);if(kind==='items')delete entity.fieldRevisions}}next.updatedAt=new Date().toISOString();return validateState(next)}

// O repositório substitui o estado após cada transação.
export function createChildLookup(){
  let indexedState,indexedArchive;
  const children=new Map();
  return (state,archived,id)=>{
    if(state!==indexedState||archived!==indexedArchive){
      children.clear();
      for(const item of (archived?archivedItems(state):visibleItems(state))){
        if(!item.parentId)continue;
        if(!children.has(item.parentId))children.set(item.parentId,[]);
        children.get(item.parentId).push(item);
      }
      indexedState=state;
      indexedArchive=archived;
    }
    return children.get(id)||[];
  };
}

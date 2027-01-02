import {createPlanningEditors} from './planning-editors.js';
import {bindAppEvents,bindWindowEvents} from './app-events.js';
import {BACKGROUND_KEY,syncBackgrounds} from './sync/background.js';
import {createBackground} from './background.js';
import {createBikeUI} from './bike-ui.js';
import {BIKE_ITEM} from './bike.js';
import {readAppearance,applyAppearance,editAppearance,syncAppearanceFile,normalizeAppearanceUI,preserveAppearance,restoreAppearance,APPEARANCE_RECOVERY} from './sync/appearance.js';
import {syncGym} from './sync/gym.js';
import {syncBikeHistory} from './sync/bike-history.js';
const sections=['plan','bike','silhuetta','gym'];
import {syncBikeSettings} from './sync/bike-settings.js';
import {syncPersonalization,BLUR_KEY,PERSONALIZATION_RECOVERY,restoreBlurPreferences} from './sync/personalization.js';
import {syncCompanions,companionReader} from './sync/companions.js';
import {bindSwipe} from './swipe.js';
import {createGymUI} from './gym-ui.js';
import {clearRetiredPreferences} from './retired-preferences.js';
import {captureChange,undoChange,cleanView} from './workflows.js';
import {createWorkflowUI} from './workflow-ui.js';
import {renderViewSelection,viewChoices,buildSettingsCategories,rememberMarkup,updateMarkup,updateFilterIndicator,taskAppearance,priorityIndicator,areaIndicator} from './rendering.js';
import {createNavigation} from './navigation.js';
import {CollectionWindow} from './collections.js';
import {createChildLookup,groupPlanningItems,COLORS,PRIORITIES,STATUS_LABELS,migrateState,reorderAreas,moveItem,restoreSnapshot,uid,initialState,activeAreas,activeItems,visibleItems,archivedItems,isArchived,setArchived,completedToArchive,rootItems,subitemsOf,selectPlanningItems,openItem,localDate,stamp,updateItem,groupItems,matchingItems,selectItems,selectMovePeers,itemRevisionKey} from './domain.js';
import {Repository,browserStorage,DATA_KEY,UI_KEY,DEVICE_KEY} from './repository.js';
import {bindDrag} from './drag.js';
import {createSyncUI} from './sync/ui.js';
import {createModalController,checkForm,submitOnce,refreshSelectHint,restoreUIFocus} from './forms.js';
import {createInstallation,installationGuide} from './pwa.js';
import {createPlanningUI} from './planning-ui.js';
import {createDeadlineContext,dateInZone} from './planning.js';
import {bindPageScroll} from './page-scroll.js';
const VERSION='1.19.0';
const openSettingsCategories=new Set();
const collections=new CollectionWindow();
const installation=createInstallation({onChange:updateInstallControls});
let syncUI,planningUI,navigation,workflowUI,bikeUI,gymUI,silhuettaUI,lastUndo=null,undoBusy=false;
const ICONS={archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M10 12h4"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',gear:'<path d="m9 3-.5 2.5-1.4.8-2.4-.8-2.4 4.2 1.9 1.7v1.6l-1.9 1.7 2.4 4.2 2.4-.8 1.4.8L9 21h6l.5-2.5 1.4-.8 2.4.8 2.4-4.2-1.9-1.7v-1.6l1.9-1.7-2.4-4.2-2.4.8-1.4-.8L15 3Z"/><circle cx="12" cy="12" r="3"/>',cloud:'<path d="M7 18h10a4 4 0 0 0 .3-8A5.5 5.5 0 0 0 6.6 9a4.5 4.5 0 0 0 .4 9Z"/>',grip:'<circle cx="8" cy="5" r="1"/><circle cx="16" cy="5" r="1"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/><circle cx="8" cy="19" r="1"/><circle cx="16" cy="19" r="1"/>',resume:'<path d="M4 9a8 8 0 1 1 .6 7M4 4v5h5"/>',appearance:'<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H17a4 4 0 0 0 4-4 9 9 0 0 0-9-8Z"/><circle cx="7.5" cy="11" r=".7"/><circle cx="10" cy="7.5" r=".7"/><circle cx="14.5" cy="7.5" r=".7"/><circle cx="17" cy="11" r=".7"/>',list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18"/>',settings:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m5 12 4 4L19 6"/>',arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',edit:'<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',leaf:'<path d="M20 4C8 3 3 8 6 15c7 4 14-1 14-11Z"/><path d="M4 21 15 10"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',box:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8M8 13h5"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',device:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',flag:'<path d="M5 21V4c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'};
ICONS.bike='<circle cx="5.5" cy="16" r="4"/><circle cx="18.5" cy="16" r="4"/><path d="m5.5 16 4-8H16l-4 8h-6.5M12 16 8 5H5m14 11-4-12h4"/>';
ICONS.silhuetta='<path d="M10.65 2.35 C11.05 3.90 11.05 5.05 9.90 5.95 C8.75 6.85 7.10 6.55 6.45 8.15 C6.00 9.45 6.75 10.50 7.35 11.40" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M13.35 2.35 C12.95 3.90 12.95 5.05 14.10 5.95 C15.25 6.85 16.90 6.55 17.55 8.15 C18.00 9.45 17.25 10.50 16.65 11.40" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7.80 9.80 C7.30 10.80 7.70 12.05 8.85 12.55 C10.10 13.25 11.40 12.85 11.95 12.10 C12.65 12.90 13.80 13.20 15.15 12.50 C16.40 11.80 16.70 10.65 16.30 9.75" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8.30 12.50 C9.10 13.85 9.85 15.50 9.25 16.95 C8.95 17.90 8.05 18.75 7.40 19.95 C6.85 21.00 6.90 21.95 7.10 22.55" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M15.70 12.50 C14.90 13.85 14.15 15.50 14.75 16.95 C15.05 17.90 15.95 18.75 16.60 19.95 C17.15 21.00 17.10 21.95 16.90 22.55" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M12.05 16.45 C11.85 16.95 11.85 17.30 12.25 17.60" fill="none" stroke="currentColor" stroke-width="0.65"/>';
ICONS.gym='<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>';ICONS.play='<path d="m9 5 11 7-11 7Z"/>';
ICONS.star='<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>';
ICONS.filter='<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>';ICONS.sort='<path d="M8 3v18m-4-4 4 4 4-4M16 21V3m-4 4 4-4 4 4"/>';
ICONS.help='<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6C12 12.4 12 13 12 14m0 3h.01"/>';
const icon=n=>`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||ICONS.box}</svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const areaStyle=a=>`style="--area-color:${a?.color||COLORS[0]}"`;
const storage=browserStorage();
const background=createBackground(storage,toast,()=>syncUI?.changed());
clearRetiredPreferences(storage);
const repo=new Repository(storage);
let fatal='',state,deviceId,ui={accent:'teal',visualVersion:3,motion:'subtle'};
try{state=repo.load()}catch(e){fatal=e.message;state=initialState()}
try{const savedUI=JSON.parse(storage.getItem(UI_KEY)||'{}');ui={...ui,...savedUI};if(Object.hasOwn(ui,'theme')){delete ui.theme;storage.setItem(UI_KEY,JSON.stringify(ui))}if(savedUI.visualVersion!==3){ui.visualVersion=3;storage.setItem(UI_KEY,JSON.stringify(ui))}deviceId=storage.getItem(DEVICE_KEY);if(!deviceId){deviceId=uid();storage.setItem(DEVICE_KEY,deviceId)}}catch{deviceId=uid()}
ui=normalizeAppearanceUI(ui);
for(const key of ['dayLayout','dayStatus','expandedItems'])delete ui[key];
let archiveMode=false;
let page='plan',area='all',status='all',scope='all',query='',priorityFilter='all',sortOrder=['manual','priority','date','title','newest'].includes(ui.order)?ui.order:'manual',toastTimer;
let deadlines=null;
const lookupChildren=createChildLookup();
let viewItems=null,viewFiltered=null;
function beginView(){const now=new Date();deadlines=createDeadlineContext(now,planningUI?.timeZone());viewItems=null;viewFiltered=null;planningUI?.beginRender(now);}
const collapsedItems=new Set(Array.isArray(ui.collapsedItems)?ui.collapsedItems.filter(id=>Object.hasOwn(state.items,id)&&!state.items[id].deleted&&!state.items[id].parentId):[]),collapsedMatches=new Set();
let subitemOrder=['manual','priority','date','title','newest'].includes(ui.subitemOrder)?ui.subitemOrder:'manual';
let groupBy=['area','priority','none','date'].includes(ui.groupBy)?ui.groupBy:'none';
const layout='compact';
let previousLook=readAppearance(ui);
function readStoredUI(){
  const raw=storage.getItem(UI_KEY);
  const latest=normalizeAppearanceUI(raw===null?applyAppearance(ui,previousLook):JSON.parse(raw));
  for(const key of ['dayLayout','dayStatus','expandedItems'])delete latest[key];
  return latest;
}
function persistLook(next){
  const raw=JSON.stringify(next);
  storage.setItem(UI_KEY,raw);
  if(storage.getItem(UI_KEY)!==raw)throw Error('Falha ao salvar a aparência.');
  ui=next;previousLook=readAppearance(ui);
}
function saveLook(){
  try{
    const latest=readStoredUI();
    const edited=editAppearance(previousLook,ui,latest,deviceId);
    persistLook(applyAppearance(latest,readAppearance(edited)));
    syncUI?.changed();
  }catch{
    ui=applyAppearance(ui,previousLook);showSyncedLook();toast('Não foi possível salvar a aparência. Tente novamente.');
  }
}
function showSyncedLook(){
  if(document.getElementById('look-fields')){
    document.getElementById('look-fields').outerHTML=lookFields();bindProfiles();
  }
  syncAppearance();syncVisualMotion();
}
function readStoredLook(){return readAppearance(readStoredUI());}
function receivePreferences(){
  const latest=readStoredUI();ui=latest;previousLook=readAppearance(ui);
  groupBy=['area','priority','none','date'].includes(ui.groupBy)?ui.groupBy:'none';
  sortOrder=['manual','priority','date','title','newest'].includes(ui.order)?ui.order:'manual';
  subitemOrder=['manual','priority','date','title','newest'].includes(ui.subitemOrder)?ui.subitemOrder:'manual';
  dialogBlur=readDialogBlur();planningUI?.reload();collections.reset();render();
}
async function syncExtras(args){
  const nextAdapter=companionReader(args.adapter);
  return syncCompanions([
    ['notices','Avisos do Planejamento',()=>planningUI.syncNotices({...args,adapter:nextAdapter()})],
    ['bikeHistory','Histórico da bicicleta',()=>syncBikeHistory({...args,adapter:nextAdapter(),storage,onApply:()=>bikeUI?.reload()})],
    ['bikeSettings','Configurações da bicicleta',()=>syncBikeSettings({...args,adapter:nextAdapter(),storage,deviceId,onApply:()=>bikeUI?.reload()})],
    ['appearance','Aparência',()=>syncAppearanceFile({...args,adapter:nextAdapter(),read:readStoredLook,apply:data=>{
      const latest=readStoredUI();preserveAppearance(storage,readAppearance(latest),data);
      persistLook(applyAppearance(latest,data));showSyncedLook();
    }})],
    ['backgrounds','Fundos',()=>syncBackgrounds({...args,adapter:nextAdapter(),storage,deviceId,onApply:()=>{background.reload();showSyncedLook()}})],
    ['preferences','Desfoque e preferências',()=>syncPersonalization({...args,adapter:nextAdapter(),storage,deviceId,onApply:receivePreferences})],
    ['gym','Academia',()=>syncGym({...args,adapter:nextAdapter(),storage,deviceId,onApply:()=>{if(page==='gym')render()}})]
  ],args);
}
const profileNames={plan:'Planejamento',bike:'Bicicleta',gym:'Academia',silhuetta:'Silhuetta'};
let profileTab='plan';
function look(){return ui.perSection&&ui.profiles?.[profileTab]||ui}
function copyLook(source){
  const keys=['accent','motion','motionEffects','ambientPalette','ambientSpeed',...Object.keys(appearanceChoices)];
  return Object.fromEntries(keys.map(key=>[key,source[key]]));
}
function profileControls(){
  return `<div class="field"><label for="look-mode">Aplicar aparência</label>
    <select id="look-mode"><option value="shared">Igual em todas as guias</option><option value="separate" ${ui.perSection?'selected':''}>Por guia</option></select></div>
    ${ui.perSection?`<div class="field"><label for="look-tab">Guia em edição</label><select id="look-tab">${Object.entries(profileNames).map(([id,name])=>`<option value="${id}" ${id===profileTab?'selected':''}>${name}</option>`).join('')}</select></div>
    <p class="field-help" style="grid-column:1/-1">Prévia de ${profileNames[profileTab]}. Ao padronizar, todas as guias usarão este visual. Os perfis individuais ficam salvos.</p>`:''}`;
}
function areaHeading(title,hint){return `<div class="look-area"><h3>${title}</h3><p>${hint}</p></div>`}
function lookFields(){return `<div class="settings-fields" id="look-fields">${areaHeading("Aplicação e destaque","Escolha as guias e a cor dos botões e ícones.")}${profileControls()}<div class="field"><label for="accent">Cor de destaque</label><select id="accent">${[['teal','Turquesa'],['blue','Azul vivo'],['purple','Violeta'],['wine','Rosa'],['green','Verde'],['ochre','Dourado'],['coral','Coral'],['cyan','Ciano'],['indigo','Índigo'],['fuchsia','Fúcsia'],['orange','Laranja'],['lime','Lima'],
    ['ruby','Vermelho rubi'],
    ['burgundy','Bordô'],
    ['plum','Ameixa'],
    ['navy','Azul-marinho'],
    ['petrol','Azul-petróleo'],
    ['forest','Verde-floresta'],
    ['coffee','Café'],
    ['graphite','Grafite']].map(([v,l])=>`<option value="${v}" ${(look().accent||'teal')===v?'selected':''}>${l}</option>`).join('')}</select></div>
    ${areaHeading("Fundo","O padrão define as formas. A paleta define as cores.")}
    ${background.fields(ui.perSection?profileTab:'shared',look())}
    ${areaHeading("Painéis e janelas","Os painéis ficam sobre o fundo. O desfoque das janelas aparece ao abrir uma caixa de diálogo.")}
    ${appearanceOptions(['surface','blur','depth','rounding'])}${dialogBlurField()}
    ${areaHeading("Movimento","Escolha quais elementos se animam. A velocidade do fundo é independente.")}
    ${motionOptions()}
    ${areaHeading("Organização","Ajuste os atalhos, a navegação e a leitura das tarefas.")}
    ${appearanceOptions(['density','titleSize','taskTint','shortcuts','tabBar','addButton'])}${appearanceRecoveryField()}</div>`}
function refreshLook(id){
  document.getElementById('look-fields').outerHTML=lookFields();
  bindProfiles();syncAppearance();syncVisualMotion();
  document.getElementById(id)?.focus({preventScroll:true});
}
const dialogBlurKey=BLUR_KEY;
const dialogLevels={off:'Desligado',soft:'Leve',light:'Moderado',normal:'Forte',deep:'Muito forte'};
function readDialogBlur(){
  const result={};
  const saved=JSON.parse(storage.getItem(dialogBlurKey)||'{}');
  for(const id of ['shared',...Object.keys(profileNames)])if(Object.hasOwn(dialogLevels,saved?.[id]))result[id]=saved[id];
  return result;
}
let dialogBlur={};try{dialogBlur=readDialogBlur()}catch{}
function currentDialogBlur(){
  return (ui.perSection&&dialogBlur[profileTab])||dialogBlur.shared||'normal';
}
function saveDialogBlur(){
  try{
    const raw=JSON.stringify(dialogBlur);storage.setItem(dialogBlurKey,raw);
    if(storage.getItem(dialogBlurKey)!==raw)throw Error('storage');
    syncUI?.changed();
  }catch{try{dialogBlur=readDialogBlur()}catch{}showSyncedLook();toast('Não foi possível salvar o desfoque.')}
}
function appearanceRecoveryField(){
  let appearance=false,blur=false;
  try{appearance=!!storage.getItem(APPEARANCE_RECOVERY);blur=!!storage.getItem(PERSONALIZATION_RECOVERY)}catch{}
  if(!appearance&&!blur)return '';
  return `<div class="field" style="grid-column:1/-1"><details class="settings-details"><summary>Recuperar aparência anterior</summary><p>Uma cópia local foi conservada antes da substituição pela nuvem. A restauração será enviada aos demais aparelhos.</p><div class="settings-buttons">${appearance?'<button type="button" class="btn secondary" data-action="restore-appearance">Restaurar aparência</button>':''}${blur?'<button type="button" class="btn secondary" data-action="restore-window-blur">Restaurar desfoque</button>':''}</div></details></div>`;
}
function recoverLook(blur=false){
  const root=openModal(blur?'Restaurar desfoque anterior':'Restaurar aparência anterior',`<p class="confirmtext">Substituir os ajustes atuais pela cópia local anterior? Esta mudança também será sincronizada nos outros aparelhos.</p><div class="dialogactions"><button class="btn secondary" id="cancel-look-recovery">Cancelar</button><button class="btn primary" id="confirm-look-recovery">Restaurar</button></div>`);
  root.querySelector('#cancel-look-recovery').onclick=()=>closeModal();
  root.querySelector('#confirm-look-recovery').onclick=()=>{
    try{
      if(blur){if(!restoreBlurPreferences(storage,deviceId))throw Error('Os ajustes mudaram em outra janela. Tente novamente.');dialogBlur=readDialogBlur();}
      else{const latest=readStoredUI(),backup=JSON.parse(storage.getItem(APPEARANCE_RECOVERY));persistLook(applyAppearance(latest,restoreAppearance(readAppearance(latest),backup,deviceId)));}
      closeModal(true);receivePreferences();syncUI?.changed();toast('Ajustes anteriores restaurados.');
    }catch(error){toast(error.message||'Não foi possível restaurar os ajustes.');}
  };
}
function dialogBlurField(){
  return `<div class="field window-blur-field"><label for="window-blur">Desfoque atrás das janelas</label>
    <div><select id="window-blur" aria-describedby="window-blur-hint">${Object.entries(dialogLevels).map(([id,name])=>`<option value="${id}" ${id===currentDialogBlur()?'selected':''}>${name}</option>`).join('')}</select>
    <button type="button" class="btn secondary" id="preview-window-blur">Ver efeito</button></div>
    <p id="window-blur-hint" class="field-help">Ajusta o fundo ao abrir uma janela do Retomar. A preferência acompanha a sincronização.</p></div>`;
}
function bindProfiles(){
  background.bind(ui.perSection?profileTab:'shared',look(),syncVisualMotion,refreshLook);
  const windowBlur=document.getElementById('window-blur');
  if(windowBlur)windowBlur.onchange=()=>{
    dialogBlur[ui.perSection?profileTab:'shared']=windowBlur.value;
    syncAppearance();saveDialogBlur();
  };
  const preview=document.getElementById('preview-window-blur');
  if(preview)preview.onclick=()=>{
    const root=openModal('Prévia do desfoque',`<p>Desfoque atrás desta janela · <strong>${dialogLevels[currentDialogBlur()]}</strong></p><div class="dialogactions"><button type="button" class="btn primary" id="end-preview">Voltar</button></div>`);
    root.querySelector('#end-preview').onclick=()=>closeModal();
  };
  document.querySelectorAll('select[data-look]').forEach(input=>input.onchange=()=>{
    look()[input.id]=input.value;syncAppearance();saveLook();
  });
  const accent=document.querySelector('#accent');if(accent)accent.onchange=e=>{look().accent=e.target.value;document.documentElement.dataset.accent=look().accent;saveLook()};
  for(const key of ['motion']){
    const select=document.getElementById(key);
    if(select)select.onchange=()=>{look()[key]=select.value;syncVisualMotion();saveLook()};
  }
  document.querySelectorAll('[data-effect]').forEach(input=>input.onchange=()=>{
    look().motionEffects={...look().motionEffects,[input.dataset.effect]:input.checked};syncVisualMotion();saveLook();
  });

  const mode=document.getElementById('look-mode'),tab=document.getElementById('look-tab');
  if(mode)mode.onchange=()=>{
    background.mode(mode.value==='separate',profileTab,look());
    if(mode.value==='separate'){
      ui.profiles=Object.fromEntries(Object.keys(profileNames).map(id=>[id,copyLook(ui.profiles?.[id]||ui)]));
      for(const id of Object.keys(profileNames))dialogBlur[id]??=currentDialogBlur();
      ui.perSection=true;
    }else{
      dialogBlur.shared=currentDialogBlur();
      Object.assign(ui,copyLook(look()));
      ui.perSection=false;
    }
    saveDialogBlur();saveLook();refreshLook('look-mode');
  };
  if(tab)tab.onchange=()=>{profileTab=tab.value;refreshLook('look-tab')};
}
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
function motionEnabled(){return look().motion!=='off'&&!motionPreference.matches}
const motionEffects={pages:'Transições entre páginas e abas',cards:'Deslocamento dos cards ao reordenar',ambient:'Movimento das cores do fundo',brand:'Gradiente do nome Retomar',controls:'Animações de botões e indicadores'};
function effectEnabled(key){return motionEnabled()&&look().motionEffects?.[key]!==false}
// These preferences only affect the local interface. The first option is the default.
const appearanceChoices={
  density:['Espaçamento da lista',['compact','Compacto'],['relaxed','Confortável']],
  titleSize:['Tamanho dos títulos das tarefas',['regular','Padrão'],['large','Maior']],
  taskTint:['Cores das tarefas',['soft','Suaves'],['strong','Intensas'],['none','Sem preenchimento']],
  surface:['Transparência dos painéis',['solid','Opacos'],['glass','Translúcidos'],['light','Mais transparentes'],['clear','Alta transparência']],
  blur:['Desfoque dos painéis',['none','Sem desfoque'],['light','Leve'],['normal','Moderado'],['deep','Forte']],
  depth:['Sombras dos painéis',['flat','Sem sombra'],['soft','Suaves'],['medium','Moderadas'],['deep','Marcadas']],
  rounding:['Cantos dos painéis',['normal','Arredondados'],['small','Discretos'],['round','Mais arredondados']],
  shortcuts:['Atalhos dos aplicativos',['show','Exibir'],['hide','Ocultar']],
  tabBar:['Abas ao rolar no celular',['sticky','Manter no topo'],['scroll','Rolar com a página']],
  addButton:['Adicionar ao rolar no celular',['compact','Somente ícone'],['full','Ícone e texto']]
};
function choice(key){
  const [, ...options]=appearanceChoices[key];
  const selected=look()[key];
  const fallback=({surface:'glass',blur:'normal',depth:'soft'})[key]??options[0][0];
  return options.some(([value])=>value===selected)?selected:fallback;
}
function appearanceOptions(keys){
  return Object.entries(appearanceChoices).filter(([k])=>keys.includes(k)).filter(([key])=>!ui.perSection||profileTab==='plan'||!['density','titleSize','taskTint','addButton'].includes(key)).map(([key,[label,...options]])=>
    `<div class="field"><label for="${key}">${label}</label><select data-look id="${key}">${options.map(([value,text])=>`<option value="${value}" ${value===choice(key)?'selected':''}>${text}</option>`).join('')}</select></div>`).join('');
}
function syncAppearance(){
  const root=document.documentElement;
  root.dataset.windowBlur=currentDialogBlur();
  root.dataset.accent=look().accent||'teal';
  for(const key of Object.keys(appearanceChoices))root.dataset[key]=choice(key);
  const blur=document.querySelector('#blur[data-look]');
  if(blur)blur.disabled=choice('surface')==='solid';
}
function syncScroll(){
  const root=document.documentElement;
  const compact=window.scrollY>88;
  if(root.classList.contains('is-scrolled')!==compact)root.classList.toggle('is-scrolled',compact);
}
window.addEventListener('scroll',syncScroll,{passive:true});
syncScroll();
function syncVisualMotion(){
  const root=document.documentElement;
  root.dataset.motion=motionEnabled()?(look().motion==='strong'?'strong':'subtle'):'off';
  for(const key of Object.keys(motionEffects))root.dataset['fx'+key[0].toUpperCase()+key.slice(1)]=String(effectEnabled(key));
  root.dataset.ambientPalette=look().ambientPalette||'original';
  root.dataset.ambientSpeed=look().ambientSpeed||'normal';
  const typing=document.activeElement?.matches('input:not([data-bg]),textarea,select:not([data-bg])');
  root.dataset.pageHidden=String(document.hidden);
  root.dataset.ambientPaused=String(!motionEnabled()||document.hidden||!!typing||!!document.querySelector('dialog[open]')||!!silhuettaUI?.modalOpen());
  background.sync(ui.perSection?profileTab:'shared',look(),root.dataset.ambientPaused==='true'||!effectEnabled('ambient'));
}
function enterView(){
  if(!effectEnabled('pages'))return;
  const strong=look().motion==='strong',content=document.querySelector('#task-results')||document.querySelector('main');
  content?.animate?.([{opacity:strong ? .72 : .94,transform:strong?'translate3d(0,14px,0)':'translate3d(0,3px,0)'},{opacity:1,transform:'none'}],{duration:strong?320:180,easing:'cubic-bezier(.2,.7,.3,1)'});
}
function motionOptions(){
  const select=(id,label,value,options)=>`<div class="field"><label for="${id}">${label}</label><select id="${id}">${options.map(([key,name])=>`<option value="${key}" ${key===value?'selected':''}>${name}</option>`).join('')}</select></div>`;
  return select('motion','Intensidade do movimento',look().motion,[['strong','Intensa'],['subtle','Suave'],['off','Desativada']])+
    `<fieldset class="motion-effects"><legend>Tipos de movimento</legend>${Object.entries(motionEffects).map(([key,label])=>`<label class="video-option"><input type="checkbox" data-effect="${key}" ${look().motionEffects?.[key]!==false?'checked':''}>${label}</label>`).join('')}</fieldset>`;
}
const today=()=>deadlines?.today||dateInZone(new Date(),planningUI?.timeZone());
const isTaskOverdue=t=>deadlines.forItem(t).overdue;
const dateLabel=(date,opts={day:'numeric',month:'short'})=>new Date(date+'T12:00:00').toLocaleDateString('pt-BR',opts).replace('.','');
const statusLabel=STATUS_LABELS;
function saveUI(...keys){
  try{
    const latest=readStoredUI(),appearance=readAppearance(latest),changed=JSON.stringify(appearance)!==JSON.stringify(previousLook);
    for(const key of keys)if(Object.hasOwn(ui,key))latest[key]=ui[key];
    persistLook(latest);if(changed)showSyncedLook();
    if(keys.some(k=>['groupBy','order','subitemOrder'].includes(k)))syncUI?.changed();
  }catch{toast('A preferência vale apenas nesta sessão.')}
}
function toast(message,action){clearTimeout(toastTimer);const el=document.querySelector('#toasts');el.dataset.page=page;el.innerHTML=`<div class="toast"><span>${esc(message)}</span>${action?`<button id="toast-action">${esc(action.label)}</button>`:''}</div>`;if(action)document.querySelector('#toast-action').onclick=()=>{el.innerHTML='';action.run()};toastTimer=setTimeout(()=>el.innerHTML='',action?10000:5500)}
function showUndo(message){toast(message,lastUndo?{label:'Desfazer',run:undoLast}:undefined)}
async function mutate(operation,message,{replace=null,undoable=true}={}){
  let changes=null;
  try{
    state=await repo.commit(s=>{if(undoable)changes=captureChange(s,operation);else operation(s)},{replace});
    fatal='';if(replace)lastUndo=null;else if(changes?.length)lastUndo=changes;
    syncUI?.localSaved();render();syncUI?.changed();if(message)showUndo(message);return true;
  }catch(e){if(e.code==='LOCAL_STORAGE_FAILED')syncUI?.localFailure(e.message);const err=document.querySelector('.formerror');if(err)err.textContent=e.message;else toast(e.message);return false;}
}
async function undoLast(){
  if(!lastUndo||fatal||undoBusy)return;
  undoBusy=true;const entry=lastUndo,focus=document.activeElement;
  try{if(await mutate(s=>undoChange(s,entry,deviceId),null,{undoable:false})){if(lastUndo===entry)lastUndo=null;render();toast('Alteração desfeita.');restoreUIFocus(focus);}}finally{undoBusy=false;}
}

const companionApps=[
  ['Leituras','leituras','leituras'],
  ['Minha estante','Estante','estante'],
  ['Concursos','concursos','concursos']
];
function appShortcuts(){
  const links=companionApps.map(([name,path,icon])=>`<a href="https://sosoft142.github.io/${path}/" aria-label="Abrir ${name}" title="${name}"><img src="./${icon}.svg" width="32" height="32" alt=""></a>`);
  return `<nav class="app-shortcuts" aria-label="Outros aplicativos">${links.join('')}</nav>`;
}
const shortcutsMarkup=appShortcuts();
function slideTab(previous){
  const current=document.querySelector('.retomar-section.active');
  if(!current||!previous)return;
  const dx=previous.left-current.offsetLeft;
  if(!dx||!current.offsetWidth)return;
  current.querySelector('.tab-surface')?.animate?.([
    {transform:`translateX(${dx}px) scaleX(${previous.width/current.offsetWidth})`},
    {transform:'none'}
  ],{duration:look().motion==='strong'?350:210,easing:'cubic-bezier(.2,.75,.25,1)'});
}
function render(){
  if(page!=='settings')profileTab=Object.hasOwn(profileNames,page)?page:'plan';
  if(document.querySelector('.tracker-shell[data-page="settings"]')){
    openSettingsCategories.clear();
    document.querySelectorAll('.settings-category[open][data-category]').forEach(el=>openSettingsCategories.add(el.dataset.category));
  }
  const oldTab=document.querySelector('.retomar-section.active');
  const previous=oldTab&&oldTab.dataset.page!==page&&effectEnabled('pages')?
    {left:oldTab.offsetLeft,width:oldTab.offsetWidth}:null;
  const focus=document.activeElement,hadAppFocus=!!focus?.closest('#app'),caret=typeof focus?.selectionStart==='number'?[focus.selectionStart,focus.selectionEnd]:null;
  beginView();
  document.title=(archiveMode&&['plan','agenda'].includes(page)?'Arquivadas':({bike:'Bicicleta',gym:'Academia',silhuetta:'Silhuetta',plan:'Planejamento',agenda:'Cronograma',areas:'Áreas',settings:'Configurações',reminders:'Lembretes'})[page])+' · Retomar';
  workflowUI?.reconcile();
  const notice=document.querySelector('#toasts');
  if(notice?.firstChild&&notice.dataset.page!==page){
    // Desfazer continua acessível na barra do Planejamento ao retornar.
    if(!notice.querySelector('button')||notice.dataset.page==='plan'&&lastUndo)notice.replaceChildren();
  }
  if(area!==''&&area!=='all'&&!activeAreas(state).some(a=>a.id===area))area='all';
  navigation?.record();
  const addAction=page==='gym'?{action:'gym-new-workout',desktop:'Novo treino',mobile:'Novo treino',label:'Novo treino'}:page==='silhuetta'?{action:'silhuetta-measure',desktop:'Registrar medição',mobile:'Medir',label:'Registrar medição'}:['plan','agenda'].includes(page)&&!workflowUI?.selecting?{action:'new',desktop:'Adicionar tarefa',mobile:'Adicionar',label:'Adicionar tarefa'}:null;
  document.querySelector('#app').innerHTML=`<div class="tracker-shell ${workflowUI?.selecting?'is-selecting':''}" data-page="${page}"><header class="masthead"><button type="button" class="brand" data-action="home" aria-label="Retomar, voltar ao planejamento"><span class="brandmark">${icon('resume')}</span><div class="brand-copy"><span class="brandname">Retomar</span></div></button><div class="header-actions">${addAction?`<button class="btn primary desktop-add" data-action="${addAction.action}">${icon('plus')} ${addAction.desktop}</button>`:''}<div class="header-tools">${planningUI?.header()||''}${page==='silhuetta'?`<button type="button" class="sync-trigger sync-indicator" data-action="silhuetta-sync" data-sync-state="local" aria-label="Sincronização do Silhuetta" aria-haspopup="dialog">${icon('cloud')}</button>`:syncUI?.header()||''}<button type="button" class="settings-trigger ${page==='settings'?'selected':''}" data-action="page" data-page="settings" aria-label="Configurações" title="Configurações" ${page==='settings'?'aria-current="page"':''}>${icon('gear')}</button></div></div></header>${shortcutsMarkup}<nav class="retomar-sections" data-swipe-scope="sections" aria-label="Seções do Retomar">${[['plan','Planejamento','list'],['bike','Bicicleta','bike'],['silhuetta','Silhuetta','silhuetta'],['gym','Academia','gym']].map(([id,label,glyph])=>`<button class="retomar-section ${page===id?'active':''}" data-action="page" data-page="${id}" ${page===id?'aria-current="page"':''}>${page===id?'<span class="tab-surface" aria-hidden="true"></span>':''}${icon(glyph)} <span class="section-label">${label}</span></button>`).join('')}</nav><main ${['plan','bike'].includes(page)?'data-swipe-scope="sections"':''}>${fatal?`<div class="errorbanner" role="alert">${esc(fatal)}<br>Os dados existentes serão preservados. <button data-action="raw">Baixar cópia para recuperação</button> <button data-action="page" data-page="settings">Restaurar backup</button></div>`:''}${page==='bike'?bikeUI.page():page==='gym'?gymUI.page():page==='silhuetta'?'<div id="retomar-silhuetta-mount"></div>':page==='plan'?renderPlan():page==='agenda'?renderAgenda():page==='areas'?renderAreas():page==='reminders'?planningUI.page():renderSettings()}</main></div>${addAction?`<div class="mobile-actions"><button class="btn primary" data-action="${addAction.action}" aria-label="${addAction.label}">${icon('plus')}<span>${addAction.mobile}</span></button></div>`:''}`;
  if(page==='silhuetta')mountSilhuetta();else{pendingRoute=pendingAction=null;silhuettaUI?.unmount()}
  if(initialResults!==undefined){rememberMarkup(document.getElementById('task-results'),initialResults);initialResults=undefined}
  bindApp();bikeUI?.bind();if(page==='gym')gymUI?.bind();
  navigation?.record();
  syncVisualMotion();
  syncAppearance();
  slideTab(previous);
  syncUI?.refresh();
  planningUI?.syncPush();
  if(hadAppFocus&&!focus.isConnected&&document.activeElement===document.body&&!document.querySelector('dialog[open]')){const target=restoreUIFocus(focus);if(caret&&target?.setSelectionRange)try{target.setSelectionRange(...caret)}catch{}}
}
function taskAreas(){return [{id:'',name:'Sem área',color:'#64748b'},...activeAreas(state)]}
function areaTabs(){return `<section class="area-selector" aria-label="Filtrar por área"><div class="field"><label class="sr-only" for="area-filter">Área</label><select id="area-filter"><option value="all" ${area==='all'?'selected':''}>Todas as áreas</option>${taskAreas().map(a=>`<option value="${esc(a.id)}" ${area===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div></section>`}

function childrenOf(id){return lookupChildren(state,archiveMode&&['plan','agenda'].includes(page),id)}
function persistSubitems(){delete ui.expandedItems;delete ui.dayLayout;delete ui.dayStatus;ui.collapsedItems=[...collapsedItems].filter(id=>state.items[id]&&!state.items[id].deleted&&!state.items[id].parentId).slice(-500);saveUI('collapsedItems')}
function filterOptions(){return {status,scope,query,priority:priorityFilter,order:sortOrder,today:today(),isOverdue:isTaskOverdue}}
function isExpanded(t){return !collapsedItems.has(t.id)||(filtersActive()&&!collapsedMatches.has(t.id))}
function matchingSubitems(t){const children=childrenOf(t.id),options=filterOptions();return (!filtersActive()||selectItems([t],options).length>0)?children:selectItems(children,options)}
function areaItems(){return viewItems??=(archiveMode?archivedItems(state):visibleItems(state)).filter(t=>area==='all'||t.areaId===area)}
function viewSelection(){return renderViewSelection({query,status,scope,priorityFilter,groupBy,sortOrder,subitemOrder},esc,icon)}
function controls(){
  const count=[status!=='all',scope!=='all',priorityFilter!=='all'].filter(Boolean).length;
  const ordered=groupBy!=='none'||sortOrder!=='manual'||subitemOrder!=='manual';
  return `<section class="filter-panel" aria-label="Busca e filtros"><div class="filter-main"><div class="searchline">${icon('search')}<label class="sr-only" for="search-input">Buscar itens e subitens</label><input id="search-input" type="search" maxlength="200" value="${esc(query)}" placeholder="Buscar"></div><button class="filter-toggle ${count?'selected':''}" data-action="filters" data-count="${count}" title="Filtros" aria-haspopup="dialog">${icon('filter')}<span>Filtros${count?' · '+count:''}</span></button><button class="filter-toggle ${ordered?'selected':''}" data-action="ordering" title="Organizar" aria-haspopup="dialog">${icon('sort')}<span>Organizar</span></button></div>${viewSelection()}</section>`;
}
function openViewOptions(kind){
  const filters=kind==='filters',trigger=document.querySelector(`[data-action="${kind}"]`);
  const fields=filters?[
    ['status-filter','Andamento',viewChoices.status,status],
    ['scope-filter','Prazo',viewChoices.scope,scope],
    ['priority-filter','Prioridade',viewChoices.priority,priorityFilter]
  ]:[
    ['group-by','Agrupar por',viewChoices.group,groupBy],
    ['sort-filter','Itens principais',viewChoices.order,sortOrder],
    ['subitem-sort-filter','Subitens',viewChoices.order,subitemOrder]
  ];
  const field=([id,label,options,current])=>`<div class="field"><label for="${id}">${label}</label><select id="${id}">${options.map(([value,text])=>`<option value="${value}" ${value===current?'selected':''}>${text}</option>`).join('')}</select></div>`;
  const content=filters?`<p class="field-help options-intro">Combine os filtros para encontrar itens e subitens.</p>${fields.map(field).join('')}`:`<fieldset class="options-group"><legend>Visualização</legend>${fields.slice(0,1).map(field).join('')}</fieldset><fieldset class="options-group"><legend>Ordenação</legend>${fields.slice(1).map(field).join('')}</fieldset><p class="field-help options-intro">Os subitens permanecem abaixo do principal, com sua própria ordem.</p>`;
  const root=openModal(filters?'Filtrar itens':'Organizar visualização',`<form id="view-options-form">${content}<button type="button" class="textbtn" id="${filters?'reset-view-filters':'reset-view-order'}">${filters?'Limpar filtros':'Restaurar organização padrão'}</button><div class="dialogactions"><button type="button" class="btn secondary" id="cancel-view-options">Cancelar</button><button type="submit" class="btn primary">Aplicar</button></div></form>`,{className:'view-options-dialog'});
  const dialog=root.querySelector('dialog');
  root.querySelector('#close-modal').setAttribute('aria-label',filters?'Fechar filtros':'Fechar ordenação');
  function position(){
    const rect=trigger.getBoundingClientRect(),width=Math.min(380,window.innerWidth-32);
    const left=Math.max(16,Math.min(rect.right-width,window.innerWidth-width-16));
    const top=Math.max(16,Math.min(rect.bottom+8,window.innerHeight-dialog.offsetHeight-16));
    dialog.style.setProperty('--options-left',left+'px');dialog.style.setProperty('--options-top',top+'px');
  }
  position();window.addEventListener('resize',position);
  dialog.addEventListener('close',()=>window.removeEventListener('resize',position),{once:true});
  root.querySelector('#cancel-view-options').onclick=()=>closeModal();
  root.querySelector('#reset-view-filters')?.addEventListener('click',()=>{
    for(const [id] of fields)root.querySelector('#'+id).value='all';
    dialogs.markDirty();
  });
  root.querySelector('#reset-view-order')?.addEventListener('click',()=>{
    for(const [id] of fields)root.querySelector('#'+id).value=id==='group-by'?'none':'manual';
    dialogs.markDirty();
  });
  root.querySelector('form').onsubmit=submitOnce(async e=>{
    if(!checkForm(e.target))return;
    if(filters){status=root.querySelector('#status-filter').value;scope=root.querySelector('#scope-filter').value;priorityFilter=root.querySelector('#priority-filter').value}
    else{
      groupBy=root.querySelector('#group-by').value;sortOrder=root.querySelector('#sort-filter').value;subitemOrder=root.querySelector('#subitem-sort-filter').value;
      ui.layout=layout;ui.groupBy=groupBy;ui.order=sortOrder;ui.subitemOrder=subitemOrder;saveUI('layout','groupBy','order','subitemOrder');
    }
    collapsedMatches.clear();collections.reset();render();closeModal(true);
  });
}

function archiveToolbar(){const count=archivedItems(state).length,candidates=completedToArchive(state,matchingItems(areaItems(),filterOptions()));return `<section id="archive-toolbar" class="archive-toolbar" aria-label="Arquivo de tarefas"><div class="archive-tabs" role="group" aria-label="Mostrar tarefas"><button data-action="archive-view" data-mode="active" aria-pressed="${!archiveMode}">Ativas</button><button data-action="archive-view" data-mode="archived" aria-pressed="${archiveMode}">Arquivadas <span>${count}</span></button></div>${!archiveMode&&candidates.length?`<button class="textbtn" data-action="archive-completed">Arquivar concluídas (${candidates.length})</button>`:''}</section>`}

function manageButton(t){return `<button class="manage-task" data-action="edit" data-id="${esc(t.id)}" aria-label="Gerenciar: ${esc(t.title)}" title="Editar e gerenciar tarefa">${icon('gear')}<span class="sr-only">Gerenciar</span></button>`}

function archiveButton(t){return isArchived(state,t)?`<button class="textbtn task-archive" data-action="restore-item" data-id="${esc(t.id)}">${icon('resume')} Restaurar</button>`:t.status==='done'?`<button class="textbtn task-archive" data-action="archive-item" data-id="${esc(t.id)}">${icon('archive')} Arquivar</button>`:''}
function pageHeading(title,subtitle){return `<div class="page-heading"><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div>`}
function priorityView(){return !archiveMode&&page==='plan'&&groupBy==='priority'}

function subitemsControl(){
  const families=filtered().filter(t=>childrenOf(t.id).length),hidden=families.some(t=>!isExpanded(t));
  return families.length?`<button type="button" class="textbtn" data-action="${hidden?'expand':'collapse'}-subitems">${icon(hidden?'down':'up')} ${hidden?'Expandir':'Recolher'} todos os subitens</button>`:'';
}
function orderToolbar(){
  const active=filtersActive();
  return `<div id="results-summary" class="results-caption" ${active?'':'hidden'}>${active?`<span>${filtered().length} ${filtered().length===1?'resultado':'resultados'}</span><button class="textbtn" data-action="clear">Limpar filtros</button>`:''}</div>`;
}
function openSummary(list){const main=list.filter(t=>!t.parentId&&openItem(t)).length,sub=list.filter(t=>t.parentId&&openItem(t)).length;return sub?`${main} ${main===1?'item':'itens'} e ${sub} ${sub===1?'subitem':'subitens'} em aberto`:`${main} ${main===1?'item em aberto':'itens em aberto'}`}
let initialResults;
function renderPlan(){return `<div class="planning-overview ${archiveMode?'is-archive':''}">${pageHeading(archiveMode?'Arquivadas':'Planejamento',archiveMode?'Preservadas para consultar ou restaurar.':openSummary(areaItems()))}<div class="plan-header-tools">${planningUI?.summary()||''}<button class="b-settings-icon" data-action="plan-settings" aria-label="Configurações do planejamento" title="Configurações do planejamento">${icon('gear')}</button></div></div><div class="plan-search-tools">${areaTabs()}${controls()}</div>${workflowUI?.toolbar(subitemsControl())||''}${orderToolbar()}<div id="task-results" class="results layout-${layout} group-${groupBy} ${priorityView()?'priority-board':''}" aria-live="polite">${initialResults=planningResults()}</div>${archiveToolbar()}`}
function planningResults(){collections.begin();if(groupBy==='date')return renderTimeline();return archiveMode?(filtered().length?itemCollection(filtered(),'archive'):empty('Nenhuma tarefa arquivada nestes filtros.','As tarefas arquivadas aparecerão aqui e poderão ser restauradas.','Ver tarefas ativas','active-view')):priorityView()?renderPriorityResults():renderResults()}
function renderPriorityResults(){const items=filtered();return PRIORITIES.map(p=>{const list=items.filter(t=>openItem(t)&&t.priority===p.id);return `<section class="priority-lane priority-${p.id}" data-drop-priority="${p.id}" aria-label="Prioridade ${p.label}"><div class="priority-lane-head"><h2><span aria-hidden="true">${p.symbol}</span> ${p.label}</h2><span class="section-count">${list.length}</span><button class="iconbtn" data-action="new" data-priority="${p.id}" aria-label="Adicionar item de prioridade ${p.label}">${icon('plus')}</button></div>${list.length?itemCollection(list,'priority-'+p.id):'<p class="lane-empty">Nenhum item. Solte aqui para adicionar.</p>'}</section>`}).join('')+(!items.some(openItem)?'<p class="empty-inline">Nenhum item em aberto neste grupo de filtros.</p>':'')+(items.some(t=>!openItem(t))?`<section class="priority-closed"><h2>Encerrados</h2>${itemCollection(items.filter(t=>!openItem(t)),'closed')}</section>`:'')}
function filtered(){return viewFiltered??=selectPlanningItems(areaItems(),filterOptions(),activeItems(state))}
function filtersActive(){return status!=='all'||scope!=='all'||!!query.trim()||priorityFilter!=='all'}
function renderResults(){const list=filtered();if(!list.length){const has=areaItems().length>0;const title=has?'Nenhum item corresponde aos filtros.':area==='all'?'Seu planejamento começa aqui.':`Nenhum item em ${esc(state.areas[area]?.name??'Sem área')}.`;return empty(title,has?'Ajuste a busca ou limpe os filtros para consultar os outros itens.':'Adicione um item com ou sem data. Você poderá editar tudo depois.',has?'Limpar filtros':'Adicionar primeiro item',has?'clear':'new',!activeItems(state).length)}
  if(groupBy==='none')return itemCollection(list);
  const groups=groupPlanningItems(state,list);
  return taskAreas().filter(a=>groups.has(a.id)).map(a=>areaSection(a,groups.get(a.id))).join('');
}
function areaSection(a,{items,done,total}){return `<section class="area-section" data-drop-area="${esc(a.id)}" ${areaStyle(a)} aria-label="Itens de ${esc(a.name)}"><div class="area-section-head"><div class="area-section-title"><i class="dot"></i><h2>${esc(a.name)}</h2><span class="section-count mono">${items.length}</span></div><div class="area-section-actions"><span class="area-progress" aria-label="${done} de ${total} itens concluídos"><span class="mini-progress"><i style="width:${total?Math.round(100*done/total):0}%"></i></span><span class="mono">${done}/${total}</span><span class="progress-label">concluídos</span></span><button class="iconbtn" data-action="new" data-area-id="${esc(a.id)}" aria-label="Adicionar item em ${esc(a.name)}" title="Adicionar item">${icon('plus')}</button></div></div>${itemCollection(items,'area-'+a.id)}</section>`}

function completion(t){if(archiveMode&&!t.parentId&&!isArchived(state,t))return '<span class="taskcheck context-parent" aria-hidden="true"></span>';if(workflowUI?.selecting)return workflowUI.selectionButton(t);return `<button class="taskcheck ${t.status}" data-action="toggle" data-id="${esc(t.id)}" aria-label="${t.status==='done'?'Reabrir':'Concluir'}: ${esc(t.title)}" aria-pressed="${t.status==='done'}"><span class="checkbox">${t.status==='done'?icon('check'):t.status==='canceled'?icon('close'):t.status==='doing'?'<i></i>':''}</span></button>`}

function compactDue(t){
  if(!t.date)return '<span class="no-date">Sem data</span>';
  const {overdue,invalidTime}=deadlines.forItem(t),sameYear=t.date.slice(0,4)===today().slice(0,4);
  const label=t.date===today()?'Hoje':dateLabel(t.date,{day:'2-digit',month:'2-digit',...(sameYear?{}:{year:'numeric'})});
  return `<time class="due-date ${overdue?'late':''}" datetime="${t.date}${t.time?'T'+t.time:''}" title="${esc(t.date+(t.time?' '+t.time:''))}">${overdue?'<span class="due-status">Atrasado</span>':''}<span class="due-values"><span class="due-day">${icon('calendar')}${label}</span>${t.time?`<span class="due-clock">${icon('clock')}${esc(t.time)}</span>`:''}</span>${invalidTime?'<small>Confira o fuso</small>':''}</time>`;
}
function itemAttributes(t){const draggable=page==='plan'&&!archiveMode&&!workflowUI?.selecting;return `data-drag-item="${esc(t.id)}" data-parent-id="${esc(t.parentId)}" ${t.parentId?'':'data-root-item'} data-drag-label="${esc(t.title)}" ${draggable?`data-drag-surface tabindex="0" aria-label="Tarefa: ${esc(t.title)}. Segure e arraste para reordenar; use Alt e as setas do teclado."`:''} ${taskAppearance(t,state.areas)}`}
function parentContext(t){return !t.parentId&&archiveMode&&!isArchived(state,t)?'<p class="parent-link">Item principal ativo · subitens arquivados abaixo</p>':'';}
function subitemFooter(t){
  if(t.parentId)return '';
  const children=childrenOf(t.id),canAdd=!archiveMode&&!isArchived(state,t)&&!workflowUI?.selecting;
  if(!children.length&&!canAdd)return '';
  const done=children.filter(x=>x.status==='done').length,open=isExpanded(t),panelId='subitems-'+t.id;
  const add=canAdd?`<button type="button" class="add-subitem" data-action="new-subitem" data-parent-id="${esc(t.id)}" aria-label="Adicionar subitem a ${esc(t.title)}" title="Adicionar subitem">${icon('plus')}</button>`:'';
  const drop=canAdd&&page==='plan'?` data-drop-parent="${esc(t.id)}"${open?'':' data-drop-collapsed'} title="Solte uma tarefa aqui para movê-la para os subitens"`:'';
  if(!children.length)return `<div class="subitems-bar add-only"${drop}>${add}</div>`;
  const bar=`<div class="subitems-bar"${drop}><button type="button" class="subitems-toggle" data-action="expand-item" data-id="${esc(t.id)}" aria-expanded="${open}" aria-controls="${esc(panelId)}" aria-label="${open?'Recolher':'Expandir'} subitens de ${esc(t.title)}">${icon('right')}<span>${children.length} ${children.length===1?'subitem':'subitens'}</span><span class="subitems-progress" style="--progress:${done/children.length*100}%" aria-label="${done} de ${children.length} subitens concluídos">${done}/${children.length}</span></button>${add}</div>`;
  if(!open)return bar+`<div id="${esc(panelId)}" hidden></div>`;
  const matching=matchingSubitems(t),ordered=selectItems(matching,{order:subitemOrder}),{visible,remaining,step}=collections.take('subitems-'+t.id,ordered);
  return bar+`<section id="${esc(panelId)}" class="subitems-panel"${canAdd&&page==='plan'?` data-drop-parent="${esc(t.id)}"`:''} aria-label="Subitens de ${esc(t.title)}"><div class="subitems-heading"><span>${filtersActive()?matching.length+' de '+children.length+' '+(children.length===1?'subitem':'subitens')+' nesta visualização':'Subitens deste item'}</span><div class="subitems-order-field"><label class="sr-only" for="suborder-${esc(t.id)}">Ordenar subitens de ${esc(t.title)}</label><select id="suborder-${esc(t.id)}" class="subitem-order">${viewChoices.order.map(([value,label])=>`<option value="${value}" ${value===subitemOrder?'selected':''}>${label}</option>`).join('')}</select></div></div>${visible.length?`<div class="subitems-list">${visible.map(compactTask).join('')}</div>`:`<p class="subitems-empty">${children.length?'Nenhum subitem corresponde aos filtros.':'Adicione etapas para acompanhar este item.'}</p>`}${remaining?`<div class="collection-more"><p>${visible.length} de ${matching.length} subitens nesta lista</p><button class="btn secondary" data-action="show-more" data-collection="subitems-${esc(t.id)}">Mostrar mais ${step}</button></div>`:''}</section>`;
}
function compactTask(t){const a=state.areas[t.areaId];return `<article data-status="${esc(t.status)}" class="compact-task task-content priority-${t.priority} ${t.parentId?'subitem-row':''} ${!openItem(t)?'closed':''} ${workflowUI?.isSelected(t.id)?'is-selected':''}" ${itemAttributes(t)}>${parentContext(t)}<div class="task-head">${completion(t)}<h3 class="task-title">${workflowUI?.quickField(t,'title',esc(t.title))||esc(t.title)}</h3>${manageButton(t)}</div><div class="task-information">${workflowUI?.quickField(t,'deadline',compactDue(t))||compactDue(t)}${workflowUI?.quickField(t,'areaId',areaIndicator(a,esc))||areaIndicator(a,esc)}</div><div class="task-tags">${workflowUI?.quickField(t,'priority',priorityIndicator(t.priority))||priorityIndicator(t.priority)}${workflowUI?.quickField(t,'status',`<span>${esc(statusLabel[t.status])}</span>`)||`<span class="task-status-label">${esc(statusLabel[t.status])}</span>`}${archiveButton(t)}</div>${subitemFooter(t)}</article>`}
function listColumns(){return '<div class="list-columns" aria-hidden="true"><span>Tarefa</span><span>Prazo</span><span>Área</span><span>Prioridade</span><span>Andamento</span></div>'}
function itemCollection(items,key='all'){const {visible,remaining,step}=collections.take(key,items);return `<div class="compact-list">${listColumns()}${visible.map(compactTask).join('')}</div>`+(remaining?`<div class="collection-more"><p>${visible.length} de ${items.length} itens nesta lista</p><button class="btn secondary" data-action="show-more" data-collection="${esc(key)}">Mostrar mais ${step} ${step===1?'item':'itens'}</button></div>`:'')}

function empty(title,text,label,action,example=false){return `<div class="empty"><span class="emptyicon">${icon('list')}</span><h2>${title}</h2><p>${text}</p><button class="btn primary" data-action="${action}">${icon(action==='new'?'plus':'settings')}${label}</button>${example?'<button class="textbtn example" data-action="example">Ver com exemplos fictícios</button>':''}</div>`}
const groupLabels={overdue:'Atrasados',today:'Hoje',upcoming:'Próximos',undated:'Sem data',closed:'Encerrados'};
function renderAgenda(){const items=filtered(),groups=groupItems(items,today(),isTaskOverdue);return `${pageHeading(archiveMode?'Arquivadas':'Cronograma',archiveMode?'Tarefas arquivadas organizadas por prazo.':'Itens organizados por prazo.')}${planningUI?.summary()||''}${areaTabs()}${controls()}${workflowUI?.toolbar(subitemsControl())||''}${orderToolbar()}<div id="task-results" class="results layout-${layout}" aria-live="polite">${renderTimeline(groups)}</div>${archiveToolbar()}`}
function renderTimeline(groups=groupItems(filtered(),today(),isTaskOverdue)){collections.begin();if(!Object.values(groups).some(v=>v.length))return empty('Nenhum item neste cronograma.','Adicione um item ou ajuste os filtros para consultar outros prazos.','Limpar filtros','clear');return Object.entries(groups).filter(([,items])=>items.length).map(([k,items])=>`<section class="timeline-section" aria-label="${groupLabels[k]}"><div class="timeline-heading ${k==='overdue'?'late':''}">${icon(k==='undated'?'box':k==='closed'?'check':'calendar')}<h2>${groupLabels[k]}</h2><span class="section-count mono">${items.length}</span></div>${itemCollection(selectItems(items,{order:sortOrder}),'timeline-'+k)}</section>`).join('')}
function renderAreas(){return `${pageHeading('Áreas','Organize nomes, cores e posições.')}<div class="between" style="margin-bottom:20px"><button class="textbtn" data-action="page" data-page="plan">${icon('left')} Voltar ao planejamento</button><button class="btn primary" data-action="new-area">${icon('plus')} Nova área</button></div><div class="areagrid">${activeAreas(state).map(a=>`<article class="areacard" tabindex="0" aria-label="Área ${esc(a.name)}. Segure e arraste para reordenar; use Alt e as setas do teclado." data-drag-area="${esc(a.id)}" data-drag-label="${esc(a.name)}"><div class="between"><div class="areaicon" ${areaStyle(a)}>${icon('box')}</div><button class="iconbtn" data-action="edit-area" data-id="${esc(a.id)}" aria-label="Editar área ${esc(a.name)}">${icon('edit')}</button></div><h3>${esc(a.name)}</h3><p>${openSummary(visibleItems(state).filter(t=>t.areaId===a.id))}</p><div class="areaactions"><button data-action="move-area" data-id="${esc(a.id)}" data-delta="-1" aria-label="Mover ${esc(a.name)} para antes">${icon('up')}</button><button data-action="move-area" data-id="${esc(a.id)}" data-delta="1" aria-label="Mover ${esc(a.name)} para depois">${icon('down')}</button><button data-action="area" data-id="${esc(a.id)}">Abrir área ${icon('arrow')}</button></div></article>`).join('')}</div>`}
function installSection(){const info=installation.snapshot();return `<section id="retomar-install-section" class="pwa-install" ${info.hidden?'hidden':''} aria-labelledby="install-heading"><h2 id="install-heading">Aplicativo</h2><p class="pwa-install-status" id="install-status" role="status" aria-live="polite">${esc(info.message)}</p><button type="button" id="install-app-button" class="pwa-install-action" data-action="install" aria-describedby="install-status" ${info.guide?'aria-controls="pwa-install-guide" aria-expanded="false"':''} ${info.enabled||info.guide?'':'disabled'}>${icon('download')}<span data-install-label>${esc(info.label)}</span></button><div class="pwa-install-guide" id="pwa-install-guide" hidden>${installationGuide(navigator)}<p>Se a opção não aparecer, abra o endereço fora do navegador interno de outro aplicativo. Os dados locais não são alterados por este botão.</p></div></section>`;}
function updateInstallControls(){const section=document.querySelector('#retomar-install-section');if(!section)return;const info=installation.snapshot(),button=section.querySelector('#install-app-button'),guide=section.querySelector('#pwa-install-guide');section.hidden=info.hidden;section.querySelector('#install-status').textContent=info.message;button.disabled=!info.enabled&&!info.guide;button.querySelector('[data-install-label]').textContent=info.label;if(info.guide){button.setAttribute('aria-controls','pwa-install-guide');button.setAttribute('aria-expanded',String(!guide.hidden));}else{guide.hidden=true;button.removeAttribute('aria-controls');button.removeAttribute('aria-expanded');}}
function planSettings(){
  const root=openModal('Configurações do planejamento',`
    <div id="plan-preferences"><div class="form-fields"><details class="gym-preference-group" open><summary>${icon('gear')}Preferências</summary>
      <div class="settings-buttons"><button class="btn secondary" id="plan-areas">Organizar áreas</button><button class="btn secondary" id="plan-reminders">Configurar lembretes</button></div>
    </details>
    <details class="gym-backup"><summary>${icon('download')}Dados e backup</summary>
      <p>Somente tarefas, subitens e áreas do Planejamento. Inclui tarefas arquivadas.</p>
      <div class="settings-buttons"><button class="btn secondary" id="plan-download">${icon('download')} Baixar backup</button><button class="btn secondary" id="plan-restore">${icon('upload')} Restaurar backup</button></div>
      <input type="file" id="plan-file" hidden accept="application/json,.json">
    </details></div></div>`);
  root.querySelector('#plan-areas').onclick=()=>{closeModal(true);action('areas')};
  root.querySelector('#plan-reminders').onclick=()=>{closeModal(true);action('planning-reminder-settings')};
  root.querySelector('#plan-download').onclick=exportBackup;
  const input=root.querySelector('#plan-file');
  root.querySelector('#plan-restore').onclick=()=>input.click();
  input.onchange=e=>{if(input.files.length){closeModal(true);importFile(e)}};
}
function completeCopy(api){
  if(fatal)throw Error('Recupere o Planejamento antes de gerar um backup completo.');
  return api.snapshot(storage,repo.load(),deviceId);
}
function downloadComplete(copy,prior=false){
  download(JSON.stringify(copy),'retomar-'+(prior?'antes-da-restauracao-':'completo-')+today()+'.json');
}
async function exportComplete(){
  try{
    downloadComplete(completeCopy(await import('./backup.js')));
    toast('Download solicitado. Guarde o arquivo em um lugar seguro.');
  }catch(e){toast('Backup completo não gerado. '+e.message)}
}
async function previewComplete(input){
  const api=await import('./backup.js');
  if(document.querySelector('dialog[open]'))throw Error('Feche o formulário antes de restaurar.');
  const copy = completeCopy(api),preview=api.prepare(storage,copy.data,input,deviceId);
  const root=openModal('Restaurar backup completo',`
    <p class="confirmtext">Selecione o que substituir neste aparelho. As mudanças poderão ser sincronizadas com outros aparelhos. As opções desmarcadas serão preservadas.</p>
    <div class="restore-options">${preview.summary.map(({id,title,describe})=>`<label><input type="checkbox" value="${id}" checked><span><strong>${esc(title)}</strong><small>${esc(describe)}</small></span></label>`).join('')}</div>
    <p class="field-help">Baixe uma cópia dos dados atuais e confira o arquivo antes de continuar. O Retomar será recarregado.</p>
    <button class="btn secondary" id="before-copy">${icon('download')} Baixar cópia atual</button>
    <div class="formerror" role="alert"></div>
    <div class="dialogactions"><button class="btn secondary" id="cancel-restore">Cancelar</button><button class="btn primary" id="apply-copy" disabled>Restaurar seleção</button></div>`);
  const dialog=root.querySelector('dialog'),apply=dialog.querySelector('#apply-copy'),error=dialog.querySelector('.formerror');
  const selected=()=>[...dialog.querySelectorAll('.restore-options input:checked')].map(el=>el.value);
  let copied=false,busy=false;
  const update=()=>{apply.disabled=busy||!copied||!selected().length};
  dialog.querySelector('#before-copy').onclick=()=>{
    try{downloadComplete(copy,true);copied=true;error.textContent='';update()}catch(e){error.textContent=e.message}
  };
  dialog.querySelector('#cancel-restore').onclick=()=>closeModal(true);
  dialog.onchange=update;
  apply.onclick=submitOnce(async()=>{
    const ids=selected();
    if(!copied||!ids.length||!confirm('Substituir os dados selecionados e recarregar o Retomar?'))return;
    busy=true;update();
    try{
      await preview.commit(ids,()=>dialog.isConnected&&dialog.open);
      closeModal(true);location.reload();
    }catch(e){error.textContent='Falha na restauração. '+e.message;busy=false;update()}
  });
}
function backupSection(){return `<div class="settings-backup"><h3>Backup completo do Retomar</h3><p>Inclui as quatro guias, aparência e preferências. Para copiar uma única guia, use a engrenagem ao lado do título. Arquivos antigos do Planejamento também são aceitos.</p><div class="settings-buttons"><button class="btn secondary" data-action="export-complete">${icon('download')} Baixar backup completo</button><button class="btn secondary" data-action="import">${icon('upload')} Restaurar backup</button></div><input hidden type="file" id="backup-file" accept="application/json,.json"><details class="settings-details"><summary>Onde meus dados ficam?</summary><p>Os itens são salvos neste navegador. A conexão com o GitHub mantém uma cópia criptografada para sincronizar entre aparelhos. O JSON contém dados pessoais legíveis. Credenciais, conexões e permissões de notificações ficam fora do arquivo.</p></details></div>`}
function renderSettings(){return `${pageHeading('Configurações','Preferências e dados do aplicativo.')}<div class="settings-stack">${installSection()}<section class="settingscard"><div class="settings-heading"><span class="settings-icon">${icon('appearance')}</span><div><h2>Aparência</h2><p>Escolha um visual único ou personalize cada guia.</p></div></div>${lookFields()}<p class="field-help">Cada aparelho respeita o movimento reduzido do sistema.</p></section>${planningUI?.settings()||''}${syncUI?.card(backupSection())||''}<section class="settingscard"><div class="settings-heading"><span class="settings-icon">${icon('device')}</span><div><h2>Ajuda</h2><p>Orientações de uso.</p></div></div><details class="settings-details"><summary>Como organizar meus itens?</summary><p>Em Planejamento, escolha o agrupamento por área, por prioridade ou sem grupos. Toque no título, na área, no prazo, na prioridade ou no andamento para alterar rapidamente. Use Selecionar para ações em lote. Desfazer reverte a última alteração desta sessão, se os registros não tiverem mudado depois. Use Gerenciar para editar, mover, arquivar ou configurar notificações. Para mover uma tarefa, segure e arraste qualquer ponto do cartão. Pelo teclado, foque o cartão e use Alt + setas. No fim do formulário de uma nova tarefa, abra Criar ou editar áreas. Em Arquivadas, restaure tarefas quando quiser. Arquivar um item também oculta seus subitens; restaurá-lo preserva os subitens arquivados individualmente. No agrupamento por prioridade, arraste entre os grupos para mudar a prioridade. Crie etapas pelo botão + do próprio cartão. Em Organizar, escolha o agrupamento e a ordem dos itens principais e dos subitens. Remova um filtro pelo × ao lado dele. Use Expandir todos os subitens ou Recolher todos os subitens para controlar a visualização atual. Os subitens aparecem abaixo do item principal em todos os agrupamentos. Toque no contador para recolher ou expandir as etapas. O agrupamento usa a prioridade ou o prazo do item principal; cada subitem conserva suas próprias informações. Prioridade, andamento e datas são alterados em Gerenciar. A lista de etapas pode usar sua ordem manual, prioridade ou data. Concluir o item principal não conclui os subitens automaticamente.</p></details><details class="settings-details"><summary>Como voltar à tela anterior?</summary><p>Use o gesto ou botão de voltar do Android, ou o voltar do navegador. Uma janela aberta é fechada primeiro; depois, você retorna à tela anterior. Se houver texto alterado no formulário, o app pede confirmação antes de descartar.</p></details></section></div><p class="version">Retomar · Versão ${VERSION}</p>`}
function bindApp(){
  if(page==='settings')buildSettingsCategories(document.getElementById('app'),openSettingsCategories,icon);

  bindDrag(document.querySelector('#app'),{onDrop:applyDrop,onMove:moveByDelta,onAnnounce:announceMove});
  bindProfiles();

}
function refreshResults(){beginView();workflowUI?.reconcile();const workflowTools=document.querySelector('#workflow-toolbar');if(workflowTools)workflowTools.outerHTML=workflowUI.toolbar(subitemsControl());updateFilterIndicator(document.querySelector('.filter-toggle'),[status!=='all',scope!=='all',priorityFilter!=='all'].filter(Boolean).length);navigation?.record();const summary=document.querySelector('#results-summary');if(summary)summary.outerHTML=orderToolbar();const selection=document.querySelector('#view-selection');if(selection)selection.outerHTML=viewSelection();const archiveTools=document.querySelector('#archive-toolbar');if(archiveTools)archiveTools.outerHTML=archiveToolbar();const results=document.querySelector('#task-results');const changed=updateMarkup(results,page==='agenda'?renderTimeline():planningResults());if(changed)bindApp();navigation?.record();syncVisualMotion()}
async function action(name,d={}){
  if(name==='plan-settings'){planSettings();return}
  if(name==='export-complete'){await exportComplete();return}
  if(name==='restore-appearance'||name==='restore-window-blur'){recoverLook(name==='restore-window-blur');return}
  if(name==='silhuetta-sync'){if(silhuettaUI)silhuettaUI.openSync();else pendingAction='openSync';return;}
  if(name==='silhuetta-measure'){if(silhuettaUI)silhuettaUI.startMeasurement();else pendingAction='startMeasurement';return;}
  if(name.startsWith('bike-')){bikeUI.action(name,d);return}
  if(name.startsWith('gym-')){await gymUI.action(name,d);return;}
  if(name.startsWith('workflow-')){if(fatal){toast('Recupere os dados antes de editar.');return;}try{await workflowUI.action(name,d)}catch(e){toast(e.message)}return;}
  if(name==='home'){
    if(document.querySelector('dialog[open]')&&!closeModal())return;
    await action('page',{page:'plan'});return;
  }
  if(name.startsWith('planning-')){await planningUI.action(name,d);return}
  if(['page','area','areas','status','scope','undated','clear','priority-filter'].includes(name)){collections.reset();collapsedMatches.clear();}
  if(name==='active-view'){await action('archive-view',{mode:'active'});return}
  if(name==='archive-view'){if(!['plan','agenda'].includes(page))page='plan';archiveMode=d.mode==='archived';status='all';scope='all';query='';priorityFilter='all';collections.reset();render();return}
  if(name==='archive-item'||name==='restore-item'){await archiveTask(d.id,name==='archive-item');return}
  if(name==='archive-completed'){await archiveCompleted();return}
  if(name==='show-more'){const before=[...document.querySelectorAll('[data-drag-item]')].map(el=>el.dataset.dragItem);collections.more(d.collection);refreshResults();[...document.querySelectorAll('[data-drag-item]')].find(el=>!before.includes(el.dataset.dragItem))?.querySelector('.manage-task')?.focus();return}
  if(name==='expand-subitems'||name==='collapse-subitems'){const collapse=name==='collapse-subitems';for(const t of filtered()){if(collapse){collapsedItems.add(t.id);collapsedMatches.add(t.id)}else{collapsedItems.delete(t.id);collapsedMatches.delete(t.id)}}persistSubitems();refreshResults();document.querySelector('[data-action="expand-item"]')?.focus();return}
  if(name==='expand-item'){const t=state.items[d.id];if(!t||t.deleted||t.parentId)return;if(isExpanded(t)){collapsedItems.add(d.id);collapsedMatches.add(d.id)}else{collapsedItems.delete(d.id);collapsedMatches.delete(d.id)}persistSubitems();refreshResults();document.querySelector(`[data-action="expand-item"][data-id="${CSS.escape(d.id)}"]`)?.focus();return}
  if(name==='reveal-parent'){const t=state.items[d.id];if(!t||t.deleted)return;page='plan';archiveMode=isArchived(state,t);area=t.areaId;query='';scope='all';status='all';priorityFilter='all';collections.reset();collapsedItems.delete(t.id);persistSubitems();render();document.querySelector(`[data-action="expand-item"][data-id="${CSS.escape(t.id)}"]`)?.focus();return}
  if(name==='remove-filter'){if(d.filter==='status')status='all';else if(d.filter==='scope')scope='all';else if(d.filter==='priority')priorityFilter='all';else if(d.filter==='query')query='';else return;collapsedMatches.clear();collections.reset();render();document.querySelector('[data-action="filters"]')?.focus();return}
  if(name==='new-subitem'){if(fatal){toast('Recupere os dados em Configurações antes de editar.');return}itemModal(null,null,null,d.parentId);return}
  if(name==='sync')syncUI.open();
  else if(name==='move-item')moveModal(d.id);
  else if(name==='priority-filter'){priorityFilter=priorityFilter===d.priority?'all':d.priority;render()}
  else if(name==='page'){if(page==='silhuetta'&&d.page!=='silhuetta'&&silhuettaUI&&!silhuettaUI.canLeave())return;page=['plan','gym','bike','silhuetta','areas','settings','reminders'].includes(d.page)?d.page:'plan';render();window.scrollTo(0,0)}
  else if(name==='area'){area=d.id;if(!['plan','agenda'].includes(page))page='plan';render()}
  else if(name==='areas'){page='areas';render();window.scrollTo(0,0)}
  else if(name==='status'){status=d.status;render()}
  else if(name==='scope'){page='plan';scope=d.scope;status='open';render()}
  else if(name==='undated'){page='plan';scope='undated';status='open';area='all';query='';render()}
  else if(name==='ordering'||name==='filters')openViewOptions(name)
  else if(name==='clear'){status='all';scope='all';priorityFilter='all';query='';render()}
  else if(name==='new'||name==='edit'){if(fatal){toast('Recupere os dados em Configurações antes de editar.');return}itemModal(name==='edit'?d.id:null,d.areaId,d.priority)}
  else if(name==='toggle'){
    if(fatal)return;
    const saved=await mutate(s=>{const t=s.items[d.id];if(!t||t.deleted)throw Error('Este item não está mais disponível.');updateItem(s,t.id,{status:t.status==='done'?'pending':'done'},deviceId)},'Alteração salva neste aparelho.');
    if(saved&&state.items[d.id]?.status==='done'&&effectEnabled('controls')){
      const mark=document.querySelector(`[data-action="toggle"][data-id="${CSS.escape(d.id)}"] .checkbox`);
      mark?.animate?.([{transform:'scale(.84)'},{transform:look().motion==='strong'?'scale(1.28)':'scale(1.1)'},{transform:'none'}],{duration:260,easing:'ease-out'});
    }
  }
  else if(name==='new-area'||name==='edit-area'){if(fatal){toast('Recupere os dados antes de editar.');return}areaModal(d.id)}
  else if(name==='move-area'){await mutate(s=>{const list=activeAreas(s),i=list.findIndex(a=>a.id===d.id),j=i+Number(d.delta);if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];list.forEach((a,k)=>{if(a.order!==k){a.order=k;a.revision=stamp(s,deviceId)}})})}
  else if(name==='export')exportBackup();
  else if(name==='raw'){if(repo.raw)download(repo.raw,'retomar-recuperacao-'+today()+'.txt','text/plain');else toast('Não há uma cópia corrompida disponível para baixar.')}
  else if(name==='import')document.querySelector('#backup-file').click();
  else if(name==='example')exampleModal();
  else if(name==='install'){const info=installation.snapshot();if(info.enabled)await installation.install();else if(info.guide){const guide=document.querySelector('#pwa-install-guide');if(guide){guide.hidden=!guide.hidden;updateInstallControls();}}}
}
async function archiveTask(id,archived,expectedRevision){
  if(fatal)return false;const t=state.items[id];if(!t||t.deleted)return false;
  if(archived&&!t.parentId&&subitemsOf(state,id).length&&!confirm('Arquivar este item também retira seus subitens da vista e dos lembretes. Continuar?'))return false;
  const ok=await mutate(s=>setArchived(s,id,archived,deviceId,expectedRevision||itemRevisionKey(t)));
  if(ok){showUndo(archived?'Tarefa arquivada.':'Tarefa restaurada.');restoreUIFocus(dialogs.returnFocus)}return ok;
}
async function archiveCompleted(){
  if(fatal)return;const tasks=completedToArchive(state,selectItems(areaItems(),filterOptions()));
  if(!tasks.length)return;
  if(!confirm(`Arquivar ${tasks.length} tarefa(s) concluída(s) destes filtros? Itens com subitens ainda em aberto serão preservados. Você poderá restaurar depois.`))return;
  const ok=await mutate(s=>{const eligible=new Set(completedToArchive(s).map(t=>t.id));for(const t of tasks){if(!eligible.has(t.id))throw Error('As tarefas mudaram. Confira a lista antes de arquivar.');setArchived(s,t.id,true,deviceId,itemRevisionKey(t));}});
  if(ok)showUndo('Concluídas arquivadas.');
}
function announceMove(message){document.querySelector('#drag-announcement').textContent=message}
function manualOrder(subitem=false){if(subitem){subitemOrder='manual';ui.subitemOrder='manual'}else{sortOrder='manual';ui.order='manual'}saveUI(subitem?'subitemOrder':'order')}
function nextId(list,targetId,position){const at=list.findIndex(x=>x.id===targetId);return position==='before'?targetId:list[at+1]?.id||null}
function visibleCardPositions(){
  const positions=new Map();
  for(const card of document.querySelectorAll('#task-results [data-drag-surface]')){
    const rect=card.getBoundingClientRect();
    if(rect.height&&rect.bottom>0&&rect.top<innerHeight)positions.set(card.dataset.dragItem,rect);
  }
  return positions;
}
function settleCards(previous){
  if(!effectEnabled('cards'))return;
  for(const card of document.querySelectorAll('#task-results [data-drag-surface]')){
    const old=previous.get(card.dataset.dragItem);
    if(!old)continue;
    const rect=card.getBoundingClientRect(),dx=old.left-rect.left,dy=old.top-rect.top;
    if(rect.height&&(dx||dy))card.animate?.([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:look().motion==='strong'?320:150,easing:'cubic-bezier(.2,.8,.25,1)'});
  }
}
async function applyDrop({type,id,target}){
  if(fatal||!target)return;
  const previous=type==='item'&&effectEnabled('cards')?visibleCardPositions():null;
  let destinationParent='';
  const keepCollapsed=target.type==='parent'&&target.node?.hasAttribute('data-drop-collapsed');
  const ok=await mutate(s=>{
    if(type==='area'){const list=activeAreas(s).filter(a=>a.id!==id);reorderAreas(s,id,nextId(list,target.id,target.position),deviceId);return}
    const moving=s.items[id];if(!moving||moving.deleted)throw Error('O item não está mais disponível.');
    let areaId=moving.areaId,priority=moving.priority,parentId=moving.parentId,beforeId=null;
    if(target.type==='area'){areaId=target.id;parentId=''}
    else if(target.type==='priority')priority=target.id;
    else if(target.type==='parent'){parentId=target.id;areaId=s.items[parentId]?.areaId}
    else {
      const other=s.items[target.id];if(!other||other.deleted)throw Error('O destino não está mais disponível.');
      parentId=other.parentId;
      if(parentId)areaId=other.areaId;else if(priorityView())priority=other.priority;else if(groupBy==='area')areaId=other.areaId;
      const list=selectItems(visibleItems(s).filter(t=>t.id!==id&&t.parentId===parentId&&(parentId?true:priorityView()?t.priority===priority:groupBy==='area'?t.areaId===areaId:true)),{order:'manual'});
      beforeId=nextId(list,other.id,target.position);
    }
    moveItem(s,id,{areaId,parentId,priority,beforeId},deviceId);destinationParent=parentId;
  },type==='area'?'Ordem das áreas salva.':'Organização salva.');
  if(ok){manualOrder(!!destinationParent);if(destinationParent&&!keepCollapsed){collapsedItems.delete(destinationParent);collapsedMatches.delete(destinationParent);persistSubitems()}render();if(previous)settleCards(previous);announceMove(type==='area'?'Área movida.':destinationParent?'Item movido para os subitens.':'Item movido.');}
}
async function moveByDelta({type,id,delta}){
  const moving=state.items[id];manualOrder(type!=='area'&&!!moving?.parentId);
  const ok=await mutate(s=>{
    const list=type==='area'?activeAreas(s):selectMovePeers(s,id,{...filterOptions(),area,groupBy,priorityBoard:priorityView()});
    const index=list.findIndex(x=>x.id===id),to=index+delta;if(index<0||to<0||to>=list.length)return;
    const rest=list.filter(x=>x.id!==id),beforeId=rest[to]?.id||null;if(type==='area')reorderAreas(s,id,beforeId,deviceId);else moveItem(s,id,{beforeId},deviceId);
  });
  if(ok){announceMove('Ordem atualizada.');const nodes=[...document.querySelectorAll(type==='area'?`[data-drag-area="${CSS.escape(id)}"]`:`[data-drag-item="${CSS.escape(id)}"][data-drag-surface]`)];nodes.find(n=>n.getClientRects().length)?.focus()}
}
function moveModal(id){
  const t=state.items[id];if(!t||t.deleted)return;
  const revision=itemRevisionKey(t),hasChildren=subitemsOf(state,id).length>0;
  const root=openModal(t.parentId?'Organizar subitem':'Organizar item',`<form id="move-item-form"><div class="formerror" role="alert"></div><p class="confirmtext">${esc(t.title)}</p><div class="field"><label for="move-area">Área</label><select data-full-value id="move-area">${taskAreas().map(a=>`<option value="${esc(a.id)}" ${a.id===t.areaId?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div><div class="field"><label for="move-parent">Item principal</label><select data-full-value id="move-parent" ${hasChildren?'disabled':''}></select><small class="field-help">${hasChildren?'Este item já tem subitens. Ao mudar a área, eles acompanham o item.':'Escolha um item para aninhar ou deixe sem vínculo para usar como item principal.'}</small></div><div class="field"><label for="move-priority">Prioridade</label><select id="move-priority">${PRIORITIES.map(p=>`<option value="${p.id}" ${p.id===t.priority?'selected':''}>${p.symbol} ${p.label}</option>`).join('')}</select></div><div class="field"><label for="move-position">Posição</label><select data-full-value id="move-position"></select></div><p class="small muted">Segure a alça de pontos para arrastar. Na alça, use as setas do teclado para mover dentro da lista.</p><div class="dialogactions"><button type="button" class="btn secondary" id="cancel-move">Cancelar</button><button class="btn primary" type="submit">Salvar organização</button></div></form>`);
  const areaField=root.querySelector('#move-area'),parentField=root.querySelector('#move-parent'),position=root.querySelector('#move-position');
  const positions=(initial=false)=>{
    const all=selectItems(visibleItems(state).filter(x=>x.areaId===areaField.value&&x.parentId===parentField.value),{order:'manual'}),index=all.findIndex(x=>x.id===id),siblings=all.filter(x=>x.id!==id);
    const before=initial&&index>=0?all[index+1]?.id||'':'';
    position.innerHTML='<option value="">No final</option>'+siblings.map(x=>`<option value="${esc(x.id)}" ${x.id===before?'selected':''}>Antes de: ${esc(x.title)}</option>`).join('');refreshSelectHint(position);
  };
  const parents=(selected='')=>{parentField.innerHTML='<option value="">Sem vínculo · item principal</option>'+(hasChildren?'':visibleItems(state).filter(x=>!x.parentId&&x.id!==id&&x.areaId===areaField.value).map(x=>`<option value="${esc(x.id)}" ${x.id===selected?'selected':''}>${esc(x.title)}</option>`).join(''));refreshSelectHint(parentField);};
  parents(t.parentId);positions(true);areaField.onchange=()=>{parents();positions()};parentField.onchange=()=>positions();
  root.querySelector('#cancel-move').onclick=()=>closeModal();
  root.querySelector('form').onsubmit=submitOnce(async e=>{e.preventDefault();const button=e.target.querySelector('[type=submit]');button.disabled=true;const areaId=areaField.value,parentId=parentField.value,priority=root.querySelector('#move-priority').value,beforeId=position.value||null;const ok=await mutate(s=>moveItem(s,id,{areaId,parentId,priority,beforeId,expectedRevision:revision},deviceId),'Organização salva.');if(ok){manualOrder(!!parentId);if(parentId){collapsedItems.delete(parentId);persistSubitems()}render();closeModal(true)}else button.disabled=false});
}

const dialogs=createModalController({icon,esc,action,getNavigation:()=>navigation,getSync:()=>syncUI,syncVisualMotion});
const {openModal,closeModal,canCloseModal}=dialogs;
const {itemModal,areaModal}=createPlanningEditors({
  getState:()=>state,lastArea:()=>ui.lastTaskArea,isReminders:()=>page==='reminders',
  getPlanning:()=>planningUI,deviceId,dialogs,icon,esc,mutate,toast,showUndo,childrenOf,taskAreas,archiveTask,moveModal,
  onSaved({id,parentId,savedId,areaId}){
    let refresh=false;
    if(!id&&!parentId){
      ui.lastTaskArea=areaId;
      saveUI('lastTaskArea');
      if(area!=='all'&&area!==areaId){area=areaId;refresh=true}
    }
    if(!id&&archiveMode){archiveMode=false;refresh=true}
    if(parentId){
      if(!id&&!matchingSubitems(state.items[parentId]).some(child=>child.id===savedId)){
        status=scope=priorityFilter='all';
        query='';
        collections.reset();
        showUndo('Subitem salvo. Filtros limpos para exibi-lo.');
      }
      collapsedItems.delete(parentId);
      collapsedMatches.delete(parentId);
      persistSubitems();
      refresh=true;
    }
    if(refresh)render();
  }
});
function download(content,name,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function exportBackup(){if(fatal){toast('Baixe a cópia para recuperação antes de exportar.');return}try{const current=repo.load();download(JSON.stringify(current,null,2),'retomar-planejamento-'+today()+'.json');toast('Download do backup solicitado. Confira a pasta de downloads.')}catch(e){toast(e.message)}}
async function importFile(e){const file=e.target.files[0];e.target.value='';if(!file)return;if(file.size>25*1024*1024){toast('O arquivo excede o limite de 25 MB.');return}let candidate;try{const input=JSON.parse(await file.text());if(input?.format==='retomar-backup-v1'){if(e.target.id==='plan-file')throw Error('Abra o backup completo nas configurações gerais.');await previewComplete(input);return}candidate=migrateState(input)}catch(err){toast('Backup não importado. '+(err instanceof SyntaxError?'O arquivo não é um JSON válido.':err.message));return}const count=rootItems(candidate).length,childCount=activeItems(candidate).filter(t=>t.parentId).length;const root=openModal('Restaurar Planejamento',`<div class="formerror" role="alert"></div><p class="confirmtext">Este backup contém <strong>${count} ${count===1?'item':'itens'}</strong>${childCount?` e <strong>${childCount} ${childCount===1?'subitem':'subitens'}</strong>`:''} e <strong>${activeAreas(candidate).length} áreas</strong>. A restauração substituirá o planejamento deste aparelho.<br><br>Antes da troca, será solicitado o download de uma cópia dos dados atuais. Confira se o navegador permite o download.</p><div class="dialogactions"><button class="btn secondary" id="cancel-import">Cancelar</button><button class="btn primary" id="confirm-import">Restaurar backup</button></div>`);root.querySelector('#cancel-import').onclick=()=>closeModal(true);root.querySelector('#confirm-import').onclick=submitOnce(async e=>{e.target.disabled=true;try{if(repo.raw)download(repo.raw,'retomar-antes-da-restauracao-'+Date.now()+'.txt','text/plain');else download(JSON.stringify(repo.load(),null,2),'retomar-antes-da-restauracao-'+Date.now()+'.json');const ok=fatal?await mutate(()=>{},'Backup restaurado neste aparelho.',{replace:candidate}):await mutate(s=>Object.assign(s,restoreSnapshot(s,candidate,deviceId)),'Backup restaurado neste aparelho.');if(ok){archiveMode=false;area='all';scope='all';status='all';priorityFilter='all';query='';collections.reset();collapsedItems.clear();collapsedMatches.clear();persistSubitems();render();closeModal(true)}}catch(err){root.querySelector('.formerror').textContent=err.message}e.target.disabled=false})}
function exampleModal(){const root=openModal('Experimentar o planejamento',`<p class="confirmtext">Adicionar quatro itens fictícios às suas áreas? Eles serão salvos neste aparelho e você poderá editá-los ou excluí-los depois.</p><div class="dialogactions"><button class="btn secondary" id="cancel-example">Cancelar</button><button class="btn primary" id="confirm-example">Adicionar exemplos</button></div>`);root.querySelector('#cancel-example').onclick=()=>closeModal(true);root.querySelector('#confirm-example').onclick=submitOnce(async()=>{const ok=await mutate(s=>{const areas=activeAreas(s),find=name=>areas.find(a=>a.name===name)?.id||areas[0].id;const next=new Date();next.setDate(next.getDate()+2);for(const data of [{title:'Separar os textos da semana',areaId:find('Estudos'),date:today(),time:'',status:'pending',priority:'high',notes:'Exemplo fictício · escolha por onde começar.'},{title:'Reservar um momento para caminhar',areaId:find('Saúde'),date:today(),time:'17:00',status:'pending',priority:'normal',notes:''},{title:'Organizar uma gaveta de cada vez',areaId:find('Casa'),date:localDate(next),time:'',status:'doing',priority:'normal',notes:''},{title:'Anotar ideias para um projeto pessoal',areaId:find('Pessoal'),date:'',time:'',status:'pending',priority:'normal',notes:'Sem pressa: a data pode ficar para depois.'}])updateItem(s,uid(),data,deviceId)},'Exemplos fictícios adicionados.');if(ok)closeModal(true)})}
window.addEventListener('storage',e=>{
  if(e.key===BACKGROUND_KEY){background.reload();showSyncedLook();syncUI?.changed();return;}
  if(![UI_KEY,BLUR_KEY].includes(e.key)||!e.newValue)return;
  try{
    const latest=readStoredUI(),data=readAppearance(latest);
    const lookChanged=JSON.stringify(data)!==JSON.stringify(previousLook);
    const orderChanged=['groupBy','order','subitemOrder'].some(k=>latest[k]!==ui[k]);
    if(e.key===BLUR_KEY||orderChanged){receivePreferences();syncUI?.changed();}
    else if(lookChanged){ui=latest;previousLook=data;showSyncedLook();syncUI?.changed();}
  }catch{toast('Não foi possível atualizar as preferências desta janela.')}
});
window.addEventListener('storage',e=>{if(e.key!==DATA_KEY)return;try{state=repo.load();fatal='';render();syncUI?.changed();if(document.querySelector('dialog'))toast('O planejamento foi atualizado em outra janela. Seu formulário foi preservado.')}catch(err){fatal=err.message;syncUI?.localFailure(err.message);render()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{state=repo.load();fatal=''}catch(e){fatal=e.message;syncUI?.localFailure(e.message)}planningUI?.reload();bikeUI?.reload();render();syncUI?.resume()}});
bindWindowEvents({syncVisualMotion,motionPreference,dialogs});
bindAppEvents(document.querySelector('#app'),{
  action,viewKey:()=>page+'|'+area,enterView,selecting:()=>workflowUI?.selecting,hasUndo:()=>!!lastUndo,importFile,
  onSearch(value){query=value;collapsedMatches.clear();collections.reset();refreshResults()},
  onOrder(value){subitemOrder=ui.subitemOrder=value;saveUI('subitemOrder');collections.reset();refreshResults()}
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./service-worker.js',{scope:'./'}).catch(()=>{});
syncUI=createSyncUI({repo,beforeDisconnect:()=>planningUI.unlinkNotices(),syncExtra:syncExtras,icon,esc,openModal,closeModal,toast,onExport:exportBackup,onApply:next=>{state=next;fatal='';render()},isBlocked:()=>!!fatal||dialogs.dirty});
if(fatal)syncUI.localFailure(fatal);
planningUI=createPlanningUI({storage,blocked:()=>!!fatal||repo.blocked,getState:()=>state,icon,esc,openModal,closeModal,toast,onChanged:()=>syncUI?.changed(),
  onOpen:open=>{if(open){if(page==='silhuetta'&&silhuettaUI&&!silhuettaUI.canLeave())return;page='reminders';window.scrollTo(0,0)}render()},
  onEdit:id=>{const t=state.items[id];if(!t||t.deleted)return;if(fatal){toast('Recupere os dados antes de editar.');return}itemModal(id)},
  onClockChange:()=>{if(page==='bike'){bikeUI.refresh();return}if(page==='gym'){gymUI.refreshDate();return}if(page==='plan'||page==='agenda'){const focus=document.hasFocus()?document.activeElement:null;refreshResults();if(focus&&!focus.isConnected)restoreUIFocus(focus)}},
  onComplete:id=>{if(fatal)return;const current=state.items[id];if(!current||current.deleted)return;return mutate(s=>updateItem(s,id,{status:'done',expectedRevision:itemRevisionKey(current)},deviceId),'Tarefa concluída. O lembrete foi retirado.')}
});
const linkedId=new URLSearchParams(location.search).get('item'),linked=linkedId&&state.items[linkedId];if(linked&&!linked.deleted){page='plan';archiveMode=isArchived(state,linked);area=linked.areaId;if(linked.parentId)collapsedItems.delete(linked.parentId)}
function captureView(){return {page,...(page==='silhuetta'?{silhuettaRoute:silhuettaUI?.capture()}:{}),archiveMode,area,status,scope,query,priorityFilter,layout,groupBy,sortOrder,subitemOrder,windows:[...collections.limits]}}
function restoreView(view){
  const saved=cleanView(view);for(const key of ['layout','groupBy','sortOrder','subitemOrder'])if(!Object.hasOwn(view,key))delete saved[key];
  if(saved.groupBy)groupBy=saved.groupBy;if(saved.sortOrder)sortOrder=saved.sortOrder;if(saved.subitemOrder)subitemOrder=saved.subitemOrder;
  archiveMode=view.archiveMode===true;
  page=view.page==='agenda'?'plan':['plan','gym','bike','silhuetta','settings','reminders'].includes(view.page)?view.page:'plan';
  area=view.area===''||view.area==='all'||activeAreas(state).some(a=>a.id===view.area)?view.area:'all';
  status=['all','open',...Object.keys(statusLabel)].includes(view.status)?view.status:'all';
  scope=['all','overdue','today','upcoming','undated'].includes(view.scope)?view.scope:'all';
  query=typeof view.query==='string'?view.query.slice(0,200):'';
  priorityFilter=['all',...PRIORITIES.map(p=>p.id)].includes(view.priorityFilter)?view.priorityFilter:'all';
  collapsedMatches.clear();collections.reset();
  if(Array.isArray(view.windows))for(const entry of view.windows.slice(0,1000))if(Array.isArray(entry)&&typeof entry[0]==='string'&&Number.isSafeInteger(entry[1])&&entry[1]>=0&&entry[1]<=10000)collections.limits.set(entry[0],entry[1]);
  if(page==='silhuetta'){if(silhuettaUI)silhuettaUI.restore(view.silhuettaRoute);else pendingRoute=view.silhuettaRoute}
  render();enterView();
}
bikeUI=createBikeUI({storage,esc,icon,openModal,closeModal,toast,render,download,deviceId,onChanged:()=>syncUI?.changed()});
if(linkedId===BIKE_ITEM||(!linkedId&&bikeUI.hasLive()))page='bike';
gymUI=createGymUI({storage,esc,icon,openModal,closeModal,toast,render,download,onChanged:()=>syncUI?.changed()});
let loadingSilhuetta,pendingRoute,pendingAction;
function mountSilhuetta(){
 const target=document.getElementById('retomar-silhuetta-mount');
 if(silhuettaUI){silhuettaUI.mount(target);return}
 target.textContent='Carregando Silhuetta…';
 if(loadingSilhuetta)return;
 loadingSilhuetta=import('./silhuetta-ui.js').then(({createSilhuettaUI})=>{
  silhuettaUI=createSilhuettaUI({icon,onHome:()=>action('home',{}),motion:()=>effectEnabled('pages'),onAppearance:()=>action('page',{page:'settings'}),onBack:after=>navigation?.backNested(after),onNavigate:({replace}={})=>{if(page==='silhuetta'){syncVisualMotion();if(replace)navigation?.replaceView();else navigation?.record()}}});
  if(page!=='silhuetta')return;
  if(pendingRoute)silhuettaUI.restore(pendingRoute);
  const container=document.getElementById('retomar-silhuetta-mount');
  container.replaceChildren();
  silhuettaUI.mount(container);
  navigation?.replaceView();
  if(pendingAction)silhuettaUI[pendingAction]();
 }).catch(()=>{
  silhuettaUI=null;
  if(page==='silhuetta'){
   const mount=document.getElementById('retomar-silhuetta-mount');
   if(mount){const retry=document.createElement('button');retry.className='btn secondary';retry.textContent='Tentar carregar o Silhuetta novamente';retry.onclick=mountSilhuetta;mount.replaceChildren(retry)}
  }
 }).finally(()=>{loadingSilhuetta=pendingRoute=pendingAction=null});
}
bindSwipe(document.querySelector('#app'),{
  isBlocked:()=>!!document.querySelector('dialog[open]')||!!silhuettaUI?.modalOpen()||document.documentElement.classList.contains('drag-active')||!!workflowUI?.selecting,
  motion:()=>effectEnabled('pages'),
  canMove:(scope,delta)=>scope==='workouts'?page==='gym'&&gymUI.canSwipe(delta):scope==='sections'&&sections.includes(page)&&!!sections[sections.indexOf(page)+delta],
  onMove:async(scope,delta)=>{if(scope==='workouts')gymUI.swipe(delta);else await action('page',{page:sections[sections.indexOf(page)+delta]});enterView()}
});
navigation=createNavigation({capture:captureView,restore:restoreView,hasModal:()=>!!document.querySelector('dialog[open]'),canCloseModal,dismissModal:()=>closeModal(true,true),canLeaveView:(next)=>page!=='silhuetta'||!silhuettaUI||(next.page==='silhuetta'?silhuettaUI.canRestore(next.silhuettaRoute):silhuettaUI.canLeave())});
navigation.start();
workflowUI=createWorkflowUI({storage,getState:()=>state,getView:captureView,getSelectable:()=>filtered().flatMap(t=>[...(!archiveMode||isArchived(state,t)?[t]:[]),...matchingSubitems(t)]),getUndo:()=>lastUndo,onUndo:undoLast,
  onRefresh:render,mutate,deviceId,openModal,closeModal,toast,esc,icon});

render();
if(linked&&!linked.deleted){const button=document.querySelector(`[data-action="edit"][data-id="${CSS.escape(linked.id)}"]`);button?.scrollIntoView({block:'center'});button?.focus({preventScroll:true})}
syncUI.start();
planningUI.start();
bindPageScroll();


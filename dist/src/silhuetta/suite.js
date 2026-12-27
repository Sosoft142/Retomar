export function createSuite(document,window){
const globalThis={};
/* Suite Retomar — interface 1.6.0 */
(function(root){
function createRecoveryKey(namespace){
 const key=namespace+':suite-original-key';let memory='';
 function get(){if(memory)return memory;try{return localStorage.getItem(key)||''}catch{return ''}}
 function set(value,remember=true){memory=String(value||'').trim();try{if(memory&&remember)localStorage.setItem(key,memory);else localStorage.removeItem(key)}catch{}}
 return {get,set,clear:()=>set('')};
}
/* Contrato de teclado e foco inspirado no gerenciamento do Retomar.
   Não cria entradas no histórico nem fecha formulários por conta própria. */
function visibleControl(el){
 if(!el?.isConnected||el.matches(':disabled')||el.closest('[hidden],[inert],[aria-hidden="true"]')||!el.getClientRects().length)return false;
 if(['hidden','collapse'].includes(getComputedStyle(el).visibility))return false;
 // Um <details> recolhido continua tendo caixa em alguns navegadores.
 for(let d=el.closest('details:not([open])');d;d=d.parentElement?.closest('details:not([open])')){
  const summary=Array.from(d.children).find(x=>x.tagName==='SUMMARY');
  if(!summary?.contains(el))return false;
 }
 return true;
}
function tabStops(dialog){
 if(!dialog)return [];
 const items=[...dialog.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable="true"]')].filter(el=>el.tabIndex>=0&&el.type!=='hidden'&&visibleControl(el));
 return items.filter(el=>{
  if(el.type!=='radio'||!el.name)return true;
  const group=items.filter(x=>x.type==='radio'&&x.name===el.name&&x.form===el.form);
  return el===(group.find(x=>x.checked)||group[0]);
 }).sort((a,b)=>(a.tabIndex||Infinity)-(b.tabIndex||Infinity)||0);
}
function trapDialogTab(event,dialog){
 if(event.key!=='Tab'||event.defaultPrevented||!dialog)return false;
 const items=tabStops(dialog),first=items[0],last=items.at(-1),active=document.activeElement;
 if(!first){event.preventDefault();return true;}
 if(!items.includes(active)||event.shiftKey&&active===first||!event.shiftKey&&active===last){
  event.preventDefault();(event.shiftKey?last:first).focus();return true;
 }
 return false;
}
// O rascunho de segredo não é transferido para o histórico, data-* ou HTML.
function hasCredentialDraft(root){
 return !!root&&[...root.querySelectorAll('input[type="password"]:not([disabled])')].some(el=>!el.closest('[hidden],[inert]')&&el.value.trim());
}
root.RetomarSuite=Object.assign(root.RetomarSuite||{},{createRecoveryKey,trapDialogTab,hasCredentialDraft});
})(globalThis);

/* Estado visual é sempre derivado do indicador real; não altera a sincronização. */
(function(root){
 const labels={local:'Não conectado',pending:'Envio pendente',syncing:'Sincronizando',confirmed:'Sincronizado',error:'Sincronização não confirmada'};
 const cloud='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .3-8A5.5 5.5 0 0 0 6.6 9a4.5 4.5 0 0 0 .4 9Z"/></svg>';
 function decorate(){
  const b=document.querySelector('.retomar-sync-trigger');if(!b)return;
  const state=b.dataset.syncState||'local';
  const dialogs=[...document.querySelectorAll('[role="dialog"],.modal')];
  for(const d of dialogs){
   if(!d.isConnected||d.closest('[hidden]'))continue;
   const title=d.querySelector('.modal-head h2,.modal-h h2,.sync-header h2,h2,h3');
   if(!title)continue;
   if(title.textContent.trim()==='Configurações')d.classList.add('suite-settings');
   if(!/^Sincroniza(?:ção|r)/i.test(title.textContent.trim()))continue;
   d.classList.add('suite-sync');
   let banner=d.querySelector('.suite-sync-status');
   if(!banner){
    banner=document.createElement('div');banner.className='suite-sync-status';banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');
    banner.innerHTML=cloud+'<strong></strong>';
    const head=title.closest('.modal-head,.modal-h,.sync-header');
    if(head)head.after(banner);else (d.querySelector('.modal-b')||d).prepend(banner);
   }
   if(banner.dataset.syncState!==state)banner.dataset.syncState=state;
   const strong=banner.querySelector('strong');if(strong.textContent!==(labels[state]||labels.pending))strong.textContent=labels[state]||labels.pending;
   // Keep genuine details, but avoid announcing a second equivalent status.
   const detail=d.querySelector('.sync-state,.sinc-estado');
   if(detail){
    const clean=detail.textContent.trim();
    const duplicate=clean===strong.textContent||({local:['Sincronização desativada','Não conectado'],confirmed:['Sincronizado','Nuvem atualizada e verificada','Nuvem verificada neste aparelho'],pending:['Sincronização pendente','Envio pendente'],syncing:['Enviando…','Recebendo…','Sincronizando'],error:['Erro','Sincronização não confirmada']}[state]||[]).includes(clean);
    if(detail.hidden!==duplicate)detail.hidden=duplicate;
   }
   // O detalhe e as ações próprias não são substituídos; só o estado resumido é comum.
   const primary=d.querySelector('#sincsalvar,#syncMainButton,[data-syncon],[data-syncpush],button[onclick="syncConectar()"],button[onclick="syncEnviar(false)"]');
   if(primary)primary.classList.add('suite-sync-primary');
  }
 }
 function start(){let queued=false;const schedule=()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;decorate()})};const observer=new MutationObserver(schedule);observer.observe(document.getElementById('syncModal'),{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['data-sync-state','hidden']});observer.observe(document.getElementById('syncTrigger'),{attributes:true,attributeFilter:['data-sync-state']});decorate()}
 if(typeof document==='undefined')return;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(globalThis);

/* Compatibilidade com os editores locais: erros associados ao próprio campo,
   rascunhos somente em memória e navegação sem interceptar o sistema. */
(function(root){
 const fieldErrors=new WeakMap();
 let fieldErrorSequence=0;
 function clearFieldError(field){
  const record=fieldErrors.get(field);if(!record)return;
  field.removeAttribute('aria-invalid');field.classList.remove('invalid');
  if(record.created)record.hint.remove();else{record.hint.hidden=true;record.hint.style.display='none';}
  if(record.addedDescription){
   const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!==record.hint.id);
   if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby');
  }
  fieldErrors.delete(field);field.removeEventListener('input',clearOnEdit);field.removeEventListener('change',clearOnEdit);
 }
 function clearOnEdit(event){clearFieldError(event.currentTarget)}
 function setFieldError(field,message,{hintId,focus=true}={}){
  if(!field)return false;
  const old=fieldErrors.get(field);
  if(old){old.hint.textContent=message;if(focus)field.focus();return false;}
  const parent=field.closest('.field,.fld')||field.parentElement;
  if(!parent)return false;
  let hint=hintId&&document.getElementById(hintId),created=!hint;
  if(!hint){hint=document.createElement('span');hint.id='suite-field-error-'+(++fieldErrorSequence);parent.appendChild(hint);}
  hint.classList.add('suite-field-error');hint.setAttribute('role','alert');hint.textContent=message;
  hint.hidden=false;hint.style.display='';field.setAttribute('aria-invalid','true');field.classList.add('invalid');
  const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean),addedDescription=!ids.includes(hint.id);
  if(addedDescription)field.setAttribute('aria-describedby',[...ids,hint.id].join(' '));
  fieldErrors.set(field,{hint,created,addedDescription});
  field.addEventListener('input',clearOnEdit);field.addEventListener('change',clearOnEdit);
  if(focus)field.focus();return false;
 }
 function nativeFieldMessage(field){
  const v=field.validity;
  if(v.valueMissing)return 'Preencha este campo.';
  if(v.badInput)return 'Informe um valor válido.';
  if(v.rangeUnderflow)return 'Informe um valor igual ou maior que '+field.min+'.';
  if(v.rangeOverflow)return 'Informe um valor igual ou menor que '+field.max+'.';
  if(v.stepMismatch)return 'Informe um valor compatível com o intervalo permitido.';
  if(v.typeMismatch)return 'Confira o formato deste campo.';
  return field.validationMessage||'Confira este campo.';
 }
 function handleNativeInvalid(event){const field=event.target;if(field.matches?.('input,select,textarea')&&field.closest('.field,.fld'))setFieldError(field,nativeFieldMessage(field),{focus:false})}
 function gestureBlocked(target,surface){
  if(!target?.closest)return true;
  if(target.closest('input,textarea,select,label,[contenteditable]:not([contenteditable="false"]),[role=slider],[data-no-swipe],.pnav,.cmp-matrix,.table-wrap,canvas'))return true;
  if((window.getSelection?.()?.toString()||'').trim())return true;
  for(let el=target;el&&el!==surface;el=el.parentElement){
   if(el.scrollWidth>el.clientWidth+1&&/^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowX))return true;
  }
  return false;
 }
 root.RetomarSuite=Object.assign(root.RetomarSuite||{},{handleNativeInvalid,gestureBlocked});
})(globalThis);

/* Categorias nativas e resumo visual: apenas apresentação, nenhum acesso aos dados. */
(function(root){
 const s=root.RetomarSuite, glyphs={
  appearance:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 1.5-2.1-.7-1.5.3-2.9 2-2.9H17a4 4 0 0 0 4-4"/><path d="M7 11h.01M10 7h.01M15 7h.01M18 11h.01"/>',
  preferences:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="17" r="2"/>',
  sync:'<path d="M7 18h10a4 4 0 0 0 .3-8A5.5 5.5 0 0 0 6.6 9a4.5 4.5 0 0 0 .4 9Z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-.8.5-1 1-1 2.2M12 17h.01"/>'
 };
 const safe=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function category(key,title,body,glyph='preferences',open=false){
  return '<details class="suite-category" data-suite-category="'+safe(key)+'"'+(open?' open':'')+'><summary><span class="suite-category-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[glyph]||glyphs.preferences)+'</svg></span><span>'+safe(title)+'</span></summary><div class="suite-category-body">'+body+'</div></details>';
 }
 function wrapSettingsGroups(root,expanded=new Set()){
  for(const section of root.querySelectorAll('section[data-suite-group]')){
   if(section.querySelector(':scope > .suite-category'))continue;
   const heading=section.querySelector('h2,h3');if(!heading)continue;
   const key=section.dataset.suiteGroup, holder=document.createElement('div');
   holder.innerHTML=category(key,heading.textContent,'',section.dataset.suiteGlyph||key,expanded.has(key));
   const details=holder.firstElementChild,body=details.querySelector('.suite-category-body');details.id='suite-category-'+key;
   if(heading.id)details.querySelector('summary>span:last-child').id=heading.id;
   heading.remove();
   while(section.firstChild)body.append(section.firstChild);
   section.append(details);
  }
 }
 function syncSummary(date=''){
  return '<div class="suite-settings-sync" role="status" aria-live="polite"><span class="suite-status-dot" aria-hidden="true"></span><div><strong data-suite-sync-label>Não conectado</strong><small data-suite-sync-date>'+safe(date||'Nenhuma sincronização confirmada neste aparelho.')+'</small></div></div>';
 }
 function updateSettingsSync(){
  const trigger=document.querySelector('.retomar-sync-trigger'),state=trigger?.dataset.syncState||'local';
  const labels={local:'Não conectado',pending:'Envio pendente',syncing:'Sincronizando',confirmed:'Sincronizado',error:'Sincronização não confirmada'};
  for(const el of document.querySelectorAll('.suite-settings-sync')){
   if(el.dataset.syncState!==state)el.dataset.syncState=state;
   const label=el.querySelector('[data-suite-sync-label]'),text=labels[state]||labels.pending;
   if(label.textContent!==text)label.textContent=text;
  }
 }
 const start=()=>{let queued=false;const schedule=()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;updateSettingsSync()})};new MutationObserver(schedule).observe(document.getElementById('syncTrigger'),{attributes:true,attributeFilter:['data-sync-state']});schedule()};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 Object.assign(s,{wrapSettingsGroups,settingsSyncSummary:syncSummary,updateSettingsSync});
})(globalThis);

return globalThis.RetomarSuite;
}

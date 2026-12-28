import {resizeTextArea,refreshSelectHint} from './forms.js';

// O contêiner permanece montado quando filtros ou buscas recriam a lista.
export function bindAppEvents(root,{action,viewKey,enterView,selecting,hasUndo,onSearch,onOrder,importFile}){
  root.onclick=async e=>{
    if(e.target.closest('.retomar-silhuetta'))return;
    let b=e.target.closest('[data-action]');
    if(!b&&selecting()&&!e.target.closest('button,a,input,select,textarea,label')){
      b=e.target.closest('[data-drag-item]')?.querySelector(':scope > .task-head > .selection-check');
    }
    if(!b)return;
    if(b.dataset.action==='workflow-mode'&&!selecting()&&hasUndo()){
      // A barra de seleção já oferece Desfazer.
      document.querySelector('#toast-action')?.closest('.toast')?.remove();
    }
    const previous=viewKey();await action(b.dataset.action,b.dataset);if(previous!==viewKey()&&!document.querySelector('dialog[open]'))enterView()};
  root.addEventListener('input',event=>{
    if(event.target.id==='search-input')onSearch(event.target.value);
  });
  root.addEventListener('change',async event=>{
    const target=event.target;
    if(target.id==='area-filter'){
      await action('area',{id:target.value});
      document.querySelector('#area-filter')?.focus({preventScroll:true});
    }else if(target.matches('.subitem-order')){
      onOrder(target.value);
      document.getElementById(target.id)?.focus();
    }else if(target.id==='backup-file')importFile(event);
  });
}

export function bindWindowEvents({syncVisualMotion,motionPreference,dialogs}){
  document.addEventListener('visibilitychange',syncVisualMotion);
  document.addEventListener('focusin',syncVisualMotion);
  document.addEventListener('focusout',()=>queueMicrotask(syncVisualMotion));
  motionPreference.addEventListener?.('change',syncVisualMotion);
  window.addEventListener('resize',()=>{document.querySelectorAll('textarea.short-text').forEach(resizeTextArea);document.querySelectorAll('select[data-full-value]').forEach(refreshSelectHint)});
  window.addEventListener('beforeunload',e=>{if(dialogs.dirty){e.preventDefault();e.returnValue=''}});
}

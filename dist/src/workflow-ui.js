import {PRIORITIES,STATUS_LABELS,updateItem,activeAreas,itemRevisionKey} from './domain.js';
import {batchTargets,bulkChange,cleanView} from './workflows.js';
import {submitOnce,checkForm,bindItemSchedule,restoreUIFocus,clearFieldError,clockFields,bindClockFields} from './forms.js';

export function createWorkflowUI({getState,getView,getSelectable,getUndo,onUndo,onRefresh,mutate,deviceId,openModal,closeModal,toast,esc,icon}){
  const selected=new Set();let selecting=false,viewKey='';
  const priorities=PRIORITIES.map(p=>[p.id,p.label]),statuses=Object.entries(STATUS_LABELS);
  const options=(values,current)=>values.map(([value,label])=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`).join('');
  const actions=(label='Salvar')=>`<div class="dialogactions"><button type="button" class="btn secondary" data-workflow-cancel>Cancelar</button><button type="submit" class="btn primary">${label}</button></div>`;
  const error=()=>'<p class="formerror" role="alert" tabindex="-1"></p>';
  function prepare(root,save){
    root.querySelector('[data-workflow-cancel]').onclick=()=>closeModal();
    root.querySelector('form').onsubmit=submitOnce(async event=>{
      if(!checkForm(event.target))return;
      const button=event.target.querySelector('[type=submit]');button.disabled=true;
      try{await save(event.target)}catch(e){const field=root.querySelector('.formerror');field.textContent=e.message;field.focus();field.scrollIntoView({block:'nearest'});}
      finally{button.disabled=false;}
    });
  }
  function reconcile(){
    const view=getView();if(!['plan','agenda'].includes(view.page)){selected.clear();selecting=false;}
    const key=JSON.stringify(cleanView(view));
    if(viewKey&&key!==viewKey)selected.clear();viewKey=key;
    if(!selected.size)return;
    const allowed=new Set(getSelectable().map(t=>t.id));
    for(const id of selected)if(!allowed.has(id))selected.delete(id);
  }
  function toolbar(extra=''){
    return `<div id="workflow-toolbar" class="workflow-toolbar"><div class="workflow-tools"><button type="button" class="textbtn ${selecting?'selected':''}" data-action="workflow-mode" aria-pressed="${selecting}">${icon('check')} ${selecting?'Sair da seleção':'Selecionar'}</button>${extra}${getUndo()?`<button type="button" class="textbtn" data-action="workflow-undo" aria-label="Desfazer última alteração">${icon('resume')} Desfazer</button>`:''}</div>${selecting?`<section class="bulk-bar" aria-label="Ações das tarefas selecionadas"><strong role="status">${selected.size} ${selected.size===1?'selecionada':'selecionadas'}</strong><button type="button" class="textbtn" data-action="workflow-all">Selecionar exibidas</button>${selected.size?'<button type="button" class="textbtn" data-action="workflow-none">Limpar seleção</button>':''}<button type="button" class="btn primary" data-action="workflow-bulk" ${selected.size?'':'disabled'}>Alterar seleção</button></section>`:''}</div>`;
  }
  function selectionButton(t){return `<button type="button" role="checkbox" aria-checked="${selected.has(t.id)}" class="taskcheck selection-check ${selected.has(t.id)?'chosen':''}" data-action="workflow-select" data-id="${esc(t.id)}" aria-label="Selecionar: ${esc(t.title)}"><span class="checkbox">${selected.has(t.id)?icon('check'):''}</span></button>`;}
  function quickField(t,field,markup){
    if(selecting)return field==='status'?`<span class="task-status-label">${markup}</span>`:markup;
    const title=field==='title'?'título':field==='areaId'?'área':field==='deadline'?'prazo':field==='priority'?'prioridade':'andamento';
    const cls=field==='title'?'quick-title':field==='areaId'?'task-area-label':field==='deadline'?(t.date?'due-date':'no-date'):field==='priority'?'task-priority-label':'task-status-label';
    return `<button type="button" class="quick-edit ${cls}" data-action="workflow-quick" data-id="${esc(t.id)}" data-field="${field}" aria-label="Alterar ${title} de ${esc(t.title)}" title="Alterar ${title}">${markup}</button>`;
  }
  function quickModal(id,field){
    const child=field==='areaId'&&getState().items[id]?.parentId;
    if(child)id=child;
    const task=getState().items[id];if(!task||task.deleted)throw Error('Esta tarefa não está mais disponível.');
    if(!['deadline','priority','status','title','areaId'].includes(field))return;
    const revision=itemRevisionKey(task),label=field==='title'?'Alterar título':field==='areaId'?'Alterar área':field==='deadline'?'Alterar prazo':field==='priority'?'Alterar prioridade':'Alterar andamento';
    const fields=field==='title'?`<div class="field"><label for="quick-value">Título</label><textarea id="quick-value" required maxlength="200">${esc(task.title)}</textarea></div>`:field==='areaId'?`<div class="field"><label for="quick-value">Área</label><select id="quick-value">${options([['','Sem área'],...activeAreas(getState()).map(a=>[a.id,a.name])],task.areaId)}</select></div>`:field==='deadline'?`<div class="fieldsrow"><div class="field"><label for="quick-date">Data <span id="quick-date-optional">· opcional</span></label><input id="quick-date" type="date" min="1900-01-01" max="2200-12-31" value="${task.date}"></div><div class="field"><label for="quick-time-hour">Horário · opcional</label>${clockFields('quick-time',task.time,{help:'quick-schedule-help'})}</div></div><small class="field-help" id="quick-schedule-help"></small><button type="button" class="textbtn" id="quick-clear">Remover data e horário</button>`:`<div class="field"><label for="quick-value">${field==='priority'?'Prioridade':'Andamento'}</label><select id="quick-value">${options(field==='priority'?priorities:statuses,task[field])}</select></div>`;
    const root=openModal(label,`<form>${error()}<p class="quick-task-name">${esc(task.title)}</p>${child?'<p class="field-help">A área será aplicada à tarefa principal e a todos os seus subitens.</p>':''}${fields}${actions('Salvar alteração')}</form>`,{className:'quick-dialog'});
    const schedule=field==='deadline'?bindItemSchedule({dateInput:root.querySelector('#quick-date'),timeInput:root.querySelector('#quick-time'),dateOptional:root.querySelector('#quick-date-optional'),help:root.querySelector('#quick-schedule-help'),clearButton:root.querySelector('#quick-clear'),onClear:()=>root.querySelector('#quick-date').dispatchEvent(new root.ownerDocument.defaultView.Event('change',{bubbles:true}))}):null;
    prepare(root,async()=>{
      if(schedule&&!schedule.validate()){checkForm(root.querySelector('form'));return;}
      const fields=field==='deadline'?{date:root.querySelector('#quick-date').value,time:root.querySelector('#quick-time').value}:{[field]:root.querySelector('#quick-value').value.trim()};
      if(await mutate(s=>updateItem(s,id,{...fields,expectedRevision:revision},deviceId),'Alteração salva.'))closeModal(true);
    });
  }
  function bulkModal(){
    reconcile();const targets=batchTargets(getState(),selected);if(!targets.length)return;
    const areas=[['','Sem área'],...activeAreas(getState()).map(a=>[a.id,a.name])],archived=getView().archiveMode;
    const root=openModal('Alterar tarefas selecionadas',`<form id="bulk-form">${error()}<p class="confirmtext">${targets.length} ${targets.length===1?'tarefa selecionada':'tarefas selecionadas'}. A alteração será aplicada a toda a seleção.</p><div class="field"><label for="bulk-kind">O que alterar</label><select id="bulk-kind">${options([['deadline','Prazo'],['area','Área'],['priority','Prioridade'],['status','Andamento'],['archive',archived?'Restaurar tarefas':'Arquivar tarefas']],'deadline')}</select></div><div id="bulk-fields"></div><p class="field-help" id="bulk-family-note"></p>${actions('Aplicar à seleção')}</form>`,{className:'bulk-dialog'});
    const kind=root.querySelector('#bulk-kind'),container=root.querySelector('#bulk-fields'),note=root.querySelector('#bulk-family-note');let bulkClock=null;
    function fields(){
      container.innerHTML=kind.value==='deadline'?`<div class="field"><label for="bulk-date-mode">Data</label><select id="bulk-date-mode">${options([['set','Definir uma data'],['clear','Remover data e horário']],'set')}</select></div><div class="field"><label for="bulk-date">Nova data</label><input type="date" id="bulk-date" min="1900-01-01" max="2200-12-31" required></div><div class="field"><label for="bulk-time-mode">Horário</label><select id="bulk-time-mode">${options([['keep','Manter o horário de cada tarefa'],['set','Definir o mesmo horário'],['clear','Remover horário']],'keep')}</select></div><div class="field"><label for="bulk-time-hour">Novo horário</label>${clockFields('bulk-time')}</div>`:kind.value==='area'?`<div class="field"><label for="bulk-value">Área de destino</label><select id="bulk-value">${options(areas,'')}</select></div>`:['priority','status'].includes(kind.value)?`<div class="field"><label for="bulk-value">${kind.value==='priority'?'Prioridade':'Andamento'}</label><select id="bulk-value">${options(kind.value==='priority'?priorities:statuses,kind.value==='priority'?'normal':'pending')}</select></div>`:`<p class="confirmtext">${archived?'As tarefas voltarão ao planejamento.':'As tarefas sairão do planejamento e dos avisos. Elas poderão ser restauradas depois.'}</p>`;
      note.textContent=kind.value==='area'?'Ao transferir uma tarefa principal, todos os seus subitens acompanham a área. Para transferir apenas um subitem, selecione também a tarefa principal.':kind.value==='archive'?'Arquivar uma tarefa principal também oculta seus subitens. Para restaurar um subitem, restaure também a tarefa principal.':'Cada subitem mantém seu prazo e andamento, exceto quando também estiver selecionado.';
      container.querySelectorAll('input,select').forEach(field=>{field.addEventListener('input',()=>clearFieldError(field));field.addEventListener('change',()=>clearFieldError(field));});
      if(kind.value==='deadline'){
        bulkClock=bindClockFields(root.querySelector('#bulk-time'));
        const update=()=>{const clear=root.querySelector('#bulk-date-mode').value==='clear',mode=root.querySelector('#bulk-time-mode').value;root.querySelector('#bulk-date').disabled=clear;root.querySelector('#bulk-time-mode').disabled=clear;bulkClock.setEnabled(!clear&&mode==='set');};
        root.querySelector('#bulk-date-mode').onchange=update;root.querySelector('#bulk-time-mode').onchange=update;update();
      }
    }
    kind.onchange=fields;fields();
    prepare(root,async()=>{
      const change={kind:kind.value};
      if(change.kind==='deadline'&&!root.querySelector('#bulk-time').disabled&&!bulkClock.validate(true)){checkForm(root.querySelector('form'));return;}
      if(change.kind==='deadline')Object.assign(change,{clear:root.querySelector('#bulk-date-mode').value==='clear',date:root.querySelector('#bulk-date').value,timeMode:root.querySelector('#bulk-time-mode').value,time:root.querySelector('#bulk-time').value});
      else if(change.kind==='area')change.areaId=root.querySelector('#bulk-value').value;
      else if(change.kind==='archive')change.archived=!archived;
      else change.value=root.querySelector('#bulk-value').value;
      if(await mutate(s=>bulkChange(s,targets,change,deviceId),`${targets.length} tarefa(s) atualizada(s).`)){selected.clear();selecting=false;onRefresh();closeModal(true);}
    });
  }
  async function action(name,data){
    if(name==='workflow-mode'){selecting=!selecting;selected.clear();onRefresh();return;}
    if(name==='workflow-select'){const focus=document.activeElement;if(selected.has(data.id))selected.delete(data.id);else selected.add(data.id);onRefresh();restoreUIFocus(focus);return;}
    if(name==='workflow-all'){for(const node of document.querySelectorAll('[data-action="workflow-select"]'))selected.add(node.dataset.id);onRefresh();return;}
    if(name==='workflow-none'){const focused=document.activeElement?.dataset.action===name;selected.clear();onRefresh();if(focused)document.querySelector('[data-action="workflow-all"]')?.focus({preventScroll:true});return;}
    if(name==='workflow-undo'){await onUndo();return;}
    if(name==='workflow-bulk'){bulkModal();return;}
    if(name==='workflow-quick')quickModal(data.id,data.field);
  }
  return {toolbar,quickField,selectionButton,reconcile,action,get selecting(){return selecting},isSelected:id=>selected.has(id)};
}

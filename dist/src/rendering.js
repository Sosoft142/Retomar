import {PRIORITIES} from './domain.js';

// Preserva os controles e seus eventos quando os resultados visíveis não mudaram.
const previousMarkup=new WeakMap();
export function rememberMarkup(target,markup){if(target)previousMarkup.set(target,markup)}
export function updateMarkup(target,markup){
  if(!target||previousMarkup.get(target)===markup)return false;
  target.innerHTML=markup;previousMarkup.set(target,markup);return true;
}

export function updateFilterIndicator(button,count){
  if(!button)return;
  if(button.dataset)button.dataset.count=String(count);
  button.classList.toggle('selected',count>0||button.getAttribute('aria-expanded')==='true');
  const label=button.querySelector('span');if(label)label.textContent='Filtros'+(count?' · '+count:'');
}

// Mesmas cores e identificação de prioridade no planejamento e nos lembretes.
export function taskAppearance(item,areas){
  const areaColor=areas[item.areaId]?.color||'#ffffff';
  return `style="--task-background:${item.color||areaColor};--area-color:${areaColor}"`;
}
export function priorityIndicator(id){
  const priority=PRIORITIES.find(p=>p.id===id);
  return `<span class="task-priority-label" aria-label="Prioridade: ${priority.label}" title="Prioridade: ${priority.label}"><i class="priority-mark" aria-hidden="true">${priority.symbol}</i><span class="priority-name">${priority.label}</span></span>`;
}
export function areaIndicator(area,esc){
  return `<span class="task-area-label" title="${area?'Área: ':''}${esc(area?.name??'Sem área')}"><i class="area-dot" aria-hidden="true"></i><span>${esc(area?.name??'Sem área')}</span></span>`;
}

export function buildSettingsCategories(root,openSettingsCategories,icon){
  root.querySelectorAll('.settings-stack>.settingscard').forEach(card=>{
    const titleElement=card.querySelector('h2'),title=titleElement?.textContent;if(!title)return;
    const details=document.createElement('details'),summary=document.createElement('summary');
    details.className='settings-category';
    details.dataset.category=title;
    details.open=openSettingsCategories.has(title);
    const glyph=card.querySelector('#accent')?'appearance':
      card.classList.contains('install-section')?'download':card.querySelector('#push-status-label')?'device':
      card.classList.contains('sync-card')?'cloud':card.querySelector('.settings-details')?'help':null;
    const mark=card.querySelector('.settings-icon')||document.createElement('span');
    mark.className='settings-icon';
    if(glyph||!mark.firstChild)mark.innerHTML=icon(glyph||'gear');
    const label=document.createElement('span');
    label.textContent=title;
    if(titleElement.id)label.id=titleElement.id;
    summary.append(mark,label);
    details.append(summary);
    const heading=card.querySelector('.settings-heading');
    const status=heading?.querySelector('[role="status"]');
    if(status){status.classList.add('settings-status');details.append(status)}
    const indicator=heading?.querySelector('[data-sync-indicator]');if(indicator)summary.append(indicator);
    const description=heading?.querySelector('p');
    if(description){description.classList.add('field-help','settings-description');details.append(description)}
    (heading||titleElement).remove();
    while(card.firstChild)details.append(card.firstChild);card.append(details);
  });
}

export const viewChoices={
  group:[['none','Sem agrupamento'],['area','Área'],['priority','Prioridade'],['date','Prazo']],
  order:[['manual','Minha ordem'],['priority','Prioridade'],['date','Data'],['title','Título'],['newest','Mais recentes']],
  status:[['all','Todos'],['open','Em aberto'],['pending','Pendente'],['doing','Em andamento'],['done','Concluído'],['canceled','Cancelado']],
  scope:[['all','Com e sem data'],['overdue','Atrasados'],['today','Hoje'],['upcoming','Próximos'],['undated','Sem data']],
  priority:[['all','Todas'],...PRIORITIES.map(p=>[p.id,p.label])]
};
export function renderViewSelection({query,status,scope,priorityFilter,groupBy,sortOrder,subitemOrder},esc,icon){
  const selected=[];
  const chip=(key,label)=>`<button type="button" class="filter-chip" data-action="remove-filter" data-filter="${key}" aria-label="Remover filtro: ${esc(label)}">${esc(label)}${icon('close')}</button>`;
  if(query.trim())selected.push(chip('query','Busca: '+query.trim()));
  if(status!=='all')selected.push(chip('status',viewChoices.status.find(([id])=>id===status)?.[1]));
  if(scope!=='all')selected.push(chip('scope',viewChoices.scope.find(([id])=>id===scope)?.[1]));
  if(priorityFilter!=='all')selected.push(chip('priority','Prioridade '+viewChoices.priority.find(([id])=>id===priorityFilter)?.[1]?.toLocaleLowerCase('pt-BR')));
  const label=(choices,value)=>choices.find(([id])=>id===value)?.[1];
  const organization=[groupBy!=='none'?'Agrupado por '+label(viewChoices.group,groupBy).toLocaleLowerCase('pt-BR'):'',sortOrder!=='manual'?'Itens: '+label(viewChoices.order,sortOrder):'',subitemOrder!=='manual'?'Subitens: '+label(viewChoices.order,subitemOrder):''].filter(Boolean);
  return `<div id="view-selection" class="view-selection" aria-label="Visualização atual"><div class="active-filters" ${selected.length?'':'hidden'}>${selected.join('')}</div><p class="organization-summary">${organization.map(esc).join(' · ')}</p></div>`;
}

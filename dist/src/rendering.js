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

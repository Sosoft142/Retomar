import {readAlerts,BIKE_KEY} from './bike.js';
import {comparable} from './sync/merge.js';
import {createNoticeSync} from './sync/notices.js';
import {PUSH_SERVER} from './push-config.js';
import {PushClient,validatePushOptions,PUSH_KEY,pushScheduleDetails,PUSH_ITEMS_KEY,loadItemPush,validateItemPush} from './push.js';
import {PRIORITIES,activeAreas,isArchived} from './domain.js';
import {submitOnce,checkForm} from './forms.js';
import {updateMarkup} from './rendering.js';
export function createPushUI({storage,blocked,getState,getPreferences,target,esc,icon,toast,openModal,closeModal,onChange,onSharedChange=()=>{},now=()=>Date.now()}){
  const client=new PushClient({storage,blocked,getState,getPreferences,target,server:PUSH_SERVER,onChange:()=>refreshStatus()});let timer,busy=false,itemsRaw,itemsCache={};
  let peerStatus=null;
  const checkPeers=createNoticeSync(client,value=>{peerStatus=value});
  async function syncNotices(args){
    try{
      const ok=await checkPeers(args);
      if(!ok)peerStatus=null;
      return ok&&peerStatus?.message;
    }catch(error){
      peerStatus={message:error.message||'Não foi possível conferir os outros aparelhos.'};
      throw error;
    }finally{refreshStatus()}
  }
  function itemOptions(){const raw=storage.getItem(PUSH_ITEMS_KEY);if(raw!==itemsRaw){const next=loadItemPush({getItem:()=>raw});itemsRaw=raw;itemsCache=next}return itemsCache}
  const check=(id,text,value)=>`<label class="planning-check" for="${id}"><input type="checkbox" id="${id}" ${value?'checked':''}><span>${esc(text)}</span></label>`;
  const time=(id,label,value)=>`<div class="field"><label for="${id}">${label}</label><input id="${id}" type="time" required step="60" value="${esc(value)}"></div>`;
  const leadOptions=current=>[[0,'Na hora'],[5,'5 minutos'],[15,'15 minutos'],[30,'30 minutos'],[60,'1 hora'],[180,'3 horas'],[1440,'1 dia']].map(([v,l])=>`<option value="${v}" ${v===current?'selected':''}>${l}</option>`).join('');
  const reasonLabels={closed:'Concluídas ou canceladas',undated:'Sem data',muted:'Silenciadas neste aparelho',priority:'Prioridade fora da seleção',type:'Tipo de tarefa fora da seleção',area:'Área fora da seleção','invalid-time':'Data ou horário incompatível com o fuso',past:'Horário do aviso já passou'};
  const formatAt=at=>Number.isSafeInteger(at)&&at>=0&&at<=8640000000000000?new Intl.DateTimeFormat('pt-BR',{timeZone:getPreferences().timeZone,dateStyle:'short',timeStyle:'short'}).format(at):'';
  let previewCache;
  function planFor(options){
    const state=getState(),prefs=getPreferences(),at=now(),overrides=itemOptions();
    const bike=storage.getItem(BIKE_KEY),old=previewCache;
    const key=JSON.stringify([state.clock,state.updatedAt,prefs,options]);
    if(old&&old.state===state&&old.key===key&&old.bike===bike&&old.overrides===overrides&&at>=old.at&&at<old.until)return old.plan;
    const alerts=old&&old.bike===bike?old.alerts:readAlerts({getItem:()=>bike},true);
    const plan=pushScheduleDetails(state,prefs,options,at,overrides,alerts);
    previewCache={state,key,bike,overrides,alerts,at,until:Math.min(at+60000,(plan.entries[0]?.at??Infinity)+60001),plan};
    return plan;
  }
  let receipt=null,visible=8;
  const permission=()=>target.Notification?.permission;
  const canTest=()=>client.active&&client.verified&&!client.error&&!busy&&!client.pending&&permission()==='granted';
  const labelFor=n=>n===1?'1 aviso':n+' avisos';
  const stamp=value=>esc(formatAt(value)||'Sem registro');
  function status(){
    if(!PUSH_SERVER)return ['blocked','Servidor ainda não ativado'];
    if(permission()==='denied')return ['blocked','Permissão bloqueada no navegador'];
    if(!client.supported())return ['blocked','Indisponível neste navegador'];
    if(client.pending||busy)return ['waiting','Atualizando'];
    if(client.data?.token&&permission()!=='granted')return ['blocked','Permissão necessária'];
    if(client.error)return ['warning','Atualização pendente'];
    if(client.data?.token&&!client.verified)return ['waiting','Aguardando confirmação atual'];
    if(client.active)return ['ok','Agendamento confirmado'];
    return ['off','Desativado neste aparelho'];
  }
  function statusContent(){
    const [tone,label]=status(),ack=client.data?.lastSchedule;
    const testAt=client.data?.backgroundTestAt;
    const scheduled=Number.isSafeInteger(testAt)&&testAt>now()&&client.active;
    const next=ack?.nextAt;
    const confirmed=tone==='ok'&&ack?.revision;
    let info='';
    if(tone==='off')info='Ative para receber avisos mesmo com o Retomar fechado.';
    if(tone==='blocked')info=permission()==='denied'?'Libere as notificações deste site nas permissões do navegador e revalide a conexão.':'Use um navegador compatível e autorize as notificações.';
    if(tone==='waiting')info='Conferindo a agenda deste aparelho.';
    if(client.error)info=esc(client.error)+(ack?.at?' A fila anterior pode continuar gerando avisos até a atualização ser aceita.':'');
    if(tone==='ok'&&!confirmed)info='Conexão ativa. Revalide para conferir a fila.';
    let summary='';
    if(confirmed){
      const nextText=!ack.count?'Sem avisos pendentes':next>=now()?stamp(next):'Horário já atingido';
      summary=`<div class="push-metrics"><div><span>Na última confirmação</span><strong>${labelFor(ack.count)}</strong></div><div><span>Próximo aviso</span><strong>${nextText}</strong></div></div><small>Atualizado em ${stamp(ack.at)}</small>`;
    }
    return `<div class="push-overview" data-tone="${tone}"><strong id="push-status-label" role="status">${label}</strong>${summary}${info?'<p>'+info+'</p>':''}${scheduled?'<p>Teste previsto para '+stamp(testAt)+'. Pode fechar o app.</p>':''}</div>`;
  }
  function agenda(){
    let plan;
    try{plan=planFor(client.options())}catch(error){return '<p class="planning-warning">'+esc(error.message)+'</p>'}
    const list=plan.entries.filter(e=>e.at>=now());
    const reasons=new Map();
    for(const entry of plan.excluded)reasons.set(entry.reason,(reasons.get(entry.reason)||0)+1);
    if(!list.length)return `<div class="push-reasons"><p>Por que não há aviso calculado?</p>${reasons.size?'<ul>'+[...reasons].map(([reason,count])=>'<li><span>'+reasonLabels[reason]+'</span><strong>'+count+'</strong></li>').join('')+'</ul>':'<p class="field-help">Nenhum prazo futuro disponível. Confira as datas e os filtros.</p>'}</div>`;
    return `<p class="field-help">Previsão local de ${labelFor(list.length)}. Pode incluir avisos já enviados. Fuso de ${esc(getPreferences().timeZone)}.</p>
      <ol class="notice-list">${list.slice(0,visible).map((e,i)=>`<li>${i===0?'<span class="notice-caption">Próximo aviso calculado neste aparelho</span>':''}<strong>${esc(e.title)}</strong><time datetime="${new Date(e.at).toISOString()}">${stamp(e.at)}</time></li>`).join('')}</ol>
      ${list.length>visible?'<button class="textbtn" data-action="planning-push-more">Mostrar mais avisos</button>':''}`;
  }
  function diagnostic(){
    const log=client.diagnostics(),ack=client.data?.lastSchedule;
    const row=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
    const perm=({granted:'Permitida',denied:'Bloqueada',default:'Ainda não solicitada'})[permission()]||'Indisponível';
    const kinds={test:'Teste',schedule:'Atualização da fila',config:'Conexão'};
    const causes={network:'Falha de conexão',timeout:'Tempo esgotado',409:'Conflito na agenda',410:'Inscrição desativada',412:'Inscrição expirada',413:'Agenda muito grande',429:'Aguarde um minuto'};
    const failures=log.failures.slice(0,3).map(f=>{
      const code=f?.code;
      const cause=Object.hasOwn(causes,code)?causes[code]:Number.isInteger(code)?'Erro '+code:'Falha';
      return '<li>'+stamp(f?.at)+' · '+(Object.hasOwn(kinds,f?.kind)?kinds[f.kind]:'Conexão')+' · '+cause+'</li>';
    });
    return `<dl class="push-facts">
      ${row('Permissão no navegador',perm)}
      ${row('Prazos de outros aparelhos',!client.options().receiveShared?'Desativado':!client.active?'Ative os avisos neste aparelho':client.data.link?.published?'Vínculo ativo':'Aguardando sincronização')}
      ${row('Envio para outros aparelhos',esc(peerStatus?.message||'Aguardando sincronização com a nuvem.'))}
      ${row('Última tentativa de conexão',stamp(log.at))}
      ${row('Último agendamento aceito pelo servidor',ack?.at?stamp(ack.at):'Ainda sem confirmação')}
      ${row('Último teste imediato aceito',stamp(client.data?.lastTestAcceptedAt))}
      ${row('Último aviso recebido pelo navegador',receipt?stamp(receipt.receivedAt):'Sem registro')}
      ${receipt?row('Exibição',receipt.presented?'Solicitação aceita pelo navegador':'Não foi possível mostrar o aviso'):''}
    </dl>${failures.length?'<h3>Falhas recentes</h3><ul class="notice-errors">'+failures.join('')+'</ul>':''}
    <p class="field-help">O recebimento pelo navegador não confirma que você viu ou ouviu o aviso. Os registros ficam neste aparelho.</p>`;
  }
  function refreshStatus(){
    const find=selector=>target.document?.querySelector(selector);
    for(const [id,content] of [['push-delivery-status',statusContent],['push-diagnostic',diagnostic],['push-agenda',agenda]]){
      const panel=find('#'+id);
      if(panel)updateMarkup(panel,content());
    }
    const actions=find('#push-controls'),repair=find('#push-maintenance');
    if(actions&&actions.dataset.state!==controlState()){
      actions.dataset.state=controlState();
      updateMarkup(actions,controls());
      if(repair)updateMarkup(repair,maintenance());
    }
    const enable=find('[data-action="planning-push-enable"]');
    if(enable){
      enable.textContent=client.active?'Revalidar conexão':'Ativar neste aparelho';
      enable.disabled=!PUSH_SERVER||!client.supported()||permission()==='denied'||busy||client.pending;
      enable.classList.toggle('primary',!client.active);
      enable.classList.toggle('secondary',client.active);
    }
    for(const name of ['test','background']){
      const button=find('[data-action="planning-push-'+name+'"]');
      if(button)button.disabled=!canTest()||(name==='background'&&client.data.backgroundTestAt>now());
    }
    const disable=find('[data-action="planning-push-disable"]');
    if(disable)disable.disabled=busy||client.pending;
  }

  function peerSummary(t){
    if(!peerStatus?.confirmed?.length)return '';
    if(peerStatus.source!==comparable(getState()))return '<p class="item-notice">Outros aparelhos aguardam sincronização.</p>';
    return peerStatus.confirmed.map((device,i)=>{
      const at=device.times.get(t.id),reason=device.excluded.get(t.id);
      const label=peerStatus.confirmed.length===1?'Outro aparelho':'Outro aparelho '+(i+1);
      const text=at>=now()?'Previsão para '+formatAt(at):reasonLabels[reason]||'Sem aviso futuro para esta tarefa.';
      return '<p class="item-notice">'+label+' · '+esc(text)+'</p>';
    }).join('');
  }
  function itemSummary(t){
    if(isArchived(getState(),t))return '<p class="item-notice">Tarefa arquivada: não gera avisos.</p>';
    try{
      const plan=planFor(client.options()),next=plan.entries.find(e=>e.item===t.id),reason=plan.excluded.find(e=>e.item===t.id)?.reason;
      return `<p class="item-notice">${next?`Próximo aviso do prazo salvo: <strong>${esc(formatAt(next.at))}</strong>.${target.Notification?.permission!=='granted'?' Permissão de notificações pendente no navegador.':!client.active?' Envio desativado neste aparelho.':client.error||!client.verified?' Confirmação do servidor pendente.':''}`:esc(reasonLabels[reason]||'Nenhum aviso calculado para esta tarefa.')}</p>`+peerSummary(t);
    }catch(error){return `<p class="item-notice">${esc(error.message)}</p>`}
  }
  function preview(o=client.options()){
    let entries;try{entries=planFor(o).entries}catch(error){return `<p class="planning-warning">${esc(error.message)}</p>`}
    const date=new Intl.DateTimeFormat('pt-BR',{timeZone:getPreferences().timeZone,dateStyle:'short',timeStyle:'short'});
    return `<div class="push-preview"><h3>Prévia dos próximos avisos</h3><p class="field-help">${entries.length} ${entries.length===1?'aviso calculado':'avisos calculados'}. Esta prévia não confirma o envio.</p>${entries.length?`<ul>${entries.slice(0,3).map(e=>`<li><strong>${esc(e.title)}</strong><span>${esc(date.format(e.at))}</span></li>`).join('')}</ul>`:'<p class="field-help">Nenhum prazo futuro corresponde às opções escolhidas.</p>'}</div>`;
  }
  const controlState=()=>client.active?'active':client.data?.token?'pending':'off';
  function enableButton(){
    return `<button class="btn ${client.active?'secondary':'primary'}" data-action="planning-push-enable" ${!PUSH_SERVER||!client.supported()||permission()==='denied'||busy||client.pending?'disabled':''}>${client.active?'Revalidar conexão':'Ativar neste aparelho'}</button>`;
  }
  function controls(){
    const enable=enableButton();
    return `<div class="settings-buttons push-main-actions">${client.active?'':enable}<button class="btn secondary" data-action="planning-push-settings">Personalizar avisos</button>${client.active?'<button class="btn primary" data-action="planning-push-test" '+(canTest()?'':'disabled')+'>Testar agora</button>':''}</div>
      ${client.active?`<button class="textbtn push-delayed" data-action="planning-push-background" ${canTest()&&!(client.data.backgroundTestAt>now())?'':'disabled'}>Testar com o app fechado em 2 minutos</button>`:''}`;
  }
  function maintenance(){
    const enable=enableButton();
    return client.data?.token?`<div class="settings-buttons push-maintenance">${client.active?enable:''}<button class="textbtn" data-action="planning-push-disable" ${busy?'disabled':''}>Desativar neste aparelho</button></div>`:'';
  }
  function settings(){
    return `<section class="settingscard push-settings">
      <div class="settings-heading"><span class="settings-icon">${icon('bell')}</span><div><h2>Notificações com o app fechado</h2></div></div>
      <div id="push-delivery-status">${statusContent()}</div>
      <div id="push-controls" data-state="${controlState()}">${controls()}</div>
      <details class="settings-details push-group" data-push-group="agenda"><summary>Ver próximos avisos</summary><div id="push-agenda">${agenda()}</div></details>
      <details class="settings-details push-group" data-push-group="diagnostic"><summary>Diagnóstico e conexão</summary><div id="push-diagnostic">${diagnostic()}</div>
      <div id="push-maintenance">${maintenance()}</div></details>
    </section>`;
  }

  function itemButton(t){let o;try{o=itemOptions()[t.id]}catch{};return `<button type="button" class="item-push-button" data-action="planning-push-item" data-id="${esc(t.id)}" aria-label="Notificações de ${esc(t.title)}" title="${o?.mode==='off'?'Notificações silenciadas':o?.mode==='custom'?'Antecedência personalizada':'Notificações desta tarefa'}">${icon('bell')}${o&&o.mode!=='default'?'<span class="item-push-marker" aria-hidden="true">'+(o.mode==='off'?'−':'•')+'</span>':''}</button>`}
  function itemSettings(id){
    const t=getState().items[id];if(!t||t.deleted)throw Error('Esta tarefa não está disponível.');
    const all=loadItemPush(storage),current=all[id]||{mode:'default'},root=openModal('Notificações desta tarefa',`<form id="item-push-form"><div class="formerror" role="alert" tabindex="-1"></div><p class="confirmtext">${esc(t.title)}</p>${itemSummary(t)}<div class="field"><label for="item-push-mode">Como avisar neste aparelho</label><select data-full-value id="item-push-mode">${[['default','Seguir as configurações gerais'],['off','Silenciar notificações push'],['custom','Usar outra antecedência']].map(([v,l])=>`<option value="${v}" ${current.mode===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="field"><label for="item-push-minutes">Antecedência desta tarefa</label><select id="item-push-minutes">${leadOptions(current.minutes??client.options().priorityMinutes[t.priority])}</select></div><p class="field-help">O ajuste vale apenas para esta tarefa e neste aparelho. Os subitens têm suas próprias opções. Silenciar push mantém os lembretes no sino. Uma antecedência própria substitui os avisos gerais desta tarefa; filtros, privacidade e período silencioso continuam valendo.${!t.date?' Defina uma data para esta tarefa gerar avisos.':''}</p><p class="field-help">${!PUSH_SERVER?'O servidor ainda não foi ativado. Salvar esta opção não ativa o envio.':'As alterações precisam ser confirmadas pelo servidor.'}</p><div class="dialogactions"><button type="button" class="btn secondary" id="item-push-cancel">Cancelar</button><button type="submit" class="btn primary">Salvar opção</button></div></form>`);
    const mode=root.querySelector('#item-push-mode'),minutes=root.querySelector('#item-push-minutes');const update=()=>minutes.disabled=mode.value!=='custom';mode.onchange=update;update();root.querySelector('#item-push-cancel').onclick=()=>closeModal();
    root.querySelector('form').onsubmit=submitOnce(async e=>{try{if(!checkForm(e.target))return;const next=loadItemPush(storage),value=validateItemPush({mode:mode.value,minutes:Number(minutes.value)});if(value.mode==='default')delete next[id];else next[id]=value;const raw=JSON.stringify(next);storage.setItem(PUSH_ITEMS_KEY,raw);if(storage.getItem(PUSH_ITEMS_KEY)!==raw)throw Error('Não foi possível salvar neste aparelho.');await client.sync();closeModal(true);onSharedChange();onChange();toast(client.error?'Opção salva neste aparelho; o envio ao servidor está pendente.':'Opção de notificação salva neste aparelho.')}catch(error){const field=root.querySelector('.formerror');field.textContent=error.message;field.focus()}});
  }
  async function action(name,data={}){
    if(name==='planning-push-more'){
      visible+=8;
      const panel=target.document.querySelector('#push-agenda');
      updateMarkup(panel,agenda());
      const first=panel.querySelectorAll('li')[visible-8];
      if(first){first.tabIndex=-1;first.focus({preventScroll:true});first.scrollIntoView({block:'nearest'})}
      return;
    }
    if(name==='planning-push-item'){itemSettings(data.id);return}

    if(name!=='planning-push-settings'){
      if(busy)return;busy=true;refreshStatus();
      try{if(name==='planning-push-disable'){await client.disable();toast('Notificações desativadas neste aparelho.')}else if(name==='planning-push-background'){const at=await client.backgroundTest();toast('Teste agendado para '+new Date(at).toLocaleTimeString('pt-BR')+'. Pode fechar o Retomar.')}else if(name==='planning-push-test'){await client.test();toast('Teste aceito pelo serviço. Confira a notificação neste aparelho.')}else if(name==='planning-push-enable'){await client.enable(client.options());toast('Agendamento confirmado pelo servidor.')}}finally{busy=false;refreshStatus();if(['planning-push-enable','planning-push-disable'].includes(name))onSharedChange();onChange()}
      return;
    }
    const o=client.options(),areas=activeAreas(getState()),root=openModal('Personalizar notificações',`<form id="push-settings-form"><div class="formerror" role="alert" tabindex="-1"></div><p class="settings-intro">Só neste aparelho. Salvar não ativa as notificações.</p><fieldset class="push-fieldset"><legend>Quando avisar</legend><div class="field"><label for="push-common-lead">Antecedência padrão</label><select id="push-common-lead">${leadOptions(o.minutes)}</select><small class="field-help" id="push-common-hint">Ao alterar, este valor passa a valer para todas as prioridades. Exceções por prioridade ficam em O que avisar; ajustes por tarefa ficam em Gerenciar → Notificações.</small></div>${time('push-time','Horário para tarefas sem horário',o.defaultTime)}${check('push-at-deadline','Avisar também na hora do prazo',o.atDeadline)}<details class="settings-details"><summary>Período silencioso</summary>${check('push-quiet','Usar período silencioso',o.quietEnabled)}<div class="fieldsrow">${time('push-quiet-start','Silêncio a partir de',o.quietStart)}${time('push-quiet-end','Retomar avisos às',o.quietEnd)}</div><p class="field-help">Durante o período silencioso, os avisos aguardam o horário de retomada, mesmo que isso ocorra depois do prazo. Avisos do mesmo item que coincidirem nesse horário serão reunidos. Fuso: ${esc(getPreferences().timeZone)}.</p></details><p class="field-help">Se a antecedência já passou, o aviso fica para o prazo, salvo se já enviado.</p></fieldset><details class="settings-details"><summary>O que avisar</summary><fieldset class="push-fieldset"><legend>Planejamento</legend>${check('push-items','Tarefas principais',o.includeItems)}${check('push-subitems','Subitens',o.includeSubitems)}<div class="push-priorities">${PRIORITIES.map(p=>`<div class="push-priority">${check('push-priority-'+p.id,p.label,o.priorities.includes(p.id))}<div class="field"><label for="push-lead-${p.id}">Antecedência · ${p.label}</label><select id="push-lead-${p.id}">${leadOptions(o.priorityMinutes[p.id])}</select></div></div>`).join('')}</div><details class="settings-details"><summary>Filtrar áreas</summary>${check('push-all-areas','Todas as áreas, incluindo novas áreas',!o.areas.length)}<div class="push-areas">${areas.map((a,i)=>check('push-area-'+i,a.name,!o.areas.length||o.areas.includes(a.id))).join('')}</div><p class="field-help">Com todas as áreas selecionadas, áreas criadas depois também serão incluídas.</p></details></fieldset><fieldset class="push-fieldset"><legend>Bicicleta</legend>${check('push-bike','Incluir lembretes da bicicleta',o.includeBike)}<p class="field-help">Inclui os lembretes já configurados na Bicicleta.</p></fieldset></details><details class="settings-details"><summary>Som e privacidade</summary><fieldset class="push-fieldset"><legend>Conteúdo e apresentação</legend>${check('push-private','Ocultar o título da tarefa na notificação',o.private)}${check('push-silent','Pedir notificações sem som e vibração',o.silent)}${check('push-sticky','Pedir que o aviso permaneça até ser dispensado',o.sticky)}<p class="field-help">O Android e o navegador podem não atender às opções de som e permanência. O serviço recebe o horário, o identificador da tarefa, a inscrição deste aparelho e o título ou uma mensagem genérica. As notas não são enviadas.</p></fieldset></details><fieldset class="push-fieldset"><legend>Entre aparelhos</legend>${check('push-shared','Receber alterações de prazos de outros aparelhos',o.receiveShared)}<p class="field-help">Com os avisos ativos e o mesmo backup conectado, este aparelho recebe mudanças do Planejamento mesmo com o app fechado. As regras deste aparelho ficam criptografadas no backup. A bicicleta continua local.</p></fieldset><div id="push-options-preview" aria-live="polite">${preview(o)}</div><div class="dialogactions"><button class="btn secondary" type="button" id="push-cancel">Cancelar</button><button class="btn primary" type="submit">Salvar preferências</button></div></form>`);
    const node=id=>root.querySelector('#'+id),checked=id=>node(id).checked;
    function read(){return validatePushOptions({...o,minutes:Number(node('push-common-lead').value),defaultTime:node('push-time').value,priorities:PRIORITIES.filter(p=>checked('push-priority-'+p.id)).map(p=>p.id),priorityMinutes:Object.fromEntries(PRIORITIES.map(p=>[p.id,Number(node('push-lead-'+p.id).value)])),includeBike:checked('push-bike'),receiveShared:checked('push-shared'),includeItems:checked('push-items'),includeSubitems:checked('push-subitems'),areas:checked('push-all-areas')?[]:areas.filter((a,i)=>checked('push-area-'+i)).map(a=>a.id),atDeadline:checked('push-at-deadline'),quietEnabled:checked('push-quiet'),quietStart:node('push-quiet-start').value,quietEnd:node('push-quiet-end').value,private:checked('push-private'),silent:checked('push-silent'),sticky:checked('push-sticky')})}
    const update=()=>{
      node('push-common-hint').textContent=PRIORITIES.some(p=>node('push-lead-'+p.id).value!==node('push-common-lead').value)?'Há antecedências personalizadas por prioridade em O que avisar. Alterar o padrão substitui esses ajustes.':'Ao alterar, este valor passa a valer para todas as prioridades. Exceções por prioridade ficam em O que avisar; ajustes por tarefa ficam em Gerenciar → Notificações.';
      for(const p of PRIORITIES)node('push-lead-'+p.id).disabled=!checked('push-priority-'+p.id);
      for(const id of ['push-quiet-start','push-quiet-end'])node(id).disabled=!checked('push-quiet');
      areas.forEach((a,i)=>node('push-area-'+i).disabled=checked('push-all-areas'));
      try{const next=read();if(!checked('push-all-areas')&&!next.areas.length)throw Error('Selecione pelo menos uma área ou marque Todas as áreas.');node('push-options-preview').innerHTML=preview(next)}catch(error){node('push-options-preview').innerHTML=`<p class="planning-warning">${esc(error.message)}</p>`}
    };
    node('push-common-lead').addEventListener('change',()=>{for(const p of PRIORITIES)node('push-lead-'+p.id).value=node('push-common-lead').value});
    root.querySelector('form').addEventListener('change',update);update();
    node('push-cancel').onclick=()=>closeModal();root.querySelector('form').onsubmit=submitOnce(async e=>{try{
      if(!checkForm(e.target))return;const next=read();if(!checked('push-all-areas')&&!next.areas.length)throw Error('Selecione pelo menos uma área ou marque Todas as áreas.');
      await client.saveOptions(next);closeModal(true);onSharedChange();onChange();toast(client.active?'Preferências salvas e fila atualizada.':'Preferências salvas neste aparelho. O envio continua desativado.');
    }catch(error){const field=root.querySelector('.formerror');field.textContent=error.message;field.focus();field.scrollIntoView({block:'nearest'})}});
  }
  const reload=e=>{
    if(e.key===PUSH_ITEMS_KEY){client.sync().finally(refreshStatus);return}
    if(e.key===PUSH_KEY+':diagnostics'){refreshStatus();return}
    if(e.key!==PUSH_KEY)return;
    try{const previous=client.active,hadToken=!!client.data?.token;client.reload();if(previous!==client.active||hadToken!==!!client.data?.token)onChange();else refreshStatus()}catch{client.error='Confira as configurações deste aparelho.';refreshStatus()}
  };
  const readReceipt=()=>target.navigator?.serviceWorker?.controller?.postMessage?.({type:'retomar-push-read-receipt'});
  const resume=()=>{if(!target.document?.hidden){readReceipt();client.checked=0;client.sync().finally(refreshStatus)}};
  const renewed=e=>{
    if(e.data?.type==='retomar-push-changed')resume();
    if(e.data?.type==='retomar-push-receipt'){
      const value=e.data.receipt;
      if(Number.isSafeInteger(value?.receivedAt)&&value.receivedAt>=(receipt?.receivedAt||0)&&typeof value.presented==='boolean'){
        receipt={receivedAt:value.receivedAt,presented:value.presented};refreshStatus();
      }
    }
  };
  return {settings,action,itemButton,itemSummary,syncNotices,unlink:()=>client.queue(async()=>{await client.unlink();peerStatus=null;refreshStatus()}),sync:()=>client.sync().finally(refreshStatus),
    start(){
      client.sync().finally(refreshStatus);
      timer=target.setInterval(()=>{if(!target.document?.hidden)client.sync().finally(refreshStatus)},60000);
      target.addEventListener('storage',reload);
      target.addEventListener('online',resume);
      target.navigator?.serviceWorker?.addEventListener?.('message',renewed);readReceipt();
      target.navigator?.serviceWorker?.addEventListener?.('controllerchange',resume);
      target.document?.addEventListener?.('visibilitychange',resume);
    },
    dispose(){
      target.clearInterval(timer);target.removeEventListener('storage',reload);
      target.removeEventListener('online',resume);
      target.navigator?.serviceWorker?.removeEventListener?.('message',renewed);
      target.navigator?.serviceWorker?.removeEventListener?.('controllerchange',resume);
      target.document?.removeEventListener?.('visibilitychange',resume);
    }
  };
}

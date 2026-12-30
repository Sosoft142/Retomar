import {hasVisibleText,validDate} from './domain.js';
export function clearFieldError(field){field.setCustomValidity('');field.removeAttribute('aria-invalid');const hint=field.closest('.field')?.querySelector('.field-error');if(hint)hint.remove();const ids=(field.getAttribute('aria-describedby')||'').split(' ').filter(x=>x&&x!==field.id+'-error');if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby')}
export function showFieldError(field,message){field.setAttribute('aria-invalid','true');const parent=field.closest('.field');if(!parent)return;let hint=parent.querySelector('.field-error');if(!hint){hint=document.createElement('small');hint.className='field-error';hint.id=field.id+'-error';parent.append(hint)}hint.textContent=message;const ids=new Set((field.getAttribute('aria-describedby')||'').split(' ').filter(Boolean));ids.add(hint.id);field.setAttribute('aria-describedby',[...ids].join(' '))}
export function bindFormErrors(form){form.noValidate=true;for(const field of form.querySelectorAll('input,select,textarea')){field.addEventListener('input',()=>clearFieldError(field));field.addEventListener('change',()=>clearFieldError(field))}form.addEventListener('invalid',e=>{const f=e.target;const message=fieldValidationMessage(f);showFieldError(f,message)},true)}
export function checkForm(form){for(const field of form.querySelectorAll('input,textarea'))if(!field.disabled&&['text','search','textarea','password'].includes(field.type)){const message=textFieldError(field.value,field);if(message&&!field.validity.customError)field.setCustomValidity(message)}const valid=form.checkValidity();if(!valid){const first=form.querySelector(':invalid');const details=first?.closest('details');if(details)details.open=true;first?.focus()}return valid}
export const validToken=token=>typeof token==='string'&&token.length>=12&&token.length<=512&&/^[A-Za-z0-9_]+$/.test(token);
export function textFieldError(value,{required=false,maxLength=-1,minLength=-1}={}){if(required&&!hasVisibleText(value))return 'Preencha este campo com texto visível.';if(maxLength>=0&&value.length>maxLength)return `Use no máximo ${maxLength} caracteres.`;if(value&&minLength>=0&&value.length<minLength)return `Use pelo menos ${minLength} caracteres.`;return '';}
export function submitOnce(handler){let pending=false;return async event=>{event.preventDefault();if(pending)return;pending=true;try{return await handler(event)}finally{pending=false}};}

// O horário nunca é descartado por uma edição parcial da data.
export function scheduleFieldErrors(date,time,{dateBadInput=false}={}){
  const errors={};
  if(dateBadInput||(date&&!validDate(date)))errors.date='Escolha uma data válida entre 1900 e 2200.';
  else if(time&&!date)errors.date='Escolha uma data para salvar este horário.';
  if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))errors.time='Informe um horário completo entre 00:00 e 23:59, sem segundos.';
  return errors;
}
// Campos numéricos separados, como a duração na Bicicleta. O valor persistido
// continua sendo HH:MM, e não há painel de horário nativo do navegador.
export function clockFields(id,value='',{name='',help=''}={}){
  const valid=/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'';
  const [hour='',minute='']=valid.split(':');
  const described=help?' aria-describedby="'+help+'"':'';
  return '<div class="clock-parts" role="group" aria-label="Horário em 24 horas">'+
    '<input type="hidden" id="'+id+'"'+(name?' name="'+name+'"':'')+' value="'+valid+'">'+
    '<input type="text" id="'+id+'-hour" data-clock-hour aria-label="Horas" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="HH" value="'+hour+'"'+described+'>'+
    '<span aria-hidden="true">:</span>'+
    '<input type="text" id="'+id+'-minute" data-clock-minute aria-label="Minutos" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="MM" value="'+minute+'"'+described+'></div>';
}
export function bindClockFields(value){
  const group=value.closest('.clock-parts');
  const hour=group.querySelector('[data-clock-hour]'),minute=group.querySelector('[data-clock-minute]');
  const fromParts=()=>{
    const h=hour.value.trim(),m=minute.value.trim();
    const pad=v=>/^\d{1,2}$/.test(v)?v.padStart(2,'0'):v;
    const next=h||m?pad(h)+':'+pad(m):'';
    clearFieldError(hour);clearFieldError(minute);
    if(value.value!==next){value.value=next;value.dispatchEvent(new value.ownerDocument.defaultView.Event('input'));}
  };
  for(const input of [hour,minute]){
    input.addEventListener('input',fromParts);
    input.addEventListener('change',()=>{if(/^\d$/.test(input.value))input.value=input.value.padStart(2,'0');fromParts();});
  }
  return {field:hour,clear(){value.value=hour.value=minute.value='';clearFieldError(hour);clearFieldError(minute);},
    setEnabled(enabled){hour.disabled=minute.disabled=value.disabled=!enabled;clearFieldError(hour);clearFieldError(minute);},
    validate(required=false){clearFieldError(hour);const error=required&&!value.value?'Informe o horário.':scheduleFieldErrors('2000-01-01',value.value).time||'';hour.setCustomValidity(error);return !error;}};
}
export function bindItemSchedule({dateInput,timeInput,dateOptional,help,clearButton,onClear=()=>{}}){
  const clock=bindClockFields(timeInput),timeField=clock.field;
  const refresh=()=>{
    dateInput.required=!!timeInput.value;
    if(dateOptional)dateOptional.textContent=dateInput.required?'· necessária para o horário':'· opcional';
    help.textContent=dateInput.value?'Formato de 24 horas (00:00 a 23:59).':'Pode preencher o horário primeiro; escolha também uma data antes de salvar.';
    clearFieldError(dateInput);clearFieldError(timeField);
  };
  for(const input of [dateInput,timeInput])for(const event of ['input','change'])input.addEventListener(event,refresh);
  clearButton.addEventListener('click',()=>{dateInput.value='';clock.clear();refresh();onClear()});
  refresh();
  return {validate(){
    clearFieldError(dateInput);clearFieldError(timeField);
    const errors=scheduleFieldErrors(dateInput.value,timeInput.value,{dateBadInput:dateInput.validity.badInput});
    dateInput.setCustomValidity(errors.date||'');timeField.setCustomValidity(errors.time||'');
    return Object.keys(errors).length===0;
  }};
}
export function refreshSelectHint(field){
  const text=field.selectedOptions[0]?.textContent||'',parent=field.closest('.field');if(!parent)return;
  let hint=parent.querySelector('.selected-value');
  if(!hint){hint=document.createElement('small');hint.className='field-help selected-value';hint.id=field.id+'-value';parent.append(hint);const ids=new Set((field.getAttribute('aria-describedby')||'').split(' ').filter(Boolean));ids.add(hint.id);field.setAttribute('aria-describedby',[...ids].join(' '));}
  // O seletor nativo não permite quebra de linha; o valor extenso aparece logo abaixo.
  hint.textContent=text;const style=getComputedStyle(field),canvas=document.createElement('canvas'),context=canvas.getContext('2d');if(context)context.font=style.font;const available=field.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-24;hint.hidden=context?context.measureText(text).width<=available:text.length<=30;field.title=text;
}
export function bindSelectHint(field){field.addEventListener('change',()=>refreshSelectHint(field));refreshSelectHint(field)}
export function resizeTextArea(field){field.style.height='auto';field.style.height=(field.scrollHeight+field.offsetHeight-field.clientHeight)+'px'}
export function fitTextArea(field){field.addEventListener('input',()=>resizeTextArea(field));resizeTextArea(field)}

export function fieldValidationMessage(field){
  const v=field.validity;
  if(v.customError)return field.validationMessage;
  if(v.valueMissing)return 'Preencha este campo.';
  if(field.type==='time'&&(v.badInput||v.stepMismatch))return 'Informe um horário completo entre 00:00 e 23:59, sem segundos.';
  if(field.type==='date'&&(v.badInput||v.rangeUnderflow||v.rangeOverflow))return 'Escolha uma data válida entre 1900 e 2200.';
  if(v.rangeUnderflow||v.rangeOverflow)return 'Escolha um valor dentro do intervalo permitido.';
  if(v.typeMismatch||v.badInput)return 'Confira o valor informado.';
  return field.validationMessage;
}

// Após uma renderização, o controle original pode ter sido substituído.
// Recuperar o equivalente evita saltos ao topo e mantém a navegação por teclado.
export function restoreUIFocus(previous,root=document){
  const visible=el=>el&&!el.disabled&&el.getClientRects().length>0;
  let target=previous?.isConnected&&visible(previous)?previous:null;
  if(!target&&previous?.id){const candidate=root.getElementById(previous.id);if(visible(candidate))target=candidate}
  if(!target&&previous?.dataset?.action){const keys=['action','id','parentId','field','page','mode','collection','scope','priority','areaId','layout','date'];target=[...root.querySelectorAll('[data-action]')].find(el=>visible(el)&&keys.every(key=>el.dataset[key]===previous.dataset[key]))}
  if(!target)for(const [key,selector] of [['itemStatus','[data-item-status]'],['itemPriority','[data-item-priority]']]){if(previous?.dataset?.[key])target=[...root.querySelectorAll(selector)].find(el=>visible(el)&&el.dataset[key]===previous.dataset[key]);if(target)break}
  target||=[...root.querySelectorAll('.view-tab, .settings-trigger')].find(visible);
  target?.focus({preventScroll:true});return target||null;
}

export function createModalController({icon,esc,action,getNavigation,getSync,syncVisualMotion}){
  let modalDirty=false,returnFocus;
  function markDirty(){modalDirty=true}
  function openModal(title,body,{id='',className=''}={}){returnFocus=document.activeElement;modalDirty=false;const root=document.querySelector('#dialog-root');root.innerHTML=`<dialog ${id?`id="${esc(id)}"`: ''} ${className?`class="${esc(className)}"`: ''} role="dialog" aria-labelledby="modal-title"><div class="dialoghead"><button type="button" class="iconbtn" id="modal-home" aria-label="Voltar ao planejamento">${icon('resume')}</button><h2 id="modal-title" tabindex="-1">${title}</h2><button class="iconbtn" id="close-modal" aria-label="Fechar formulário">${icon('close')}</button></div><div class="dialogbody">${body}</div></dialog>`;const dialog=root.querySelector('dialog');root.querySelectorAll('form').forEach(bindFormErrors);const initialField=dialog.querySelector('[autofocus]');if(initialField&&window.matchMedia('(pointer: coarse)').matches)initialField.removeAttribute('autofocus');
    if(!dialog.querySelector('[autofocus]'))root.querySelector('#modal-title').setAttribute('autofocus','');
    dialog.showModal();root.querySelector('#modal-home').onclick=()=>action('home');getNavigation()?.modalOpened();root.querySelectorAll('select[data-full-value]').forEach(bindSelectHint);root.querySelector('#close-modal').onclick=()=>closeModal();dialog.addEventListener('cancel',e=>{e.preventDefault();closeModal()});dialog.addEventListener('input',markDirty);dialog.addEventListener('change',markDirty);dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});syncVisualMotion();return root}
  function canCloseModal(){return !modalDirty||confirm('Descartar as alterações deste formulário?')}
  function closeModal(force=false,fromHistory=false){if(!force&&!canCloseModal())return false;const dialog=document.querySelector('#dialog-root dialog');if(!dialog)return true;dialog.close();document.querySelectorAll('.is-editing').forEach(el=>el.classList.remove('is-editing'));document.querySelector('#dialog-root').innerHTML='';modalDirty=false;if(!fromHistory)getNavigation()?.modalClosed();restoreUIFocus(returnFocus);syncVisualMotion();getSync()?.cancelConnection();getSync()?.resume();return true}
  return {openModal,closeModal,canCloseModal,markDirty,
    get dirty(){return modalDirty},
    get returnFocus(){return returnFocus}
  };
}

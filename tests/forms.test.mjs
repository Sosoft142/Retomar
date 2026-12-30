import test from 'node:test';
import assert from 'node:assert/strict';
import {bindItemSchedule,scheduleFieldErrors,fieldValidationMessage,checkForm,deadlineFields,setDeadlineMode,deadlineValues} from '../dist/src/forms.js';
import {initialState,activeAreas,updateItem,validateState} from '../dist/src/domain.js';
import {Repository,DATA_KEY} from '../dist/src/repository.js';
import {JSDOM} from 'jsdom';
class Field extends EventTarget{
  constructor(type,value=''){super();this.type=type;this.value=value;this.required=false;this.disabled=false;this.attrs=new Map();this.validity={badInput:false,stepMismatch:false};}
  setCustomValidity(value){this.validationMessage=value;this.validity.customError=!!value}
  removeAttribute(key){this.attrs.delete(key)}
  getAttribute(key){return this.attrs.get(key)||null}
  setAttribute(key,value){this.attrs.set(key,value)}
  closest(){return null}
  edit(value,event='input'){this.value=value;this.dispatchEvent(new Event(event))}
}
function form(date='',time=''){
 const dom=new JSDOM('<form>'+deadlineFields('test',date,time)+'</form>');
 const doc=dom.window.document,dateInput=doc.querySelector('#test-date'),includeTime=doc.querySelector('#test-include-time'),label=doc.querySelector('#test-date-label'),clearButton=new EventTarget();let clears=0;
 const edit=(value,event='input')=>{dateInput.value=value;dateInput.dispatchEvent(new dom.window.Event(event));};
 const toggle=checked=>{includeTime.checked=checked;includeTime.dispatchEvent(new dom.window.Event('change'));};
 const schedule=bindItemSchedule({dateInput,includeTime,label,clearButton,onClear:()=>clears++});
 return {dateInput,includeTime,label,clearButton,schedule,edit,toggle,clears:()=>clears};
}
const disk=()=>{let raw=null;return {getItem:()=>raw,setItem:(key,value)=>raw=value}};
function add(s,id,extra={}){return updateItem(s,id,{title:'Fictício '+id,notes:'',areaId:activeAreas(s)[0].id,status:'pending',priority:'normal',date:'',time:'',...extra},'qa')}
test('o prazo sem data continua opcional, e incluir horário exige data e hora completas',()=>{
 const f=form();assert.equal(f.dateInput.type,'date');assert.equal(f.schedule.validate(),true);f.toggle(true);assert.equal(f.dateInput.type,'datetime-local');assert.equal(f.dateInput.required,true);assert.equal(f.schedule.validate(),false);
 f.edit('2026-11-16T14:35');assert.equal(f.schedule.validate(),true);assert.deepEqual(f.schedule.values(),{date:'2026-11-16',time:'14:35'});
});
for(const event of ['input','change'])test('data e hora integradas respondem ao evento '+event,()=>{
 const f=form();f.toggle(true);f.edit('2026-11-16T00:00',event);assert.deepEqual(f.schedule.values(),{date:'2026-11-16',time:'00:00'});assert.equal(f.schedule.validate(),true);
});
test('alternar o modo preserva a data e mantém o prazo sem horário',()=>{
 const f=form('2026-11-16','23:59');assert.equal(f.dateInput.type,'datetime-local');f.toggle(false);assert.equal(f.dateInput.type,'date');assert.equal(f.dateInput.required,false);assert.deepEqual(f.schedule.values(),{date:'2026-11-16',time:''});assert.equal(f.schedule.validate(),true);f.toggle(true);assert.deepEqual(f.schedule.values(),{date:'2026-11-16',time:'00:00'});
});
test('comando explícito de remover programação limpa data, horário e modo',()=>{
 const f=form('2026-11-16','10:30');f.clearButton.dispatchEvent(new Event('click'));assert.equal(f.dateInput.value,'');assert.equal(f.includeTime.checked,false);assert.equal(f.dateInput.required,false);assert.equal(f.schedule.validate(),true);assert.equal(f.clears(),1);
});
test('todos os 1440 minutos do dia são aceitos com data, inclusive meia-noite',()=>{
 for(let m=0;m<1440;m++){const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');assert.deepEqual(scheduleFieldErrors('2028-02-29',time),{},time)}
});
test('horários incompletos, fora do intervalo e com segundos têm mensagem junto ao horário',()=>{
 for(const time of ['9:00','24:00','12:60','12:','12:30:00','-1:00','abc'])assert.match(scheduleFieldErrors('2026-11-16',time).time,/horário completo/,time);

});
test('datas impossíveis e limites fora de 1900–2200 são rejeitados preservando horário',()=>{
 for(const date of ['2026-02-30','1900-02-29','1899-12-31','2201-01-01','2026-1-1'])assert.match(scheduleFieldErrors(date,'08:05').date,/data válida/,date);
 for(const date of ['1900-01-01','2000-02-29','2200-12-31'])assert.deepEqual(scheduleFieldErrors(date,'08:05'),{});
});
test('datas e horários parcialmente preenchidos não são tratados como opcionais vazios',()=>{
 const f=form();Object.defineProperty(f.dateInput,'validity',{value:{badInput:true},configurable:true});assert.equal(f.schedule.validate(),false);assert.match(f.dateInput.validationMessage,/data válida/);Object.defineProperty(f.dateInput,'validity',{value:{badInput:false},configurable:true});f.toggle(true);f.edit('2026-11-16T12:');assert.equal(f.schedule.validate(),false);assert.match(f.dateInput.validationMessage,/completos/);
});
test('validação considera os valores atuais mesmo sem evento de edição',()=>{
 const f=form();f.toggle(true);f.dateInput.value='2026-11-16T14:35';assert.equal(f.schedule.validate(),true);assert.deepEqual(f.schedule.values(),{date:'2026-11-16',time:'14:35'});
});
test('a mensagem específica de horário sem data prevalece sobre o erro genérico de campo obrigatório',()=>{
 assert.equal(fieldValidationMessage({type:'date',validity:{customError:true,valueMissing:true},validationMessage:'Escolha uma data para salvar este horário.'}),'Escolha uma data para salvar este horário.');
 assert.equal(fieldValidationMessage({type:'text',validity:{customError:true},validationMessage:'Preencha este campo com texto visível.'}),'Preencha este campo com texto visível.');
});
test('erros nativos de data e hora são apresentados em português',()=>{
 for(const flag of ['badInput','rangeUnderflow','rangeOverflow'])assert.match(fieldValidationMessage({type:'date',validity:{[flag]:true},validationMessage:'Native English'}),/data válida/);
 for(const flag of ['badInput','stepMismatch'])assert.match(fieldValidationMessage({type:'time',validity:{[flag]:true},validationMessage:'Native English'}),/horário completo/);
});
test('horário próprio do subitem persiste após reabrir e exportar sem modificar o horário do pai',async()=>{
 const storage=disk(),repo=new Repository(storage);await repo.commit(s=>{add(s,'parent',{date:'2026-11-16',time:'09:00'});add(s,'child',{parentId:'parent'})});
 const f=form();f.toggle(true);f.edit('2028-02-29T00:00');assert.equal(f.schedule.validate(),true);
 await repo.commit(s=>updateItem(s,'child',f.schedule.values(),'qa'));const reopened=new Repository(storage).load();assert.equal(reopened.items.child.time,'00:00');assert.equal(reopened.items.child.date,'2028-02-29');assert.equal(reopened.items.parent.time,'09:00');validateState(JSON.parse(storage.getItem(DATA_KEY)));
});
test('horário inválido no subitem não altera os bytes de um planejamento válido',async()=>{
 const storage=disk(),repo=new Repository(storage);await repo.commit(s=>{add(s,'parent');add(s,'child',{parentId:'parent',date:'2026-11-16',time:'14:35'})});const before=storage.getItem(DATA_KEY);
 for(const fields of [{date:'',time:'14:35'},{time:'24:00'},{date:'2026-02-30'}]){await assert.rejects(repo.commit(s=>updateItem(s,'child',fields,'qa')));assert.equal(storage.getItem(DATA_KEY),before)}
});

test('validação genérica de texto preserva a explicação específica de uma conexão obrigatória',()=>{
 const field=new Field('text');field.required=true;field.focus=()=>{};field.setCustomValidity('Informe o valor completo solicitado.');
 const form={querySelectorAll:()=>[field],checkValidity:()=>false,querySelector:()=>field};
 assert.equal(checkForm(form),false);assert.equal(field.validationMessage,'Informe o valor completo solicitado.');
});

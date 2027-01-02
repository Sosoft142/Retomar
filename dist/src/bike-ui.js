import {weekLabel,calendarWeek,igp,aggregate,conditioning,inRange,periods,moving,volumeChange,effortNames,levels,variations,trends} from './bike-progress.js';
import {BIKE_KEY,plans,initialBike,validateBike,day,rideTitles,local,shift,sunday,clock,elapsed,toggleRide,phaseAt,duration,sampleStats,average,energyRate,bikeAlerts} from './bike.js';
import {heartMonitor,validBpm} from './bike-heart.js';
import {targetUnits} from './bike-training.js';
import {bikeInsights} from './bike-insights.js';
import {checkForm} from './forms.js';
import {noteRideChanges} from './sync/bike-history.js';
import {noteBikeSettingsChanges,BIKE_SETTINGS_RECOVERY} from './sync/bike-settings.js';
const fmt=(v,d=1)=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:d});
const time=ms=>new Date(ms).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
const date=(ms,time=false)=>new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',...(time?{timeStyle:'short'}:{})});
const uid=()=>crypto.randomUUID();
const sum=(xs,fn)=>xs.reduce((s,x)=>s+(fn(x)??0),0);
const value=(f,k)=>f.elements.namedItem(k).value;
const parseDecimal=v=>v.trim()===''?null:/^\d+(?:[,.]\d+)?$/.test(v.trim())?Number(v.trim().replace(',','.')):NaN;
const number=(f,k)=>parseDecimal(value(f,k));
const decimalText=v=>v==null||v===''?'':String(v).replace('.',',');
const sorted=xs=>[...xs].sort((a,b)=>b.start-a.start);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const precision=v=>v==null?'':+v.toFixed(4);
const labelPlan=p=>(p.id==='free'?'Nova sessão':p.name)+(duration(p)?' · '+fmt(duration(p)/60)+' min':'');
export function createBikeUI({storage,esc,icon,openModal,closeModal,toast,render,download,deviceId='local',onChanged=()=>{}}){
  let b=initialBike(),raw,error='',timer,lock,asking=false,wakeError=false;
  let view='summary',period='week',lastPhase,nextGoal=null;
  const freePlan=plans.find(p=>p.id==='free');
  const distance=x=>fmt(x,2)+' km',velocity=x=>fmt(x)+' km/h';
  const toKm=(x,original)=>x==null?null:precision(original)===x?original:x;
  const rideBy=id=>b.rides.find(r=>r.id===id);
  const btn=(key,text,id='',cls='')=>`<button type="button" data-action="bike-${key}" data-id="${esc(id)}" class="btn ${cls}"${['period','view'].includes(key)?` aria-pressed="${cls==='primary'}"`:''}>${text}</button>`;
  const panel=(title,body,action='')=>`<section class="b-card"><div class="b-row"><h2>${title}</h2>${action}</div>${body}</section>`;
  const hint=text=>`<p class="b-hint">${text}</p>`;
  const field=(name,label,v='',attr='',type='number')=>`<div class="field"><label for="b-${name}">${label}</label><input id="b-${name}" name="${name}" type="${type}" value="${esc(v)}" ${type==='number'?'inputmode="decimal" step="any"':''} ${attr}></div>`;
  const metric=(k,label,v,min=0,max=99999,required=false)=>field(k,label,decimalText(precision(v)),`inputmode="decimal" data-decimal data-min="${min}" data-max="${max}" ${required?'required':''}`,'text');
  const select=(name,label,current,choices)=>`<div class="field"><label for="b-${name}">${label}</label><select id="b-${name}" name="${name}">${Object.entries(choices).map(([v,t])=>`<option value="${esc(v)}" ${String(current)===v?'selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
  const check=(name,label,yes)=>`<label class="b-check"><input type="checkbox" name="${name}" ${yes?'checked':''}>${label}</label>`;
  const grid=body=>`<div class="b-grid">${body}</div>`;
  const stat=(label,v)=>`<div class="b-stat"><span>${label}</span><strong>${v}</strong></div>`;
  const bar=(v,max)=>`<progress aria-label="Progresso" max="${max}" value="${Math.min(max,v||0)}"></progress>`;
  const insights=bikeInsights({fmt,date,btn,hint,bar,esc});
  const sensor=heartMonitor({current:()=>b.live?{id:b.live.id,running:!!b.live.since,active:elapsed(b.live)}:null,
    storage:()=>window.sessionStorage,bluetooth:window.navigator?.bluetooth,update:showPulse});
  function load(){
    try{
      raw=storage.getItem(BIKE_KEY);b=raw===null?initialBike():validateBike(JSON.parse(raw));error='';sensor.bind();
    }catch{error='Não foi possível ler os dados da bicicleta. A cópia atual foi preservada.'}
  }
  function save(change,expected=raw){
    const next=structuredClone(b);change(next);
    validateBike(next);const historyChanged=noteRideChanges(b,next,deviceId),settingsChanged=noteBikeSettingsChanges(b,next,deviceId);
    const json=JSON.stringify(next);
    try{
      if(storage.getItem(BIKE_KEY)!==expected)throw Error('stale');
      storage.setItem(BIKE_KEY,json);
      if(storage.getItem(BIKE_KEY)!==json)throw Error('stale');
    }catch(e){throw Error(e.message==='stale'?'Os dados mudaram em outra janela. Reabra esta tela antes de salvar.':'Não foi possível salvar. Confira o espaço disponível neste aparelho.')}
    raw=json;b=next;error='';if(historyChanged||settingsChanged)onChanged();
  }
  load();
  window.addEventListener('storage',e=>{
    if(e.key!==BIKE_KEY&&e.key!==null)return;
    load();onChanged();if(document.querySelector('.bike[data-bike]'))render();
  });
  function form(title,html,submit,accept='Salvar'){
    const expected=raw;
    const root=openModal(title,`<form class="bike b-form"><div class="form-fields"><div class="formerror" role="alert"></div>${html}</div><div class="dialogactions b-form-actions"><button type="button" class="btn secondary" data-cancel>Cancelar</button><button type="submit" class="btn primary">${accept}</button></div></form>`,{className:'bike-dialog'});
    const f=root.querySelector('form');
    f.querySelector('[data-cancel]').onclick=()=>closeModal();
    const decimals=[...f.querySelectorAll('[data-decimal]')];
    for(const el of decimals)el.addEventListener('input',()=>{
      if(el.value.includes('.')){const pos=el.selectionStart;el.value=el.value.replaceAll('.',',');if(pos!=null)el.setSelectionRange(pos,pos)}
      el.setCustomValidity('');
    });
    function validateDecimals(){
      for(const el of decimals){
        el.setCustomValidity('');
        if(el.disabled)continue;
        const n=parseDecimal(el.value);
        if(n!==null&&(!Number.isFinite(n)||n<Number(el.dataset.min)||n>Number(el.dataset.max))){
          el.setCustomValidity('Informe um número válido entre '+decimalText(el.dataset.min)+' e '+decimalText(el.dataset.max)+'.');
        }
      }
    }
    f.onsubmit=e=>{
      e.preventDefault();
      try{
        f.syncTiming?.();validateDecimals();if(!checkForm(f))return;
        need(expected===raw,'Dados alterados em outra janela. Reabra o formulário.');
        const msg=submit(f);closeModal(true);render();if(msg)toast(msg);
      }catch(e){const el=f.querySelector('.formerror');el.textContent=e.message;el.scrollIntoView?.({block:'nearest'})}
    };
    return f;
  }
  function backup(){
    return `<details class="b-optional b-backup" ${error?'open':''}><summary>${icon('download')}Dados e backup</summary>${hint('O histórico das sessões é sincronizado com criptografia, assim como metas e preferências. O cronômetro, a agenda e os avisos ficam neste aparelho. O arquivo JSON contém dados pessoais. Guarde-o em local seguro.')}<div class="b-buttons">${btn('export',icon('download')+' Baixar backup','','secondary')}<label class="btn secondary">${icon('upload')} Restaurar backup<input type="file" id="bike-import" accept=".json,application/json" class="sr-only"></label></div>${storage.getItem(BIKE_SETTINGS_RECOVERY)?btn('recovery','Cópia anterior à sincronização'): ''}</details>`;
  }
  const goalText=g=>g.kind==='time'?fmt(g.value/60,2)+' min':g.kind==='distance'?distance(g.value):g.kind==='kcal'?fmt(g.value,2)+' kcal':'Sem meta';
  const goalLabel=g=>g.kind==='none'?'Sem meta':'Meta de '+goalText(g);
  const goalInput=g=>g.kind==='none'?'':precision(g.kind==='time'?g.value/60:g.value);
  const goalUnit=kind=>({time:'min',distance:'km',kcal:'kcal',none:''})[kind];
  const maxGoal=kind=>kind==='time'?1440:1e6;
  const goalFields=g=>grid(select('kind','Tipo de meta',g.kind,{time:'Tempo',distance:'Distância',kcal:'Calorias',none:'Sem meta'})+
    metric('target','Quantidade',goalInput(g)===''?null:goalInput(g),.01,maxGoal(g.kind)));
  function bindGoalFields(f,g,enabled=()=>true){
    const kind=f.elements.kind,target=f.elements.target;
    const label=f.querySelector('label[for="b-target"]'),field=target.closest('.field');
    let previousKind=g.kind;
    const update=()=>{
      const k=kind.value;
      if(k!==previousKind)target.value=k===g.kind?decimalText(goalInput(g)):'';
      previousKind=k;
      target.disabled=!enabled()||k==='none';target.required=enabled()&&k!=='none';field.hidden=k==='none';target.setCustomValidity('');
      target.dataset.max=String(maxGoal(k));label.textContent=k==='none'?'Quantidade':'Quantidade ('+goalUnit(k)+')';
    };
    kind.onchange=update;update();return update;
  }
  function readGoal(f,g){
    const kind=value(f,'kind');
    need(['time','distance','kcal','none'].includes(kind),'Escolha o tipo de meta.');
    if(kind==='none')return {...g,kind,split:'off'};
    const n=number(f,'target');
    need(n!=null&&Number.isFinite(n)&&n>=.01&&n<=maxGoal(kind),'Informe uma quantidade válida para a meta.');
    const amount=kind===g.kind&&goalInput(g)===n?g.value:kind==='time'?Math.round(n*60):n;
    need(amount>=.01&&amount<=1e6,'Informe uma quantidade válida para a meta.');
    return {...g,kind,value:amount,split:'off'};
  }
  function editGoal(){
    const g=b.goal;
    const f=form('Editar meta',goalFields(g)+hint('Distância e calorias são informadas manualmente a partir do console, ao finalizar. A meta vale para os próximos pedais.'),f=>{
      const next=readGoal(f,g);save(x=>{x.goal=next});return 'Meta salva.';
    });
    bindGoalFields(f,g);
  }
  const defaultGoal=()=>({...b.goal,split:'off'});
  function sessionGoalFields(g,existing=false,mode=existing?'keep':'default'){
    return select('goalMode','Meta da sessão',mode,{...(existing?{keep:'Manter meta da sessão · '+goalText(g)}:{}),default:'Usar meta padrão · '+goalText(b.goal),custom:'Personalizar esta sessão'})+
      '<div data-session-goal>'+goalFields(g)+'</div>';
  }
  function bindSessionGoal(f,g){
    const mode=f.elements.goalMode,custom=()=>mode.value==='custom',box=f.querySelector('[data-session-goal]');
    const updateFields=bindGoalFields(f,g,custom);
    const update=()=>{box.hidden=!custom();f.elements.kind.disabled=!custom();updateFields()};
    mode.addEventListener('change',update);update();
  }
  function readSessionGoal(f,g){
    const mode=value(f,'goalMode');
    return mode==='keep'?g:mode==='default'?defaultGoal():readGoal(f,g);
  }
  function editSessionGoal(liveRide=false){
    const g=liveRide?b.live.goal:nextGoal??defaultGoal();
    const f=form(liveRide?'Meta do pedal em andamento':'Meta da próxima sessão',
      sessionGoalFields(g,liveRide,liveRide?'keep':nextGoal?'custom':'default')+
      hint('Esta escolha não altera a meta padrão nas configurações.'),f=>{
        const goal=readSessionGoal(f,g);
        if(liveRide)save(x=>{x.live.goal=goal});
        else nextGoal=value(f,'goalMode')==='default'?null:goal;
        return liveRide?'Meta da sessão atualizada.':'Meta da próxima sessão definida.';
      });
    bindSessionGoal(f,g);
  }
  const goalActual=(g,active,d,k)=>g.kind==='time'?active:g.kind==='distance'?d:g.kind==='kcal'?k:null;
  function goalResult(g,active,d,k){
    if(g.kind==='none')return '';
    const n=goalActual(g,active,d,k);
    return goalLabel(g)+' · '+(n==null?'não informado':n>=g.value?'atingida':'não atingida');
  }
  const totals=xs=>`<div class="b-grid b-summary-stats">`+stat('Sessões',xs.length)+stat('Tempo ativo',clock(sum(xs,r=>r.active)))+
    stat('Distância',xs.some(r=>r.distance!=null)?distance(sum(xs,r=>r.distance)):'—')+
    stat('Calorias',xs.some(r=>r.kcal!=null)?fmt(sum(xs,r=>r.kcal))+' kcal':'—')+'</div>';
  function weekTag(civil){
    if(b.profile.showWeek===false)return '';
    const {year,week}=calendarWeek(civil);
    const full='Semana '+week+' de '+year;
    return '<span class="b-week-tag" title="'+full+'"><span aria-hidden="true">'+weekLabel(civil,b.profile.weekStyle)+'</span><span class="sr-only">'+full+'</span></span>';
  }
  const periodFields=(k,label,target)=>grid(select(k+'Kind',label,target?.kind??'',{'':'Sem meta',...targetUnits})+
    field(k+'Value','Quantidade',decimalText(target?.value),'inputmode="decimal" placeholder="—"','text'));
  function readPeriod(f,k){
    const kind=value(f,k+'Kind'),v=number(f,k+'Value');
    if(!kind)return null;
    need(Object.hasOwn(targetUnits,kind)&&Number.isFinite(v)&&v>=.01&&v<=1e7&&(kind!=='count'||Number.isInteger(v)),
      'Confira a meta '+(k==='month'?'mensal':'anual')+'. Use uma quantidade positiva e sessões inteiras.');
    return {kind,value:v};
  }
  function profile(){
    const p=b.profile,g=b.goal;
    const f=form('Configurações da bicicleta','<details open class="b-optional"><summary>'+icon('flag')+'Metas do pedal</summary>'+goalFields(g)+
      field('weekly','Sessões por semana',g.weekly,'required min="1" max="99" step="1"')+
      hint('A meta vale para os próximos pedais.')+'</details>'+
      '<details class="b-optional bt-goals"><summary>'+icon('calendar')+'Metas mensais e anuais</summary>'+
      periodFields('month','Meta mensal',p.monthTarget)+periodFields('year','Meta anual',p.yearTarget)+
      hint('O resumo acompanha o mês e o ano atuais. Cada período começa do zero.')+'</details>'+
      '<details class="b-optional b-week-settings"><summary>'+icon('list')+'Número da semana</summary>'+
      check('showWeek','Mostrar semana nos títulos e no resumo',p.showWeek!==false)+
      select('weekStyle','Formato',p.weekStyle??'short',{short:'Compacto · S05',long:'Por extenso · Semana 5',year:'Com ano · 2026-S05'})+
      hint('Semana de domingo a sábado. A semana 1 contém a primeira quinta-feira do ano. Cada pedal usa a data de início.')+'</details>'+
      '<details open class="b-optional"><summary>'+icon('grid')+'Resumo e evolução</summary>'+select('trend','Gráfico das últimas 4 semanas',p.trend??'igp',trends)+'</details>'+
      '<details class="b-optional"><summary>'+icon('gear')+'Referência de resistência</summary>'+
      hint('Use o mesmo nome e as mesmas posições do botão nos seus aparelhos. Se trocar de bike ou mudar a escala, escolha outro nome.')+
      field('scale','Nome da escala',p.scale??'Vymo V100','maxlength="40"','text')+
      levels.slice(1).map((label,i)=>field('level'+i,(i+1)+' · '+label,p.levelNotes?.[i]??'','maxlength="60" placeholder="Posição do botão (opcional)"','text')).join('')+'</details>'+
      '<details class="b-optional"><summary>'+icon('bell')+'Tela e avisos</summary>'+check('awake','Manter a tela ligada durante o pedal',p.awake)+
      select('idle','Aviso de inatividade',p.idle,{0:'Desativado',3:'Após 3 dias',5:'Após 5 dias',7:'Após 7 dias',14:'Após 14 dias'})+
      hint('Os avisos dependem das notificações deste aparelho.')+'</details>'+backup(),f=>{
      const next=readGoal(f,g),weekly=number(f,'weekly');
      need(Number.isInteger(weekly)&&weekly>=1&&weekly<=99,'Informe um número inteiro de sessões por semana.');
      save(x=>{
        x.profile={...x.profile,monthTarget:readPeriod(f,'month'),yearTarget:readPeriod(f,'year'),showWeek:f.elements.showWeek.checked,weekStyle:value(f,'weekStyle'),trend:value(f,'trend'),scale:value(f,'scale').trim()||'Vymo V100',
          levelNotes:levels.slice(1).map((_,i)=>value(f,'level'+i).trim()),km:'km',awake:f.elements.awake.checked,idle:number(f,'idle')};
        x.goal={...next,weekly};
      });
      wakeError=false;return 'Configurações salvas.';
    });
    f.classList.add('bike-preferences');bindGoalFields(f,g);bindBackup(f);
    for(const k of ['month','year']){
      const update=()=>{f.elements.namedItem(k+'Value').disabled=!value(f,k+'Kind')};
      f.elements.namedItem(k+'Kind').addEventListener('change',update);update();
    }
    const toggleWeek=()=>{f.elements.weekStyle.disabled=!f.elements.showWeek.checked};
    f.elements.showWeek.addEventListener('change',toggleWeek);toggleWeek();
  }
  const liveSnapshot=()=>{
    const r=b.live,now=Date.now(),active=elapsed(r,now),total=Math.max(active,Math.floor((now-r.start)/1000));
    return {...r,active,total};
  };
  function discard(id,form=null){
    try{
      need(b.live?.id===id,'A sessão mudou em outra janela. Verifique o pedal atual.');
      const agenda=b.live.appointment?' O treino voltará à agenda.':'';
      if(!confirm('Finalizar sem salvar? As leituras e anotações deste pedal serão descartadas.'+agenda))return;
      save(x=>{
        if(x.live.appointment)x.agenda.push(x.live.appointment);
        x.live=null;
      });
      sensor.bind();if(form)closeModal(true);
      render();toast('Pedal encerrado sem salvar.');
    }catch(e){
      if(form)form.querySelector('.formerror').textContent=e.message;
      else toast(e.message);
    }
  }
  const endOf=r=>r.start+r.total*1000;
  const timeRange=r=>time(r.start)+' – '+time(endOf(r))+(day(r.start)!==day(endOf(r))?' ('+date(endOf(r))+')':'');
  const durationNames=['Hours','Minutes','Seconds'];
  const durationLabels=['Horas','Minutos','Segundos'];
  const durationParts=seconds=>seconds==null?['','','']:[Math.floor(seconds/3600),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(String);
  const durationInputs=(f,key)=>durationNames.map(name=>f.elements.namedItem(key+name));
  function durationFields(key,label,seconds){
    const parts=durationParts(seconds);
    return '<fieldset class="b-duration"><legend>'+label+'</legend><div class="b-duration-grid">'+
      durationNames.map((name,i)=>field(key+name,durationLabels[i],parts[i],'inputmode="numeric" pattern="[0-9]+" placeholder="0" autocomplete="off"','text')).join('')+'</div></fieldset>';
  }
  function readDuration(inputs,max){
    const texts=inputs.map(el=>el.value.trim());
    if(texts.every(v=>v===''))return null;
    if(texts.some(v=>v!==''&&!/^\d+$/.test(v)))return NaN;
    const [h,m,s]=texts.map(v=>v===''?0:Number(v));
    const seconds=h*3600+m*60+s;
    return Number.isSafeInteger(h)&&Number.isSafeInteger(m)&&Number.isSafeInteger(s)&&m<60&&s<60&&seconds<=max?seconds:NaN;
  }
  function timingFields(r,existing,finish){
    const end=existing?endOf(r):Date.now(),limit=local();
    return '<div class="b-grid b-session-times">'+
      field('start','Início',existing?local(r.start):'','required min="1970-01-02T00:00" max="'+limit+'"','datetime-local')+
      field('end','Fim',local(end),'required min="1970-01-02T00:00" max="'+limit+'"','datetime-local')+'</div>'+
      durationFields('total','Duração total',existing?r.total:null)+
      hint('Digite horas, minutos e segundos. Minutos e segundos aceitam valores de 0 a 59. Ao mudar o fim ou a duração, o início é calculado; ao mudar o início, o fim acompanha a duração.')+
      (finish?hint('O cronômetro preenche os horários e a duração.'): '');
  }
  function bindTiming(f,r,existing){
    const start=f.elements.start,end=f.elements.end,total=durationInputs(f,'total'),pauses=durationInputs(f,'pauses');
    let startMs=existing?r.start:NaN,endMs=existing?endOf(r):Date.parse(end.value),seconds=existing?r.total:null;
    const pauseOriginal=pauses.map(el=>el.value).join(':');
    const values=()=>[start.value,end.value,total.map(el=>el.value).join(':')];
    let last=values();
    function update(){
      const current=values(),changes=current.map((v,i)=>v!==last[i]);
      if(!changes.some(Boolean))return;
      if(changes[0])startMs=Date.parse(start.value);
      if(changes[1])endMs=Date.parse(end.value);
      if(changes[2])seconds=readDuration(total,172800);
      if(Number.isFinite(seconds)&&seconds>0){
        if(changes[0]&&!changes[1]&&!changes[2]&&Number.isFinite(startMs)){
          endMs=startMs+seconds*1000;end.value=local(endMs);
        }else if((changes[1]||changes[2])&&Number.isFinite(endMs)){
          startMs=endMs-seconds*1000;start.value=local(startMs);
        }
      }else if(!changes[2]&&seconds==null&&Number.isFinite(startMs)&&Number.isFinite(endMs)&&endMs>startMs){
        seconds=Math.round((endMs-startMs)/1000);
        durationParts(seconds).forEach((v,i)=>{total[i].value=v});
      }
      last=values();
    }
    for(const el of [start,end,...total])for(const event of ['input','change'])el.addEventListener(event,update);
    f.syncTiming=update;
    return ()=>{
      update();
      const paused=existing&&pauses.map(el=>el.value).join(':')===pauseOriginal?r.total-r.active:(readDuration(pauses,86400)??0);
      return {start:startMs,end:endMs,total:seconds,active:seconds==null?null:seconds-paused};
    };
  }
  function rideRatings(r){
    const choices=(labels,notes=[])=>Object.fromEntries(labels.slice(1).map((label,i)=>[i+1,(i+1)+' · '+label+(notes[i]?' — '+notes[i]:'')]));
    const effort=choices(effortNames);
    if(r.effort!=null&&!Number.isInteger(r.effort))effort[r.effort]=fmt(r.effort,2)+' (anterior)';
    return select('effort','Esforço do pedal inteiro',r.effort??'',{'':'Sem nota',...effort})+
      select('resistanceLevel','Resistência predominante',r.resistanceLevel??'',{'':'Não informada',...choices(levels,r.resistanceProfileId&&r.resistanceProfileId!==(b.profile.scale??'Vymo V100')?[]:b.profile.levelNotes)})+
      `<fieldset class="ig-variation"><legend>Variação da resistência</legend><div class="ig-options">${Object.entries(variations).map(([id,label])=>
        `<label><input type="radio" name="variation" value="${id}" ${(r.resistanceVariation??'steady')===id?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>`+
      '<strong class="ig-preview" aria-live="polite" data-score></strong>';
  }
  function heartFields(h,active){
    const bpm=(key,label,v)=>field(key,label,v??'','inputmode="numeric" maxlength="3" placeholder="—"','text');
    return '<details class="b-optional bt-heart" '+(h?'open':'')+'><summary>Frequência cardíaca <small>· bpm</small></summary>'+
      grid(bpm('heartMean','Média',h?.mean)+bpm('heartPeak','Pico da sessão',h?.peak))+
      hint(h?.seconds?'Monitor · '+clock(h.seconds)+' com dados ('+Math.floor(100*h.seconds/active)+'% do tempo ativo). Alterar os valores ou o tempo ativo substitui o registro do sensor por uma entrada manual.':
        'Opcional. Copie a média e o maior valor deste pedal no app do monitor. Só a média entra na comparação.')+'</details>';
  }
  function readHeart(f,original,active,originalActive){
    const a=value(f,'heartMean').trim(),z=value(f,'heartPeak').trim();
    const mean=a?Number(a):null,peak=z?Number(z):null;
    if(!a&&!z)return null;
    need([a,z].every(s=>!s||/^\d{1,3}$/.test(s)&&validBpm(Number(s))),'Confira os batimentos. Use números inteiros de 1 a 300 bpm.');
    need(!mean||!peak||mean<=peak,'O pico de frequência cardíaca não pode ser menor que a média.');
    if(mean===original?.mean&&peak===original?.peak&&active===originalActive)return original;
    return {mean,peak};
  }
  function session(r,finish=false){
    const editing=!!r&&!finish,existing=!!r;
    r=r||{start:Date.now(),plan:freePlan,samples:[],goal:defaultGoal(),met:''};
    const heart=finish?sensor.summary(r):r.heart;
    const f=form(finish?'Finalizar pedal':editing?'Editar sessão':'Registrar sessão',
      (finish?'<button type="button" class="btn b-discard">Finalizar sem salvar</button>':'')+timingFields(r,existing,finish)+
      grid(metric('distance','Distância (km)',r.distance)+metric('kcal','Calorias (kcal)',r.kcal))+
      hint('Distância e calorias do painel são opcionais.')+
      '<p class="b-hint b-intensity-preview" data-intensity-preview aria-live="polite"></p>'+
      rideRatings(r)+heartFields(heart,r.active)+sessionGoalFields(r.goal,existing)+'<p class="b-hint b-goal-result" data-goal-result aria-live="polite"></p>'+
      '<details class="b-optional"><summary>Informações opcionais</summary>'+
      durationFields('pauses','Pausas',r.active!=null?r.total-r.active:0)+
      `<div class="field"><label for="b-notes">Observações</label><textarea name="notes" id="b-notes" maxlength="3000" rows="3" placeholder="Observações (opcional)">${esc(r.notes)}</textarea></div></details>`,f=>{
      const {start,end,total,active}=readTiming();
      const d=toKm(number(f,'distance'),r.distance),kcal=number(f,'kcal');
      need(Number.isFinite(total)&&total>0&&total<=172800,'Digite uma duração de até 48 horas; minutos e segundos de 0 a 59.');
      need(Number.isFinite(start)&&Number.isFinite(end)&&Number.isFinite(total)&&total>0&&end<=Date.now()&&Math.abs(end-start-total*1000)<1,'Confira os horários e a duração total da sessão.');
      need(Number.isFinite(active)&&active>0,'Confira as pausas: minutos e segundos de 0 a 59, e total menor que a duração da sessão.');
      need(active>=(r.samples.at(-1)?.at??0),'O tempo ativo precisa incluir a última leitura anterior.');
      need(d==null||d>=(r.samples.findLast(s=>s.distance!=null)?.distance??0),'A distância é menor que uma leitura anterior.');
      const plan=r.plan; // Preserva o treino histórico; novos registros são sempre de pedal livre.
      const rpm=sampleStats(r.samples,'rpm'),vel=sampleStats(r.samples,'speed');
      // Dados legados não editados permanecem intactos, inclusive amostras e estimativas já registradas.
      const preserved=editing?r:{
        load:r.load??null,rpm:finish?(rpm.avg??r.rpm??null):r.rpm??null,rpmMax:r.rpmMax??rpm.max,speedMax:r.speedMax??vel.max,
        speedAvg:r.speedAvg??null,met:r.met||'',estimate:r.estimate??null,effort:r.effort??null,mood:r.mood??''};
      const ride={...preserved,id:r.id||uid(),start,active,total,plan,goal:readSessionGoal(f,r.goal),samples:r.samples,distance:d,kcal,notes:value(f,'notes')};
      if(r.effort!=null||value(f,'effort'))ride.effort=number(f,'effort');
      const hr=readHeart(f,heart,active,r.active);
      if(hr)ride.heart=hr;else delete ride.heart;
      const level=number(f,'resistanceLevel');
      if(level){
        ride.resistanceLevel=level;
        ride.resistanceVariation=value(f,'variation');
        ride.resistanceProfileId=r.resistanceProfileId??b.profile.scale??'Vymo V100';
      }else{
        delete ride.resistanceLevel;delete ride.resistanceVariation;delete ride.resistanceProfileId;
      }
      save(x=>{
        if(finish)x.live=null;
        if(editing)x.rides[x.rides.findIndex(t=>t.id===ride.id)]=ride;
        else x.rides.unshift(ride);
      });
      if(finish)sensor.bind();
      if(!editing)period='all';
      return 'Sessão salva no histórico.';
    },'Salvar sessão');
    const readTiming=bindTiming(f,r,existing);
    const weekSlot=document.createElement('span');
    if(b.profile.showWeek!==false)f.querySelector('label[for="b-start"]')?.append(weekSlot);
    bindSessionGoal(f,r.goal);
    if(finish)f.querySelector('.b-discard').onclick=()=>discard(r.id,f);
    const result=f.querySelector('[data-goal-result]'),preview=f.querySelector('[data-intensity-preview]');
    if(result){
      const update=()=>{
        const {active,start}=readTiming();
        weekSlot.innerHTML=Number.isFinite(start)?weekTag(day(start)):'';
        const d=toKm(number(f,'distance'),r.distance),k=number(f,'kcal'),metrics={active,distance:Number.isFinite(d)&&d>=0?d:null,kcal:Number.isFinite(k)&&k>=0?k:null};
        const score=igp({...metrics,effort:number(f,'effort')});
        f.querySelector('[data-score]').textContent=score!=null?'IGP · '+points(score):'Informe distância e esforço para ver o IGP.';
        const rate=energyRate(metrics),speed=average(metrics);
        preview.textContent=[speed==null?'':velocity(speed),rate==null?'':fmt(rate,2)+' kcal/min'].filter(Boolean).join(' · ');
        if(preview.textContent)preview.textContent='Médias · '+preview.textContent;
        try{const g=readSessionGoal(f,r.goal);result.textContent=[active,d,k].some(Number.isNaN)?'':goalResult(g,active,d,k)}catch{result.textContent=''}
      };
      f.addEventListener('input',update);f.addEventListener('change',update);update();
    }
  }
  function start(appointment){
    need(!b.live,'Finalize o pedal em andamento antes de iniciar outro.');
    const now=Date.now();
    save(x=>{
      const goal=appointment?{...x.goal,split:'off'}:nextGoal??{...x.goal,split:'off'};
      x.live={id:uid(),start:now,since:now,bank:0,plan:freePlan,goal,samples:[],met:'',appointment};
      if(appointment)x.agenda=x.agenda.filter(a=>a.id!==appointment.id);
    });
    if(!appointment)nextGoal=null;
    lastPhase=null;render();
    document.querySelector('.b-live')?.scrollIntoView?.({block:'start'});
  }
  function legacyAgenda(){
    if(!b.agenda.length)return '';
    const xs=[...b.agenda].sort((a,b)=>a.at-b.at);
    return `<details class="b-card b-backup"><summary>Agendamentos anteriores (${xs.length})</summary>${hint('Os horários e lembretes anteriores foram preservados. Iniciar abre uma nova sessão.')}${xs.map(a=>`<article class="b-line"><div><strong>${esc(labelPlan(a.plan))}</strong>${hint(date(a.at,true)+(a.at<Date.now()?' · Horário passado':a.notify?' · Com lembrete':''))}</div><div class="b-buttons">${b.live?'':btn('scheduled','Iniciar',a.id,'primary')}${btn('cancel','Remover',a.id)}</div></article>`).join('')}</details>`;
  }
  function legacyDetails(r){
    const values=[
      ['Tempo total',r.total>r.active?clock(r.total):null],['Pausas',r.total>r.active?clock(r.total-r.active):null],
      ['Vel. média anterior',r.speedAvg==null?null:velocity(r.speedAvg)],['Vel. máxima',r.speedMax==null?null:velocity(r.speedMax)],
      ['RPM média',r.rpm==null?null:fmt(r.rpm)],['RPM máxima',r.rpmMax==null?null:fmt(r.rpmMax)],['Carga',r.load==null?null:fmt(r.load)],
      ['Estimativa anterior de calorias',r.estimate==null?null:'≈ '+fmt(r.estimate)+' kcal'],['Humor',r.mood?esc(r.mood):null]
    ].filter(([,v])=>v!=null);
    if(!values.length&&!r.samples.length)return '';
    return `<details class="b-optional"><summary>Dados anteriores</summary>${grid(values.map(([k,v])=>stat(k,v)).join(''))}
      ${r.samples.length?'<h3>Leituras do console</h3>'+r.samples.map(t=>hint([clock(t.at),distance(t.distance),velocity(t.speed),fmt(t.rpm)+' RPM','Carga '+fmt(t.load),fmt(t.kcal)+' kcal'].join(' · '))).join(''):''}</details>`;
  }
  function details(r){
    const insight=conditioning(r,b.rides);
    const root=openModal('Detalhes do pedal',`<div class="bike b-ride-details"><div class="b-title-week"><h2>${esc(rideTitles(b.rides).get(r.id))}</h2>${weekTag(day(r.start))}</div>${sessionBlobs(r)}
      <div class="b-detail-metrics">
        ${igp(r)==null?'':stat('IGP',points(igp(r)))}
        ${stat('Tempo ativo',clock(r.active))}
        ${r.heart?.mean?stat('FC média',r.heart.mean+' bpm'):''}
        ${r.heart?.peak?stat('Pico da sessão',r.heart.peak+' bpm'):''}
        ${r.distance==null?'':stat('Velocidade média',velocity(average(r)))}
        ${energyRate(r)==null?'':stat('Calorias por minuto',fmt(energyRate(r),2)+' kcal/min')}
      </div>
      ${r.effort!=null||r.resistanceLevel?`<dl class="b-readings">
        ${r.effort==null?'':`<div><dt>Esforço</dt><dd>${fmt(r.effort,2)}/10${effortNames[r.effort]?' · '+effortNames[r.effort]:''}</dd></div>`}
        ${r.resistanceLevel?`<div><dt>Resistência</dt><dd>${r.resistanceLevel} · ${levels[r.resistanceLevel]}</dd></div>
          <div><dt>Variação</dt><dd>${variations[r.resistanceVariation]}</dd></div>
          <div><dt>Referência</dt><dd>${esc(r.resistanceProfileId)}</dd></div>`:''}
      </dl>`:''}
      ${energyRate(r)==null?'':hint('Calorias estimadas pelo painel por minuto ativo.')}
      ${insights.pulseTrace(r.heart)}
      ${insights.comparison(r,b.rides,insight,true)}
      ${r.notes?`<p class="b-notes">${esc(r.notes)}</p>`:''}
      ${legacyDetails(r)}
      <div class="b-buttons"><button class="btn" data-edit>Editar sessão</button><button class="btn" data-delete>Excluir</button></div></div>`,{className:'bike-dialog'});
    const expected=raw;
    root.querySelector('[data-edit]').onclick=()=>{closeModal(true);if(expected===raw)session(r);else toast('Reabra a sessão atualizada.')};
    root.querySelector('[data-delete]').onclick=()=>{
      if(!confirm('Excluir esta sessão do histórico? A exclusão será sincronizada nos seus aparelhos.'))return;
      try{
        const index=b.rides.findIndex(item=>item.id===r.id);
        save(x=>x.rides=x.rides.filter(a=>a.id!==r.id),expected);
        const after=raw;
        closeModal(true);render();
        toast('Sessão excluída.',{label:'Desfazer',run:()=>{
          try{save(x=>x.rides.splice(index,0,r),after);render();toast('Sessão restaurada.')}
          catch(e){toast(e.message)}
        }});
      }catch(e){toast(e.message)}
    };
  }
  const blob=(label,content,cls='',status='')=>`<span class="b-session-blob ${cls}"><span class="b-blob-label">${label}</span><span class="b-blob-value">${content}</span>${status?'<span class="b-blob-status">'+status+'</span>':''}</span>`;
  function sessionBlobs(r){
    const g=r.goal,actual=goalActual(g,r.active,r.distance,r.kcal);
    const state=g.kind==='none'||actual==null?'neutral':actual>=g.value?'reached':'missed';
    const status=g.kind==='none'?'':actual==null?'Não informada':state==='reached'?'Atingida':'Não atingida';
    return '<span class="b-session-blobs">'+blob('Horário',timeRange(r),'b-blob-time')+
      blob('Duração',clock(r.total),'b-blob-duration')+
      blob('Distância',r.distance==null?'—':distance(r.distance))+
      blob('Calorias',r.kcal==null?'—':fmt(r.kcal,2)+' kcal')+
      blob('Meta',goalText(g),'b-blob-goal is-'+state,status)+'</span>';
  }
  const row=(r,title)=>`<article class="b-line b-session-row"><button type="button" class="b-link" data-action="bike-detail" data-id="${r.id}"><span class="b-title-week"><strong>${esc(title)}</strong>${weekTag(day(r.start))}</span>${igp(r)!=null?`<span class="ig-label">IGP · ${points(igp(r))}</span>`:''}${r.heart?.mean?'<span class="bt-history">FC média · '+r.heart.mean+' bpm</span>':''}${sessionBlobs(r)}</button></article>`;
  const points=v=>v==null?'—':fmt(v)+' pts';
  const coverage=s=>s.missing?hint(`IGP de ${s.n} de ${s.n+s.missing} sessões. Só entram pedais com distância e esforço.`):'';
  function weeklyTrend(){
    const key=b.profile.trend??'igp',first=sunday(day());
    const weeks=Array.from({length:4},(_,i)=>{
      const begin=shift(first,-7*(3-i));
      return {begin,...aggregate(inRange(b.rides,begin,shift(begin,6)),key)};
    });
    const max=Math.max(1,...weeks.map(w=>w.total??0));
    const show=v=>v==null?'—':key==='distance'?distance(v):fmt(v)+({time:' min',kcal:' kcal',igp:' pts',count:''})[key];
    return `<details class="b-optional"><summary>Evolução das últimas 4 semanas</summary>
      <div class="b-week-trend">${hint(trends[key]+' · desde domingo')}
      ${weeks.map(w=>{
        const label=date(Date.parse(w.begin+'T12:00')),v=show(w.total);
        return `<div><div class="b-row"><span class="b-title-week">${weekTag(w.begin)}${label}</span><strong>${v}${w.missing?' *':''}</strong></div>
          <progress aria-label="${label} · ${v}" max="${max}" value="${w.total??0}"></progress></div>`;
      }).join('')}</div>${weeks.some(w=>w.missing)?hint('* Há pedais sem esse dado.'):''}</details>`;
  }
  function evolution(xs,today){
    const dates=periods(today),scores=aggregate(xs),rank=xs.filter(r=>igp(r)!=null).sort((a,b)=>igp(b)-igp(a)).slice(0,3);
    const comparable=xs.find(r=>r.resistanceLevel&&r.distance>0&&r.heart?.mean)??xs.find(r=>r.resistanceLevel&&r.distance>0&&igp(r)!=null)??xs.find(r=>r.heart?.mean);
    const note=conditioning(comparable,b.rides);
    const change=volumeChange(b.rides,today);
    const block=(title,body)=>`<details class="b-optional"><summary>${title}</summary>${body}</details>`;
    const line=(name,v)=>`<div class="ig-line"><span>${name}</span><strong>${v}</strong></div>`;
    function compare(key,previous,label){
      const [begin,end]=dates[key],[start,last]=dates[previous];
      const through=key==='week'?shift(start,new Date(end+'T12:00').getDay()):shift(start,Number(end.slice(-2))-1);
      const countEnd=through>last?last:through;
      const a=aggregate(inRange(b.rides,begin,through>last?shift(end,Number(last.slice(-2))-Number(end.slice(-2))):end));
      const z=aggregate(inRange(b.rides,start,countEnd));
      const diff=a.n&&z.n&&!a.missing&&!z.missing?a.total-z.total:null;
      return line(label,points(a.total)+' / '+points(z.total))+
        hint(diff==null?'Sem dados completos para comparar.':(diff===0?'Mesma pontuação.':points(Math.abs(diff))+(diff>0?' a mais.':' a menos.')));
    }
    return grid(stat('IGP acumulado',points(scores.total))+stat('Média por sessão',points(scores.mean)))+coverage(scores)+
      insights.chart(xs)+
      (comparable?insights.comparison(comparable,b.rides,note):
        '<div class="ig-note"><strong>Condicionamento</strong>'+hint('Informe distância, resistência e esforço ou FC média para comparar pedais parecidos.')+'</div>')+
      insights.records(b.rides)+
      (change?hint(`Nos últimos 7 dias você pedalou ${fmt(change.now)} min. O habitual nas 4 semanas anteriores foi ${fmt(change.usual)} min.`):'')+
      block('Semanas e meses',hint('Atual / anterior · comparação até o mesmo dia da semana ou do mês.')+
        compare('week','lastWeek','Semana')+compare('month','lastMonth','Mês'))+
      block('Média móvel de pontos por dia',hint('Até hoje, contando os dias sem pedal.')+[7,14,30].map(n=>{
        const s=moving(b.rides,today,n);
        return line(n+' dias',points(s.daily)+(s.missing?' *':''));
      }).join('')+hint('* Há sessões sem pontuação.'))+
      block('Pedais com mais pontos',rank.length?rank.map(r=>btn('detail',date(r.start,true)+' · '+points(igp(r)),r.id,'ig-best')).join(''):hint('Nenhum pedal pontuado no período.'))+
      block('Como ler o IGP',hint('100 pontos equivalem a 20 km em 60 min com esforço 5. Somamos 2,5 pontos por km e os minutos ativos × esforço ÷ 6. Uma pontuação menor pode significar que o mesmo pedal ficou mais fácil.')+
      hint('A comparação usa a mesma escala e variação da resistência. Mudanças de tempo de 30% ou mais aparecem em relação à mediana das 4 semanas anteriores, com pelo menos 3 semanas ativas.'));
  }
  const filtered=today=>sorted(period==='all'?b.rides:inRange(b.rides,...periods(today)[period]));
  function history(){
    const today=day(),dates=periods(today),week=inRange(b.rides,...dates.week);
    const xs=filtered(today);
    const titles=rideTitles(b.rides),scores=aggregate(xs);
    const weekly=`<div class="b-weekly-goal"><div class="b-row"><span class="b-title-week">Meta semanal${weekTag(today)}</span><strong>${week.length} de ${b.goal.weekly} sessões</strong></div>${bar(week.length,b.goal.weekly)}</div>`;
    const tabs=`<div class="ig-tabs">${btn('view','Resumo','summary',view==='summary'?'primary':'')}${btn('view','Evolução','progress',view==='progress'?'primary':'')}</div>`;
    const filters=`<div class="b-buttons b-periods">${Object.entries({week:'Semana',month:'Mês',year:'Ano',all:'Todos'}).map(([k,v])=>btn('period',v,k,period===k?'primary':'')).join('')}</div>`;
    const summary=totals(xs)+(scores.n?`<div class="ig-line"><strong>IGP</strong><strong>${points(scores.total)}</strong></div>`+coverage(scores):'')+weekly+insights.goals(b,today)+weeklyTrend();
    return `<section class="b-card" aria-label="Resumo e evolução">${tabs}${filters}${view==='summary'?summary:evolution(xs,today)}</section>`+
      panel('Histórico de sessões',xs.length?xs.map(r=>row(r,titles.get(r.id))).join(''):hint(b.rides.length?'Nenhuma sessão neste período.':'Seu primeiro pedal salvo aparecerá aqui.'));
  }
  function overview(){
    const selected=nextGoal??b.goal;
    const idle=bikeAlerts(b).find(a=>a.id==='idle'&&a.at<=Date.now());
    return `<section class="b-card b-start-card"><div class="b-row"><h2>Nova sessão</h2><button type="button" class="btn b-start-goal" data-action="bike-session-goal" aria-label="Editar meta da próxima sessão: ${goalLabel(selected)}">${goalLabel(selected)}${icon('edit')}</button></div>
      ${hint(nextGoal?'Meta personalizada para este pedal.':'Usando a meta padrão.')}<div class="b-start-actions">${btn('start',icon('play')+' Iniciar pedal','free','primary')}${btn('retro',icon('plus')+' Registrar sessão anterior','','secondary')}</div></section>
      ${idle?hint('Já se passaram pelo menos '+b.profile.idle+' dias desde o último pedal.'):''}`;
  }
  function showPulse(){
    const el=document.querySelector('[data-pulse-value]');
    if(!el)return;
    const {connected,connecting,message,bpm,mean}=sensor.status();
    const action=document.querySelector('[data-action="bike-sensor"]'),sub=document.querySelector('[data-pulse-status]');
    const label=connecting?'Cancelar':connected?'Desconectar':'Conectar monitor';
    const current=b.live?.since&&connected&&bpm?bpm+' bpm':'Frequência cardíaca';
    const note=!b.live?.since?'Leituras em pausa.':message||(connected?(bpm?'Ao vivo':'Sem leitura recente'):'Bluetooth · experimental');
    const info=note+(mean?' · Média '+mean+' bpm':'');
    if(action.textContent!==label)action.textContent=label;
    if(el.textContent!==current)el.textContent=current;
    if(sub.textContent!==info)sub.textContent=info;
  }
  function live(){
    const r=b.live;
    return `<section class="b-card b-live" data-ride-state="${r.since?'active':'paused'}"><div class="b-row"><div class="b-title-week"><h2>${esc(rideTitles([...b.rides,r]).get(r.id))}</h2>${weekTag(day(r.start))}</div>${btn('live-goal',icon('edit')+' Meta')}</div>
      <div class="b-time"><span>${r.since?'Tempo ativo':'Em pausa'}</span><strong id="b-clock"></strong></div>
      ${window.navigator?.bluetooth?.requestDevice?`<div class="bt-sensor"><div><strong data-pulse-value>Frequência cardíaca</strong><small data-pulse-status></small></div>${btn('sensor','Conectar monitor','','secondary')}</div>`:''}
      <div id="b-phase" aria-live="polite"></div><strong id="b-clock-phase"></strong><div id="b-goal"></div>
      <div class="b-controls">${btn('pause',r.since?'Pausar':'Retomar')}${btn('finish','Finalizar','','primary')}</div>
      ${btn('discard','Finalizar sem salvar',r.id,'b-discard')}
      <div class="b-start-actions b-live-retro">${btn('retro',icon('plus')+' Registrar sessão anterior','','secondary')}</div>
      <small id="b-wake"></small></section>`;
  }
  function tick(){
    if(!b.live||!document.querySelector('#b-clock'))return;
    const r=liveSnapshot(),phase=phaseAt(r.plan,r.active),target=r.goal.kind==='time'?r.goal.value:null;
    const put=(id,text)=>{const el=document.getElementById(id);if(el&&el.textContent!==text)el.textContent=text};
    put('b-clock',clock(r.active));showPulse();
    const i=phase?.index??-1;
    if(i!==lastPhase){
      lastPhase=i;
      put('b-phase',phase?`${i+1}/${r.plan.phases.length} · ${phase.title} — ${phase.hint}`:r.plan.phases.length?'Fases concluídas. Finalize quando quiser.':'');
    }
    put('b-clock-phase',phase?clock(phase.remaining):'');
    const goal=document.getElementById('b-goal');
    const status=target!=null?`<div class="b-row"><span>${r.active>=target?'Meta atingida':'Meta'} · ${goalText(r.goal)}</span><strong>${Math.min(100,Math.floor(r.active/target*100))}%</strong></div>${bar(r.active,target)}`:
      r.goal.kind==='none'?'':`<div class="b-row"><strong>${goalLabel(r.goal)}</strong></div>${hint('Confira o valor no console e informe ao finalizar.')}`;
    if(goal.dataset.status!==status){goal.innerHTML=status;goal.dataset.status=status}
    put('b-wake',!b.profile.awake?'':!r.since?'Tela liberada durante a pausa.':lock?'Tela ligada.':wakeError?'O navegador não permitiu manter a tela ligada.':'Solicitando tela ligada…');
  }
  const wantsLock=()=>!document.hidden&&!!document.querySelector('#b-clock')&&!!b.live?.since&&b.profile.awake;
  async function wake(){
    if(!wantsLock()){if(lock){const old=lock;lock=null;await old.release().catch(()=>{})}return}
    if(lock||asking)return;
    asking=true;
    try{
      const next=await navigator.wakeLock.request('screen');
      if(!wantsLock()){await next.release();return}
      lock=next;wakeError=false;
      next.addEventListener('release',()=>{if(lock===next){lock=null;wakeError=true;tick()}});
    }catch{wakeError=true}finally{asking=false;tick()}
  }
  window.addEventListener('pagehide',sensor.persist);
  document.addEventListener('visibilitychange',()=>{sensor.persist();tick();void wake()});
  function bind(){
    clearInterval(timer);void wake();sensor.bind();
    if(!document.querySelector('.bike[data-bike]'))return;
    insights.bind(()=>filtered(day()));
    if(document.querySelector('#b-clock')){
      lastPhase=null;tick();timer=setInterval(tick,500);
    }
  }
  function bindBackup(root){
    const exportButton=root.querySelector('[data-action="bike-export"]');
    if(exportButton)exportButton.onclick=()=>action('bike-export',{});
    const recoveryButton=root.querySelector('[data-action="bike-recovery"]');
    if(recoveryButton)recoveryButton.onclick=()=>action('bike-recovery',{});
    const input=root.querySelector('#bike-import');
    if(input)input.onchange=async()=>{
      const file=input.files[0],expected=raw;input.value='';if(!file)return;
      try{
        need(file.size<=8*1024*1024,'Arquivo muito grande.');
        const data=validateBike(JSON.parse(await file.text()));
        if(!input.isConnected||!confirm('Substituir todos os dados da bicicleta, inclusive o pedal em andamento, por esta cópia com '+data.rides.length+' sessões? As mudanças no histórico e nas configurações serão sincronizadas quando você estiver conectado.'))return;
        save(x=>{for(const k of Object.keys(x))delete x[k];Object.assign(x,data)},expected);
        period='all';nextGoal=null;closeModal(true);render();toast('Cópia restaurada.');
      }catch(e){toast(e.message)}
    };
  }
  function page(){
    return `<section class="bike b-stack" data-bike><header class="page-heading b-page-heading"><h1>Bicicleta</h1><button type="button" class="b-settings-icon" data-action="bike-profile" aria-label="Configurações da bicicleta" title="Configurações da bicicleta">${icon('gear')}</button></header>
      ${error?hint(error):(b.live?live():overview())+history()+legacyAgenda()}</section>`;
  }
  function action(name,{id}){
    try{
      switch(name.slice(5)){
        case 'profile':return profile();
        case 'goal':return editGoal();
        case 'session-goal':return editSessionGoal();
        case 'live-goal':return editSessionGoal(true);
        case 'start':return start();
        case 'scheduled':{const a=b.agenda.find(a=>a.id===id);need(a,'Agendamento não encontrado.');return start(a)}
        case 'sensor':return sensor.toggle();
        case 'pause':save(x=>x.live=toggleRide(x.live));break;
        case 'finish':{
          if(elapsed(b.live)===0)return discard(b.live.id);
          if(b.live.since){save(x=>x.live=toggleRide(x.live));render()}
          return session(liveSnapshot(),true);
        }
        case 'discard':return discard(id);
        case 'retro':return session();
        case 'cancel':if(!confirm('Remover este horário da agenda?'))return;save(x=>x.agenda=x.agenda.filter(a=>a.id!==id));break;
        case 'detail':return details(rideBy(id));
        case 'view':view=id==='progress'?'progress':'summary';break;
        case 'period':if(['week','month','year','all'].includes(id))period=id;break;
        case 'recovery':return download(storage.getItem(BIKE_SETTINGS_RECOVERY),'Retomar-bicicleta-recuperacao-'+day()+'.json');
        case 'export':return download(raw??JSON.stringify(b),'Retomar-bicicleta-'+day()+'.json');
      }
      render();
    }catch(e){toast(e.message)}
  }
  return {page,bind,action,reload:()=>{load();if(document.querySelector('.bike[data-bike]'))render()},hasLive:()=>!!b.live&&!error,refresh:()=>{if(!document.querySelector('dialog[open]')&&!document.querySelector('.bike :focus')&&!b.live)render()}};
}

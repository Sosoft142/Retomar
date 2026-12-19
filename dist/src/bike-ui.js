import {BIKE_KEY,MILE,plans,initialBike,validateBike,day,local,shift,monday,clock,elapsed,toggleRide,phaseAt,duration,sampleStats,average,bikeAlerts} from './bike.js';
import {checkForm} from './forms.js';
const tabs={ride:'Pedalar',history:'Histórico'};
const fmt=(v,d=1)=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:d});
const date=(ms,time=false)=>new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',...(time?{timeStyle:'short'}:{})});
const uid=()=>crypto.randomUUID();
const sum=(xs,fn)=>xs.reduce((s,x)=>s+(fn(x)??0),0);
const value=(f,k)=>f.elements.namedItem(k).value;
const number=(f,k)=>value(f,k)===''?null:Number(value(f,k));
const sorted=xs=>[...xs].sort((a,b)=>b.start-a.start);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const precision=v=>v==null?'':+v.toFixed(4);
const labelPlan=p=>p.name+(duration(p)?' · '+fmt(duration(p)/60)+' min':'');
const landscape=`<svg class="b-land" viewBox="0 0 340 200" aria-hidden="true">
<circle cx="245" cy="58" r="38" fill="#ffdb93"/>
<path fill="var(--hill-light,#9dd9cf)" d="M0 183 95 77l22 19 52-68 68 76 47-40 56 45v91H0"/>
<path fill="#fff" d="m142 63 27-35 31 35-21-10-10 9-10-9Z"/>
<path fill="var(--hill-middle,#46b7a9)" d="M0 157Q120 56 200 119T340 94v106H0"/>
<path fill="var(--hill-dark,#1d7378)" d="M0 145Q94 178 195 132T340 126v74H0"/>
<path fill="var(--hill-base,#124955)" d="M0 165Q195 110 340 151v49H0"/>
<g fill="none" stroke="#f3fffa" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
<circle cx="140" cy="135" r="29"/><circle cx="245" cy="135" r="29"/>
<path stroke="#ffda83" d="m140 135 33-40 23 40h-56m56 0 29-43-52 3m23 40-31-54m80 54-24-55h17q9 3 0 12"/>
<path d="M155 80h20m17 55h8m-4 0 5 9h8"/>
</g></svg>`;

export function createBikeUI({storage,esc,icon,openModal,closeModal,toast,render,download}){
  let b=initialBike(),raw,error='',tab='ride',chosen=plans[0],timer,lock,asking=false,wakeError=false;
  let period='month',lastPhase;
  const all=()=>[...plans.filter(p=>!b.hiddenPlans?.includes(p.id)),...b.plans],unit=()=>b.profile.km,factor=()=>unit()==='mi'?MILE:1;
  const dist=x=>x==null?null:x/factor(),distance=x=>fmt(dist(x),2)+' '+unit(),velocity=x=>fmt(dist(x))+' '+unit()+'/h';
  const toKm=(x,original)=>x==null?null:precision(dist(original))===x?original:x*factor();
  const planBy=id=>all().find(p=>p.id===id);
  const rideBy=id=>b.rides.find(r=>r.id===id);
  const btn=(key,text,id='',cls='')=>`<button type="button" data-action="bike-${key}" data-id="${esc(id)}" class="btn ${cls}"${key==='period'?` aria-pressed="${cls==='primary'}"`:''}>${text}</button>`;
  const panel=(title,body,action='')=>`<section class="b-card"><div class="b-row"><h2>${title}</h2>${action}</div>${body}</section>`;
  const hint=text=>`<p class="b-hint">${text}</p>`;
  const field=(name,label,v='',attr='',type='number')=>`<div class="field"><label for="b-${name}">${label}</label><input id="b-${name}" name="${name}" type="${type}" value="${esc(v)}" ${type==='number'?'inputmode="decimal" step="any"':''} ${attr}></div>`;
  const metric=(k,label,v,min=0,max=99999)=>field(k,label,precision(v),`min="${min}" max="${max}"`);
  const select=(name,label,current,choices)=>`<div class="field"><label for="b-${name}">${label}</label><select id="b-${name}" name="${name}">${Object.entries(choices).map(([v,t])=>`<option value="${esc(v)}" ${String(current)===v?'selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
  const check=(name,label,yes)=>`<label class="b-check"><input type="checkbox" name="${name}" ${yes?'checked':''}>${label}</label>`;
  const grid=body=>`<div class="b-grid">${body}</div>`;
  const stat=(label,v)=>`<div class="b-stat"><span>${label}</span><strong>${v}</strong></div>`;
  const planChoice=(current,options=all())=>select('plan','Treino',current,Object.fromEntries(options.map(p=>[p.id,p.name])));
  const bar=(v,max)=>`<progress aria-label="Progresso" max="${max}" value="${Math.min(max,v||0)}"></progress>`;
  function load(){
    try{
      raw=storage.getItem(BIKE_KEY);b=raw===null?initialBike():validateBike(JSON.parse(raw));error='';
      chosen=planBy(chosen.id)||plans[0];
    }catch{error='Não foi possível ler os dados da bicicleta. A cópia atual foi preservada.'}
  }
  function save(change,expected=raw){
    const next=structuredClone(b);change(next);
    const json=JSON.stringify(validateBike(next));
    try{
      if(storage.getItem(BIKE_KEY)!==expected)throw Error('stale');
      storage.setItem(BIKE_KEY,json);
      if(storage.getItem(BIKE_KEY)!==json)throw Error('stale');
    }catch(e){throw Error(e.message==='stale'?'Os dados mudaram em outra janela. Reabra esta tela antes de salvar.':'Não foi possível salvar. Confira o espaço disponível neste aparelho.')}
    raw=json;b=next;error='';
  }
  load();
  window.addEventListener('storage',e=>{
    if(e.key!==BIKE_KEY&&e.key!==null)return;
    load();if(document.querySelector('.bike'))render();
  });
  function form(title,html,submit,accept='Salvar'){
    const expected=raw;
    const root=openModal(title,`<form class="bike b-form"><div class="formerror" role="alert"></div>${html}<div class="dialogactions b-form-actions"><button type="button" class="btn secondary" data-cancel>Cancelar</button><button type="submit" class="btn primary">${accept}</button></div></form>`,{className:'bike-dialog'});
    const f=root.querySelector('form');
    f.querySelector('[data-cancel]').onclick=()=>closeModal();
    f.onsubmit=e=>{
      e.preventDefault();
      try{
        if(!checkForm(f))return;
        need(expected===raw,'Dados alterados em outra janela. Reabra o formulário.');
        const previous=tab,msg=submit(f);closeModal(true);render();if(tab!==previous)document.querySelector('.b-tabs')?.scrollIntoView?.({block:'start'});if(msg)toast(msg);
      }catch(e){const el=f.querySelector('.formerror');el.textContent=e.message;el.scrollIntoView?.({block:'nearest'})}
    };
    return f;
  }
  function backup(){
    return `<details class="b-card b-backup" ${error?'open':''}><summary>Dados e backup da bicicleta</summary>${hint('Sessões e configurações ficam neste navegador, fora do backup do Planejamento. O arquivo inclui dados pessoais. Guarde-o em local seguro.')}<div class="b-buttons">${btn('export','Baixar cópia')}<label class="btn">Restaurar cópia<input type="file" id="bike-import" accept=".json,application/json" class="sr-only"></label></div></details>`;
  }
  const timeGoal=g=>g.kind==='time'?g.value:g.kind==='none'?null:1200;
  const goalText=g=>timeGoal(g)==null?'Sem meta':fmt(timeGoal(g)/60)+' min';
  const kcal=r=>r.kcal==null?'—':fmt(r.kcal)+' kcal';
  const totals=xs=>grid(stat('Sessões',xs.length)+stat('Tempo ativo',clock(sum(xs,r=>r.active)))+
    stat('Distância',xs.some(r=>r.distance!=null)?distance(sum(xs,r=>r.distance)):'—')+
    stat('Calorias',xs.some(r=>r.kcal!=null)?fmt(sum(xs,r=>r.kcal))+' kcal':'—'));
  function profile(){
    const p=b.profile,g=b.goal;
    form('Configurações da bicicleta',grid(metric('target','Meta de tempo (min)',timeGoal(g)==null?null:timeGoal(g)/60,.01,1440)+
      field('weekly','Sessões por semana',g.weekly,'required min="1" max="99" step="1"'))+
      hint('Deixe a meta de tempo em branco para pedalar sem limite. A meta de cada treino personalizado segue a duração das fases.')+
      select('km','Unidade de distância',p.km,{km:'Quilômetros',mi:'Milhas'})+
      check('awake','Manter a tela ligada durante o pedal',p.awake)+
      select('idle','Aviso de inatividade',p.idle,{0:'Desativado',3:'Após 3 dias',5:'Após 5 dias',7:'Após 7 dias',14:'Após 14 dias'})+
      hint('Os avisos dependem das notificações deste aparelho.'),f=>{
      const target=number(f,'target'),weekly=number(f,'weekly');
      need(Number.isInteger(weekly)&&weekly>=1&&weekly<=99,'Informe um número inteiro de sessões por semana.');
      const sec=target==null?null:Math.round(target*60);
      need(sec==null||(sec>=1&&sec<=86400),'Informe uma duração de até 24 horas.');
      save(x=>{
        x.profile={...x.profile,km:value(f,'km'),awake:f.elements.awake.checked,idle:number(f,'idle')};
        x.goal={...x.goal,kind:sec==null?'none':'time',value:sec??x.goal.value,weekly,split:'off'};
      });
      wakeError=false;return 'Configurações salvas.';
    });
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
      if(form)closeModal(true);
      render();toast('Pedal encerrado sem salvar.');
    }catch(e){
      if(form)form.querySelector('.formerror').textContent=e.message;
      else toast(e.message);
    }
  }
  function session(r,finish=false){
    const editing=!!r&&!finish;
    r=r||{start:Date.now(),plan:chosen,samples:[],goal:{...b.goal,split:'off'},met:''};
    const options=all();if(!planBy(r.plan.id))options.push(r.plan);
    const f=form(finish?'Finalizar pedal':editing?'Editar sessão':'Registrar sessão',
      (finish?grid(stat('Tempo ativo',clock(r.active))+stat('Tempo total',clock(r.total)))+'<button type="button" class="btn b-discard">Finalizar sem salvar</button>':
        field('start','Data e hora',local(r.start),'required max="'+local()+'" min="1970-01-02T00:00"','datetime-local')+
        field('active','Tempo ativo (min)',r.active!=null?precision(r.active/60):'','required min="0.01" max="1440"'))+
      grid(metric('distance','Distância ('+unit()+')',dist(r.distance))+metric('kcal','Calorias (kcal)',r.kcal))+
      hint('Informe os valores do console, se disponíveis. Distância e calorias são opcionais.')+
      '<details class="b-optional"><summary>Informações opcionais</summary>'+
      (finish?'':planChoice(r.plan.id,options)+metric('pauses','Pausas (min)',r.active!=null?(r.total-r.active)/60:0,0,1440))+
      `<div class="field"><label for="b-notes">Observações</label><textarea name="notes" id="b-notes" maxlength="3000" rows="3" placeholder="Observações (opcional)">${esc(r.notes)}</textarea></div></details>`,f=>{
      const active=finish?r.active:editing&&precision(r.active/60)===number(f,'active')?r.active:Math.round(number(f,'active')*60);
      const pauses=finish?r.total-r.active:editing&&precision((r.total-r.active)/60)===number(f,'pauses')?r.total-r.active:Math.round((number(f,'pauses')??0)*60);
      const total=active+pauses;
      const start=finish||(editing&&local(r.start)===value(f,'start'))?r.start:Date.parse(value(f,'start'));
      const d=toKm(number(f,'distance'),r.distance),kcal=number(f,'kcal');
      need(Number.isFinite(start)&&active>0&&start<=Date.now(),'Confira a data e o tempo de pedal.');
      need(active>=(r.samples.at(-1)?.at??0),'O tempo ativo precisa incluir a última leitura anterior.');
      need(d==null||d>=(r.samples.findLast(s=>s.distance!=null)?.distance??0),'A distância é menor que uma leitura anterior.');
      const plan=finish||value(f,'plan')===r.plan.id?r.plan:planBy(value(f,'plan'));
      const rpm=sampleStats(r.samples,'rpm'),vel=sampleStats(r.samples,'speed');
      // Dados legados não editados permanecem intactos, inclusive amostras e estimativas já registradas.
      const preserved=editing?r:{
        load:r.load??null,rpm:finish?(rpm.avg??r.rpm??null):r.rpm??null,rpmMax:r.rpmMax??rpm.max,speedMax:r.speedMax??vel.max,
        speedAvg:r.speedAvg??null,met:r.met||'',estimate:r.estimate??null,effort:r.effort??null,mood:r.mood??''};
      const ride={...preserved,id:r.id||uid(),start,active,total,plan,goal:r.goal,samples:r.samples,distance:d,kcal,notes:value(f,'notes')};
      save(x=>{
        if(finish)x.live=null;
        if(editing)x.rides[x.rides.findIndex(t=>t.id===ride.id)]=ride;
        else x.rides.unshift(ride);
      });
      if(!editing){period='all';tab='history'}
      return 'Sessão salva no histórico.';
    },'Salvar sessão');
    if(finish)f.querySelector('.b-discard').onclick=()=>discard(r.id,f);
  }
  function start(p,appointment){
    need(!b.live,'Finalize o pedal em andamento antes de iniciar outro.');
    if(p.id==='rehab'&&!confirm('Este modelo é apenas um exemplo. Use somente se as fases e os tempos corresponderem à orientação profissional recebida. Iniciar?'))return;
    const now=Date.now();
    save(x=>{
      const target=duration(p)||timeGoal(x.goal);
      const goal={...x.goal,kind:target==null?'none':'time',value:target??x.goal.value,split:'off'};
      x.live={id:uid(),start:now,since:now,bank:0,plan:p,goal,samples:[],met:'',appointment};
      if(appointment)x.agenda=x.agenda.filter(a=>a.id!==appointment.id);
    });
    tab='ride';lastPhase=null;render();
    document.querySelector('.b-live')?.scrollIntoView?.({block:'start'});
  }
  function editPlan(p){
    let index=0;
    const row=phase=>{
      const i=index++;
      return `<fieldset class="b-phase"><legend>Fase</legend>${field('title'+i,'Nome',phase?.title,'required maxlength="80"','text')}${field('sec'+i,'Duração (segundos)',phase?.sec??60,'min="1" max="86400" required')}${field('hint'+i,'Instrução',phase?.hint,'required maxlength="300"','text')}<button class="btn" type="button" data-remove>Remover fase</button></fieldset>`;
    };
    const f=form(p?'Editar treino':'Criar treino',field('title','Nome do treino',p?.name??'','required maxlength="60"','text')+
      '<div data-phases>'+(p?p.phases:[null]).map(row).join('')+'</div><button type="button" class="btn" data-add>+ Adicionar fase</button>',f=>{
      const phases=[...f.querySelectorAll('fieldset')].map(el=>{
        const [title,sec,hint]=el.querySelectorAll('input');
        return {title:title.value.trim(),sec:Number(sec.value),hint:hint.value.trim()};
      });
      need(phases.length&&phases.length<=50&&phases.every(x=>Number.isInteger(x.sec))&&duration({phases})<=86400,'Use de 1 a 50 fases com segundos inteiros, até 24 h no total.');
      const next={id:p?.id||uid(),name:value(f,'title').trim(),phases};
      save(x=>{
        const index=x.plans.findIndex(plan=>plan.id===next.id);
        if(index>=0)x.plans[index]=next;
        else{
          if(plans.some(plan=>plan.id===next.id))(x.hiddenPlans??=[]).push(next.id);
          x.plans.push(next);
        }
      });
      chosen=next;
      return 'Treino salvo.';
    });
    f.querySelector('[data-add]').onclick=()=>{
      const list=f.querySelector('[data-phases]');
      list.insertAdjacentHTML('beforeend',row());list.lastElementChild.querySelector('input').focus();f.dispatchEvent(new Event('input',{bubbles:true}));
    };
    f.onclick=e=>{if(e.target.hasAttribute('data-remove')){e.target.closest('fieldset').remove();f.dispatchEvent(new Event('input',{bubbles:true}))}};
  }
  function legacyAgenda(){
    if(!b.agenda.length)return '';
    const xs=[...b.agenda].sort((a,b)=>a.at-b.at);
    return `<details class="b-card b-backup"><summary>Agendamentos anteriores (${xs.length})</summary>${hint('A agenda própria foi retirada. Os horários já salvos e seus lembretes continuam disponíveis aqui.')}${xs.map(a=>`<article class="b-line"><div><strong>${esc(labelPlan(a.plan))}</strong>${hint(date(a.at,true)+(a.at<Date.now()?' · Horário passado':a.notify?' · Com lembrete':''))}</div><div class="b-buttons">${b.live?'':btn('scheduled','Iniciar',a.id,'primary')}${btn('cancel','Remover',a.id)}</div></article>`).join('')}</details>`;
  }
  function chooseWorkout(){
    const expected=raw;
    const f=form('Escolher treino',planChoice(chosen.id)+'<div data-plan-summary></div><div class="b-buttons"><button type="button" class="btn" data-create>Criar treino</button><button type="button" class="btn" data-edit>Editar treino</button><button type="button" class="btn" data-remove>Excluir treino</button></div>',f=>{chosen=planBy(value(f,'plan'))},'Escolher');
    const select=f.elements.plan,edit=f.querySelector('[data-edit]'),remove=f.querySelector('[data-remove]');
    const refresh=()=>{
      const p=planBy(select.value);
      edit.hidden=remove.hidden=p.id==='free';
      f.querySelector('[data-plan-summary]').innerHTML=p.phases.length?hint(fmt(duration(p)/60)+' min · '+p.phases.length+' fases')+
        (p.id==='rehab'?hint('Adapte tempos e instruções com o profissional responsável.'):'')+
        '<ol>'+p.phases.map(phase=>`<li>${esc(phase.title)} · ${clock(phase.sec)}${hint(esc(phase.hint))}</li>`).join('')+'</ol>':'';
    };
    refresh();select.onchange=refresh;
    const current=()=>{if(raw===expected)return true;toast('Os treinos mudaram. Reabra o seletor.');return false};
    f.querySelector('[data-create]').onclick=()=>{if(current())editPlan()};
    edit.onclick=()=>{if(current())editPlan(planBy(select.value))};
    remove.onclick=()=>{
      const p=planBy(select.value);
      if(!current()||!p||p.id==='free'||!confirm(`Excluir o treino “${p.name}”? Sessões e agendamentos serão preservados.`))return;
      try{
        save(x=>{
          x.plans=x.plans.filter(plan=>plan.id!==p.id);
          if(plans.some(plan=>plan.id===p.id)&&!x.hiddenPlans?.includes(p.id))(x.hiddenPlans??=[]).push(p.id);
        },expected);
        if(chosen.id===p.id)chosen=plans[0];
        closeModal(true);render();toast('Treino excluído.');
      }catch(e){toast(e.message)}
    };
  }
  function legacyDetails(r){
    const values=[
      ['Tempo total',r.total>r.active?clock(r.total):null],['Pausas',r.total>r.active?clock(r.total-r.active):null],
      ['Vel. média anterior',r.speedAvg==null?null:velocity(r.speedAvg)],['Vel. máxima',r.speedMax==null?null:velocity(r.speedMax)],
      ['RPM média',r.rpm==null?null:fmt(r.rpm)],['RPM máxima',r.rpmMax==null?null:fmt(r.rpmMax)],['Carga',r.load==null?null:fmt(r.load)],
      ['Estimativa anterior de calorias',r.estimate==null?null:'≈ '+fmt(r.estimate)+' kcal'],['Esforço',r.effort==null?null:r.effort+'/10'],['Humor',r.mood?esc(r.mood):null]
    ].filter(([,v])=>v!=null);
    if(!values.length&&!r.samples.length)return '';
    return `<details class="b-optional"><summary>Dados anteriores</summary>${grid(values.map(([k,v])=>stat(k,v)).join(''))}
      ${r.samples.length?'<h3>Leituras do console</h3>'+r.samples.map(t=>hint([clock(t.at),distance(t.distance),velocity(t.speed),fmt(t.rpm)+' RPM','Carga '+fmt(t.load),fmt(t.kcal)+' kcal'].join(' · '))).join(''):''}</details>`;
  }
  function details(r){
    const root=openModal('Detalhes do pedal',`<div class="bike"><h2>${esc(r.plan.name)}</h2>${hint(date(r.start,true))}
      ${grid(stat('Tempo ativo',clock(r.active))+stat('Distância',r.distance==null?'—':distance(r.distance))+stat('Calorias',kcal(r))+
        (r.distance==null?'':stat('Vel. média',velocity(average(r)))))}
      ${r.notes?`<p class="b-notes">${esc(r.notes)}</p>`:''}
      ${legacyDetails(r)}
      <div class="b-buttons"><button class="btn" data-edit>Editar sessão</button><button class="btn" data-delete>Excluir</button></div></div>`,{className:'bike-dialog'});
    const expected=raw;
    root.querySelector('[data-edit]').onclick=()=>{closeModal(true);if(expected===raw)session(r);else toast('Reabra a sessão atualizada.')};
    root.querySelector('[data-delete]').onclick=()=>{
      if(!confirm('Excluir esta sessão do histórico?'))return;
      try{save(x=>x.rides=x.rides.filter(a=>a.id!==r.id),expected);closeModal(true);render()}catch(e){toast(e.message)}
    };
  }
  const row=r=>`<article class="b-line"><button type="button" class="b-link" data-action="bike-detail" data-id="${r.id}"><strong>${esc(r.plan.name)}</strong><span>${date(r.start,true)} · ${clock(r.active)}${r.distance!=null?' · '+distance(r.distance):''}${r.kcal!=null?' · '+kcal(r):''}</span></button></article>`;
  function weeklyTrend(){
    const first=monday(day()),weeks=Array.from({length:4},(_,i)=>{
      const begin=shift(first,-7*(3-i)),end=shift(begin,6);
      return {begin,total:sum(b.rides.filter(r=>day(r.start)>=begin&&day(r.start)<=end),r=>r.active)};
    }),max=Math.max(...weeks.map(w=>w.total));
    if(!max)return '';
    return `<details class="b-optional"><summary>Evolução das últimas 4 semanas</summary><div class="b-week-trend">${weeks.map(w=>`<div><div class="b-row"><span>${date(Date.parse(w.begin+'T12:00'))}</span><strong>${fmt(w.total/60)} min</strong></div><progress aria-label="Tempo da semana de ${date(Date.parse(w.begin+'T12:00'))}: ${fmt(w.total/60)} minutos" max="${max}" value="${w.total}"></progress></div>`).join('')}</div></details>`;
  }
  function history(){
    const today=day(),start=period==='week'?monday(today):period==='month'?today.slice(0,7)+'-01':null;
    const xs=sorted(b.rides).filter(r=>!start||(day(r.start)>=start&&day(r.start)<=today));
    return panel('Resumo',`<div class="b-buttons b-periods">${Object.entries({week:'Semana',month:'Mês',all:'Todos'}).map(([k,v])=>btn('period',v,k,period===k?'primary':'')).join('')}</div>`+totals(xs)+weeklyTrend())+
      panel('Sessões',xs.length?xs.map(row).join(''):hint(b.rides.length?'Nenhuma sessão neste período.':'Seu primeiro pedal salvo aparecerá aqui.'),btn('retro',icon('plus')+' Registrar sessão','','primary'));
  }
  function overview(){
    const first=monday(day()),week=b.rides.filter(r=>day(r.start)>=first&&day(r.start)<=day()),g=b.goal;
    const idle=bikeAlerts(b).find(a=>a.id==='idle'&&a.at<=Date.now());
    return `<div class="b-overview"><section class="b-hero">${landscape}<div class="b-hero-copy"><span>Treino selecionado</span><h2>${esc(chosen.name)}</h2><p>${duration(chosen)?fmt(duration(chosen)/60)+' min · '+chosen.phases.length+' fases':timeGoal(g)==null?'Sem meta':'Meta de '+goalText(g)}</p></div>
      <div class="b-buttons">${btn('start',icon('play')+' Iniciar pedal',chosen.id,'b-start')}${btn('choose','Escolher treino')}</div></section>
      ${panel('Esta semana',`<p class="b-count">${week.length} <span>de ${g.weekly} sessões</span></p>${bar(week.length,g.weekly)}`+
        grid(stat('Tempo ativo',clock(sum(week,r=>r.active)))+stat('Distância',week.some(r=>r.distance!=null)?distance(sum(week,r=>r.distance)):'—')+
        stat('Calorias',week.some(r=>r.kcal!=null)?fmt(sum(week,r=>r.kcal))+' kcal':'—')))}</div>
      <div class="b-buttons b-dashboard-actions">${btn('retro',icon('plus')+' Registrar sessão anterior','','primary')}</div>
      ${idle?hint('Já se passaram pelo menos '+b.profile.idle+' dias desde o último pedal.'):''}${legacyAgenda()}`;
  }
  function live(){
    const r=b.live;
    return `<section class="b-card b-live" data-ride-state="${r.since?'active':'paused'}"><div class="b-row"><h2>${esc(r.plan.name)}</h2></div>
      <div class="b-time"><span>${r.since?'Tempo ativo':'Em pausa'}</span><strong id="b-clock"></strong></div>
      <div id="b-phase" aria-live="polite"></div><strong id="b-clock-phase"></strong><div id="b-goal"></div>
      <div class="b-controls">${btn('pause',r.since?'Pausar':'Retomar')}${btn('finish','Finalizar','','primary')}</div>
      ${btn('discard','Finalizar sem salvar',r.id,'b-discard')}
      <small id="b-wake"></small></section>`;
  }
  function tick(){
    if(!b.live||!document.querySelector('#b-clock'))return;
    const r=liveSnapshot(),phase=phaseAt(r.plan,r.active),target=r.goal.kind==='time'?r.goal.value:null;
    const put=(id,text)=>{const el=document.getElementById(id);if(el&&el.textContent!==text)el.textContent=text};
    put('b-clock',clock(r.active));
    const i=phase?.index??-1;
    if(i!==lastPhase){
      lastPhase=i;
      put('b-phase',phase?`${i+1}/${r.plan.phases.length} · ${phase.title} — ${phase.hint}`:r.plan.phases.length?'Fases concluídas. Finalize quando quiser.':'');
    }
    put('b-clock-phase',phase?clock(phase.remaining):'');
    const goal=document.getElementById('b-goal');
    const status=target==null?'':`<div class="b-row"><span>${r.active>=target?'Meta atingida':'Meta'} · ${fmt(target/60)} min</span><strong>${Math.min(100,Math.floor(r.active/target*100))}%</strong></div>${bar(r.active,target)}`;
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
  document.addEventListener('visibilitychange',()=>{tick();void wake()});
  function bind(){
    clearInterval(timer);void wake();
    if(!document.querySelector('.bike[data-bike]'))return;
    if(document.querySelector('#b-clock')){
      lastPhase=null;tick();timer=setInterval(tick,500);
    }
    const input=document.querySelector('#bike-import');
    if(input)input.onchange=async()=>{
      const file=input.files[0],expected=raw;input.value='';if(!file)return;
      try{
        need(file.size<=8*1024*1024,'Arquivo muito grande.');
        const data=validateBike(JSON.parse(await file.text()));
        if(!input.isConnected||!confirm('Substituir todos os dados da bicicleta, inclusive o pedal em andamento, por esta cópia com '+data.rides.length+' sessões?'))return;
        save(x=>{for(const k of Object.keys(x))delete x[k];Object.assign(x,data)},expected);
        chosen=plans[0];tab='ride';render();toast('Cópia restaurada.');
      }catch(e){toast(e.message)}
    };
  }
  function page(){
    return `<section class="bike b-stack" data-bike><header class="page-heading b-page-heading"><h1>Bicicleta</h1>${error?'':btn('profile',icon('gear')+' Configurações da bicicleta')}</header>
      ${error?hint(error):`<nav class="b-tabs" aria-label="Bicicleta">${Object.entries(tabs).map(([id,label])=>`<button type="button" data-action="bike-tab" data-id="${id}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav>
      ${b.live&&tab!=='ride'?btn('tab','Voltar ao pedal em andamento','ride','primary'):''}
      ${({ride:()=>b.live?live():overview(),history})[tab]()}`}
      ${backup()}</section>`;
  }
  function action(name,{id}){
    try{
      switch(name.slice(5)){
        case 'tab':if(Object.hasOwn(tabs,id))tab=id;break;
        case 'profile':return profile();
        case 'choose':return chooseWorkout();
        case 'start':return start(planBy(id));
        case 'scheduled':{const a=b.agenda.find(a=>a.id===id);return start(a.plan,a)}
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
        case 'period':if(['week','month','all'].includes(id))period=id;break;
        case 'export':return download(raw??JSON.stringify(b),'Retomar-bicicleta-'+day()+'.json');
      }
      render();
    }catch(e){toast(e.message)}
  }
  return {page,bind,action,hasLive:()=>!!b.live&&!error,refresh:()=>{if(!document.querySelector('dialog[open]')&&!document.querySelector('.bike :focus')&&tab!=='history'&&!b.live)render()}};
}

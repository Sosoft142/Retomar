import {BIKE_KEY,LB,MILE,metrics,intensity,plans,initialBike,validateBike,day,local,shift,monday,clock,elapsed,toggleRide,phaseAt,duration,activeCalories,sampleStats,average,goalValue,splits,streak,records,bikeAlerts} from './bike.js';
import {checkForm} from './forms.js';
const tabs={ride:'Pedalar',agenda:'Agenda',history:'Histórico e progresso'};
const fmt=(v,d=1)=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:d});
const date=(ms,time=false)=>new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',...(time?{timeStyle:'short'}:{})});
const uid=()=>crypto.randomUUID();
const sum=(xs,fn)=>xs.reduce((s,x)=>s+(fn(x)??0),0);
const value=(f,k)=>f.elements.namedItem(k).value;
const number=(f,k)=>value(f,k)===''?null:Number(value(f,k));
const speed=r=>r.speedAvg??average(r)??sampleStats(r.samples,'speed').avg;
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
  let period='week',month=day().slice(0,7),filters={},compare=[],lastPhase,lastSplit;
  const all=()=>[...plans.filter(p=>!b.hiddenPlans?.includes(p.id)),...b.plans],unit=()=>b.profile.km,factor=()=>unit()==='mi'?MILE:1;
  const dist=x=>x==null?null:x/factor(),distance=x=>fmt(dist(x),2)+' '+unit(),velocity=x=>fmt(dist(x))+' '+unit()+'/h';
  const toKm=(x,original)=>x==null?null:precision(dist(original))===x?original:x*factor();
  const planBy=id=>all().find(p=>p.id===id);
  const rideBy=id=>b.rides.find(r=>r.id===id);
  const btn=(key,text,id='',cls='')=>`<button type="button" data-action="bike-${key}" data-id="${esc(id)}" class="btn ${cls}"${key==='pick'||key==='period'?` aria-pressed="${cls==='primary'}"`:''}>${text}</button>`;
  const panel=(title,body,action='')=>`<section class="b-card"><div class="b-row"><h2>${title}</h2>${action}</div>${body}</section>`;
  const hint=text=>`<p class="b-hint">${text}</p>`;
  const field=(name,label,v='',attr='',type='number')=>`<div class="field"><label for="b-${name}">${label}</label><input id="b-${name}" name="${name}" type="${type}" value="${esc(v)}" ${type==='number'?'inputmode="decimal" step="any"':''} ${attr}></div>`;
  const metric=(k,label,v,min=0,max=99999)=>field(k,label,precision(v),`min="${min}" max="${max}"`);
  const select=(name,label,current,choices)=>`<div class="field"><label for="b-${name}">${label}</label><select id="b-${name}" name="${name}">${Object.entries(choices).sort(([a],[b])=>!a?-1:!b?1:name==='met'?Number(a)-Number(b):0).map(([v,t])=>`<option value="${esc(v)}" ${String(current)===v?'selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
  const check=(name,label,yes)=>`<label class="b-check"><input type="checkbox" name="${name}" ${yes?'checked':''}>${label}</label>`;
  const grid=body=>`<div class="b-grid">${body}</div>`;
  const stat=(label,v)=>`<div class="b-stat"><span>${label}</span><strong>${v}</strong></div>`;
  const planChoice=(current,options=all())=>select('plan','Treino',current,Object.fromEntries(options.map(p=>[p.id,p.name])));
  const metChoice=met=>select('met','Intensidade média para estimar calorias',met||'',{'':'Sem estimativa',...intensity});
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
    return `<details class="b-card b-backup" ${error?'open':''}><summary>Dados e backup da bicicleta</summary>${hint('Sessões, agenda e perfil ficam neste navegador, fora do backup do Planejamento. O arquivo inclui dados pessoais. Guarde-o em local seguro.')}<div class="b-buttons">${btn('export','Baixar cópia')}<label class="btn">Restaurar cópia<input type="file" id="bike-import" accept=".json,application/json" class="sr-only"></label></div></details>`;
  }
  function profile(){
    const p=b.profile,lb=p.mass==='lb';
    form('Perfil e painel',grid(select('km','Distância',unit(),{km:'Quilômetros',mi:'Milhas'})+select('mass','Peso',p.mass,{kg:'Quilos',lb:'Libras'}))+
      hint('Informe o peso na unidade selecionada. Os dados de perfil são opcionais.')+
      grid(metric('kg','Peso ('+p.mass+')',lb?p.kg==null?null:p.kg/LB:p.kg,1,1500)+metric('cm','Altura (cm)',p.cm,30,280)+metric('age','Idade (anos)',p.age,1,120)+select('sex','Sexo para o cálculo',p.sex,{'':'Não informar',f:'Feminino',m:'Masculino'}))+
      select('level','Condicionamento',p.level,{'':'Não informado',begin:'Iniciante',mid:'Intermediário',adv:'Avançado'})+
      hint('Para estimar kcal ativas dos 19 aos 59 anos, preencha peso, altura, idade e sexo e escolha a intensidade no treino. Usamos o custo aproximado em MET menos o repouso estimado por Harris–Benedict. O valor do console tem prioridade.')+
      '<h3>Métricas durante o pedal</h3>'+grid(Object.entries(metrics).map(([k,label])=>check(k,label,p.fields.includes(k))).join(''))+
      check('awake','Manter a tela ligada durante o pedal',p.awake)+
      select('idle','Aviso de inatividade',p.idle,{0:'Desativado',3:'Após 3 dias',5:'Após 5 dias',7:'Após 7 dias',14:'Após 14 dias'})+
      hint('Ative as notificações em Configurações para receber avisos com o app fechado.'),f=>{
      const fields=Object.keys(metrics).filter(k=>f.elements[k].checked);
      need(fields.length,'Escolha ao menos uma métrica.');
      const kg=number(f,'kg'),age=number(f,'age');
      need(age==null||Number.isInteger(age),'Informe a idade em anos completos.');
      save(x=>x.profile={fields,kg:kg==null?null:kg*(value(f,'mass')==='lb'?LB:1),age,cm:number(f,'cm'),sex:value(f,'sex'),level:value(f,'level'),km:value(f,'km'),mass:value(f,'mass'),idle:number(f,'idle'),awake:f.elements.awake.checked});
      wakeError=false;return 'Preferências salvas.';
    }).elements.mass.onchange=e=>{
      const f=e.target.form,k=f.elements.kg,toLb=e.target.value==='lb';
      if(k.value)k.value=precision(Number(k.value)*(toLb?1/LB:LB));
      f.querySelector('[for=b-kg]').textContent='Peso ('+e.target.value+')';
    };
  }
  const goalText=g=>({time:fmt(g.value/60)+' min',distance:distance(g.value),kcal:fmt(g.value)+' kcal',none:'Sem meta'})[g.kind];
  function goals(){
    const g=b.live?.goal||b.goal;
    const f=form('Metas e parciais',select('kind','Meta da sessão',g.kind,{time:'Tempo ativo',distance:'Distância',kcal:'Calorias',none:'Sem meta'})+
      field('target','Meta',0,'required min="0.01" max="99999"')+field('weekly','Sessões por semana',g.weekly,'required min="1" max="99"')+
      select('split','Parciais automáticas',g.split,{time:'Por tempo ativo',distance:'Por distância',off:'Desativadas'})+
      field('step','Intervalo',0,'required min="0.1" max="1440"')+hint('As parciais de distância são confirmadas quando você anota a leitura. A meta vale para o treino atual e os próximos.'),f=>{
      const kind=value(f,'kind'),split=value(f,'split'),weekly=number(f,'weekly');
      const convert=(k,v)=>k==='time'?Math.round(v*60):k==='distance'?toKm(v):v;
      const goal={kind,value:convert(kind,number(f,'target')),weekly,split,step:convert(split,number(f,'step'))};
      need(Number.isInteger(weekly),'Use um número inteiro de sessões.');
      need(goal.value<=86400&&goal.step<=86400,'Reduza a meta ou o intervalo.');
      save(x=>{x.goal=goal;if(x.live)x.live.goal=goal});lastSplit=undefined;
    });
    for(const [key,name,original] of [['kind','target',g.value],['split','step',g.step]]){
      const update=()=>{
        const k=value(f,key),input=f.elements[name];
        input.disabled=['off','none'].includes(k);input.closest('.field').hidden=input.disabled;
        input.value=k===g[key]?precision(k==='time'?original/60:k==='distance'?dist(original):original):k==='time'?(key==='kind'?20:5):k==='distance'?1:100;
        f.querySelector('[for=b-'+name+']').textContent=(key==='kind'?'Meta':'A cada')+' ('+({time:'min',distance:unit(),kcal:'kcal'})[k]+')';
      };
      f.elements[key].onchange=update;update();
    }
  }
  function consoleFields(r,reading){
    return grid(metric('distance','Distância ('+unit()+')',dist(r.distance))+metric('kcal','Calorias (kcal)',r.kcal)+metric('load','Resistência / carga',r.load)+metric('rpm',reading?'Cadência (RPM)':'RPM média',reading?null:r.rpm,0,1000)+
      (reading?metric('speed','Velocidade ('+unit()+'/h)',null,0,500):metric('rpmMax','RPM máxima',r.rpmMax,0,1000)+metric('speedAvg','Vel. média ('+unit()+'/h)',dist(r.speedAvg),0,500)+metric('speedMax','Vel. máx. ('+unit()+'/h)',dist(r.speedMax),0,500)))+
      hint('Use os totais acumulados de distância e calorias. Deixe em branco o que o console não mostrar.');
  }
  function readConsole(f,r){
    return {distance:toKm(number(f,'distance'),r.distance),load:number(f,'load'),kcal:number(f,'kcal'),rpm:number(f,'rpm')};
  }
  const liveSnapshot=()=>{
    const r=b.live,now=Date.now(),active=elapsed(r,now),total=Math.max(active,Math.floor((now-r.start)/1000));
    return {...r,active,total,estimate:activeCalories(b.profile,r.met,active)};
  };
  function reading(){
    const r=liveSnapshot();
    form('Anotar console',hint('Leitura em '+clock(r.active)+' de pedal. A velocidade e a cadência são instantâneas.')+consoleFields(r,true)+metChoice(r.met)+
      (r.samples.length?hint('Última anotação em '+clock(r.samples.at(-1).at)+'.'):''),
      f=>{
        const sample={...readConsole(f,r),speed:toKm(number(f,'speed')),at:r.active};
        need(sample.distance==null||sample.distance>=(r.distance??0),'A distância acumulada diminuiu. Confira o valor ou desfaça a última leitura.');
        need(sample.kcal==null||sample.kcal>=(r.kcal??0),'Confira o total acumulado de calorias.');
        save(x=>{
          const l=x.live;
          l.samples.push(sample);
          for(const k of ['distance','kcal','load','rpm','speed'])if(sample[k]!=null)l[k]=sample[k];
          l.met=value(f,'met');
        });
        return 'Leitura registrada.';
      },'Anotar leitura');
  }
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
    r=r||{start:Date.now(),plan:chosen,samples:[],goal:b.goal,met:''};
    const rpm=sampleStats(r.samples,'rpm'),vel=sampleStats(r.samples,'speed');
    const seed={...r,rpm:finish?rpm.avg:r.rpm,rpmMax:r.rpmMax??rpm.max,speedMax:r.speedMax??vel.max};
    const options=all();if(!planBy(r.plan.id))options.push(r.plan);
    const f=form(finish?'Finalizar pedal':editing?'Editar sessão':'Registrar sessão',
      (finish?grid(stat('Pedal',clock(r.active))+stat('Total',clock(r.total)))+'<button type="button" class="btn b-discard">Finalizar sem salvar</button>':field('start','Início',local(r.start),'required max="'+local()+'" min="1970-01-02T00:00"','datetime-local')+
        planChoice(r.plan.id,options)+grid(field('active','Tempo ativo (min)',precision(r.active/60)||'','required min="0.01" max="1440"')+metric('pauses','Pausas (min)',r.active?(r.total-r.active)/60:0,0,1440)))+
      '<h3>Dados do console</h3>'+consoleFields(seed,false)+hint('Sem média informada, calculamos a velocidade pela distância e pelo tempo ativo. Sem distância, usamos a média simples das velocidades anotadas. As médias de RPM e os picos anotados refletem apenas as leituras disponíveis.')+
      metChoice(r.met)+hint('<span data-estimate></span>')+
      '<h3>Como foi o treino?</h3>'+grid(select('effort','Esforço de 1 a 10',r.effort??'',{'':'Sem nota',...Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,String(i+1)]))})+
      select('mood','Humor ao terminar',r.mood??'',{'':'Não informado','Muito bem':'Muito bem','Bem':'Bem','Neutro':'Neutro','Cansaço':'Cansaço','Desânimo':'Desânimo'}))+
      `<div class="field"><label for="b-notes">Notas</label><textarea name="notes" id="b-notes" maxlength="3000" rows="3" placeholder="Como foi pedalar hoje?">${esc(r.notes)}</textarea></div>`,f=>{
      const c=readConsole(f,r),met=value(f,'met'),active=finish?r.active:Math.round(number(f,'active')*60);
      const total=finish?r.total:active+Math.round(number(f,'pauses')*60);
      const start=finish||(editing&&local(r.start)===value(f,'start'))?r.start:Date.parse(value(f,'start'));
      need(active>0&&start<=Date.now(),'Confira a data e o tempo de pedal.');
      need(active>=(r.samples.at(-1)?.at??0),'O tempo ativo precisa incluir a última leitura.');
      need(c.distance==null||c.distance>=(r.samples.findLast(s=>s.distance!=null)?.distance??0),'A distância é menor que uma leitura anterior.');
      const speedAvg=toKm(number(f,'speedAvg'),seed.speedAvg),speedMax=toKm(number(f,'speedMax'),seed.speedMax),rpmMax=number(f,'rpmMax');
      need(rpmMax==null||rpmMax>=Math.max(c.rpm??0,rpm.max??0),'A cadência máxima é inferior à média ou a uma leitura.');
      need(speedMax==null||speedMax+0.001>=Math.max(speedAvg??0,vel.max??0),'Confira a velocidade máxima e as leituras.');
      const plan=finish||value(f,'plan')===r.plan.id?r.plan:planBy(value(f,'plan'));
      const ride={id:r.id||uid(),start,active,total,plan,goal:r.goal,samples:r.samples,...c,speedAvg,speedMax,rpmMax,met,
        estimate:editing&&active===r.active&&met===r.met?r.estimate:activeCalories(b.profile,met,active),
        effort:number(f,'effort'),mood:value(f,'mood'),notes:value(f,'notes')};
      save(x=>{
        if(finish)x.live=null;
        if(editing)x.rides[x.rides.findIndex(t=>t.id===ride.id)]=ride;
        else x.rides.unshift(ride);
      });
      if(!editing){filters={};compare=[];tab='history';month=day(start).slice(0,7)}
      return 'Sessão salva no histórico.';
    },'Salvar sessão');
    if(finish)f.querySelector('.b-discard').onclick=()=>discard(r.id,f);
    const preview=()=>{
      const active=finish?r.active:Math.round(number(f,'active')*60),met=value(f,'met');
      const est=editing&&active===r.active&&met===r.met?r.estimate:activeCalories(b.profile,met,active);
      f.querySelector('[data-estimate]').textContent=!met?'A estimativa é opcional.':est==null?'Preencha o perfil para estimar kcal ativas (19–59 anos).':'Estimativa de '+est+' kcal ativas. Se informado, o valor do console prevalece.';
    };
    f.oninput=preview;preview();
  }
  function start(p,appointment){
    need(!b.live,'Finalize o pedal em andamento antes de iniciar outro.');
    if(p.id==='rehab'&&!confirm('Este modelo é apenas um exemplo. Use somente se as fases e os tempos corresponderem à orientação profissional recebida. Iniciar?'))return;
    const now=Date.now();
    save(x=>{
      const goal={...x.goal};
      if(duration(p)&&goal.kind==='time')goal.value=duration(p);
      x.live={id:uid(),start:now,since:now,bank:0,plan:p,goal,samples:[],met:'',appointment};
      if(appointment)x.agenda=x.agenda.filter(a=>a.id!==appointment.id);
    });
    tab='ride';lastPhase=0;lastSplit=0;render();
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
  function schedule(p){
    form('Agendar treino',planChoice(p.id)+field('when','Data e hora local',local(Date.now()+3600000),'required','datetime-local')+
      select('repeat','Repetição','1',{1:'Uma vez',2:'2 semanas',4:'4 semanas',8:'8 semanas',12:'12 semanas'})+
      check('notify','Avisar no horário do treino',true)+hint('Os avisos seguem as preferências de notificações deste aparelho. O servidor recebe o horário e uma mensagem genérica, sem os dados do pedal.'),f=>{
      const d=new Date(value(f,'when')),plan=planBy(value(f,'plan'));
      need(+d>Date.now()&&local(+d)===value(f,'when'),'Escolha um horário futuro válido.');
      save(x=>{
        for(let i=0;i<number(f,'repeat');i++){
          need(!x.agenda.some(a=>a.at===+d),'Já existe um treino neste horário.');
          x.agenda.push({id:uid(),at:+d,plan,notify:f.elements.notify.checked});
          d.setDate(d.getDate()+7);
        }
      });tab='agenda';return 'Treino agendado.';
    },'Agendar');
  }
  function agenda(){
    const xs=[...b.agenda].sort((a,b)=>a.at-b.at);
    return panel('Agenda de treinos',hint('Horários do aparelho. Para receber avisos fora do app, ative as notificações em Configurações. O aviso de inatividade é ajustado em Perfil e painel.')+
      (xs.length?xs.map(a=>`<article class="b-line"><div><strong>${esc(labelPlan(a.plan))}</strong>${hint(date(a.at,true)+(a.at<Date.now()?' · Horário passado':a.notify?' · Com lembrete':''))}</div><div class="b-buttons">${b.live?'':btn('scheduled','Iniciar',a.id,'primary')}${btn('cancel','Remover',a.id)}</div></article>`).join(''):hint('Nenhum treino agendado.'))+
      '<button class="btn" data-action="page" data-page="settings">Configurações de notificações</button>',btn('schedule','Agendar',chosen.id,'primary'));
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
  function chart(r,key,label,suffix){
    const points=r.samples.filter(s=>s[key]!=null).map(s=>[s.at,key==='speed'?dist(s[key]):s[key]]);
    if(!points.length)return hint(label+' · Sem leituras durante o treino.');
    const top=Math.max(1,...points.map(p=>p[1])),coords=points.map(([at,v])=>[10+300*at/r.active,102-90*v/top]);
    return `<h3>${label} · ${suffix}</h3><svg class="b-chart" role="img" aria-label="${label} por tempo ativo. Pico observado de ${fmt(top)} ${suffix}." viewBox="0 0 320 112">
      <path d="M10 12H310M10 57H310M10 102H310" stroke="var(--line)"/>
      <polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${coords.map(p=>p.join(',')).join(' ')}"/>
      ${coords.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="var(--accent)"><title>${clock(points[i][0])} · ${fmt(points[i][1])} ${suffix}</title></circle>`).join('')}</svg>
      <div class="b-row"><small>00:00:00</small><small>Pico anotado · ${fmt(Math.max(...points.map(p=>p[1])))}</small><small>${clock(r.active)}</small></div>`;
  }
  const breakdown=r=>({
    'Tempo ativo':clock(r.active),'Total':clock(r.total),'Pausas':clock(r.total-r.active),'Distância':distance(r.distance),
    'Vel. média':velocity(speed(r)),'Vel. máxima':velocity(r.speedMax),'RPM média':fmt(r.rpm),'RPM máxima':fmt(r.rpmMax),
    'Carga':fmt(r.load),'Calorias':(r.kcal!=null?fmt(r.kcal):r.estimate!=null?'≈ '+fmt(r.estimate):'—')+' kcal','Esforço':r.effort?r.effort+'/10':'—','Humor':esc(r.mood)||'—'
  });
  function details(r){
    const partials=splits(r);
    const root=openModal('Detalhes do pedal',`<div class="bike"><h2>${esc(r.plan.name)}</h2>${hint(date(r.start,true)+' · Meta de sessão · '+goalText(r.goal))}
      ${grid(Object.entries(breakdown(r)).map(([k,v])=>stat(k,v)).join(''))}
      ${hint(r.kcal!=null?'Calorias informadas pelo console.':r.estimate!=null?'Estimativa de calorias ativas.':'Calorias não informadas.')}
      ${r.notes?`<p class="b-notes">${esc(r.notes)}</p>`:''}
      ${chart(r,'speed','Velocidade',unit()+'/h')}${chart(r,'rpm','Cadência','RPM')}
      ${r.samples.length?`<details><summary>Leituras do console (${r.samples.length})</summary>${r.samples.map(s=>hint([clock(s.at),distance(s.distance),velocity(s.speed),fmt(s.rpm)+' RPM','Carga '+fmt(s.load),fmt(s.kcal)+' kcal'].join(' · '))).join('')}</details>`:''}
      ${partials.length?`<details><summary>Parciais (${partials.length})</summary>${r.goal.split==='distance'?hint('Horário da primeira leitura que confirmou cada distância.'):''}${partials.map((s,i)=>hint((s.distance?distance(s.distance):'Parcial '+(i+1))+' · '+clock(s.at))).join('')}</details>`:''}
      <div class="b-buttons"><button class="btn" data-edit>Editar sessão</button><button class="btn" data-delete>Excluir</button></div></div>`,{className:'bike-dialog'});
    const expected=raw;
    root.querySelector('[data-edit]').onclick=()=>{closeModal(true);if(expected===raw)session(r);else toast('Reabra a sessão atualizada.')};
    root.querySelector('[data-delete]').onclick=()=>{
      if(!confirm('Excluir esta sessão do histórico?'))return;
      try{save(x=>x.rides=x.rides.filter(a=>a.id!==r.id),expected);closeModal(true);render()}catch(e){toast(e.message)}
    };
  }
  function comparison(){
    const [a,c]=compare.map(rideBy),first=breakdown(a),second=breakdown(c);
    openModal('Comparar sessões',`<div class="bike"><div class="b-compare"><span></span>${[a,c].map(t=>`<strong>${esc(t.plan.name)}<br>${date(t.start,true)}</strong>`).join('')}
      ${Object.keys(first).map(k=>`<span>${k}</span><b>${first[k]}</b><b>${second[k]}</b>`).join('')}</div></div>`,{className:'bike-dialog'});
  }
  const row=r=>`<article class="b-line"><button type="button" class="b-link" data-action="bike-detail" data-id="${r.id}"><strong>${esc(r.plan.name)}</strong><span>${date(r.start,true)} · ${clock(r.active)}${r.distance!=null?' · '+distance(r.distance):''}</span></button>${btn('pick',compare.includes(r.id)?'Selecionada':'Comparar',r.id,compare.includes(r.id)?'primary':'')}</article>`;
  function history(){
    const {from,to,min,max,type}=filters;
    const xs=sorted(b.rides).filter(r=>(!from||day(r.start)>=from)&&(!to||day(r.start)<=to)&&(!min||r.active>=min*60)&&(!max||r.active<=max*60)&&(!type||r.plan.id===type));
    compare=compare.filter(id=>xs.some(ride=>ride.id===id));
    return panel('Sessões',`<details ${Object.values(filters).some(Boolean)?'open':''}><summary>Filtros · ${xs.length} de ${b.rides.length}</summary>
      <form id="b-filter">${grid(field('from','De',from,'','date')+field('to','Até',to,'','date')+metric('min','Mínimo (min)',min?+min:null)+metric('max','Máximo (min)',max?+max:null))}
      ${select('type','Tipo de treino',type,{'':'Todos',...Object.fromEntries(b.rides.map(r=>[r.plan.id,r.plan.name]))})}
      <div class="b-buttons"><button class="btn primary">Filtrar</button>${btn('clear','Limpar')}</div></form></details>
      ${compare.length?`<div class="b-buttons">${compare.length===2?btn('compare','Ver comparação','','primary'):hint('Selecione mais uma sessão.')}${btn('unpick','Limpar seleção')}</div>`:''}
      ${xs.length?xs.map(row).join(''):hint(b.rides.length?'Nenhuma sessão corresponde aos filtros.':'Seu primeiro pedal salvo aparecerá aqui.')}`,btn('retro','Registrar'));
  }
  function stats(){
    const today=day(),start=period==='week'?monday(today):period==='month'?today.slice(0,7)+'-01':today.slice(0,4)+'-01-01';
    const xs=b.rides.filter(r=>day(r.start)>=start&&day(r.start)<=today);
    const total=panel('Resumo',`<div class="b-buttons">${Object.entries({week:'Semana',month:'Mês',year:'Ano'}).map(([k,v])=>btn('period',v,k,period===k?'primary':'')).join('')}</div>`+
      hint(date(Date.parse(start+'T12:00'))+' a '+date(Date.now()))+
      grid(stat('Sessões',xs.length)+stat('Tempo ativo',clock(sum(xs,r=>r.active)))+stat('Distância',xs.some(r=>r.distance!=null)?distance(sum(xs,r=>r.distance)):'—')+stat('Calorias',xs.some(r=>(r.kcal??r.estimate)!=null)?fmt(sum(xs,r=>r.kcal??r.estimate))+' kcal':'—'))+
      hint('Totais consideram os valores disponíveis, incluindo estimativas.')+grid(stat('Dias seguidos',streak(b.rides))+stat('Semanas seguidas',streak(b.rides,today,true))));
    const personal=panel('Recordes pessoais',[['Maior distância',r=>r.distance,distance],['Maior tempo ativo',r=>r.active,clock],['Melhor média',speed,velocity]].map(([label,fn,show])=>{
      const hits=records(b.rides,fn).reverse();
      return hits.length?`<details><summary>${label} · ${show(fn(hits[0]))}</summary>${hits.map(r=>hint(date(r.start)+' · '+show(fn(r)))).join('')}</details>`:hint(label+' · Sem registro');
    }).join(''));
    const first=month+'-01',n=new Date(+month.slice(0,4),+month.slice(5),0).getDate();
    const trained=new Set(b.rides.map(r=>day(r.start)));
    const calendar=panel('Dias de pedal',`<div class="b-row">${btn('month','‹','-1')}<strong>${new Date(first+'T12:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong>${btn('month','›','1')}</div>
      <div class="b-days">${['S','T','Q','Q','S','S','D'].map(l=>'<b>'+l+'</b>').join('')}${'<i></i>'.repeat((new Date(first+'T12:00').getDay()+6)%7)}
      ${Array.from({length:n},(_,i)=>{const d=shift(first,i);return trained.has(d)?`<button aria-label="Ver sessões de ${d}" data-action="bike-day" data-id="${d}">${i+1}</button>`:`<span>${i+1}</span>`}).join('')}</div>${hint('Selecione um dia colorido para abrir as sessões.')}`);
    return grid('<div class="b-stack">'+total+personal+'</div>'+calendar);
  }
  function overview(){
    const first=monday(day()),week=b.rides.filter(r=>day(r.start)>=first&&day(r.start)<=day()),g=b.goal;
    const next=[...b.agenda].filter(a=>a.at>Date.now()).sort((a,b)=>a.at-b.at)[0];
    const latest=sorted(b.rides)[0],idle=bikeAlerts(b).find(a=>a.id==='idle'&&a.at<=Date.now());
    return `<div class="b-overview"><section class="b-hero">${landscape}<div class="b-hero-copy"><span>Treino de hoje</span><h2>${esc(chosen.name)}</h2><p>${duration(chosen)?labelPlan(chosen).split(' · ').at(-1)+' · '+chosen.phases.length+' fases':g.kind==='none'?'Sem meta':'Meta de '+goalText(g)}</p></div>
      <div class="b-buttons">${btn('start',icon('play')+' Iniciar pedal',chosen.id,'b-start')}${btn('choose','Escolher treino')}</div></section>
      ${panel('Esta semana',`<p class="b-count">${week.length} <span>de ${g.weekly} sessões</span></p>${bar(week.length,g.weekly)}`+grid(stat('Tempo ativo',clock(sum(week,r=>r.active)))+stat('Distância',week.some(r=>r.distance!=null)?distance(sum(week,r=>r.distance)):'—')),btn('goals','Metas'))}</div>
      <div class="b-buttons b-dashboard-actions">${btn('retro',icon('plus')+' Registrar sessão anterior')}${btn('schedule',icon('bell')+' Agendar treino',chosen.id)}</div>
      ${idle?hint('Já se passaram pelo menos '+b.profile.idle+' dias desde o último pedal.'):''}
      ${grid(panel('Último pedal',latest?row(latest):hint('Ao finalizar um pedal ou registrar uma sessão anterior, você verá o resumo aqui.'))+
      panel('Próximo treino',next?`<strong>${esc(next.plan.name)}</strong>${hint(date(next.at,true))}`:hint('Escolha um horário na agenda para receber um lembrete.')))}`;
  }
  function live(){
    const r=b.live;
    return `<section class="b-card b-live" data-ride-state="${r.since?'active':'paused'}"><div class="b-row"><h2>${esc(r.plan.name)}</h2>${btn('goals','Metas')}</div>
      <div class="b-time"><span>${r.since?'Tempo ativo':'Em pausa'}</span><strong id="b-clock"></strong></div>
      <div id="b-phase" aria-live="polite"></div><strong id="b-clock-phase"></strong><div id="b-goal"></div>
      <div class="b-controls">${btn('pause',r.since?'Pausar':'Retomar','','primary')}${btn('finish','Finalizar')}${btn('sample','Anotar console')}</div>
      ${btn('discard','Finalizar sem salvar',r.id,'b-discard')}
      <div class="b-metrics">${b.profile.fields.map(k=>stat(metrics[k],`<span id="live-${k}"></span>`)).join('')}</div>
      ${hint('Distância, velocidade, RPM, carga e kcal do console dependem das suas leituras. A média usa o tempo da última distância anotada.')}
      <div class="b-row"><span id="b-split"></span>${btn('awake',b.profile.awake?'Desativar tela ligada':'Manter tela ligada')}</div>
      <small id="b-wake"></small>${r.samples.length?hint(r.samples.length+' leitura(s) · Última em '+clock(r.samples.at(-1).at)):''}
      ${r.samples.length?btn('undo','Desfazer leitura'):''}</section>`;
  }
  function tick(){
    if(!b.live||!document.querySelector('#b-clock'))return;
    const r=liveSnapshot(),g=r.goal,phase=phaseAt(r.plan,r.active),v=goalValue(r,g);
    const put=(id,text)=>{const el=document.getElementById(id);if(el&&el.textContent!==text)el.textContent=text};
    put('b-clock',clock(r.active));
    const i=phase?.index??-1;
    if(i!==lastPhase){
      lastPhase=i;
      put('b-phase',phase?`${i+1}/${r.plan.phases.length} · ${phase.title} — ${phase.hint}`:r.plan.phases.length?'Fases concluídas. Finalize quando quiser.':'');
    }
    put('b-clock-phase',phase?clock(phase.remaining):'');
    const goal=document.getElementById('b-goal');
    const status=g.kind==='none'?'':`<div class="b-row"><span>${v>=g.value?'Meta atingida':'Meta'} · ${goalText(g)}</span><strong>${v==null?'Aguardando leitura':Math.floor(v/g.value*100)+'%'}</strong></div>${bar(v,g.value)}`;
    if(goal.dataset.status!==status){goal.innerHTML=status;goal.dataset.status=status}
    const last=r.samples.findLast(s=>s.distance!=null);
    const values={distance:distance(r.distance),speed:velocity(r.speed),rpm:fmt(r.rpm)+' RPM',load:fmt(r.load),kcal:(r.kcal!=null?fmt(r.kcal):r.estimate!=null?'≈ '+r.estimate:'—')+' kcal',average:velocity(last?average({...last,active:last.at}):null),total:clock(r.total),paused:clock(r.total-r.active)};
    for(const k of b.profile.fields)put('live-'+k,values[k]);
    const n=g.split==='time'?Math.floor(r.active/g.step):g.split==='distance'?Math.floor(((r.distance||0)+1e-8)/g.step):0;
    if(n>lastSplit&&r.since)toast('Parcial '+n+' concluída.');
    lastSplit=n;
    put('b-split',g.split==='off'?'Parciais desativadas':n+' parciais · a cada '+(g.split==='time'?clock(g.step):distance(g.step)));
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
    const filter=document.querySelector('#b-filter');
    if(filter)filter.onsubmit=e=>{
      e.preventDefault();
      const f=Object.fromEntries(new FormData(filter));
      if((f.from&&f.to&&f.from>f.to)||(f.min&&f.max&&+f.min>+f.max)){toast('Confira os limites dos filtros.');return}
      filters=f;render();
    };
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
    return `<section class="bike b-stack" data-bike><header class="page-heading b-page-heading"><h1>Bicicleta</h1>${error?'':btn('profile',icon('gear')+' Perfil e painel')}</header>
      ${error?hint(error):`<nav class="b-tabs" aria-label="Bicicleta">${Object.entries(tabs).map(([id,label])=>`<button type="button" data-action="bike-tab" data-id="${id}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav>
      ${b.live&&tab!=='ride'?btn('tab','Voltar ao pedal em andamento','ride','primary'):''}
      ${({ride:()=>b.live?live():overview(),agenda,history:()=>history()+stats()})[tab]()}`}
      ${backup()}</section>`;
  }
  function action(name,{id}){
    try{
      switch(name.slice(5)){
        case 'tab':tab=id;break;
        case 'profile':return profile();
        case 'goals':return goals();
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
        case 'sample':return reading();
        case 'undo':if(!confirm('Remover a última leitura do console?'))return;
          save(x=>{
            const r=x.live;r.samples.pop();
            for(const k of ['distance','load','rpm','kcal','speed'])r[k]=r.samples.findLast(s=>s[k]!=null)?.[k]??null;
          });break;
        case 'awake':save(x=>x.profile.awake=!x.profile.awake);break;
        case 'retro':return session();
        case 'schedule':return schedule(planBy(id));
        case 'cancel':if(!confirm('Remover este horário da agenda?'))return;save(x=>x.agenda=x.agenda.filter(a=>a.id!==id));break;
        case 'detail':return details(rideBy(id));
        case 'pick':compare=compare.includes(id)?compare.filter(x=>x!==id):[...compare.slice(-1),id];tab='history';if(compare.length===2){render();return comparison()}break;
        case 'compare':return comparison();
        case 'unpick':compare=[];break;
        case 'clear':filters={};break;
        case 'period':period=id;break;
        case 'day':filters={from:id,to:id};tab='history';break;
        case 'month':{const d=new Date(month+'-01T12:00');d.setMonth(d.getMonth()+Number(id));month=day(d).slice(0,7);break}
        case 'export':return download(raw??JSON.stringify(b),'Retomar-bicicleta-'+day()+'.json');
      }
      render();
    }catch(e){toast(e.message)}
  }
  return {page,bind,action,hasLive:()=>!!b.live&&!error,refresh:()=>{if(!document.querySelector('dialog[open]')&&!document.querySelector('.bike :focus')&&tab!=='history'&&!b.live)render()}};
}

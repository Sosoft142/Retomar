import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {initialState} from '../dist/src/domain.js';
import {defaults} from '../dist/src/planning.js';
import {pushSchedule} from '../dist/src/push.js';
import {createBikeUI} from '../dist/src/bike-ui.js';
import {BIKE_ITEM,BIKE_KEY,initialBike,elapsed,toggleRide,phaseAt,plans,duration,splits,goalValue,
  activeCalories,average,energyRate,sampleStats,records,streak,bikeAlerts,validateBike,readAlerts,rideTitles} from '../dist/src/bike.js';

const now=Date.parse('2026-12-11T12:00:00Z');
const ride={id:'abc',start:now,active:900,total:1100,plan:plans[0],goal:initialBike().goal,distance:4,notes:'privado',mood:'Bem',samples:[]};
test('pausas e recarga mantêm as frações de segundo e excluem o tempo parado',()=>{
  const stopped=toggleRide({bank:0,since:now},now+31560);
  assert.equal(elapsed(stopped,now+61000),31);
  const resumed=toggleRide(JSON.parse(JSON.stringify(stopped)),now+62000);
  assert.equal(elapsed(resumed,now+62500),32);
  assert.equal(average(ride),16);
  assert.equal(average({...ride,distance:null}),null);
});
test('intervalos e limites exatos das fases usam o tempo ativo',()=>{
  const p=plans.find(p=>p.id==='interval');
  assert.equal(phaseAt(p,299).remaining,1);
  assert.equal(phaseAt(p,300).index,1);
  assert.equal(phaseAt(p,330).index,2);
  assert.equal(phaseAt(p,duration(p)),null);
});
test('parciais usam as leituras reais inclusive ao cruzar vários marcos',()=>{
  assert.deepEqual(splits(ride).map(x=>x.at),[300,600,900]);
  const r={...ride,goal:{split:'distance',step:1},samples:[{distance:2.2,at:501},{at:550,rpm:70},{distance:3.1,at:750,rpm:90}]};
  assert.deepEqual(splits(r).map(x=>x.at),[501,501,750,900]);
  assert.deepEqual(sampleStats(r.samples,'rpm'),{avg:80,max:90});
  assert.deepEqual(sampleStats(r.samples,'speed'),{avg:null,max:null});
});
test('estimativa opcional, com perfil completo, preserva precedência do console',()=>{
  const profile={kg:62,age:35,cm:162,sex:'f'};
  const estimate=activeCalories(profile,5,1800);
  assert.ok(estimate>100&&estimate<200);
  assert.equal(activeCalories({...profile,sex:''},5,1800),null);
  assert.equal(activeCalories({...profile,age:60},5,1800),null);
  assert.equal(goalValue({kcal:0,estimate},{kind:'kcal'}),0);
  assert.equal(goalValue({estimate},{kind:'kcal'}),estimate);
});
test('recordes são cronológicos, sequências não duplicam dias e atravessam o ano',()=>{
  const rides=['2027-01-04','2027-01-03','2027-01-03','2027-01-02','2027-01-01','2026-12-31'].map((d,i)=>({start:+new Date(d+'T12:00'),distance:[4,8,5,4,4,3][i]}));
  assert.equal(streak(rides,'2027-01-05'),5);
  assert.equal(streak(rides,'2027-01-06'),0);
  assert.equal(streak(rides,'2027-01-05',true),2);
  assert.deepEqual(records(rides,x=>x.distance).map(x=>x.distance),[3,4,8]);
});
test('notificações da bicicleta respeitam horário silencioso e privacidade',()=>{
  const b=initialBike();b.profile.idle=3;b.rides.push(ride);
  b.agenda.push({at:Date.parse('2026-12-11T23:00Z'),id:'job',plan:plans[1],notify:true});
  const alerts=readAlerts({getItem:key=>key===BIKE_KEY?JSON.stringify(b):null});
  assert.equal(alerts.length,2);
  const entries=pushSchedule(initialState(),{...defaults(),timeZone:'UTC'},{private:true,quietEnabled:true},now,{},alerts);
  assert.equal(entries[0].at,Date.parse('2026-12-12T08:00Z'));
  assert.equal(entries[0].item,BIKE_ITEM);
  assert.doesNotMatch(JSON.stringify(entries),/pedala|privado|Iniciante|Bem/);
  b.live={};assert.equal(bikeAlerts(b).length,1);
});
test('backup rejeita durações incoerentes, leituras fora da sessão e ids repetidos',()=>{
  const b=initialBike();b.rides=[ride];validateBike(b);
  for(const rides of [[ride,ride],[{...ride,total:10}],[{...ride,samples:[{at:999}]}],[{...ride,samples:[{at:1,distance:5}]}]]){
    assert.throws(()=>validateBike({...b,rides}));
  }
});
test('UI preserva rascunho em falha de gravação e salva retroativo com pausas sem alterar o planejamento',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside');
  const closeModal=()=>{root.innerHTML='';return true};
  const openModal=(_,html)=>{root.innerHTML=html;return root};
  const render=()=>{document.querySelector('main').innerHTML=ui.page();ui.bind()};
  let fail=true;
  const ui=createBikeUI({storage:{getItem:k=>storage.getItem(k),setItem:(k,v)=>{if(fail)throw Error('quota');storage.setItem(k,v)}},
    openModal,closeModal,toast:()=>{},render,icon:()=>'',esc:x=>String(x??'')});
  try{
    render();ui.action('bike-retro',{});
    const f=root.querySelector('form');
    assert.equal(document.querySelector('.b-page-heading h1').textContent,'Bicicleta');
    const settings=document.querySelector('.b-page-heading [data-action=bike-profile]');assert.equal(settings.getAttribute('aria-label'),'Configurações da bicicleta');assert.equal(settings.textContent.trim(),'');assert.equal(document.querySelector('main #bike-import'),null);
    const actions=[...f.querySelectorAll('.b-form-actions > button')];
    assert.deepEqual(actions.map(b=>b.type),['button','submit']);
    assert.ok(actions[0].hasAttribute('data-cancel'));assert.ok(actions[1].classList.contains('primary'));
    f.elements.totalMinutes.value=25;f.elements.pausesMinutes.value=5;f.elements.distance.value=7;f.elements.kcal.value=125;
    const submit=()=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));
    submit();assert.equal(storage.length,0);assert.match(f.textContent,/espaço disponível/);
    fail=false;submit();assert.equal(storage.length,1);
    const [r]=JSON.parse(storage.getItem(BIKE_KEY)).rides;
    assert.equal(r.active,1200);assert.equal(r.total,1500);assert.equal(average(r),21);assert.equal(r.distance,7);assert.equal(r.kcal,125);
    assert.match(document.querySelector('main').textContent,/00:25:00/);
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});
test('finalizar sem salvar preserva o histórico, permite cancelar e devolve o treino à agenda',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.rides.push(ride);
  initial.agenda.push({id:'agendado',at:now,plan:plans[1],notify:true});
  storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY));
  const render=()=>{document.querySelector('main').innerHTML=ui.page()};
  const ui=createBikeUI({storage,render,icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  try{
    ui.action('bike-scheduled',{id:'agendado'});
    const current=data(),button=document.querySelector('[data-action="bike-discard"]');
    assert.equal(button.textContent,'Finalizar sem salvar');
    assert.equal(current.agenda.length,0);
    globalThis.confirm=()=>false;
    ui.action('bike-discard',button.dataset);assert.deepEqual(data(),current);
    globalThis.confirm=()=>true;
    ui.action('bike-discard',button.dataset);assert.deepEqual(data(),initial);
    ui.action('bike-start',{id:'free'});
    assert.equal(document.querySelector('.b-live').dataset.rideState,'active');
    assert.match(document.querySelector('.b-time').textContent,/Tempo ativo/);
    ui.action('bike-pause',{});
    assert.equal(document.querySelector('.b-live').dataset.rideState,'paused');
    assert.match(document.querySelector('.b-time').textContent,/Em pausa/);
    ui.action('bike-pause',{});
    assert.equal(document.querySelector('.b-live').dataset.rideState,'active');
    const live=data();live.live.bank=60000;live.live.samples=[{at:35,rpm:80}];
    storage.setItem(BIKE_KEY,JSON.stringify(live));w.dispatchEvent(new w.StorageEvent('storage',{key:BIKE_KEY}));
    ui.action('bike-finish',{});
    const discard=root.querySelector('.b-discard');
    assert.equal(discard.type,'button');
    root.querySelector('[name="notes"]').value='rascunho';
    globalThis.confirm=()=>false;discard.click();
    assert.equal(root.querySelector('[name="notes"]').value,'rascunho');
    assert.equal(data().live.samples.length,1);
    globalThis.confirm=()=>true;discard.click();
    assert.equal(root.innerHTML,'');assert.deepEqual(data(),initial);
  }finally{w.close();delete globalThis.document;delete globalThis.window;delete globalThis.confirm}
});

test('Bicicleta simplificada permite registro manual, métricas vazias e edição sem apagar histórico legado',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  const legacy={...ride,estimate:100,met:'5',speedMax:25,load:3,rpm:80,kcal:50,effort:6,samples:[{at:300,distance:1,rpm:80}]};
  initial.rides.push(legacy);initial.profile.kg=64;initial.profile.age=30;
  initial.agenda.push({id:'antigo',at:now,plan:plans[1],notify:true});
  storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY));
  const submit=f=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));
  try{
    document.querySelector('main').innerHTML=ui.page();
    assert.equal(document.querySelector('.b-tabs'),null);
    assert.equal(document.querySelector('.b-start-card [data-action="bike-retro"]').textContent.trim(),'Registrar sessão anterior');
    assert.equal(document.querySelectorAll('main [data-action="bike-retro"]').length,1);
    assert.ok(document.querySelector('.b-summary-stats'));
    assert.match(document.querySelector('.b-weekly-goal').textContent,/Meta semanal/);
    assert.match(document.querySelector('main').textContent,/Histórico de sessões/);
    assert.ok(!document.querySelector('[data-action="bike-schedule"]'));
    assert.ok(document.querySelector('[data-action="bike-cancel"][data-id="antigo"]'));
    assert.equal(storage.getItem(BIKE_KEY),JSON.stringify(initial));
    ui.action('bike-retro',{});let f=root.querySelector('form');
    assert.deepEqual([...f.querySelectorAll('input[required]')].map(el=>el.name),['start','end']);
    assert.equal(f.querySelector('details').open,false);
    assert.equal(f.elements.namedItem('met'),null);
    f.elements.totalMinutes.value=15;f.elements.distance.value=0;f.elements.kcal.value=0;submit(f);
    let recorded=data().rides[0];assert.equal(recorded.active,900);assert.equal(recorded.distance,0);assert.equal(recorded.kcal,0);
    ui.action('bike-retro',{});f=root.querySelector('form');f.elements.totalMinutes.value=12;submit(f);
    assert.equal(data().rides[0].distance,null);assert.equal(data().rides[0].kcal,null);
    ui.action('bike-detail',{id:'abc'});root.querySelector('[data-edit]').click();
    f=root.querySelector('form');f.elements.distance.value=6;f.elements.kcal.value=120;submit(f);
    const updated=data().rides.find(r=>r.id==='abc');assert.deepEqual(updated,{...legacy,distance:6,kcal:120});
    ui.action('bike-profile',{});f=root.querySelector('form');assert.equal(f.elements.namedItem('kg'),null);
    assert.match(f.querySelector('.b-backup').textContent,/histórico das sessões é sincronizado/);
    assert.ok(f.querySelector('#bike-import').onchange);assert.ok(f.querySelector('[data-action="bike-export"]').onclick);
    f.elements.target.value=25;f.elements.weekly.value=4;submit(f);
    assert.equal(data().profile.kg,64);assert.equal(data().profile.age,30);assert.equal(data().goal.value,1500);
    assert.deepEqual(data().agenda,initial.agenda);
    assert.equal(data().goal.split,'off');
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});
test('pedal cronometrado salva distância e calorias com tempo ativo automático',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.live={id:'ativo',start:Date.now()-1200000,since:null,bank:900000,plan:plans[0],goal:initial.goal,samples:[],met:''};
  storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  try{
    document.querySelector('main').innerHTML=ui.page();
    assert.ok(!document.querySelector('[data-action="bike-sample"]'));
    assert.ok(!document.querySelector('[data-action="bike-goals"]'));
    ui.action('bike-finish',{});const f=root.querySelector('form');
    assert.equal(f.elements.totalMinutes.value,'20');
    f.elements.distance.value=4.5;f.elements.kcal.value=90;
    f.dispatchEvent(new w.Event('submit',{cancelable:true}));
    const b=JSON.parse(storage.getItem(BIKE_KEY));assert.equal(b.live,null);assert.equal(b.rides.length,1);
    assert.equal(b.rides[0].active,900);assert.equal(b.rides[0].distance,4.5);assert.equal(b.rides[0].kcal,90);assert.equal(b.rides[0].estimate,null);
    assert.match(document.querySelector('main').textContent,/90 kcal/);
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});

test('somente pedal livre inicia novos registros, sem apagar planos nem treinos anteriores',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.plans.push({id:'personalizado',name:'Antigo treino',phases:[{sec:60,title:'Fase',hint:'Fase anterior'}]});
  initial.rides.push({...ride,plan:plans[1]});
  initial.agenda.push({id:'antigo',at:now,plan:plans[1],notify:true});
  storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY));
  try{
    document.querySelector('main').innerHTML=ui.page();
    assert.equal(document.querySelector('.b-start-card h2').textContent,'Nova sessão');
    assert.equal(document.querySelector('.b-land'),null);
    assert.equal(document.querySelector('[data-action="bike-choose"]'),null);
    assert.equal(storage.getItem(BIKE_KEY),JSON.stringify(initial));
    ui.action('bike-retro',{});const f=root.querySelector('form');
    assert.equal(f.elements.namedItem('plan'),null);
    f.elements.totalMinutes.value=20;f.dispatchEvent(new w.Event('submit',{cancelable:true}));
    assert.equal(data().rides[0].plan.id,'free');
    ui.action('bike-detail',{id:'abc'});root.querySelector('[data-edit]').click();
    const edit=root.querySelector('form');assert.equal(edit.elements.namedItem('plan'),null);
    edit.elements.distance.value=5;edit.dispatchEvent(new w.Event('submit',{cancelable:true}));
    assert.deepEqual(data().rides.find(r=>r.id==='abc'),{...initial.rides[0],distance:5,kcal:null});
    ui.action('bike-scheduled',{id:'antigo'});
    assert.equal(data().live.plan.id,'free');assert.equal(data().live.appointment.plan.id,plans[1].id);
    globalThis.confirm=()=>true;ui.action('bike-discard',{id:data().live.id});
    assert.deepEqual(data().agenda,initial.agenda);
    ui.action('bike-start',{id:'personalizado'});
    assert.equal(data().live.plan.id,'free');
    assert.deepEqual(data().plans,initial.plans);
  }finally{w.close();delete globalThis.document;delete globalThis.window;delete globalThis.confirm}
});

test('meta por tempo, distância, calorias ou sem meta, preservando cada sessão',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.profile.km='mi';initial.rides.push(ride);storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY));
  const submit=f=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));
  const change=(f,k,v)=>{f.elements[k].value=v;f.elements[k].dispatchEvent(new w.Event('change',{bubbles:true}))};
  const openGoal=()=>{ui.action('bike-goal',{});return root.querySelector('form')};
  const result=f=>f.querySelector('[data-goal-result]').textContent;
  try{
    document.querySelector('main').innerHTML=ui.page();
    assert.match(document.querySelector('.b-start-goal').textContent,/20 min/);
    let f=openGoal();
    assert.deepEqual([...f.elements.kind.options].map(o=>o.value),['time','distance','kcal','none']);
    change(f,'kind','distance');
    assert.equal(f.elements.target.value,'');assert.match(f.querySelector('label[for="b-target"]').textContent,/km/);
    submit(f);assert.equal(data().goal.kind,'time'); // sem valor, não salva
    f.elements.target.value=4.5;submit(f);
    assert.equal(data().goal.kind,'distance');assert.equal(data().goal.value,4.5);
    assert.match(document.querySelector('.b-start-goal').textContent,/4,5 km/);
    ui.action('bike-profile',{});f=root.querySelector('form');
    assert.equal(f.elements.namedItem('km'),null);
    assert.match(f.querySelector('label[for="b-target"]').textContent,/km/);
    assert.equal(f.elements.showWeek.checked,true);
    f.elements.showWeek.checked=false;submit(f);
    assert.equal(data().profile.km,'km');assert.equal(data().profile.showWeek,false);
    assert.equal(document.querySelector('.b-week-tag'),null);
    ui.action('bike-profile',{});f=root.querySelector('form');
    f.elements.showWeek.checked=true;f.elements.showWeek.dispatchEvent(new w.Event('change'));
    change(f,'weekStyle','year');submit(f);
    assert.match(document.querySelector('.b-week-tag').textContent,/\d{4}-S\d{2}/);
    assert.equal(data().goal.value,4.5);
    ui.action('bike-start',{});assert.equal(data().live.goal.kind,'distance');assert.equal(data().live.goal.value,4.5);
    let current=data();current.live.since=null;current.live.bank=600000;current.live.start=Date.now()-600000;
    storage.setItem(BIKE_KEY,JSON.stringify(current));w.dispatchEvent(new w.StorageEvent('storage',{key:BIKE_KEY}));
    ui.action('bike-finish',{});f=root.querySelector('form');assert.match(result(f),/não informado/);
    f.elements.distance.value=3;f.dispatchEvent(new w.Event('input',{bubbles:true}));assert.match(result(f),/não atingida/);
    f.elements.distance.value=5;f.dispatchEvent(new w.Event('input',{bubbles:true}));assert.match(result(f),/ · atingida/);
    submit(f);assert.equal(data().rides[0].goal.kind,'distance');assert.equal(data().rides[0].distance,5);
    f=openGoal();change(f,'kind','kcal');
    assert.match(f.querySelector('label[for="b-target"]').textContent,/kcal/);
    f.elements.target.value=50;submit(f);assert.equal(data().goal.kind,'kcal');assert.equal(data().goal.value,50);
    ui.action('bike-retro',{});f=root.querySelector('form');
    f.elements.totalMinutes.value=10;assert.match(result(f),/não informado/);
    f.elements.kcal.value=50;f.dispatchEvent(new w.Event('input',{bubbles:true}));assert.match(result(f),/ · atingida/);
    submit(f);assert.equal(data().rides[0].goal.kind,'kcal');assert.equal(data().rides[1].goal.kind,'distance');
    f=openGoal();change(f,'kind','none');
    assert.equal(f.elements.target.disabled,true);assert.equal(f.elements.target.closest('.field').hidden,true);
    submit(f);assert.equal(data().goal.kind,'none');assert.match(document.querySelector('.b-start-goal').textContent,/Sem meta/);
    f=openGoal();change(f,'kind','time');f.elements.target.value=12.5;submit(f);
    assert.equal(data().goal.value,750);assert.equal(data().goal.kind,'time');
    assert.deepEqual(data().rides.find(r=>r.id==='abc').goal,initial.goal);
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});

test('títulos usam data local, turno e ordem cronológica estável, sem alterar registros',()=>{
  const make=(id,time)=>({...ride,id,start:+new Date(time)});
  const rides=[
    make('late','2026-12-22T23:59:00'),make('tie-b','2026-12-22T18:00:00'),
    make('tie-a','2026-12-22T18:00:00'),make('dawn','2026-12-22T05:59:00'),
    make('morning','2026-12-22T06:00:00'),make('afternoon','2026-12-22T12:00:00'),
    make('tomorrow','2026-12-23T18:00:00'),make('year','2027-12-22T18:00:00')
  ];
  const before=structuredClone(rides),titles=rideTitles(rides);
  assert.equal(titles.get('dawn'),'22/12 · Terça-feira · Madrugada');
  assert.equal(titles.get('morning'),'22/12 · Terça-feira · Manhã');
  assert.equal(titles.get('afternoon'),'22/12 · Terça-feira · Tarde');
  assert.equal(titles.get('tie-a'),'22/12 · Terça-feira · Noite');
  assert.equal(titles.get('tie-b'),'22/12 · Terça-feira · Noite (2)');
  assert.equal(titles.get('late'),'22/12 · Terça-feira · Noite (3)');
  assert.equal(titles.get('tomorrow'),'23/12 · Quarta-feira · Noite');
  assert.equal(titles.get('year'),'22/12 · Quarta-feira · Noite');
  assert.deepEqual(rideTitles([...rides].reverse()),titles);
  assert.deepEqual(rides,before);
});
test('histórico e detalhes mostram títulos de sessões antigas sem migrar nem regravar dados',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.rides=[
    {...ride,id:'b',start:+new Date('2026-12-21T21:00:00'),plan:{...plans[0],name:'Pedal livre'},kcal:100},
    {...ride,id:'a',start:+new Date('2026-12-21T18:00:00'),plan:plans[1]}
  ];
  const raw=JSON.stringify(initial);storage.setItem(BIKE_KEY,raw);
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  try{
    ui.action('bike-period',{id:'all'});
    const rows=[...document.querySelectorAll('.b-link')];
    assert.deepEqual(rows.map(r=>r.querySelector('strong').textContent),['21/12 · Segunda-feira · Noite (2)','21/12 · Segunda-feira · Noite']);
    assert.deepEqual([...rows[0].querySelectorAll('.b-blob-label')].map(x=>x.textContent),['Horário','Duração','Distância','Calorias','Meta']);assert.match(rows[0].querySelector('.b-blob-time').textContent,/21:00 – 21:18/);assert.match(rows[0].querySelector('.b-blob-duration').textContent,/00:18:20/);assert.match(rows[0].querySelector('.b-blob-goal').className,/is-missed/);
    ui.action('bike-detail',{id:'b'});
    assert.equal(root.querySelector('h2').textContent,'21/12 · Segunda-feira · Noite (2)');
    assert.equal(storage.getItem(BIKE_KEY),raw);
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});

test('vírgula decimal e metas individuais em sessão nova, pedal ativo e histórico',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.rides.push(ride);storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY));
  const change=(f,k,v)=>{f.elements[k].value=v;f.elements[k].dispatchEvent(new w.Event('change',{bubbles:true}))};
  const submit=f=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));
  const form=()=>root.querySelector('form');
  try{
    document.querySelector('main').innerHTML=ui.page();
    ui.action('bike-session-goal',{});let f=form();
    assert.equal(f.elements.goalMode.value,'default');
    change(f,'goalMode','custom');change(f,'kind','distance');f.elements.target.value='4,5';submit(f);
    assert.deepEqual(data().goal,initial.goal);
    assert.match(document.querySelector('.b-start-goal').textContent,/4,5 km/);
    ui.action('bike-start',{});assert.equal(data().live.goal.value,4.5);
    ui.action('bike-live-goal',{});f=form();change(f,'goalMode','custom');change(f,'kind','kcal');f.elements.target.value='90,5';submit(f);
    assert.equal(data().live.goal.value,90.5);assert.deepEqual(data().goal,initial.goal);
    let b=data();b.live.since=null;b.live.bank=900000;b.live.start=Date.now()-900000;storage.setItem(BIKE_KEY,JSON.stringify(b));w.dispatchEvent(new w.StorageEvent('storage',{key:BIKE_KEY}));
    ui.action('bike-finish',{});f=form();assert.equal(f.elements.goalMode.value,'keep');f.elements.distance.value='5.25';f.elements.distance.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(f.elements.distance.value,'5,25');
    f.elements.kcal.value='91,25';submit(f);const id=data().rides[0].id;assert.equal(data().rides[0].distance,5.25);assert.equal(data().rides[0].kcal,91.25);assert.equal(data().rides[0].goal.value,90.5);
    ui.action('bike-detail',{id});root.querySelector('[data-edit]').click();f=form();assert.equal(f.elements.distance.value,'5,25');assert.equal(f.elements.kcal.value,'91,25');
    change(f,'goalMode','default');submit(f);assert.equal(data().rides[0].goal.value,initial.goal.value);
    ui.action('bike-retro',{});f=form();f.elements.totalMinutes.value='12';f.elements.totalSeconds.value='30';f.elements.distance.value='2,3,4';submit(f);assert.equal(data().rides.length,2);
    f.elements.distance.value='2,3';f.elements.kcal.value='-1';submit(f);assert.equal(data().rides.length,2);
    f.elements.kcal.value='0,5';change(f,'goalMode','custom');change(f,'kind','none');submit(f);
    assert.equal(data().rides[0].active,750);assert.equal(data().rides[0].distance,2.3);assert.equal(data().rides[0].goal.kind,'none');assert.deepEqual(data().goal,initial.goal);
    assert.match(document.querySelector('.b-start-card').textContent,/Usando a meta padrão/);
  }finally{w.close();delete globalThis.document;delete globalThis.window}
});

test('fim e duração calculam início, preservam segundos e apresentam cinco indicadores sem migrar registros',()=>{
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  const old={...ride,start:+new Date('2026-12-10T18:15:37'),total:1100,kcal:null};initial.rides.push(old);storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const ui=createBikeUI({storage,render:()=>{document.querySelector('main').innerHTML=ui.page()},icon:()=>'',esc:x=>String(x??''),toast:()=>{},closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const data=()=>JSON.parse(storage.getItem(BIKE_KEY)),form=()=>root.querySelector('form');
  const change=(f,k,v)=>{f.elements[k].value=v;f.elements[k].dispatchEvent(new w.Event('input',{bubbles:true}));f.elements[k].dispatchEvent(new w.Event('change',{bubbles:true}))};
  const submit=f=>f.dispatchEvent(new w.Event('submit',{cancelable:true}));
  try{
    ui.action('bike-retro',{});let f=form();change(f,'end','2026-12-11T00:10');change(f,'totalMinutes','25');change(f,'totalSeconds','30');
    assert.equal(f.elements.start.value,'2026-12-10T23:44:30'.slice(0,16));
    change(f,'start','2026-12-10T23:50');assert.equal(f.elements.end.value,'2026-12-11T00:15');
    change(f,'end','2026-12-11T00:20');assert.equal(f.elements.start.value,'2026-12-10T23:54');
    change(f,'pausesMinutes','5');change(f,'pausesSeconds','30');change(f,'distance','5,25');change(f,'kcal','90,5');submit(f);
    const r=data().rides[0];assert.equal(r.start,+new Date('2026-12-10T23:54:30'));assert.equal(r.total,1530);assert.equal(r.active,1200);
    const row=document.querySelector('.b-link[data-id="'+r.id+'"]');
    assert.equal(row.querySelectorAll('.b-session-blob').length,5);assert.match(row.querySelector('.b-blob-time').textContent,/23:54 – 00:20/);
    assert.match(row.querySelector('.b-blob-duration').textContent,/00:25:30/);assert.match(row.querySelector('.b-blob-goal').className,/is-reached/);
    assert.match(row.textContent,/5,25 km/);assert.match(row.textContent,/90,5 kcal/);
    ui.action('bike-detail',{id:'abc'});root.querySelector('[data-edit]').click();f=form();submit(f);
    assert.deepEqual(data().rides.find(r=>r.id==='abc'),old);
    ui.action('bike-retro',{});f=form();change(f,'totalMinutes','10');change(f,'pausesMinutes','11');submit(f);
    assert.equal(data().rides.length,2);assert.match(f.querySelector('.formerror').textContent,/pausas/);
    ui.action('bike-retro',{});f=form();
    for(const key of ['totalHours','totalMinutes','totalSeconds','pausesHours','pausesMinutes','pausesSeconds']){
      const el=f.elements[key];assert.equal(el.type,'text');assert.equal(el.getAttribute('inputmode'),'numeric');
    }
    change(f,'end','2026-12-11T10:00');change(f,'totalHours','1');change(f,'totalMinutes','2');change(f,'totalSeconds','37');
    change(f,'pausesMinutes','1');change(f,'pausesSeconds','12');change(f,'distance','12,5');change(f,'kcal','120');
    assert.match(f.querySelector('[data-intensity-preview]').textContent,/kcal\/min/);
    change(f,'totalSeconds','60');submit(f);assert.equal(data().rides.length,2);
    change(f,'totalSeconds','37');submit(f);assert.equal(data().rides.length,3);
    const exact=data().rides[0];assert.equal(exact.total,3757);assert.equal(exact.active,3685);assert.equal(exact.start,+new Date('2026-12-11T08:57:23'));
    ui.action('bike-detail',{id:exact.id});assert.match(root.textContent,/Calorias por minuto/);
    root.querySelector('[data-edit]').click();f=form();
    assert.deepEqual(['Hours','Minutes','Seconds'].map(k=>f.elements['total'+k].value),['1','2','37']);submit(f);
    assert.deepEqual(data().rides.find(x=>x.id===exact.id),exact);
    ui.action('bike-retro',{});f=form();change(f,'end','2026-12-11T10:00');change(f,'totalSeconds','1');submit(f);assert.equal(data().rides[0].total,1);

  }finally{w.close();delete globalThis.document;delete globalThis.window}
});

test('taxa de calorias por tempo ativo usa apenas valores do console',()=>{
  assert.equal(energyRate({active:1200,total:1500,kcal:110}),5.5);
  assert.equal(energyRate({active:1800,kcal:120}),4);
  assert.equal(energyRate({active:900,kcal:0}),0);
  for(const r of [{active:0,kcal:10},{active:1200,kcal:null,estimate:90},{active:1200,kcal:-1},{active:NaN,kcal:100}])assert.equal(energyRate(r),null);
});

test('Bicicleta exibe domingo S53, reinicia a meta e agrupa histórico e evolução corretamente',t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-27T16:00:00')});
  const w=new JSDOM('<main></main><aside></aside>',{url:'https://example.org/'}).window;
  globalThis.window=w;globalThis.document=w.document;
  const storage=w.localStorage,root=document.querySelector('aside'),initial=initialBike();
  initial.rides=[
    {...ride,id:'sat',start:+new Date('2026-12-26T20:00:00'),effort:5},
    {...ride,id:'sun',start:+new Date('2026-12-27T15:00:00'),effort:5},
    {...ride,id:'prevSun',start:+new Date('2026-12-20T10:00:00'),effort:5}
  ];
  initial.profile.trend='count';
  storage.setItem(BIKE_KEY,JSON.stringify(initial));
  const render=()=>{document.querySelector('main').innerHTML=ui.page()};
  const ui=createBikeUI({storage,render,icon:()=>'',esc:x=>String(x??''),toast:()=>{},
    closeModal:()=>{root.innerHTML=''},openModal:(_,html)=>{root.innerHTML=html;return root}});
  const tag=el=>el.querySelector('.b-week-tag [aria-hidden]').textContent;
  try{
    render();
    assert.equal(tag(document.querySelector('.b-weekly-goal')),'S53');
    assert.match(document.querySelector('.b-weekly-goal').textContent,/1 de 3 sessões/);
    assert.deepEqual([...document.querySelectorAll('.b-session-row button')].map(el=>el.dataset.id),['sun']);
    const groups=[...document.querySelectorAll('.b-week-trend progress')];
    assert.deepEqual(groups.map(el=>el.value),[0,0,2,1]);
    ui.action('bike-period',{id:'all'});
    const labels=Object.fromEntries([...document.querySelectorAll('.b-session-row button')].map(el=>[el.dataset.id,tag(el)]));
    assert.deepEqual(labels,{sun:'S53',sat:'S52',prevSun:'S52'});
    ui.action('bike-detail',{id:'sun'});
    assert.equal(tag(root),'S53');
    assert.equal(storage.getItem(BIKE_KEY),JSON.stringify(initial));
  }finally{w.close();delete globalThis.document;delete globalThis.window;t.mock.timers.reset()}
});

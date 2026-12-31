import {clock} from './bike.js';
import {compareRide,measures,personalBests,regularity,targetProgress} from './bike-training.js';

export function bikeInsights({fmt,date,btn,hint,bar,esc}){
  let primary='igp',secondary='';
  const line=(k,v)=>`<div class="ig-line"><span>${k}</span><strong>${v}</strong></div>`;
  const group=(title,body)=>`<details class="b-optional"><summary>${title}</summary>${body}</details>`;
  function goals(b,today){
    const weeks=regularity(b.rides,today),active=weeks.filter(w=>w.n).length;
    let html=`<div class="bt-consistency"><span>Regularidade</span><strong>${active} de 4 semanas ativas</strong>
      <span class="bt-dots" aria-hidden="true">${weeks.map(w=>`<i class="${w.n?'on':''}"></i>`).join('')}</span></div>`;
    const targets=[['Mês',b.profile.monthTarget,false],['Ano',b.profile.yearTarget,true]].filter(x=>x[1]);
    const progress=targets.map(([label,target,year])=>{
      const {value,goal,missing,kind}=targetProgress(b.rides,today,target,year);
      const unit={count:'sessões',distance:'km',time:'min',igp:'pts'}[kind];
      return '<div class="bt-target">'+line(label+' atual',fmt(value,2)+' / '+fmt(goal,2)+' '+unit)+bar(value,goal)+
        (missing?hint(missing===1?'1 sessão sem este dado.':missing+' sessões sem este dado.'):'')+'</div>';
    }).join('');
    return html+hint('Últimas 4 semanas completas, da mais antiga à mais recente.')+
      (progress?'<div class="bt-targets">'+progress+'</div>':'');
  }
  function records(rides){
    const rows=personalBests(rides);
    if(!rows.length)return '';
    return group('Recordes pessoais',hint('Todo o histórico. Para velocidade, entram pedais com pelo menos 20 minutos ativos.')+
      '<div class="bt-best">'+rows.map(({label,score,unit,ride})=>
        btn('detail',`<span>${label}<small>${date(ride.start)}</small></span><strong>${unit==='min'?clock(ride.active):fmt(score,2)+' '+unit}</strong>`,ride.id,'bt-record')).join('')+'</div>');
  }
  const criteria='Mesma escala, nível e variação de resistência. Até 5% de diferença no tempo ativo e na velocidade média, nos 90 dias anteriores.';
  const units=(v,m)=>v==null?'—':fmt(v)+(m.unit.startsWith('/')?'':' ')+m.unit;
  function comparison(r,rides,fallback='',detail=false){
    if(!r)return '';
    const {stats,base,trend,similar,paired}=compareRide(r,rides);
    const hr=stats.pulse;
    let text=fallback||'';
    if(r.heart?.mean!=null&&hr.now==null)text='Leitura parcial. A média ficou fora da comparação porque o monitor cobriu menos de 80% do tempo ativo.';
    else if(hr.now!=null&&(!r.resistanceLevel||!r.distance))text='Inclua distância e resistência para comparar os batimentos.';
    else if(trend){
      const {before,after,prior,nowEffort,oldEffort}=trend;
      text=`FC média típica de ${fmt(before)} para ${fmt(after)} bpm. Últimos 3 pedais comparados aos ${prior} anteriores.`;
      if(trend.easier)text+=' Com esforço igual ou menor, isso pode indicar melhora no condicionamento.';
      else if(nowEffort!=null&&oldEffort!=null&&nowEffort>oldEffort)text+=' Você relatou mais esforço nos pedais recentes.';
    }else if(hr.now!=null&&paired){
      const delta=hr.now-hr.usual;
      text=delta===0?'Sua FC média se manteve igual à referência.':`Sua FC média ficou ${fmt(Math.abs(delta))} bpm ${delta<0?'abaixo':'acima'} da referência.`;
      text+=' Uma sessão isolada não define uma tendência.';
    }else if(hr.now!=null)text='Ainda não há outro pedal parecido com FC média. Continue registrando os batimentos.';
    if(!text&&!similar&&detail)return '';
    if(!text)text=similar?'Confira os valores deste pedal e dos anteriores.':'Registre distância, esforço e resistência para comparar pedais parecidos.';
    const title=detail?'Comparação automática':'Condicionamento';
    const rows=['pulse','effort','speed','load','igp'].filter(k=>stats[k].now!=null&&stats[k].n).map(k=>{
      const m=measures[k],s=stats[k];
      return `<tr><th scope="row">${m.label}</th><td>${units(s.now,m)}</td><td>${units(s.usual,m)}</td></tr>`;
    }).join('');
    const table=rows?`<table class="bt-compare"><thead><tr><th>Medida</th><th>Pedal</th><th>Referência</th></tr></thead><tbody>${rows}</tbody></table>`+
      hint('Referência pela mediana de '+base.length+(base.length===1?' pedal anterior semelhante.':' pedais anteriores semelhantes.')+' Valores ausentes ficam fora de cada cálculo.'):'';
    const links=!detail&&base.length?'<div class="bt-links">'+[r,...base].map((x,i)=>btn('detail',(i?'':'Atual · ')+date(x.start),x.id,'secondary')).join('')+'</div>':'';
    return `<div class="ig-note bt-analysis"><strong>${title}</strong><small>${date(r.start)}</small><p>${text}</p>`+
      group('Como foi a comparação',table+hint(criteria)+
      (hr.now!=null?hint('Tendência com ao menos 6 pedais com FC média. A posição do botão é uma referência aproximada. Calor e hidratação podem alterar os batimentos.'):'')+links)+'</div>';
  }
  function graph(xs){
    const keys=[primary,...(secondary&&secondary!==primary?[secondary]:[])];
    const rides=xs.filter(r=>keys.some(k=>measures[k].read(r)!=null)).reverse();
    if(!rides.length)return hint(primary==='igp'&&!secondary?'Informe distância e esforço para ver o gráfico.':'Não há dados dessas medidas no período.');
    const rows=keys.map((k,i)=>{
      const m=measures[k],max=m.scale||rides.reduce((v,r)=>Math.max(v,m.read(r)||0),k==='igp'?100:1);
      return `<div class="bt-series"><b>${m.label} · ${m.unit}</b><div class="ig-bars ${i?'bt-alt':''} ${k==='igp'?'':'bt-free'}" style="--base:${10000/max}%">`+rides.map(r=>{
        const v=m.read(r),label=date(r.start,true)+' · '+m.label+' · '+units(v,m);
        return `<button type="button" data-action="bike-detail" data-id="${r.id}" title="${esc(label)}" aria-label="${esc(label)}"><span>${fmt(v)}</span><i style="height:${100*(v||0)/max}%"></i><small>${date(r.start).slice(0,5)}</small></button>`;
      }).join('')+'</div></div>';
    }).join('');
    return `<div class="ig-scroll bt-scroll" tabindex="0" aria-label="Medidas por sessão"><div class="bt-track">${rows}</div></div>`+
      hint((keys.includes('igp')?'Linha tracejada em 100 pts. ':'')+(keys.length===2?'As colunas alinham as mesmas sessões em escalas próprias. Traço indica dado ausente. ':'')+'Toque na barra para abrir o pedal.')+
      (keys.includes('load')&&new Set(rides.filter(r=>r.resistanceLevel).map(r=>r.resistanceProfileId)).size>1?hint('Há escalas diferentes de resistência neste período.'):'');
  }
  function chart(xs){
    const opts=(v,none)=> (none?'<option value="">Sem comparação</option>':'')+Object.entries(measures).map(([k,m])=>`<option value="${k}" ${k===v?'selected':''}>${m.label}</option>`).join('');
    return `<div class="bt-chart"><div class="b-grid"><label>Gráfico<select data-bt-axis>${opts(primary,false)}</select></label><label>Comparar com<select data-bt-pair>${opts(secondary,true)}</select></label></div><div data-bt-graph>${graph(xs)}</div></div>`;
  }
  function bind(getRides){
    const host=document.querySelector('.bt-chart');
    if(!host)return;
    const a=host.querySelector('[data-bt-axis]'),b=host.querySelector('[data-bt-pair]');
    const sync=()=>{
      primary=a.value;if(b.value===primary)b.value='';
      secondary=b.value;
      for(const o of b.options)o.disabled=o.value===primary;
    };
    const latest=()=>{const el=host.querySelector('.bt-scroll');if(el)el.scrollLeft=el.scrollWidth};
    sync();latest();
    host.onchange=()=>{sync();host.querySelector('[data-bt-graph]').innerHTML=graph(getRides());latest()};
  }
  function pulseTrace(h){
    if(!h?.seconds)return '';
    const max=Math.max(...h.series.filter(Number.isFinite),1);
    return group('Batimentos durante o pedal',`<div class="bt-trace" aria-label="FC média a cada ${h.stride} min">${h.series.map((v,i)=>`<i title="${i*h.stride} min · ${v?v+' bpm':'Sem leitura'}" style="height:${100*(v||0)/max}%"></i>`).join('')}</div>`+
      hint('Médias a cada '+h.stride+' min de tempo ativo. Lacunas indicam intervalos sem leitura. Tempo com dados · '+clock(h.seconds)+'.'));
  }
  return {goals,records,comparison,chart,bind,pulseTrace};
}

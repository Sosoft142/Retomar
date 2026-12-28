// Render only the selected pattern. Color, opacity and texture are independent.
import {UI_KEY} from './repository.js';
const names=['Original','Íris','Seda','Aurora','Névoa','Orbital','Maré','Aquarela'],pal=[["original","Originais","6fd7c5 a4afed f0cfbd"],["warm","Quentes","ffaa7a f4c56b ef759a"],["ocean","Oceano","55b3ee 50d9db 81a7ff"],["ice","Gelo","93c5ed c3cfdb a6b6d2"],["mint","Menta","5adcac 7ad8d4 b9e79a"],["grove","Bosque","69b788 bbd56d 8dcab1"],["lavender","Lavanda","ba97fa 8fafff d4acf8"],["berry","Amora","ac79dc eb709b c58eea"],["sunset","Pôr do sol","ff876e ac85fd ffbb65"],["aurora","Aurora","46e4aa a884ff 67cfef"],["slate","Neblina","acb7c4 9fabb9 c4cbd1"]];
pal.unshift(['pearl','Nácar','50cde4 7988e0 ffac9b'],['uv','Ultravioleta','6944ff 300988 d65aff'],['coral','Coral','fa236b ff8b47 89f6f0']);
pal.unshift(['flare','Eclipse solar','00dec9 ff3510 ffb443'],['acid','Ácido','caff00 7700ff f50091'],['plasma','Plasma','00dfff ff4d00 f613e2']);
const custom=[
'010105 040718 062e78 0088ae 00d8c0 88e3c6 ffe6ac ff9c37 ff3713 fa1811 ff4a12 ffb345 ffeac5 08c5b1 04081a',
'09021a 210952 6400ff b913fa ff1287 ff5b31 eaff21 9af500 008f66 002436 060c24 32006b 9f13ff d8ff00 07152a',
'020215 10118b 006fff 00efff baffef 4e54ff 67009e f400cb ff2462 ff7200 ffd18c ff4400 d00069 270454 03021c',
'305ea4 599edf 6dd8e7 b4eee6 fff2d7 f6cccb c5c7e9 8daade 76d5de e0fcf3 fff2d9 f9cfdb d2c4ec 7ca8df 4179b7',
'090525 100b46 2a1599 7540f2 e4c2ff 9951e5 381280 0a052c 0b0833 2e23ac 9568fc bb66eb 6120c2 241062 090525',
'652162 bd225e ff4182 ff95aa fff4d9 93e5ee 95aacd fa8fb4 fa1874 e52369 ff8a64 ffe095 fd898a e84087 932569'];

import {paint} from './paint.js';
export {paint};
const {sqrt,PI}=Math;
const root=document.documentElement;
function rgb(h){return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
// Static grain is drawn once at display resolution, independently of the moving color layer.
function makeNoise(){
 const c=document.createElement('canvas');c.width=c.height=384;
 const ctx=c.getContext('2d');if(!ctx)return;const im=ctx.createImageData(384,384);
 let seed=1745;
 for(let i=0;i<im.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  im.data[i]=im.data[i+1]=im.data[i+2]=seed>>>24;im.data[i+3]=255;
 }
 ctx.putImageData(im,0,0);root.style.setProperty('--noise','url("'+c.toDataURL()+'")');
}


function gradient(base,idx){
let colors,lut,strength=1;
let [a,b,c]=base.map(rgb),light=x=>x.map(v=>v*.36+161),dark=x=>x.map(v=>v*.54+11);
colors=idx<6?custom[idx].split(' ').map(rgb):[dark(b),b,a,light(a),light(c),c,b,dark(a),a,light(a),light(b),c,light(c),b,dark(b)];
let stops=[0,.09,.18,.247,.288,.327,.413,.51,.61,.681,.701,.762,.86,.94,1];
lut=new Uint8ClampedArray(4096*3);
for(let i=0,j=0;i<4096;i++){let u=i/4095;while(stops[j+1]<u)j++;let f=(u-stops[j])/(stops[j+1]-stops[j]);f=f*(.45+.55*f*(3-2*f));for(let k=0;k<3;k++){let v=colors[j][k]*(1-f)+colors[j+1][k]*f;lut[3*i+k]=[237,243,246][k]*(1-strength)+v*strength}}
return lut;
}
const key=UI_KEY+':dynamic-background-v1';
const controls=[
 ['speed','Velocidade',10,300,5,'Ajusta o ritmo da animação sem trocar as cores.'],
 ['power','Opacidade',0,100,1,'Mistura as cores com o fundo claro da página.'],
 ['grain','Granulado',0,100,1,'Acrescenta uma textura fina e estática.'],
 ['diff','Difusão',0,100,1,'Suaviza os contornos entre as cores.']
];
const unit=(k,v)=>k==='speed'?(v/100).toLocaleString('pt-BR')+'×':v+'%';
export function createBackground(storage,notice,onChanged=()=>{}){
 const host=document.querySelector('.ambient-background');
 let saved={},state,ctx,canvas,lut,frame=0,phase=0,last=0,noise=false,paused=true,token='';
 function readSaved(){const obj=JSON.parse(storage.getItem(key)||'{}');return obj&&typeof obj==='object'&&!Array.isArray(obj)?obj:{}}
 function reload(){try{saved=readSaved()}catch{saved={}}}
 reload();
 function config(tab,look){
  const legacy={bloom:'plasma',sand:'flare',honey:'acid'};
  const opts={...saved.shared,...saved[tab]};
  const value={pattern:0,palette:legacy[look.ambientPalette]||look.ambientPalette||'original',speed:({slow:65,fast:265})[look.ambientSpeed]||100,power:100,grain:0,diff:0,...opts};
  if(!pal.some(p=>p[0]===value.palette))value.palette='original';
  if(!Number.isInteger(value.pattern)||!names[value.pattern])value.pattern=0;
  for(const [k,,min,max] of controls)if(!Number.isFinite(value[k])||value[k]<min||value[k]>max)value[k]=k==='speed'||k==='power'?100:0;
  return value;
 }
 function save(patch){try{const latest=readSaved();for(const [tab,fields] of Object.entries(patch))latest[tab]={...latest[tab],...fields};const raw=JSON.stringify(latest);storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error();saved=latest;onChanged()}catch{notice('O fundo ficará disponível apenas nesta sessão.')}}
 function mode(separate,tab,look){
  reload();const v=config(separate?'shared':tab,look);
  const patch={};
  if(separate){for(const id of ['plan','bike','gym','silhuetta'])if(!saved[id])patch[id]={...v}}
  else patch.shared={...v};
  if(Object.keys(patch).length){Object.assign(saved,patch);save(patch)}
 }
 function fields(tab,look){
  const v=config(tab,look);
  const pick=(fieldId,title,list)=>'<div class="field"><label for="bg-'+fieldId+'">'+title+'</label><select id="bg-'+fieldId+'" data-bg="'+fieldId+'">'+list.map(([id,label])=>'<option value="'+id+'" '+(id===v[fieldId]?'selected':'')+'>'+label+'</option>').join('')+'</select></div>';
  return pick('pattern','Padrão',names.map((n,i)=>[i,n]))+pick('palette','Paleta de cores',pal.map(([id,label])=>[id,label]))+
   controls.map(([k,title,min,max,step,hint])=>'<div class="field bg-range"><label for="bg-'+k+'">'+title+'<output id="out-'+k+'" for="bg-'+k+'">'+unit(k,v[k])+'</output></label><input type="range" id="bg-'+k+'" data-bg="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v[k]+'" aria-describedby="hint-'+k+'"><p class="field-help" id="hint-'+k+'">'+hint+'</p></div>').join('')+
   '<div class="bg-end"><button class="btn secondary" type="button" id="bg-view">Ver fundo</button><button class="btn secondary" type="button" id="bg-reset">Restaurar fundo original</button></div>';
 }
 function bind(tab,look,update,refresh){
  for(const input of document.querySelectorAll('[data-bg]')){
   const k=input.dataset.bg;
   input.oninput=()=>{const v=k==='palette'?input.value:Number(input.value);saved[tab]={...saved[tab],[k]:v};
    const out=document.getElementById('out-'+k);if(out)out.textContent=unit(k,v);update()};
   input.onchange=()=>{input.oninput();save({[tab]:{[k]:saved[tab][k]}});update()};
  }
  const preview=document.getElementById('bg-view');
  if(preview)preview.onclick=()=>{
   const app=document.getElementById('app'),back=document.createElement('button');
   back.className='btn secondary bg-close';back.textContent='Voltar à aparência';
   const close=()=>{app.inert=false;app.style.visibility='';back.remove();window.removeEventListener('keydown',escape);preview.focus({preventScroll:true})};
   const escape=e=>{if(e.key==='Escape')close()};
   window.addEventListener('keydown',escape);back.onclick=close;document.body.append(back);
   app.inert=true;app.style.visibility='hidden';back.focus({preventScroll:true});
  };
  const reset=document.getElementById('bg-reset');
  if(reset)reset.onclick=()=>{saved[tab]={pattern:0,palette:'original',speed:100,power:100,grain:0,diff:0};save({[tab]:saved[tab]});refresh('bg-reset')};
 }
 // One transferable frame at a time. The first frame and fallback use the same renderer.
 let worker=null,failed=false,busy=false,generation=0,workerLut=null,spare=null;
 function stopWorker(){
  worker?.terminate();worker=null;busy=false;workerLut=spare=null;generation++;
 }
 function fallback(){
  failed=true;stopWorker();draw();
 }
 function animate(){
  if(failed||typeof Worker==='undefined'){draw();return}
  if(busy)return;
  try{
   if(!worker){
    const current=new Worker(new URL('./paint-worker.js',import.meta.url),{type:'module'});
    worker=current;
    current.onerror=current.onmessageerror=()=>{if(current===worker)fallback()};
    current.onmessage=({data})=>{
     if(current!==worker)return;
     busy=false;
     if(data.generation===generation&&!paused)ctx.putImageData(data.image,0,0);
     spare=data.image;
    };
   }
   busy=true;
   const image=spare?.width===canvas.width&&spare.height===canvas.height?spare:null;
   spare=null;
   worker.postMessage({generation,pattern:state.pattern,phase,width:canvas.width,height:canvas.height,lut:workerLut===lut?null:lut,image},image?[image.data.buffer]:[]);
   workerLut=lut;
  }catch{fallback()}
 }
 function draw(){if(state.pattern&&ctx&&ctx.im)paint(ctx,state.pattern,phase,lut)}
 function resize(redraw=true){
  if(!state||!host)return;
  const w=globalThis.innerWidth||window.innerWidth||1,h=globalThis.innerHeight||window.innerHeight||1,sz=Math.max(1,Math.min(w,h)),r=Math.min(72,sz*.088)*(state.diff/100)**1.6;
  host.style.filter=r?'blur('+r+'px)':'none';host.style.transform=r?'scale('+(1+5*r/sz)+')':'none';
  if(!ctx||!state.pattern)return;
  const scale=Math.min(1,sqrt(70000/(w*h)));
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  if(!ctx.im||canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;ctx.im=ctx.createImageData(width,height);redraw=true}
  if(redraw){generation++;draw()}
 }
 function tick(now){
  if(now-last>=42){phase+=Math.min(now-last,100)*PI/15000*state.speed/100;last=now;animate()}
  frame=requestAnimationFrame(tick);
 }
 function sync(tab,look,stop){
  if(!host)return;
  const v=config(tab,look),idx=pal.findIndex(x=>x[0]===v.palette),base=pal[idx][2].split(' ');
  root.dataset.ambientPalette=v.palette;
  root.style.setProperty('--ambient-tempo',String(100/v.speed));
  const next=JSON.stringify(v);
  if(next!==token){
   const redraw=!state||v.pattern!==state.pattern||v.palette!==state.palette;
   token=next;state=v;
   if(v.pattern&&!canvas){
    canvas=document.createElement('canvas');host.append(canvas);try{ctx=canvas.getContext('2d',{alpha:false})}catch{}
   }
   host.classList.toggle('procedural',!!(v.pattern&&ctx));
   if(canvas)canvas.hidden=!v.pattern||!ctx;
   if(v.pattern&&redraw)lut=gradient(base,idx);
   host.style.opacity=v.power/100;
   host.style.background=idx<3?['#020719','#11042a','#070428'][idx]:'';
   for(let i=0;i<3;i++)for(const layer of ['sky','orbit']){
    const prop='--'+layer+'-'+'abc'[i];host.style.removeProperty(prop);
    if(idx<6)host.style.setProperty(prop,'#'+base[i]+(idx<3?(layer==='sky'?'ed':'8c'):(layer==='sky'?'a8':'59')));
   }
   if(v.grain&&!noise){makeNoise();noise=true}
   root.style.setProperty('--bg-grain',String(.608*v.grain/100*v.power/100));
   resize(redraw);
  }
  paused=stop||!v.power||!v.pattern||!ctx;
  if(paused&&frame){cancelAnimationFrame(frame);frame=0;generation++}
  if(worker&&(!v.pattern||!v.power))stopWorker()
  if(!paused&&!frame){last=performance.now();frame=requestAnimationFrame(tick)}
 }
 window.addEventListener('resize',resize);
 return {mode,fields,bind,sync,reload};
}


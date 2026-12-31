// Standard Bluetooth Heart Rate Service. No device address or raw packets are saved.
export const validBpm=n=>Number.isInteger(n)&&n>=1&&n<=300;
export function readBpm(data){
  if(!data||data.byteLength<2)return null;
  const flags=data.getUint8(0);
  if((flags&6)===4)return null; // Contact supported, but not detected.
  const bpm=flags&1?(data.byteLength>=3?data.getUint16(1,true):null):data.getUint8(1);
  return validBpm(bpm)?bpm:null;
}
export function heartSummary(log,active){
  if(!log?.count||!active)return null;
  const stride=Math.max(1,Math.ceil(active/3600)),series=[];
  for(let i=0;i<Math.ceil(active/60);i+=stride){
    let n=0,sum=0;
    const end=(i+stride)*60>=active?log.minutes.length:i+stride;
    for(const bin of log.minutes.slice(i,end))if(bin){sum+=bin.sum;n+=bin.n}
    series.push(n?Math.round(sum/n):null);
  }
  return {mean:Math.round(log.sum/log.count),peak:log.peak,seconds:Math.min(active,log.count),series,stride};
}
export function addRate(log,second,bpm){
  if(!validBpm(bpm)||second<0||second>=172800||!Number.isInteger(second)||second<=log.last)return;
  const index=Math.floor(second/60);
  const bin=log.minutes[index]??={n:0,sum:0};
  bin.n++;bin.sum+=bpm;log.last=second;log.count++;log.sum+=bpm;log.peak=Math.max(log.peak,bpm);
}
export function heartMonitor({current,update,bluetooth,storage}){
  const key='retomar:bike:pulse:draft';
  let log,device,stream,connecting=false,message='',lastValue=null,lastAt=0,epoch=0;
  const persist=()=>{try{if(log?.count)storage().setItem(key,JSON.stringify(log))}catch{}};
  function detach(){
    epoch++;connecting=false;
    stream?.removeEventListener('characteristicvaluechanged',onData);
    device?.removeEventListener('gattserverdisconnected',onLost);
    if(device?.gatt?.connected)device.gatt.disconnect();
    device=stream=null;lastValue=null;lastAt=0;persist();
  }
  function onLost(){detach();message='Conexão perdida. As leituras anteriores foram mantidas.';update()}
  function onData(e){
    const r=current();
    if(!r||r.id!==log?.id||!r.running||e.target!==stream)return;
    const bpm=readBpm(e.target.value);
    if(bpm==null){lastValue=null;message='Confira o contato da braçadeira.';update();return}
    lastAt=Date.now();lastValue=bpm;message='';
    const before=log.count;addRate(log,r.active,bpm);
    if(log.count!==before&&(log.count===1||log.count%15===0))persist();
    update();
  }
  function bind(){
    const r=current();
    if(r&&r.id===log?.id){if(!r.running){persist();lastValue=null}return}
    detach();message='';log=null;
    if(!r){try{storage().removeItem(key)}catch{}return}
    let draft;
    try{draft=JSON.parse(storage().getItem(key))}catch{}
    log=draft?.id===r.id&&Array.isArray(draft.minutes)&&Number.isInteger(draft.count)?draft:
      {id:r.id,last:-1,count:0,sum:0,peak:0,minutes:[]};
  }
  async function toggle(){
    if(connecting||device){detach();message='Monitor desconectado.';update();return}
    bind();if(!log)return;
    const ticket=++epoch;connecting=true;message='Selecione o monitor…';update();
    try{
      const selected=await bluetooth.requestDevice({filters:[{services:['heart_rate']}]});
      if(ticket!==epoch)return;
      device=selected;device.addEventListener('gattserverdisconnected',onLost);
      const server=await device.gatt.connect();
      if(ticket!==epoch){if(selected!==device)server.disconnect();return}
      const service=await server.getPrimaryService('heart_rate');
      if(ticket!==epoch)return;
      const characteristic=await service.getCharacteristic('heart_rate_measurement');
      if(ticket!==epoch)return;
      stream=characteristic;stream.addEventListener('characteristicvaluechanged',onData);
      await stream.startNotifications();
      if(ticket!==epoch)return;
      connecting=false;message=lastValue?'':'Aguardando leitura…';
    }catch(error){
      if(ticket!==epoch)return;
      detach();message=error.name==='NotFoundError'?'Nenhum monitor selecionado.':'Falha ao conectar. Confira o Bluetooth e se outro app está usando o monitor.';
    }
    update();
  }
  return {bind,toggle,persist,summary:r=>r&&r.id===log?.id?heartSummary(log,r.active):null,
    status:()=>({connecting,connected:!!stream&&!connecting,message,
      bpm:Date.now()-lastAt<6000?lastValue:null,mean:log?.count?Math.round(log.sum/log.count):null})};
}

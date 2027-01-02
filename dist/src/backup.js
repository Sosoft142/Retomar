import {DATA_KEY,UI_KEY} from './repository.js';
import {migrateState,restoreSnapshot,rootItems} from './domain.js';
import {BIKE_KEY,initialBike,validateBike} from './bike.js';
import {noteRideChanges} from './sync/bike-history.js';
import {noteBikeSettingsChanges} from './sync/bike-settings.js';
import {GYM_KEY,initialGym,migrateGym} from './gym.js';
import {STORAGE_KEY,measurementBackup,restoredMeasurements} from './silhuetta/engine.js';
import {readAppearance,restoreAppearance,applyAppearance} from './sync/appearance.js';
import {backupPreferences,restorePreferences} from './sync/personalization.js';
import {backupBackground,restoreBackground} from './sync/background.js';

const count=(n,one,many)=>n+' '+(n===1?one:many);
const format='retomar-backup-v1';
export const labels={plan:'Planejamento',bike:'Bicicleta',silhuetta:'Silhuetta',gym:'Academia',preferences:'Aparência e preferências'};
const read=(storage,key,empty)=>{
  const raw=storage.getItem(key);
  return raw===null?empty():JSON.parse(raw);
};
export function snapshot(storage,plan,device){
  const ui=read(storage,UI_KEY,()=>({}));
  return {format,created:new Date().toISOString(),data:{
    plan:migrateState(structuredClone(plan)),
    bike:validateBike(read(storage,BIKE_KEY,initialBike)),
    silhuetta:measurementBackup(read(storage,STORAGE_KEY,()=>undefined)),
    gym:migrateGym(read(storage,GYM_KEY,initialGym)),
    preferences:{appearance:readAppearance(ui),options:backupPreferences(storage,device),background:backupBackground(storage,device)}
  }};
}

function stagePreferences(storage,prefs,device){
  const ui=read(storage,UI_KEY,()=>({}));
  const next=applyAppearance(ui,restoreAppearance(readAppearance(ui),prefs.appearance,device));
  storage.setItem(UI_KEY,JSON.stringify(next));
  restorePreferences(storage,prefs.options,device);
  restoreBackground(storage,prefs.background,device);
}

// Prepare all writes in memory, including sync metadata, before touching live data.
export function prepare(storage,current,input,device){
  if(input?.format!==format||!input.data)throw Error('Formato de backup incompatível.');
  const before=new Map(),groups=new Map();
  const add=(name,describe,stage)=>{
    const changes=new Map();
    const preview={
      getItem(key){
        if(!before.has(key))before.set(key,storage.getItem(key));
        return changes.has(key)?changes.get(key):before.get(key);
      },
      setItem(key,raw){preview.getItem(key);changes.set(key,raw)},
      removeItem(key){preview.setItem(key,null)}
    };
    stage(preview);
    groups.set(name,{describe,changes});
  };
  const {plan,bike,silhuetta,gym,preferences}=structuredClone(input.data);
  const restored=migrateState(plan);
  add('plan',count(rootItems(restored).length,'tarefa','tarefas'),s=>{
    const next=restoreSnapshot(structuredClone(current.plan),restored,device);
    s.setItem(DATA_KEY,JSON.stringify(migrateState(next)));
  });
  const rides=validateBike(bike);
  add('bike',count(rides.rides.length,'sessão','sessões')+(current.bike.live?' · substitui o pedal em andamento':''),s=>{
    noteRideChanges(current.bike,rides,device);
    noteBikeSettingsChanges(current.bike,rides,device);
    s.setItem(BIKE_KEY,JSON.stringify(validateBike(rides)));
  });
  const body=restoredMeasurements(current.silhuetta,silhuetta);
  add('silhuetta',count(Object.values(body.metricEntries).filter(e=>!e.deleted).length,'medição','medições'),s=>{
    s.setItem(STORAGE_KEY,JSON.stringify(body));
  });
  const workouts=migrateGym(gym);
  add('gym',count(workouts.workouts.length,'treino','treinos'),s=>s.setItem(GYM_KEY,JSON.stringify(workouts)));
  add('preferences','Cores, fundos, ordenação e lembretes',s=>stagePreferences(s,preferences,device));
  return {
    summary:[...groups].map(([id,{describe}])=>({id,title:labels[id],describe})),
    async commit(ids,active=()=>true){
      if(!ids.length||ids.some(id=>!groups.has(id)))throw Error('Selecione ao menos uma opção.');
      const writes=new Map(ids.flatMap(id=>[...groups.get(id).changes]));
      const run=()=>{
        if(!active())throw Error('Restauração cancelada.');
        const stale=()=>Error('Os dados mudaram desde a prévia. Abra o backup novamente.');
        for(const key of writes.keys())if(storage.getItem(key)!==before.get(key))throw stale();
        const written=[];
        try{
          for(const [key,raw] of writes){
            if(storage.getItem(key)!==raw){
              if(storage.getItem(key)!==before.get(key))throw stale();
              storage.setItem(key,raw);
              written.push(key);
              if(storage.getItem(key)!==raw)throw Error('Gravação não confirmada.');
            }
          }
        }catch(error){
          let incomplete=false;
          for(const key of written.reverse()){
            try{
              if(storage.getItem(key)!==writes.get(key)){incomplete=true;continue}
              const raw=before.get(key);
              if(raw===null)storage.removeItem(key);else storage.setItem(key,raw);
              if(storage.getItem(key)!==raw)incomplete=true;
            }catch{incomplete=true}
          }
          if(incomplete)throw Error('Recuperação incompleta. Confira os dados e use a cópia anterior.');
          throw error;
        }
      };
      const locks=globalThis.navigator?.locks;
      const keys=[DATA_KEY,GYM_KEY].filter(k=>writes.has(k));
      const lock=i=>{
        if(locks&&i<keys.length)return locks.request(keys[i],()=>lock(i+1));
        try{run();return {}}catch(error){return {error}}
      };
      const result=await lock(0);
      if(result.error)throw result.error;
    }
  };
}

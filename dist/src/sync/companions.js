// Each companion is independent; a damaged file must not block the others.
export async function syncCompanions(parts,{ensure=()=>{},isEditing=()=>false,onPart=()=>{}}={}){
  const errors=[];let ready=true;
  for(const [id,label,run] of parts){
    ensure();
    if(isEditing()){ready=false;onPart(id,'pending','Aguardando o fechamento do formulário.');continue;}
    onPart(id,'syncing','Conferindo…');
    try{
      const ok=await run();ensure();
      if(ok)onPart(id,'confirmed',typeof ok==='string'?ok:'Conferido no GitHub.');
      else{ready=false;onPart(id,'pending','Aguardando nova conferência.');}
    }catch(error){
      ensure();if(error.name==='AbortError')throw error;
      ready=false;const message=error.message||'Não foi possível conferir este arquivo.';
      errors.push(label+': '+message);onPart(id,'error',message);
    }
  }
  return {ready,errors};
}

// Share only the first read of a category within one round. A write always
// invalidates the snapshot. Pre-write and verification reads always hit GitHub.
export function companionReader(adapter){
  let snapshot;
  return ()=>{
    let first=true;
    return {async request(path,options={}){
      const read=(options.method||'GET')==='GET';
      const cached=first&&read&&snapshot?.path===path?snapshot.value:null;
      first=false;
      if(cached)return cached;
      snapshot=null;
      const value=await adapter.request(path,options);
      if(read&&value?.public===false&&!value.truncated)snapshot={path,value};
      return value;
    }};
  };
}

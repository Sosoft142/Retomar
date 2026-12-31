import {canonical,comparable} from './merge.js';
import {parseGistId,SYNC_FILE} from './gist.js';
import {sealNotices,unsealNotices} from './crypto.js';
import {noticeHash,noticeProfile,planHash,pushScheduleDetails,loadItemPush} from '../push.js';

const nameFor=id=>'retomar-notices-'+id+'.enc.json';
const filePattern=/^retomar-notices-([a-f0-9]{64})\.enc\.json$/;
const problem=()=>Error('Não foi possível conferir os avisos de outro aparelho. A fila anterior foi preservada.');
const randomGrant=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
function validProfile(value,id,scope){
  if(value?.id!==id||value.scope!==scope||!(/^[a-f0-9]{64}$/).test(value.grant)||value.options?.receiveShared!==true)throw problem();
  if(typeof value.timeZone!=='string'||!value.dismissals||!value.overrides)throw problem();
  new Intl.DateTimeFormat('pt-BR',{timeZone:value.timeZone});
  const overrides=loadItemPush({getItem:()=>JSON.stringify(value.overrides)});
  return noticeProfile(value.options,value,overrides);
}
async function request(client,peer,body,signal){
  const res=await client.target.fetch(client.server+'/planning',{
    method:body?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',
    signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
    headers:{Authorization:'Retomar '+peer.id+'.'+peer.grant,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  if(res.status===403)return null; // Disabled, disconnected or superseded grant.
  if(res.status===409)return {conflict:true};
  if(!res.ok)throw problem();
  return res.json();
}

// Each device owns one encrypted file. A peer can replace only Planning jobs.
// A fresh read after obtaining the server revision guards against an older sync round.
export function createNoticeSync(client){
  const seen=new Map();
  let own=null;
  return async function syncNotices({adapter,gistId,secret,signal,ensure,isEditing,verified,verifiedText}){
    const scope=parseGistId(gistId),path='/gists/'+scope;
    const read=async()=>{
      const gist=await adapter.request(path,{signal});ensure();
      if(gist.public!==false||gist.truncated||!gist.files?.[SYNC_FILE]||gist.files[SYNC_FILE].truncated)throw problem();
      return gist.files;
    };
    const snapshot=comparable(verified);
    const current=()=>{ensure();return !isEditing()&&!client.blocked()&&comparable(client.getState())===snapshot};
    let files=await read();
    if(!current()||files[SYNC_FILE].content!==verifiedText)return false;
    let ownId;
    if(client.data?.token){
      const ok=await client.queue(async()=>{
        if(!current())return false;
        if(!client.data?.token)return true;
        const id=ownId=await noticeHash(client.data.token),name=nameFor(id);
        if(!client.options().receiveShared||!client.active){
          if(!client.options().receiveShared&&files[name]){
            ensure();
            await adapter.request(path,{method:'PATCH',signal,body:{files:{[name]:null}}});
            own=null;
          }
          return true;
        }
        const profile=noticeProfile(client.data.options,client.getPreferences(),loadItemPush(client.storage));
        const signature=await noticeHash(canonical(profile));
        const binding=await noticeHash(JSON.stringify([scope,secret,signature]));
        let link=client.data.link;
        const changed=link?.binding!==binding;
        if(changed||!link.confirmed||!client.verified||client.error){
          const remote=await client.request('/schedule',undefined,undefined,'GET');
          files=await read();
          if(!current()||files[SYNC_FILE].content!==verifiedText)return false;
          if(!remote.revision)throw problem();
          if(changed){
            link={binding,signature,grant:randomGrant(),confirmed:false};
            client.persist({...client.data,link});
          }
          await client.upload(true,true,remote.revision);
          if(!client.data.link?.confirmed)return false;
        }
        const published=()=>{
          if(!client.data.link?.published)client.persist({...client.data,link:{...client.data.link,published:true}});
          return true;
        };
        const content=files[name]?.content;
        if(own?.grant===link.grant&&own.text===content)return published();
        const payload={...profile,id,scope,grant:link.grant};
        if(content){
          try{
            if(canonical(await unsealNotices(content,secret))===canonical(payload)){
              own={grant:link.grant,text:content};return published();
            }
          }catch(error){if(error.code!=='DECRYPT_FAILED')throw error}
        }
        const text=await sealNotices(payload,secret);
        if(!current())return false;
        await adapter.request(path,{method:'PATCH',signal,body:{files:{[name]:{content:text}}}});
        files=await read();
        if(files[name]?.content!==text)throw problem();
        own={grant:link.grant,text};
        return published();
      });
      if(!ok)return false;
    }
    const names=Object.keys(files).filter(name=>filePattern.test(name)&&name!==nameFor(ownId));
    for(const key of seen.keys())if(!names.includes(key))seen.delete(key);
    let failed=false,ready=true;
    for(const name of names){
      const text=files[name].content,previous=seen.get(name);
      if(previous?.text===text&&previous.source===verifiedText&&previous.until>Date.now())continue;
      try{
        if(files[name].truncated||!text)throw problem();
        const peer=await unsealNotices(text,secret);
        const prefs=validProfile(peer,filePattern.exec(name)[1],scope);
        if(!current())return false;
        const remote=await request(client,peer,null,signal);ensure();
        if(remote){
          if(!remote.revision)throw problem();
          const {entries,retry}=pushScheduleDetails(verified,prefs,prefs.options,Date.now(),prefs.overrides);
          const plan=await planHash({entries,retry});
          if(plan!==remote.plan){
            const latest=await read();
            if(!current()||latest[SYNC_FILE].content!==verifiedText||latest[name]?.content!==text)return false;
            const result=await request(client,peer,{entries,retry,guard:remote.revision,plan},signal);ensure();
            if(result?.conflict){ready=false;continue}
            if(result&&!result.ok)throw problem();
          }
        }
        seen.set(name,{text,source:verifiedText,until:Date.now()+900000});
      }catch(error){ensure();failed=true}
    }
    if(failed)throw problem();
    return ready;
  };
}

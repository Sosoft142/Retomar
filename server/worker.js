import {sendPush,validSubscription} from './webpush.js';
export function validateEntries(entries,now=Date.now()){
  if(!Array.isArray(entries)||entries.length>5000)throw Error('Too many deadlines');
  const tags=new Set();
  return entries.map(e=>{if(!e||typeof e.tag!=='string'||e.tag.length>1000||tags.has(e.tag)||typeof e.item!=='string'||!e.item||e.item.length>200||typeof e.title!=='string'||!e.title.trim()||e.title.length>200||!Number.isSafeInteger(e.at)||e.at<now-300000||e.at>Date.parse('2201-01-01T00:00:00Z'))throw Error('Invalid deadline');tags.add(e.tag);if((e.silent!==undefined&&typeof e.silent!=='boolean')||(e.sticky!==undefined&&typeof e.sticky!=='boolean'))throw Error('Invalid presentation');return {tag:e.tag,item:e.item,title:e.title,at:e.at,silent:e.silent===true,sticky:e.sticky===true}});
}
export async function readLimitedBody(request,limit=1500000){
  const reader=request.body?.getReader();if(!reader)return '';
  const chunks=[];let length=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();const error=Error('Payload too large');error.status=413;throw error}chunks.push(value)}}finally{reader.releaseLock()}
  const joined=new Uint8Array(length);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.length}return new TextDecoder('utf-8',{fatal:true}).decode(joined);
}
const json=(body,status=200)=>Response.json(body,{status});
export default {async fetch(request,env){
  const origin=request.headers.get('Origin');
  if(origin!==env.APP_ORIGIN)return json({error:'Origin not allowed'},403);
  const cors={'Access-Control-Allow-Origin':env.APP_ORIGIN,'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin','Cache-Control':'no-store'};
  const wrap=response=>{const next=new Response(response.body,response);for(const [k,v] of Object.entries(cors))next.headers.set(k,v);return next};
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(!env.VAPID_PRIVATE_JWK||!env.VAPID_PUBLIC_KEY)return wrap(json({error:'Push not configured'},503));
  const url=new URL(request.url);
  if(url.pathname==='/config'&&request.method==='GET')return wrap(json({publicKey:env.VAPID_PUBLIC_KEY}));
  if(!['/schedule','/test','/renew','/planning','/unlink'].includes(url.pathname))return wrap(json({error:'Not found'},404));
  const peer=url.pathname==='/planning';
  const grant=peer&&request.headers.get('Authorization')?.match(/^Retomar ([a-f0-9]{64})\.([a-f0-9]{64})$/);
  const token=request.headers.get('Authorization')?.match(/^Bearer ([a-zA-Z0-9-]{64,128})$/)?.[1];if(peer?!grant:!token)return wrap(json({error:'Unauthorized'},401));
  if(Number(request.headers.get('Content-Length')||0)>1500000)return wrap(json({error:'Payload too large'},413));
  if(env.REQUEST_LIMITER){const result=await env.REQUEST_LIMITER.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});if(!result.success)return wrap(json({error:'Rate limit'},429))}
  const id=env.DEVICES.idFromName(peer?grant[1]:await sha(token));
  try{return wrap(await env.DEVICES.get(id).fetch(request))}catch{return wrap(json({error:'Notification service unavailable'},503))}
}};
async function sha(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
const reserved=item=>item==='retomar-bike-reminder'||item==='retomar-prova';
function planningEntry(e){
  if(reserved(e.item))return false;
  try{const parts=JSON.parse(e.tag);return Array.isArray(parts)&&parts.length===6&&parts[0]===e.item}
  catch{return false}
}
async function endpointId(subscription){
  const bytes=new TextEncoder().encode(subscription.endpoint);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-');
}
export class Device{
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS jobs(tag TEXT PRIMARY KEY, item TEXT, title TEXT, at INTEGER, attempts INTEGER DEFAULT 0)');
    if(!this.sql.exec('PRAGMA table_info(jobs)').toArray().some(c=>c.name==='presentation'))this.sql.exec("ALTER TABLE jobs ADD COLUMN presentation TEXT DEFAULT '{}'");
    this.sql.exec('CREATE TABLE IF NOT EXISTS rejected(id INTEGER PRIMARY KEY, endpoint TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sent(tag TEXT PRIMARY KEY, at INTEGER)');
  }
  async arm(){const row=this.sql.exec('SELECT MIN(at) AS at FROM jobs').toArray()[0];if(row?.at!==null&&row?.at!==undefined)await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,row.at));else await this.ctx.storage.deleteAlarm()}
  async fetch(request){return this.ctx.blockConcurrencyWhile(async()=>{
    const path=new URL(request.url).pathname;
    const peer=path==='/planning',store=this.ctx.storage;
    if(path==='/unlink'&&request.method==='POST'){
      await store.delete(['sharing']);
      return json({ok:true});
    }
    if(peer){
      const key=request.headers.get('Authorization')?.match(/^Retomar [a-f0-9]{64}\.([a-f0-9]{64})$/)?.[1];
      if(!key||await sha(key)!==await store.get('sharing'))return json({error:'Inactive link'},403);
    }
    if((peer||path==='/schedule')&&request.method==='GET'){
      return json({revision:await store.get('revision'),plan:await store.get('plan')});
    }
    if(path==='/schedule'&&request.method==='DELETE'){this.sql.exec('DELETE FROM jobs');this.sql.exec('DELETE FROM sent');this.sql.exec('DELETE FROM rejected');await this.ctx.storage.delete(['subscription','expired','testAt','revision','presentation','sharing','plan']);await this.ctx.storage.put('revoked',true);await this.ctx.storage.deleteAlarm();return json({ok:true})}
    if(path==='/renew'&&request.method==='POST'){
      if(await this.ctx.storage.get('revoked'))return json({error:'Device revoked'},410);
      let body;
      try{body=JSON.parse(await readLimitedBody(request,16384))}catch{return json({error:'Invalid subscription'},400)}
      if(!validSubscription(body.subscription))return json({error:'Invalid subscription'},400);
      const current=await this.ctx.storage.get('subscription');
      if(!current||body.previous!==current.endpoint)return json({error:'Refresh from the app'},409);
      await this.ctx.storage.put('subscription',body.subscription);
      return json({ok:true});
    }
    if(path==='/test'&&request.method==='POST'){
      const subscription=await this.ctx.storage.get('subscription');if(!subscription)return json({error:'Not registered'},409);
      const last=await this.ctx.storage.get('testAt')||0;if(Date.now()-last<60000)return json({error:'Wait a minute'},429);
      await this.ctx.storage.put('testAt',Date.now());const response=await sendPush(subscription,{title:'Notificações do Retomar ativadas.',tag:'retomar-test',...await this.ctx.storage.get('presentation')},this.env);
      if(response.status===404||response.status===410){
        this.sql.exec('INSERT OR REPLACE INTO rejected VALUES(1,?)',await endpointId(subscription));
        return json({error:'Subscription expired'},412);
      }
      return json({ok:response.ok},response.ok?200:502);
    }
    if((!peer&&path!=='/schedule')||request.method!=='POST')return json({error:'Method not allowed'},405);
    if(await this.ctx.storage.get('revoked'))return json({error:'Device revoked'},410);
    let body,entries;try{const raw=await readLimitedBody(request);body=JSON.parse(raw);
      if(peer)body.subscription=await store.get('subscription');
      if(!validSubscription(body.subscription))throw Error();entries=validateEntries(body.entries)}catch(error){return json({error:error.status===413?'Payload too large':'Invalid schedule'},error.status===413?413:400)}
    const rejected=this.sql.exec('SELECT endpoint FROM rejected WHERE id=1').toArray()[0];
    if(rejected&&rejected.endpoint===await endpointId(body.subscription))return json({error:'Subscription expired'},412);
    const validHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
    if(body.plan!==undefined&&!validHash(body.plan))return json({error:'Invalid plan'},400);
    if(peer&&(body.base!==undefined||!validHash(body.plan)||!entries.every(planningEntry)))return json({error:'Invalid planning update'},400);
    if(!peer&&body.sharing!==undefined&&!validHash(body.sharing))return json({error:'Invalid link'},400);
    const revisionBefore=await store.get('revision');
    if((peer||await store.get('sharing')||body.sharing||body.guard!==undefined)&&(!revisionBefore||body.guard!==revisionBefore))return json({error:'Schedule changed'},409);
    const delta=body.base!==undefined;
    if(delta&&(!body.base||body.base!==await this.ctx.storage.get('revision')))return json({error:'Schedule changed'},409);
    const removed=delta?body.removed:[];
    let retry;
    try{retry=validateEntries(body.retry??[],Date.now()-3600000)}
    catch{return json({error:'Invalid retries'},400)}
    if(peer&&!retry.every(planningEntry))return json({error:'Invalid planning retries'},400);
    const validTags=list=>Array.isArray(list)&&list.length<=5000&&list.every(t=>typeof t==='string'&&t.length<=1000);
    if(!validTags(removed))return json({error:'Invalid tags'},400);
    const presentation={silent:body.silent===true,sticky:body.sticky===true};
    const wanted=new Set(entries.map(e=>e.tag)),keepRetry=new Set(retry.map(e=>e.tag));
    // Only remove cancelled jobs. Preserve the backoff of a retry, even after its original time.
    const sql=this.sql;
    let pending;
    try{
      pending=this.ctx.storage.transactionSync(()=>{
        const discard=tag=>sql.exec('DELETE FROM jobs WHERE tag=?',tag);
        if(delta){
          for(const tag of new Set([...removed,...keepRetry])){
            if(keepRetry.has(tag))sql.exec('DELETE FROM jobs WHERE tag=? AND attempts=0',tag);
            else discard(tag);
          }
        }else{
          for(const row of sql.exec('SELECT tag,attempts,item FROM jobs').toArray()){
            if(peer&&reserved(row.item))continue;
            if(!wanted.has(row.tag)&&!(row.attempts&&keepRetry.has(row.tag)))discard(row.tag);
          }
        }
        sql.exec('DELETE FROM jobs WHERE tag IN (SELECT tag FROM sent)');
        for(const e of retry){
          // A recent deadline may still be waiting for a provider retry. Never recreate it.
          sql.exec('UPDATE jobs SET title=?,presentation=? WHERE tag=? AND attempts>0',e.title,JSON.stringify({silent:e.silent,sticky:e.sticky}),e.tag);
        }
        for(const e of entries){
          sql.exec(`INSERT INTO jobs(tag,item,title,at,presentation)
            SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM sent WHERE tag=?)
            ON CONFLICT(tag) DO UPDATE SET item=excluded.item,title=excluded.title,
            presentation=excluded.presentation,at=CASE WHEN jobs.attempts>0 THEN jobs.at ELSE excluded.at END
            WHERE jobs.title<>excluded.title OR jobs.item<>excluded.item OR jobs.presentation<>excluded.presentation
               OR (jobs.attempts=0 AND jobs.at<>excluded.at)`,e.tag,e.item,e.title,e.at,JSON.stringify({silent:e.silent,sticky:e.sticky}),e.tag);
        }
        const row=sql.exec('SELECT COUNT(*) AS count, MIN(at) AS nextAt FROM jobs').toArray()[0];
        if(row.count>5000)throw Error('Too many deadlines');
        return row;
      });
    }catch(err){if(err.message==='Too many deadlines')return json({error:'Too many deadlines'},400);throw err}
    const revision=crypto.randomUUID();
    await this.ctx.storage.put('revision',revision);
    if(body.plan)await store.put('plan',body.plan);
    else await store.delete(['plan']);
    if(!peer){
      if(body.sharing)await store.put('sharing',body.sharing);
      else await store.delete(['sharing']);
      await store.put('presentation',presentation);
      await store.put('subscription',body.subscription);
    }
    await this.arm();
    return json({ok:true,revision,linked:!!body.sharing&&!peer,count:pending.count,nextAt:pending.nextAt});
  })}
  async alarm(){return this.ctx.blockConcurrencyWhile(async()=>{
    const subscription=await this.ctx.storage.get('subscription');if(!subscription)return;
    const now=Date.now(),jobs=this.sql.exec('SELECT * FROM jobs WHERE at<=? ORDER BY at LIMIT 10',now).toArray();
    await Promise.all(jobs.map(async job=>{try{
      if(now-job.at>3600000){this.sql.exec('DELETE FROM jobs WHERE tag=?',job.tag);return}
      const response=await sendPush(subscription,{title:job.title,item:job.item,tag:job.tag,sentAt:Date.now(),...JSON.parse(job.presentation||'{}')},this.env);
      if(response.status===404||response.status===410){await this.ctx.storage.put('expired',true);return}
      if(!response.ok)throw Error('Delivery failed');
      this.ctx.storage.transactionSync(()=>{this.sql.exec('INSERT OR REPLACE INTO sent(tag,at) VALUES(?,?)',job.tag,now);this.sql.exec('DELETE FROM jobs WHERE tag=?',job.tag)});
    }catch{if(job.attempts>=5)this.sql.exec('DELETE FROM jobs WHERE tag=?',job.tag);else this.sql.exec('UPDATE jobs SET at=?, attempts=attempts+1 WHERE tag=?',now+Math.min(900000,60000*2**job.attempts),job.tag)}}));
    if(await this.ctx.storage.get('expired')){
      this.sql.exec('INSERT OR REPLACE INTO rejected VALUES(1,?)',await endpointId(subscription));
      this.sql.exec('DELETE FROM jobs');await this.ctx.storage.delete(['subscription','expired','testAt','revision','presentation','sharing','plan']);await this.ctx.storage.deleteAlarm();return}
    this.sql.exec('DELETE FROM sent WHERE at<?',now-180*86400000);await this.arm();
  })}
}

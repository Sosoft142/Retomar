import {GistAdapter,parseGistId} from './sync/gist.js';
export const VIDEO_LIMIT=5*1024*1024,VIDEO_META='retomar-video.enc.json';
const CHUNK=600000,MAX_CHUNKS=17;
export const videoPages={plan:'Planejamento',gym:'Academia',bike:'Bicicleta',areas:'Áreas',reminders:'Lembretes',settings:'Configurações'};
export function selectedVideoPages(value){
 if(value==='all')return Object.keys(videoPages);
 if(value==='plan'||value==='gym')return [value];
 if(Array.isArray(value)&&value.every(page=>typeof page==='string'&&Object.hasOwn(videoPages,page))&&new Set(value).size===value.length)return value;
 throw Error('Seleção de páginas do vídeo inválida.');
}
export const videoDefaults=()=>({enabled:true,autoplay:true,loop:true,controls:true,height:260,fit:'cover',pages:Object.keys(videoPages)});
export function validateVideo(v){
 if(!v||!v.prefs||typeof v.revision!=='string'||!/^[\w-]{1,80}$/.test(v.revision))throw Error('Vídeo inválido.');
 const p=v.prefs;if(!['enabled','autoplay','loop','controls'].every(k=>typeof p[k]==='boolean')||![180,260,360].includes(p.height)||!['cover','contain'].includes(p.fit))throw Error('Configuração de vídeo inválida.');
 selectedVideoPages(p.pages);
 if(v.file&&(!['video/mp4','video/webm','video/ogg'].includes(v.file.type)||typeof v.file.name!=='string'||v.file.name.length>255||!(v.file.bytes instanceof Uint8Array)||!v.file.bytes.length||v.file.bytes.length>VIDEO_LIMIT))throw Error('Use um vídeo MP4, WebM ou Ogg de até 5 MB.');return v;
}
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const bytes=s=>{if(typeof s!=='string'||s.length>10000000||s.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Conteúdo de vídeo inválido.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function key(secret,salt){const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export async function packVideo(record,secret){validateVideo(record);const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const payload=JSON.stringify({...record,base:undefined,dirty:undefined,file:record.file?{...record.file,bytes:b64(record.file.bytes)}:null});const cipher=b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(secret,salt),new TextEncoder().encode(payload))));const chunks=[];for(let i=0;i<cipher.length;i+=CHUNK)chunks.push(cipher.slice(i,i+CHUNK));return {meta:{format:'retomar-video-v1',revision:record.revision,salt:b64(salt),iv:b64(iv),chunks:chunks.length},chunks};}
function metadata(g){if(g.public!==false||g.truncated)throw Error('O backup de vídeo exige um Gist secreto completo.');const f=g.files?.[VIDEO_META];if(!f)return null;if(f.truncated||typeof f.content!=='string'||f.content.length>2000)throw Error('Metadados de vídeo incompletos.');const m=JSON.parse(f.content);if(m.format!=='retomar-video-v1'||!Number.isInteger(m.chunks)||m.chunks<1||m.chunks>MAX_CHUNKS||!/^[\w-]{1,80}$/.test(m.revision))throw Error('Backup de vídeo inválido.');return m;}
export async function unpackVideo(g,secret){const m=metadata(g);if(!m)return null;const salt=bytes(m.salt),iv=bytes(m.iv);if(salt.length!==16||iv.length!==12)throw Error('Criptografia de vídeo inválida.');let cipher='';for(let i=0;i<m.chunks;i++){const f=g.files[chunkName(i)];if(!f||f.truncated||typeof f.content!=='string'||f.content.length>CHUNK)throw Error('O GitHub retornou parte incompleta do vídeo.');cipher+=f.content;}const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(secret,salt),bytes(cipher));const r=JSON.parse(new TextDecoder().decode(plain));if(r.revision!==m.revision)throw Error('Revisão do vídeo divergente.');if(r.file)r.file.bytes=bytes(r.file.bytes);return validateVideo(r);}
const chunkName=i=>'retomar-video-'+String(i).padStart(2,'0')+'.enc';
export class VideoStore{
 constructor(idb=globalThis.indexedDB){this.idb=idb;this.db=null;}
 async open(){if(!this.idb)throw Error('Este navegador não permite guardar o vídeo.');if(!this.db)this.db=new Promise((resolve,reject)=>{const r=this.idb.open('retomar-media-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('media');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Não foi possível acessar o vídeo local.'));});return this.db;}
 async access(write,fn){const db=await this.open();return new Promise((resolve,reject)=>{const t=db.transaction('media',write?'readwrite':'readonly'),s=t.objectStore('media'),r=s.get('top');let value;r.onsuccess=()=>{try{value=fn(r.result,s)}catch(e){t.abort();reject(e)}};t.oncomplete=()=>resolve(value);t.onerror=()=>reject(Error('Não foi possível guardar o vídeo. Verifique o espaço disponível.'));t.onabort=()=>reject(Error('O vídeo mudou durante a operação. Tente novamente.'));});}
 load(){return this.access(false,r=>r?validateVideo(r):null)}
 save(next,expected){return this.access(true,(r,s)=>{if((r?.revision||null)!==expected)throw Error('O vídeo mudou em outra janela. Recarregue antes de salvar.');if(next)validateVideo(next);s.put(next,'top');return next})}
}
export const VIDEO_LINK='retomar-video-link.json';
function linkedVideo(g){if(g.public!==false||g.truncated)throw Error('Use o Gist secreto do Retomar.');const f=g.files?.[VIDEO_LINK];if(!f)return '';if(f.truncated||typeof f.content!=='string'||f.content.length>1000)throw Error('Vínculo de vídeo inválido.');const p=JSON.parse(f.content);if(p.format!=='retomar-video-link-v1')throw Error('Vínculo de vídeo inválido.');return parseGistId(p.id);}
export async function syncVideo({store,context,mode='normal',ensure=()=>{}}){
 const {gistId,token}=context||{};if(!gistId||!token)throw Error('Conecte ao GitHub nas configurações para sincronizar o vídeo.');const adapter=new GistAdapter(token),rootPath='/gists/'+parseGistId(gistId);let local=await store.load();const root=await adapter.request(rootPath),linked=linkedVideo(root);let path=linked?'/gists/'+linked:'';const g=path?await adapter.request(path):{public:false,files:{}},m=metadata(g);ensure();if(local&&(!m||mode==='upload'))local={...local,dirty:true};
 if(mode==='download'||(!local?.dirty&&m&&local?.base!==gistId+':'+m.revision)){
  const remote=await unpackVideo(g,token);ensure();if(remote)return store.save({...remote,dirty:false,base:gistId+':'+remote.revision},local?.revision||null);if(mode==='download')throw Error('Ainda não há vídeo no GitHub.');return local;
 }
 if(!local?.dirty)return local;
 if(mode!=='upload'&&m&&local.base!==gistId+':'+m.revision)throw Error('O vídeo mudou no GitHub. Escolha receber a cópia remota ou enviar a deste aparelho.');
 const packed=await packVideo(local,token);ensure();if(linkedVideo(await adapter.request(rootPath))!==linked)throw Error('O vínculo de vídeo mudou no GitHub. Confira novamente.');if(path){const check=metadata(await adapter.request(path));if((check?.revision||null)!==(m?.revision||null))throw Error('O vídeo mudou durante o envio. Confira novamente.');}
 const files={[VIDEO_META]:{content:JSON.stringify(packed.meta)}};packed.chunks.forEach((c,i)=>files[chunkName(i)]={content:c});for(let i=packed.chunks.length;i<(m?.chunks||0);i++)files[chunkName(i)]=null;
 ensure();if((await store.load())?.revision!==local.revision)throw Error('O vídeo local mudou durante o envio. Tente novamente.');
 if(path)await adapter.request(path,{method:'PATCH',body:{files}});
 else{const created=await adapter.request('/gists',{method:'POST',body:{public:false,description:'Retomar · vídeo criptografado',files}});if(created.public!==false)throw Error('O destino do vídeo não é secreto.');const id=parseGistId(created.id);if(!id)throw Error('Destino de vídeo inválido.');path='/gists/'+id;ensure();if(linkedVideo(await adapter.request(rootPath))!==linked)throw Error('Outro aparelho enviou um vídeo. Confira novamente.');await adapter.request(rootPath,{method:'PATCH',body:{files:{[VIDEO_LINK]:{content:JSON.stringify({format:'retomar-video-link-v1',id})}}}});}
 const verified=await unpackVideo(await adapter.request(path),token);ensure();if(linkedVideo(await adapter.request(rootPath))!==path.split('/').at(-1))throw Error('O vídeo vinculado mudou durante a conferência.');if(verified?.revision!==local.revision)throw Error('O envio do vídeo ainda não foi confirmado.');return store.save({...local,dirty:false,base:gistId+':'+local.revision},local.revision);
}

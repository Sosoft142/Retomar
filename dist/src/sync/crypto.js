import {migrateState,validateState,APP_ID} from '../domain.js';
import {canonical} from './merge.js';
export const ENVELOPE_FORMAT='retomar-gist-encrypted-v1';
const ITERATIONS=310000,MAX_PLAINTEXT=650000,MAX_ENVELOPE=950000;
const encoder=new TextEncoder();
const b64=bytes=>{let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text)};
const unb64=text=>{if(typeof text!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(text)||text.length%4)throw Error('Envelope criptografado inválido.');return Uint8Array.from(atob(text),c=>c.charCodeAt(0))};
async function derive(secret,salt,iterations){if(typeof secret!=='string'||secret.length<12||secret.length>1024)throw Error('Use uma senha de sincronização com pelo menos 12 caracteres.');if(!globalThis.crypto?.subtle)throw Error('A criptografia exige um navegador atualizado em conexão HTTPS.');const material=await crypto.subtle.importKey('raw',encoder.encode(secret),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function sealPayload(payload,secret,format,label){const bytes=encoder.encode(canonical(payload));if(bytes.length>MAX_PLAINTEXT)throw Error(label+' excede o limite de sincronização desta versão (650 KB). Exporte um backup.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(secret,salt,ITERATIONS);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);return JSON.stringify({format,appId:APP_ID,algorithm:'AES-GCM-256',kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(encrypted))})}
async function unsealPayload(text,secret,format){
  if(typeof text!=='string'||text.length>MAX_ENVELOPE)throw Error('O arquivo remoto excede o limite ou está incompleto.');let e;try{e=JSON.parse(text)}catch{throw Error('O arquivo remoto não é um JSON válido.')}
  if(!e||e.format!==format||e.appId!==APP_ID||e.algorithm!=='AES-GCM-256'||e.kdf!=='PBKDF2-SHA256'||!Number.isInteger(e.iterations)||e.iterations<100000||e.iterations>1000000)throw Error('O formato criptografado não é compatível com o Retomar.');
  const salt=unb64(e.salt),iv=unb64(e.iv),ciphertext=unb64(e.ciphertext);if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw Error('Envelope criptografado inválido.');let plain;
  try{const key=await derive(secret,salt,e.iterations);plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,ciphertext)}catch(err){if(err.name==='OperationError'){const error=Error('A senha ou o token não abriu este backup. Confira a chave usada no outro aparelho.');error.code='DECRYPT_FAILED';throw error}throw err}
  if(plain.byteLength>MAX_PLAINTEXT)throw Error('O arquivo remoto excede o limite de sincronização.');let state;try{state=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain))}catch{throw Error('O conteúdo descriptografado é inválido.')}return state;
}

export const BIKE_ENVELOPE_FORMAT='retomar-bike-history-encrypted-v1';
export const sealState=(state,secret)=>sealPayload(validateState(state),secret,ENVELOPE_FORMAT,'O planejamento');
export const unsealState=async(text,secret)=>migrateState(await unsealPayload(text,secret,ENVELOPE_FORMAT));
export const sealBikeHistory=(history,secret)=>sealPayload(history,secret,BIKE_ENVELOPE_FORMAT,'O histórico da bicicleta');
export const unsealBikeHistory=(text,secret)=>unsealPayload(text,secret,BIKE_ENVELOPE_FORMAT);
const APPEARANCE_FORMAT='retomar-appearance-encrypted-v1';
export const sealAppearance=(data,secret)=>sealPayload(data,secret,APPEARANCE_FORMAT,'A aparência');
export const unsealAppearance=(text,secret)=>unsealPayload(text,secret,APPEARANCE_FORMAT);
const GYM_FORMAT='retomar-academia-encrypted-v1';
export const sealGym=(data,secret)=>sealPayload(data,secret,GYM_FORMAT,'A Academia');
export const unsealGym=(text,secret)=>unsealPayload(text,secret,GYM_FORMAT);

const BIKE_SETTINGS_FORMAT='retomar-bike-settings-encrypted-v1';
export const sealBikeSettings=(data,secret)=>sealPayload(data,secret,BIKE_SETTINGS_FORMAT,'As configurações da bicicleta');
export const unsealBikeSettings=(text,secret)=>unsealPayload(text,secret,BIKE_SETTINGS_FORMAT);

const PERSONALIZATION_FORMAT='retomar-preferences-encrypted-v1';
export const sealPersonalization=(data,secret)=>sealPayload(data,secret,PERSONALIZATION_FORMAT,'As preferências');
export const unsealPersonalization=(text,secret)=>unsealPayload(text,secret,PERSONALIZATION_FORMAT);

const NOTICES_FORMAT='retomar-push-profile-v1';
export const sealNotices=(data,secret)=>sealPayload(data,secret,NOTICES_FORMAT,'O perfil de avisos');
export const unsealNotices=(text,secret)=>unsealPayload(text,secret,NOTICES_FORMAT);

const BACKGROUND_FORMAT='retomar-backgrounds-encrypted-v1';
export const sealBackgrounds=(data,secret)=>sealPayload(data,secret,BACKGROUND_FORMAT,'Os fundos');
export const unsealBackgrounds=(text,secret)=>unsealPayload(text,secret,BACKGROUND_FORMAT);

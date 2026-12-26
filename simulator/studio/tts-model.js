/* Synthesis client and deterministic subtitle/audio alignment. */
(function(root){
'use strict';
const voices=[
 ['en_US-ryan-medium','Inglês (EUA) · Ryan'],
 ['en_US-amy-medium','Inglês (EUA) · Amy'],
 ['pt_BR-faber-medium','Português (Brasil) · Faber']
];
let worker=null,pending=null,serial=0;
function reset(error){
 if(worker)worker.terminate();worker=null;
 if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(error);}
}
function cancel(){reset(Error('Geração cancelada.'));}
function ensureWorker(){
 if(worker)return worker;
 worker=new Worker('tts-worker.js?v=11');
 worker.onmessage=({data:m})=>{
  if(!pending||m.id!==pending.id)return;
  if(m.kind==='progress'){pending.progress(m.text);return;}
  if(m.kind==='error'){reset(Error(m.text));return;}
  if(m.kind==='done'){const p=pending;pending=null;clearTimeout(p.timer);p.resolve(m);}
 };
 worker.onerror=e=>reset(Error(e.message||'Falha ao carregar o motor de voz.'));
 return worker;
}
async function synthesize(text,voice,progress=()=>{},style='alien',intensity=100){
 if(pending)throw Error('Já existe uma voz sendo gerada.');
 if(!voices.some(v=>v[0]===voice))throw Error('Voz inválida.');
 if(!['alien','natural'].includes(style)||!Number.isFinite(intensity)||intensity<0||intensity>150)throw Error('Estilo de voz inválido.');
 if(typeof text!=='string'||!text.trim()||text.length>1800)throw Error('Escreva uma legenda de até 1800 caracteres.');
 const w=ensureWorker();
 const a=await new Promise((resolve,reject)=>{
  const id=++serial,timer=setTimeout(()=>reset(Error('Tempo limite do sintetizador. Verifique a conexão e tente novamente.')),300000);
  pending={id,resolve,reject,progress,timer};w.postMessage({id,text,voice,style,intensity});
 });
 if(!(a.wav instanceof ArrayBuffer)||!Number.isFinite(a.duration)||a.duration<=0)throw Error('O áudio não foi gerado.');
 const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(new Blob([a.wav],{type:'audio/wav'}));});
 return {src,duration:a.duration,voice,text,style,intensity};
}
function subtitles(clips){return clips.map((c,index)=>({c,index})).filter(({c})=>c.kind==='subtitle'&&c.text.trim()).sort((a,b)=>a.c.at-b.c.at||a.index-b.index);}
function align(shot,clips,generated){
 const textClips=clips.map(c=>({...c})),audioClips=[];let cursor=0;
 const wanted=subtitles(textClips);
 if(!wanted.length||wanted.length!==generated.length)throw Error('As legendas foram alteradas.');
 for(let i=0;i<wanted.length;i++){
  const {c,index}=wanted[i],a=generated[i];
  if(a.index!==index||a.text!==c.text||!Number.isFinite(a.duration)||a.duration<=0||typeof a.src!=='string'||!a.src.startsWith('data:audio/wav;base64,'))throw Error('Áudio inválido ou fora de sincronia.');
  const at=Math.ceil(Math.max(c.at,cursor)*100-1e-7)/100,length=Math.ceil(a.duration*100)/100;
  cursor=at+length;
  if(cursor>600.000001)throw Error('A narração ultrapassaria 600 segundos na cena.');
  textClips[index]={...c,at,length};
  audioClips.push({src:a.src,offset:0,length:a.duration,at,gain:1,label:c.text,ttsVoice:a.voice,ttsText:c.text,ttsStyle:a.style||'natural',ttsIntensity:a.intensity??100});
 }
 const result={...shot,textClips,audioClips,seconds:Math.min(600,Math.max(shot.seconds,Math.ceil(cursor-1e-7))),voiceNeedsUpdate:false};
 delete result.audio;delete result.cue;return result;
}
const api={voices,subtitles,align,synthesize,cancel};
if(typeof module!=='undefined')module.exports=api;else root.CSNarration=api;
})(typeof window!=='undefined'?window:globalThis);

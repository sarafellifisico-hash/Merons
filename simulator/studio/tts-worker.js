/* Text-to-speech runs in a dedicated worker; only model assets are downloaded.
   Piper phonemizer and ONNX Runtime Web are version-pinned. No text is sent to a server. */
'use strict';
importScripts('tts-effects.js?v=11');
const ONNX='https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/';
const PHON='https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
const MODELS='https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';
const VOICES={
  'en_US-ryan-medium':'en/en_US/ryan/medium/en_US-ryan-medium.onnx',
  'en_US-amy-medium':'en/en_US/amy/medium/en_US-amy-medium.onnx',
  'pt_BR-faber-medium':'pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx'
};
let ready=false,phonData=null,phonWasm=null,engine=null;
const progress=(id,text)=>postMessage({id,kind:'progress',text});
async function getAsset(url,id,label){
  let cache;
  try{cache=await caches.open('tuidg-piper-assets-v1');const hit=await cache.match(url);if(hit)return await hit.arrayBuffer();}catch{}
  progress(id,label);
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error(label+' (HTTP '+response.status+')');
  if(cache){try{await cache.put(url,response.clone());}catch{}}
  return response.arrayBuffer();
}
async function init(id){
  if(!ready){
    progress(id,'Carregando motor de voz Piper…');
    importScripts(ONNX+'ort.wasm.min.js',PHON+'.js');
    if(!self.ort||typeof createPiperPhonemize!=='function')throw Error('Motor de voz indisponível.');
    ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=ONNX;
    ready=true;
  }
  if(!phonData||!phonWasm){
    [phonData,phonWasm]=await Promise.all([getAsset(PHON+'.data',id,'Baixando dicionário de pronúncia…'),getAsset(PHON+'.wasm',id,'Baixando sintetizador…')]);
  }
}
async function model(voice,id){
  if(engine?.voice===voice)return engine;
  if(engine){await engine.session.release();engine=null;}
  const url=MODELS+VOICES[voice];
  const [cfg,weights]=await Promise.all([getAsset(url+'.json',id,'Carregando configuração da voz…'),getAsset(url,id,'Baixando modelo da voz (primeiro uso)…')]);
  const config=JSON.parse(new TextDecoder().decode(cfg));
  progress(id,'Inicializando modelo de voz…');
  return engine={voice,config,session:await ort.InferenceSession.create(weights,{executionProviders:['wasm']})};
}
function splitText(text){
  const sentences=text.trim().match(/[^.!?]+[.!?]*|[.!?]+/g)||[text];
  const chunks=[];let part='';
  for(const sentence of sentences){
    const words=sentence.trim().split(/\s+/);
    for(const word of words){
      if(!word)continue;
      if(part&&(part.length+word.length+1>260)){chunks.push(part);part='';}
      if(word.length>260){
        if(part){chunks.push(part);part='';}
        for(let i=0;i<word.length;i+=260)chunks.push(word.slice(i,i+260));
      }else part+=(part?' ':'')+word;
    }
    if(part){chunks.push(part);part='';}
  }
  return chunks.filter(Boolean);
}
async function phonemes(text,lang){
  const records=[],errors=[];
  const module=await createPiperPhonemize({
    noInitialRun:true,
    wasmBinary:new Uint8Array(phonWasm),
    getPreloadedPackage:()=>phonData.slice(0),
    locateFile:filename=>filename.endsWith('.wasm')?PHON+'.wasm':filename.endsWith('.data')?PHON+'.data':filename,
    print:line=>{try{const r=JSON.parse(line);if(Array.isArray(r.phoneme_ids))records.push(r.phoneme_ids);}catch{}},
    printErr:line=>errors.push(String(line))
  });
  module.callMain(['-l',lang,'--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data']);
  if(!records.length)throw Error('Não foi possível converter a pronúncia. '+errors.slice(-1).join(''));
  return records;
}
async function infer(e,ids){
  const inf=e.config.inference;
  const feeds={
    input:new ort.Tensor('int64',BigInt64Array.from(ids,x=>BigInt(x)),[1,ids.length]),
    input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),
    scales:new ort.Tensor('float32',Float32Array.of(inf.noise_scale,inf.length_scale,inf.noise_w),[3])
  };
  if(e.session.inputNames.includes('sid'))feeds.sid=new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
  const out=await e.session.run(feeds),first=out.output||out[e.session.outputNames[0]];
  if(!first?.data?.length)throw Error('O sintetizador não retornou amostras.');
  return Float32Array.from(first.data);
}
function wav(segments,rate){
  const gap=Math.round(rate*.11),n=segments.reduce((sum,x)=>sum+x.length,0)+Math.max(0,segments.length-1)*gap;
  if(!n||n/rate>600)throw Error('Narração muito longa para uma cena.');
  const b=new ArrayBuffer(44+n*2),v=new DataView(b),str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
  str(0,'RIFF');v.setUint32(4,36+n*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,n*2,true);
  let at=44;for(const segment of segments){for(const x of segment){const p=Math.max(-1,Math.min(1,Number.isFinite(x)?x:0));v.setInt16(at,Math.round(p*(p<0?32768:32767)),true);at+=2;}at+=gap*2;}
  return {wav:b,duration:n/rate};
}
self.onmessage=async({data:{id,text,voice,style='alien',intensity=100}})=>{
  try{
    if(!Object.hasOwn(VOICES,voice)||typeof text!=='string'||!text.trim()||text.length>1800)throw Error('Texto ou voz inválidos.');
    await init(id);const e=await model(voice,id),segments=[],chunks=splitText(text);
    for(let i=0;i<chunks.length;i++){
      progress(id,'Sintetizando trecho '+(i+1)+' / '+chunks.length+'…');
      for(const ids of await phonemes(chunks[i],e.config.espeak.voice))segments.push(await infer(e,ids));
    }
    if(!['alien','natural'].includes(style)||!Number.isFinite(intensity)||intensity<0||intensity>150)throw Error('Estilo de voz inválido.');
    if(style==='alien')progress(id,'Aplicando timbre Alien TUIDG…');
    const rate=e.config.audio.sample_rate,processed=CSAlienVoice.process(segments,rate,style,intensity);
    const a=wav(processed,rate);postMessage({id,kind:'done',...a},[a.wav]);
  }catch(error){postMessage({id,kind:'error',text:error?.message||String(error)});}
};

/* Render a native cinematic timeline to exact, independently timed frames.
 * No real-time playback, audio output, captureStream or requestAnimationFrame. */
(function(root){
'use strict';
const RATE=48000,CHANNELS=2,MAX_SECONDS=1800,MAX_BYTES=1500e6;
const abort=signal=>{if(signal?.aborted)throw new DOMException('Offline export cancelled.','AbortError');};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cooperate=()=>typeof scheduler!=='undefined'&&scheduler.yield?scheduler.yield():sleep(0);
const copyBytes=b=>b?new Uint8Array(b instanceof ArrayBuffer?b:b.buffer,b.byteOffset||0,b.byteLength).slice():null;
function framePlan(seconds,fps){
 const total=Math.ceil(seconds*fps-1e-8);
 if(!(seconds>0&&seconds<=MAX_SECONDS&&[24,30].includes(fps)&&Number.isSafeInteger(total)))throw Error('Offline export supports 24/30 fps and up to 30 minutes per export.');
 return {total,at(i){if(i<0||i>=total)throw Error('Frame index outside export.');const start=Math.round(i*1e6/fps),end=Math.min(Math.round(seconds*1e6),Math.round((i+1)*1e6/fps));return {timestamp:start,duration:end-start,time:i/fps};}};
}
function narrationPlan(rows,range){
 return rows.flatMap(({s,start,end})=>{
  if(!s.audio)return [];
  const a=s.audio,from=Math.max(start,range.start),skip=from-start;
  const duration=Math.min(a.length-skip,end-from,range.end-from);
  return duration>0?[{src:a.src,offset:a.offset+skip,when:from-range.start,duration}]:[];
 });
}
function bitrate(width,height,fps){
 return Math.min(18000000,Math.max(1500000,Math.round(width*height*fps*.095)));
}
function canRender(){return typeof VideoEncoder==='function'&&typeof VideoFrame==='function';}
async function supported(Encoder,config){
 if(typeof Encoder!=='function')return false;
 try{return (await Encoder.isConfigSupported(config)).supported;}catch{return false;}
}
async function selectCodecs(width,height,fps,hasAudio,format='auto'){
 if(!canRender())throw Error('Offline video encoding requires WebCodecs in a secure, supported browser. Try an updated Chrome or Edge, or select Real-time recording.');
 if(hasAudio&&(typeof AudioEncoder!=='function'||typeof AudioData!=='function'))throw Error('Offline narration requires AudioEncoder and AudioData. Use an updated Chrome or Edge, or select Real-time recording.');
 const base={width,height,framerate:fps,bitrate:bitrate(width,height,fps),bitrateMode:'variable',latencyMode:'realtime'};
 const level=height<=720?'1f':height<=1080?'28':height<=1440?'32':'33';
 const audioBase={sampleRate:RATE,numberOfChannels:CHANNELS,bitrate:128000};
 const containers=format==='auto'?['mp4','webm']:[format];
 for(const type of containers){
  const a=hasAudio?{...audioBase,codec:type==='mp4'?'mp4a.40.2':'opus',...(type==='mp4'?{aac:{format:'aac'}}:{})}:null;
  if(a&&!await supported(AudioEncoder,a))continue;
  const configs=type==='mp4'?
   ['42E0','4200','4D00','6400'].flatMap(profile=>[{...base,codec:'avc1.'+profile+level,avc:{format:'avc'},hardwareAcceleration:'prefer-hardware'},{...base,codec:'avc1.'+profile+level,avc:{format:'avc'},hardwareAcceleration:'no-preference'}]):
   [{...base,codec:'vp09.00.'+(height<=720?'31':height<=1080?'40':height<=1440?'50':'51')+'.08'},{...base,codec:'vp8'}];
  for(const v of configs)if(await supported(VideoEncoder,v))return {type,video:v,audio:a};
 }
 throw Error('No supported '+(format==='auto'?'MP4 or WebM':format.toUpperCase())+' encoder combination for this resolution and sound. Try HD, another format, or Real-time recording.');
}
async function mixNarration(plan,seconds,signal){
 const Context=root.OfflineAudioContext||root.webkitOfflineAudioContext;
 if(!Context)throw Error('Offline audio processing is not available in this browser.');
 const context=new Context(CHANNELS,Math.max(1,Math.round(seconds*RATE)),RATE),cache=new Map();
 for(const clip of plan){
  abort(signal);
  if(!cache.has(clip.src)){
   cache.set(clip.src,fetch(clip.src,{signal}).then(r=>{if(!r.ok)throw Error('Narration file not found.');return r.arrayBuffer();}).then(data=>context.decodeAudioData(data)));
  }
 }
 await Promise.all(cache.values());
 for(const clip of plan){
  abort(signal);const buffer=await cache.get(clip.src),span=Math.min(clip.duration,buffer.duration-clip.offset);
  if(!(span>0))throw Error('Narration offset is beyond the attached recording.');
  const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);source.start(clip.when,clip.offset,span);
 }
 const mixed=await context.startRendering();abort(signal);return mixed;
}
function makeCollector(config,Codec,signal,budget){
 let error=null,description=null,samples=[],bytes=0,signature=null,closed=false;
 const encoder=new Codec({
  output(chunk,metadata){
   try{
    if(signal?.aborted)return;
    const raw=copyBytes(metadata?.decoderConfig?.description);if(raw?.byteLength){
     const key=Array.from(raw).join(',');if(signature!==null&&signature!==key)throw Error('Encoder configuration changed during rendering. Choose a different format or resolution.');
     signature=key;description=raw;
    }
    const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
    bytes+=data.byteLength;budget.bytes+=data.byteLength;if(budget.bytes>MAX_BYTES)throw Error('Encoded video exceeds 1.5 GB. Use a smaller resolution or shorter export range.');
    samples.push({data,timestamp:chunk.timestamp,duration:chunk.duration,key:chunk.type==='key'});
   }catch(e){error=e;}
  },error(e){error=e;}
 });
 function close(){if(closed)return;closed=true;try{if(encoder.state!=='closed')encoder.close();}catch{}signal?.removeEventListener('abort',close);}
 function check(){abort(signal);if(error)throw error;}
 try{encoder.configure(config);}catch(e){close();throw e;}
 signal?.addEventListener('abort',close,{once:true});
 return {encoder,check,close,async drain(limit){while(encoder.encodeQueueSize>=limit){check();await sleep(4);}check();},
  async finish(){check();await encoder.flush();check();return {samples,description,bytes};}};
}
async function encodeAudio(mix,config,signal,budget,progress){
 const collector=makeCollector(config,AudioEncoder,signal,budget),step=config.codec==='opus'?960:1024,pcm=Array.from({length:CHANNELS},(_,i)=>mix.getChannelData(i));
 try{
  for(let i=0;i<mix.length;i+=step){
   await collector.drain(12);
   const count=Math.min(step,mix.length-i),planes=new Float32Array(count*CHANNELS);
   pcm.forEach((ch,j)=>planes.set(ch.subarray(i,i+count),j*count));
   const packet=new AudioData({format:'f32-planar',sampleRate:RATE,numberOfFrames:count,numberOfChannels:CHANNELS,timestamp:Math.round(i*1e6/RATE),data:planes});
   try{collector.encoder.encode(packet);}finally{packet.close();}
   if(i%(step*64)===0){progress?.(i/mix.length);await cooperate();}
  }
  const result=await collector.finish();
  if(!result.samples.length)throw Error('Narration encoder returned no audio.');
  return {...result,rate:RATE,channels:CHANNELS,codec:config.codec};
 }finally{collector.close();}
}
async function render(options){
 const {canvas,seconds,fps,signal,drawFrame,onProgress=()=>{},codecs,narration=[]}=options;
 const plan=framePlan(seconds,fps),budget={bytes:0};
 abort(signal);
 const settings=codecs||await selectCodecs(canvas.width,canvas.height,fps,narration.length>0,options.format);
 let audio=null;
 if(narration.length){
  onProgress({stage:'audio',fraction:0,format:settings.type});
  const mixed=await mixNarration(narration,seconds,signal);
  audio=await encodeAudio(mixed,settings.audio,signal,budget,p=>onProgress({stage:'audio',fraction:p,format:settings.type}));
 }
 abort(signal);
 const collector=makeCollector(settings.video,VideoEncoder,signal,budget);
 try{
  let lastYield=performance.now(),lastProgress=0;
  for(let i=0;i<plan.total;i++){
   await collector.drain(5);
   const frame=plan.at(i);
   drawFrame(frame.time,i,plan.total);
   const vf=new VideoFrame(canvas,{timestamp:frame.timestamp,duration:frame.duration});
   try{collector.encoder.encode(vf,{keyFrame:i%(fps*2)===0});}finally{vf.close();}
   if(i===0||i===plan.total-1||performance.now()-lastProgress>125){
    lastProgress=performance.now();onProgress({stage:'video',fraction:(i+1)/plan.total,done:i+1,total:plan.total,format:settings.type});
   }
   if(performance.now()-lastYield>22){await cooperate();lastYield=performance.now();}
  }
  const result=await collector.finish();
  const {samples}=result;
  const timestamps=new Set(samples.map(s=>s.timestamp));
  if(samples.length!==plan.total||timestamps.size!==plan.total||Array.from({length:plan.total},(_,i)=>plan.at(i).timestamp).some(t=>!timestamps.has(t)))throw Error('The encoder dropped or duplicated frames. Try another format, lower resolution, or frame rate.');
  // For WebM SimpleBlocks, reject reordering rather than silently corrupting decoding.
  if(settings.type==='webm'&&samples.some((s,i)=>i>0&&s.timestamp<samples[i-1].timestamp))throw Error('WebM encoder reordered frames. Select MP4 or another resolution.');
  onProgress({stage:'mux',fraction:1,format:settings.type});await cooperate();abort(signal);
  const video={...result,width:canvas.width,height:canvas.height,fps,codec:settings.video.codec};
  const mux=root.StudioMux||(typeof require==='function'?require('./offline-mux.js'):null);
  const blob=settings.type==='mp4'?mux.muxMp4(video,audio,seconds):mux.muxWebM(video,audio,seconds);
  abort(signal);
  return {blob,format:settings.type,frames:plan.total,seconds,hasAudio:!!audio};
 }finally{collector.close();}
}
const api={framePlan,narrationPlan,selectCodecs,render,canRender,bitrate};
if(typeof module!=='undefined')module.exports=api;else root.StudioOffline=api;
})(typeof window!=='undefined'?window:globalThis);

'use strict';
const $=id=>document.getElementById(id);
const T=StudioTimeline,{presets,presetOrder,presetShots,sceneNames,sceneFiles,catalogue,duration,sample}=T;
const canvas=$('film'),ctx=canvas.getContext('2d',{alpha:false});
const G=GeometricFoundations,O=StudioOffline,E=StudioEditor,F=StudioFreeRenderer;
const sequence=$('sequence'),resolution=$('resolution'),fps=$('fps'),seek=$('seek');
const copy=x=>JSON.parse(JSON.stringify(x));
let shots=[],selected=0,position=0,playing=false,preparing=false,actionVersion=0,viewVersion=0,raf=0,lastFrame=-Infinity,rangeEnd=0,clockOrigin=0,clockStart=0,clockAudio=false;
let offlineJob=null;
let recorder=null,stream=null,chunks=[],recordedFrames=0,recordStarted=0,generatedUrl=null,exportFailed=false;
let audioCtx=null,audioBus=null,audioDestination=null,activeSources=[],audioBuffers=new Map(),engines=new Map(),lastActive=-1;
const status=s=>{$('status').textContent=s;};
const fmt=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+Math.floor(s%60).toString().padStart(2,'0');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const startOf=i=>shots.slice(0,i).reduce((a,s)=>a+s.seconds,0);
const current=()=>shots[selected];
const busy=()=>playing||preparing||!!recorder||!!offlineJob;
const shotHasCamera=s=>Array.isArray(s?.yaw);
const shotMin=s=>E.shotMin(s);
for(const id of presetOrder){const option=document.createElement('option');option.value=id;option.textContent=presets[id].name;sequence.append(option);}
const groups=new Map();
catalogue.forEach((s,i)=>{
 const groupName=s.scene==='card'?'Cinematic title cards':s.scene==='foundations'?'Geometric Foundations':'Native Meronic simulators';
 if(!groups.has(groupName)){const group=document.createElement('optgroup');group.label=groupName;groups.set(groupName,group);$('catalogue').append(group);}
 const op=document.createElement('option');op.value=i;op.textContent=s.scene==='foundations'?s.name:sceneNames[s.scene]+' · '+s.name;groups.get(groupName).append(op);
});
function buttons(){
 const locked=busy();
 for(const el of [sequence,resolution,fps,$('scope'),$('export-mode'),$('export-format'),seek,$('narration'),$('subtitles'),$('titles'),$('catalogue'),$('add-shot'),$('save-project'),$('load-project'),$('export-srt'),...document.querySelectorAll('.direction input,.direction textarea,.direction select,.direction button,.shot button,.segment')])el.disabled=locked;
 $('restart').disabled=locked;$('play').disabled=preparing||!!recorder||!!offlineJob;
 $('play').textContent=playing?'Ⅱ Pausar':'▶ Assistir';
 const offline=$('export-mode').value==='offline';
 $('format-field').hidden=!offline;
 $('record').disabled=locked||(!offline&&(!window.MediaRecorder||!canvas.captureStream));
 $('record').textContent=offlineJob?'Renderizando…':recorder?'● Gravando':offline?'Gerar vídeo':'● Gravar vídeo';
 $('record').classList.toggle('render-mode',offline);$('record').classList.toggle('active',!!recorder||!!offlineJob);$('stop').hidden=!recorder;
 $('delete-shot').disabled=locked||shots.length<=1;$('move-up').disabled=locked||selected===0;$('move-down').disabled=locked||selected===shots.length-1;
 $('remove-audio').disabled=locked||!E.audioClips(current()||{}).length;window.CSEditor?.lock(locked);
}
function updateClock(){
 seek.value=position;$('clock').textContent=fmt(position)+' / '+fmt(duration(shots));
 const idx=sample(shots,position).index;window.CSEditor?.clock();
 if(idx!==lastActive){lastActive=idx;
 for(const el of document.querySelectorAll('.shot,.segment'))el.classList.toggle('active',+el.dataset.index===idx);}
}
function showNotice(message){$('notice').textContent=message;$('notice').hidden=false;}
function clearNotice(){$('notice').hidden=true;}
function drawList(){
 const holder=$('shots'),timeline=$('timeline');holder.replaceChildren();timeline.replaceChildren();
 shots.forEach((s,i)=>{
  const el=document.createElement('div');el.className='shot';el.dataset.index=i;el.classList.toggle('selected',i===selected);
  const b=document.createElement('button');b.textContent=s.name;const sub=document.createElement('span');sub.textContent=sceneNames[s.scene]+(E.audioClips(s).length?(s.voiceNeedsUpdate?' · voz a atualizar':' · voz'):'');b.append(sub);b.onclick=()=>selectShot(i);b.title='Select '+s.name;
  const time=document.createElement('span');time.className='time';time.textContent=s.seconds+'s';el.append(b,time);holder.append(el);
  const seg=document.createElement('button');seg.className='segment';seg.dataset.index=i;seg.dataset.scene=s.scene;seg.classList.toggle('selected',i===selected);seg.style.flex=s.seconds+' 1 0';seg.textContent=s.name;seg.title=fmt(startOf(i))+' · '+s.name;seg.setAttribute('aria-label',seg.title);seg.onclick=()=>selectShot(i);timeline.append(seg);
 });
 window.CSEditor?.timeline();seek.max=duration(shots);position=clamp(position,0,duration(shots));$('total').textContent=fmt(duration(shots));lastActive=-1;updateClock();buttons();
}
function inspector(){
 const s=current();if(!s)return;
 $('shot-number').textContent=(selected+1)+' / '+shots.length;
 $('name').value=s.name;$('caption').value=s.caption||'';$('seconds').value=s.seconds;$('seconds').min=shotMin(s);
 $('transition').value=s.transition||'cut';$('transcript').value=s.cue?.text||'';
 $('camera-fields').hidden=!shotHasCamera(s);$('zoom').value=s.zoomAdjust||1;$('angle').value=s.angleAdjust||0;updateDirection();
 drawParameters(s);drawKeyframes(s);window.CSEditor?.inspector(s);
 const clips=E.audioClips(s);$('audio-info').textContent=clips.length?clips.length+' trecho(s) de narração · '+clips.reduce((sum,a)=>sum+a.length,0).toFixed(1)+' s':'Nenhuma narração nesta cena';
 buttons();
}
function nativeField(holder,label,value,config,apply){
 const box=document.createElement('div'),lab=document.createElement('label'),input=document.createElement(config.options?'select':'input');
 lab.textContent=label;input.setAttribute('aria-label',label);
 if(config.options){for(const [v,name] of config.options){const opt=document.createElement('option');opt.value=v;opt.textContent=name;input.append(opt);}}
 else{input.type='number';input.min=config.min;input.max=config.max;input.step=config.step||1;}
 input.value=value;input.onchange=()=>{const n=Number(input.value);let v=config.options?input.value:clamp(Number.isFinite(n)?n:config.min,config.min,config.max);apply(v);updateShot();};
 box.append(lab,input);holder.append(box);
}
function drawParameters(s){
 const holder=$('parameters');holder.replaceChildren();holder.hidden=s.scene==='card'||!!s.ciExpansion||!!s.growthFlight||!!s.isomerComparison||!!s.editMode||Array.isArray(s.events);if(s.editMode||Array.isArray(s.events))return;
 const grid=document.createElement('div');grid.className='parameter-grid';holder.append(grid);
 const option=(label,key,values)=>nativeField(grid,label,s[key],{options:values},v=>s[key]=v);
 const number=(label,key,min,max,step=1)=>nativeField(grid,label,s[key],{min,max,step},v=>s[key]=v);
 if(s.scene==='foundations'){
  nativeField(grid,'Concept',''+s.mode,{options:Object.entries(G.modes).map(([key,info])=>[key,info.name])},v=>{
   const previous=G.modes[s.mode];if(s.name===previous?.name)s.name=G.modes[v].name;if(s.caption===previous?.caption)s.caption=G.modes[v].caption;s.mode=v;
  });
 }else if(s.scene==='rotating'){
  option('Interaction','mode',[['attraction','Attraction'],['repulsion','Repulsion']]);
  for(let i=0;i<2;i++)nativeField(grid,i===0?'Distance start (Dm)':'Distance end (Dm)',s.distance[i],{min:1,max:96,step:1},v=>s.distance[i]=v);
 }else if(s.scene==='builder'){
  if(s.mass)number('Number of Metalphas','mass',1,303);
  else if(!s.ciExpansion){number('Compalphas start','from',1,12);nativeField(grid,'Compalphas end',s.count,{min:1,max:12,step:1},v=>{s.count=v;if(v!==12)delete s.completeSurface;});}
 }else if(s.scene==='diagrams'||s.scene==='cyclical'){
  if(s.scene==='diagrams')option('Diagram','mode',[['compalphas','Compalphas'],['magnets','Magnets'],['triad','Alpha Triad']]);
  number('Amplitude (°)','amplitude',0,s.mode==='triad'?60:70,1);number('Frequency (Hz)','frequency',.1,8,.1);
 }else if(s.scene==='current'){
  option('Current','mode',[['ac','AC'],['dc+','DC positive'],['dc-','DC negative']]);number('Rotor RPM','rpm',1,120);
 }else if(s.scene==='slit'){
  option('Screen point','mode',[['1','Point 1'],['2','Point 2'],['3','Point 3'],['all','All points']]);
 }
}
function drawKeyframes(s){
 const grid=$('keyframes');grid.className='parameter-grid';grid.replaceChildren();
 if(!shotHasCamera(s))return;
 for(const [key,name,min,max,step] of [['yaw','Orbit',-360,360,5],['pitch','Tilt',-75,75,5],['zoom','Distance',.5,3,.05]]){
  for(let i=0;i<2;i++)nativeField(grid,name+(i?' end':' start')+(key==='zoom'?' ×':' °'),key==='zoom'?s[key][i]:Math.round(s[key][i]*180/Math.PI),{min,max,step},v=>s[key][i]=key==='zoom'?v:v*Math.PI/180);
 }
}
function updateDirection(){$('zoom-value').textContent=Math.round(+$('zoom').value*100)+'%';$('angle-value').textContent=$('angle').value+'°';}
function selectShot(i){if(busy())return;window.CSEditor?.changed();selected=clamp(i,0,shots.length-1);position=startOf(selected);drawList();inspector();preview();}
function choose(){
 if(busy())return;clearEngines();shots=presetShots(sequence.value);selected=0;position=0;drawList();inspector();preview();status('Projeto aberto · '+shots.length+' cenas · '+fmt(duration(shots)));window.CSEditor?.loaded(presets[sequence.value].name);
}
function clearEngines(){F.release();viewVersion++;for(const e of engines.values())e.frame.remove();engines.clear();}
function engineFor(scene){
 if(scene==='card')return Promise.resolve(null);
 if(scene==='foundations')return Promise.resolve(G);
 if(scene==='free')return Promise.resolve(F);
 if(engines.has(scene))return engines.get(scene).promise;
 const w=canvas.width,h=canvas.height,frame=document.createElement('iframe');frame.title=sceneNames[scene]+' native renderer';frame.style.width=w+'px';frame.style.height=h+'px';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
 const entry={frame,adapter:null,promise:null};
 entry.promise=new Promise((resolve,reject)=>{
  let tries=0;
  const fail=message=>{frame.remove();if(engines.get(scene)===entry)engines.delete(scene);reject(new Error(message));};
  const poll=()=>{
   if(!frame.isConnected){reject(new Error('Renderer was released.'));return;}
   try{
    if(frame.contentWindow.MeronicCinema){entry.adapter=frame.contentWindow.MeronicCinema;resolve(entry.adapter);return;}
    const fallback=frame.contentDocument?.querySelector('#fallback.visible');
    if(fallback){fail(sceneNames[scene]+': WebGL is not available. Enable hardware acceleration in your browser.');return;}
   }catch{}
   if(++tries<80)setTimeout(poll,200);else fail(sceneNames[scene]+': original renderer did not start. Check WebGL or reload.');
  };
  frame.src='../scenes/'+sceneFiles[scene]+'?cinema=1&v=9';$('engine').append(frame);setTimeout(poll,100);
 });
 engines.set(scene,entry);return entry.promise;
}
function wrapLines(t,max,context=ctx){
 let result=[],line='';for(const word of String(t).split(/\s+/)){if(!word)continue;const next=line?line+' '+word:word;if(line&&context.measureText(next).width>max){result.push(line);line=word;}else line=next;}if(line)result.push(line);return result;
}
function drawText(t,x,y,max,step,context=ctx){const lines=wrapLines(t,max,context);for(const line of lines){context.fillText(line,x,y,max);y+=step;}return y;}
function shotSample(){
 const s=sample(shots,position);const raw=shots[s.index];return sample(shots,position,{zoom:raw.zoomAdjust||1,angle:(raw.angleAdjust||0)*Math.PI/180});
}
function paint(s,adapter,out=ctx,offlineEnd=null){
 const ctx=out,w=ctx.canvas.width,h=ctx.canvas.height,u=h/1080;
 const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#050b17');bg.addColorStop(1,'#02050b');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 if(adapter)adapter.renderAt(s.scene==='foundations'?{...s,showTitles:$('titles').checked}:s,ctx);
 ctx.save();ctx.textBaseline='top';ctx.textAlign='left';
 if(s.scene==='card'){
  const x=w*.1,y=h*.26;
  ctx.fillStyle='#75dce8';ctx.font='600 '+Math.round(31*u)+'px system-ui';ctx.fillText('TUIDG',x,y);
  ctx.fillStyle='#f3f6fb';ctx.font='600 '+Math.round(68*u)+'px system-ui';let bottom=drawText(s.name,x,y+64*u,w*.8,78*u,ctx);
  ctx.fillStyle='#aec5d9';ctx.font=Math.round(34*u)+'px system-ui';drawText(s.caption,x,bottom+24*u,w*.79,43*u,ctx);
 }else if(s.scene==='foundations'){
  // The foundation adapter lays out the conceptual labels and diagrams together.
 }else if($('titles').checked&&s.scene==='diagrams'){
  const x=w*.028,y=h*.075,max=w*.205;ctx.fillStyle='#8fe3ec';ctx.font='600 '+Math.round(20*u)+'px system-ui';ctx.fillText('TUIDG',x,y);
  ctx.fillStyle='#f4f8ff';ctx.font='600 '+Math.round(28*u)+'px system-ui';drawText(s.name,x,y+35*u,max,35*u,ctx);
  ctx.fillStyle='#bfd2e5';ctx.font=Math.round(20*u)+'px system-ui';drawText(s.caption,x,h*.72,max,27*u,ctx);
 }else if($('titles').checked){
  const x=w*.035,y=h*.038,g=ctx.createLinearGradient(0,0,0,h*.19);g.addColorStop(0,'#02050bd9');g.addColorStop(1,'#02050b00');ctx.fillStyle=g;ctx.fillRect(0,0,w,h*.19);
  ctx.fillStyle='#8fe3ec';ctx.font='600 '+Math.round(20*u)+'px system-ui';ctx.fillText('TUIDG · THE UNIVERSE AS IMMATERIAL GEOMETRY',x,y,w*.93);
  ctx.fillStyle='#f4f8ff';ctx.font='600 '+Math.round(34*u)+'px system-ui';ctx.fillText(s.name,x,y+31*u,w*.93);
  if(s.caption){ctx.fillStyle='#bfd2e5';ctx.font=Math.round(21*u)+'px system-ui';ctx.fillText(s.caption,x,y+75*u,w*.93);}
 }
 const overlay=E.activeText(s,s.local);
 if($('titles').checked&&overlay.title){ctx.fillStyle='#eef4ff';ctx.font='600 '+Math.round(38*u)+'px system-ui';ctx.textAlign='center';drawText(overlay.title,w*.5,h*.18,w*.9,46*u,ctx);}
 if($('subtitles').checked&&overlay.subtitle){
  ctx.textAlign='center';ctx.font='500 '+Math.round(32*u)+'px system-ui';
  const lines=overlay.subtitle.split('\n').flatMap(line=>wrapLines(line,w*.84,ctx)),step=40*u,top=h*.946-lines.length*step;
  ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect(w*.055,top-10*u,w*.89,lines.length*step+20*u);
  ctx.fillStyle='#fff';lines.forEach((line,i)=>ctx.fillText(line,w*.5,top+i*step,w*.84));
 }
 if(playing||offlineEnd!==null){
  const fade=.38;let alpha=0;
  if(s.transition==='fade')alpha=Math.max(alpha,1-clamp(s.local/fade,0,1));
  if(shots[s.index+1]?.transition==='fade')alpha=Math.max(alpha,1-clamp((s.seconds-s.local)/fade,0,1));
  if(s.time>=(offlineEnd??rangeEnd)-fade)alpha=Math.max(alpha,1-clamp(((offlineEnd??rangeEnd)-s.time)/fade,0,1));
  if(alpha>0){ctx.fillStyle='rgba(0,0,0,'+alpha+')';ctx.fillRect(0,0,w,h);}
 }
 ctx.restore();
}
async function preview(){
 const token=++viewVersion,s=shotSample();
 try{
  if(s.scene!=='card'&&s.scene!=='free'&&s.scene!=='foundations'&&!engines.get(s.scene)?.adapter)showNotice('Carregando o renderizador original: '+sceneNames[s.scene]+'…');
  const adapter=await engineFor(s.scene);
  if(token!==viewVersion||busy())return;
  paint(s,adapter);clearNotice();updateClock();window.CSEditor?.selectionOverlay(s);
  status('Prévia · '+sceneNames[s.scene]+(E.audioClips(s).length?' · com narração':''));
 }catch(e){if(token===viewVersion){showNotice(e.message);status(s.scene==='free'?'Cena livre: '+e.message:'Geometria original indisponível. Verifique a aceleração gráfica (WebGL).');}}
}
function drawCurrent(){
 const s=shotSample(),adapter=s.scene==='free'?F:s.scene==='foundations'?G:engines.get(s.scene)?.adapter;
 if(s.scene!=='card'&&!adapter)throw new Error('Native renderer disappeared: '+sceneNames[s.scene]);
 paint(s,adapter);updateClock();
}
function resize(){const [w,h]=resolution.value.split('x').map(Number);canvas.width=w;canvas.height=h;clearEngines();preview();}
function range(forExport){
 if($('scope').value==='shot')return {start:forExport?startOf(selected):clamp(position,startOf(selected),startOf(selected)+current().seconds-.01),end:startOf(selected)+current().seconds};
 return {start:forExport||position>=duration(shots)?0:position,end:duration(shots)};
}
function inRange(r){let t=0;return shots.map(s=>{const row={s,start:t,end:t+s.seconds};t=row.end;return row;}).filter(row=>row.start<r.end&&row.end>r.start);}
async function audioReady(){
 if(!audioCtx){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('AudioContext unavailable in this browser.');
  audioCtx=new Audio();audioBus=audioCtx.createGain();audioBus.connect(audioCtx.destination);
  audioDestination=audioCtx.createMediaStreamDestination();audioBus.connect(audioDestination);
 }
 if(audioCtx.state!=='running')await audioCtx.resume();
}
async function bufferFor(src){
 if(!audioBuffers.has(src)){const p=fetch(src).then(r=>{if(!r.ok)throw new Error('Narration file not found.');return r.arrayBuffer();}).then(b=>audioCtx.decodeAudioData(b));audioBuffers.set(src,p);p.catch(()=>audioBuffers.delete(src));}
 return audioBuffers.get(src);
}
function stopVoice(){for(const s of activeSources){try{s.stop();}catch{}try{s.disconnect();}catch{}}activeSources=[];}
async function scheduleVoice(rows,r,when){
 stopVoice();
 const clips=E.audioPlan(rows,r);
 for(const a of clips){
  const b=await bufferFor(a.src),span=Math.min(a.duration,b.duration-a.offset);
  if(span<=0)continue;
  const source=audioCtx.createBufferSource();source.buffer=b;
  const gain=audioCtx.createGain();gain.gain.value=a.gain??1;source.connect(gain);gain.connect(audioBus);
  source.onended=()=>gain.disconnect();source.start(when+a.when,a.offset,span);activeSources.push(source);
 }
}
function pause(){
 playing=false;cancelAnimationFrame(raf);stopVoice();buttons();
}
function loop(now){
 if(!playing)return;
 const step=1000/+fps.value;
 if(now-lastFrame>=step-2){
  lastFrame=now;const elapsed=clockAudio?audioCtx.currentTime-clockStart:(now-clockStart)/1000;
  position=Math.min(rangeEnd,clockOrigin+Math.max(0,elapsed));
  // Exact boundary uses prior shot until the next frame; do not show an unprepared next scene.
  const ended=position>=rangeEnd;
  if(ended)position=Math.max(clockOrigin,rangeEnd-.0001);
  try{drawCurrent();if(recorder)recordedFrames++;}
  catch(e){status(e.message);if(recorder)stopRecording(true);else pause();return;}
  if(ended){position=rangeEnd;updateClock();pause();if(recorder)stopRecording();else status('Preview complete.');return;}
 }
 raf=requestAnimationFrame(loop);
}
async function begin(forExport=false){
 if(busy())return;
 const r=range(forExport),rows=inRange(r),hasAudio=$('narration').checked&&rows.some(x=>E.audioClips(x.s).length);
 if(forExport&&hasAudio&&rows.some(x=>x.s.voiceNeedsUpdate&&E.audioClips(x.s).length)&&!confirm('Há legendas alteradas com voz antiga. Exportar assim mesmo?'))return;
 const token=++actionVersion;preparing=true;viewVersion++;buttons();status('Preparing required scenes and narration…');
 try{
  // Resume from this user gesture before waiting for networks/renderer initialization.
  if(hasAudio)await audioReady();
  const sceneSet=[...new Set(rows.map(x=>x.s.scene))];
  await Promise.all([...sceneSet.map(engineFor),...(hasAudio?rows.flatMap(x=>E.audioClips(x.s).map(a=>bufferFor(a.src))):[])]);
  if(token!==actionVersion||document.hidden)throw new Error('Preparation cancelled because the tab is no longer visible.');
  position=r.start;clearNotice();drawCurrent();
  if(forExport)createRecorder(hasAudio);
  const when=hasAudio?audioCtx.currentTime+.20:performance.now()+80;
  if(hasAudio)await scheduleVoice(rows,r,when);
  clockAudio=hasAudio;clockOrigin=r.start;clockStart=when;rangeEnd=r.end;lastFrame=-Infinity;
  preparing=false;playing=true;buttons();status(forExport?'Recording film · keep this tab visible.':'Playing project'+(hasAudio?' · synchronized narration':'')+'…');raf=requestAnimationFrame(loop);
 }catch(e){preparing=false;pause();if(recorder)stopRecording(true);showNotice(e.message);status('Could not start '+(forExport?'export':'preview')+'. No missing scene was substituted.');buttons();}
}
function offlineProgress(info){
 const {stage,fraction=0,done,total,format}=info;
 const job=offlineJob;if(!job)return;
 let p=0,label='Preparing offline render',detail='Checking codecs and native scenes…';
 if(stage==='audio'){p=10*clamp(fraction,0,1);label='Processing narration';detail='Decoding and encoding the existing voice — no sound is played.';}
 if(stage==='video'){
  p=10+89*clamp(fraction,0,1);label='Rendering frames · '+format.toUpperCase();
  const elapsed=(performance.now()-job.videoStart)/1000,rate=done/Math.max(.1,elapsed);
  detail=done.toLocaleString()+' / '+total.toLocaleString()+' frames';
  if(done>30&&rate>0)detail+=' · ≈ '+rate.toFixed(1)+' fps · estimated '+fmt(Math.max(0,(total-done)/rate))+' remaining';
 }
 if(stage==='mux'){p=99;label='Finalizing '+format.toUpperCase();detail='Combining video and synchronized audio.';}
 $('offline-bar').value=p;$('offline-percent').textContent=Math.floor(p)+'%';$('offline-stage').textContent=label;$('offline-detail').textContent=detail;
}
function abortable(p,signal){
 return new Promise((resolve,reject)=>{
  const end=()=>reject(new DOMException('Offline export cancelled.','AbortError'));
  if(signal.aborted){end();return;}
  signal.addEventListener('abort',end,{once:true});
  p.then(v=>{signal.removeEventListener('abort',end);resolve(v);},e=>{signal.removeEventListener('abort',end);reject(e);});
 });
}
async function beginOffline(){
 if(busy())return;
 const r=range(true),rows=inRange(r),seconds=r.end-r.start;
 if($('narration').checked&&rows.some(x=>x.s.voiceNeedsUpdate&&E.audioClips(x.s).length)&&!confirm('Há legendas alteradas com voz antiga. Exportar assim mesmo?'))return;
 const job={controller:new AbortController(),videoStart:0};offlineJob=job;
 const signal=job.controller.signal,previousPosition=position;
 viewVersion++;clearNotice();$('offline-progress').hidden=false;$('cancel-offline').disabled=false;
 buttons();offlineProgress({stage:'prepare'});status('Preparing offline export · the film will not play.');
 let output=null;
 try{
  O.framePlan(seconds,+fps.value);
  const narration=$('narration').checked?O.narrationPlan(rows,r):[];
  const codecs=await abortable(O.selectCodecs(canvas.width,canvas.height,+fps.value,narration.length>0,$('export-format').value),signal);
  await abortable(Promise.all([...new Set(rows.map(row=>row.s.scene))].map(engineFor)),signal);
  output=document.createElement('canvas');output.width=canvas.width;output.height=canvas.height;
  const out=output.getContext('2d',{alpha:false});
  if(!out)throw Error('Could not allocate an offline frame canvas. Try a lower resolution.');
  const result=await O.render({
   canvas:output,seconds,fps:+fps.value,codecs,narration,signal,
   drawFrame(time){
    const absolute=Math.min(r.end-.0000001,r.start+time),first=sample(shots,absolute),raw=shots[first.index];
    const s=sample(shots,absolute,{zoom:raw.zoomAdjust||1,angle:(raw.angleAdjust||0)*Math.PI/180});
    const adapter=s.scene==='free'?F:s.scene==='foundations'?G:engines.get(s.scene)?.adapter;
    if(s.scene!=='card'&&!adapter)throw Error('Native renderer is unavailable: '+sceneNames[s.scene]);
    paint(s,adapter,out,r.end);
   },
   onProgress(info){if(info.stage==='video'&&!job.videoStart)job.videoStart=performance.now();offlineProgress(info);}
  });
  if(signal.aborted)throw new DOMException('Offline export cancelled.','AbortError');
  if(generatedUrl)URL.revokeObjectURL(generatedUrl);
  generatedUrl=URL.createObjectURL(result.blob);
  const a=$('save');a.href=generatedUrl;a.download='TUIDG-'+(($('project-name')?.value||sequence.value||'project').replace(/[^a-zA-Z0-9_-]+/g,'-'))+'-'+resolution.value+'.'+result.format;
  $('file-info').textContent=(result.blob.size/1e6).toFixed(1)+' MB · '+result.format.toUpperCase()+' · '+(result.hasAudio?'narrated':'silent')+' · '+result.frames.toLocaleString()+' frames';
  $('download').hidden=false;$('offline-bar').value=100;$('offline-percent').textContent='100%';$('offline-stage').textContent='Render complete';$('offline-detail').textContent='All '+result.frames.toLocaleString()+' frames encoded. Save the video below.';
  status('Offline video ready. Select Save video to download.');
 }catch(e){
  $('offline-stage').textContent=signal.aborted?'Render cancelled':'Render failed';
  $('offline-detail').textContent=signal.aborted?'No incomplete video was saved.':e.message;
  status(signal.aborted?'Offline render cancelled.':'Could not finish offline export. '+e.message);
 }finally{
  if(output){output.width=1;output.height=1;}
  position=previousPosition;
  if(offlineJob===job)offlineJob=null;
  $('cancel-offline').disabled=true;buttons();updateClock();
 }
}
function createRecorder(hasAudio){
 const candidates=hasAudio?['video/mp4;codecs=avc1.420034,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['video/mp4;codecs=avc1.420034','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
 const mime=candidates.find(t=>MediaRecorder.isTypeSupported(t));
 const videoStream=canvas.captureStream(+fps.value);
 stream=new MediaStream([...videoStream.getVideoTracks(),...(hasAudio?audioDestination.stream.getAudioTracks():[])]);
 try{recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:Math.min(40e6,Math.round(canvas.width*canvas.height*+fps.value*.14)),...(hasAudio?{audioBitsPerSecond:128000}:{})});}
 catch(e){videoStream.getTracks().forEach(t=>t.stop());stream=null;throw e;}
 chunks=[];recordedFrames=0;exportFailed=false;const active=recorder;
 active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 active.onerror=()=>{exportFailed=true;stopRecording(true);};
 active.onstop=()=>{
  const type=active.mimeType||chunks[0]?.type||'video/webm',blob=new Blob(chunks,{type});
  stream?.getVideoTracks().forEach(t=>t.stop());stream=null;recorder=null;chunks=[];pause();
  if(exportFailed||!blob.size){status('Export stopped without a complete file. Try a lower resolution or frame rate.');return;}
  if(generatedUrl)URL.revokeObjectURL(generatedUrl);
  generatedUrl=URL.createObjectURL(blob);const ext=type.includes('mp4')?'mp4':'webm',a=$('save');a.href=generatedUrl;a.download='TUIDG-'+(($('project-name')?.value||sequence.value||'project').replace(/[^a-zA-Z0-9_-]+/g,'-'))+'-'+resolution.value+'.'+ext;
  $('file-info').textContent=(blob.size/1e6).toFixed(1)+' MB · '+ext.toUpperCase()+' · '+(hasAudio?'narrated':'silent');$('download').hidden=false;
  const rate=recordedFrames/Math.max(.1,(performance.now()-recordStarted)/1000);status('Video ready. '+(rate<+fps.value*.8?'Rendering was below target FPS. Lower resolution may improve smoothness.':'Select Save video to download.'));
 };
 try{active.start(1000);recordStarted=performance.now();$('download').hidden=true;}
 catch(e){stream.getVideoTracks().forEach(t=>t.stop());stream=null;recorder=null;throw e;}
}
function stopRecording(failed=false){
 if(!recorder)return;exportFailed=exportFailed||failed;pause();if(recorder.state!=='inactive')recorder.stop();status(failed?'Export interrupted.':'Finishing video…');
}
function updateShot(previewFrame=true){
 window.CSEditor?.changed();drawList();inspector();if(previewFrame)preview();
}
$('name').onchange=()=>{current().name=$('name').value.trim()||sceneNames[current().scene];updateShot();};
$('caption').onchange=()=>{current().caption=$('caption').value;updateShot();};
$('seconds').onchange=()=>{const s=current();s.seconds=clamp(+$('seconds').value||shotMin(s),shotMin(s),600);position=Math.min(position,startOf(selected)+s.seconds-.001);updateShot();};
$('transition').onchange=()=>{current().transition=$('transition').value;updateShot();};
$('transcript').onchange=()=>{const s=current();s.cue={start:s.cue?.start??0,end:s.cue?.end??s.seconds,text:$('transcript').value};updateShot();};
for(const id of ['zoom','angle'])$(id).oninput=()=>{current().zoomAdjust=+$('zoom').value;current().angleAdjust=+$('angle').value;updateDirection();preview();};
$('reset-direction').onclick=()=>{current().zoomAdjust=1;current().angleAdjust=0;updateShot();};
$('add-shot').onclick=()=>{shots.splice(selected+1,0,copy(catalogue[+$('catalogue').value]));selectShot(selected+1);};
$('duplicate').onclick=()=>{shots.splice(selected+1,0,copy(current()));selectShot(selected+1);};
$('delete-shot').onclick=()=>{if(shots.length>1){shots.splice(selected,1);selectShot(Math.min(selected,shots.length-1));}};
function move(delta){const n=selected+delta;if(n<0||n>=shots.length)return;const [s]=shots.splice(selected,1);shots.splice(n,0,s);selectShot(n);}
$('move-up').onclick=()=>move(-1);$('move-down').onclick=()=>move(1);
function downloadFile(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('save-project').onclick=()=>downloadFile('TUIDG-film-project.json',JSON.stringify({format:'TUIDG-Cinematic-Studio',version:2,shots,resolution:resolution.value,fps:fps.value,exportMode:$('export-mode').value,exportFormat:$('export-format').value,narration:$('narration').checked,subtitles:$('subtitles').checked,titles:$('titles').checked},null,2),'application/json');
$('load-project').onclick=()=>$('project-input').click();
const safeSrc=s=>typeof s==='string'&&(/^audio\/(?:pilot-0[0-7]|growth-0[0-3]|growth-short-0[0-2]|growth-isomers)\.mp3$/.test(s)||/^data:audio\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(s));
function validateProject(p){
 if(p.format!=='TUIDG-Cinematic-Studio'||![2,3].includes(p.version)||!Array.isArray(p.shots)||!p.shots.length||p.shots.length>300)throw new Error('Invalid Studio project.');
 return p.shots.map(v=>{
  if(!Object.hasOwn(sceneNames,v.scene))throw new Error('Unsupported scene in project.');
  const s=copy(v);s.name=String(s.name||sceneNames[s.scene]).slice(0,100);s.caption=String(s.caption||'').slice(0,300);s.transition=s.transition==='fade'?'fade':'cut';
  if(s.audio){if(!safeSrc(s.audio.src)||!Number.isFinite(s.audio.offset)||s.audio.offset<0||!Number.isFinite(s.audio.length)||s.audio.length<=0||s.audio.length>600)throw new Error('Invalid narration reference.');}
  if(s.cue){if(!Number.isFinite(s.cue.start)||!Number.isFinite(s.cue.end)||s.cue.start<0||s.cue.end<s.cue.start)throw new Error('Invalid cue timing.');s.cue.text=String(s.cue.text||'').slice(0,1800);}
  if(s.zoomAdjust!==undefined&&(!Number.isFinite(s.zoomAdjust)||s.zoomAdjust<.65||s.zoomAdjust>1.8))throw new Error('Invalid camera distance.');
  if(s.angleAdjust!==undefined&&(!Number.isFinite(s.angleAdjust)||Math.abs(s.angleAdjust)>90))throw new Error('Invalid orbit offset.');
  if(!Number.isFinite(s.seconds))throw new Error('Invalid duration.');s.seconds=clamp(s.seconds,shotMin(s),600);
  // Validate camera and native scene state instead of accepting executable project input.
  if(s.scene!=='card'&&s.scene!=='diagrams'){
   for(const k of ['yaw','pitch','zoom'])if(!Array.isArray(s[k])||s[k].length!==2||!s[k].every(Number.isFinite))throw new Error('Invalid camera path.');
  }
  if(s.scene==='foundations'&&!Object.hasOwn(G.modes,s.mode))throw new Error('Invalid geometric concept.');
  if(s.scene==='rotating'&&(!Array.isArray(s.distance)||s.distance.length!==2||!s.distance.every(x=>Number.isFinite(x)&&x>=1&&x<=96)||!['attraction','repulsion'].includes(s.mode)))throw new Error('Invalid rotating interaction shot.');
  if(s.scene==='builder'&&(!s.mass&&(!Number.isInteger(s.from)||!Number.isInteger(s.count)||s.from<1||s.from>12||s.count<1||s.count>12)||s.mass&&(!Number.isInteger(s.mass)||s.mass<1||s.mass>303)))throw new Error('Invalid Meron shot.');
  if(s.isomerComparison!==undefined&&(s.isomerComparison!==true||s.scene!=='builder'||s.mass!==23||s.axes!==true||s.growthFlight||s.ciExpansion))throw new Error('Invalid Meron 23 isomer comparison.');
  if(s.growthFlight!==undefined&&(s.growthFlight!==true||s.scene!=='builder'||!Number.isInteger(s.mass)||s.mass<1||s.mass>(s.frontDock?69:21)||!Number.isInteger(s.outerLayer)||s.outerLayer<1||s.outerLayer>5||!['opening','hold','reset','add','final','jump'].includes(s.flightKind)||(s.flightKind==='add'&&s.mass<2)))throw new Error('Invalid growth flight shot.');
  if(s.frontDock!==undefined&&(s.frontDock!==true||s.growthFlight!==true||s.meridians!==18||s.axes!==true||![1,3,5].includes(s.outerLayer)||!['opening','hold','reset','add','jump'].includes(s.flightKind)||(s.flightKind==='jump'?![21,69].includes(s.mass):s.mass>9)))throw new Error('Invalid front-docking flight shot.');
  if(s.growthFlight&&!s.frontDock&&s.flightKind==='jump')throw new Error('Jump requires front-docking flight.');
  if(s.ciExpansion!==undefined&&(s.ciExpansion!==true||s.scene!=='builder'||s.mass||s.from!==12||s.count!==12||!s.completeSurface||JSON.stringify(s.layers)!=='[0,1,2,3,4,5]'))throw new Error('Invalid CI expansion shot.');
  if(s.completeSurface!==undefined&&(s.completeSurface!==true||s.scene!=='builder'||s.mass||s.count!==12))throw new Error('Invalid completed Metalpha surface.');
  if(s.scene==='diagrams'&&!['compalphas','magnets','triad'].includes(s.mode))throw new Error('Invalid diagram mode.');
  if(['diagrams','cyclical'].includes(s.scene)&&(!Number.isFinite(s.amplitude)||s.amplitude<0||s.amplitude>70||!Number.isFinite(s.frequency)||s.frequency<=0||s.frequency>8))throw new Error('Invalid oscillation.');
  if(s.scene==='current'&&!['ac','dc+','dc-'].includes(s.mode))throw new Error('Invalid current mode.');
  if(s.scene==='slit'&&!['1','2','3','all'].includes(s.mode))throw new Error('Invalid screen point.');
  return E.validate(s,safeSrc);
 });
}
$('project-input').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>70e6)throw new Error('Project exceeds 70 MB.');const p=JSON.parse(await file.text());const valid=validateProject(p);shots=valid;selected=0;position=0;
 if([...resolution.options].some(o=>o.value===p.resolution))resolution.value=p.resolution;if([...fps.options].some(o=>o.value===p.fps))fps.value=p.fps;
 if(['offline','realtime'].includes(p.exportMode))$('export-mode').value=p.exportMode;if(['auto','mp4','webm'].includes(p.exportFormat))$('export-format').value=p.exportFormat;
 $('narration').checked=p.narration!==false;$('subtitles').checked=p.subtitles!==false;$('titles').checked=p.titles!==false;
 drawList();inspector();resize();window.CSEditor?.loaded(p.name||file.name.replace(/\.json$/,''));status('Projeto salvo aberto.');}catch(err){status('Could not open project: '+err.message);}e.target.value='';};
$('attach-audio').onclick=()=>$('audio-input').click();
$('audio-input').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;const target=current();preparing=true;buttons();
 try{if(file.size>20e6)throw new Error('Audio file exceeds 20 MB.');await audioReady();const b=await audioCtx.decodeAudioData(await file.arrayBuffer());if(b.duration>600)throw new Error('Maximum narration per shot is 600 seconds.');
  const data=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result);rd.onerror=rej;rd.readAsDataURL(file);});
  if(!safeSrc(data))throw new Error('Choose an audio file with a recognized audio MIME type.');
  audioBuffers.set(data,Promise.resolve(b));const at=Math.max(0,Math.min(599,position-startOf(selected)));if(at+b.duration>600)throw Error('O trecho ultrapassa 600 segundos.');target.audioClips=[...E.audioClips(target),{src:data,offset:0,length:b.duration,at,gain:1,label:file.name}];delete target.audio;target.seconds=Math.max(target.seconds,Math.ceil(at+b.duration));status('Narration attached. Shot extended if necessary.');
 }catch(err){status('Could not attach narration: '+err.message);}finally{preparing=false;e.target.value='';updateShot();}
};
$('remove-audio').onclick=()=>{delete current().audio;current().audioClips=[];updateShot();};
function srtTime(t){const m=Math.max(0,Math.round(t*1000));return [Math.floor(m/3600000),Math.floor(m/60000)%60,Math.floor(m/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+','+String(m%1000).padStart(3,'0');}
$('export-srt').onclick=()=>{let n=0,t=0;const result=[];for(const s of shots){for(const c of [...E.textClips(s)].sort((a,b)=>a.at-b.at)){if(c.kind!=='title'&&c.text){const end=Math.min(s.seconds,c.at+c.length);if(end>c.at)result.push(++n+'\n'+srtTime(t+c.at)+' --> '+srtTime(t+end)+'\n'+c.text+'\n');}}t+=s.seconds;}downloadFile('TUIDG-English.srt',result.join('\n'),'text/plain');};
sequence.onchange=choose;resolution.onchange=resize;
$('play').onclick=()=>playing?pause():begin(false);$('record').onclick=()=>$('export-mode').value==='offline'?beginOffline():begin(true);$('stop').onclick=()=>stopRecording();
$('export-mode').onchange=()=>{if(!busy()){$('offline-progress').hidden=true;buttons();}};
$('cancel-offline').onclick=()=>{if(offlineJob){offlineJob.controller.abort();$('cancel-offline').disabled=true;status('Cancelling offline render…');}};
$('restart').onclick=()=>selectShot(0);
seek.oninput=()=>{position=+seek.value;selected=sample(shots,position).index;drawList();inspector();preview();};
for(const id of ['titles','subtitles'])$(id).onchange=()=>preview();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!offlineJob){if(recorder)stopRecording();else if(playing)pause();if(preparing)actionVersion++;}});
addEventListener('beforeunload',()=>{offlineJob?.controller.abort();stream?.getVideoTracks().forEach(t=>t.stop());stopVoice();audioCtx?.close();if(generatedUrl)URL.revokeObjectURL(generatedUrl);});
const requestedProject=new URLSearchParams(location.search).get('project');
if(requestedProject&&Object.hasOwn(presets,requestedProject))sequence.value=requestedProject;
choose();

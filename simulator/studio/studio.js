'use strict';
const $=id=>document.getElementById(id);
const {presets,sample,duration}=StudioTimeline;
const canvas=$('film'),ctx=canvas.getContext('2d',{alpha:false});
const sequence=$('sequence'),resolution=$('resolution'),fps=$('fps'),seek=$('seek');
let shots=[],preset,frame=null,adapter=null,version=0,position=0,playing=false,start=0,raf=0,lastFrame=-Infinity,recorder=null,stream=null,chunks=[],recordedFrames=0,recordStarted=0,generatedUrl=null,exportFailed=false;
const status=s=>{$('status').textContent=s;};
const fmt=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+Math.floor(s%60).toString().padStart(2,'0');
const adjust=()=>({zoom:+$('zoom').value,angle:+$('angle').value*Math.PI/180});
const isDiagram=()=>sequence.value==='diagrams';
for(const [key,value] of Object.entries(presets)){const option=document.createElement('option');option.value=key;option.textContent=value.name;sequence.append(option);}
function playbackControls(){
 const busy=!!recorder;
 $('play').disabled=!adapter||busy;$('restart').disabled=!adapter||busy;
 $('record').disabled=!adapter||busy||!window.MediaRecorder||!canvas.captureStream;
 $('stop').hidden=!busy;$('record').classList.toggle('active',busy);
 $('record').textContent=busy?'● Recording':'● Export video';
 for(const el of [sequence,resolution,fps,seek,$('zoom'),$('angle'),$('titles'),$('heading'),$('reset-direction'),...$('shots').querySelectorAll('input,button')])el.disabled=busy;
 $('zoom').disabled=busy||isDiagram();$('angle').disabled=busy||isDiagram();
 seek.disabled=busy||!adapter;
 $('play').textContent=playing?'Ⅱ Pause':'▶ Play';
}
function updateClock(){
 seek.value=position;$('clock').textContent=fmt(position)+' / '+fmt(duration(shots));
 const i=sample(shots,position).index;
 $('shots').querySelectorAll('.shot').forEach((el,n)=>el.classList.toggle('active',i===n));
}
function showNotice(message){$('notice').textContent=message;$('notice').hidden=false;}
function clearNotice(){$('notice').hidden=true;}
function buildShots(){
 const holder=$('shots');holder.replaceChildren();
 let offset=0;
 shots.forEach((shot,i)=>{
  const el=document.createElement('div');el.className='shot';
  const button=document.createElement('button');button.textContent=shot.name;button.title='Seek to '+shot.name;
  button.onclick=()=>{pause();position=shots.slice(0,i).reduce((a,s)=>a+s.seconds,0);render();};
  const input=document.createElement('input');input.type='number';input.min='2';input.max='90';input.step='1';input.value=shot.seconds;input.title='Duration in seconds';input.setAttribute('aria-label',shot.name+' duration in seconds');
  input.onchange=()=>{pause();shot.seconds=Math.max(2,Math.min(90,Math.round(Number(input.value)||2)));input.value=shot.seconds;updateDuration();render();};
  el.append(button,input);holder.append(el);offset+=shot.seconds;
 });
 updateDuration();playbackControls();
}
function updateDuration(){
 const total=duration(shots);seek.max=total;position=Math.min(position,total);$('total').textContent=fmt(total);updateClock();
}
function paint(s){
 const w=canvas.width,h=canvas.height;
 const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#050b17');bg.addColorStop(1,'#02050b');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 adapter.renderAt(s,ctx);
 if(!$('titles').checked)return;
 const u=h/1080;ctx.save();ctx.textBaseline='top';
 if(isDiagram()){
  // Captions live in the side gutter, leaving the real diagram untouched.
  const x=w*.028,y=h*.075,max=w*.205;
  ctx.fillStyle='#80d9e5';ctx.font='600 '+Math.round(20*u)+'px system-ui';ctx.fillText('TUIDG',x,y);
  ctx.fillStyle='#f2f7ff';ctx.font='600 '+Math.round(28*u)+'px system-ui';
  wrapText(s.index===0&&position<4?$('heading').value:s.name,x,y+38*u,max,35*u);
  ctx.font=Math.round(19*u)+'px system-ui';ctx.fillStyle='#b7c8da';wrapText(s.caption,x,h*.74,max,27*u);
 }else{
  // Modest overlays separate from the native simulator's geometry.
  const x=w*.035,y=h*.038;
  const shade=ctx.createLinearGradient(0,0,0,h*.18);shade.addColorStop(0,'#02040cbd');shade.addColorStop(1,'#02040c00');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h*.18);
  ctx.fillStyle='#8fe3ec';ctx.font='600 '+Math.round(20*u)+'px system-ui';ctx.fillText('TUIDG  ·  THE UNIVERSE AS IMMATERIAL GEOMETRY',x,y);
  ctx.font='600 '+Math.round(34*u)+'px system-ui';ctx.fillStyle='#f3f8ff';ctx.fillText(s.index===0&&position<4?$('heading').value:s.name,x,y+32*u,w*.93);
  ctx.font=Math.round(24*u)+'px system-ui';ctx.fillStyle='#d1e0f1';
  ctx.shadowColor='#000';ctx.shadowBlur=8*u;ctx.fillText(s.caption,x,h*.94,w*.93);
 }
 ctx.restore();
}
function wrapText(t,x,y,max,lineHeight){
 let line='';for(const word of t.split(' ')){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>max){ctx.fillText(line,x,y);y+=lineHeight;line=word;}else line=next;}if(line)ctx.fillText(line,x,y,max);
}
function render(){
 updateClock();if(!adapter)return false;
 try{paint(sample(shots,position,adjust()));return true;}
 catch(e){console.error(e);adapter=null;pause();if(recorder)stopRecording(true);showNotice('The original renderer could not draw this scene. Try a different sequence or lower resolution.');status('Renderer error: '+(e.message||e));playbackControls();return false;}
}
function pause(){playing=false;cancelAnimationFrame(raf);playbackControls();}
function loop(now){
 if(!playing)return;
 const step=1000/+fps.value;
 if(now-lastFrame>=step-2){
  lastFrame=now;position=Math.min((now-start)/1000,duration(shots));
  if(!render())return;
  if(recorder){recordedFrames++;if(stream.getVideoTracks()[0].requestFrame)stream.getVideoTracks()[0].requestFrame();}
  if(position>=duration(shots)){pause();if(recorder)stopRecording();else status('Preview complete.');return;}
 }
 raf=requestAnimationFrame(loop);
}
function play(){
 if(!adapter)return;
 if(position>=duration(shots))position=0;
 start=performance.now()-position*1000;lastFrame=-Infinity;playing=true;playbackControls();raf=requestAnimationFrame(loop);
}
function loadScene(){
 pause();adapter=null;position=0;const token=++version;
 const [w,h]=resolution.value.split('x').map(Number);canvas.width=w;canvas.height=h;ctx.fillStyle='#050b17';ctx.fillRect(0,0,w,h);
 showNotice('Loading original simulator…');status('Loading '+preset.name+'…');playbackControls();
 const old=frame;frame=document.createElement('iframe');frame.title=preset.name+' native renderer';frame.style.width=w+'px';frame.style.height=h+'px';frame.tabIndex=-1;
 if(old)old.remove();
 // The iframe remains laid out at export dimensions so the real renderer is native resolution.
 $('engine').append(frame);
 let tries=0;
 const wait=()=>{
  if(token!==version)return;
  try{adapter=frame.contentWindow.MeronicCinema||null;}catch{}
  if(adapter){clearNotice();status('Native scene ready · '+w+' × '+h+' · silent footage');render();playbackControls();return;}
  if(++tries<100)setTimeout(wait,200);
  else{showNotice(isDiagram()?'The original diagram did not load. Reload the page and try again.':'3D renderer unavailable. Enable WebGL/hardware acceleration or choose Cyclical Interaction for a 2D sequence.');status('No fabricated preview is substituted for an unavailable renderer.');playbackControls();}
 };
 frame.src='../scenes/'+preset.file+'?cinema=1&v=1';
 setTimeout(wait,250);
}
function choose(){
 preset=presets[sequence.value];shots=preset.shots.map(s=>({...s}));$('heading').value=preset.opening;
 $('zoom').value=1;$('angle').value=0;updateDirection();position=0;buildShots();loadScene();
}
function updateDirection(){$('zoom-value').textContent=Math.round(+$('zoom').value*100)+'%';$('angle-value').textContent=$('angle').value+'°';}
function stopRecording(failed=false){
 if(!recorder)return;
 exportFailed=Boolean(failed);pause();if(recorder.state!=='inactive')recorder.stop();
 status(failed?'Export interrupted by a renderer error.':'Finishing video…');
}
function exportVideo(){
 if(!adapter||recorder)return;pause();position=0;if(!render())return;
 const options=['video/mp4;codecs=avc1.420034','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
 const mime=options.find(t=>MediaRecorder.isTypeSupported(t));
 try{
  stream=canvas.captureStream(+fps.value);
  const bitrate=Math.min(40e6,Math.round(canvas.width*canvas.height*+fps.value*.14));
  recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:bitrate});
 }catch(e){stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;status('Video encoder unavailable: '+e.message);playbackControls();return;}
 chunks=[];recordedFrames=0;exportFailed=false;
 const active=recorder;
 active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 active.onerror=e=>{exportFailed=true;status('Video encoding failed. Try a lower resolution or frame rate.');if(active.state!=='inactive')active.stop();};
 active.onstop=()=>{
  const type=active.mimeType||chunks[0]?.type||'video/webm';
  const blob=new Blob(chunks,{type});stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;chunks=[];pause();playbackControls();
  if(exportFailed||!blob.size){status('No complete video saved. Try a lower resolution or frame rate.');return;}
  if(generatedUrl)URL.revokeObjectURL(generatedUrl);
  generatedUrl=URL.createObjectURL(blob);const ext=type.includes('mp4')?'mp4':'webm',link=$('save');link.href=generatedUrl;link.download='TUIDG-'+sequence.value+'-'+resolution.value+'.'+ext;
  $('file-info').textContent=(blob.size/1e6).toFixed(1)+' MB · '+ext.toUpperCase()+' · '+fmt(position);
  $('download').hidden=false;
  const elapsed=Math.max(.1,(performance.now()-recordStarted)/1000),rate=recordedFrames/elapsed;
  status('Video ready. '+(rate<+fps.value*.8?'Renderer was slower than target FPS; try lower resolution for smoother footage.':'Select Save video to download.'));
 };
 $('download').hidden=true;
 try{active.start(1000);recordStarted=performance.now();status('Recording native scene. Keep this tab visible until export finishes.');play();}catch(e){stream?.getTracks().forEach(t=>t.stop());recorder=null;stream=null;status('Could not start video encoder: '+e.message);playbackControls();}
}
sequence.onchange=choose;resolution.onchange=()=>loadScene();
 $('play').onclick=()=>playing?pause():play();$('restart').onclick=()=>{pause();position=0;render();};
 seek.oninput=()=>{pause();position=+seek.value;render();};
 $('record').onclick=exportVideo;$('stop').onclick=()=>stopRecording();
 for(const id of ['zoom','angle','titles','heading'])$(id).oninput=()=>{updateDirection();if(!playing)render();};
 $('reset-direction').onclick=()=>{$('zoom').value=1;$('angle').value=0;updateDirection();render();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&recorder){stopRecording();status('Recording stopped because the tab was hidden.');}else if(document.hidden&&playing)pause();});
 window.addEventListener('beforeunload',()=>{stream?.getTracks().forEach(t=>t.stop());if(generatedUrl)URL.revokeObjectURL(generatedUrl);});
 choose();
